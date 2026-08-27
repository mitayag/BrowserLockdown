import {
  Controller,
  Get,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { CanvasExamContext, CurrentUser, LtiConfigStatus } from '@sep/types';
import { CurrentUser as CurrentUserParam } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { SkipCsrf } from '../auth/decorators/skip-csrf.decorator';
import { LtiService } from './lti.service';

@Controller('lti')
export class LtiController {
  constructor(private readonly lti: LtiService) {}

  /** Canvas OIDC third-party login initiation. */
  @Public()
  @SkipCsrf()
  @Get('login')
  async login(@Req() req: Request, @Res() res: Response): Promise<void> {
    const url = await this.lti.buildLoginUrl(
      (req.query ?? {}) as Record<string, unknown>,
    );
    res.redirect(302, url);
  }

  /** Canvas LTI resource-link launch (form-encoded id_token + state). */
  @Public()
  @SkipCsrf()
  @Post('launch')
  async launch(@Req() req: Request, @Res() res: Response): Promise<void> {
    await this.lti.handleLaunch(req, res);
  }

  /** Non-secret Canvas integration status (admin). */
  @Roles('ADMIN')
  @Get('config')
  config(): LtiConfigStatus {
    return this.lti.configStatus();
  }

  /** Canvas-linked exam context for the LTI redirect landing page. */
  @Roles('ADMIN', 'FACULTY', 'STUDENT')
  @Get('exams/:id')
  examContext(
    @Param('id') id: string,
    @CurrentUserParam() user: CurrentUser,
  ): Promise<CanvasExamContext> {
    return this.lti.getExamContext(user, id);
  }
}
