/**
 * Shared TypeScript types for the Secure Exam & Proctoring Platform.
 *
 * Phase 0 scope: health/connectivity types used by the API. Domain types
 * (exams, sessions, events, review, etc.) are added in their respective phases.
 */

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
