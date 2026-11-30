import { describe, it, expect } from 'vitest';
import { runWithConcurrency } from '../src/concurrency.js';

describe('runWithConcurrency', () => {
  it('bounds active workers and preserves result order', async () => {
    let active = 0;
    let maxActive = 0;

    const results = await runWithConcurrency([1, 2, 3, 4, 5], 2, async (n) => {
      active++;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active--;
      return n * 10;
    });

    expect(maxActive).toBeLessThanOrEqual(2);
    expect(results).toEqual([10, 20, 30, 40, 50]);
  });

  it('aborts cleanly when AbortSignal is triggered', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      runWithConcurrency([1, 2, 3], 2, async (n) => n, { signal: controller.signal })
    ).rejects.toThrow(/aborted/i);
  });
});
