import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { PrismaModule } from '../prisma/prisma.module';
import { SebService } from '../seb/seb.service';
import { SessionsController } from './sessions.controller';
import { SessionsService } from './sessions.service';

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [SessionsController],
  providers: [SessionsService, SebService],
  exports: [SessionsService, SebService],
})
export class SessionsModule {}
