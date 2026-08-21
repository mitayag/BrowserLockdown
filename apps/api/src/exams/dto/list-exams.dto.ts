import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ExamStatus } from '@prisma/client';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class ListExamsDto extends PaginationDto {
  @IsOptional()
  @IsString()
  courseId?: string;

  @IsOptional()
  @IsEnum(ExamStatus)
  status?: ExamStatus;
}
