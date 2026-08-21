import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@sep/types';

export const ROLES_KEY = 'roles';

/** Restrict a route to the given roles (server-enforced by RolesGuard). */
export const Roles = (...roles: UserRole[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);
