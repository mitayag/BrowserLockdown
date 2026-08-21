import type { Request } from 'express';

/** True for methods that can change server state and therefore require CSRF. */
export function isStateChanging(method: string): boolean {
  return !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase());
}

/**
 * Read a cookie by name. Prefers the parsed `req.cookies` map (populated by the
 * cookie-parser middleware); falls back to a manual parse for tests where the
 * middleware is not installed.
 */
export function readCookie(
  req: Request,
  name: string,
): string | undefined {
  const cookies = (req as Request & {
    cookies?: Record<string, string | undefined>;
  }).cookies;
  const parsed = cookies?.[name];
  if (parsed) {
    return parsed;
  }

  const header = req.headers.cookie;
  if (!header) {
    return undefined;
  }
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) {
      continue;
    }
    const key = part.slice(0, eq).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return undefined;
}

export interface ClientMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

/** Extract non-sensitive request metadata for audit records. */
export function clientMeta(req: Request): ClientMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.headers['user-agent'] ?? null,
  };
}
