import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { CoursesModule } from '../courses/courses.module';
import { PrismaModule } from '../prisma/prisma.module';
import { LtiController } from './lti.controller';
import { LtiJwtService } from './lti-jwt.service';
import { LtiService } from './lti.service';

@Module({
  imports: [PrismaModule, AuditModule, AuthModule, CoursesModule],
  controllers: [LtiController],
  providers: [LtiService, LtiJwtService],
  exports: [LtiService],
})
export class LtiModule {}
