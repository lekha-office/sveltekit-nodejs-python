export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'bp_theme_mode';

function detectInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore
  }
  return 'light';
}

export class ThemeCtrl {
  public mode = $state<ThemeMode>(detectInitialTheme());

  public apply(): void {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', this.mode);
    }
  }

  public setTheme(next: ThemeMode): void {
    this.mode = next;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore
      }
    }
    this.apply();
  }

  public toggle(): void {
    this.setTheme(this.mode === 'light' ? 'dark' : 'light');
  }
}

export const themeCtrl = new ThemeCtrl();
