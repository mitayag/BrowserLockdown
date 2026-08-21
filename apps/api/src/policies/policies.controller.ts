import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import type { CurrentUser, ExamPolicy, Paginated } from '@sep/types';
import { normalizePagination, PaginationDto } from '../common/dto/pagination.dto';
import { clientMeta } from '../common/http.utils';
import { CurrentUser as CurrentUserParam } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreatePolicyDto } from './dto/create-policy.dto';
import { UpdatePolicyDto } from './dto/update-policy.dto';
import { PoliciesService } from './policies.service';

@Controller('policies')
export class PoliciesController {
  constructor(private readonly policies: PoliciesService) {}

  @Roles('ADMIN', 'FACULTY')
  @Get()
  list(
    @Query() query: PaginationDto,
  ): Promise<Paginated<ExamPolicy>> {
    const { page, pageSize, search } = normalizePagination(query);
    return this.policies.listPresets({ page, pageSize, search });
  }

  @Roles('ADMIN', 'FACULTY')
  @Get(':id')
  get(@Param('id') id: string): Promise<ExamPolicy> {
    return this.policies.getPreset(id);
  }

  @Roles('ADMIN')
  @Post()
  create(
    @Body() dto: CreatePolicyDto,
    @CurrentUserParam() actor: CurrentUser,
    @Req() req: Request,
  ): Promise<ExamPolicy> {
    return this.policies.create(dto, actor, clientMeta(req));
  }

  @Roles('ADMIN')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePolicyDto,
    @CurrentUserParam() actor: CurrentUser,
    @Req() req: Request,
  ): Promise<ExamPolicy> {
    return this.policies.update(id, dto, actor, clientMeta(req));
  }

  @Roles('ADMIN')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @CurrentUserParam() actor: CurrentUser,
    @Req() req: Request,
  ): Promise<void> {
    await this.policies.remove(id, actor, clientMeta(req));
  }
}
