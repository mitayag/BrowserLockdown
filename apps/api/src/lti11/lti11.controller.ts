import { Controller, Get, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Lti11ConfigStatus } from '@sep/types';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { SkipCsrf } from '../auth/decorators/skip-csrf.decorator';
import { Lti11Service } from './lti11.service';

@Controller('lti11')
export class Lti11Controller {
  constructor(private readonly lti11: Lti11Service) {}

  /** Canvas LTI 1.1 launch (signed form POST). */
  @Public()
  @SkipCsrf()
  @Post('launch')
  async launch(@Req() req: Request, @Res() res: Response): Promise<void> {
    await this.lti11.handleLaunch(req, res);
  }

  /** Non-secret LTI 1.1 status (admin). */
  @Roles('ADMIN')
  @Get('config')
  config(): Lti11ConfigStatus {
    return this.lti11.configStatus();
  }
}
