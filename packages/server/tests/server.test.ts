import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {
  loadServerConfig,
  validateServerConfig,
  buildPublicConfig,
} from '../src/config/serverConfig.js';
import { expandBashVariables } from '../src/utils/envExpansion.js';
import { createDatabaseClient, type DatabaseClient } from '../src/db/index.js';
import { createApp } from '../src/app.js';

describe('server config & env expansion', () => {
  it('expands bash variables and defaults safely', () => {
    const out = expandBashVariables('${DATA_DIR}/db/${DB_NAME:-app.db}', {
      context: { DATA_DIR: '/tmp/data' },
      processEnvFallback: false,
    });
    expect(out).toBe('/tmp/data/db/app.db');
  });

  it('prevents circular variable expansion', () => {
    const out = expandBashVariables('${A}', {
      context: { A: '${B}', B: '${A}' },
      processEnvFallback: false,
    });
    expect(out).toBe('');
  });

  it('rejects dev placeholder secrets in production', () => {
    const cfg = loadServerConfig({
      APP_ENV: 'production',
      PORT: '5181',
    });
    expect(() => validateServerConfig(cfg)).toThrow(/Production requires a secure JWT_SECRET/);
  });

  it('buildPublicConfig never exposes secrets', () => {
    const cfg = loadServerConfig({ APP_ENV: 'test' });
    const pub = buildPublicConfig(cfg);
    expect(pub.appName).toBe(cfg.appName);
    expect(JSON.stringify(pub)).not.toContain(cfg.jwtSecret);
    expect(JSON.stringify(pub)).not.toContain(cfg.demoAccount.password);
  });
});

