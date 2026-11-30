import type { Server } from 'node:http';

export interface ShutdownOptions {
  server: Server;
  onFlush?: () => void | Promise<void>;
  onClose?: () => void | Promise<void>;
  timeoutMs?: number;
}

/**
 * Coordinates graceful server shutdown on SIGINT/SIGTERM:
 * marks readiness as shutting down (503), drains HTTP connections,
 * flushes/closes resources, and enforces a bounded safety timeout.
 */
export class ShutdownCoordinator {
  private shuttingDown = false;

  public isShuttingDown(): boolean {
    return this.shuttingDown;
  }

  public async trigger(reason: string, options: ShutdownOptions): Promise<void> {
    if (this.shuttingDown) return;
    this.shuttingDown = true;

    const timeoutMs = options.timeoutMs ?? 5000;
    const forceTimer = setTimeout(async () => {
      try {
        await options.onClose?.();
      } finally {
        if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
          process.exit(1);
        }
      }
    }, timeoutMs);
    forceTimer.unref();

    try {
      await options.onFlush?.();
    } catch {
      // Continue shutdown even if flush fails
    }

    await new Promise<void>((resolve) => {
      options.server.close(() => resolve());
    });

    clearTimeout(forceTimer);
    try {
      await options.onClose?.();
    } finally {
      if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
        process.exit(0);
      }
    }
  }
}

export const shutdownCoordinator = new ShutdownCoordinator();
