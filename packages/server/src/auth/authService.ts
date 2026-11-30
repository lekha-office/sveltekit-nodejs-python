import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { AuthUser } from '@boilerplate/shared-lib';

export const ACCESS_COOKIE_NAME = 'bp_access_token';
export const REFRESH_COOKIE_NAME = 'bp_refresh_token';

export interface AuthServiceConfig {
  jwtSecret: string;
  jwtRefreshSecret: string;
  csrfSecret: string;
  jwtAccessExpiry: string;
  jwtRefreshExpiry: string;
  isDev: boolean;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

function parseExpiryToMs(expiry: string, fallbackMs: number): number {
  const match = expiry.trim().match(/^(\d+)([smhd])$/i);
  if (!match) return fallbackMs;
  const value = parseInt(match[1], 10);
  switch (match[2].toLowerCase()) {
    case 's': return value * 1000;
    case 'm': return value * 60 * 1000;
    case 'h': return value * 60 * 60 * 1000;
    case 'd': return value * 24 * 60 * 60 * 1000;
    default: return fallbackMs;
  }
}

/**
 * Stateless authentication service handling JWT access/refresh tokens,
 * HttpOnly cookies, and double-submit HMAC CSRF protection.
 */
export class AuthService {
  constructor(private readonly config: AuthServiceConfig) {}

  public signAccessToken(user: AuthUser): string {
    return jwt.sign(user, this.config.jwtSecret, {
      expiresIn: this.config.jwtAccessExpiry as jwt.SignOptions['expiresIn'],
    });
  }

  public signRefreshToken(user: AuthUser): string {
    return jwt.sign(user, this.config.jwtRefreshSecret, {
      expiresIn: this.config.jwtRefreshExpiry as jwt.SignOptions['expiresIn'],
    });
  }

  public verifyAccessToken(token: string): AuthUser | null {
    try {
      const decoded = jwt.verify(token, this.config.jwtSecret) as AuthUser;
      if (!decoded?.id || !decoded?.email) return null;
      return {
        id: decoded.id,
        email: decoded.email,
        displayName: decoded.displayName,
        role: decoded.role === 'admin' ? 'admin' : 'user',
      };
    } catch {
      return null;
    }
  }

  public verifyRefreshToken(token: string): AuthUser | null {
    try {
      const decoded = jwt.verify(token, this.config.jwtRefreshSecret) as AuthUser;
      if (!decoded?.id || !decoded?.email) return null;
      return {
        id: decoded.id,
        email: decoded.email,
        displayName: decoded.displayName,
        role: decoded.role === 'admin' ? 'admin' : 'user',
      };
    } catch {
      return null;
    }
  }

  public generateCsrfToken(sessionToken: string): string {
    return crypto
      .createHmac('sha256', this.config.csrfSecret)
      .update(sessionToken)
      .digest('hex');
  }

  public validateCsrfToken(csrfToken: string, sessionToken: string): boolean {
    if (!csrfToken || !sessionToken) return false;
    const expected = this.generateCsrfToken(sessionToken);
    const bufA = Buffer.from(csrfToken);
    const bufB = Buffer.from(expected);
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  public extractAccessToken(req: Request): string | undefined {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    return req.cookies?.[ACCESS_COOKIE_NAME];
  }

  public setAuthCookies(res: Response, accessToken: string, refreshToken: string, req?: Request): void {
    const isHttps = req
      ? Boolean(req.secure || req.headers?.['x-forwarded-proto'] === 'https')
      : !this.config.isDev;
    const secure = !this.config.isDev && isHttps;

    res.cookie(ACCESS_COOKIE_NAME, accessToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/',
      maxAge: parseExpiryToMs(this.config.jwtAccessExpiry, 15 * 60 * 1000),
    });

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/',
      maxAge: parseExpiryToMs(this.config.jwtRefreshExpiry, 7 * 24 * 60 * 60 * 1000),
    });
  }

  public clearAuthCookies(res: Response): void {
    res.clearCookie(ACCESS_COOKIE_NAME, { path: '/' });
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/' });
  }

  public requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const token = this.extractAccessToken(req);
    if (!token) {
      res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
      });
      return;
    }

    const user = this.verifyAccessToken(token);
    if (!user) {
      res.status(401).json({
        success: false,
        error: { code: 'TOKEN_EXPIRED', message: 'Access token expired or invalid' },
      });
      return;
    }

    req.user = user;
    next();
  };

  public optionalAuth = (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    const token = this.extractAccessToken(req);
    if (token) {
      const user = this.verifyAccessToken(token);
      if (user) {
        req.user = user;
      }
    }
    next();
  };

  public requireCsrf = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      return next();
    }

    const sessionToken = this.extractAccessToken(req);
    const csrfToken = req.headers['x-csrf-token'];
    if (!sessionToken || typeof csrfToken !== 'string' || !this.validateCsrfToken(csrfToken, sessionToken)) {
      res.status(403).json({
        success: false,
        error: { code: 'INVALID_CSRF', message: 'Forbidden: invalid or missing CSRF token' },
      });
      return;
    }

    next();
  };
}
