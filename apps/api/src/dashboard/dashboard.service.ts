import { Injectable } from '@nestjs/common';
import type { CurrentUser, DashboardSummary, DashboardTotals } from '@sep/types';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
  ) {}

  async summary(user: CurrentUser): Promise<DashboardSummary> {
    if (user.role !== 'ADMIN') {
      return {
        user,
        role: user.role,
        totals: null,
        recentAudit: [],
        settings: [],
      };
    }

    const [totalUsers, activeUsers, byRole, recentAudit, settings] =
      await Promise.all([
        this.prisma.user.count(),
        this.prisma.user.count({ where: { isActive: true } }),
        this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
        this.audit.recent(8),
        this.settings.list(),
      ]);

    const roleCounts: Record<string, number> = {
      ADMIN: 0,
      FACULTY: 0,
      PROCTOR: 0,
      STUDENT: 0,
    };
    for (const row of byRole) {
      roleCounts[row.role] = row._count._all;
    }

    const totals: DashboardTotals = {
      users: totalUsers,
      activeUsers,
      admins: roleCounts.ADMIN,
      faculty: roleCounts.FACULTY,
      proctors: roleCounts.PROCTOR,
      students: roleCounts.STUDENT,
    };

    return {
      user,
      role: user.role,
      totals,
      recentAudit,
      settings,
    };
  }
}
