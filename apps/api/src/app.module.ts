import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { AllExceptionsFilter } from './common/exceptions.filter';
import { ConfigModule } from './config/config.module';
import { CoursesModule } from './courses/courses.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { ExamsModule } from './exams/exams.module';
import { HealthModule } from './health/health.module';
import { Lti11Module } from './lti11/lti11.module';
import { LtiModule } from './lti/lti.module';
import { MonitoringModule } from './monitoring/monitoring.module';
import { PoliciesModule } from './policies/policies.module';
import { MinioModule } from './minio/minio.module';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { SettingsModule } from './settings/settings.module';
import { SessionsModule } from './sessions/sessions.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    RedisModule,
    MinioModule,
    AuditModule,
    AuthModule,
    UsersModule,
    SettingsModule,
    CoursesModule,
    PoliciesModule,
    ExamsModule,
    SessionsModule,
    LtiModule,
    Lti11Module,
    MonitoringModule,
    DashboardModule,
    HealthModule,
    // Default rate limit; the login route tightens this via @Throttle.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 200 }]),
  ],
  providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }],
})
export class AppModule {}
