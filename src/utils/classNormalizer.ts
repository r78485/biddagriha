import { AcademicClass, AcademicGroup, AcademicSection, AcademicSession, AdmissionYearItem } from '../types';

/**
 * Normalizes and validates class names to prevent duplicate or rogue classes from being created
 * during manual entry, Excel import, or AI parsing.
 */
export function normalizeClassName(
  rawClass: string | undefined | null,
  registeredClasses: AcademicClass[],
  fallbackClass?: string
): string {
  const fallback = fallbackClass || registeredClasses.find(c => c.isDefault)?.name || registeredClasses[0]?.name || 'Class 6';
  if (!rawClass || typeof rawClass !== 'string') return fallback;

  const clean = rawClass.trim();
  if (!clean) return fallback;

  // 1. Direct exact or case-insensitive match against id, code, name, nameBn
  const lower = clean.toLowerCase();
  const exact = registeredClasses.find(
    c =>
      c.id?.toLowerCase() === lower ||
      c.code?.toLowerCase() === lower ||
      c.name.toLowerCase() === lower ||
      (c.nameBn && c.nameBn.trim() === clean)
  );
  if (exact) return exact.name;

  // 2. Numeric / Bengali number / English word match (e.g., "6", "৬", "Class 6", "৬ষ্ঠ", "Six", "ষষ্ঠ শ্রেণি")
  const classPatterns: Array<{ digits: string[]; words: string[]; bnWords: string[] }> = [
    { digits: ['6', '06', '৬'], words: ['six', 'class 6', 'class-6', 'class6', 'grade 6', 'cls_six', 'c_6'], bnWords: ['৬ষ্ঠ', 'ষষ্ঠ'] },
    { digits: ['7', '07', '৭'], words: ['seven', 'class 7', 'class-7', 'class7', 'grade 7', 'cls_seven', 'c_7'], bnWords: ['৭ম', 'সপ্তম'] },
    { digits: ['8', '08', '৮'], words: ['eight', 'class 8', 'class-8', 'class8', 'grade 8', 'cls_eight', 'c_8', 'jsc'], bnWords: ['৮ম', 'অষ্টম'] },
    { digits: ['9', '09', '৯'], words: ['nine', 'class 9', 'class-9', 'class9', 'grade 9', 'cls_nine', 'c_9'], bnWords: ['৯ম', 'নবম'] },
    { digits: ['10', '১০'], words: ['ten', 'class 10', 'class-10', 'class10', 'grade 10', 'cls_ten', 'c_10', 'ssc'], bnWords: ['১০ম', 'দশম'] },
    { digits: ['11', '১১'], words: ['eleven', 'class 11', 'class-11', 'class11', 'grade 11', 'cls_eleven', 'hsc 1'], bnWords: ['১১শ', 'একাদশ'] },
    { digits: ['12', '১২'], words: ['twelve', 'class 12', 'class-12', 'class12', 'grade 12', 'cls_twelve', 'hsc 2'], bnWords: ['১২শ', 'দ্বাদশ'] },
  ];

  for (const pat of classPatterns) {
    const inputMatchesPattern =
      pat.digits.includes(clean) ||
      pat.words.some(w => lower === w || lower.includes(w)) ||
      pat.bnWords.some(bw => clean.includes(bw));

    if (inputMatchesPattern) {
      const matchedRc = registeredClasses.find(rc => {
        const rcNameLower = rc.name.toLowerCase();
        const rcIdLower = (rc.id || '').toLowerCase();
        const rcCode = (rc.code || '').trim();
        const rcBn = rc.nameBn || '';
        return (
          pat.digits.includes(rcCode) ||
          pat.digits.includes(rc.name.trim()) ||
          pat.words.some(w => rcNameLower === w || rcNameLower.includes(w) || rcIdLower === w) ||
          pat.bnWords.some(bw => rcBn.includes(bw) || rc.name.includes(bw))
        );
      });
      if (matchedRc) return matchedRc.name;
    }
  }

  for (const rc of registeredClasses) {
    if (rc.name.toLowerCase().includes('play') && (clean.includes('প্লে') || lower.includes('play'))) return rc.name;
    if (rc.name.toLowerCase().includes('nursery') && (clean.includes('নার্সারি') || lower.includes('nursery'))) return rc.name;
    if (rc.name.toLowerCase().includes('kg') && (clean.includes('কেজি') || lower.includes('kg'))) return rc.name;
  }

  // 3. Fallback to specified registered class to prevent rogue classes
  return fallback;
}

/**
 * Normalizes Group / Department (বিভাগ) names against registered groups.
 */
