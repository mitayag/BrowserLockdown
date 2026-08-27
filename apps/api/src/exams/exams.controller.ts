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
import type {
  CurrentUser,
  ExamDetail,
  ExamSummary,
  Paginated,
  PublishValidationResult,
} from '@sep/types';
import { clientMeta } from '../common/http.utils';
import { CurrentUser as CurrentUserParam } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateExamDto } from './dto/create-exam.dto';
import { ListExamsDto } from './dto/list-exams.dto';
import { UpdateExamDto } from './dto/update-exam.dto';
import { ExamsService } from './exams.service';

@Controller('exams')
export class ExamsController {
  constructor(private readonly exams: ExamsService) {}

  @Roles('ADMIN', 'FACULTY')
  @Get()
  list(
    @Query() query: ListExamsDto,
    @CurrentUserParam() user: CurrentUser,
  ): Promise<Paginated<ExamSummary>> {
    return this.exams.list(user, {
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
      search: query.search?.trim() ?? '',
      courseId: query.courseId,
      status: query.status,
    });
  }

  @Roles('STUDENT')
  @Get('available')
  available(@CurrentUserParam() user: CurrentUser): Promise<ExamSummary[]> {
    return this.exams.listAvailable(user);
  }

  @Roles('ADMIN', 'FACULTY')
  @Post()
  create(
    @Body() dto: CreateExamDto,
    @CurrentUserParam() user: CurrentUser,
    @Req() req: Request,
  ): Promise<ExamDetail> {
    return this.exams.create(user, dto, user, clientMeta(req));
  }

  @Roles('ADMIN', 'FACULTY')
  @Get(':id')
  get(
    @Param('id') id: string,
    @CurrentUserParam() user: CurrentUser,
  ): Promise<ExamDetail> {
    return this.exams.get(user, id);
  }

  @Roles('ADMIN', 'FACULTY')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateExamDto,
    @CurrentUserParam() user: CurrentUser,
    @Req() req: Request,
  ): Promise<ExamDetail> {
    return this.exams.update(user, id, dto, user, clientMeta(req));
  }

  @Roles('ADMIN', 'FACULTY')
  @Post(':id/publish')
  publish(
    @Param('id') id: string,
    @CurrentUserParam() user: CurrentUser,
    @Req() req: Request,
  ): Promise<PublishValidationResult> {
    return this.exams.publish(user, id, user, clientMeta(req));
  }

  @Roles('ADMIN', 'FACULTY')
  @Post(':id/archive')
  archive(
    @Param('id') id: string,
    @CurrentUserParam() user: CurrentUser,
    @Req() req: Request,
  ): Promise<ExamDetail> {
    return this.exams.archive(user, id, user, clientMeta(req));
  }

  @Roles('ADMIN', 'FACULTY')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @CurrentUserParam() user: CurrentUser,
    @Req() req: Request,
  ): Promise<void> {
    await this.exams.remove(user, id, user, clientMeta(req));
  }
}
