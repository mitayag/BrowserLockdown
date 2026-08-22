import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Exam, ExamPolicy, ExitBehavior, Prisma } from '@prisma/client';
import type {
  CurrentUser,
  ExamDetail,
  ExamSummary,
  Paginated,
  PublishValidationIssue,
  PublishValidationResult,
} from '@sep/types';
import { DEFAULT_POLICY_FIELDS } from '@sep/types';
import { toExamDetail, toExamSummary } from '../common/mappers';
import type { ClientMeta } from '../common/http.utils';
import { AuditService } from '../audit/audit.service';
import { CourseAccessService } from '../courses/course-access.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExamDto } from './dto/create-exam.dto';
import { ExamPolicyInputDto } from './dto/exam-policy-input.dto';
import { UpdateExamDto } from './dto/update-exam.dto';

export interface ListExamsQuery {
  page: number;
  pageSize: number;
  search: string;
  courseId?: string;
  status?: Exam['status'];
}

interface PolicyData {
  name: string;
  description: string | null;
  restrictCopyPaste: boolean;
  restrictPrinting: boolean;
  restrictExternalNavigation: boolean;
  restrictApplicationSwitching: boolean;
  restrictScreenCapture: boolean;
  webcamRequired: boolean;
  monitoringEnabled: boolean;
  authorizedExitBehavior: ExitBehavior;
}

type ExamWithRelations = Exam & {
  course: { id: string; code: string; title: string; isActive: boolean };
  policy: ExamPolicy | null;
};

