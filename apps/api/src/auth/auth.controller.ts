import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AUTH_COOKIE_NAME } from '@sep/shared';
import type { AuthSessionResponse, CurrentUser } from '@sep/types';
import { clientMeta, readCookie } from '../common/http.utils';
import { ConfigService } from '../config/config.service';
import { AuthService } from './auth.service';
import { CsrfService } from './csrf.service';
import { CurrentUser as CurrentUserParam } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly csrf: CsrfService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionResponse> {
    const result = await this.auth.login(dto.email, dto.password, clientMeta(req));
    this.setSessionCookie(res, result.token, result.expiresAt);
    const csrfToken = this.csrf.generate();
    this.csrf.setCookie(res, csrfToken);
    return { user: result.user, csrfToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUserParam() user: CurrentUser,
  ): Promise<{ success: boolean }> {
    await this.auth.logout(readCookie(req, AUTH_COOKIE_NAME), user);
    this.clearSessionCookie(res);
    this.csrf.clearCookie(res);
    return { success: true };
  }

  @Public()
  @Get('csrf')
  csrfToken(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): { csrfToken: string } {
    return { csrfToken: this.csrf.ensureCookie(req, res) };
  }

  @Get('session')
  session(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUserParam() user: CurrentUser,
  ): AuthSessionResponse {
    return { user, csrfToken: this.csrf.ensureCookie(req, res) };
  }

  private setSessionCookie(res: Response, token: string, expiresAt: Date): void {
    res.cookie(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: this.config.config.cookieSecure,
      sameSite: 'lax',
      path: '/',
      expires: expiresAt,
    });
  }

  private clearSessionCookie(res: Response): void {
    res.clearCookie(AUTH_COOKIE_NAME, {
      httpOnly: true,
      secure: this.config.config.cookieSecure,
      sameSite: 'lax',
      path: '/',
    });
  }
}