describe('server API, auth, CSRF, sync, and cache headers', () => {
  let tempDir: string;
  let dbClient: DatabaseClient;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'bp-server-test-'));
    const clientDir = path.join(tempDir, 'client-build');
    await fs.promises.mkdir(path.join(clientDir, '_app', 'immutable'), { recursive: true });
    await fs.promises.writeFile(path.join(clientDir, 'index.html'), '<html><body>SPA</body></html>');
    await fs.promises.writeFile(path.join(clientDir, 'service-worker.js'), '// sw');
    await fs.promises.writeFile(path.join(clientDir, 'manifest.webmanifest'), '{}');
    await fs.promises.writeFile(
      path.join(clientDir, '_app', 'immutable', 'chunk.js'),
      'export const ok = true;'
    );

    const cfg = loadServerConfig({
      APP_ENV: 'test',
      PORT: '0',
      DATA_DIR: tempDir,
      DATABASE_URL: path.join(tempDir, 'test.db'),
      CLIENT_DIR: clientDir,
      JWT_SECRET: 'test-jwt-secret-key-at-least-32-chars-long',
      JWT_REFRESH_SECRET: 'test-refresh-secret-key-at-least-32-chars',
      CSRF_SECRET: 'test-csrf-secret-key-at-least-32-chars-long',
    });

    dbClient = createDatabaseClient({ databaseUrl: cfg.databaseUrl });
    app = createApp(cfg, dbClient);
  });

  afterAll(async () => {
    try {
      dbClient?.close();
    } finally {
      if (tempDir && fs.existsSync(tempDir)) {
        await fs.promises.rm(tempDir, { recursive: true, force: true });
      }
    }
  });

  it('serves /app-config with zero-cache headers and no secrets or internal paths', async () => {
    const res = await request(app).get('/app-config').expect(200);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.body.success).toBe(true);
    expect(res.body.data.apiBaseUrl).toBe('/api');
    expect(res.body.data.jwtSecret).toBeUndefined();
    expect(res.body.data.jwtRefreshSecret).toBeUndefined();
    expect(res.body.data.csrfSecret).toBeUndefined();
    expect(res.body.data.dataDir).toBeUndefined();
    expect(res.body.data.databaseUrl).toBeUndefined();
    expect(res.body.data.clientDir).toBeUndefined();
    expect(res.body.data.demoAccount).toBeUndefined();
  });

  it('enforces auth, CSRF, and supports offline batch sync', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'tester@example.com',
        displayName: 'Tester',
        password: 'Password123!',
      })
      .expect(201);

    const { accessToken, refreshToken, csrfToken } = reg.body.data;
    expect(accessToken).toBeTruthy();
    expect(refreshToken).toBeTruthy();
    expect(csrfToken).toBeTruthy();

    // Mutating without CSRF must fail with 403
    await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ title: 'Blocked', content: 'No CSRF' })
      .expect(403);

    // Mutating with CSRF succeeds
    const created = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'First Note', content: 'Created online' })
      .expect(201);
    expect(created.body.data.note.title).toBe('First Note');

    // Batch sync endpoint works
    const synced = await request(app)
      .post('/api/notes/sync')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        mutations: [
          {
            mutationId: 'm1',
            type: 'upsert_note',
            entityId: 'offline-note-1',
            payload: { title: 'Offline Note', content: 'Synced!', completed: true },
            timestamp: new Date().toISOString(),
          },
        ],
      })
      .expect(200);
    expect(synced.body.data.applied).toBe(1);
    expect(synced.body.data.notes.length).toBe(2);

    // Refresh token issues new access + csrf tokens
    const refreshed = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken })
      .expect(200);
    expect(refreshed.body.data.accessToken).toBeTruthy();
    expect(refreshed.body.data.csrfToken).toBeTruthy();
  });

  it('enforces strict PWA Cache-Control partitioning on static routes', async () => {
    const swRes = await request(app).get('/service-worker.js').expect(200);
    expect(swRes.headers['cache-control']).toContain('no-store');

    const manifestRes = await request(app).get('/manifest.webmanifest').expect(200);
    expect(manifestRes.headers['cache-control']).toContain('no-store');

    const spaRes = await request(app).get('/some-client-route').expect(200);
    expect(spaRes.headers['cache-control']).toContain('no-store');

    const chunkRes = await request(app).get('/_app/immutable/chunk.js').expect(200);
    expect(chunkRes.headers['cache-control']).toContain('immutable');
  });

  it('proxies /api/py/* to the Python service and returns 503 when offline or disabled', async () => {
    const offlineRes = await request(app).get('/api/py/health').expect(503);
    expect(offlineRes.body.success).toBe(false);
    expect(offlineRes.body.error.code).toBe('PYTHON_SERVICE_UNAVAILABLE');
    expect(offlineRes.headers['cache-control']).toContain('no-store');

    const disabledCfg = loadServerConfig({
      APP_ENV: 'test',
      DATA_DIR: tempDir,
      DATABASE_URL: path.join(tempDir, 'test.db'),
      CLIENT_DIR: path.join(tempDir, 'client-build'),
      FEATURE_PYTHON_SERVICE: 'false',
    });
    const disabledApp = createApp(disabledCfg, dbClient);
    const disabledRes = await request(disabledApp).get('/api/py/health').expect(503);
    expect(disabledRes.body.error.code).toBe('PYTHON_SERVICE_DISABLED');

    const mockServer = http.createServer((req, res) => {
      if (req.url === '/api/py/info' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: { service: 'python-service' } }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false }));
    });

    await new Promise<void>((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
    try {
      const addr = mockServer.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      const proxyCfg = loadServerConfig({
        APP_ENV: 'test',
        DATA_DIR: tempDir,
        DATABASE_URL: path.join(tempDir, 'test.db'),
        CLIENT_DIR: path.join(tempDir, 'client-build'),
        PYTHON_SERVICE_URL: `http://127.0.0.1:${port}`,
      });
      const proxyApp = createApp(proxyCfg, dbClient);
      const okRes = await request(proxyApp).get('/api/py/info').expect(200);
      expect(okRes.body.success).toBe(true);
      expect(okRes.body.data.service).toBe('python-service');
      expect(okRes.headers['cache-control']).toContain('no-store');
    } finally {
      await new Promise<void>((resolve, reject) =>
        mockServer.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});
