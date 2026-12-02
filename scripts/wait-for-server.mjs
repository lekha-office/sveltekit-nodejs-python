#!/usr/bin/env node
/**
 * Waits briefly for the local Express API server to listen on SERVER_PORT
 * before Vite starts accepting browser requests, preventing startup
 * ECONNREFUSED proxy errors on `/app-config` and `/api/*`.
 */

const port = process.env.SERVER_PORT || process.env.BACKEND_PORT || '5181';
const url = `http://127.0.0.1:${port}/ready`;
const maxWaitMs = 12_000;
const pollIntervalMs = 200;
const maxIterations = Math.ceil(maxWaitMs / pollIntervalMs) + 5;

async function waitForServer() {
  const deadline = Date.now() + maxWaitMs;
  let attempts = 0;

  while (Date.now() < deadline && attempts < maxIterations) {
    attempts += 1;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1000);
    try {
      const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
      if (res.ok) {
        return;
      }
    } catch {
      // Backend still starting up; retry until timeout
    } finally {
      clearTimeout(timer);
    }
    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }
}

await waitForServer();
