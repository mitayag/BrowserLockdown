import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { HealthResponse } from '@sep/types';
import { Public } from '../auth/decorators/public.decorator';
import { HealthService } from './health.service';

// Health/liveness endpoints remain public: they are used by container
// orchestration and load balancers without authentication.
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** Readiness/full status: 200 when all dependencies are up, 503 otherwise. */
  @Get()
  async check(): Promise<HealthResponse> {
    const result = await this.health.getHealth();
    if (result.status !== 'ok') {
      throw new ServiceUnavailableException(result);
    }
    return result;
  }

  /** Liveness: always 200 while the process is alive. */
  @Get('live')
  live(): Record<string, unknown> {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
    };
  }
}
