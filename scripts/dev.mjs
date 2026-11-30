#!/usr/bin/env node
/**
 * Monorepo Development Orchestrator
 *
 * Spawns and supervises workspace services concurrently with colored prefixes
 * and clean shutdown on SIGINT / SIGTERM.
 *
 * To integrate a Python, Rust, or other non-TypeScript package in `./packages/<name>`,
 * add an entry to the `SERVICES` array below (or set `ENABLE_SIDECAR=true` as an example).
 */

import { spawn } from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { TestLifecycleManager } from './test-lifecycle-helper.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const SERVICES = [
  {
    name: 'server',
    prefix: '\x1b[34m[server]\x1b[0m',
    cwd: path.join(ROOT_DIR, 'packages', 'server'),
    command: 'npm',
    args: ['run', 'dev'],
  },
  {
    name: 'client',
    prefix: '\x1b[32m[client]\x1b[0m',
    cwd: path.join(ROOT_DIR, 'packages', 'client'),
    command: 'npm',
    args: ['run', 'dev'],
  },
  // Decoupled Python FastAPI sidecar (enabled with ENABLE_PYTHON_SERVICE=true)
  ...(process.env.ENABLE_PYTHON_SERVICE === 'true'
    ? [
        {
          name: 'python',
          prefix: '\x1b[35m[python]\x1b[0m',
          cwd: ROOT_DIR,
          command: 'bash',
          args: ['./scripts/run-python-service.sh', '--reload', '--reload-dir', 'app'],
        },
      ]
    : []),
];

const lifecycle = new TestLifecycleManager('DevOrchestrator');
const children = [];

function streamOutput(stream, prefix, isError = false) {
  if (!stream) return;
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  rl.on('line', (line) => {
    const out = line ? `${prefix} ${line}` : '';
    if (isError) console.error(out);
    else console.log(out);
  });
}

for (const svc of SERVICES) {
  const childEnv =
    svc.name === 'server'
      ? { ...process.env, SERVER_PORT: process.env.SERVER_PORT || '5181', FORCE_COLOR: '1' }
      : { ...process.env, FORCE_COLOR: '1' };
  const child = lifecycle.trackProcess(
    spawn(svc.command, svc.args, {
      cwd: svc.cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: childEnv,
    })
  );
  streamOutput(child.stdout, svc.prefix, false);
  streamOutput(child.stderr, svc.prefix, true);
  child.on('error', (err) => {
    console.error(`${svc.prefix} Failed to start: ${err.message}`);
  });
  children.push(child);
}

async function shutdown(signal) {
  console.log(`\n\x1b[36m[dev]\x1b[0m Received ${signal}, stopping services...`);
  const timer = setTimeout(() => {
    for (const child of children) {
      if (child.pid && !child.killed) {
        child.kill('SIGKILL');
      }
    }
    process.exit(0);
  }, 3000);
  timer.unref();

  await lifecycle.cleanup();
  clearTimeout(timer);
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGHUP', () => void shutdown('SIGHUP'));
