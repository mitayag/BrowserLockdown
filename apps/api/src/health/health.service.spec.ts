import { Test } from '@nestjs/testing';
import { ConfigService } from '../config/config.service';
import { MinioService } from '../minio/minio.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { HealthService } from './health.service';

interface DependencyOverrides {
  databaseUp?: boolean;
  redisUp?: boolean;
  minioUp?: boolean;
}

function pinger(up: boolean): jest.Mock {
  return jest
    .fn()
    .mockImplementation(() =>
      up ? Promise.resolve(1) : Promise.reject(new Error('probe failed')),
    );
}

describe('HealthService', () => {
  async function createService(
    overrides: DependencyOverrides,
  ): Promise<HealthService> {
    const databaseUp = overrides.databaseUp ?? true;
    const redisUp = overrides.redisUp ?? true;
    const minioUp = overrides.minioUp ?? true;

    const moduleRef = await Test.createTestingModule({
      providers: [
        HealthService,
        {
          provide: ConfigService,
          useValue: { config: { appName: 'test', appVersion: '0.0.0' } },
        },
        { provide: PrismaService, useValue: { ping: pinger(databaseUp) } },
        { provide: RedisService, useValue: { ping: pinger(redisUp) } },
        { provide: MinioService, useValue: { ping: pinger(minioUp) } },
      ],
    }).compile();

    return moduleRef.get(HealthService);
  }

  it('reports ok when every dependency is up', async () => {
    const service = await createService({});
    const result = await service.getHealth();

    expect(result.status).toBe('ok');
    expect(result.checks.database.status).toBe('up');
    expect(result.checks.redis.status).toBe('up');
    expect(result.checks.minio.status).toBe('up');
  });

  it('reports degraded and surfaces the error when a dependency is down', async () => {
    const service = await createService({ databaseUp: false });
    const result = await service.getHealth();

    expect(result.status).toBe('degraded');
    expect(result.checks.database.status).toBe('down');
    expect(result.checks.database.error).toBe('probe failed');
    expect(result.checks.redis.status).toBe('up');
    expect(result.checks.minio.status).toBe('up');
  });
});
