import { describe, it, expect } from 'vitest';
import express from 'express';
import http from 'node:http';
import request from 'supertest';
import { getClientIp } from '../src/utils/getClientIp.js';
import { EnvValidator } from '../src/config/envValidate.js';
import { createAuthLockout } from '../src/middleware/authRateLimit.js';
import { ShutdownCoordinator } from '../src/utils/shutdown.js';

describe('server essentials', () => {
  it('getClientIp resolves forwarded IP when trustProxy is enabled', () => {
    const req = {
      headers: { 'x-forwarded-for': '203.0.113.10, 10.0.0.1' },
      ip: '127.0.0.1',
      socket: { remoteAddress: '127.0.0.1' },
    } as unknown as express.Request;

    expect(getClientIp(req, true)).toBe('203.0.113.10');
    expect(getClientIp(req, false)).toBe('127.0.0.1');
  });

  it('EnvValidator catches invalid ports, URLs, and weak production secrets', () => {
    const validator = new EnvValidator();
    const errors = validator.validate({
      APP_ENV: 'production',
      PORT: '22',
      PYTHON_SERVICE_URL: 'ftp://bad',
      JWT_SECRET: 'dev-short',
    });
    expect(errors.map((e) => e.key)).toEqual(
      expect.arrayContaining(['PORT', 'PYTHON_SERVICE_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET', 'CSRF_SECRET'])
    );
  });

  it('createAuthLockout blocks repeated failures with HTTP 429 and Retry-After', async () => {
    const app = express();
    app.use(express.json());
    const lockout = createAuthLockout({ maxAttempts: 2, baseLockoutMs: 5000 });
    app.post('/login', lockout.middleware, (req, res) => {
      lockout.recordFailure(req);
      res.status(401).json({ success: false });
    });

    await request(app).post('/login').send({ email: 'a@b.com' }).expect(401);
    await request(app).post('/login').send({ email: 'a@b.com' }).expect(401);
    const locked = await request(app).post('/login').send({ email: 'a@b.com' }).expect(429);
    expect(locked.headers['retry-after']).toBeTruthy();
    expect(locked.body.error.code).toBe('AUTH_LOCKED');
  });

  it('ShutdownCoordinator transitions state, flushes, and closes HTTP server', async () => {
    const coordinator = new ShutdownCoordinator();
    const server = http.createServer((_req, res) => res.end('ok'));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

    let flushed = false;
    let closed = false;
    expect(coordinator.isShuttingDown()).toBe(false);

    await coordinator.trigger('SIGTERM', {
      server,
      onFlush: () => {
        flushed = true;
      },
      onClose: () => {
        closed = true;
      },
    });

    expect(coordinator.isShuttingDown()).toBe(true);
    expect(flushed).toBe(true);
    expect(closed).toBe(true);
  });
});
