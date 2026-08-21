import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class PaginationDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @IsOptional()
  @IsString()
  search?: string;
}

export function normalizePagination(
  query: PaginationDto,
): { page: number; pageSize: number; search: string } {
  return {
    page: query.page ?? 1,
    pageSize: query.pageSize ?? 20,
    search: query.search?.trim() ?? '',
  };
}
