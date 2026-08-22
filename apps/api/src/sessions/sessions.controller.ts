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
  SessionEventRecord,
} from '@sep/types';
import { CurrentUser as CurrentUserParam } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { SkipCsrf } from '../auth/decorators/skip-csrf.decorator';
import { RecordEventDto } from './dto/record-event.dto';
import { SessionTokenDto } from './dto/session-token.dto';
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