export function normalizeGroupName(
  rawGroup: string | undefined | null,
  registeredGroups: AcademicGroup[],
  fallbackGroup?: string
): string {
  const fallback = fallbackGroup || registeredGroups.find(g => g.isDefault)?.name || registeredGroups[0]?.name || 'প্রযোজ্য নয়';
  if (!rawGroup || typeof rawGroup !== 'string') return fallback;

  const clean = rawGroup.trim();
  if (!clean || clean === '-' || clean.toLowerCase() === 'na' || clean.toLowerCase() === 'n/a' || clean === 'none') {
    return registeredGroups.find(g => g.name === 'প্রযোজ্য নয়' || g.name.toLowerCase() === 'general' || g.id === 'grp_none')?.name || fallback;
  }

  // Exact / case-insensitive match against id, code, name, nameBn
  const lower = clean.toLowerCase();
  const exact = registeredGroups.find(
    g =>
      g.id?.toLowerCase() === lower ||
      (g as any).code?.toLowerCase() === lower ||
      g.name.toLowerCase() === lower ||
      (g.nameBn && g.nameBn.trim() === clean)
  );
  if (exact) return exact.name;

  // Semantic matches
  if (lower.includes('science') || clean.includes('বিজ্ঞান')) {
    const sci = registeredGroups.find(g => g.name.includes('বিজ্ঞান') || g.nameBn?.includes('বিজ্ঞান') || g.name.toLowerCase().includes('science'));
    if (sci) return sci.name;
  }
  if (lower.includes('humanities') || lower.includes('arts') || clean.includes('মানবিক')) {
    const hum = registeredGroups.find(g => g.name.includes('মানবিক') || g.nameBn?.includes('মানবিক') || g.name.toLowerCase().includes('humanities'));
    if (hum) return hum.name;
  }
  if (lower.includes('business') || lower.includes('commerce') || clean.includes('বাণিজ্য') || clean.includes('ব্যবসায়') || clean.includes('ব্যবসা')) {
    const bus = registeredGroups.find(g => g.name.includes('ব্যবসায়') || g.name.includes('বাণিজ্য') || g.nameBn?.includes('ব্যবসায়') || g.name.toLowerCase().includes('business') || g.name.toLowerCase().includes('commerce'));
    if (bus) return bus.name;
  }
  if (lower.includes('general') || clean.includes('সাধারণ') || clean.includes('প্রযোজ্য নয়') || lower.includes('none')) {
    const na = registeredGroups.find(g => g.name.includes('প্রযোজ্য নয়') || g.name.includes('সাধারণ') || g.nameBn?.includes('প্রযোজ্য নয়') || g.name.toLowerCase().includes('none'));
    if (na) return na.name;
  }

  // Strict matching: if not found, use fallback
  return fallback;
}

/**
 * Normalizes Section (শাখা) names against registered sections.
 */
export function normalizeSectionName(
  rawSection: string | undefined | null,
  registeredSections: AcademicSection[],
  fallbackSection?: string
): string {
  const fallback = fallbackSection || registeredSections.find(s => s.isDefault)?.name || registeredSections[0]?.name || 'প্রযোজ্য নয়';
  if (!rawSection || typeof rawSection !== 'string') return fallback;

  const clean = rawSection.trim();
  if (!clean || clean === '-' || clean.toLowerCase() === 'na' || clean.toLowerCase() === 'n/a' || clean === 'none') {
    return registeredSections.find(s => s.name === 'প্রযোজ্য নয়' || s.id === 'sec_none' || s.name.toLowerCase() === 'none')?.name || fallback;
  }

  // Exact / case-insensitive match against id, code, name, nameBn
  const lower = clean.toLowerCase();
  const exact = registeredSections.find(
    s =>
      s.id?.toLowerCase() === lower ||
      (s as any).code?.toLowerCase() === lower ||
      s.name.toLowerCase() === lower ||
      (s.nameBn && s.nameBn.trim() === clean)
  );
  if (exact) return exact.name;

  // Semantic matches (e.g. A -> ক, B -> খ, C -> গ, etc. or direct matches)
  if (lower === 'a' || lower === 'section a' || lower === 'শাখা ক' || clean === 'ক') {
    const s = registeredSections.find(sec => sec.name === 'ক' || sec.nameBn === 'ক' || sec.name.toLowerCase() === 'a');
    if (s) return s.name;
  }
  if (lower === 'b' || lower === 'section b' || lower === 'শাখা খ' || clean === 'খ') {
    const s = registeredSections.find(sec => sec.name === 'খ' || sec.nameBn === 'খ' || sec.name.toLowerCase() === 'b');
    if (s) return s.name;
  }
  if (lower === 'c' || lower === 'section c' || lower === 'শাখা গ' || clean === 'গ') {
    const s = registeredSections.find(sec => sec.name === 'গ' || sec.nameBn === 'গ' || sec.name.toLowerCase() === 'c');
    if (s) return s.name;
  }
  if (lower === 'd' || lower === 'section d' || lower === 'শাখা ঘ' || clean === 'ঘ') {
    const s = registeredSections.find(sec => sec.name === 'ঘ' || sec.nameBn === 'ঘ' || sec.name.toLowerCase() === 'd');
    if (s) return s.name;
  }

  return fallback;
}

/**
 * Normalizes academic session / year (e.g., "2026", "2025-2026")
 */
export function normalizeSession(
  rawSession: string | undefined | null,
  registeredSessions: AcademicSession[],
  fallbackSession?: string
): string {
  const fallback = fallbackSession || registeredSessions.find(s => s.isDefault)?.name || registeredSessions[0]?.name || new Date().getFullYear().toString();
  if (!rawSession || typeof rawSession !== 'string') return fallback;

  const clean = rawSession.trim();
  if (!clean) return fallback;

  const exact = registeredSessions.find(s => s.name.toLowerCase() === clean.toLowerCase());
  if (exact) return exact.name;

  return fallback;
}

export function normalizeYear(
  rawYear: string | undefined | null,
  registeredYears: AdmissionYearItem[],
  fallbackYear?: string
): string {
  const fallback = fallbackYear || registeredYears.find(y => y.isDefault)?.year || registeredYears[0]?.year || new Date().getFullYear().toString();
  if (!rawYear || typeof rawYear !== 'string') return fallback;

  const clean = rawYear.trim();
  if (!clean) return fallback;

  const exact = registeredYears.find(y => y.year.toLowerCase() === clean.toLowerCase() || y.yearBn === clean);
  if (exact) return exact.year;

  return fallback;
}
