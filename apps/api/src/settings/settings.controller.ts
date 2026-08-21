import { Body, Controller, Get, Patch, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { AppSetting, CurrentUser } from '@sep/types';
import { clientMeta } from '../common/http.utils';
import { CurrentUser as CurrentUserParam } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { SettingsService } from './settings.service';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Roles('ADMIN')
  @Get()
  list(): Promise<AppSetting[]> {
    return this.settings.list();
  }

  @Roles('ADMIN')
  @Patch()
  update(
    @Body() dto: UpdateSettingsDto,
    @CurrentUserParam() actor: CurrentUser,
    @Req() req: Request,
  ): Promise<AppSetting[]> {
    return this.settings.update(dto.settings, actor, clientMeta(req));
  }
}
