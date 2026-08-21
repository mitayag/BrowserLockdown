import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma, User } from '@prisma/client';
import type { CurrentUser, Paginated, UserRole } from '@sep/types';
import type { ClientMeta } from '../common/http.utils';
import { toCurrentUser } from '../common/mappers';
import { AuditService } from '../audit/audit.service';
import { PasswordService } from '../auth/password.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

export interface ListUsersQuery {
  page: number;
  pageSize: number;
  search: string;
  role?: UserRole;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly password: PasswordService,
    private readonly audit: AuditService,
  ) {}

  async list(query: ListUsersQuery): Promise<Paginated<CurrentUser>> {
    const where: Prisma.UserWhereInput = {};
    if (query.role) {
      where.role = query.role;
    }
    if (query.search) {
      where.OR = [
        { email: { contains: query.search } },
        { fullName: { contains: query.search } },
      ];
    }

    const skip = (query.page - 1) * query.pageSize;
    const [total, rows] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.pageSize,
      }),
    ]);

    return {
      items: rows.map(toCurrentUser),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async get(id: string): Promise<CurrentUser> {
    const user = await this.findOrThrow(id);
    return toCurrentUser(user);
  }

  async create(
    dto: CreateUserDto,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<CurrentUser> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const user = await this.prisma.user.create({
      data: {
        email,
        fullName: dto.fullName.trim(),
        passwordHash: await this.password.hash(dto.password),
        role: dto.role ?? 'STUDENT',
        isActive: true,
      },
    });

    await this.audit.record({
      actorId: actor.id,
      category: 'USER',
      action: 'user.create',
      targetType: 'user',
      targetId: user.id,
      metadata: { summary: `Created user ${user.email} (${user.role})` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return toCurrentUser(user);
  }

  async update(
    id: string,
    dto: UpdateUserDto,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<CurrentUser> {
    const user = await this.findOrThrow(id);

    if (id === actor.id) {
      if (dto.isActive === false) {
        throw new BadRequestException('You cannot deactivate your own account');
      }
      if (dto.role && dto.role !== 'ADMIN') {
        throw new BadRequestException('You cannot change your own role');
      }
    }

    const data: Prisma.UserUpdateInput = {};
    const changes: string[] = [];

    if (dto.fullName !== undefined && dto.fullName.trim() !== user.fullName) {
      data.fullName = dto.fullName.trim();
      changes.push('name');
    }
    if (dto.role !== undefined && dto.role !== user.role) {
      data.role = dto.role;
      changes.push(`role → ${dto.role}`);
    }
    if (dto.isActive !== undefined && dto.isActive !== user.isActive) {
      data.isActive = dto.isActive;
      changes.push(`active → ${dto.isActive}`);
    }
    if (dto.password !== undefined) {
      data.passwordHash = await this.password.hash(dto.password);
      changes.push('password');
    }

    // Ensure at least one active administrator always remains.
    const demotingAdmin =
      user.role === 'ADMIN' &&
      (dto.role !== undefined ? dto.role !== 'ADMIN' : dto.isActive === false);
    if (demotingAdmin) {
      await this.assertAnotherActiveAdminExists(user.id);
    }

    if (Object.keys(data).length === 0) {
      return toCurrentUser(user);
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data,
    });

    await this.audit.record({
      actorId: actor.id,
      category: 'USER',
      action: 'user.update',
      targetType: 'user',
      targetId: updated.id,
      metadata: { summary: `Updated user ${updated.email}: ${changes.join(', ')}` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return toCurrentUser(updated);
  }

  /** Soft-deactivate: preserves audit history and relational integrity. */
  async deactivate(
    id: string,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<CurrentUser> {
    const user = await this.findOrThrow(id);
    if (id === actor.id) {
      throw new BadRequestException('You cannot deactivate your own account');
    }
    if (user.role === 'ADMIN') {
      await this.assertAnotherActiveAdminExists(user.id);
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { isActive: false },
    });

    await this.audit.record({
      actorId: actor.id,
      category: 'USER',
      action: 'user.deactivate',
      targetType: 'user',
      targetId: updated.id,
      metadata: { summary: `Deactivated user ${updated.email}` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return toCurrentUser(updated);
  }

  async changeOwnPassword(
    id: string,
    currentPassword: string,
    newPassword: string,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<void> {
    const user = await this.findOrThrow(id);
    const valid = await this.password.verify(currentPassword, user.passwordHash);
    if (!valid) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.prisma.user.update({
      where: { id },
      data: { passwordHash: await this.password.hash(newPassword) },
    });
    await this.audit.record({
      actorId: actor.id,
      category: 'USER',
      action: 'user.password_change',
      targetType: 'user',
      targetId: user.id,
      metadata: { summary: `${user.email} changed their password` },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async countsByRole(): Promise<Record<string, number>> {
    const grouped = await this.prisma.user.groupBy({
      by: ['role'],
      _count: { _all: true },
    });
    const result: Record<string, number> = {
      ADMIN: 0,
      FACULTY: 0,
      PROCTOR: 0,
      STUDENT: 0,
    };
    for (const row of grouped) {
      result[row.role] = row._count._all;
    }
    return result;
  }

  private async findOrThrow(id: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  private async assertAnotherActiveAdminExists(excludingId: string): Promise<void> {
    const others = await this.prisma.user.count({
      where: {
        role: 'ADMIN',
        isActive: true,
        NOT: { id: excludingId },
      },
    });
    if (others === 0) {
      throw new BadRequestException(
        'Cannot remove the last active administrator',
      );
    }
  }
}