@Injectable()
export class ExamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: CourseAccessService,
  ) {}

  async list(
    user: CurrentUser,
    query: ListExamsQuery,
  ): Promise<Paginated<ExamSummary>> {
    const where: Prisma.ExamWhereInput = {};
    const visible = await this.access.visibleCourseIds(user);

    if (visible !== undefined) {
      if (visible.length === 0) {
        return this.empty(query);
      }
      if (query.courseId && !visible.includes(query.courseId)) {
        return this.empty(query);
      }
      where.courseId = query.courseId ? query.courseId : { in: visible };
    } else if (query.courseId) {
      where.courseId = query.courseId;
    }

    if (query.status) {
      where.status = query.status;
    }
    if (query.search) {
      where.title = { contains: query.search };
    }

    const skip = (query.page - 1) * query.pageSize;
    const [total, rows] = await Promise.all([
      this.prisma.exam.count({ where }),
      this.prisma.exam.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.pageSize,
        include: {
          course: { select: { code: true, title: true } },
          policy: true,
        },
      }),
    ]);

    return {
      items: rows.map(toExamSummary),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /**
   * Published exams a student may launch. Enrollment/roster scoping is deferred
   * to Phase 4 (Canvas); for the Phase 3 prototype this lists all published
   * exams of active courses.
   */
  async listAvailable(): Promise<ExamSummary[]> {
    const rows = await this.prisma.exam.findMany({
      where: { status: 'PUBLISHED', course: { isActive: true } },
      orderBy: { title: 'asc' },
      include: {
        course: { select: { code: true, title: true } },
        policy: true,
      },
    });
    return rows.map(toExamSummary);
  }

  async get(user: CurrentUser, id: string): Promise<ExamDetail> {
    const exam = await this.findOrThrow(id);
    await this.access.assertCanManage(user, exam.courseId);
    return toExamDetail(exam);
  }

  async create(
    user: CurrentUser,
    dto: CreateExamDto,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<ExamDetail> {
    await this.access.assertCanManage(user, dto.courseId);

    let policyId: string | null = null;
    if (dto.policy) {
      const data = await this.resolvePolicyData(dto.policy, dto.title);
      const policy = await this.prisma.examPolicy.create({
        data: { ...data, isPreset: false },
      });
      policyId = policy.id;
    }

    const exam = await this.prisma.exam.create({
      data: {
        courseId: dto.courseId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        policyId,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
        durationMinutes: dto.durationMinutes ?? null,
      },
      include: {
        course: { select: { code: true, title: true } },
        policy: true,
      },
    });

    await this.audit.record({
      actorId: actor.id,
      category: 'EXAM',
      action: 'exam.create',
      targetType: 'exam',
      targetId: exam.id,
      metadata: { summary: `Created exam "${exam.title}"` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return toExamDetail(exam);
  }

  async update(
    user: CurrentUser,
    id: string,
    dto: UpdateExamDto,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<ExamDetail> {
    const exam = await this.findOrThrow(id);
    await this.access.assertCanManage(user, exam.courseId);

    const data: Prisma.ExamUncheckedUpdateInput = {};
    if (dto.title !== undefined && dto.title.trim() !== exam.title) {
      data.title = dto.title.trim();
    }
    if (dto.description !== undefined) {
      data.description = dto.description.trim() || null;
    }
    if (dto.startsAt !== undefined) {
      data.startsAt = dto.startsAt ? new Date(dto.startsAt) : null;
    }
    if (dto.endsAt !== undefined) {
      data.endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    }
    if (dto.durationMinutes !== undefined) {
      data.durationMinutes = dto.durationMinutes ?? null;
    }

    if (dto.policy) {
      const resolved = await this.resolvePolicyData(dto.policy, dto.title ?? exam.title);
      if (exam.policyId) {
        await this.prisma.examPolicy.update({
          where: { id: exam.policyId },
          data: resolved,
        });
      } else {
        const policy = await this.prisma.examPolicy.create({
          data: { ...resolved, isPreset: false },
        });
        data.policyId = policy.id;
      }
    }

    if (Object.keys(data).length > 0) {
      await this.prisma.exam.update({ where: { id }, data });
    }

    await this.audit.record({
      actorId: actor.id,
      category: 'EXAM',
      action: 'exam.update',
      targetType: 'exam',
      targetId: id,
      metadata: { summary: `Updated exam "${exam.title}"` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.get(actor, id);
  }

  async publish(
    user: CurrentUser,
    id: string,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<PublishValidationResult> {
    const exam = await this.findOrThrow(id);
    await this.access.assertCanManage(user, exam.courseId);

    const issues: PublishValidationIssue[] = [];

    if (exam.status === 'ARCHIVED') {
      issues.push({
        code: 'exam_archived',
        message: 'Archived exams cannot be published.',
      });
    }
    if (!exam.course.isActive) {
      issues.push({ code: 'course_inactive', message: 'The course is inactive.' });
    }
    if (!exam.policyId || !exam.policy) {
      issues.push({ code: 'policy_missing', message: 'A security policy is required.' });
    } else {
      const policy = exam.policy;
      if (policy.monitoringEnabled && !policy.webcamRequired) {
        issues.push({
          code: 'monitoring_requires_webcam',
          message: 'Monitoring requires the webcam to be required.',
        });
      }
      const hasControls =
        policy.restrictCopyPaste ||
        policy.restrictPrinting ||
        policy.restrictExternalNavigation ||
        policy.restrictApplicationSwitching ||
        policy.restrictScreenCapture ||
        policy.webcamRequired ||
        policy.monitoringEnabled ||
        policy.authorizedExitBehavior !== 'ALLOW';
      if (!hasControls) {
        issues.push({
          code: 'no_controls',
          message: 'At least one lockdown or monitoring control must be enabled.',
        });
      }
    }

    if (issues.length > 0) {
      return { valid: false, issues };
    }

    await this.prisma.exam.update({
      where: { id },
      data: { status: 'PUBLISHED' },
    });
    await this.audit.record({
      actorId: actor.id,
      category: 'EXAM',
      action: 'exam.publish',
      targetType: 'exam',
      targetId: id,
      metadata: { summary: `Published exam "${exam.title}"` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { valid: true, issues: [] };
  }

  async archive(
    user: CurrentUser,
    id: string,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<ExamDetail> {
    const exam = await this.findOrThrow(id);
    await this.access.assertCanManage(user, exam.courseId);

    if (exam.status !== 'ARCHIVED') {
      await this.prisma.exam.update({
        where: { id },
        data: { status: 'ARCHIVED' },
      });
      await this.audit.record({
        actorId: actor.id,
        category: 'EXAM',
        action: 'exam.archive',
        targetType: 'exam',
        targetId: id,
        metadata: { summary: `Archived exam "${exam.title}"` },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }

    return this.get(actor, id);
  }

  async remove(
    user: CurrentUser,
    id: string,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<void> {
    const exam = await this.findOrThrow(id);
    await this.access.assertCanManage(user, exam.courseId);
    if (exam.status === 'PUBLISHED') {
      throw new BadRequestException(
        'Published exams must be archived before deletion',
      );
    }
    await this.prisma.exam.delete({ where: { id } });
    await this.audit.record({
      actorId: actor.id,
      category: 'EXAM',
      action: 'exam.delete',
      targetType: 'exam',
      targetId: id,
      metadata: { summary: `Deleted exam "${exam.title}"` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  private async resolvePolicyData(
    input: ExamPolicyInputDto,
    examTitle: string,
  ): Promise<PolicyData> {
    const data: PolicyData = {
      name: input.name?.trim() || `Policy for ${examTitle}`,
      description: null,
      ...DEFAULT_POLICY_FIELDS,
    };

    if (input.presetId) {
      const preset = await this.prisma.examPolicy.findFirst({
        where: { id: input.presetId, isPreset: true },
      });
      if (!preset) {
        throw new BadRequestException('Policy preset not found');
      }
      data.name = input.name?.trim() || preset.name;
      data.description = preset.description;
      data.restrictCopyPaste = preset.restrictCopyPaste;
      data.restrictPrinting = preset.restrictPrinting;
      data.restrictExternalNavigation = preset.restrictExternalNavigation;
      data.restrictApplicationSwitching = preset.restrictApplicationSwitching;
      data.restrictScreenCapture = preset.restrictScreenCapture;
      data.webcamRequired = preset.webcamRequired;
      data.monitoringEnabled = preset.monitoringEnabled;
      data.authorizedExitBehavior = preset.authorizedExitBehavior;
    }

    if (input.restrictCopyPaste !== undefined) {
      data.restrictCopyPaste = input.restrictCopyPaste;
    }
    if (input.restrictPrinting !== undefined) {
      data.restrictPrinting = input.restrictPrinting;
    }
    if (input.restrictExternalNavigation !== undefined) {
      data.restrictExternalNavigation = input.restrictExternalNavigation;
    }
    if (input.restrictApplicationSwitching !== undefined) {
      data.restrictApplicationSwitching = input.restrictApplicationSwitching;
    }
    if (input.restrictScreenCapture !== undefined) {
      data.restrictScreenCapture = input.restrictScreenCapture;
    }
    if (input.webcamRequired !== undefined) {
      data.webcamRequired = input.webcamRequired;
    }
    if (input.monitoringEnabled !== undefined) {
      data.monitoringEnabled = input.monitoringEnabled;
    }
    if (input.authorizedExitBehavior !== undefined) {
      data.authorizedExitBehavior = input.authorizedExitBehavior;
    }

    return data;
  }

  private async findOrThrow(id: string): Promise<ExamWithRelations> {
    const exam = await this.prisma.exam.findUnique({
      where: { id },
      include: {
        course: { select: { id: true, code: true, title: true, isActive: true } },
        policy: true,
      },
    });
    if (!exam) {
      throw new NotFoundException('Exam not found');
    }
    return exam;
  }

  private empty(query: ListExamsQuery): Paginated<ExamSummary> {
    return { items: [], total: 0, page: query.page, pageSize: query.pageSize };
  }
}
