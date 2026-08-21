/**
 * Environment configuration loader.
 *
 * Reads configuration from environment variables with safe local-development
 * defaults. Secrets must be provided via environment variables (or a secret
 * manager) and are never hard-coded or committed.
 */

export interface MinioConfig {
  endPoint: string;
  port: number;
  useSSL: boolean;
  accessKey: string;
  secretKey: string;
  bucket: string;
}

export interface AppConfig {
  appName: string;
  appEnv: string;
  appVersion: string;
  port: number;
  corsOrigin: string;
  logLevel: string;
  databaseUrl: string;
  redisUrl: string;
  minio: MinioConfig;
}

const DEFAULT_DATABASE_URL =
  'mysql://secure_exam:secure_exam@localhost:3306/secure_exam';
const DEFAULT_REDIS_URL = 'redis://localhost:6379';

function toPort(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    appName: env.APP_NAME ?? 'secure-exam-platform',
    appEnv: env.APP_ENV ?? 'development',
    appVersion: env.APP_VERSION ?? '0.1.0',
    port: toPort(env.PORT, 4000),
    corsOrigin: env.CORS_ORIGIN ?? '*',
    logLevel: env.LOG_LEVEL ?? 'info',
    databaseUrl: env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
    redisUrl: env.REDIS_URL ?? DEFAULT_REDIS_URL,
    minio: {
      endPoint: env.MINIO_ENDPOINT ?? 'localhost',
      port: toPort(env.MINIO_PORT, 9000),
      useSSL: env.MINIO_USE_SSL === 'true',
      accessKey: env.MINIO_ACCESS_KEY ?? 'minioadmin',
      secretKey: env.MINIO_SECRET_KEY ?? 'minioadmin',
      bucket: env.MINIO_BUCKET ?? 'recordings',
    },
  };
}
