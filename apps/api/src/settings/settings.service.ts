import { BadRequestException, Injectable } from '@nestjs/common';
import type { AppSetting as AppSettingModel } from '@prisma/client';
import type { AppSetting, CurrentUser } from '@sep/types';
import type { ClientMeta } from '../common/http.utils';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';

const SETTING_KEY_PATTERN = /^[a-z0-9_.-]{1,100}$/;

function toAppSetting(row: AppSettingModel): AppSetting {
  return {
    key: row.key,
    value: row.value,
    description: row.description,
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(): Promise<AppSetting[]> {
    const rows = await this.prisma.appSetting.findMany({
      orderBy: { key: 'asc' },
    });
    return rows.map(toAppSetting);
  }

  async update(
    updates: Record<string, string>,
    actor: CurrentUser,
    meta: ClientMeta,
  ): Promise<AppSetting[]> {
    const keys = Object.keys(updates);
    if (keys.length === 0) {
      throw new BadRequestException('No settings provided');
    }

    for (const key of keys) {
      if (!SETTING_KEY_PATTERN.test(key)) {
        throw new BadRequestException(`Invalid setting key: "${key}"`);
      }
      const value = updates[key];
      if (typeof value !== 'string' || value.length > 2000) {
        throw new BadRequestException(`Invalid value for setting "${key}"`);
      }
    }

    for (const key of keys) {
      await this.prisma.appSetting.upsert({
        where: { key },
        update: { value: updates[key], updatedById: actor.id },
        create: {
          key,
          value: updates[key],
          description: null,
          updatedById: actor.id,
        },
      });
    }

    await this.audit.record({
      actorId: actor.id,
      category: 'SETTINGS',
      action: 'settings.update',
      metadata: {
        summary: `Updated ${keys.length} setting(s): ${keys.join(', ')}`,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.list();
  }
}
