import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';

/**
 * Synchronizes persisted UI Preferences (Theme: Light / Dark / System,
 * Density: Comfortable / Compact) onto the document root immediately.
 * Print and PDF sheets remain isolated via print/sheet CSS rules.
 */
export function useUiPreferencesSync() {
  const uiPreferences = useAppStore((state) => state.uiPreferences);
  const theme = uiPreferences?.theme || 'light';
  const density = uiPreferences?.density || 'comfortable';

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const resolvedDark = theme === 'dark' || (theme === 'system' && mediaQuery.matches);
      root.classList.toggle('dark', resolvedDark);
      root.style.colorScheme = resolvedDark ? 'dark' : 'light';
      root.dataset.theme = resolvedDark ? 'dark' : 'light';
    };

    applyTheme();

    const handleChange = () => {
      if (theme === 'system') applyTheme();
    };

    mediaQuery.addEventListener?.('change', handleChange);
    return () => {
      mediaQuery.removeEventListener?.('change', handleChange);
    };
  }, [theme]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.density = density;
  }, [density]);
}
