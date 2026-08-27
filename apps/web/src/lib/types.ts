/**
 * Client-side domain types. These mirror the shared `@sep/types` contracts
 * used by the API; keep them in sync when the API changes.
 */

export const USER_ROLES = ['ADMIN', 'FACULTY', 'PROCTOR', 'STUDENT'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  FACULTY: 'Faculty',
  PROCTOR: 'Proctor',
  STUDENT: 'Student',
};

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSessionResponse {
  user: CurrentUser;
  csrfToken: string;
}

export type AuditCategory =
  | 'AUTH'
  | 'USER'
  | 'SETTINGS'
  | 'SYSTEM'
  | 'COURSE'
  | 'EXAM'
  | 'POLICY'
  | 'INTEGRATION';

export const AUDIT_CATEGORIES: AuditCategory[] = [
  'AUTH',
  'USER',
  'SETTINGS',
  'SYSTEM',
  'COURSE',
  'EXAM',
  'POLICY',
  'INTEGRATION',
];

export interface AuditLogEntry {
  id: string;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  category: AuditCategory;
  action: string;
  targetType: string | null;
  targetId: string | null;
  summary: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface AppSetting {
  key: string;
  value: string;
  description: string | null;
  updatedAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface DashboardTotals {
  users: number;
  activeUsers: number;
  admins: number;
  faculty: number;
  proctors: number;
  students: number;
}

export interface DashboardSummary {
  user: CurrentUser;
  role: UserRole;
  totals: DashboardTotals | null;
  recentAudit: AuditLogEntry[];
  settings: AppSetting[];
}

// ---------------------------------------------------------------------------
// Courses, exams, and lockdown policies (Phase 2)
// ---------------------------------------------------------------------------

export const EXAM_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type ExamStatus = (typeof EXAM_STATUSES)[number];

export const EXAM_STATUS_LABELS: Record<ExamStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  ARCHIVED: 'Archived',
};

export const EXIT_BEHAVIORS = ['ALLOW', 'SUBMIT', 'BLOCK'] as const;
export type ExitBehavior = (typeof EXIT_BEHAVIORS)[number];

export const EXIT_BEHAVIOR_LABELS: Record<ExitBehavior, string> = {
  ALLOW: 'Allow exit',
  SUBMIT: 'Require submission',
  BLOCK: 'Block exit',
};

export interface PolicyFields {
  restrictCopyPaste: boolean;
  restrictPrinting: boolean;
  restrictExternalNavigation: boolean;
  restrictApplicationSwitching: boolean;
  restrictScreenCapture: boolean;
  webcamRequired: boolean;
  monitoringEnabled: boolean;
  authorizedExitBehavior: ExitBehavior;
  maxMonitors: number;
  blockExternalStorage: boolean;
  deviceCheckRequired: boolean;
}

export interface ExamPolicy extends PolicyFields {
  id: string;
  name: string;
  description: string | null;
  isPreset: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CourseSummary {
  id: string;
  code: string;
  title: string;
  description: string | null;
  term: string | null;
  isActive: boolean;
  instructorCount: number;
  examCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CourseInstructorRef {
  id: string;
  fullName: string;
  email: string;
}

export interface CourseDetail extends CourseSummary {
  instructors: CourseInstructorRef[];
}

export interface CourseSelectOption {
  id: string;
  code: string;
  title: string;
}

export interface ExamSummary {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  title: string;
  status: ExamStatus;
  startsAt: string | null;
  endsAt: string | null;
  durationMinutes: number | null;
  policyName: string | null;
  canvasUrl: string | null;
  deviceCheckRequired: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExamDetail extends ExamSummary {
  description: string | null;
  policy: ExamPolicy | null;
}

export interface PublishValidationIssue {
  code: string;
  message: string;
}

export interface PublishValidationResult {
  valid: boolean;
  issues: PublishValidationIssue[];
}

// ---------------------------------------------------------------------------
// Exam sessions and events (Phase 3)
// ---------------------------------------------------------------------------

export const EXAM_SESSION_STATUSES = [
  'PENDING',
  'STARTED',
  'SUBMITTED',
  'ABORTED',
] as const;
export type ExamSessionStatus = (typeof EXAM_SESSION_STATUSES)[number];

export const EXAM_SESSION_STATUS_LABELS: Record<ExamSessionStatus, string> = {
  PENDING: 'Pending',
  STARTED: 'In progress',
  SUBMITTED: 'Submitted',
  ABORTED: 'Aborted',
};

export const SESSION_EVENT_TYPES = [
  'HEARTBEAT',
  'FOCUS_LOST',
  'EXIT_ATTEMPT',
  'ERROR',
  'SUBMITTED',
  'POLICY_FETCH',
  'OTHER',
] as const;
export type SessionEventType = (typeof SESSION_EVENT_TYPES)[number];

export interface ExamSessionSummary {
  id: string;
  examId: string;
  studentId: string;
  status: ExamSessionStatus;
  startedAt: string | null;
  endedAt: string | null;
  lastHeartbeatAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExamSessionContext {
  token: string;
  session: ExamSessionSummary;
  exam: {
    id: string;
    title: string;
    courseCode: string;
    courseTitle: string;
    durationMinutes: number | null;
    endsAt: string | null;
    policy: ExamPolicy | null;
  };
}

export interface ExamLaunchResult {
  sessionId: string;
  token: string;
  startUrl: string;
  sebConfig: string;
}

// ---------------------------------------------------------------------------
// Canvas LTI 1.3 integration (Phase 4)
// ---------------------------------------------------------------------------

export interface ToolPublicJwk {
  kty: string;
  n: string;
  e: string;
  kid: string;
  alg: string;
  use: string;
}

export interface LtiConfigStatus {
  configured: boolean;
  issuer: string | null;
  clientIdPresent: boolean;
  deploymentId: string | null;
  authLoginUrl: string | null;
  authTokenUrl: string | null;
  jwksUrl: string | null;
  hasPrivateKey: boolean;
  hasPublicKey: boolean;
  missing: string[];
  loginUrl: string;
  launchUrl: string;
  toolPublicJwk: ToolPublicJwk | null;
}

export interface Lti11ConfigStatus {
  configured: boolean;
  consumerKey: string | null;
  hasSharedSecret: boolean;
  launchUrl: string;
  missing: string[];
}

export interface CanvasExamContext {
  id: string;
  title: string;
  courseCode: string;
  courseTitle: string;
  status: ExamStatus;
  canvasCourseId: string | null;
  canvasAssignmentId: string | null;
  ltiResourceLinkId: string | null;
  canvasUrl: string | null;
}

// ---------------------------------------------------------------------------
// Monitoring and incident review (Phase 5)
// ---------------------------------------------------------------------------

export const INCIDENT_SEVERITIES = ['INFO', 'WARNING', 'CRITICAL'] as const;
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number];

export const INCIDENT_SEVERITY_LABELS: Record<IncidentSeverity, string> = {
  INFO: 'Info',
  WARNING: 'Warning',
  CRITICAL: 'Critical',
};

export const INCIDENT_STATUSES = ['OPEN', 'REVIEWED', 'RESOLVED'] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const INCIDENT_STATUS_LABELS: Record<IncidentStatus, string> = {
  OPEN: 'Open',
  REVIEWED: 'Reviewed',
  RESOLVED: 'Resolved',
};

export type SessionEventCategory = 'TECHNICAL' | 'POLICY' | 'SYSTEM';

export interface SessionTimelineEvent {
  id: string;
  type: SessionEventType;
  category: SessionEventCategory;
  message: string | null;
  occurredAt: string;
}

export type SessionConnectivity =
  | 'connected'
  | 'stale'
  | 'ended'
  | 'no_monitoring';

export interface MonitoringSessionSummary {
  id: string;
  examId: string;
  examTitle: string;
  courseCode: string;
  courseTitle: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  status: ExamSessionStatus;
  startedAt: string | null;
  endedAt: string | null;
  lastHeartbeatAt: string | null;
  connectivity: SessionConnectivity;
  eventCount: number;
  incidentCount: number;
  openIncidentCount: number;
  maxIncidentSeverity: IncidentSeverity | null;
}

export interface SessionIncident {
  id: string;
  sessionId: string;
  authorId: string | null;
  authorName: string | null;
  severity: IncidentSeverity;
  status: IncidentStatus;
  category: string;
  note: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface MonitoringSessionDetail extends MonitoringSessionSummary {
  events: SessionTimelineEvent[];
  incidents: SessionIncident[];
}

