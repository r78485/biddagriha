import { AcademicClass, Student } from '../types';
import { findClass } from './academicRelations';

export interface StudentIdGenerationOptions {
  year?: string;
  session?: string;
  roll?: string | number;
  academicClasses?: AcademicClass[];
}

const BN_TO_EN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function toAsciiDigits(input: string | number | undefined | null): string {
  if (input === undefined || input === null) return '';
  return String(input).replace(/[০-৯]/g, (ch) => BN_TO_EN_DIGITS[ch] || ch);
}

/**
 * Extracts 2-digit short year (YY) from selected Admission Year or Academic Session.
 * Examples: '2026' -> '26', '২০২৭' -> '27', '2028-2029' -> '28', '26' -> '26'.
 */
export function resolveShortYearYY(year?: string, session?: string): string {
  const candidates = [year, session].filter((v): v is string => Boolean(v && String(v).trim()));
  for (const raw of candidates) {
    const ascii = toAsciiDigits(raw).trim();
    const fourDigitMatch = ascii.match(/(?:19|20)\d{2}/);
    if (fourDigitMatch) {
      return fourDigitMatch[0].slice(-2);
    }
    const twoDigitMatch = ascii.match(/\b(\d{2})\b/);
    if (twoDigitMatch) {
      return twoDigitMatch[1];
    }
  }
  return new Date().getFullYear().toString().slice(-2);
}

function parseClassOrderFromText(rawText: string | undefined | null): string | null {
  if (!rawText) return null;
  const ascii = toAsciiDigits(rawText).toLowerCase().trim();
  if (!ascii) return null;

  // Check multi-digit classes (10, 11, 12) BEFORE single-digit classes (1, 2)
  if (/\b12\b|twelve|twelfth|xii|দ্বাদশ|cls_twelve|cls_12/.test(ascii)) return '12';
  if (/\b11\b|eleven|eleventh|\bxi\b|একাদশ|আলিম|alim|cls_eleven|cls_11/.test(ascii)) return '11';
  if (/\b10\b|10ম|ten|tenth|\bx\b|দশম|দাখিল|dakhil|cls_ten|cls_10/.test(ascii)) return '10';
  if (/\b0?9\b|9ম|nine|ninth|\bix\b|নবম|cls_nine|cls_9/.test(ascii)) return '09';
  if (/\b0?8\b|8ম|eight|eighth|viii|অষ্টম|cls_eight|cls_8/.test(ascii)) return '08';
  if (/\b0?7\b|7ম|seven|seventh|vii|সপ্তম|cls_seven|cls_7/.test(ascii)) return '07';
  if (/\b0?6\b|6ষ্ঠ|six|sixth|\bvi\b|ষষ্ঠ|cls_six|cls_6/.test(ascii)) return '06';
  if (/\b0?5\b|5ম|five|fifth|\bv\b|পঞ্চম|cls_five|cls_5/.test(ascii)) return '05';
  if (/\b0?4\b|4র্থ|four|fourth|\biv\b|চতুর্থ|cls_four|cls_4/.test(ascii)) return '04';
  if (/\b0?3\b|3য়|3য়|three|third|iii|তৃতীয়|তৃতীয়|cls_three|cls_3/.test(ascii)) return '03';
  if (/\b0?2\b|2য়|2য়|two|second|\bii\b|দ্বিতীয়|দ্বিতীয়|cls_two|cls_2/.test(ascii)) return '02';
  if (/\b0?1\b|1ম|one|first|\bi\b|প্রথম|cls_one|cls_1/.test(ascii)) return '01';
  if (/play|nursery|kg|প্লে|নার্সারি|কেজি/.test(ascii)) return '00';

  const fallbackDigits = ascii.match(/\d+/);
  if (fallbackDigits) {
    const num = parseInt(fallbackDigits[0], 10);
    if (Number.isFinite(num) && num >= 0 && num <= 99) {
      return String(num).padStart(2, '0');
    }
  }

  return null;
}

/**
 * Resolves 2-digit class code (CC), e.g. Class 6 / ৬ষ্ঠ শ্রেণি / cls_six -> '06'.
 */
export function resolveClassCodeCC(
  classNameOrId: string | undefined | null,
  academicClasses?: AcademicClass[]
): string {
  if (academicClasses && academicClasses.length > 0 && classNameOrId) {
    const matched = findClass(classNameOrId, academicClasses);
    if (matched) {
      const candidates = [matched.code, matched.id, matched.name, matched.nameEn, matched.nameBn];
      for (const c of candidates) {
        const parsed = parseClassOrderFromText(c);
        if (parsed !== null) return parsed;
      }
    }
  }

  const direct = parseClassOrderFromText(classNameOrId);
  return direct ?? '00';
}

/**
 * Formats roll portion (RRR):
 * - Roll 1 -> '001'
 * - Roll 15 -> '015'
 * - Roll 101 -> '101'
 * - Roll 1250 -> '1250'
 */
export function formatRollRRR(roll: string | number | undefined | null): string | null {
  if (roll === undefined || roll === null) return null;
  const ascii = toAsciiDigits(roll).trim();
  if (!ascii) return null;
  const digitsOnly = ascii.replace(/\D/g, '');
  if (!digitsOnly) return null;
  const numeric = parseInt(digitsOnly, 10);
  if (Number.isFinite(numeric) && numeric > 0) {
    return String(numeric).padStart(3, '0');
  }
  return digitsOnly.padStart(3, '0');
}

/**
 * Generates Student ID strictly in YYCCRRR format:
 * - YY: 2-digit short Admission Year / Academic Session (e.g. 2026 -> 26)
 * - CC: 2-digit Class Order (e.g. Class 6 -> 06, Class 10 -> 10)
 * - RRR: 3+ digit zero-padded Class Roll (e.g. Roll 1 -> 001, Roll 101 -> 101)
 *
 * If roll is not entered yet, computes the next available 3-digit serial for that YYCC prefix.
 */
export function generateStudentId(
  className: string,
  currentStudents: Student[] = [],
  options?: StudentIdGenerationOptions
): string {
  const yy = resolveShortYearYY(options?.year, options?.session);
  const cc = resolveClassCodeCC(className, options?.academicClasses);
  const prefix = `${yy}${cc}`;

  const explicitRoll = formatRollRRR(options?.roll);
  if (explicitRoll !== null) {
    return `${prefix}${explicitRoll}`;
  }

  let maxSerial = 0;
  for (const s of currentStudents || []) {
    if (s?.studentId && s.studentId.startsWith(prefix)) {
      const serialPart = s.studentId.substring(prefix.length);
      const num = parseInt(serialPart, 10);
      if (!isNaN(num) && num > maxSerial) {
        maxSerial = num;
      }
    }
  }

  const nextSerial = (maxSerial + 1).toString().padStart(3, '0');
  return `${prefix}${nextSerial}`;
}

export function generateId(prefix = ''): string {
  return `${prefix}${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 9)}`;
}
