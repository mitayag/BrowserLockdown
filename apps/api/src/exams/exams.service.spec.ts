import { BadRequestException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { CourseAccessService } from '../courses/course-access.service';
import { EnrollmentService } from '../courses/enrollment.service';
import { PrismaService } from '../prisma/prisma.service';
import { ExamsService } from './exams.service';

const actor = {
  id: 'actor-1',
  email: 'faculty@hau.edu',
  fullName: 'Faculty',
  role: 'FACULTY',
  isActive: true,
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
} as const;

const meta = { ipAddress: '127.0.0.1', userAgent: 'jest' };

function makePolicy(overrides: Record<string, any> = {}) {
  return {
    id: 'p1',
    name: 'Policy',
    description: null,
    isPreset: false,
    restrictCopyPaste: true,
    restrictPrinting: false,
    restrictExternalNavigation: false,
    restrictApplicationSwitching: false,
    restrictScreenCapture: false,
    webcamRequired: false,
    monitoringEnabled: false,
    authorizedExitBehavior: 'SUBMIT',
    maxMonitors: 1,
    blockExternalStorage: false,
    deviceCheckRequired: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeExam(overrides: Record<string, any> = {}) {
  const policy = overrides.policy === null ? null : makePolicy(overrides.policy);
  return {
    id: 'e1',
    courseId: 'c1',
    title: 'Midterm Exam',
    description: null,
    status: 'DRAFT',
    policyId: policy ? policy.id : null,
    startsAt: null,
    endsAt: null,
    durationMinutes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    course: { id: 'c1', code: 'CS101', title: 'Intro', isActive: true },
    policy,
    ...overrides,
  };
}

describe('ExamsService', () => {
  let prisma: {
    exam: {
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
      findMany: jest.Mock;
    };
    examPolicy: { findFirst: jest.Mock; create: jest.Mock; update: jest.Mock };
  };
  let audit: { record: jest.Mock };
  let access: { assertCanManage: jest.Mock; visibleCourseIds: jest.Mock };
  let enrollments: { enrolledCourseIds: jest.Mock };
  let service: ExamsService;

  beforeEach(() => {
    prisma = {
      exam: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn(),
      },
      examPolicy: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    access = {
      assertCanManage: jest.fn().mockResolvedValue(undefined),
      visibleCourseIds: jest.fn().mockResolvedValue(['c1']),
    };
    enrollments = { enrolledCourseIds: jest.fn().mockResolvedValue(undefined) };
    service = new ExamsService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      access as unknown as CourseAccessService,
      enrollments as unknown as EnrollmentService,
    );
  });

  it('publishes a valid exam with lockdown controls', async () => {
    prisma.exam.findUnique.mockResolvedValue(makeExam());
    prisma.exam.update.mockResolvedValue({});

    const result = await service.publish(actor, 'e1', actor, meta);

    expect(result.valid).toBe(true);
    expect(prisma.exam.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'e1' }, data: { status: 'PUBLISHED' } }),
    );
  });

  it('blocks publishing when no policy is attached', async () => {
    prisma.exam.findUnique.mockResolvedValue(
      makeExam({ policyId: null, policy: null }),
    );

    const result = await service.publish(actor, 'e1', actor, meta);

    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain('policy_missing');
  });

  it('blocks publishing when monitoring is enabled without a required webcam', async () => {
    prisma.exam.findUnique.mockResolvedValue(
      makeExam({ policy: { monitoringEnabled: true, webcamRequired: false } }),
    );

    const result = await service.publish(actor, 'e1', actor, meta);

    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain(
      'monitoring_requires_webcam',
    );
  });

  it('blocks publishing when no lockdown or monitoring controls are enabled', async () => {
    prisma.exam.findUnique.mockResolvedValue(
      makeExam({
        policy: {
          restrictCopyPaste: false,
          restrictPrinting: false,
          restrictExternalNavigation: false,
          restrictApplicationSwitching: false,
          restrictScreenCapture: false,
          webcamRequired: false,
          monitoringEnabled: false,
          authorizedExitBehavior: 'ALLOW',
        },
      }),
    );

    const result = await service.publish(actor, 'e1', actor, meta);

    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain('no_controls');
  });

  it('blocks publishing when the course is inactive', async () => {
    prisma.exam.findUnique.mockResolvedValue(
      makeExam({ course: { id: 'c1', code: 'CS101', title: 'Intro', isActive: false } }),
    );

    const result = await service.publish(actor, 'e1', actor, meta);

    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain('course_inactive');
  });

  it('copies preset fields when creating an exam with a presetId', async () => {
    prisma.examPolicy.findFirst.mockResolvedValue(
      makePolicy({
        id: 'preset1',
        name: 'Strict',
        isPreset: true,
        restrictCopyPaste: true,
        restrictPrinting: true,
        authorizedExitBehavior: 'BLOCK',
      }),
    );
    prisma.examPolicy.create.mockResolvedValue(makePolicy({ id: 'p2' }));
    prisma.exam.create.mockResolvedValue(makeExam());

    await service.create(
      actor,
      {
        courseId: 'c1',
        title: 'Quiz',
        policy: { presetId: 'preset1' },
      },
      actor,
      meta,
    );

    expect(prisma.examPolicy.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          isPreset: false,
          name: 'Strict',
          restrictCopyPaste: true,
          restrictPrinting: true,
          authorizedExitBehavior: 'BLOCK',
        }),
      }),
    );
  });

  it('scopes exam listing to the faculty member courses', async () => {
    prisma.exam.count.mockResolvedValue(0);
    prisma.exam.findMany.mockResolvedValue([]);

    await service.list(actor, { page: 1, pageSize: 20, search: '' });

    expect(prisma.exam.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ courseId: { in: ['c1'] } }) }),
    );
  });

  it('scopes available exams to the student enrolled courses', async () => {
    enrollments.enrolledCourseIds.mockResolvedValue(['c1']);
    prisma.exam.findMany.mockResolvedValue([]);

    await service.listAvailable({ ...actor, role: 'STUDENT', id: 'student-1' });

    expect(prisma.exam.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ courseId: { in: ['c1'] } }),
      }),
    );
  });

  it('allows a legacy (unenrolled) student to launch any published exam', async () => {
    enrollments.enrolledCourseIds.mockResolvedValue(undefined);

    await expect(
      service.canStudentLaunch({ ...actor, role: 'STUDENT', id: 'student-1' }, 'c9'),
    ).resolves.toBe(true);
  });

  it('blocks a Canvas-provisioned student from launching an unenrolled course', async () => {
    enrollments.enrolledCourseIds.mockResolvedValue(['c1']);

    await expect(
      service.canStudentLaunch({ ...actor, role: 'STUDENT', id: 'student-1' }, 'c9'),
    ).resolves.toBe(false);
  });

  it('blocks publishing with an invalid max monitor count', async () => {
    prisma.exam.findUnique.mockResolvedValue(
      makeExam({ policy: { maxMonitors: 0 } }),
    );

    const result = await service.publish(actor, 'e1', actor, meta);

    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain('max_monitors_invalid');
  });

  it('blocks publishing external-storage blocking without a device check', async () => {
    prisma.exam.findUnique.mockResolvedValue(
      makeExam({ policy: { blockExternalStorage: true, deviceCheckRequired: false } }),
    );

    const result = await service.publish(actor, 'e1', actor, meta);

    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain(
      'external_storage_requires_device_check',
    );
  });

  it('publishes a device-check exam as a valid control', async () => {
    prisma.exam.findUnique.mockResolvedValue(
      makeExam({
        policy: {
          restrictCopyPaste: false,
          restrictPrinting: false,
          restrictExternalNavigation: false,
          restrictApplicationSwitching: false,
          restrictScreenCapture: false,
          webcamRequired: false,
          monitoringEnabled: false,
          authorizedExitBehavior: 'ALLOW',
          deviceCheckRequired: true,
          blockExternalStorage: true,
        },
      }),
    );
    prisma.exam.update.mockResolvedValue({});

    const result = await service.publish(actor, 'e1', actor, meta);

    expect(result.valid).toBe(true);
  });

  it('persists a Canvas quiz URL when provided', async () => {
    const canvasUrl = 'https://hau.instructure.com/courses/1/assignments/2';
    prisma.exam.create.mockResolvedValue(makeExam({ canvasUrl }));

    await service.create(
      actor,
      { courseId: 'c1', title: 'Quiz', canvasUrl },
      actor,
      meta,
    );

    expect(prisma.exam.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ canvasUrl }),
      }),
    );
  });

  it('rejects a Canvas URL without a protocol', async () => {
    await expect(
      service.create(
        actor,
        { courseId: 'c1', title: 'Quiz', canvasUrl: 'canvas.instructure.com/x' },
        actor,
        meta,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
