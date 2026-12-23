import { BengaliFontFamily, EnglishFontFamily } from '../types';

interface GoogleFontConfig {
  family: string;
  weights: string;
}

const GOOGLE_FONT_MAP: Record<string, GoogleFontConfig> = {
  'Hind Siliguri': { family: 'Hind+Siliguri', weights: ':wght@400;500;600;700' },
  'Noto Sans Bengali': { family: 'Noto+Sans+Bengali', weights: ':wght@400;600;700' },
  'Noto Serif Bengali': { family: 'Noto+Serif+Bengali', weights: ':wght@400;600;700' },
  'Tiro Bangla': { family: 'Tiro+Bangla', weights: ':ital@0;1' },
  'Inter': { family: 'Inter', weights: ':wght@400;500;600;700' },
  'Roboto': { family: 'Roboto', weights: ':wght@400;500;700' },
  'Plus Jakarta Sans': { family: 'Plus+Jakarta+Sans', weights: ':wght@400;500;600;700' },
  'Merriweather': { family: 'Merriweather', weights: ':wght@400;700' },
  'Playfair Display': { family: 'Playfair+Display', weights: ':wght@400;600;700' }
};

/**
 * Local 100% offline-available woff2 font assets bundled in `/fonts/`
 */
const LOCAL_OFFLINE_FONT_FILES: Record<string, { url: string; weight: string }[]> = {
  'Noto Serif Bengali': [
    { url: '/fonts/noto-serif-bengali-400.woff2', weight: '400' },
    { url: '/fonts/noto-serif-bengali-600.woff2', weight: '600' },
    { url: '/fonts/noto-serif-bengali-700.woff2', weight: '700' }
  ],
  Kalpurush: [{ url: '/fonts/Kalpurush.woff2', weight: '400 700' }],
  SolaimanLipi: [{ url: '/fonts/SolaimanLipi.woff2', weight: '400 700' }],
  'Noto Sans Bengali': [
    { url: '/fonts/noto-sans-bengali-400.woff2', weight: '400' },
    { url: '/fonts/noto-sans-bengali-700.woff2', weight: '700' }
  ],
  Inter: [
    { url: '/fonts/inter-400.woff2', weight: '400' },
    { url: '/fonts/inter-600.woff2', weight: '600' },
    { url: '/fonts/inter-700.woff2', weight: '700' }
  ]
};

let activeBengaliFontCache: BengaliFontFamily = 'Noto Serif Bengali';
let activeEnglishFontCache: EnglishFontFamily = 'Inter';
const pdfFontCssCache = new Map<string, string>();

let activeLanguageCache: 'bn' | 'en' = 'bn';

export function getActiveSystemFontFamilies(): {
  bengaliFont: BengaliFontFamily;
  englishFont: EnglishFontFamily;
  cssFontStack: string;
} {
  const bnStack = `"${activeBengaliFontCache}", 'Noto Serif Bengali', 'Kalpurush', 'SolaimanLipi', 'Noto Sans Bengali', sans-serif`;
  const enStack = `"${activeEnglishFontCache}", 'Inter', sans-serif`;
  const fallbackStack =
    activeLanguageCache === 'en' ? `${enStack}, ${bnStack}` : `${bnStack}, ${enStack}`;
  const activeStack =
    typeof document !== 'undefined'
      ? getComputedStyle(document.documentElement).getPropertyValue('--font-active').trim() ||
        fallbackStack
      : fallbackStack;

  return {
    bengaliFont: activeBengaliFontCache,
    englishFont: activeEnglishFontCache,
    cssFontStack: activeStack
  };
}

/**
 * Universal System Font Orchestrator
 * Applies user-selected Bengali and English fonts to :root CSS variables,
 * orders the active font stack according to active language, sets font-smoothing,
 * and dynamically loads Google WebFonts when online (while preserving 100% offline local fonts).
 */
