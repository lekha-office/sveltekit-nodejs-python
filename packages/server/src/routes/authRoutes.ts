import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import type { ServerConfig } from '../config/serverConfig.js';
import {
  AuthService,
  REFRESH_COOKIE_NAME,
  type AuthenticatedRequest,
} from '../auth/authService.js';
import type { UserRepository } from '../repositories/userRepository.js';
import { createAuthLockout } from '../middleware/authRateLimit.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(128),
});

const registerSchema = z.object({
  email: z.string().email(),
  displayName: z.string().min(1).max(80),
  password: z.string().min(8).max(128),
});

export function createAuthRouter(
  config: ServerConfig,
  authService: AuthService,
  userRepo: UserRepository
): Router {
  const router = Router();

  const authLimiter = rateLimit({
    windowMs: config.authRateLimitWindowMs,
    max: config.authRateLimitMaxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Please try again later.' },
    },
  });

  const authLockout = createAuthLockout();

  router.post(
    '/login',
    authLimiter,
    authLockout.middleware,
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid email or password format' },
        });
        return;
      }

      const userRow = userRepo.findByEmail(parsed.data.email);
      if (!userRow || !(await userRepo.verifyPassword(userRow, parsed.data.password))) {
        authLockout.recordFailure(req);
        res.status(401).json({
          success: false,
          error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
        });
        return;
      }
      authLockout.recordSuccess(req);

      const user = userRepo.toAuthUser(userRow);
      const accessToken = authService.signAccessToken(user);
      const refreshToken = authService.signRefreshToken(user);
      const csrfToken = authService.generateCsrfToken(accessToken);

      authService.setAuthCookies(res, accessToken, refreshToken, req);
      res.json({
        success: true,
        data: { user, accessToken, refreshToken, csrfToken },
      });
    })
  );

  router.post(
    '/register',
    authLimiter,
    asyncHandler(async (req, res) => {
      if (!config.features.registration) {
        res.status(403).json({
          success: false,
          error: { code: 'REGISTRATION_DISABLED', message: 'User registration is disabled' },
        });
        return;
      }

      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Please provide a valid email, name, and 8+ char password' },
        });
        return;
      }

      const existing = userRepo.findByEmail(parsed.data.email);
      if (existing) {
        res.status(409).json({
          success: false,
          error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists' },
        });
        return;
      }

      const user = await userRepo.createUser(parsed.data);
      const accessToken = authService.signAccessToken(user);
      const refreshToken = authService.signRefreshToken(user);
      const csrfToken = authService.generateCsrfToken(accessToken);

      authService.setAuthCookies(res, accessToken, refreshToken, req);
      res.status(201).json({
        success: true,
        data: { user, accessToken, refreshToken, csrfToken },
      });
    })
  );

  router.post(
    '/refresh',
    asyncHandler(async (req, res) => {
      const token =
        req.cookies?.[REFRESH_COOKIE_NAME] ||
        (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined) ||
        (typeof req.headers['x-refresh-token'] === 'string' ? req.headers['x-refresh-token'] : undefined);

      if (!token) {
        res.status(401).json({
          success: false,
          error: { code: 'NO_REFRESH_TOKEN', message: 'Refresh token missing' },
        });
        return;
      }

      const payload = authService.verifyRefreshToken(token);
      if (!payload) {
        authService.clearAuthCookies(res);
        res.status(401).json({
          success: false,
          error: { code: 'INVALID_REFRESH_TOKEN', message: 'Refresh token expired or invalid' },
        });
        return;
      }

      const dbUser = userRepo.findById(payload.id);
      if (!dbUser) {
        authService.clearAuthCookies(res);
        res.status(401).json({
          success: false,
          error: { code: 'USER_NOT_FOUND', message: 'User account no longer exists' },
        });
        return;
      }

      const user = userRepo.toAuthUser(dbUser);
      const accessToken = authService.signAccessToken(user);
      const newRefreshToken = authService.signRefreshToken(user);
      const csrfToken = authService.generateCsrfToken(accessToken);

      authService.setAuthCookies(res, accessToken, newRefreshToken, req);
      res.json({
        success: true,
        data: { user, accessToken, refreshToken: newRefreshToken, csrfToken },
      });
    })
  );

  router.post('/logout', (_req, res) => {
    authService.clearAuthCookies(res);
    res.json({ success: true, data: { loggedOut: true } });
  });

  router.get('/me', authService.requireAuth, (req: AuthenticatedRequest, res) => {
    const token = authService.extractAccessToken(req) || '';
    const csrfToken = token ? authService.generateCsrfToken(token) : '';
    res.json({
      success: true,
      data: { user: req.user, csrfToken },
    });
  });

  return router;
}
