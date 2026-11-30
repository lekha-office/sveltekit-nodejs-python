import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertNoSensitiveKeys,
  validateServicePort,
  type AppEnvironment,
  type PublicAppConfig,
} from '@boilerplate/shared-lib';
import { expandBashVariables, loadServerEnvironment } from '../utils/envExpansion.js';

export interface ServerConfig {
  appName: string;
  appEnv: AppEnvironment;
  version: string;
  minClientVersion: string;
  host: string;
  port: number;
  dataDir: string;
  databaseUrl: string;
  clientDir: string;
  jwtSecret: string;
  jwtRefreshSecret: string;
  csrfSecret: string;
  jwtAccessExpiry: string;
  jwtRefreshExpiry: string;
  cookieSecure: boolean;
  allowedOrigins: string[];
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;
  authRateLimitWindowMs: number;
  authRateLimitMaxRequests: number;
  maxBodySizeBytes: number;
  requestTimeoutMs: number;
  shutdownTimeoutMs: number;
  sqliteBusyTimeoutMs: number;
  sqliteSynchronous: string;
  pythonServiceUrl: string;
  features: {
    offlineSync: boolean;
    registration: boolean;
    demoMode: boolean;
    pythonService: boolean;
  };
  limits: {
    maxNoteTitleLength: number;
    maxNoteBodyLength: number;
    syncBatchMaxLimit: number;
  };
  demoAccount: {
    email: string;
    password: string;
  };
}

const currentDir = import.meta.dirname || path.dirname(fileURLToPath(import.meta.url));
const defaultServerDir = path.resolve(currentDir, '..', '..');
const defaultWorkspaceRoot = path.resolve(defaultServerDir, '..', '..');

/**
 * Loads server configuration from `.env` and `process.env` with bash variable
 * substitution and safe defaults.
 */
