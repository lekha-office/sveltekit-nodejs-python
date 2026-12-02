export type ThemeMode = 'light' | 'dark';
export type ThemeStyle = 'glass-3d' | 'glass-flat' | 'glass-135-3d' | 'glass-135-flat';

export interface ThemeStyleOption {
  id: ThemeStyle;
  label: string;
  shortLabel: string;
  description: string;
}

export const THEME_STYLE_OPTIONS: readonly ThemeStyleOption[] = [
  {
    id: 'glass-3d',
    label: 'Glassmorphism 3D',
    shortLabel: 'Glass 3D',
    description: 'Top-down 3D specular rim highlights and layered depth',
  },
  {
    id: 'glass-flat',
    label: 'Glassmorphism',
    shortLabel: 'Glassmorphism',
    description: 'Top-down flatter frosted plane with half highlight and shadow',
  },
  {
    id: 'glass-135-3d',
    label: 'Glassmorphism 135Deg 3D',
    shortLabel: '135Deg 3D',
    description: '135° diagonal 3D specular rim highlights and directional depth',
  },
  {
    id: 'glass-135-flat',
    label: 'Glassmorphism 135Deg',
    shortLabel: '135Deg',
    description: '135° diagonal flatter frosted plane with half highlight and shadow',
  },
] as const;

const THEME_STORAGE_KEY = 'bp_theme_mode';
const THEME_STYLE_STORAGE_KEY = 'bp_theme_style';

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

function detectInitialThemeStyle(): ThemeStyle {
  if (typeof window === 'undefined') return 'glass-3d';
  try {
    const saved = localStorage.getItem(THEME_STYLE_STORAGE_KEY);
    if (
      saved === 'glass-3d' ||
      saved === 'glass-flat' ||
      saved === 'glass-135-3d' ||
      saved === 'glass-135-flat'
    ) {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return 'glass-3d';
}

/**
 * Reactive theme controller synchronizing Light/Dark (`data-theme` + `.dark`),
 * surface theme (`data-theme-style`), and `<meta name="theme-color">` on `<html>`.
 */
export class ThemeCtrl {
  public mode = $state<ThemeMode>(detectInitialTheme());
  public style = $state<ThemeStyle>(detectInitialThemeStyle());

  public get activeStyleOption(): ThemeStyleOption {
    return (
      THEME_STYLE_OPTIONS.find((opt) => opt.id === this.style) ?? THEME_STYLE_OPTIONS[0]
    );
  }

  public apply(): void {
    if (typeof document !== 'undefined') {
      const isDark = this.mode === 'dark';
      document.documentElement.setAttribute('data-theme', this.mode);
      document.documentElement.setAttribute('data-theme-style', this.style);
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

  public setStyle(next: ThemeStyle): void {
    this.style = next;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(THEME_STYLE_STORAGE_KEY, next);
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
