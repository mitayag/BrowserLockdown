import { BadRequestException, ConflictException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PasswordService } from '../auth/password.service';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

const actor = {
  id: 'actor-1',
  email: 'admin@hau.edu',
  fullName: 'Admin',
  role: 'ADMIN',
  isActive: true,
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
} as const;

const meta = { ipAddress: '127.0.0.1', userAgent: 'jest' };

function makeUser(overrides: Record<string, unknown> = {}) {
  return {
    id: 'u-1',
    email: 'student@hau.edu',
    fullName: 'Student',
    role: 'STUDENT',
    isActive: true,
    passwordHash: 'hash',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('UsersService', () => {
  let prisma: {
    user: {
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
  };
  let password: { hash: jest.Mock };
  let audit: { record: jest.Mock };
  let service: UsersService;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
    };
    password = { hash: jest.fn().mockResolvedValue('hashed') };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    service = new UsersService(
      prisma as unknown as PrismaService,
      password as unknown as PasswordService,
      audit as unknown as AuditService,
    );
  });

  it('creates a user and hashes the password', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue(makeUser());
    const result = await service.create(
      { email: 'student@hau.edu', fullName: 'Student', password: 'password123' },
      actor,
      meta,
    );
    expect(result.email).toBe('student@hau.edu');
    expect(password.hash).toHaveBeenCalledWith('password123');
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'user.create' }),
    );
  });

  it('rejects a duplicate email', async () => {
    prisma.user.findUnique.mockResolvedValue(makeUser());
    await expect(
      service.create(
        { email: 'student@hau.edu', fullName: 'Student', password: 'password123' },
        actor,
        meta,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('prevents self-demotion', async () => {
    prisma.user.findUnique.mockResolvedValue(makeUser({ id: actor.id, role: 'ADMIN' }));
    await expect(
      service.update(actor.id, { role: 'FACULTY' }, actor, meta),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('prevents deactivating the last active administrator', async () => {
    prisma.user.findUnique.mockResolvedValue(makeUser({ id: 'other-admin', role: 'ADMIN' }));
    prisma.user.count.mockResolvedValue(0);
    await expect(
      service.deactivate('other-admin', actor, meta),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
