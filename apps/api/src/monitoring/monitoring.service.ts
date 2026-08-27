import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ExamSession,
  ExamSessionStatus,
  IncidentSeverity,
  IncidentStatus,
  Prisma,
  SessionEvent,
  SessionEventType,
  SessionIncident,
} from '@prisma/client';
import type {
  CurrentUser,
  MonitoringSessionDetail,
  MonitoringSessionSummary,
  SessionConnectivity,
  SessionEventCategory,
  SessionIncident as SessionIncidentDto,
  SessionTimelineEvent,
} from '@sep/types';
import { AuditService } from '../audit/audit.service';
import { CourseAccessService } from '../courses/course-access.service';
import { PrismaService } from '../prisma/prisma.service';

/** A STARTED session without a heartbeat for this long is considered stale. */
const STALE_MS = 90_000;
const LIST_CAP = 500;

export interface ListSessionsQuery {
  status?: ExamSessionStatus;
  courseId?: string;
  examId?: string;
  staleOnly?: boolean;
  search?: string;
  severity?: IncidentSeverity;
}

type SessionWithRelations = ExamSession & {
  student: { id: string; fullName: string; email: string };
  exam: {
    id: string;
    title: string;
    canvasUrl: string | null;
    course: { code: string; title: string };
  };
  _count: { events: number; incidents: number };
  incidents: { id: string; severity: IncidentSeverity }[];
};

const SEVERITY_ORDER: Record<IncidentSeverity, number> = {
  INFO: 0,
  WARNING: 1,
  CRITICAL: 2,
};

function maxSeverity(
  incidents: { severity: IncidentSeverity }[],
): IncidentSeverity | null {
  let max: IncidentSeverity | null = null;
  for (const incident of incidents) {
    if (max === null || SEVERITY_ORDER[incident.severity] > SEVERITY_ORDER[max]) {
      max = incident.severity;
    }
  }
  return max;
}

function eventCategory(type: SessionEventType): SessionEventCategory {
  switch (type) {
    case 'FOCUS_LOST':
    case 'EXIT_ATTEMPT':
      return 'POLICY';
    case 'ERROR':
      return 'TECHNICAL';
    default:
      return 'SYSTEM';
  }
}

function connectivity(
  session: Pick<SessionWithRelations, 'status' | 'lastHeartbeatAt' | 'exam'>,
  nowMs: number,
): SessionConnectivity {
  if (session.status === 'SUBMITTED' || session.status === 'ABORTED') {
    return 'ended';
  }
  if (session.exam.canvasUrl) {
    // SEB opens the Canvas quiz directly; no heartbeat is sent by the client.
    return 'no_monitoring';
  }
  if (session.status === 'PENDING') {
    return 'connected';
  }
  if (!session.lastHeartbeatAt) {
    return 'stale';
  }
  return nowMs - session.lastHeartbeatAt.getTime() > STALE_MS ? 'stale' : 'connected';
}

