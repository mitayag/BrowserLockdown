import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import type { CurrentUser } from '@sep/types';
import { AUTH_COOKIE_NAME } from '@sep/shared';
import { readCookie, isStateChanging } from '../../common/http.utils';
import { AuthService } from '../auth.service';
import { CsrfService } from '../csrf.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { IS_SKIP_CSRF_KEY } from '../decorators/skip-csrf.decorator';

/**
 * Global guard that (1) enforces CSRF on state-changing requests, (2) resolves
 * the session cookie into an authenticated user, and (3) rejects unauthenticated
 * access to non-`@Public()` routes. Role checks run in RolesGuard afterwards.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
    private readonly csrfService: CsrfService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: CurrentUser }>();
    const res = context.switchToHttp().getResponse<Response>();

    const skipCsrf = this.reflector.getAllAndOverride<boolean>(IS_SKIP_CSRF_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isStateChanging(req.method) && !skipCsrf) {
      if (!this.csrfService.verify(req)) {
        throw new ForbiddenException('Invalid or missing CSRF token');
      }
    }

    const token = readCookie(req, AUTH_COOKIE_NAME);
    const user = token ? await this.authService.resolve(token) : null;
    req.user = user ?? undefined;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    return true;
  }
}
