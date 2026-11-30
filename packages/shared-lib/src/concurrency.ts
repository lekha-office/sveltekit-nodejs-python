/**
 * Bounded-concurrency async task runner.
 * Prevents Promise.allSettled stampedes when prefetching assets, syncing batches,
 * or executing parallel worker/API calls.
 */

export interface ConcurrencyOptions {
  signal?: AbortSignal;
}

export async function runWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
  options: ConcurrencyOptions = {}
): Promise<R[]> {
  if (items.length === 0) return [];
  const limit = Math.max(1, Math.floor(concurrency));
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < items.length) {
      if (options.signal?.aborted) {
        throw new Error('runWithConcurrency aborted via AbortSignal');
      }
      const current = nextIndex++;
      results[current] = await worker(items[current], current);
    }
  }

  const workerCount = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}