export function loadServerConfig(
  env: Record<string, string | undefined> = process.env,
  paths?: { serverDir?: string; workspaceRoot?: string }
): ServerConfig {
  const serverDir = paths?.serverDir ?? defaultServerDir;
  const workspaceRoot = paths?.workspaceRoot ?? defaultWorkspaceRoot;
  const defaultDataDir = path.resolve(workspaceRoot, '.data');

  if (env === process.env) {
    loadServerEnvironment({
      serverDir,
      workspaceRoot,
      overrideProcessEnv: false,
      defaultContext: {
        DATA_DIR: defaultDataDir,
        WORKSPACE_ROOT: workspaceRoot,
      },
    });
  }

  const rawDataDir = env.DATA_DIR || defaultDataDir;
  const expandedDataDir = expandBashVariables(rawDataDir, {
    context: { DATA_DIR: defaultDataDir, WORKSPACE_ROOT: workspaceRoot },
  });
  const dataDir = path.isAbsolute(expandedDataDir)
    ? expandedDataDir
    : path.resolve(serverDir, expandedDataDir);

  const envContext = { DATA_DIR: dataDir, WORKSPACE_ROOT: workspaceRoot };

  const rawDbUrl = env.DATABASE_URL
    ? expandBashVariables(env.DATABASE_URL, { context: envContext })
    : path.join(dataDir, 'db', 'app.db');
  const databaseUrl = path.isAbsolute(rawDbUrl)
    ? rawDbUrl
    : path.resolve(serverDir, rawDbUrl);

  const defaultClientDir = path.resolve(workspaceRoot, 'packages', 'client', 'build');
  const rawClientDir = env.CLIENT_DIR
    ? expandBashVariables(env.CLIENT_DIR, { context: envContext })
    : defaultClientDir;
  const clientDir = path.isAbsolute(rawClientDir)
    ? rawClientDir
    : path.resolve(serverDir, rawClientDir);

  const rawEnv = (env.APP_ENV || (env.NODE_ENV === 'test' ? 'test' : 'development')).toLowerCase();
  const appEnv: AppEnvironment =
    rawEnv === 'production' || rawEnv === 'staging' || rawEnv === 'test' ? rawEnv : 'development';

  const port = parseInt(env.SERVER_PORT || env.PORT || '5181', 10);

  return {
    appName: env.APP_NAME || 'SvelteKit PWA Boilerplate',
    appEnv,
    version: env.APP_VERSION || '1.0.0',
    minClientVersion: env.MIN_CLIENT_VERSION || '1.0.0',
    host: env.HOST || '0.0.0.0',
    port: Number.isNaN(port) ? 5181 : port,
    dataDir,
    databaseUrl,
    clientDir,
    jwtSecret: env.JWT_SECRET || 'dev-jwt-secret-key-must-be-replaced-in-production-32chars',
    jwtRefreshSecret: env.JWT_REFRESH_SECRET || 'dev-refresh-secret-key-must-be-replaced-in-production',
    csrfSecret: env.CSRF_SECRET || 'dev-csrf-secret-key-must-be-replaced-in-production',
    jwtAccessExpiry: env.JWT_ACCESS_EXPIRY || '15m',
    jwtRefreshExpiry: env.JWT_REFRESH_EXPIRY || '7d',
    cookieSecure:
      env.COOKIE_SECURE === 'true' || (appEnv === 'production' && env.COOKIE_SECURE !== 'false'),
    allowedOrigins: (
      env.ALLOWED_ORIGINS ||
      'http://localhost:5180,http://127.0.0.1:5180,http://localhost:5173,http://127.0.0.1:5173'
    )
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    rateLimitWindowMs: parseInt(env.RATE_LIMIT_WINDOW_MS || '60000', 10) || 60000,
    rateLimitMaxRequests:
      parseInt(env.RATE_LIMIT_MAX_REQUESTS || (appEnv === 'production' ? '120' : '1000'), 10) ||
      (appEnv === 'production' ? 120 : 1000),
    authRateLimitWindowMs: parseInt(env.AUTH_RATE_LIMIT_WINDOW_MS || '60000', 10) || 60000,
    authRateLimitMaxRequests:
      parseInt(env.AUTH_RATE_LIMIT_MAX_REQUESTS || (appEnv === 'production' ? '10' : '200'), 10) ||
      (appEnv === 'production' ? 10 : 200),
    maxBodySizeBytes: parseInt(env.MAX_BODY_SIZE_BYTES || '10485760', 10) || 10 * 1024 * 1024,
    requestTimeoutMs: parseInt(env.REQUEST_TIMEOUT_MS || '30000', 10) || 30000,
    shutdownTimeoutMs: parseInt(env.SHUTDOWN_TIMEOUT_MS || '5000', 10) || 5000,
    sqliteBusyTimeoutMs: parseInt(env.SQLITE_BUSY_TIMEOUT_MS || '15000', 10) || 15000,
    sqliteSynchronous: env.SQLITE_SYNCHRONOUS || 'FULL',
    pythonServiceUrl: env.PYTHON_SERVICE_URL || 'http://127.0.0.1:5182',
    features: {
      offlineSync: env.FEATURE_OFFLINE_SYNC !== 'false',
      registration: env.FEATURE_REGISTRATION !== 'false',
      demoMode: env.FEATURE_DEMO_MODE !== 'false',
      pythonService: env.FEATURE_PYTHON_SERVICE !== 'false',
    },
    limits: {
      maxNoteTitleLength: parseInt(env.MAX_NOTE_TITLE_LENGTH || '120', 10) || 120,
      maxNoteBodyLength: parseInt(env.MAX_NOTE_BODY_LENGTH || '4000', 10) || 4000,
      syncBatchMaxLimit: parseInt(env.SYNC_BATCH_MAX_LIMIT || '200', 10) || 200,
    },
    demoAccount: {
      email: env.TEST_USERNAME || 'demo@example.com',
      password: env.TEST_PASSWORD || 'DemoPassword123!',
    },
  };
}

/**
 * Synchronous fail-fast configuration validation on server boot.
 */
export function validateServerConfig(cfg: ServerConfig): void {
  validateServicePort(cfg.port, 'PORT');

  if (cfg.appEnv === 'production') {
    const secrets: Array<[string, string]> = [
      ['JWT_SECRET', cfg.jwtSecret],
      ['JWT_REFRESH_SECRET', cfg.jwtRefreshSecret],
      ['CSRF_SECRET', cfg.csrfSecret],
    ];
    for (const [name, value] of secrets) {
      if (!value || value.includes('dev-') || value.length < 32) {
        throw new Error(
          `[Config] FATAL: Production requires a secure ${name} (minimum 32 chars, no dev placeholders).`
        );
      }
    }
  }
}

/**
 * Strictly allowlists public runtime configuration for GET /app-config.
 * Enforces the Zero-Leak Secret Policy via assertNoSensitiveKeys().
 */
export function buildPublicConfig(cfg: ServerConfig): PublicAppConfig {
  const publicConfig: PublicAppConfig = {
    appName: cfg.appName,
    appEnv: cfg.appEnv,
    apiBaseUrl: '/api',
    version: cfg.version,
    minClientVersion: cfg.minClientVersion,
    features: {
      offlineSync: cfg.features.offlineSync,
      registration: cfg.features.registration,
      demoMode: cfg.features.demoMode,
      pythonService: cfg.features.pythonService,
    },
    limits: {
      maxNoteTitleLength: cfg.limits.maxNoteTitleLength,
      maxNoteBodyLength: cfg.limits.maxNoteBodyLength,
      syncBatchMaxLimit: cfg.limits.syncBatchMaxLimit,
    },
  };

  assertNoSensitiveKeys(publicConfig);
  return publicConfig;
}
