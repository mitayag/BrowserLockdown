import { Controller, Get, Query } from '@nestjs/common';
import type { AuditLogEntry, Paginated } from '@sep/types';
import { normalizePagination } from '../common/dto/pagination.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuditService } from './audit.service';
import { ListAuditDto } from './dto/list-audit.dto';

@Controller('audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Roles('ADMIN')
  @Get()
  list(@Query() query: ListAuditDto): Promise<Paginated<AuditLogEntry>> {
    const { page, pageSize, search } = normalizePagination(query);
    return this.audit.list({ page, pageSize, search, category: query.category });
  }
}
