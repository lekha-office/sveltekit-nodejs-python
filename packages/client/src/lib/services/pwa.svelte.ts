interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const RELOAD_TIMESTAMP_KEY = 'bp_pwa_last_reload';
const RELOAD_ATTEMPTS_KEY = 'bp_pwa_reload_count';
const LOOP_WINDOW_MS = 20_000;
const MAX_RAPID_RELOADS = 2;

export function safeReload(force = false): boolean {
  if (force) {
    try {
      sessionStorage.removeItem(RELOAD_ATTEMPTS_KEY);
      sessionStorage.removeItem(RELOAD_TIMESTAMP_KEY);
    } catch {
      // Ignore
    }
    if (typeof window !== 'undefined') window.location.reload();
    return true;
  }

  try {
    const now = Date.now();
    const last = parseInt(sessionStorage.getItem(RELOAD_TIMESTAMP_KEY) || '0', 10);
    let attempts = parseInt(sessionStorage.getItem(RELOAD_ATTEMPTS_KEY) || '0', 10);
    attempts = now - last < LOOP_WINDOW_MS ? attempts + 1 : 1;
    sessionStorage.setItem(RELOAD_TIMESTAMP_KEY, String(now));
    sessionStorage.setItem(RELOAD_ATTEMPTS_KEY, String(attempts));

    if (attempts > MAX_RAPID_RELOADS) {
      console.warn('[PwaService] Reload suppressed by circuit breaker.');
      return false;
    }
  } catch {
    // Ignore
  }

  if (typeof window !== 'undefined') window.location.reload();
  return true;
}

export class PwaService {
  private _installEvent: BeforeInstallPromptEvent | null = null;
  private _waitingWorker: ServiceWorker | null = null;
  private _started = false;
  private _updateTimer: ReturnType<typeof setInterval> | null = null;

  public isOnline = $state<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  public installAvailable = $state<boolean>(false);
  public isStandalone = $state<boolean>(false);
  public updateAvailable = $state<boolean>(false);
  public swStatus = $state<'unsupported' | 'registering' | 'active' | 'error'>('registering');
  public registration = $state<ServiceWorkerRegistration | null>(null);

  public init(): void {
    if (typeof window === 'undefined' || this._started) return;
    this._started = true;

    this.isOnline = navigator.onLine;
    this.isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((navigator as unknown as { standalone?: boolean }).standalone);

    window.addEventListener('online', () => {
      this.isOnline = true;
    });
    window.addEventListener('offline', () => {
      this.isOnline = false;
    });

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this._installEvent = e as BeforeInstallPromptEvent;
      this.installAvailable = true;
    });

    window.addEventListener('appinstalled', () => {
      this.installAvailable = false;
      this._installEvent = null;
      this.isStandalone = true;
    });

    void this.registerServiceWorker();
  }

  private async registerServiceWorker(): Promise<void> {
    if (!('serviceWorker' in navigator)) {
      this.swStatus = 'unsupported';
      return;
    }

    try {
      const reg = await navigator.serviceWorker.register('/service-worker.js', {
        scope: '/',
        updateViaCache: 'none',
      });
      this.registration = reg;
      this.swStatus = 'active';

      if (reg.waiting) {
        this._waitingWorker = reg.waiting;
        this.updateAvailable = true;
      }

      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            this._waitingWorker = newWorker;
            this.updateAvailable = true;
          }
        });
      });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        safeReload(false);
      });

      this._updateTimer = setInterval(() => {
        reg.update().catch(() => {});
      }, 30 * 60 * 1000);
    } catch {
      this.swStatus = 'error';
    }
  }

  public async promptInstall(): Promise<boolean> {
    if (!this._installEvent) return false;
    await this._installEvent.prompt();
    const { outcome } = await this._installEvent.userChoice;
    this._installEvent = null;
    this.installAvailable = false;
    return outcome === 'accepted';
  }

  public applyUpdate(): void {
    if (this._waitingWorker) {
      this._waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } else {
      safeReload(true);
    }
  }

  public destroy(): void {
    if (this._updateTimer) {
      clearInterval(this._updateTimer);
      this._updateTimer = null;
    }
  }
}

export const pwaService = new PwaService();
