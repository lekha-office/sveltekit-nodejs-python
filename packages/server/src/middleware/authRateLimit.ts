import type { NextFunction, Request, Response } from 'express';
import { AttemptLimiter } from '@boilerplate/shared-lib';
import { getClientIp } from '../utils/getClientIp.js';

export interface AuthLockoutOptions {
  maxAttempts?: number;
  windowMs?: number;
  baseLockoutMs?: number;
  maxLockoutMs?: number;
}

/**
 * Exponential lockout guard for authentication routes (`/login`, `/register`).
 * Tracks failed attempts per client IP + email and returns HTTP 429 with `Retry-After`.
 */
export function createAuthLockout(options: AuthLockoutOptions = {}) {
  const limiter = new AttemptLimiter(options);

  const keyFor = (req: Request): string => {
    const ip = getClientIp(req);
    const email =
      req.body && typeof req.body.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    return email ? `${ip}:${email}` : ip;
  };

  return {
    middleware: (req: Request, res: Response, next: NextFunction): void => {
      const key = keyFor(req);
      const status = limiter.check(key);
      if (!status.allowed) {
        const retrySec = Math.max(1, Math.ceil(status.retryAfterMs / 1000));
        res.setHeader('Retry-After', String(retrySec));
        res.status(429).json({
          success: false,
          error: {
            code: 'AUTH_LOCKED',
            message: `Too many failed attempts. Try again in ${retrySec}s.`,
          },
        });
        return;
      }
      next();
    },
    recordFailure: (req: Request) => limiter.recordFailure(keyFor(req)),
    recordSuccess: (req: Request) => limiter.reset(keyFor(req)),
  };
}
