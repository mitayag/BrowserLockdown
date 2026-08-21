import { Injectable } from '@nestjs/common';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '@sep/shared';
import { readCookie } from '../common/http.utils';
import { ConfigService } from '../config/config.service';

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(left, right);
}

@Injectable()
export class CsrfService {
  constructor(private readonly config: ConfigService) {}

  generate(): string {
    return randomBytes(32).toString('base64url');
  }

  /**
   * Ensure the CSRF cookie exists (issuing one if missing) and return the
   * active token so the client can echo it in the `x-csrf-token` header.
   */
  ensureCookie(req: Request, res: Response): string {
    const existing = readCookie(req, CSRF_COOKIE_NAME);
    if (existing) {
      return existing;
    }
    const token = this.generate();
    this.setCookie(res, token);
    return token;
  }

  setCookie(res: Response, token: string): void {
    res.cookie(CSRF_COOKIE_NAME, token, this.cookieOptions());
  }

  clearCookie(res: Response): void {
    res.clearCookie(CSRF_COOKIE_NAME, this.cookieOptions());
  }

  /** Double-submit verification: header value must match the cookie value. */
  verify(req: Request): boolean {
    const header = req.headers[CSRF_HEADER_NAME];
    const headerValue = Array.isArray(header) ? header[0] : header;
    const cookieValue = readCookie(req, CSRF_COOKIE_NAME);
    if (typeof headerValue !== 'string' || !cookieValue) {
      return false;
    }
    return safeEqual(headerValue, cookieValue);
  }

  private cookieOptions() {
    return {
      httpOnly: false, // readable by the SPA so it can echo the token
      secure: this.config.config.cookieSecure,
      sameSite: 'lax' as const,
      path: '/',
    };
  }
}
