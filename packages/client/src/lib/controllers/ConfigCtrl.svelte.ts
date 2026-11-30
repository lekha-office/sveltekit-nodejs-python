import type { PublicAppConfig } from '@boilerplate/shared-lib';
import { safeAuthFetch } from '$lib/api/safeApi.js';

const CONFIG_STORAGE_KEY = 'bp_public_app_config';

export const DEFAULT_PUBLIC_CONFIG: PublicAppConfig = {
  appName: 'SvelteKit PWA Boilerplate',
  appEnv: 'development',
  apiBaseUrl: '/api',
  version: '1.0.0',
  minClientVersion: '1.0.0',
  features: {
    offlineSync: true,
    registration: true,
    demoMode: true,
    pythonService: true,
  },
  limits: {
    maxNoteTitleLength: 120,
    maxNoteBodyLength: 4000,
    syncBatchMaxLimit: 200,
  },
};

function readPersistedConfig(): PublicAppConfig | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PublicAppConfig;
    if (parsed && parsed.appName && parsed.features && parsed.limits) {
      return parsed;
    }
  } catch {
    // Ignore storage error
  }
  return null;
}

function persistConfig(cfg: PublicAppConfig): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage error
  }
}

export class ConfigCtrl {
  public config = $state<PublicAppConfig>(readPersistedConfig() ?? DEFAULT_PUBLIC_CONFIG);
  public loading = $state<boolean>(false);
  public lastFetchedAt = $state<string | null>(null);
  public source = $state<'default' | 'cache' | 'server'>(
    readPersistedConfig() ? 'cache' : 'default'
  );

  public async load(forceRefresh = false): Promise<PublicAppConfig> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false && !forceRefresh) {
      return this.config;
    }

    this.loading = true;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3000) : null;

    try {
      const result = await safeAuthFetch<PublicAppConfig>(
        '/app-config',
        controller ? { signal: controller.signal } : {}
      );
      if (result.ok && result.data) {
        this.config = result.data;
        this.source = 'server';
        this.lastFetchedAt = new Date().toISOString();
        persistConfig(result.data);
        return this.config;
      }
    } catch {
      // Offline or unreachable: retain cached/default config gracefully
    } finally {
      if (timer) clearTimeout(timer);
      this.loading = false;
    }

    return this.config;
  }
}

export const configCtrl = new ConfigCtrl();
