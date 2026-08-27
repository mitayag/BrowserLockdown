import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import type {
  CurrentUser,
  ExamSessionStatus,
  IncidentSeverity,
  IncidentStatus,
  MonitoringSessionDetail,
  MonitoringSessionSummary,
  SessionIncident,
} from '@sep/types';
import { CurrentUser as CurrentUserParam } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateIncidentDto } from './dto/create-incident.dto';
import { UpdateIncidentDto } from './dto/update-incident.dto';
import { MonitoringService } from './monitoring.service';

@Controller('monitoring')
@Roles('ADMIN', 'FACULTY', 'PROCTOR')
export class MonitoringController {
  constructor(private readonly monitoring: MonitoringService) {}

  @Get('sessions')
  list(
    @CurrentUserParam() user: CurrentUser,
    @Query('status') status?: ExamSessionStatus,
    @Query('courseId') courseId?: string,
    @Query('examId') examId?: string,
    @Query('stale') stale?: string,
    @Query('search') search?: string,
    @Query('severity') severity?: IncidentSeverity,
  ): Promise<MonitoringSessionSummary[]> {
    return this.monitoring.listSessions(user, {
      status,
      courseId,
      examId,
      staleOnly: stale === 'true',
      search: search?.trim() || undefined,
      severity,
    });
  }

  @Get('sessions/:id')
  get(
    @Param('id') id: string,
    @CurrentUserParam() user: CurrentUser,
  ): Promise<MonitoringSessionDetail> {
    return this.monitoring.getSession(user, id);
  }

  @Post('sessions/:id/incidents')
  createIncident(
    @Param('id') id: string,
    @Body() dto: CreateIncidentDto,
    @CurrentUserParam() user: CurrentUser,
  ): Promise<SessionIncident> {
    return this.monitoring.createIncident(user, id, dto);
  }

  @Patch('incidents/:id')
  updateIncident(
    @Param('id') id: string,
    @Body() dto: UpdateIncidentDto,
    @CurrentUserParam() user: CurrentUser,
  ): Promise<SessionIncident> {
    return this.monitoring.updateIncident(user, id, dto.status as IncidentStatus);
  }
}