export function applySystemFonts(
  bengaliFont: BengaliFontFamily,
  englishFont: EnglishFontFamily,
  enableFontSmooth: boolean = true,
  activeLanguage: 'bn' | 'en' = 'bn'
): void {
  activeBengaliFontCache = bengaliFont;
  activeEnglishFontCache = englishFont;
  activeLanguageCache = activeLanguage;

  if (typeof document === 'undefined') return;

  const root = document.documentElement;

  const bnStack = `"${bengaliFont}", 'Noto Serif Bengali', 'Kalpurush', 'SolaimanLipi', 'Noto Sans Bengali', sans-serif`;
  const enStack = `"${englishFont}", 'Inter', sans-serif`;
  const activeStack =
    activeLanguage === 'en'
      ? `${enStack}, ${bnStack}`
      : `${bnStack}, ${enStack}`;

  root.style.setProperty('--font-bengali', bnStack);
  root.style.setProperty('--font-english', enStack);
  root.style.setProperty('--font-active', activeStack);

  if (enableFontSmooth) {
    root.style.setProperty('-webkit-font-smoothing', 'antialiased');
    root.style.setProperty('-moz-osx-font-smoothing', 'grayscale');
  } else {
    root.style.removeProperty('-webkit-font-smoothing');
    root.style.removeProperty('-moz-osx-font-smoothing');
  }

  // Dynamically load Google Webfonts if online and needed
  const requiredGoogleFonts: string[] = [];
  if (GOOGLE_FONT_MAP[bengaliFont]) {
    const cfg = GOOGLE_FONT_MAP[bengaliFont];
    requiredGoogleFonts.push(`family=${cfg.family}${cfg.weights}`);
  }
  if (GOOGLE_FONT_MAP[englishFont]) {
    const cfg = GOOGLE_FONT_MAP[englishFont];
    requiredGoogleFonts.push(`family=${cfg.family}${cfg.weights}`);
  }

  const existingLink = document.getElementById('biddalok-dynamic-google-fonts') as HTMLLinkElement | null;

  if (requiredGoogleFonts.length > 0) {
    const fontQuery = requiredGoogleFonts.join('&');
    const href = `https://fonts.googleapis.com/css2?${fontQuery}&display=swap`;

    if (existingLink) {
      if (existingLink.href !== href) {
        existingLink.href = href;
      }
    } else {
      const link = document.createElement('link');
      link.id = 'biddalok-dynamic-google-fonts';
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
  } else if (existingLink) {
    existingLink.remove();
  }
}

async function fetchFontAsBase64DataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return `data:font/woff2;base64,${btoa(binary)}`;
  } catch {
    return null;
  }
}

/**
 * Builds and caches an offline-safe `@font-face` CSS bundle for `html-to-image` PDF capture
 * so exported PDFs render using the exact System Admin Bengali & English fonts instead of
 * falling back to OS default fonts.
 */
export async function buildEmbeddedFontCssForPdf(): Promise<string> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return '';

  const cacheKey = `${activeBengaliFontCache}::${activeEnglishFontCache}`;
  if (pdfFontCssCache.has(cacheKey)) {
    return pdfFontCssCache.get(cacheKey)!;
  }

  const fontNamesToEmbed = Array.from(
    new Set<string>([
      activeBengaliFontCache,
      activeEnglishFontCache,
      'Noto Serif Bengali',
      'Kalpurush',
      'Inter'
    ])
  );

  const cssRules: string[] = [];

  for (const fontName of fontNamesToEmbed) {
    const localFiles = LOCAL_OFFLINE_FONT_FILES[fontName];
    if (!localFiles) continue;
    for (const file of localFiles) {
      const dataUrl = await fetchFontAsBase64DataUrl(file.url);
      if (dataUrl) {
        cssRules.push(
          `@font-face { font-family: '${fontName}'; font-style: normal; font-weight: ${file.weight}; src: url('${dataUrl}') format('woff2'); }`
        );
      }
    }
  }

  const css = cssRules.join('\n');
  pdfFontCssCache.set(cacheKey, css);
  return css;
}
