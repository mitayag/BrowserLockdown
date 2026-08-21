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

export const AUDIT_CATEGORIES = ['AUTH', 'USER', 'SETTINGS', 'SYSTEM'] as const;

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
