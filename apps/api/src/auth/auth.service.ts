import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { CurrentUser } from '@sep/types';
import { toCurrentUser } from '../common/mappers';
import type { ClientMeta } from '../common/http.utils';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';
import { SessionService, IssuedSession } from './session.service';

export interface LoginResult {
  user: CurrentUser;
  token: string;
  expiresAt: Date;
}

// A valid, fixed-cost hash verified against when the email does not exist, to
// reduce the timing difference between "unknown user" and "wrong password".
let dummyHashPromise: Promise<string> | undefined;
function getDummyHash(password: PasswordService): Promise<string> {
  dummyHashPromise ??= password.hash('dummy-password-not-in-use');
  return dummyHashPromise;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly password: PasswordService,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
  ) {}

  async login(
    email: string,
    password: string,
    meta: ClientMeta,
  ): Promise<LoginResult> {
    const normalized = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalized },
    });

    if (!user) {
      // Equalize timing with the known-user path.
      await this.password.verify(password, await getDummyHash(this.password));
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await this.password.verify(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (!user.isActive) {
      throw new ForbiddenException('Account is disabled');
    }

    const issued = await this.sessions.issue(user.id);
    await this.audit.record({
      actorId: user.id,
      category: 'AUTH',
      action: 'auth.login',
      metadata: { summary: `${user.email} signed in` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { user: toCurrentUser(user), token: issued.token, expiresAt: issued.expiresAt };
  }

  async logout(token: string | undefined, actor: CurrentUser | undefined): Promise<void> {
    if (token) {
      await this.sessions.revoke(token);
    }
    if (actor) {
      await this.audit.record({
        actorId: actor.id,
        category: 'AUTH',
        action: 'auth.logout',
        metadata: { summary: `${actor.email} signed out` },
      });
    }
  }

  async resolve(token: string): Promise<CurrentUser | null> {
    return this.sessions.resolve(token);
  }

  /** Alias used by other modules; keeps session issuance in one place. */
  issueSession(userId: string): Promise<IssuedSession> {
    return this.sessions.issue(userId);
  }
}
