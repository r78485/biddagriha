import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { applySystemFonts } from '../utils/fontLoader';

/**
 * React hook to synchronize system font settings & active software language
 * from Zustand/IndexedDB to the global DOM and CSS custom properties in real-time.
 */
export function useSystemFontSync(): void {
  const systemFontSettings = useAppStore(state => state.systemFontSettings);
  const language = useAppStore(state => state.language);

  useEffect(() => {
    const bn = systemFontSettings?.defaultBengaliFont || 'Kalpurush';
    const en = systemFontSettings?.defaultEnglishFont || 'Inter';
    const smooth = systemFontSettings?.enableFontSmooth !== false;

    applySystemFonts(bn, en, smooth, language === 'en' ? 'en' : 'bn');
  }, [systemFontSettings, language]);
}
