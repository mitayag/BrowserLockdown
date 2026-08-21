import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import type { CurrentUser, Paginated } from '@sep/types';
import { clientMeta } from '../common/http.utils';
import { normalizePagination } from '../common/dto/pagination.dto';
import { CurrentUser as CurrentUserParam } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersDto } from './dto/list-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  me(@CurrentUserParam() user: CurrentUser): CurrentUser {
    return user;
  }

  @Roles('ADMIN')
  @Get()
  list(
    @Query() query: ListUsersDto,
  ): Promise<Paginated<CurrentUser>> {
    const { page, pageSize, search } = normalizePagination(query);
    return this.users.list({ page, pageSize, search, role: query.role });
  }

  @Roles('ADMIN')
  @Post()
  create(
    @Body() dto: CreateUserDto,
    @CurrentUserParam() actor: CurrentUser,
    @Req() req: Request,
  ): Promise<CurrentUser> {
    return this.users.create(dto, actor, clientMeta(req));
  }

  @Roles('ADMIN')
  @Get(':id')
  get(@Param('id') id: string): Promise<CurrentUser> {
    return this.users.get(id);
  }

  @Roles('ADMIN')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUserParam() actor: CurrentUser,
    @Req() req: Request,
  ): Promise<CurrentUser> {
    return this.users.update(id, dto, actor, clientMeta(req));
  }

  @Roles('ADMIN')
  @Delete(':id')
  deactivate(
    @Param('id') id: string,
    @CurrentUserParam() actor: CurrentUser,
    @Req() req: Request,
  ): Promise<CurrentUser> {
    return this.users.deactivate(id, actor, clientMeta(req));
  }

  @Post('me/password')
  changePassword(
    @Body() dto: ChangePasswordDto,
    @CurrentUserParam() actor: CurrentUser,
    @Req() req: Request,
  ): Promise<{ success: boolean }> {
    return this.users
      .changeOwnPassword(
        actor.id,
        dto.currentPassword,
        dto.newPassword,
        actor,
        clientMeta(req),
      )
      .then(() => ({ success: true }));
  }
}
