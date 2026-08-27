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
  /** Web application origin (used for redirects/CORS in later phases). */
  webUrl: string;
  /** Authentication session lifetime in hours. */
  sessionTtlHours: number;
  /** Bootstrap administrator credentials (used only when no admin exists). */
  adminEmail: string;
  adminFullName: string;
  adminPassword: string;
  /** Whether authentication cookies carry the `Secure` flag. */
  cookieSecure: boolean;
  /** Whether generated SEB configs allow running inside a virtual machine. */
  sebAllowVm: boolean;
  /** Whether exam-session endpoints require the Safe Exam Browser headers. */
  sebEnforceHeaders: boolean;
  /** Canvas LTI 1.3 platform configuration (Phase 4). */
  lti: LtiConfig;
  /** Canvas LTI 1.1 tool configuration (legacy parallel path). */
  lti11: Lti11Config;
  /** Canvas base URL used to build quiz/assignment launch URLs for SEB. */
  canvasDomain: string;
}

export interface Lti11Config {
  /** Tool consumer key registered in Canvas (non-secret identifier). */
  consumerKey: string;
  /** Shared secret used to verify OAuth 1.0a signatures (secret). */
  sharedSecret: string;
}

export interface LtiConfig {
  /** Canvas issuer identifier (e.g. `https://canvas.instructure.com`). */
  issuer: string;
  /** Tool client id issued by Canvas when registering the developer key. */
  clientId: string;
  /** Deployment id that binds this tool to a Canvas account. */
  deploymentId: string;
  /** Canvas OIDC third-party login endpoint. */
  authLoginUrl: string;
  /** Canvas OAuth2/LTI token endpoint (used for LTI Advantage services). */
  authTokenUrl: string;
  /** Canvas JWKS endpoint used to verify LTI id-token signatures. */
  jwksUrl: string;
  /** Tool private key (PEM) used to sign client assertions. */
  privateKey: string;
  /** Tool public key (PEM) corresponding to the private key. */
  publicKey: string;
}

const DEFAULT_DATABASE_URL =
  'mysql://secure_exam:secure_exam@localhost:3306/secure_exam';
const DEFAULT_REDIS_URL = 'redis://localhost:6379';

function toPort(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function toNumber(
  value: string | undefined,
  fallback: number,
  min = 1,
): number {
  const parsed = Number.parseInt(value ?? '', 10);
  if (Number.isNaN(parsed) || parsed < min) {
    return fallback;
  }
  return parsed;
}

function toBoolean(value: string | undefined): boolean {
  return (value ?? '').toLowerCase() === 'true';
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const appEnv = env.APP_ENV ?? 'development';
  // Sessions/cookies are only marked Secure over HTTPS. In local development
  // the stack runs over plain HTTP, so Secure would make the cookie unusable.
  const cookieSecure =
    env.COOKIE_SECURE === undefined
      ? appEnv === 'production'
      : toBoolean(env.COOKIE_SECURE);

  return {
    appName: env.APP_NAME ?? 'secure-exam-platform',
    appEnv,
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
    webUrl: env.WEB_URL ?? 'http://localhost:3002',
    sessionTtlHours: toNumber(env.SESSION_TTL_HOURS, 12),
    adminEmail: env.ADMIN_EMAIL ?? '',
    adminFullName: env.ADMIN_FULL_NAME ?? 'System Administrator',
    adminPassword: env.ADMIN_PASSWORD ?? '',
    cookieSecure,
    // Local development/testing typically runs SEB in a VM or a plain browser;
    // production defaults to rejecting VMs and enforcing SEB headers.
    sebAllowVm:
      env.SEB_ALLOW_VM === undefined
        ? appEnv !== 'production'
        : toBoolean(env.SEB_ALLOW_VM),
    sebEnforceHeaders:
      env.SEB_ENFORCE_HEADERS === undefined
        ? appEnv === 'production'
        : toBoolean(env.SEB_ENFORCE_HEADERS),
    lti: {
      issuer: env.LTI_ISSUER ?? '',
      clientId: env.LTI_CLIENT_ID ?? '',
      deploymentId: env.LTI_DEPLOYMENT_ID ?? '',
      authLoginUrl: env.LTI_AUTH_LOGIN_URL ?? '',
      authTokenUrl: env.LTI_AUTH_TOKEN_URL ?? '',
      jwksUrl: env.LTI_JWKS_URL ?? '',
      privateKey: env.APP_PRIVATE_KEY ?? '',
      publicKey: env.APP_PUBLIC_KEY ?? '',
    },
    lti11: {
      consumerKey: env.LTI11_CONSUMER_KEY ?? '',
      sharedSecret: env.LTI11_SHARED_SECRET ?? '',
    },
    canvasDomain: (env.CANVAS_DOMAIN ?? '').replace(/\/+$/, ''),
  };
}
