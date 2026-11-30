/**
 * Environment-agnostic rate-limiting primitives:
 * - `RateLimiter`: Semaphore with cooldown between acquisitions.
 * - `AttemptLimiter`: Sliding-window failure tracker with exponential lockout.
 */

export class RateLimiter {
  private active = 0;
  private lastReleaseAt = 0;
  private readonly queue: Array<() => void> = [];

  constructor(
    private readonly maxConcurrent = 1,
    private readonly cooldownMs = 0
  ) {}

  public async acquire(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      throw new Error('RateLimiter.acquire aborted via AbortSignal');
    }

    if (this.active >= this.maxConcurrent) {
      await new Promise<void>((resolve, reject) => {
        const onAbort = () => {
          const idx = this.queue.indexOf(entry);
          if (idx >= 0) this.queue.splice(idx, 1);
          reject(new Error('RateLimiter.acquire aborted via AbortSignal'));
        };
        const entry = () => {
          signal?.removeEventListener('abort', onAbort);
          resolve();
        };
        signal?.addEventListener('abort', onAbort, { once: true });
        this.queue.push(entry);
      });
    }

    if (this.cooldownMs > 0 && this.lastReleaseAt > 0) {
      const waitMs = this.cooldownMs - (Date.now() - this.lastReleaseAt);
      if (waitMs > 0) {
        await new Promise<void>((resolve, reject) => {
          const onAbort = () => {
            clearTimeout(timer);
            reject(new Error('RateLimiter.acquire aborted during cooldown'));
          };
          const timer = setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve();
          }, waitMs);
          signal?.addEventListener('abort', onAbort, { once: true });
        });
      }
    }

    this.active++;
  }

  public release(): void {
    this.active = Math.max(0, this.active - 1);
    this.lastReleaseAt = Date.now();
    const next = this.queue.shift();
    if (next) next();
  }
}

export interface AttemptLimiterOptions {
  windowMs?: number;
  maxAttempts?: number;
  baseLockoutMs?: number;
  maxLockoutMs?: number;
}

interface AttemptRecord {
  timestamps: number[];
  lockedUntil: number;
  lockoutCount: number;
}

export class AttemptLimiter {
  private readonly records = new Map<string, AttemptRecord>();
  private readonly windowMs: number;
  private readonly maxAttempts: number;
  private readonly baseLockoutMs: number;
  private readonly maxLockoutMs: number;

  constructor(options: AttemptLimiterOptions = {}) {
    this.windowMs = options.windowMs ?? 15 * 60 * 1000;
    this.maxAttempts = options.maxAttempts ?? 5;
    this.baseLockoutMs = options.baseLockoutMs ?? 30 * 1000;
    this.maxLockoutMs = options.maxLockoutMs ?? 15 * 60 * 1000;
  }

  public check(key: string, now = Date.now()): { allowed: boolean; retryAfterMs: number } {
    const rec = this.records.get(key);
    if (!rec) return { allowed: true, retryAfterMs: 0 };

    if (rec.lockedUntil > now) {
      return { allowed: false, retryAfterMs: rec.lockedUntil - now };
    }

    rec.timestamps = rec.timestamps.filter((t) => now - t <= this.windowMs);
    return { allowed: true, retryAfterMs: 0 };
  }

  public recordFailure(key: string, now = Date.now()): { locked: boolean; retryAfterMs: number } {
    const rec = this.records.get(key) ?? { timestamps: [], lockedUntil: 0, lockoutCount: 0 };
    rec.timestamps = rec.timestamps.filter((t) => now - t <= this.windowMs);
    rec.timestamps.push(now);

    if (rec.timestamps.length >= this.maxAttempts) {
      const lockoutMs = Math.min(
        this.maxLockoutMs,
        this.baseLockoutMs * Math.pow(2, rec.lockoutCount)
      );
      rec.lockedUntil = now + lockoutMs;
      rec.lockoutCount++;
      rec.timestamps = [];
      this.records.set(key, rec);
      return { locked: true, retryAfterMs: lockoutMs };
    }

    this.records.set(key, rec);
    return { locked: false, retryAfterMs: 0 };
  }

  public reset(key: string): void {
    this.records.delete(key);
  }
}
