import { Module } from '@nestjs/common';
import { MinioModule } from '../minio/minio.module';
import { PrismaModule } from '../prisma/prisma.module';
import { RedisModule } from '../redis/redis.module';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

@Module({
  imports: [PrismaModule, RedisModule, MinioModule],
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
