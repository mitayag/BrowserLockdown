import { ForbiddenException, Injectable } from '@nestjs/common';
import type { CurrentUser } from '@sep/types';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Centralizes course-level authorization. Administrators see/manage everything;
 * faculty can only access courses they are assigned to.
 */
@Injectable()
export class CourseAccessService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns the set of course ids the user may access, or `undefined` when the
   * user may access everything (administrator).
   */
  async visibleCourseIds(user: CurrentUser): Promise<string[] | undefined> {
    if (user.role === 'ADMIN') {
      return undefined;
    }
    if (user.role === 'FACULTY') {
      const rows = await this.prisma.courseInstructor.findMany({
        where: { userId: user.id },
        select: { courseId: true },
      });
      return rows.map((row) => row.courseId);
    }
    return [];
  }

  /** Throws when the user may not manage the given course. */
  async assertCanManage(user: CurrentUser, courseId: string): Promise<void> {
    if (user.role === 'ADMIN') {
      return;
    }
    if (user.role !== 'FACULTY') {
      throw new ForbiddenException('You do not have access to this course');
    }
    const count = await this.prisma.courseInstructor.count({
      where: { userId: user.id, courseId },
    });
    if (count === 0) {
      throw new ForbiddenException('You do not have access to this course');
    }
  }
}
