import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createLoopGuard } from '@boilerplate/shared-lib';

const writeLocks = new Map<string, Promise<void>>();

/**
 * Serializes concurrent in-process writes to the same file path with bounded
 * iteration, timeout, and AbortSignal cancellation guarantees.
 */
async function withFileLock<T>(
  filePath: string,
  fn: () => Promise<T>,
  signal?: AbortSignal
): Promise<T> {
  const normalizedPath = path.resolve(filePath);
  const guard = createLoopGuard({
    maxIterations: 1000,
    timeoutMs: 15000,
    signal,
    label: 'atomicFileLock',
  });

  while (writeLocks.has(normalizedPath)) {
    guard.tick();
    try {
      await writeLocks.get(normalizedPath);
    } catch {
      // Ignore prior holder error and re-check lock state
    }
  }

  let releaseLock: () => void = () => {};
  const lockPromise = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });
  writeLocks.set(normalizedPath, lockPromise);

  try {
    return await fn();
  } finally {
    writeLocks.delete(normalizedPath);
    releaseLock();
  }
}

/**
 * Atomically writes data to `targetPath`:
 * 1. Acquires an in-process lock for the target path.
 * 2. Writes to a unique temporary file in the same directory and flushes via `sync()`.
 * 3. Atomically replaces the target using `fs.promises.rename`.
 */
export async function writeAtomicFile(
  targetPath: string,
  data: string | Buffer | Uint8Array,
  options?: { encoding?: BufferEncoding; mode?: number; signal?: AbortSignal }
): Promise<void> {
  return withFileLock(
    targetPath,
    async () => {
      const resolvedTarget = path.resolve(targetPath);
      const dir = path.dirname(resolvedTarget);
      await fs.promises.mkdir(dir, { recursive: true });

      const tmpFile = `${resolvedTarget}.${crypto.randomUUID()}.tmp`;
      try {
        const handle = await fs.promises.open(tmpFile, 'w', options?.mode);
        try {
          if (typeof data === 'string') {
            await handle.writeFile(data, { encoding: options?.encoding ?? 'utf-8' });
          } else {
            await handle.writeFile(data);
          }
          await handle.sync();
        } finally {
          await handle.close();
        }
        await fs.promises.rename(tmpFile, resolvedTarget);
      } catch (err) {
        try {
          await fs.promises.unlink(tmpFile);
        } catch {
          // Ignore cleanup error
        }
        throw err;
      }
    },
    options?.signal
  );
}
