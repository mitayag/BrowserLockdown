import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { CurrentUser } from '@sep/types';
import { toCurrentUser } from '../common/mappers';
import { ConfigService } from '../config/config.service';
import { PrismaService } from '../prisma/prisma.service';

export interface IssuedSession {
  token: string;
  expiresAt: Date;
}

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /** One-way hash so a database leak never exposes usable session tokens. */
  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async issue(userId: string): Promise<IssuedSession> {
    const token = randomBytes(32).toString('base64url');
    const ttlMs = this.config.config.sessionTtlHours * 60 * 60 * 1000;
    const expiresAt = new Date(Date.now() + ttlMs);
    await this.prisma.session.create({
      data: {
        tokenHash: this.hashToken(token),
        userId,
        expiresAt,
      },
    });
    return { token, expiresAt };
  }

  /** Resolve an opaque token to an active user, or null when invalid/expired. */
  async resolve(token: string): Promise<CurrentUser | null> {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: this.hashToken(token) },
      include: { user: true },
    });
    if (!session || session.expiresAt.getTime() <= Date.now()) {
      return null;
    }
    if (!session.user.isActive) {
      return null;
    }
    // Best-effort touch; do not block resolution on the write.
    void this.prisma.session
      .update({
        where: { id: session.id },
        data: { lastSeenAt: new Date() },
      })
      .catch(() => undefined);

    return toCurrentUser(session.user);
  }

  async revoke(token: string): Promise<void> {
    await this.prisma.session.deleteMany({
      where: { tokenHash: this.hashToken(token) },
    });
  }

  /** Count of non-expired sessions (dashboard metric). */
  async activeCount(): Promise<number> {
    return this.prisma.session.count({
      where: { expiresAt: { gt: new Date() } },
    });
  }

  /** Remove expired sessions; returns the number deleted. */
  async purgeExpired(): Promise<number> {
    const result = await this.prisma.session.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
    return result.count;
  }
}
