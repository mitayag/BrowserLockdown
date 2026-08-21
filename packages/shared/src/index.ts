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

/**
 * Authentication/session cookie name. httpOnly + SameSite; carries the opaque
 * session token issued at login.
 */
export const AUTH_COOKIE_NAME = 'sid';

/**
 * CSRF token cookie name. Deliberately NOT httpOnly so the SPA can read it and
 * echo it back in the `x-csrf-token` request header (double-submit pattern).
 */
export const CSRF_COOKIE_NAME = 'xsrf-token';

/** Request header that carries the CSRF token on state-changing requests. */
export const CSRF_HEADER_NAME = 'x-csrf-token';
