import type {
  AuditLog,
  Course,
  Exam,
  ExamPolicy,
  ExamSession,
  SessionEvent,
  User,
} from '@prisma/client';
import type {
  AuditLogEntry,
  CourseDetail,
  CourseSummary,
  CurrentUser,
  ExamDetail,
  ExamPolicy as ExamPolicyDto,
  ExamSessionSummary,
  ExamSummary,
  SessionEventRecord,
} from '@sep/types';

/** Map a Prisma User to the client-safe shape (never exposes the password hash). */
export function toCurrentUser(user: User): CurrentUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

type AuditLogWithActor = AuditLog & {
  actor: Pick<User, 'fullName' | 'email'> | null;
};

function metadataSummary(meta: unknown): string | null {
  if (meta && typeof meta === 'object' && !Array.isArray(meta)) {
    const summary = (meta as Record<string, unknown>).summary;
    if (typeof summary === 'string') {
      return summary;
    }
  }
  return null;
}

/** Map a Prisma AuditLog (with actor) to the client-facing audit entry. */
export function toAuditEntry(row: AuditLogWithActor): AuditLogEntry {
  return {
    id: row.id,
    actorId: row.actorId,
    actorName: row.actor?.fullName ?? null,
    actorEmail: row.actor?.email ?? null,
    category: row.category,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    summary: metadataSummary(row.metadata),
    ipAddress: row.ipAddress,
    createdAt: row.createdAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Phase 2 mappers
// ---------------------------------------------------------------------------

export function toPolicy(row: ExamPolicy): ExamPolicyDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isPreset: row.isPreset,
    restrictCopyPaste: row.restrictCopyPaste,
    restrictPrinting: row.restrictPrinting,
    restrictExternalNavigation: row.restrictExternalNavigation,
    restrictApplicationSwitching: row.restrictApplicationSwitching,
    restrictScreenCapture: row.restrictScreenCapture,
    webcamRequired: row.webcamRequired,
    monitoringEnabled: row.monitoringEnabled,
    authorizedExitBehavior: row.authorizedExitBehavior,
    maxMonitors: row.maxMonitors,
    blockExternalStorage: row.blockExternalStorage,
    deviceCheckRequired: row.deviceCheckRequired,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

type CourseWithCounts = Course & {
  _count: { instructors: number; exams: number };
};

type CourseWithInstructors = CourseWithCounts & {
  instructors: { user: Pick<User, 'id' | 'fullName' | 'email'> }[];
};

export function toCourseSummary(row: CourseWithCounts): CourseSummary {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
    term: row.term,
    isActive: row.isActive,
    instructorCount: row._count.instructors,
    examCount: row._count.exams,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toCourseDetail(row: CourseWithInstructors): CourseDetail {
  return {
    ...toCourseSummary(row),
    instructors: row.instructors.map((instructor) => ({
      id: instructor.user.id,
      fullName: instructor.user.fullName,
      email: instructor.user.email,
    })),
  };
}

type ExamWithRelations = Exam & {
  course: Pick<Course, 'code' | 'title'>;
  policy: ExamPolicy | null;
};

export function toExamSummary(row: ExamWithRelations): ExamSummary {
  return {
    id: row.id,
    courseId: row.courseId,
    courseCode: row.course.code,
    courseTitle: row.course.title,
    title: row.title,
    status: row.status,
    startsAt: row.startsAt?.toISOString() ?? null,
    endsAt: row.endsAt?.toISOString() ?? null,
    durationMinutes: row.durationMinutes,
    policyName: row.policy?.name ?? null,
    canvasUrl: row.canvasUrl,
    deviceCheckRequired: row.policy?.deviceCheckRequired ?? false,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toExamDetail(row: ExamWithRelations): ExamDetail {
  return {
    ...toExamSummary(row),
    description: row.description,
    policy: row.policy ? toPolicy(row.policy) : null,
    canvasUrl: row.canvasUrl,
  };
}

// ---------------------------------------------------------------------------
// Phase 3 mappers
// ---------------------------------------------------------------------------

export function toExamSessionSummary(row: ExamSession): ExamSessionSummary {
  return {
    id: row.id,
    examId: row.examId,
    studentId: row.studentId,
    status: row.status,
    startedAt: row.startedAt?.toISOString() ?? null,
    endedAt: row.endedAt?.toISOString() ?? null,
    lastHeartbeatAt: row.lastHeartbeatAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toSessionEvent(row: SessionEvent): SessionEventRecord {
  return {
    id: row.id,
    sessionId: row.sessionId,
    type: row.type,
    message: row.message,
    occurredAt: row.occurredAt.toISOString(),
  };
}
