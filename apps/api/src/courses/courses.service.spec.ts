import { BadRequestException, ConflictException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CourseAccessService } from './course-access.service';
import { CoursesService } from './courses.service';

const actor = {
  id: 'actor-1',
  email: 'admin@hau.edu',
  fullName: 'Admin',
  role: 'ADMIN',
  isActive: true,
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
} as const;

const meta = { ipAddress: '127.0.0.1', userAgent: 'jest' };

describe('CoursesService', () => {
  let prisma: {
    course: {
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
      findMany: jest.Mock;
    };
    courseInstructor: { deleteMany: jest.Mock; createMany: jest.Mock };
    user: { findMany: jest.Mock };
  };
  let audit: { record: jest.Mock };
  let access: { visibleCourseIds: jest.Mock; assertCanManage: jest.Mock };
  let service: CoursesService;

  beforeEach(() => {
    prisma = {
      course: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn(),
      },
      courseInstructor: { deleteMany: jest.fn(), createMany: jest.fn() },
      user: { findMany: jest.fn() },
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    access = {
      visibleCourseIds: jest.fn().mockResolvedValue(undefined),
      assertCanManage: jest.fn().mockResolvedValue(undefined),
    };
    service = new CoursesService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      access as unknown as CourseAccessService,
    );
  });

  it('rejects a duplicate course code', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 'existing' });

    await expect(
      service.create(
        { code: 'cs101', title: 'Intro to CS' },
        actor,
        meta,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.course.findUnique).toHaveBeenCalledWith({
      where: { code: 'CS101' },
    });
  });

  it('scopes faculty listing to assigned courses', async () => {
    access.visibleCourseIds.mockResolvedValue(['c1']);
    prisma.course.count.mockResolvedValue(0);
    prisma.course.findMany.mockResolvedValue([]);

    await service.list(
      { ...actor, role: 'FACULTY' },
      { page: 1, pageSize: 20, search: '' },
    );

    expect(prisma.course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { in: ['c1'] } }),
      }),
    );
  });

  it('rejects instructor assignment containing non-faculty users', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 'c1', code: 'CS101' });
    prisma.user.findMany.mockResolvedValue([{ id: 'faculty-1' }]);

    await expect(
      service.setInstructors(
        'c1',
        { instructorIds: ['faculty-1', 'student-9'] },
        actor,
        meta,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
