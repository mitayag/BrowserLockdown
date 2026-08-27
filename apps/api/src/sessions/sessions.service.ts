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
  DeviceReadinessInput,
  ExamLaunchResult,
  ExamSessionContext,
  ExamSessionStatus,
  PublishValidationIssue,
  ReadinessCheckResult,
  SessionEventRecord,
} from '@sep/types';
import {
  toExamSessionSummary,
  toSessionEvent,
} from '../common/mappers';
import { AuditService } from '../audit/audit.service';
import { ConfigService } from '../config/config.service';
import { EnrollmentService } from '../courses/enrollment.service';
import { PrismaService } from '../prisma/prisma.service';
import { SebService } from '../seb/seb.service';

type SessionWithRelations = ExamSession & {
  exam: Exam & {
    course: { code: string; title: string };
    policy: ExamPolicy | null;
  };
};

/** A device-readiness report remains valid for launch for this window. */
const READINESS_TTL_MS = 5 * 60 * 1000;

interface ReadinessReportLike {
  monitorCount: number;
  removableStorageDetected: boolean;
}

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly seb: SebService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
    private readonly enrollments: EnrollmentService,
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
    if (user.role === 'STUDENT') {
      const enrolled = await this.enrollments.enrolledCourseIds(user.id);
      if (enrolled !== undefined && !enrolled.includes(exam.courseId)) {
        throw new ForbiddenException('You are not enrolled in this course');
      }
    }

    await this.assertDeviceReady(exam, user.id);

    const token = randomBytes(32).toString('base64url');
    const configKey = this.seb.generateConfigKey();
    // When the exam is linked to a Canvas quiz, Safe Exam Browser opens the
    // Canvas quiz directly; otherwise it opens our tokenized exam screen.
    const canvasLaunch = Boolean(exam.canvasUrl);
    const startUrl =
      exam.canvasUrl ?? `${this.config.config.webUrl}/exam?token=${token}`;
    const quitUrl = `${this.config.config.webUrl}/exam/done`;

    const session = await this.prisma.examSession.create({
      data: {
        examId,
        studentId: user.id,
        status: canvasLaunch ? 'STARTED' : 'PENDING',
        startedAt: canvasLaunch ? new Date() : null,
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

  /**
   * Record a pre-exam device-readiness report (submitted by the native
   * readiness agent) and return the server verdict against the exam policy.
   * The report is advisory data the launch gate enforces server-side.
   */
  async reportReadiness(
    user: CurrentUser,
    examId: string,
    dto: DeviceReadinessInput,
  ): Promise<ReadinessCheckResult> {
    const exam = await this.findLaunchableExam(user, examId);
    return this.recordReadiness(exam, user.id, dto);
  }

  /**
   * Issue a one-time readiness token + custom-protocol URL so the web app can
   * hand the native agent a short-lived credential without the student's
   * password.
   */
  async issueReadinessLink(
    user: CurrentUser,
    examId: string,
  ): Promise<{ token: string; url: string }> {
    const exam = await this.findLaunchableExam(user, examId);
    const token = randomBytes(32).toString('base64url');
    await this.prisma.readinessToken.create({
      data: {
        tokenHash: this.seb.hashToken(token),
        studentId: user.id,
        examId: exam.id,
        expiresAt: new Date(Date.now() + READINESS_TTL_MS),
      },
    });

    const url = new URL('browserlockdown://check');
    url.searchParams.set('token', token);
    url.searchParams.set('exam', exam.id);
    url.searchParams.set('api', this.config.config.webUrl);
    return { token, url: url.toString() };
  }

  /** Token-authenticated readiness report used by the native agent. */
  async reportReadinessByToken(
    token: string,
    dto: DeviceReadinessInput,
  ): Promise<ReadinessCheckResult> {
    if (!token) {
      throw new UnauthorizedException('Missing readiness token');
    }
    const tokenHash = this.seb.hashToken(token);
    const row = await this.prisma.readinessToken.findUnique({
      where: { tokenHash },
    });
    if (!row || row.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Readiness token is invalid or expired');
    }
    // Single-use: consume the token before recording the report.
    await this.prisma.readinessToken
      .delete({ where: { tokenHash } })
      .catch(() => undefined);

    const exam = await this.prisma.exam.findUnique({
      where: { id: row.examId },
      include: { policy: true, course: true },
    });
    if (!exam) {
      throw new NotFoundException('Exam not found');
    }
    return this.recordReadiness(exam, row.studentId, dto);
  }

  /** Resolve a launchable exam and enforce enrollment for students. */
  private async findLaunchableExam(
    user: CurrentUser,
    examId: string,
  ): Promise<Exam & { policy: ExamPolicy | null; course: { isActive: boolean } }> {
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
    if (user.role === 'STUDENT') {
      const enrolled = await this.enrollments.enrolledCourseIds(user.id);
      if (enrolled !== undefined && !enrolled.includes(exam.courseId)) {
        throw new ForbiddenException('You are not enrolled in this course');
      }
    }
    return exam;
  }

  private async recordReadiness(
    exam: { id: string; title: string; policy: ExamPolicy | null },
    studentId: string,
    dto: DeviceReadinessInput,
  ): Promise<ReadinessCheckResult> {
    const report = await this.prisma.deviceReadiness.create({
      data: {
        studentId,
        examId: exam.id,
        monitorCount: dto.monitorCount,
        removableStorageDetected: dto.removableStorageDetected,
      },
    });
    const result = this.computeReadiness(exam.policy, report);

    await this.audit.record({
      actorId: studentId,
      category: 'EXAM',
      action: 'session.readiness',
      targetType: 'exam',
      targetId: exam.id,
      metadata: {
        summary: result.compliant
          ? `Device check passed for "${exam.title}"`
          : `Device check failed for "${exam.title}": ${result.issues
              .map((issue) => issue.code)
              .join(', ')}`,
      },
    });

    return result;
  }

  /** Enforce the device-readiness gate before a launch is issued. */
  private async assertDeviceReady(
    exam: { id: string; policy: ExamPolicy | null },
    userId: string,
  ): Promise<void> {
    if (!exam.policy?.deviceCheckRequired) {
      return;
    }
    const report = await this.prisma.deviceReadiness.findFirst({
      where: {
        studentId: userId,
        examId: exam.id,
        createdAt: { gte: new Date(Date.now() - READINESS_TTL_MS) },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!report) {
      throw new BadRequestException(
        'A device check is required before launching this exam',
      );
    }
    const result = this.computeReadiness(exam.policy, report);
    if (!result.compliant) {
      throw new ForbiddenException(
        `Device check failed: ${result.issues.map((issue) => issue.message).join(' ')}`,
      );
    }
  }

  private computeReadiness(
    policy: ExamPolicy | null,
    report: ReadinessReportLike,
  ): ReadinessCheckResult {
    const issues: PublishValidationIssue[] = [];
    if (policy && report.monitorCount > policy.maxMonitors) {
      issues.push({
        code: 'multiple_monitors',
        message: `Only ${policy.maxMonitors} monitor(s) are allowed.`,
      });
    }
    if (policy?.blockExternalStorage && report.removableStorageDetected) {
      issues.push({
        code: 'external_storage_detected',
        message: 'An external storage device was detected.',
      });
    }
    return { compliant: issues.length === 0, issues };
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
              maxMonitors: session.exam.policy.maxMonitors,
              blockExternalStorage: session.exam.policy.blockExternalStorage,
              deviceCheckRequired: session.exam.policy.deviceCheckRequired,
              createdAt: session.exam.policy.createdAt.toISOString(),
              updatedAt: session.exam.policy.updatedAt.toISOString(),
            }
          : null,
      },
    };
  }
}
