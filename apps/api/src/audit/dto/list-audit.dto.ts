import { IsEnum, IsOptional } from 'class-validator';
import { AuditCategory } from '@prisma/client';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class ListAuditDto extends PaginationDto {
  @IsOptional()
  @IsEnum(AuditCategory)
  category?: AuditCategory;
}
