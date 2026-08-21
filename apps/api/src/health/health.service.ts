import { Injectable } from '@nestjs/common';
import {
  HealthResponse,
  ServiceCheckResult,
} from '@sep/types';
import { ConfigService } from '../config/config.service';
import { MinioService } from '../minio/minio.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class HealthService {
  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly minio: MinioService,
  ) {}

  async getHealth(): Promise<HealthResponse> {
    const checks: Record<string, ServiceCheckResult> = {
      database: await this.runCheck(() => this.prisma.ping()),
      redis: await this.runCheck(() => this.redis.ping()),
      minio: await this.runCheck(() => this.minio.ping()),
    };

    const allUp = Object.values(checks).every(
      (check) => check.status === 'up',
    );

    return {
      status: allUp ? 'ok' : 'degraded',
      service: this.config.config.appName,
      version: this.config.config.appVersion,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      checks,
    };
  }

  private async runCheck(
    probe: () => Promise<number>,
  ): Promise<ServiceCheckResult> {
    try {
      const latencyMs = await probe();
      return { status: 'up', latencyMs };
    } catch (error) {
      return { status: 'down', error: this.safeError(error) };
    }
  }

  private safeError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
