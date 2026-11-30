import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getAvailablePort } from './tests-e2e/helpers/portAllocator.js';

const serverPort = process.env.E2E_SERVER_PORT
  ? parseInt(process.env.E2E_SERVER_PORT, 10)
  : await getAvailablePort(0);
const clientPort = process.env.E2E_CLIENT_PORT
  ? parseInt(process.env.E2E_CLIENT_PORT, 10)
  : await getAvailablePort(0);

process.env.E2E_SERVER_PORT = String(serverPort);
process.env.E2E_CLIENT_PORT = String(clientPort);

let sandboxDir = process.env.E2E_SANDBOX_DIR || '';
if (!sandboxDir) {
  sandboxDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-e2e-'));
  process.env.E2E_SANDBOX_DIR = sandboxDir;
  const cleanupSandbox = () => {
    try {
      if (fs.existsSync(sandboxDir)) {
        fs.rmSync(sandboxDir, { recursive: true, force: true });
      }
    } catch {
      // Ignore cleanup errors
    }
  };
  process.once('SIGINT', cleanupSandbox);
  process.once('SIGTERM', cleanupSandbox);
  process.once('exit', cleanupSandbox);
}

export default defineConfig({
  testDir: './tests-e2e',
  globalTeardown: './tests-e2e/helpers/global-teardown.ts',
  timeout: 30_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${clientPort}`,
    trace: 'on-first-retry',
    launchOptions: {
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-background-timer-throttling',
      ],
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node dist/server.js',
      cwd: './packages/server',
      url: `http://127.0.0.1:${serverPort}/app-config`,
      reuseExistingServer: false,
      env: {
        APP_ENV: 'test',
        NODE_ENV: 'test',
        HOST: '127.0.0.1',
        PORT: String(serverPort),
        DATA_DIR: sandboxDir,
        DATABASE_URL: path.join(sandboxDir, 'e2e.db'),
        JWT_SECRET: 'e2e-jwt-secret-key-at-least-32-chars-long',
        JWT_REFRESH_SECRET: 'e2e-refresh-secret-key-at-least-32-chars',
        CSRF_SECRET: 'e2e-csrf-secret-key-at-least-32-chars-long',
      },
    },
    {
      command: `npx vite preview --port ${clientPort} --strictPort`,
      cwd: './packages/client',
      url: `http://127.0.0.1:${clientPort}/`,
      reuseExistingServer: false,
      env: {
        PORT: String(clientPort),
        SERVER_PORT: String(serverPort),
        VITE_BACKEND_URL: `http://127.0.0.1:${serverPort}`,
      },
    },
  ],
});