@Injectable()
export class MonitoringService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: CourseAccessService,
  ) {}

  async listSessions(
    user: CurrentUser,
    query: ListSessionsQuery,
  ): Promise<MonitoringSessionSummary[]> {
    const where: Prisma.ExamSessionWhereInput = {
      ...(await this.scope(user)),
    };
    if (query.status) {
      where.status = query.status;
    }
    if (query.examId) {
      where.examId = query.examId;
    }
    if (query.courseId) {
      where.exam = { courseId: query.courseId };
    }
    if (query.search) {
      where.OR = [
        { student: { fullName: { contains: query.search } } },
        { student: { email: { contains: query.search } } },
        { exam: { title: { contains: query.search } } },
      ];
    }
    if (query.severity) {
      where.incidents = {
        some: { status: 'OPEN', severity: query.severity },
      };
    }

    const rows = await this.prisma.examSession.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: LIST_CAP,
      include: {
        student: { select: { id: true, fullName: true, email: true } },
        exam: {
          include: { course: { select: { code: true, title: true } } },
        },
        _count: { select: { events: true, incidents: true } },
        incidents: {
          where: { status: 'OPEN' },
          select: { id: true, severity: true },
        },
      },
    });

    const now = Date.now();
    const summaries = rows.map((row) => this.toSummary(row as SessionWithRelations, now));
    if (query.staleOnly) {
      return summaries.filter((session) => session.connectivity === 'stale');
    }
    return summaries;
  }

  async getSession(user: CurrentUser, id: string): Promise<MonitoringSessionDetail> {
    const row = await this.prisma.examSession.findUnique({
      where: { id },
      include: {
        student: { select: { id: true, fullName: true, email: true } },
        exam: {
          include: { course: { select: { code: true, title: true } } },
        },
        _count: { select: { events: true, incidents: true } },
        incidents: {
          orderBy: { createdAt: 'desc' },
          include: { author: { select: { fullName: true } } },
        },
        events: { orderBy: { occurredAt: 'asc' } },
      },
    });
    if (!row) {
      throw new NotFoundException('Session not found');
    }
    await this.assertSessionAccess(user, row);

    const summary = this.toSummary(
      {
        ...row,
        incidents: row.incidents.filter((i) => i.status === 'OPEN'),
      } as SessionWithRelations,
      Date.now(),
    );

    return {
      ...summary,
      incidentCount: row.incidents.length,
      openIncidentCount: row.incidents.filter((i) => i.status === 'OPEN').length,
      events: row.events.map(toTimelineEvent),
      incidents: row.incidents.map(toIncidentDto),
    };
  }

  async createIncident(
    user: CurrentUser,
    sessionId: string,
    dto: { severity?: IncidentSeverity; category: string; note?: string },
  ): Promise<SessionIncidentDto> {
    const session = await this.prisma.examSession.findUnique({
      where: { id: sessionId },
      include: { exam: { select: { courseId: true, title: true } } },
    });
    if (!session) {
      throw new NotFoundException('Session not found');
    }
    await this.assertSessionAccess(user, session);

    const incident = await this.prisma.sessionIncident.create({
      data: {
        sessionId,
        authorId: user.id,
        severity: dto.severity ?? 'WARNING',
        category: dto.category.trim(),
        note: dto.note?.trim() || null,
        status: 'OPEN',
      },
      include: { author: { select: { fullName: true } } },
    });

    await this.audit.record({
      actorId: user.id,
      category: 'EXAM',
      action: 'incident.create',
      targetType: 'session',
      targetId: sessionId,
      metadata: {
        summary: `Incident flagged on "${session.exam.title}" (${incident.category})`,
      },
    });

    return toIncidentDto(incident);
  }

  async updateIncident(
    user: CurrentUser,
    incidentId: string,
    status: IncidentStatus,
  ): Promise<SessionIncidentDto> {
    const incident = await this.prisma.sessionIncident.findUnique({
      where: { id: incidentId },
      include: {
        session: { include: { exam: { select: { courseId: true, title: true } } } },
        author: { select: { fullName: true } },
      },
    });
    if (!incident) {
      throw new NotFoundException('Incident not found');
    }
    await this.assertSessionAccess(user, incident.session);

    const updated = await this.prisma.sessionIncident.update({
      where: { id: incidentId },
      data: {
        status,
        resolvedAt:
          status === 'RESOLVED' ? new Date() : incident.resolvedAt,
      },
      include: { author: { select: { fullName: true } } },
    });

    await this.audit.record({
      actorId: user.id,
      category: 'EXAM',
      action: 'incident.update',
      targetType: 'incident',
      targetId: incidentId,
      metadata: { summary: `Incident ${status.toLowerCase()} (${incident.category})` },
    });

    return toIncidentDto(updated);
  }

  // -------------------------------------------------------------------------

  private async scope(user: CurrentUser): Promise<Prisma.ExamSessionWhereInput> {
    if (user.role === 'ADMIN' || user.role === 'PROCTOR') {
      return {};
    }
    // FACULTY see only their assigned courses.
    const ids = await this.access.visibleCourseIds(user);
    if (!ids || ids.length === 0) {
      return { exam: { courseId: '__none__' } };
    }
    return { exam: { courseId: { in: ids } } };
  }

  private async assertSessionAccess(
    user: CurrentUser,
    session: { exam: { courseId: string } },
  ): Promise<void> {
    if (user.role === 'ADMIN' || user.role === 'PROCTOR') {
      return;
    }
    const ids = await this.access.visibleCourseIds(user);
    if (!ids || !ids.includes(session.exam.courseId)) {
      throw new ForbiddenException('You do not have access to this session');
    }
  }

  private toSummary(
    session: SessionWithRelations,
    nowMs: number,
  ): MonitoringSessionSummary {
    return {
      id: session.id,
      examId: session.examId,
      examTitle: session.exam.title,
      courseCode: session.exam.course.code,
      courseTitle: session.exam.course.title,
      studentId: session.studentId,
      studentName: session.student.fullName,
      studentEmail: session.student.email,
      status: session.status,
      startedAt: session.startedAt?.toISOString() ?? null,
      endedAt: session.endedAt?.toISOString() ?? null,
      lastHeartbeatAt: session.lastHeartbeatAt?.toISOString() ?? null,
      connectivity: connectivity(session, nowMs),
      eventCount: session._count.events,
      incidentCount: session._count.incidents,
      openIncidentCount: session.incidents.length,
      maxIncidentSeverity: maxSeverity(session.incidents),
    };
  }
}

function toTimelineEvent(event: SessionEvent): SessionTimelineEvent {
  return {
    id: event.id,
    type: event.type,
    category: eventCategory(event.type),
    message: event.message,
    occurredAt: event.occurredAt.toISOString(),
  };
}

function toIncidentDto(incident: SessionIncident & { author?: { fullName: string } | null }): SessionIncidentDto {
  return {
    id: incident.id,
    sessionId: incident.sessionId,
    authorId: incident.authorId,
    authorName: incident.author?.fullName ?? null,
    severity: incident.severity,
    status: incident.status,
    category: incident.category,
    note: incident.note,
    createdAt: incident.createdAt.toISOString(),
    resolvedAt: incident.resolvedAt?.toISOString() ?? null,
  };
}
