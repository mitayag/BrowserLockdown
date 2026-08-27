import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { CourseAccessService } from '../courses/course-access.service';
import { PrismaService } from '../prisma/prisma.service';
import { MonitoringService } from './monitoring.service';

const admin = {
  id: 'admin-1',
  email: 'admin@hau.edu',
  fullName: 'Admin',
  role: 'ADMIN',
  isActive: true,
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
} as const;

function makeSession(overrides: Record<string, any> = {}) {
  return {
    id: 'session-1',
    examId: 'exam-1',
    studentId: 'student-1',
    status: 'STARTED',
    startedAt: new Date(),
    endedAt: null,
    lastHeartbeatAt: new Date(),
    deviceInfo: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    student: { id: 'student-1', fullName: 'Student One', email: 's@hau.edu' },
    exam: {
      id: 'exam-1',
      title: 'Midterm',
      canvasUrl: null,
      course: { code: 'CS101', title: 'Intro' },
    },
    _count: { events: 3, incidents: 1 },
    incidents: [{ id: 'inc-1', severity: 'WARNING' }],
    ...overrides,
  };
}

describe('MonitoringService', () => {
  let prisma: {
    examSession: { findMany: jest.Mock; findUnique: jest.Mock };
    sessionIncident: { create: jest.Mock; update: jest.Mock; findUnique: jest.Mock };
  };
  let audit: { record: jest.Mock };
  let access: { visibleCourseIds: jest.Mock };
  let service: MonitoringService;

  beforeEach(() => {
    prisma = {
      examSession: { findMany: jest.fn(), findUnique: jest.fn() },
      sessionIncident: { create: jest.fn(), update: jest.fn(), findUnique: jest.fn() },
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    access = { visibleCourseIds: jest.fn().mockResolvedValue(undefined) };
    service = new MonitoringService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      access as unknown as CourseAccessService,
    );
  });

  it('scopes faculty sessions to their assigned courses', async () => {
    access.visibleCourseIds.mockResolvedValue(['c1']);
    prisma.examSession.findMany.mockResolvedValue([]);

    await service.listSessions({ ...admin, role: 'FACULTY' }, {});

    expect(prisma.examSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ exam: { courseId: { in: ['c1'] } } }),
      }),
    );
  });

  it('classifies session connectivity', async () => {
    const now = Date.now();
    prisma.examSession.findMany.mockResolvedValue([
      makeSession({ id: 'a', lastHeartbeatAt: new Date(now) }),
      makeSession({ id: 'b', lastHeartbeatAt: new Date(now - 10 * 60 * 1000) }),
      makeSession({
        id: 'c',
        lastHeartbeatAt: null,
        exam: { id: 'exam-1', title: 'Midterm', canvasUrl: 'https://canvas.test/x', course: { code: 'CS101', title: 'Intro' } },
      }),
      makeSession({ id: 'd', status: 'SUBMITTED', lastHeartbeatAt: null }),
    ]);

    const result = await service.listSessions(admin, {});

    expect(result.map((session) => session.connectivity)).toEqual([
      'connected',
      'stale',
      'no_monitoring',
      'ended',
    ]);
  });

  it('applies a search filter across student and exam', async () => {
    prisma.examSession.findMany.mockResolvedValue([]);

    await service.listSessions(admin, { search: 'jane' });

    expect(prisma.examSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { student: { fullName: { contains: 'jane' } } },
            { student: { email: { contains: 'jane' } } },
            { exam: { title: { contains: 'jane' } } },
          ]),
        }),
      }),
    );
  });

  it('filters sessions by open incident severity', async () => {
    prisma.examSession.findMany.mockResolvedValue([]);

    await service.listSessions(admin, { severity: 'CRITICAL' });

    expect(prisma.examSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          incidents: { some: { status: 'OPEN', severity: 'CRITICAL' } },
        }),
      }),
    );
  });

  it('reports the highest open incident severity', async () => {
    prisma.examSession.findMany.mockResolvedValue([
      makeSession({
        id: 'a',
        incidents: [
          { id: 'i1', severity: 'INFO' },
          { id: 'i2', severity: 'CRITICAL' },
        ],
      }),
    ]);

    const result = await service.listSessions(admin, {});

    expect(result[0].maxIncidentSeverity).toBe('CRITICAL');
  });

  it('creates an incident and audits it', async () => {
    prisma.examSession.findUnique.mockResolvedValue({
      id: 'session-1',
      exam: { courseId: 'c1', title: 'Midterm' },
    });
    prisma.sessionIncident.create.mockResolvedValue({
      id: 'inc-1',
      sessionId: 'session-1',
      authorId: 'admin-1',
      author: { fullName: 'Admin' },
      severity: 'WARNING',
      status: 'OPEN',
      category: 'POLICY',
      note: 'Looked away',
      createdAt: new Date(),
      resolvedAt: null,
    });

    const incident = await service.createIncident(admin, 'session-1', {
      category: 'POLICY',
      note: 'Looked away',
    });

    expect(incident.category).toBe('POLICY');
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'incident.create' }),
    );
  });

  it('resolves an incident and sets resolvedAt', async () => {
    prisma.sessionIncident.findUnique.mockResolvedValue({
      id: 'inc-1',
      sessionId: 'session-1',
      authorId: 'admin-1',
      author: { fullName: 'Admin' },
      severity: 'WARNING',
      status: 'OPEN',
      category: 'POLICY',
      note: null,
      createdAt: new Date(),
      resolvedAt: null,
      session: { exam: { courseId: 'c1', title: 'Midterm' } },
    });
    prisma.sessionIncident.update.mockResolvedValue({
      id: 'inc-1',
      sessionId: 'session-1',
      authorId: 'admin-1',
      author: { fullName: 'Admin' },
      severity: 'WARNING',
      status: 'RESOLVED',
      category: 'POLICY',
      note: null,
      createdAt: new Date(),
      resolvedAt: new Date(),
    });

    const incident = await service.updateIncident(admin, 'inc-1', 'RESOLVED');

    expect(incident.status).toBe('RESOLVED');
    expect(incident.resolvedAt).not.toBeNull();
  });

  it('rejects faculty access to a session outside their courses', async () => {
    access.visibleCourseIds.mockResolvedValue(['other-course']);
    prisma.examSession.findUnique.mockResolvedValue({
      id: 'session-1',
      exam: { courseId: 'c1', title: 'Midterm' },
    });

    await expect(
      service.createIncident({ ...admin, role: 'FACULTY' }, 'session-1', {
        category: 'POLICY',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('throws when a session is not found', async () => {
    prisma.examSession.findUnique.mockResolvedValue(null);

    await expect(service.getSession(admin, 'missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
