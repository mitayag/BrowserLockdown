import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Student enrollment scoping (Phase 4). The platform stores only the
 * course↔student identifier pair; Canvas LTI launches populate it. A student
 * with no recorded enrollments keeps the Phase 3 fallback (all published exams
 * of active courses) so non-Canvas deployments still work.
 */
@Injectable()
export class EnrollmentService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Course ids the student is enrolled in, or `undefined` when no enrollments
   * are recorded (meaning "not scoped by Canvas").
   */
  async enrolledCourseIds(userId: string): Promise<string[] | undefined> {
    const rows = await this.prisma.courseEnrollment.findMany({
      where: { userId },
      select: { courseId: true },
    });
    if (rows.length === 0) {
      return undefined;
    }
    return rows.map((row) => row.courseId);
  }

  async isEnrolled(userId: string, courseId: string): Promise<boolean> {
    const count = await this.prisma.courseEnrollment.count({
      where: { userId, courseId },
    });
    return count > 0;
  }

  /** Idempotently record enrollment (used by student LTI launches). */
  async upsert(userId: string, courseId: string): Promise<void> {
    await this.prisma.courseEnrollment.upsert({
      where: { courseId_userId: { courseId, userId } },
      create: { courseId, userId },
      update: {},
    });
  }
}
