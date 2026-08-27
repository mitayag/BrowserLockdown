import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ConfigService } from '../config/config.service';
import { EnrollmentService } from '../courses/enrollment.service';
import { PrismaService } from '../prisma/prisma.service';
import { SebService } from '../seb/seb.service';
import { SessionsService } from './sessions.service';

const student = {
  id: 'student-1',
  email: 'student@hau.edu',
  fullName: 'Student',
  role: 'STUDENT',
  isActive: true,
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
} as const;

const req = { ip: '127.0.0.1', headers: { 'user-agent': 'jest' } };

describe('SessionsService', () => {
  let prisma: {
    exam: { findUnique: jest.Mock };
    examSession: {
      create: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
    sessionEvent: { create: jest.Mock };
    deviceReadiness: { create: jest.Mock; findFirst: jest.Mock };
    readinessToken: { create: jest.Mock; findUnique: jest.Mock; delete: jest.Mock };
  };
  let seb: {
    generateConfigKey: jest.Mock;
    hashConfigKey: jest.Mock;
    hashToken: jest.Mock;
    generateConfig: jest.Mock;
    verifySebRequest: jest.Mock;
  };
  let audit: { record: jest.Mock };
  let enrollments: { enrolledCourseIds: jest.Mock };
  let service: SessionsService;

  beforeEach(() => {
    prisma = {
      exam: { findUnique: jest.fn() },
      examSession: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
      sessionEvent: { create: jest.fn() },
      deviceReadiness: { create: jest.fn(), findFirst: jest.fn() },
      readinessToken: { create: jest.fn(), findUnique: jest.fn(), delete: jest.fn().mockResolvedValue(undefined) },
    };
    seb = {
      generateConfigKey: jest.fn().mockReturnValue('config-key'),
      hashConfigKey: jest.fn().mockReturnValue('config-key-hash'),
      hashToken: jest.fn().mockReturnValue('token-hash'),
      generateConfig: jest.fn().mockReturnValue('<plist/>'),
      verifySebRequest: jest.fn().mockReturnValue(true),
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    enrollments = { enrolledCourseIds: jest.fn().mockResolvedValue(undefined) };
    service = new SessionsService(
      prisma as unknown as PrismaService,
      seb as unknown as SebService,
      audit as unknown as AuditService,
      { config: { webUrl: 'http://localhost:3002' } } as unknown as ConfigService,
      enrollments as unknown as EnrollmentService,
    );
  });

  it('launches a published exam and returns a SEB config', async () => {
    prisma.exam.findUnique.mockResolvedValue({
      id: 'exam-1',
      courseId: 'course-1',
      status: 'PUBLISHED',
      title: 'Midterm',
      policy: null,
      course: { isActive: true },
    });
    prisma.examSession.create.mockResolvedValue({ id: 'session-1' });

    const result = await service.launch(student, 'exam-1', req as never);

    expect(prisma.examSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          examId: 'exam-1',
          studentId: 'student-1',
          launchTokenHash: 'token-hash',
          configKeyHash: 'config-key-hash',
        }),
      }),
    );
    expect(result.startUrl).toContain('http://localhost:3002/exam?token=');
    expect(result.sebConfig).toBe('<plist/>');
  });

  it('opens the Canvas quiz directly when the exam has a canvasUrl', async () => {
    const canvasUrl = 'https://hau.instructure.com/courses/9/assignments/7';
    prisma.exam.findUnique.mockResolvedValue({
      id: 'exam-1',
      courseId: 'course-1',
      status: 'PUBLISHED',
      title: 'Midterm',
      canvasUrl,
      policy: null,
      course: { isActive: true },
    });
    prisma.examSession.create.mockResolvedValue({ id: 'session-1' });

    const result = await service.launch(student, 'exam-1', req as never);

    expect(prisma.examSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'STARTED',
          startedAt: expect.any(Date),
        }),
      }),
    );
    expect(result.startUrl).toBe(canvasUrl);
    expect(seb.generateConfig).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ startUrl: canvasUrl }),
    );
  });

  it('rejects launching a non-published exam', async () => {
    prisma.exam.findUnique.mockResolvedValue({
      id: 'exam-1',
      courseId: 'course-1',
      status: 'DRAFT',
      policy: null,
      course: { isActive: true },
    });

    await expect(
      service.launch(student, 'exam-1', req as never),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a Canvas-provisioned student launching an unenrolled course', async () => {
    enrollments.enrolledCourseIds.mockResolvedValue(['course-other']);
    prisma.exam.findUnique.mockResolvedValue({
      id: 'exam-1',
      courseId: 'course-1',
      status: 'PUBLISHED',
      title: 'Midterm',
      policy: null,
      course: { isActive: true },
    });

    await expect(
      service.launch(student, 'exam-1', req as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('marks a pending session started on first access', async () => {
    prisma.examSession.findUnique.mockResolvedValue({
      id: 'session-1',
      examId: 'exam-1',
      studentId: 'student-1',
      status: 'PENDING',
      startedAt: null,
      endedAt: null,
      lastHeartbeatAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      launchTokenHash: 'token-hash',
      configKeyHash: 'config-key-hash',
      deviceInfo: null,
      exam: {
        id: 'exam-1',
        title: 'Midterm',
        courseId: 'course-1',
        description: null,
        status: 'PUBLISHED',
        policyId: null,
        startsAt: null,
        endsAt: null,
        durationMinutes: 60,
        createdAt: new Date(),
        updatedAt: new Date(),
        course: { code: 'CS101', title: 'Intro' },
        policy: null,
      },
    });
    prisma.examSession.update.mockResolvedValue({});

    const context = await service.getCurrent('token', req as never);

    expect(context.session.status).toBe('STARTED');
    expect(prisma.examSession.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'session-1' },
        data: expect.objectContaining({ status: 'STARTED' }),
      }),
    );
  });

  it('rejects an invalid launch token', async () => {
    prisma.examSession.findUnique.mockResolvedValue(null);
    await expect(
      service.getCurrent('bad-token', req as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('submits an active session', async () => {
    prisma.examSession.findUnique.mockResolvedValue({
      id: 'session-1',
      examId: 'exam-1',
      studentId: 'student-1',
      status: 'STARTED',
      startedAt: new Date(),
      endedAt: null,
      lastHeartbeatAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      launchTokenHash: 'token-hash',
      configKeyHash: 'config-key-hash',
      deviceInfo: null,
      exam: {
        id: 'exam-1',
        title: 'Midterm',
        courseId: 'course-1',
        description: null,
        status: 'PUBLISHED',
        policyId: null,
        startsAt: null,
        endsAt: null,
        durationMinutes: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        course: { code: 'CS101', title: 'Intro' },
        policy: null,
      },
    });

    const result = await service.submit('token', req as never);
    expect(result.status).toBe('SUBMITTED');
    expect(prisma.examSession.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'session-1' },
        data: expect.objectContaining({ status: 'SUBMITTED' }),
      }),
    );
  });

  it('records a compliant readiness report', async () => {
    prisma.exam.findUnique.mockResolvedValue({
      id: 'exam-1',
      courseId: 'course-1',
      status: 'PUBLISHED',
      course: { isActive: true },
      policy: { maxMonitors: 1, blockExternalStorage: false, deviceCheckRequired: true },
    });
    prisma.deviceReadiness.create.mockResolvedValue({
      monitorCount: 1,
      removableStorageDetected: false,
    });

    const result = await service.reportReadiness(
      student,
      'exam-1',
      { monitorCount: 1, removableStorageDetected: false },
    );

    expect(result.compliant).toBe(true);
    expect(result.issues).toHaveLength(0);
    expect(prisma.deviceReadiness.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        studentId: 'student-1',
        examId: 'exam-1',
        monitorCount: 1,
        removableStorageDetected: false,
      }),
    });
  });

  it('returns a non-compliant verdict for multiple monitors and storage', async () => {
    prisma.exam.findUnique.mockResolvedValue({
      id: 'exam-1',
      courseId: 'course-1',
      status: 'PUBLISHED',
      course: { isActive: true },
      policy: { maxMonitors: 1, blockExternalStorage: true, deviceCheckRequired: true },
    });
    prisma.deviceReadiness.create.mockResolvedValue({
      monitorCount: 2,
      removableStorageDetected: true,
    });

    const result = await service.reportReadiness(
      student,
      'exam-1',
      { monitorCount: 2, removableStorageDetected: true },
    );

    expect(result.compliant).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['multiple_monitors', 'external_storage_detected']),
    );
  });

  it('blocks launch when a device check is required but no report exists', async () => {
    prisma.exam.findUnique.mockResolvedValue({
      id: 'exam-1',
      courseId: 'course-1',
      status: 'PUBLISHED',
      title: 'Midterm',
      course: { isActive: true },
      policy: { deviceCheckRequired: true },
    });
    prisma.deviceReadiness.findFirst.mockResolvedValue(null);

    await expect(
      service.launch(student, 'exam-1', req as never),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('blocks launch when the latest readiness report is non-compliant', async () => {
    prisma.exam.findUnique.mockResolvedValue({
      id: 'exam-1',
      courseId: 'course-1',
      status: 'PUBLISHED',
      title: 'Midterm',
      course: { isActive: true },
      policy: { maxMonitors: 1, blockExternalStorage: false, deviceCheckRequired: true },
    });
    prisma.deviceReadiness.findFirst.mockResolvedValue({
      monitorCount: 2,
      removableStorageDetected: false,
    });

    await expect(
      service.launch(student, 'exam-1', req as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('issues a one-time readiness link with a custom-protocol URL', async () => {
    prisma.exam.findUnique.mockResolvedValue({
      id: 'exam-1',
      courseId: 'course-1',
      status: 'PUBLISHED',
      title: 'Midterm',
      policy: null,
      course: { isActive: true },
    });

    const link = await service.issueReadinessLink(student, 'exam-1');

    expect(prisma.readinessToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        studentId: 'student-1',
        examId: 'exam-1',
        tokenHash: 'token-hash',
      }),
    });
    expect(link.url).toContain('browserlockdown://check?');
    expect(link.url).toContain('exam=exam-1');
  });

  it('records a readiness report from a valid token', async () => {
    prisma.readinessToken.findUnique.mockResolvedValue({
      tokenHash: 'token-hash',
      studentId: 'student-1',
      examId: 'exam-1',
      expiresAt: new Date(Date.now() + 60_000),
    });
    prisma.exam.findUnique.mockResolvedValue({
      id: 'exam-1',
      title: 'Midterm',
      policy: { maxMonitors: 1, blockExternalStorage: false, deviceCheckRequired: true },
    });
    prisma.deviceReadiness.create.mockResolvedValue({
      monitorCount: 1,
      removableStorageDetected: false,
    });

    const result = await service.reportReadinessByToken('token', {
      monitorCount: 1,
      removableStorageDetected: false,
    });

    expect(result.compliant).toBe(true);
    expect(prisma.readinessToken.delete).toHaveBeenCalledWith({
      where: { tokenHash: 'token-hash' },
    });
  });

  it('rejects an expired readiness token', async () => {
    prisma.readinessToken.findUnique.mockResolvedValue({
      tokenHash: 'token-hash',
      studentId: 'student-1',
      examId: 'exam-1',
      expiresAt: new Date(Date.now() - 60_000),
    });

    await expect(
      service.reportReadinessByToken('token', {
        monitorCount: 1,
        removableStorageDetected: false,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
