import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import type { CourseDetail, CourseSummary, CurrentUser, Paginated } from '@sep/types';
import { normalizePagination, PaginationDto } from '../common/dto/pagination.dto';
import { clientMeta } from '../common/http.utils';
import { CurrentUser as CurrentUserParam } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CoursesService } from './courses.service';
import { AssignInstructorsDto } from './dto/assign-instructors.dto';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

@Controller('courses')
export class CoursesController {
  constructor(private readonly courses: CoursesService) {}

  @Roles('ADMIN', 'FACULTY')
  @Get()
  list(
    @Query() query: PaginationDto,
    @CurrentUserParam() user: CurrentUser,
  ): Promise<Paginated<CourseSummary>> {
    const { page, pageSize, search } = normalizePagination(query);
    return this.courses.list(user, { page, pageSize, search });
  }

  @Roles('ADMIN', 'FACULTY')
  @Get('select')
  select(@CurrentUserParam() user: CurrentUser) {
    return this.courses.listForSelect(user);
  }

  @Roles('ADMIN')
  @Post()
  create(
    @Body() dto: CreateCourseDto,
    @CurrentUserParam() actor: CurrentUser,
    @Req() req: Request,
  ): Promise<CourseDetail> {
    return this.courses.create(dto, actor, clientMeta(req));
  }

  @Roles('ADMIN', 'FACULTY')
  @Get(':id')
  get(
    @Param('id') id: string,
    @CurrentUserParam() user: CurrentUser,
  ): Promise<CourseDetail> {
    return this.courses.get(user, id);
  }

  @Roles('ADMIN')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCourseDto,
    @CurrentUserParam() actor: CurrentUser,
    @Req() req: Request,
  ): Promise<CourseDetail> {
    return this.courses.update(id, dto, actor, clientMeta(req));
  }

  @Roles('ADMIN')
  @Delete(':id')
  archive(
    @Param('id') id: string,
    @CurrentUserParam() actor: CurrentUser,
    @Req() req: Request,
  ): Promise<CourseDetail> {
    return this.courses.archive(id, actor, clientMeta(req));
  }

  @Roles('ADMIN')
  @Put(':id/instructors')
  setInstructors(
    @Param('id') id: string,
    @Body() dto: AssignInstructorsDto,
    @CurrentUserParam() actor: CurrentUser,
    @Req() req: Request,
  ): Promise<CourseDetail> {
    return this.courses.setInstructors(id, dto, actor, clientMeta(req));
  }
}
