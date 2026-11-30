import { describe, it, expect } from 'vitest';
import {
  RateLimiter,
  AttemptLimiter,
  isBlockedPort,
  validateServicePort,
  escapeHtml,
  stripHtml,
  sanitizeText,
} from '../src/index.js';

describe('shared-lib essentials', () => {
  it('RateLimiter serializes concurrent acquisitions and AttemptLimiter enforces lockout', async () => {
    const limiter = new RateLimiter(1, 0);
    await limiter.acquire();
    let secondAcquired = false;
    const pending = limiter.acquire().then(() => {
      secondAcquired = true;
      limiter.release();
    });
    await Promise.resolve();
    expect(secondAcquired).toBe(false);
    limiter.release();
    await pending;
    expect(secondAcquired).toBe(true);

    const attempts = new AttemptLimiter({ maxAttempts: 2, baseLockoutMs: 1000 });
    expect(attempts.check('ip:user', 1000).allowed).toBe(true);
    expect(attempts.recordFailure('ip:user', 1000).locked).toBe(false);
    const second = attempts.recordFailure('ip:user', 1100);
    expect(second.locked).toBe(true);
    expect(attempts.check('ip:user', 1500).allowed).toBe(false);
    attempts.reset('ip:user');
    expect(attempts.check('ip:user', 1500).allowed).toBe(true);
  });

  it('blockedPorts rejects WHATWG unsafe ports and accepts standard HTTP ports', () => {
    expect(isBlockedPort(22)).toBe(true);
    expect(isBlockedPort(5181)).toBe(false);
    expect(() => validateServicePort(25, 'PORT')).toThrow(/blocked-port/);
    expect(validateServicePort(5181, 'PORT')).toBe(5181);
  });

  it('sanitize helpers escape HTML, strip tags, and remove control characters', () => {
    expect(escapeHtml('<script>"a"&\'b\'</script>')).toBe(
      '&lt;script&gt;&quot;a&quot;&amp;&#39;b&#39;&lt;/script&gt;'
    );
    expect(stripHtml('<p>Hello <b>World</b></p>')).toBe('Hello World');
    expect(sanitizeText('  hi\u0000there  ', 5)).toBe('hithe');
  });
});
