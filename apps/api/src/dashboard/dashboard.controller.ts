import { Controller, Get } from '@nestjs/common';
import type { CurrentUser, DashboardSummary } from '@sep/types';
import { CurrentUser as CurrentUserParam } from '../auth/decorators/current-user.decorator';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  summary(@CurrentUserParam() user: CurrentUser): Promise<DashboardSummary> {
    return this.dashboard.summary(user);
  }
}
