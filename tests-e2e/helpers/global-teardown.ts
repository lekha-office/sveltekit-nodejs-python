import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Playwright global teardown: removes the ephemeral E2E sandbox directory
 * created in `playwright.config.ts` so repeated runs leave zero temp artifacts.
 */
export default async function globalTeardown(): Promise<void> {
  const sandboxDir = process.env.E2E_SANDBOX_DIR;
  if (!sandboxDir) return;

  const resolvedSandbox = path.resolve(sandboxDir);
  const resolvedTmp = path.resolve(os.tmpdir());

  if (
    resolvedSandbox.startsWith(resolvedTmp) &&
    path.basename(resolvedSandbox).startsWith('bp-e2e-') &&
    fs.existsSync(resolvedSandbox)
  ) {
    try {
      await fs.promises.rm(resolvedSandbox, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}
