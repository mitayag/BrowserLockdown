import type { Request } from 'express';
import type { CurrentUser } from '@sep/types';

/** Express request with the resolved, authenticated user attached by AuthGuard. */
export interface AuthenticatedRequest extends Request {
  user?: CurrentUser;
}
