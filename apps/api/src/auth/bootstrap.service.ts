import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ConfigService } from '../config/config.service';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';

interface SettingSeed {
  key: string;
  value: string;
  description: string;
}

const DEFAULT_SETTINGS: SettingSeed[] = [
  {
    key: 'organization.name',
    value: 'Holy Angel University',
    description: 'Institution name shown in the application shell.',
  },
  {
    key: 'organization.abbreviation',
    value: 'HAU',
    description: 'Short institution identifier.',
  },
  {
    key: 'brand.primary_color',
    value: '#7A1E3C',
    description: 'Primary brand color (HAU-inspired maroon).',
  },
  {
    key: 'brand.accent_color',
    value: '#C9A227',
    description: 'Accent brand color (HAU-inspired gold).',
  },
  {
    key: 'platform.registration_open',
    value: 'false',
    description: 'Whether self-service account registration is enabled.',
  },
];

@Injectable()
export class BootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(BootstrapService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly password: PasswordService,
    private readonly audit: AuditService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.seedSettings();
    await this.seedAdministrator();
  }

  private async seedSettings(): Promise<void> {
    for (const setting of DEFAULT_SETTINGS) {
      await this.prisma.appSetting.upsert({
        where: { key: setting.key },
        update: {},
        create: setting,
      });
    }
  }

  private async seedAdministrator(): Promise<void> {
    const existing = await this.prisma.user.count({ where: { role: 'ADMIN' } });
    if (existing > 0) {
      return;
    }

    const { adminEmail, adminFullName, adminPassword, appEnv } = this.config.config;
    if (!adminEmail || !adminPassword) {
      this.logger.warn(
        'No ADMIN_EMAIL / ADMIN_PASSWORD configured; skipping administrator bootstrap',
      );
      return;
    }
    if (adminPassword.length < 8) {
      this.logger.error(
        'ADMIN_PASSWORD must be at least 8 characters; skipping administrator bootstrap',
      );
      return;
    }

    const passwordHash = await this.password.hash(adminPassword);
    const admin = await this.prisma.user.create({
      data: {
        email: adminEmail.trim().toLowerCase(),
        fullName: adminFullName,
        passwordHash,
        role: 'ADMIN',
        isActive: true,
      },
    });

    if (appEnv === 'production') {
      this.logger.warn(
        `Bootstrap administrator "${admin.email}" created — rotate its password after first sign-in`,
      );
    } else {
      this.logger.log(`Bootstrap administrator "${admin.email}" created`);
    }

    await this.audit.record({
      category: 'SYSTEM',
      action: 'system.bootstrap_admin',
      targetType: 'user',
      targetId: admin.id,
      metadata: { summary: `Bootstrap administrator created (${admin.email})` },
    });
  }
}
