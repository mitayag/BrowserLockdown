import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';

const meta = { ipAddress: '127.0.0.1', userAgent: 'jest' };

describe('AuthService', () => {
  const password = new PasswordService();
  let prisma: { user: { findUnique: jest.Mock } };
  let sessions: { issue: jest.Mock };
  let audit: { record: jest.Mock };
  let service: AuthService;

  beforeEach(async () => {
    const hash = await password.hash('password123');
    const user = {
      id: 'u1',
      email: 'admin@hau.edu',
      fullName: 'Admin',
      role: 'ADMIN',
      isActive: true,
      passwordHash: hash,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    prisma = { user: { findUnique: jest.fn().mockResolvedValue(user) } };
    sessions = { issue: jest.fn().mockResolvedValue({ token: 't', expiresAt: new Date() }) };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    service = new AuthService(
      prisma as unknown as PrismaService,
      password,
      sessions as unknown as SessionService,
      audit as unknown as AuditService,
    );
  });

  it('logs in with valid credentials and issues a session', async () => {
    const result = await service.login('admin@hau.edu', 'password123', meta);
    expect(result.user.email).toBe('admin@hau.edu');
    expect(sessions.issue).toHaveBeenCalledWith('u1');
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'AUTH', action: 'auth.login' }),
    );
  });

  it('normalizes email case before lookup', async () => {
    await service.login('  Admin@HAU.edu ', 'password123', meta);
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'admin@hau.edu' },
    });
  });

  it('rejects a wrong password with a generic error', async () => {
    await expect(
      service.login('admin@hau.edu', 'wrong-password', meta),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(sessions.issue).not.toHaveBeenCalled();
  });

  it('rejects an unknown email with a generic error', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(
      service.login('nobody@hau.edu', 'password123', meta),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a disabled account', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'admin@hau.edu',
      fullName: 'Admin',
      role: 'ADMIN',
      isActive: false,
      passwordHash: await password.hash('password123'),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await expect(
      service.login('admin@hau.edu', 'password123', meta),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
