import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import type {
  CurrentUser,
  ExamLaunchResult,
  ExamSessionContext,
  ExamSessionStatus,
  ReadinessCheckResult,
  SessionEventRecord,
} from '@sep/types';
import { CurrentUser as CurrentUserParam } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { SkipCsrf } from '../auth/decorators/skip-csrf.decorator';
import { RecordEventDto } from './dto/record-event.dto';
import { RecordReadinessDto } from './dto/record-readiness.dto';
import { SessionTokenDto } from './dto/session-token.dto';
import { TokenReadinessDto } from './dto/token-readiness.dto';
import { SessionsService } from './sessions.service';

@Controller()
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  /** A student launches a published exam; returns the SEB config to open. */
  @Roles('STUDENT')
  @Post('exams/:id/launch')
  launch(
    @Param('id') examId: string,
    @Req() req: Request,
    @CurrentUserParam() user: CurrentUser,
  ): Promise<ExamLaunchResult> {
    return this.sessions.launch(user, examId, req);
  }

  /** Record a pre-exam device-readiness report and return the server verdict. */
  @Roles('STUDENT')
  @Post('exams/:id/readiness')
  reportReadiness(
    @Param('id') examId: string,
    @Body() dto: RecordReadinessDto,
    @CurrentUserParam() user: CurrentUser,
  ): Promise<ReadinessCheckResult> {
    return this.sessions.reportReadiness(user, examId, dto);
  }

  /** Issue a one-time readiness token + custom-protocol URL for the agent. */
  @Roles('STUDENT')
  @Post('exams/:id/readiness-link')
  readinessLink(
    @Param('id') examId: string,
    @CurrentUserParam() user: CurrentUser,
  ): Promise<{ token: string; url: string }> {
    return this.sessions.issueReadinessLink(user, examId);
  }

  /** Token-authenticated readiness report (native agent, no session). */
  @Public()
  @SkipCsrf()
  @Post('session/readiness')
  reportReadinessByToken(
    @Body() dto: TokenReadinessDto,
  ): Promise<ReadinessCheckResult> {
    return this.sessions.reportReadinessByToken(dto.token, dto);
  }

  /** Load the secure exam screen context (token-authenticated, SEB-verified). */
  @Public()
  @SkipCsrf()
  @Get('session/current')
  current(
    @Query('token') token: string,
    @Req() req: Request,
  ): Promise<ExamSessionContext> {
    return this.sessions.getCurrent(token, req);
  }

  @Public()
  @SkipCsrf()
  @Post('session/heartbeat')
  heartbeat(
    @Body() dto: SessionTokenDto,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    return this.sessions.heartbeat(dto.token, req);
  }

  @Public()
  @SkipCsrf()
  @Post('session/event')
  recordEvent(
    @Body() dto: RecordEventDto,
    @Req() req: Request,
  ): Promise<SessionEventRecord> {
    return this.sessions.recordEvent(dto.token, dto.type, dto.message, req);
  }

  @Public()
  @SkipCsrf()
  @Post('session/submit')
  submit(
    @Body() dto: SessionTokenDto,
    @Req() req: Request,
  ): Promise<{ status: ExamSessionStatus }> {
    return this.sessions.submit(dto.token, req);
  }

  @Public()
  @SkipCsrf()
  @Post('session/abort')
  abort(
    @Body() dto: SessionTokenDto,
    @Req() req: Request,
  ): Promise<{ status: ExamSessionStatus }> {
    return this.sessions.abort(dto.token, req);
  }
}
