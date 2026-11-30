/**
 * Bounded loop execution guard to prevent infinite loops and support
 * timeout / AbortSignal cancellation.
 */

export interface SafeLoopOptions {
  maxIterations?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  label?: string;
}

export function createLoopGuard(options: SafeLoopOptions = {}) {
  const maxIterations = options.maxIterations ?? 10_000;
  const timeoutMs = options.timeoutMs ?? 5_000;
  const startTime = Date.now();
  const label = options.label ?? 'loop';
  let iterations = 0;

  return {
    /**
     * Call at the top of each `while` iteration.
     * Throws if aborted, timed out, or iteration limit exceeded.
     */
    tick(): void {
      if (options.signal?.aborted) {
        throw new Error(`[SafeLoop:${label}] Aborted via AbortSignal`);
      }
      if (++iterations > maxIterations) {
        throw new Error(`[SafeLoop:${label}] Exceeded maxIterations (${maxIterations})`);
      }
      if (Date.now() - startTime > timeoutMs) {
        throw new Error(`[SafeLoop:${label}] Exceeded timeoutMs (${timeoutMs}ms)`);
      }
    },
    get count(): number {
      return iterations;
    },
  };
}
