import type { ApiResponse, AuthSessionResponse, AuthUser } from '@boilerplate/shared-lib';
import {
  authFetch,
  clearSessionTokens,
  getAccessToken,
  setSessionTokens,
} from '$lib/api/authFetch.js';

const USER_STORAGE_KEY = 'bp_cached_auth_user';

function readCachedUser(): AuthUser | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function persistUser(user: AuthUser | null): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (user) localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export class AuthCtrl {
  public user = $state<AuthUser | null>(readCachedUser());
  public loading = $state<boolean>(false);
  public error = $state<string | null>(null);

  public get isAuthenticated(): boolean {
    return Boolean(this.user);
  }

  public async checkAuth(): Promise<void> {
    if (!getAccessToken() && !this.user) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      // Offline-first: retain cached user snapshot
      return;
    }

    try {
      const res = await authFetch('/api/auth/me');
      if (res.ok) {
        const json = (await res.json()) as ApiResponse<{ user: AuthUser; csrfToken?: string }>;
        if (json.success && json.data?.user) {
          this.user = json.data.user;
          persistUser(json.data.user);
          if (json.data.csrfToken) {
            setSessionTokens({ csrfToken: json.data.csrfToken });
          }
        }
      } else if (res.status === 401 || res.status === 403) {
        this.user = null;
        persistUser(null);
        clearSessionTokens();
      }
      // On 5xx or network error, retain cached user offline
    } catch {
      // Offline blip: keep cached user
    }
  }

  public async login(email: string, password: string): Promise<boolean> {
    this.loading = true;
    this.error = null;
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json()) as ApiResponse<AuthSessionResponse>;
      if (!res.ok || !json.success || !json.data) {
        this.error = json.error?.message || 'Login failed';
        return false;
      }

      setSessionTokens({
        accessToken: json.data.accessToken,
        refreshToken: json.data.refreshToken ?? null,
        csrfToken: json.data.csrfToken,
      });
      this.user = json.data.user;
      persistUser(json.data.user);
      return true;
    } catch {
      this.error = 'Unable to reach server. Check your connection.';
      return false;
    } finally {
      this.loading = false;
    }
  }

  public async register(email: string, displayName: string, password: string): Promise<boolean> {
    this.loading = true;
    this.error = null;
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, displayName, password }),
      });
      const json = (await res.json()) as ApiResponse<AuthSessionResponse>;
      if (!res.ok || !json.success || !json.data) {
        this.error = json.error?.message || 'Registration failed';
        return false;
      }

      setSessionTokens({
        accessToken: json.data.accessToken,
        refreshToken: json.data.refreshToken ?? null,
        csrfToken: json.data.csrfToken,
      });
      this.user = json.data.user;
      persistUser(json.data.user);
      return true;
    } catch {
      this.error = 'Unable to reach server. Check your connection.';
      return false;
    } finally {
      this.loading = false;
    }
  }

  public async logout(): Promise<void> {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
      });
    } catch {
      // Proceed with local cleanup even if offline
    }
    this.user = null;
    persistUser(null);
    clearSessionTokens();
  }
}

export const authCtrl = new AuthCtrl();
