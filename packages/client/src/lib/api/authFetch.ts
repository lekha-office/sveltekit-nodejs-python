const ACCESS_TOKEN_KEY = 'bp_access_token';
const REFRESH_TOKEN_KEY = 'bp_refresh_token';
const CSRF_TOKEN_KEY = 'bp_csrf_token';

let memAccessToken: string | null = null;
let memRefreshToken: string | null = null;
let memCsrfToken: string | null = null;
let refreshInFlight: Promise<boolean> | null = null;

export function getAccessToken(): string | null {
  if (!memAccessToken && typeof localStorage !== 'undefined') {
    try {
      memAccessToken = localStorage.getItem(ACCESS_TOKEN_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return memAccessToken;
}

export function getRefreshToken(): string | null {
  if (!memRefreshToken && typeof localStorage !== 'undefined') {
    try {
      memRefreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return memRefreshToken;
}

export function getCsrfToken(): string | null {
  if (!memCsrfToken && typeof localStorage !== 'undefined') {
    try {
      memCsrfToken = localStorage.getItem(CSRF_TOKEN_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return memCsrfToken;
}

export function setSessionTokens(tokens: {
  accessToken?: string | null;
  refreshToken?: string | null;
  csrfToken?: string | null;
}): void {
  if (tokens.accessToken !== undefined) {
    memAccessToken = tokens.accessToken;
    try {
      if (tokens.accessToken) localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
      else localStorage.removeItem(ACCESS_TOKEN_KEY);
    } catch {
      // Ignore
    }
  }
  if (tokens.refreshToken !== undefined) {
    memRefreshToken = tokens.refreshToken;
    try {
      if (tokens.refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
      else localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      // Ignore
    }
  }
  if (tokens.csrfToken !== undefined) {
    memCsrfToken = tokens.csrfToken;
    try {
      if (tokens.csrfToken) localStorage.setItem(CSRF_TOKEN_KEY, tokens.csrfToken);
      else localStorage.removeItem(CSRF_TOKEN_KEY);
    } catch {
      // Ignore
    }
  }
}

export function clearSessionTokens(): void {
  setSessionTokens({ accessToken: null, refreshToken: null, csrfToken: null });
}

export async function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const rt = getRefreshToken();
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
        },
        body: JSON.stringify(rt ? { refreshToken: rt } : {}),
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          clearSessionTokens();
        }
        return false;
      }

      const json = (await res.json()) as {
        success?: boolean;
        data?: { accessToken?: string; refreshToken?: string; csrfToken?: string };
      };
      if (json?.success && json.data?.accessToken) {
        setSessionTokens({
          accessToken: json.data.accessToken,
          refreshToken: json.data.refreshToken ?? rt,
          csrfToken: json.data.csrfToken ?? null,
        });
        return true;
      }
      return false;
    } catch {
      // Network error / offline: keep existing cached session intact
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/**
 * Authenticated fetch wrapper:
 * - Attaches Authorization Bearer token, credentials: 'include', and X-CSRF-Token on mutations
 * - Enforces cache: 'no-store' and zero-cache headers
 * - Intercepts HTTP 401 to refresh the access token once and retry automatically
 */
export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase();
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);

  const buildHeaders = (): Headers => {
    const headers = new Headers(init.headers);
    headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    headers.set('Pragma', 'no-cache');

    const token = getAccessToken();
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    if (isMutating && !headers.has('X-CSRF-Token')) {
      const csrf = getCsrfToken();
      if (csrf) headers.set('X-CSRF-Token', csrf);
    }

    return headers;
  };

  let res = await fetch(input, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
    headers: buildHeaders(),
  });

  if (res.status === 401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      res = await fetch(input, {
        ...init,
        credentials: 'include',
        cache: 'no-store',
        headers: buildHeaders(),
      });
    }
  }

  return res;
}
