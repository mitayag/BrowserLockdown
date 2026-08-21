import { Injectable, Logger } from '@nestjs/common';
import type { AuditCategory, AuditLogEntry, Paginated } from '@sep/types';
import { Prisma } from '@prisma/client';
import { toAuditEntry } from '../common/mappers';
import { PrismaService } from '../prisma/prisma.service';

export interface RecordAuditInput {
  actorId?: string | null;
  category: AuditCategory;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface ListAuditQuery {
  page: number;
  pageSize: number;
  category?: AuditCategory;
  search?: string;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Write an audit entry. Audit failures are logged but never break the
   * triggering operation.
   */
  async record(input: RecordAuditInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: input.actorId ?? null,
          category: input.category,
          action: input.action,
          targetType: input.targetType ?? null,
          targetId: input.targetId ?? null,
          metadata:
            input.metadata === undefined
              ? Prisma.JsonNull
              : (input.metadata as Prisma.InputJsonValue),
          ipAddress: input.ipAddress ?? null,
          userAgent: input.userAgent ?? null,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to write audit log (${input.action}): ${message}`);
    }
  }

  async list(query: ListAuditQuery): Promise<Paginated<AuditLogEntry>> {
    const where: Prisma.AuditLogWhereInput = {};
    if (query.category) {
      where.category = query.category;
    }
    if (query.search) {
      where.OR = [
        { action: { contains: query.search } },
        { targetType: { contains: query.search } },
        { actor: { email: { contains: query.search } } },
        { actor: { fullName: { contains: query.search } } },
      ];
    }

    const skip = (query.page - 1) * query.pageSize;
    const [total, rows] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.pageSize,
        include: { actor: { select: { fullName: true, email: true } } },
      }),
    ]);

    return {
      items: rows.map(toAuditEntry),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async recent(limit: number): Promise<AuditLogEntry[]> {
    const rows = await this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { actor: { select: { fullName: true, email: true } } },
    });
    return rows.map(toAuditEntry);
  }
}
