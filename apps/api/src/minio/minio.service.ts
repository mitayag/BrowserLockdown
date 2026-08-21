import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Client } from 'minio';
import { ConfigService } from '../config/config.service';

@Injectable()
export class MinioService implements OnModuleInit {
  private readonly logger = new Logger(MinioService.name);
  private readonly client: Client;
  private readonly bucket: string;

  constructor(config: ConfigService) {
    const minio = config.config.minio;
    this.bucket = minio.bucket;
    this.client = new Client({
      endPoint: minio.endPoint,
      port: minio.port,
      useSSL: minio.useSSL,
      accessKey: minio.accessKey,
      secretKey: minio.secretKey,
    });
  }

  async onModuleInit(): Promise<void> {
    // Best-effort, idempotent bucket bootstrap. The health endpoint is the
    // authoritative connectivity signal; we never crash the app if MinIO is
    // briefly unavailable at startup.
    await this.ensureBucket();
  }

  /** Connectivity probe used by the health endpoint. */
  async ping(): Promise<number> {
    const start = Date.now();
    await this.client.listBuckets();
    return Date.now() - start;
  }

  private async ensureBucket(): Promise<void> {
    const maxAttempts = 10;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const exists = await this.client.bucketExists(this.bucket);
        if (!exists) {
          await this.client.makeBucket(this.bucket);
          this.logger.log(`Created MinIO bucket "${this.bucket}"`);
        }
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `MinIO bucket check failed (attempt ${attempt}/${maxAttempts}): ${message}`,
        );
        if (attempt < maxAttempts) {
          await this.delay(2000);
        }
      }
    }
    this.logger.warn('MinIO bucket bootstrap did not complete; will retry later');
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
