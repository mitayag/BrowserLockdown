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

export type AuditCategory = 'AUTH' | 'USER' | 'SETTINGS' | 'SYSTEM';

export const AUDIT_CATEGORIES: AuditCategory[] = [
  'AUTH',
  'USER',
  'SETTINGS',
  'SYSTEM',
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
