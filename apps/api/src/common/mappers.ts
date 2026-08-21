import type { AuditLog, User } from '@prisma/client';
import type { AuditLogEntry, CurrentUser } from '@sep/types';

/** Map a Prisma User to the client-safe shape (never exposes the password hash). */
export function toCurrentUser(user: User): CurrentUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

type AuditLogWithActor = AuditLog & {
  actor: Pick<User, 'fullName' | 'email'> | null;
};

function metadataSummary(meta: unknown): string | null {
  if (meta && typeof meta === 'object' && !Array.isArray(meta)) {
    const summary = (meta as Record<string, unknown>).summary;
    if (typeof summary === 'string') {
      return summary;
    }
  }
  return null;
}

/** Map a Prisma AuditLog (with actor) to the client-facing audit entry. */
export function toAuditEntry(row: AuditLogWithActor): AuditLogEntry {
  return {
    id: row.id,
    actorId: row.actorId,
    actorName: row.actor?.fullName ?? null,
    actorEmail: row.actor?.email ?? null,
    category: row.category,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    summary: metadataSummary(row.metadata),
    ipAddress: row.ipAddress,
    createdAt: row.createdAt.toISOString(),
  };
}
