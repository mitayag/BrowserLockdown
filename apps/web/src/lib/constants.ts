/**
 * Client-side mirrors of the cookie/CSRF constants in `@sep/shared`. These must
 * match the values the API uses.
 */
export const AUTH_COOKIE_NAME = 'sid';
export const CSRF_COOKIE_NAME = 'xsrf-token';
export const CSRF_HEADER_NAME = 'x-csrf-token';
