import { describe, it, expect } from 'vitest';
import { assertNoSensitiveKeys, createLoopGuard } from '../src/index.js';

describe('shared-lib security', () => {
  it('allows safe public configuration objects', () => {
    expect(() =>
      assertNoSensitiveKeys({
        appName: 'Demo',
        features: { offlineSync: true },
        limits: { maxNoteTitleLength: 120 },
      })
    ).not.toThrow();
  });

  it('rejects objects containing sensitive keys at any depth', () => {
    expect(() => assertNoSensitiveKeys({ jwtSecret: 'abc' })).toThrow(/Security Violation/);
    expect(() => assertNoSensitiveKeys({ nested: { apiKey: '123' } })).toThrow(/Security Violation/);
    expect(() => assertNoSensitiveKeys({ dbPassword: 'xyz' })).toThrow(/Security Violation/);
  });
});

describe('shared-lib safeLoop', () => {
  it('enforces maxIterations', () => {
    const guard = createLoopGuard({ maxIterations: 3, label: 'test' });
    guard.tick();
    guard.tick();
    guard.tick();
    expect(() => guard.tick()).toThrow(/Exceeded maxIterations/);
  });

  it('respects AbortSignal', () => {
    const controller = new AbortController();
    const guard = createLoopGuard({ signal: controller.signal, label: 'abort-test' });
    controller.abort();
    expect(() => guard.tick()).toThrow(/Aborted/);
  });
});
