/**
 * Shared TypeScript types for the Secure Exam & Proctoring Platform.
 *
 * Phase 0 scope: health/connectivity types used by the API.
 * Phase 1 scope: identity, roles, sessions, audit, and settings contracts.
 * Domain types (exams, sessions, events, review, etc.) are added in their
 * respective phases.
 */

// ---------------------------------------------------------------------------
// Health / connectivity (Phase 0)
// ---------------------------------------------------------------------------

export type ServiceCheckStatus = 'up' | 'down';

export interface ServiceCheckResult {
  status: ServiceCheckStatus;
  /** Response latency in milliseconds, present when the check succeeded. */
  latencyMs?: number;
  /** Safe, non-sensitive error message, present when the check failed. */
  error?: string;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  timestamp: string;
  uptimeSeconds: number;
  checks: Record<string, ServiceCheckResult>;
}

// ---------------------------------------------------------------------------
// Identity and roles (Phase 1)
// ---------------------------------------------------------------------------

export const USER_ROLES = ['ADMIN', 'FACULTY', 'PROCTOR', 'STUDENT'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  FACULTY: 'Faculty',
  PROCTOR: 'Proctor',
  STUDENT: 'Student',
};

/** A user as exposed to clients. Never includes the password hash. */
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

// ---------------------------------------------------------------------------
// Audit (Phase 1)
// ---------------------------------------------------------------------------

export const AUDIT_CATEGORIES = [
  'AUTH',
  'USER',
  'SETTINGS',
  'SYSTEM',
  'COURSE',
  'EXAM',
  'POLICY',
  'INTEGRATION',
] as const;

export type AuditCategory = (typeof AUDIT_CATEGORIES)[number];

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

// ---------------------------------------------------------------------------
// Settings (Phase 1)
// ---------------------------------------------------------------------------

export interface AppSetting {
  key: string;
  value: string;
  description: string | null;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Common pagination (Phase 1)
// ---------------------------------------------------------------------------

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

// ---------------------------------------------------------------------------
// Dashboard (Phase 1)
// ---------------------------------------------------------------------------

export interface DashboardTotals {
  users: number;
  activeUsers: number;
  admins: number;
  faculty: number;
  proctors: number;
  students: number;
}

/**
 * Role-aware dashboard summary. User counts, audit, and settings are surfaced
 * only to administrators; other roles receive a minimal welcome payload.
 */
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

/** The configurable lockdown/monitoring fields of an exam policy. */
export interface PolicyFields {
  restrictCopyPaste: boolean;
  restrictPrinting: boolean;
  restrictExternalNavigation: boolean;
  restrictApplicationSwitching: boolean;
  restrictScreenCapture: boolean;
  webcamRequired: boolean;
  monitoringEnabled: boolean;
  authorizedExitBehavior: ExitBehavior;
  /** Maximum number of displays allowed (device readiness). */
  maxMonitors: number;
  /** Whether removable storage devices are forbidden (device readiness). */
  blockExternalStorage: boolean;
  /** Whether a pre-exam device-readiness report is required before launch. */
  deviceCheckRequired: boolean;
}

export const DEFAULT_POLICY_FIELDS: PolicyFields = {
  restrictCopyPaste: false,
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
};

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
  /** Canvas quiz/assignment URL Safe Exam Browser opens when set. */
  canvasUrl: string | null;
  /** Whether a pre-exam device check is required before launch. */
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

export interface SessionEventRecord {
  id: string;
  sessionId: string;
  type: SessionEventType;
  message: string | null;
  occurredAt: string;
}

/** Payload returned to the secure exam screen for a launch token. */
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

/** Response from the launch endpoint (the `.seb` config is downloaded). */
export interface ExamLaunchResult {
  sessionId: string;
  token: string;
  startUrl: string;
  sebConfig: string;
}

// ---------------------------------------------------------------------------
// Canvas LTI 1.3 integration (Phase 4)
// ---------------------------------------------------------------------------

/** A tool public key exposed as a JWK so Canvas can verify our signatures. */
export interface ToolPublicJwk {
  kty: string;
  n: string;
  e: string;
  kid: string;
  alg: string;
  use: string;
}

/**
 * Non-secret Canvas integration status shown on the admin page. Secrets are
 * never included; only presence flags and the tool's public key are returned.
 */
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

/**
 * Non-secret Canvas LTI 1.1 (legacy) status. The shared secret is never
 * returned; only the consumer key (an identifier) and launch URL are shown.
 */
export interface Lti11ConfigStatus {
  configured: boolean;
  consumerKey: string | null;
  hasSharedSecret: boolean;
  launchUrl: string;
  missing: string[];
}

/**
 * Minimal Canvas-linked exam context returned to the LTI redirect landing page
 * (accessible to the user that just launched, in the role they hold).
 */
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
// Device readiness (pre-exam check)
// ---------------------------------------------------------------------------

/** Device-readiness report submitted before launch by the native agent. */
export interface DeviceReadinessInput {
  monitorCount: number;
  removableStorageDetected: boolean;
}

/** Server verdict for a device-readiness report against an exam policy. */
export interface ReadinessCheckResult {
  compliant: boolean;
  issues: PublishValidationIssue[];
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

/** Event classification for the review timeline. */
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
  /** Highest severity among open incidents (for filtering/reporting). */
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
