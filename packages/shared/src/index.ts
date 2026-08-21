/**
 * Shared constants for the Secure Exam & Proctoring Platform.
 */

export const SERVICE_NAMES = {
  api: 'api',
  web: 'web',
  worker: 'worker',
} as const;

export const QUEUE_NAMES = {
  /** General-purpose queue used by the worker in Phase 0. */
  default: 'default',
  /** Reserved for later AI/analysis jobs (Phase 9+). */
  analysis: 'analysis',
} as const;

export const DEFAULT_BUCKET = 'recordings';
