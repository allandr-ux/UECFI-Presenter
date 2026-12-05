import { useCallback, useEffect, useState } from 'react';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedColorScheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'uecfi_color_scheme';

/**
 * Reads the persisted theme override from localStorage.
 * Returns 'system' when no explicit override is stored or storage is unavailable.
 */
export function getStoredThemePreference(): ThemePreference {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark') {
      return raw;
    }
  } catch {
    // Storage may be blocked in restricted contexts; fall back to system default.
  }
  return 'system';
}

/**
 * Reads the current OS/browser prefers-color-scheme value.
 */
export function getSystemColorScheme(): ResolvedColorScheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'dark';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * Resolves a ThemePreference ('system' | 'light' | 'dark') to the active scheme.
 */
export function resolveColorScheme(
  preference: ThemePreference,
  systemScheme: ResolvedColorScheme = getSystemColorScheme()
): ResolvedColorScheme {
  return preference === 'system' ? systemScheme : preference;
}

/**
 * Updates <meta name="color-scheme">, persists the override to localStorage
 * (removing the entry when reverting to 'system'), and syncs Electron's nativeTheme.
 */
export function applyThemePreference(preference: ThemePreference, persist = true): void {
  const metaContent = preference === 'system' ? 'light dark' : preference;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = metaContent;
  }

  if (persist) {
    try {
      if (preference === 'system') {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, preference);
      }
    } catch {
      // Still apply the theme to the active document even if persistence fails.
    }
  }

  // Sync Electron's native window frame, titlebar, and menus with the chosen scheme.
  window.presenterAPI?.setThemeSource?.(preference);
}

/**
 * React hook for managing the desktop app's theme preference.
 * Stays in sync with OS preference changes and cross-window localStorage updates
 * without retroactively clearing a pinned user preference.
 */
export function useThemePreference() {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => getStoredThemePreference());
  const [systemScheme, setSystemScheme] = useState<ResolvedColorScheme>(() => getSystemColorScheme());

  const resolvedScheme = resolveColorScheme(preference, systemScheme);

  // Sync initial preference to <meta> and Electron nativeTheme on mount.
  useEffect(() => {
    applyThemePreference(preference, false);
  }, [preference]);

  // Listen for OS color-scheme changes so 'system' mode and UI labels stay accurate.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemScheme(event.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Stay in sync when another window (e.g. Operator Console / About) changes the stored theme.
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      const next: ThemePreference =
        event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : 'system';
      setPreferenceState(next);
      applyThemePreference(next, false);
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    applyThemePreference(next, true);
  }, []);

  /**
   * Two-state quick toggle: flips to the opposite of the currently rendered scheme.
   * If that matches the current OS preference, reverts to 'system' (unpinned)
   * rather than invisibly pinning against future OS changes.
   */
  const toggleTheme = useCallback(() => {
    const currentSystem = getSystemColorScheme();
    const currentRendered = resolveColorScheme(preference, currentSystem);
    const target: ResolvedColorScheme = currentRendered === 'dark' ? 'light' : 'dark';
    const nextPref: ThemePreference = target === currentSystem ? 'system' : target;
    setPreference(nextPref);
  }, [preference, setPreference]);

  return {
    preference,
    systemScheme,
    resolvedScheme,
    setPreference,
    toggleTheme
  };
}
