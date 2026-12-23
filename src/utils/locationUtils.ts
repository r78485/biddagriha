import { defaultDivisions, defaultDistricts, defaultUpazilas, defaultUnions, LocationItem } from '../constants/bdLocations';
import { toBengaliNumber } from './bengaliUtils';

/**
 * Utility functions for Geographic Location IDs and Slugs
 */

/**
 * Clean & slugify user-provided or auto-generated location ID
 */
export const sanitizeLocationId = (rawId: string, prefix = ''): string => {
  let clean = rawId.toLowerCase().trim();
  // Replace spaces and special characters with underscores
  clean = clean.replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_');
  // Remove leading/trailing underscores
  clean = clean.replace(/^_+|_+$/g, '');

  if (prefix) {
    const cleanPrefix = prefix.endsWith('_') ? prefix : `${prefix}_`;
    if (!clean.startsWith(cleanPrefix)) {
      clean = `${cleanPrefix}${clean}`;
    }
  }

  return clean;
};

/**
 * Transliterates Bengali text to Latin characters for clean and readable slug IDs
 */
export const transliterateBengaliToLatin = (text: string): string => {
  if (!text) return '';
  const bnToEnMap: Record<string, string> = {
    'অ': 'o', 'আ': 'a', 'ই': 'i', 'ঈ': 'ee', 'উ': 'u', 'ঊ': 'oo', 'ঋ': 'ri',
    'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
    'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng',
    'চ': 'ch', 'ছ': 'chh', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'n',
    'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n',
    'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n',
    'প': 'p', 'ফ': 'f', 'ব': 'b', 'ভ': 'bh', 'ম': 'm',
    'য': 'z', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'ষ': 'sh', 'স': 's', 'হ': 'h',
    'ড়': 'r', 'ঢ়': 'rh', 'য়': 'y', 'ৎ': 't', 'ং': 'ng', 'ঃ': '', 'ঁ': '',
    'া': 'a', 'ি': 'i', 'ী': 'ee', 'ু': 'u', 'ূ': 'oo', 'ৃ': 'ri',
    'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou', '্': ''
  };

  let result = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (bnToEnMap[char] !== undefined) {
      result += bnToEnMap[char];
    } else if (/[a-zA-Z0-9]/.test(char)) {
      result += char;
    } else if (char === ' ' || char === '-' || char === '_') {
      result += '_';
    }
  }
  return result;
};

/**
 * Generate a smart slug-based ID from English or Bengali name
 * e.g., "Nangalkot" + "upz_" -> "upz_nangalkot"
 * "হেসাখাল" + "uni_" -> "uni_hesakhal"
 * If duplicate exists, appends "_2", "_3", etc.
 */
export const slugifyLocationId = (
  prefix: string,
  nameEnOrBn?: string,
  existingIds: string[] = []
): string => {
  const cleanPrefix = prefix.endsWith('_') ? prefix : `${prefix}_`;
  
  let raw = (nameEnOrBn || '').trim();
  // If text contains Bengali, transliterate it first
  if (/[\u0980-\u09FF]/.test(raw)) {
    raw = transliterateBengaliToLatin(raw);
  }

  let baseSlug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  // Fallback to timestamp if name is empty or produces invalid characters
  if (!baseSlug) {
    baseSlug = Date.now().toString().slice(-6);
  }

  let candidate = `${cleanPrefix}${baseSlug}`;

  // If candidate ID already exists, resolve collision
  if (existingIds.includes(candidate)) {
    let suffix = 2;
    while (existingIds.includes(`${candidate}_${suffix}`)) {
      suffix++;
    }
    candidate = `${candidate}_${suffix}`;
  }

  return candidate;
};

/**
 * Helper to display location name according to current language (Bengali or English).
 * Strictly maps location IDs (e.g., 'dist_comilla', 'upz_nangalkot') or existing English/Bengali
 * names to the target language specified.
 */
export const getLocationDisplayName = (
  val: string | undefined | null,
  locations: { id: string; name: string; nameBn: string }[] = [],
  lang: 'en' | 'bn' = 'en'
): string => {
  if (!val || typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();

  // Combined location list prioritizing custom/learned locations, then built-in defaults
  const allLocations: { id: string; name: string; nameBn: string }[] = [
    ...(locations || []),
    ...defaultUpazilas,
    ...defaultDistricts,
    ...defaultDivisions,
    ...defaultUnions,
  ];

  // 1. Direct ID match (case-insensitive)
  let match = allLocations.find(l => l.id.toLowerCase() === lower);

  // 2. English name match (case-insensitive)
  if (!match) {
    match = allLocations.find(l => l.name && l.name.trim().toLowerCase() === lower);
  }

  // 3. Bengali name match
  if (!match) {
    match = allLocations.find(l => l.nameBn && l.nameBn.trim() === trimmed);
  }

  // 4. Handle postal code / parentheses e.g. "Aziara (3583)" or "আজিয়ারা (৩৫৮৩)"
  if (!match && trimmed.includes('(')) {
    const baseName = trimmed.replace(/\s*\([^)]*\)/g, '').trim();
    const baseLower = baseName.toLowerCase();
    const postalMatch = trimmed.match(/\(([^)]+)\)/);
    const postalCode = postalMatch ? postalMatch[1].trim() : '';

    const baseFound = allLocations.find(
      l => l.id.toLowerCase() === baseLower ||
           (l.name && l.name.trim().toLowerCase() === baseLower) ||
           (l.nameBn && l.nameBn.trim() === baseName)
    );

    if (baseFound) {
      const resolvedBase = lang === 'bn' ? (baseFound.nameBn || baseFound.name) : (baseFound.name || baseFound.nameBn);
      if (postalCode) {
        const formattedCode = lang === 'bn' 
          ? toBengaliNumber(postalCode) 
          : postalCode.replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d).toString());
        return `${resolvedBase} (${formattedCode})`;
      }
      return resolvedBase;
    }
  }

  if (match) {
    return lang === 'bn' 
      ? (match.nameBn || match.name) 
      : (match.name || match.nameBn);
  }

  // If no match found in locations, and lang is bn, convert any western digits if present
  if (lang === 'bn') {
    return toBengaliNumber(trimmed);
  }

  return trimmed;
};

