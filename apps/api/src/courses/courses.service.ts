import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { CourseDetail, CourseSummary, CurrentUser, Paginated } from '@sep/types';
import { toCourseDetail, toCourseSummary } from '../common/mappers';
import type { ClientMeta } from '../common/http.utils';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CourseAccessService } from './course-access.service';
import { AssignInstructorsDto } from './dto/assign-instructors.dto';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

export interface ListCoursesQuery {
  page: number;
  pageSize: number;
  search: string;
}

export interface CourseSelectOption {
  id: string;
  code: string;
  title: string;
}

@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: CourseAccessService,
  ) {}

  async list(
    user: CurrentUser,
    query: ListCoursesQuery,
  ): Promise<Paginated<CourseSummary>> {
    const where: Prisma.CourseWhereInput = {};
    const visible = await this.access.visibleCourseIds(user);
    if (visible !== undefined) {
      if (visible.length === 0) {
        return {
          items: [],
          total: 0,
          page: query.page,
          pageSize: query.pageSize,
        };
      }
      where.id = { in: visible };
    }
    if (query.search) {
      where.OR = [
        { code: { contains: query.search } },
        { title: { contains: query.search } },
      ];
    }

    const skip = (query.page - 1) * query.pageSize;
    const [total, rows] = await Promise.all([
      this.prisma.course.count({ where }),
      this.prisma.course.findMany({
        where,
        orderBy: { code: 'asc' },
        skip,
        take: query.pageSize,
        include: { _count: { select: { instructors: true, exams: true } } },
      }),
    ]);

    return {
      items: rows.map(toCourseSummary),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /** Lightweight list for dropdowns (visible, active courses). */
  async listForSelect(user: CurrentUser): Promise<CourseSelectOption[]> {
    const where: Prisma.CourseWhereInput = { isActive: true };
    const visible = await this.access.visibleCourseIds(user);
    if (visible !== undefined) {
      if (visible.length === 0) {
        return [];
      }
      where.id = { in: visible };
    }
    return this.prisma.course.findMany({
      where,
      orderBy: { code: 'asc' },
      select: { id: true, code: true, title: true },
    });
  }

  async get(user: CurrentUser, id: string): Promise<CourseDetail> {
    await this.access.assertCanManage(user, id);
    const row = await this.prisma.course.findUnique({
      where: { id },
      include: {
        instructors: {
          include: { user: { select: { id: true, fullName: true, email: true } } },
        },
        _count: { select: { instructors: true, exams: true } },
      },
    });
    if (!row) {
      throw new NotFoundException('Course not found');
    }
    return toCourseDetail(row);
  }

  async create(
    dto: CreateCourseDto,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<CourseDetail> {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.course.findUnique({ where: { code } });
    if (existing) {
      throw new ConflictException('A course with this code already exists');
    }

    const row = await this.prisma.course.create({
      data: {
        code,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        term: dto.term?.trim() || null,
      },
    });

    await this.audit.record({
      actorId: actor.id,
      category: 'COURSE',
      action: 'course.create',
      targetType: 'course',
      targetId: row.id,
      metadata: { summary: `Created course ${row.code} — ${row.title}` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.get(actor, row.id);
  }

  async update(
    id: string,
    dto: UpdateCourseDto,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<CourseDetail> {
    const existing = await this.prisma.course.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Course not found');
    }

    const data: Prisma.CourseUpdateInput = {};
    const changes: string[] = [];

    if (dto.code !== undefined && dto.code.trim().toUpperCase() !== existing.code) {
      const code = dto.code.trim().toUpperCase();
      const duplicate = await this.prisma.course.findUnique({ where: { code } });
      if (duplicate) {
        throw new ConflictException('A course with this code already exists');
      }
      data.code = code;
      changes.push('code');
    }
    if (dto.title !== undefined && dto.title.trim() !== existing.title) {
      data.title = dto.title.trim();
      changes.push('title');
    }
    if (dto.description !== undefined) {
      data.description = dto.description.trim() || null;
      changes.push('description');
    }
    if (dto.term !== undefined) {
      data.term = dto.term.trim() || null;
      changes.push('term');
    }
    if (dto.isActive !== undefined && dto.isActive !== existing.isActive) {
      data.isActive = dto.isActive;
      changes.push(`active → ${dto.isActive}`);
    }

    if (Object.keys(data).length === 0) {
      return this.get(actor, id);
    }

    await this.prisma.course.update({ where: { id }, data });
    await this.audit.record({
      actorId: actor.id,
      category: 'COURSE',
      action: 'course.update',
      targetType: 'course',
      targetId: id,
      metadata: {
        summary: `Updated course ${existing.code}: ${changes.join(', ')}`,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return this.get(actor, id);
  }

  async archive(id: string, actor: CurrentUser, meta: ClientMeta): Promise<CourseDetail> {
    const existing = await this.prisma.course.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Course not found');
    }
    if (!existing.isActive) {
      return this.get(actor, id);
    }

    await this.prisma.course.update({
      where: { id },
      data: { isActive: false },
    });
    await this.audit.record({
      actorId: actor.id,
      category: 'COURSE',
      action: 'course.archive',
      targetType: 'course',
      targetId: id,
      metadata: { summary: `Archived course ${existing.code}` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return this.get(actor, id);
  }

  async setInstructors(
    id: string,
    dto: AssignInstructorsDto,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<CourseDetail> {
    const course = await this.prisma.course.findUnique({ where: { id } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const users = await this.prisma.user.findMany({
      where: { id: { in: dto.instructorIds }, role: 'FACULTY', isActive: true },
      select: { id: true },
    });
    if (users.length !== new Set(dto.instructorIds).size) {
      throw new BadRequestException(
        'Instructors must be active users with the Faculty role',
      );
    }

    await this.prisma.$transaction([
      this.prisma.courseInstructor.deleteMany({ where: { courseId: id } }),
      this.prisma.courseInstructor.createMany({
        data: dto.instructorIds.map((userId) => ({ courseId: id, userId })),
      }),
    ]);

    await this.audit.record({
      actorId: actor.id,
      category: 'COURSE',
      action: 'course.instructors',
      targetType: 'course',
      targetId: id,
      metadata: {
        summary: `Updated instructors for course ${course.code}`,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.get(actor, id);
  }
}
