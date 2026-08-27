import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { PrismaModule } from '../prisma/prisma.module';
import { CourseAccessService } from './course-access.service';
import { EnrollmentService } from './enrollment.service';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [CoursesController],
  providers: [CoursesService, CourseAccessService, EnrollmentService],
  exports: [CoursesService, CourseAccessService, EnrollmentService],
})
export class CoursesModule {}
