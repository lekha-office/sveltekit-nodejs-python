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
    // Ignore storage access errors in restricted contexts
  }
  return 'light';
}

/**
 * Reactive theme controller synchronizing both `data-theme` and `.dark` class
 * on `<html>` alongside `<meta name="theme-color">` for seamless Light/Dark mode.
 */
export class ThemeCtrl {
  public mode = $state<ThemeMode>(detectInitialTheme());

  public apply(): void {
    if (typeof document !== 'undefined') {
      const isDark = this.mode === 'dark';
      document.documentElement.setAttribute('data-theme', this.mode);
      document.documentElement.classList.toggle('dark', isDark);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', isDark ? '#181e2b' : '#eef2f8');
      }
    }
  }

  public setTheme(next: ThemeMode): void {
    this.mode = next;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors
      }
    }
    this.apply();
  }

  public toggle(): void {
    this.setTheme(this.mode === 'light' ? 'dark' : 'light');
  }
}

export const themeCtrl = new ThemeCtrl();
