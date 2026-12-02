import express, { type Express } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import fs from 'node:fs';
import path from 'node:path';
import type { HealthStatus } from '@boilerplate/shared-lib';
import { buildPublicConfig, type ServerConfig } from './config/serverConfig.js';
import type { DatabaseClient } from './db/index.js';
import { AuthService } from './auth/authService.js';
import { UserRepository } from './repositories/userRepository.js';
import { NotesRepository } from './repositories/notesRepository.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createNotesRouter } from './routes/notesRoutes.js';
import { createPythonProxyRouter } from './routes/pythonProxyRoutes.js';
import {
  apiZeroCacheMiddleware,
  securityHeaders,
  setZeroCacheHeaders,
} from './middleware/securityHeaders.js';
import {
  correlationIdMiddleware,
  errorHandler,
  notFoundHandler,
  requestTimeout,
} from './middleware/errorHandler.js';
import { asyncHandler } from './utils/asyncHandler.js';
import { getClientIp } from './utils/getClientIp.js';
import { shutdownCoordinator } from './utils/shutdown.js';

const PWA_LIFECYCLE_FILENAMES = new Set([
  'service-worker.js',
  'sw.js',
  'manifest.webmanifest',
  'manifest.json',
  'version.json',
  'index.html',
]);

export function createApp(config: ServerConfig, dbClient: DatabaseClient): Express {
  const app = express();
  const isDev = config.appEnv === 'development';
  const startTime = Date.now();

  app.set('trust proxy', 1);
  app.use(correlationIdMiddleware());
  app.use(apiZeroCacheMiddleware);
  app.use(securityHeaders);
  app.use(requestTimeout(config.requestTimeoutMs));

  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          config.allowedOrigins.includes(origin) ||
          (isDev && (origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1')))
        ) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: config.maxBodySizeBytes }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Global API rate limiter
  app.use(
    '/api',
    rateLimit({
      windowMs: config.rateLimitWindowMs,
      max: config.rateLimitMaxRequests,
      keyGenerator: (req) => ipKeyGenerator(getClientIp(req)),
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  // Health & readiness probes
  const healthHandler = (_req: express.Request, res: express.Response) => {
    const payload: HealthStatus = {
      status: 'ok',
      version: config.version,
      environment: config.appEnv,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor((Date.now() - startTime) / 1000),
    };
    res.json({ success: true, data: payload });
  };
  app.get('/health', healthHandler);
  app.get('/ready', (req, res) => {
    if (shutdownCoordinator.isShuttingDown()) {
      res.status(503).json({
        success: false,
        error: { code: 'SERVER_SHUTTING_DOWN', message: 'Server is shutting down' },
      });
      return;
    }
    healthHandler(req, res);
  });
  app.get('/api/health', healthHandler);

  // Single source of truth: strictly allowlisted public configuration
  app.get('/app-config', (_req, res) => {
    setZeroCacheHeaders(res);
    res.json({
      success: true,
      data: buildPublicConfig(config),
    });
  });

  // Services & repositories
  const authService = new AuthService({
    jwtSecret: config.jwtSecret,
    jwtRefreshSecret: config.jwtRefreshSecret,
    csrfSecret: config.csrfSecret,
    jwtAccessExpiry: config.jwtAccessExpiry,
    jwtRefreshExpiry: config.jwtRefreshExpiry,
    isDev,
  });
  const userRepo = new UserRepository(dbClient.db);
  const notesRepo = new NotesRepository(dbClient.db);

  app.use('/api/auth', createAuthRouter(config, authService, userRepo));
  app.use('/api/notes', createNotesRouter(config, authService, notesRepo));
  app.use('/api/py', createPythonProxyRouter(config));

  // Unmatched /api routes return JSON 404
  app.use('/api', notFoundHandler);

  // Static SvelteKit SPA serving with strict PWA cache-control partitioning
  if (fs.existsSync(config.clientDir)) {
    app.use(
      express.static(config.clientDir, {
        index: false,
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          const basename = path.basename(normalized).toLowerCase();

          if (normalized.includes('/_app/immutable/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (PWA_LIFECYCLE_FILENAMES.has(basename) || basename.endsWith('.webmanifest')) {
            setZeroCacheHeaders(res);
          } else {
            res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=86400');
          }
        },
      })
    );

    const indexPath = path.join(config.clientDir, 'index.html');
    app.get(
      '/{*splat}',
      asyncHandler(async (req, res, next) => {
        if (req.path.startsWith('/api')) {
          return next();
        }
        try {
          await fs.promises.access(indexPath, fs.constants.R_OK);
          setZeroCacheHeaders(res);
          res.sendFile(indexPath);
        } catch {
          res.status(404).send('Client build index.html not found');
        }
      })
    );
  } else {
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      setZeroCacheHeaders(res);
      res.status(503).json({
        success: false,
        error: {
          code: 'CLIENT_NOT_BUILT',
          message: 'Client SPA build directory not found. Run `npm run build:client` first.',
        },
      });
    });
  }

  app.use(errorHandler);
  return app;
}
