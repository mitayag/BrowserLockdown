import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Request } from 'express';
import type {
  Exam,
  ExamPolicy,
  ExamSession,
  SessionEventType,
} from '@prisma/client';
import type {
  CurrentUser,
  ExamLaunchResult,
  ExamSessionContext,
  ExamSessionStatus,
  SessionEventRecord,
} from '@sep/types';
import {
  toExamSessionSummary,
  toSessionEvent,
} from '../common/mappers';
import { AuditService } from '../audit/audit.service';
import { ConfigService } from '../config/config.service';
import { PrismaService } from '../prisma/prisma.service';
import { SebService } from '../seb/seb.service';

type SessionWithRelations = ExamSession & {
  exam: Exam & {
    course: { code: string; title: string };
    policy: ExamPolicy | null;
  };
};

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly seb: SebService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  async launch(
    user: CurrentUser,
    examId: string,
    req: Request,
  ): Promise<ExamLaunchResult> {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: { policy: true, course: true },
    });
    if (!exam) {
      throw new NotFoundException('Exam not found');
    }
    if (exam.status !== 'PUBLISHED') {
      throw new BadRequestException('Only published exams can be launched');
    }
    if (!exam.course.isActive) {
      throw new BadRequestException('The course is inactive');
    }

    const token = randomBytes(32).toString('base64url');
    const configKey = this.seb.generateConfigKey();
    const startUrl = `${this.config.config.webUrl}/exam?token=${token}`;
    const quitUrl = `${this.config.config.webUrl}/exam/done`;

    const session = await this.prisma.examSession.create({
      data: {
        examId,
        studentId: user.id,
        status: 'PENDING',
        launchTokenHash: this.seb.hashToken(token),
        configKeyHash: this.seb.hashConfigKey(configKey),
        deviceInfo: req.headers['user-agent'] ?? null,
      },
    });

    const sebConfig = this.seb.generateConfig(exam.policy, {
      startUrl,
      quitUrl,
      configKey,
    });

    await this.audit.record({
      actorId: user.id,
      category: 'EXAM',
      action: 'session.launch',
      targetType: 'exam',
      targetId: examId,
      metadata: { summary: `${user.email} launched "${exam.title}"` },
      ipAddress: req.ip ?? null,
      userAgent: req.headers['user-agent'] ?? null,
    });

    return { sessionId: session.id, token, startUrl, sebConfig };
  }

  async getCurrent(token: string, req: Request): Promise<ExamSessionContext> {
    const session = await this.resolveSession(token, req);

    if (session.status === 'PENDING') {
      await this.prisma.examSession.update({
        where: { id: session.id },
        data: { status: 'STARTED', startedAt: new Date() },
      });
      session.status = 'STARTED';
      session.startedAt = new Date();
    }

    return this.toContext(session, token);
  }

  async heartbeat(token: string, req: Request): Promise<{ ok: true }> {
    const session = await this.resolveSession(token, req);
    if (session.status !== 'SUBMITTED' && session.status !== 'ABORTED') {
      await this.prisma.examSession.update({
        where: { id: session.id },
        data: { lastHeartbeatAt: new Date() },
      });
    }
    return { ok: true };
  }

  async recordEvent(
    token: string,
    type: SessionEventType,
    message: string | undefined,
    req: Request,
  ): Promise<SessionEventRecord> {
    const session = await this.resolveSession(token, req);
    const event = await this.prisma.sessionEvent.create({
      data: { sessionId: session.id, type, message: message ?? null },
    });
    return toSessionEvent(event);
  }

  async submit(token: string, req: Request): Promise<{ status: ExamSessionStatus }> {
    const session = await this.resolveSession(token, req);
    if (session.status === 'PENDING' || session.status === 'STARTED') {
      await this.prisma.examSession.update({
        where: { id: session.id },
        data: { status: 'SUBMITTED', endedAt: new Date() },
      });
      await this.addEvent(session.id, 'SUBMITTED', 'Exam submitted');
      await this.audit.record({
        actorId: session.studentId,
        category: 'EXAM',
        action: 'session.submit',
        targetType: 'session',
        targetId: session.id,
        metadata: { summary: `Exam session submitted (${session.exam.title})` },
      });
    }
    return { status: 'SUBMITTED' };
  }

  async abort(token: string, req: Request): Promise<{ status: ExamSessionStatus }> {
    const session = await this.resolveSession(token, req);
    if (session.status === 'PENDING' || session.status === 'STARTED') {
      await this.prisma.examSession.update({
        where: { id: session.id },
        data: { status: 'ABORTED', endedAt: new Date() },
      });
      await this.addEvent(session.id, 'EXIT_ATTEMPT', 'Exam aborted by client');
      await this.audit.record({
        actorId: session.studentId,
        category: 'EXAM',
        action: 'session.abort',
        targetType: 'session',
        targetId: session.id,
        metadata: { summary: `Exam session aborted (${session.exam.title})` },
      });
    }
    return { status: 'ABORTED' };
  }

  private async resolveSession(
    token: string,
    req: Request,
  ): Promise<SessionWithRelations> {
    if (!token) {
      throw new UnauthorizedException('Missing launch token');
    }
    const session = await this.prisma.examSession.findUnique({
      where: { launchTokenHash: this.seb.hashToken(token) },
      include: {
        exam: {
          include: { policy: true, course: { select: { code: true, title: true } } },
        },
      },
    });
    if (!session) {
      throw new UnauthorizedException('Invalid or expired launch token');
    }
    if (!this.seb.verifySebRequest(req, session.configKeyHash)) {
      throw new ForbiddenException('Safe Exam Browser verification failed');
    }
    return session;
  }

  private addEvent(
    sessionId: string,
    type: SessionEventType,
    message: string,
  ): Promise<unknown> {
    return this.prisma.sessionEvent.create({
      data: { sessionId, type, message },
    });
  }

  private toContext(
    session: SessionWithRelations,
    token: string,
  ): ExamSessionContext {
    return {
      token,
      session: toExamSessionSummary(session),
      exam: {
        id: session.exam.id,
        title: session.exam.title,
        courseCode: session.exam.course.code,
        courseTitle: session.exam.course.title,
        durationMinutes: session.exam.durationMinutes,
        endsAt: session.exam.endsAt?.toISOString() ?? null,
        policy: session.exam.policy
          ? {
              id: session.exam.policy.id,
              name: session.exam.policy.name,
              description: session.exam.policy.description,
              isPreset: session.exam.policy.isPreset,
              restrictCopyPaste: session.exam.policy.restrictCopyPaste,
              restrictPrinting: session.exam.policy.restrictPrinting,
              restrictExternalNavigation:
                session.exam.policy.restrictExternalNavigation,
              restrictApplicationSwitching:
                session.exam.policy.restrictApplicationSwitching,
              restrictScreenCapture: session.exam.policy.restrictScreenCapture,
              webcamRequired: session.exam.policy.webcamRequired,
              monitoringEnabled: session.exam.policy.monitoringEnabled,
              authorizedExitBehavior: session.exam.policy.authorizedExitBehavior,
              createdAt: session.exam.policy.createdAt.toISOString(),
              updatedAt: session.exam.policy.updatedAt.toISOString(),
            }
          : null,
      },
    };
  }
}
