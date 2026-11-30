import { describe, it, expect } from 'vitest';
import { setSessionTokens, getAccessToken, getCsrfToken, clearSessionTokens } from '../src/lib/api/authFetch.js';

describe('client authFetch token helpers', () => {
  it('stores and clears in-memory session and CSRF tokens cleanly', () => {
    try {
      setSessionTokens({ accessToken: 'acc-123', refreshToken: 'ref-456', csrfToken: 'csrf-789' });
      expect(getAccessToken()).toBe('acc-123');
      expect(getCsrfToken()).toBe('csrf-789');
    } finally {
      clearSessionTokens();
    }
    expect(getAccessToken()).toBeNull();
    expect(getCsrfToken()).toBeNull();
  });
});
