import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ConfigService } from '../config/config.service';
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
  };
  let seb: {
    generateConfigKey: jest.Mock;
    hashConfigKey: jest.Mock;
    hashToken: jest.Mock;
    generateConfig: jest.Mock;
    verifySebRequest: jest.Mock;
  };
  let audit: { record: jest.Mock };
  let service: SessionsService;

  beforeEach(() => {
    prisma = {
      exam: { findUnique: jest.fn() },
      examSession: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
      sessionEvent: { create: jest.fn() },
    };
    seb = {
      generateConfigKey: jest.fn().mockReturnValue('config-key'),
      hashConfigKey: jest.fn().mockReturnValue('config-key-hash'),
      hashToken: jest.fn().mockReturnValue('token-hash'),
      generateConfig: jest.fn().mockReturnValue('<plist/>'),
      verifySebRequest: jest.fn().mockReturnValue(true),
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    service = new SessionsService(
      prisma as unknown as PrismaService,
      seb as unknown as SebService,
      audit as unknown as AuditService,
      { config: { webUrl: 'http://localhost:3002' } } as unknown as ConfigService,
    );
  });

  it('launches a published exam and returns a SEB config', async () => {
    prisma.exam.findUnique.mockResolvedValue({
      id: 'exam-1',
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

  it('rejects launching a non-published exam', async () => {
    prisma.exam.findUnique.mockResolvedValue({
      id: 'exam-1',
      status: 'DRAFT',
      policy: null,
      course: { isActive: true },
    });

    await expect(
      service.launch(student, 'exam-1', req as never),
    ).rejects.toBeInstanceOf(BadRequestException);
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
});
