import {
  AcademicClass,
  AcademicSession,
  AdmissionYearItem,
  Institution,
  MasterLookupItem,
  ParentNidUnavailableReason,
  Student,
  StudentSibling,
} from '../types';
import { LocationItem } from '../constants/bdLocations';
import { toEnglishNumber } from './bengaliUtils';
import { findClass, findSession } from './academicRelations';

/**
 * Checks whether a class name or ID corresponds to Class 6 (৬ষ্ঠ / ষষ্ঠ / Six).
 */
export function isClassSix(
  classNameOrId: string | undefined | null,
  academicClasses: AcademicClass[] = []
): boolean {
  if (!classNameOrId) return false;
  const matched = findClass(classNameOrId, academicClasses);
  const candidates = [
    classNameOrId,
    matched?.id,
    matched?.code,
    matched?.name,
    matched?.nameEn,
    matched?.nameBn,
  ]
    .filter(Boolean)
    .map((v) => toEnglishNumber(String(v)).trim().toLowerCase());

  return candidates.some(
    (c) =>
      c === '6' ||
      c === 'six' ||
      c === 'class 6' ||
      c === 'class six' ||
      c === 'cls_six' ||
      c === 'cls_6' ||
      c === 'ষষ্ঠ' ||
      c === 'ষষ্ঠ শ্রেণি' ||
      c === '6ষ্ঠ' ||
      c === '6ষ্ঠ শ্রেণি' ||
      c.includes('ষষ্ঠ') ||
      /\b(class\s*6|class\s*six)\b/.test(c)
  );
}

/**
 * Checks whether a previous class string corresponds to Class 5 (৫ম / পঞ্চম / Five).
 */
export function isClassFive(prevClass: string | undefined | null): boolean {
  if (!prevClass) return false;
  const normalized = toEnglishNumber(String(prevClass)).trim().toLowerCase();
  return (
    normalized === '5' ||
    normalized === 'five' ||
    normalized === 'class 5' ||
    normalized === 'class five' ||
    normalized === '5ম' ||
    normalized === '5ম শ্রেণি' ||
    normalized === '5ম শ্রেণী' ||
    normalized === 'পঞ্চম' ||
    normalized === 'পঞ্চম শ্রেণি' ||
    normalized.includes('5ম') ||
    normalized.includes('পঞ্চম') ||
    /\b(class\s*5|class\s*five)\b/.test(normalized)
  );
}

/**
 * Given an admission year (e.g. "2026" or "২০২৬" or "2026-2027"),
 * computes the previous passing year as (admissionYear - 1).
 */
export function computePrevPassingYear(admissionYear: string | undefined | null): string {
  if (!admissionYear) return '';
  const eng = toEnglishNumber(String(admissionYear)).trim();
  const match = eng.match(/(19|20)\d{2}/);
  if (!match) return '';
  const yr = parseInt(match[0], 10);
  if (Number.isNaN(yr) || yr < 1950 || yr > 2100) return '';
  return String(yr - 1);
}

/**
 * Generates a realistic random rural monthly income between 7,000 and 17,000 BDT
 * (mean = 12,000 BDT, clean 500-taka increments) while avoiding repeating the previous value.
 */
export function generateRuralFatherIncome(previousIncome?: string | number): string {
  const choices: number[] = [];
  for (let v = 7000; v <= 17000; v += 500) {
    choices.push(v);
  }
  const prevNum = previousIncome !== undefined && previousIncome !== '' ? Number(previousIncome) : NaN;
  const pool = Number.isNaN(prevNum) ? choices : choices.filter((v) => v !== prevNum);
  const picked = pool[Math.floor(Math.random() * pool.length)] ?? 12000;
  return String(picked);
}

/**
 * Generates a realistic random urban monthly income between 20,000 and 40,000 BDT
 * (mean = 30,000 BDT, clean 1,000-taka increments) while avoiding repeating the previous value.
 */
export function generateUrbanFatherIncome(previousIncome?: string | number): string {
  const choices: number[] = [];
  for (let v = 20000; v <= 40000; v += 1000) {
    choices.push(v);
  }
  const prevNum = previousIncome !== undefined && previousIncome !== '' ? Number(previousIncome) : NaN;
  const pool = Number.isNaN(prevNum) ? choices : choices.filter((v) => v !== prevNum);
  const picked = pool[Math.floor(Math.random() * pool.length)] ?? 30000;
  return String(picked);
}

export interface ResolvedAddressPatch {
  divisionId?: string;
  division?: string;
  districtId?: string;
  district?: string;
  upazilaId?: string;
  upazila?: string;
  unionId?: string;
  union?: string;
  postOfficeId?: string;
  postOffice?: string;
  villageId?: string;
  village?: string;
  para?: string;
  houseNo?: string;
}

/**
 * Resolves the institution's default address from `institution.default*` fields,
 * gracefully falling back to the institution's primary address fields (`division`, `district`, etc.)
 * and resolving both relational IDs and localized labels against `learnedLocations`.
 */
export function resolveInstitutionDefaultAddress(
  institution: Institution | null | undefined,
  learnedLocations: LocationItem[] = [],
  isBn: boolean = true
): ResolvedAddressPatch {
  if (!institution) return {};

  const locs = learnedLocations || [];
  const findLoc = (
    rawVal: string | undefined,
    prefix: string,
    parentId?: string
  ): { id?: string; text?: string } => {
    const cleaned = (rawVal || '').trim();
    if (!cleaned) return {};
    const lower = cleaned.toLowerCase();

    const exact =
      locs.find(
        (l) =>
          l.id.startsWith(prefix) &&
          (!parentId || l.parentId === parentId) &&
          (l.id.toLowerCase() === lower ||
            l.name.toLowerCase() === lower ||
            (l.nameBn && l.nameBn.trim() === cleaned))
      ) ||
      locs.find(
        (l) =>
          l.id.startsWith(prefix) &&
          (l.id.toLowerCase() === lower ||
            l.name.toLowerCase() === lower ||
            (l.nameBn && l.nameBn.trim() === cleaned))
      ) ||
      locs.find(
        (l) =>
          l.id.toLowerCase() === lower ||
          l.name.toLowerCase() === lower ||
          (l.nameBn && l.nameBn.trim() === cleaned)
      );

    if (exact) {
      return {
        id: exact.id,
        text: isBn ? exact.nameBn || exact.name : exact.name || exact.nameBn,
      };
    }

    // If rawVal looks like an unmatched ID (contains underscore), don't show raw ID as text
    if (cleaned.includes('_')) {
      return { id: cleaned, text: '' };
    }
    return { id: '', text: cleaned };
  };

  const rawDiv = institution.defaultDivision || institution.division || institution.divisionBn;
  const rawDist = institution.defaultDistrict || institution.district || institution.districtBn;
  const rawUpz = institution.defaultUpazila || institution.upazila || institution.upazilaBn;
  const rawUni = institution.defaultUnion || institution.union || institution.unionBn;
  const rawPo = institution.defaultPostOffice || institution.postOffice || institution.postOfficeBn;
  const rawVill = institution.defaultVillage || institution.village;

  const div = findLoc(rawDiv, 'div_');
  const dist = findLoc(rawDist, 'dist_', div.id);
  // If division wasn't set explicitly but district was found with a parentId, infer division!
  let finalDiv = div;
  if (!finalDiv.id && dist.id) {
    const distItem = locs.find((l) => l.id === dist.id);
    if (distItem?.parentId) {
      finalDiv = findLoc(distItem.parentId, 'div_');
    }
  }
  const upz = findLoc(rawUpz, 'upz_', dist.id);
  const uni = findLoc(rawUni, 'uni_', upz.id);
  const po = findLoc(rawPo, 'po_', uni.id || upz.id);
  const vil = findLoc(rawVill, 'vil_', uni.id || po.id || upz.id);

  return {
    divisionId: finalDiv.id || undefined,
    division: finalDiv.text || undefined,
    districtId: dist.id || undefined,
    district: dist.text || undefined,
    upazilaId: upz.id || undefined,
    upazila: upz.text || undefined,
    unionId: uni.id || undefined,
    union: uni.text || undefined,
    postOfficeId: po.id || undefined,
    postOffice: po.text || undefined,
    villageId: vil.id || undefined,
    village: vil.text || undefined,
    para: institution.para || undefined,
    houseNo: institution.houseNo || undefined,
  };
}

export function isAddressEmpty(data: Partial<Student>): boolean {
  return !(
    (data.division || '').trim() ||
    (data.divisionId || '').trim() ||
    (data.district || '').trim() ||
    (data.districtId || '').trim() ||
    (data.upazila || '').trim() ||
    (data.upazilaId || '').trim() ||
    (data.union || '').trim() ||
    (data.unionId || '').trim() ||
    (data.postOffice || '').trim() ||
    (data.postOfficeId || '').trim() ||
    (data.village || '').trim() ||
    (data.villageId || '').trim()
  );
}

export type ParentAliveCategory = 'both_alive' | 'father_deceased' | 'mother_deceased' | 'both_deceased';

export function classifyParentsStatus(parentsStatus?: string): ParentAliveCategory {
  const val = (parentsStatus || '').trim().toLowerCase();
  if (val.includes('দুজনেই মৃত') || val.includes('both deceased')) return 'both_deceased';
  if (val.includes('পিতা মৃত') || val.includes('father deceased')) return 'father_deceased';
  if (val.includes('মাতা মৃত') || val.includes('mother deceased')) return 'mother_deceased';
  return 'both_alive';
}

/**
 * Resolves the automatic default guardian relation & fields based on parentsStatus:
 * - Both alive / Mother deceased -> Father ('পিতা' / 'Father')
 * - Father deceased -> Mother ('মাতা' / 'Mother')
 * - Both deceased -> Empty (user enters another guardian)
 */
export function buildGuardianFromParentsStatus(
  parentsStatus: string | undefined,
  source: Partial<Student>,
  isBn: boolean
): Partial<Student> {
  const category = classifyParentsStatus(parentsStatus);

  if (category === 'both_alive' || category === 'mother_deceased') {
    return {
      guardianRelation: isBn ? 'পিতা' : 'Father',
      guardianRelationId: 'rel_father',
      guardianName: source.fatherNameBn || source.fatherName || '',
      guardianNameEn: source.fatherName || '',
      guardianNid: source.fatherNid || '',
      guardianDob: source.fatherDob || '',
      guardianProfession: source.fatherProfession || '',
      guardianProfessionId: source.fatherProfessionId || '',
      guardianIncome: source.fatherIncome || '',
      guardianMobile: source.fatherMobile || '',
    };
  }

  if (category === 'father_deceased') {
    return {
      guardianRelation: isBn ? 'মাতা' : 'Mother',
      guardianRelationId: 'rel_mother',
      guardianName: source.motherNameBn || source.motherName || '',
      guardianNameEn: source.motherName || '',
      guardianNid: source.motherNid || '',
      guardianDob: source.motherDob || '',
      guardianProfession: source.motherProfession || '',
      guardianProfessionId: source.motherProfessionId || '',
      guardianIncome: source.motherIncome || '',
      guardianMobile: source.motherMobile || '',
    };
  }

  // Both deceased: clear auto-selected father/mother so user enters another guardian
  return {
    guardianRelation: '',
    guardianRelationId: '',
    guardianName: '',
    guardianNameEn: '',
    guardianNid: '',
    guardianDob: '',
    guardianProfession: '',
    guardianProfessionId: '',
    guardianIncome: '',
    guardianMobile: '',
  };
}

/**
 * Normalizes a student's siblings into a clean `StudentSibling[]` array,
 * transparently migrating any legacy single-sibling fields (`siblingName`, `siblingRoll`, etc.).
 */
export function normalizeStudentSiblings(data: Partial<Student>): StudentSibling[] {
  if (Array.isArray(data.siblings) && data.siblings.length > 0) {
    return data.siblings.filter(
      (s) => s && Boolean((s.name || '').trim() || (s.nameBn || '').trim() || (s.roll || '').trim() || s.studentDbId)
    );
  }
  if (data.hasSibling && (data.siblingName || data.siblingRoll || data.siblingId)) {
    return [
      {
        id: data.siblingId || `sib_legacy_${Date.now()}`,
        studentDbId: data.siblingId,
        name: data.siblingName || '',
        nameBn: data.siblingName || '',
        className: data.siblingClass || '',
        groupName: data.siblingGroup || '',
        sectionName: data.siblingSection || '',
        roll: data.siblingRoll || '',
      },
    ];
  }
  return [];
}

export interface SiblingSearchCriteria {
  className?: string;
  groupName?: string;
  sectionName?: string;
  rollOrId?: string;
  name?: string;
}

/**
 * Searches the real students database by any combination of Class, Group, Section, Roll/ID, or Name (EN/BN).
 */
export function searchSiblingCandidates(
  students: Student[],
  criteria: SiblingSearchCriteria,
  excludeStudentDbId?: string,
  alreadyAddedDbIds: Set<string> = new Set()
): Student[] {
  const cls = (criteria.className || '').trim().toLowerCase();
  const grp = (criteria.groupName || '').trim().toLowerCase();
  const sec = (criteria.sectionName || '').trim().toLowerCase();
  const roll = toEnglishNumber((criteria.rollOrId || '').trim()).toLowerCase();
  const name = (criteria.name || '').trim().toLowerCase();

  if (!cls && !grp && !sec && !roll && !name) {
    return [];
  }

  return (students || [])
    .filter((s) => {
      if (!s || !s.id) return false;
      if (excludeStudentDbId && s.id === excludeStudentDbId) return false;
      if (alreadyAddedDbIds.has(s.id)) return false;

      if (cls) {
        const sCls = (s.class || '').trim().toLowerCase();
        const sClsId = (s.classId || '').trim().toLowerCase();
        if (sCls !== cls && sClsId !== cls && !sCls.includes(cls)) return false;
      }

      if (grp) {
        const sGrp = (s.group || '').trim().toLowerCase();
        const sGrpId = (s.groupId || '').trim().toLowerCase();
        if (sGrp !== grp && sGrpId !== grp && !sGrp.includes(grp)) return false;
      }

      if (sec) {
        const sSec = (s.section || '').trim().toLowerCase();
        const sSecId = (s.sectionId || '').trim().toLowerCase();
        if (sSec !== sec && sSecId !== sec && !sSec.includes(sec)) return false;
      }

      if (roll) {
        const sRoll = toEnglishNumber(String(s.roll || '')).toLowerCase();
        const sId = toEnglishNumber(String(s.studentId || '')).toLowerCase();
        if (!sRoll.includes(roll) && !sId.includes(roll)) return false;
      }

      if (name) {
        const sName = (s.name || '').toLowerCase();
        const sNameBn = (s.nameBn || '').toLowerCase();
        if (!sName.includes(name) && !sNameBn.includes(name)) return false;
      }

      return true;
    })
    .slice(0, 25);
}

// ============================================================================
// DB-DRIVEN PREVIOUS EDUCATION RESOLVERS (ZERO HARDCODING)
// ============================================================================

/**
 * Resolves the Class 5 record strictly from the live database (`savedClasses` / `academicClasses`).
 * Returns empty string if no Class 5 record exists in the database.
 */
export function resolveClassFiveFromDb(
  savedClasses: string[] = [],
  academicClasses: AcademicClass[] = [],
  isBn: boolean = true
): string {
  // 1. Check savedClasses (previous classes lookup in store DB)
  const matchedSaved = (savedClasses || []).find((c) => isClassFive(c));
  if (matchedSaved) return matchedSaved;

  // 2. Check institutional academicClasses in DB
  const matchedAcademic = (academicClasses || []).find(
    (c) => isClassFive(c.name) || isClassFive(c.nameBn) || isClassFive(c.nameEn) || isClassFive(c.code)
  );
  if (matchedAcademic) {
    return isBn
      ? matchedAcademic.nameBn || matchedAcademic.name
      : matchedAcademic.nameEn || matchedAcademic.name || matchedAcademic.nameBn || '';
  }

  return '';
}

/**
 * Resolves the Directorate of Primary Education (DPE) board strictly from the live database
 * (`masterBoards` / `savedBoards`). Returns `{ id, label }` from DB without hardcoding.
 */
export function resolveDpeBoardFromDb(
  masterBoards: MasterLookupItem[] = [],
  savedBoards: string[] = [],
  isBn: boolean = true
): { id?: string; label: string } {
  const matchedMaster = (masterBoards || []).find((b) => {
    const id = (b.id || '').toLowerCase();
    const code = (b.code || '').toLowerCase();
    const name = (b.name || '').toLowerCase();
    const nameBn = (b.nameBn || '').toLowerCase();
    return (
      id === 'board_dpe' ||
      code === 'dpe' ||
      name.includes('dpe') ||
      name.includes('primary education') ||
      nameBn.includes('প্রাথমিক শিক্ষা অধিদপ্তর') ||
      nameBn.includes('dpe')
    );
  });

  if (matchedMaster) {
    return {
      id: matchedMaster.id,
      label: isBn
        ? matchedMaster.nameBn || matchedMaster.name
        : matchedMaster.name || matchedMaster.nameBn || '',
    };
  }

  const matchedSaved = (savedBoards || []).find((b) => {
    const low = (b || '').toLowerCase();
    return low.includes('dpe') || low.includes('প্রাথমিক শিক্ষা অধিদপ্তর') || low.includes('primary education');
  });

  if (matchedSaved) {
    return { id: 'board_dpe', label: matchedSaved };
  }

  return { id: undefined, label: '' };
}

/**
 * Resolves the previous passing year strictly from the selected Academic Session (`academicSessions`)
 * or Admission Year (`admissionYears`) in DB as `(enrollmentYear - 1)`, matching `savedPassingYears` if present.
 */
export function resolvePrevPassingYearFromDb(
  sessionOrYear: string | undefined | null,
  academicSessions: AcademicSession[] = [],
  admissionYears: AdmissionYearItem[] = [],
  savedPassingYears: string[] = []
): string {
  if (!sessionOrYear) return '';
  const cleaned = String(sessionOrYear).trim();
  if (!cleaned) return '';

  // Try matching real DB session or admissionYear object first
  const matchedSess = findSession(cleaned, academicSessions);
  const matchedAdmYear = (admissionYears || []).find(
    (y) => y.id === cleaned || y.year === cleaned || toEnglishNumber(y.year) === toEnglishNumber(cleaned)
  );
  const sourceValue = matchedSess?.name || matchedAdmYear?.year || cleaned;

  const computed = computePrevPassingYear(sourceValue);
  if (!computed) return '';

  // Prefer the exact DB entry from savedPassingYears if present
  const matchedSaved = (savedPassingYears || []).find(
    (yr) => toEnglishNumber(yr).trim() === computed
  );
  return matchedSaved || computed;
}

// ============================================================================
// PARENTS DECEASED PROFILE & NID REASON SYNC HELPERS
// ============================================================================

export function isFatherDeceasedStatus(parentsStatus?: string): boolean {
  const cat = classifyParentsStatus(parentsStatus);
  return cat === 'father_deceased' || cat === 'both_deceased';
}

export function isMotherDeceasedStatus(parentsStatus?: string): boolean {
  const cat = classifyParentsStatus(parentsStatus);
  return cat === 'mother_deceased' || cat === 'both_deceased';
}

export function isNotApplicableText(val?: string): boolean {
  const normalized = (val || '').trim().toLowerCase();
  return (
    normalized === 'প্রযোজ্য নয়' ||
    normalized === 'প্রযোজ্য নয়' ||
    normalized === 'n/a' ||
    normalized === 'na' ||
    normalized === 'not applicable'
  );
}

/**
 * Resolves the "প্রযোজ্য নয়" / "N/A" profession entry strictly from `masterProfessions` in DB.
 */
export function resolveNotApplicableProfessionFromDb(
  masterProfessions: MasterLookupItem[] = [],
  isBn: boolean = true
): { id?: string; label: string } {
  const matched = (masterProfessions || []).find(
    (p) =>
      p.id === 'prof_na' ||
      isNotApplicableText(p.name) ||
      isNotApplicableText(p.nameBn)
  );
  if (matched) {
    return {
      id: matched.id,
      label: isBn ? matched.nameBn || matched.name : matched.name || matched.nameBn || 'N/A',
    };
  }
  return {
    id: 'prof_na',
    label: isBn ? 'প্রযোজ্য নয়' : 'N/A',
  };
}

export function buildParentsStatusLabel(
  fatherDead: boolean,
  motherDead: boolean,
  isBn: boolean
): string {
  if (fatherDead && motherDead) return isBn ? 'দুজনেই মৃত' : 'Both Deceased';
  if (fatherDead) return isBn ? 'পিতা মৃত' : 'Father Deceased';
  if (motherDead) return isBn ? 'মাতা মৃত' : 'Mother Deceased';
  return isBn ? 'উভয়েই জীবিত' : 'Both Alive';
}

/**
 * Single source of truth for syncing parent deceased state:
 * - When Father or Mother is deceased -> Profession & Mobile become 'প্রযোজ্য নয়' (linked to DB `prof_na`), income cleared.
 * - When switched back to alive -> 'প্রযোজ্য নয়' placeholders & deceased NID reason are cleanly reset.
 * - Automatically updates Guardian selection via `buildGuardianFromParentsStatus`.
 */
export function applyParentsDeceasedProfile(
  prevData: Partial<Student>,
  nextParentsStatus: string,
  masterProfessions: MasterLookupItem[] = [],
  isBn: boolean = true
): Partial<Student> {
  const fatherDead = isFatherDeceasedStatus(nextParentsStatus);
  const motherDead = isMotherDeceasedStatus(nextParentsStatus);
  const naProf = resolveNotApplicableProfessionFromDb(masterProfessions, isBn);
  const naText = isBn ? 'প্রযোজ্য নয়' : 'N/A';

  const next: Partial<Student> = {
    ...prevData,
    parentsStatus: nextParentsStatus,
  };

  if (fatherDead) {
    next.fatherProfession = naProf.label;
    next.fatherProfessionId = naProf.id;
    next.fatherMobile = naText;
    next.fatherIncome = '';
  } else {
    if (isNotApplicableText(next.fatherProfession) || next.fatherProfessionId === 'prof_na') {
      next.fatherProfession = '';
      next.fatherProfessionId = '';
    }
    if (isNotApplicableText(next.fatherMobile)) {
      next.fatherMobile = '';
    }
    if (next.fatherNidUnavailableReason === 'deceased') {
      next.fatherNidUnavailableReason = '';
      next.fatherDeathRegistrationNo = '';
    }
    next.fatherDeathYear = '';
    next.fatherDeathCause = '';
  }

  if (motherDead) {
    next.motherProfession = naProf.label;
    next.motherProfessionId = naProf.id;
    next.motherMobile = naText;
    next.motherIncome = '';
  } else {
    if (isNotApplicableText(next.motherProfession) || next.motherProfessionId === 'prof_na') {
      next.motherProfession = '';
      next.motherProfessionId = '';
    }
    if (isNotApplicableText(next.motherMobile)) {
      next.motherMobile = '';
    }
    if (next.motherNidUnavailableReason === 'deceased') {
      next.motherNidUnavailableReason = '';
      next.motherDeathRegistrationNo = '';
    }
    next.motherDeathYear = '';
    next.motherDeathCause = '';
  }

  const autoGuardian = buildGuardianFromParentsStatus(nextParentsStatus, next, isBn);
  return { ...next, ...autoGuardian };
}

/**
 * Handles changing Father/Mother NID unavailable reason interactively:
 * - Selecting `'deceased'` (মৃত) activates that parent's full deceased profile (`parentsStatus`, `প্রযোজ্য নয়` profession/mobile, guardian sync).
 * - Changing from `'deceased'` to any other reason (or empty/available) automatically reverts that parent back to alive/normal profile.
 */
export function applyParentNidUnavailableReason(
  prevData: Partial<Student>,
  parent: 'father' | 'mother',
  nextReason: ParentNidUnavailableReason | '',
  masterProfessions: MasterLookupItem[] = [],
  isBn: boolean = true
): Partial<Student> {
  const prevReason =
    parent === 'father' ? prevData.fatherNidUnavailableReason : prevData.motherNidUnavailableReason;

  const base: Partial<Student> =
    parent === 'father'
      ? {
          ...prevData,
          fatherNidUnavailableReason: nextReason,
          fatherBirthRegistrationNo: nextReason === 'deceased' ? '' : prevData.fatherBirthRegistrationNo || '',
          fatherDeathRegistrationNo: nextReason === 'deceased' ? prevData.fatherDeathRegistrationNo || '' : '',
        }
      : {
          ...prevData,
          motherNidUnavailableReason: nextReason,
          motherBirthRegistrationNo: nextReason === 'deceased' ? '' : prevData.motherBirthRegistrationNo || '',
          motherDeathRegistrationNo: nextReason === 'deceased' ? prevData.motherDeathRegistrationNo || '' : '',
        };

  if (nextReason === 'deceased') {
    const fatherDead = parent === 'father' ? true : isFatherDeceasedStatus(base.parentsStatus);
    const motherDead = parent === 'mother' ? true : isMotherDeceasedStatus(base.parentsStatus);
    const nextStatus = buildParentsStatusLabel(fatherDead, motherDead, isBn);
    return applyParentsDeceasedProfile(base, nextStatus, masterProfessions, isBn);
  }

  if (prevReason === 'deceased') {
    const fatherDead = parent === 'father' ? false : isFatherDeceasedStatus(base.parentsStatus);
    const motherDead = parent === 'mother' ? false : isMotherDeceasedStatus(base.parentsStatus);
    const nextStatus = buildParentsStatusLabel(fatherDead, motherDead, isBn);
    return applyParentsDeceasedProfile(base, nextStatus, masterProfessions, isBn);
  }

  return base;
}

// ============================================================================
// BIDIRECTIONAL SIBLING RELATIONAL MAPPING (DATABASE-WIDE SYNC)
// ============================================================================

function inferSiblingRelationFromGender(gender: string | undefined, isBn: boolean): string {
  const g = (gender || '').trim().toLowerCase();
  if (g === 'female' || g.includes('ছাত্রী') || g.includes('মহিলা') || g.includes('মেয়ে')) {
    return isBn ? 'বোন' : 'Sister';
  }
  if (g === 'male' || g.includes('ছাত্র') || g.includes('পুরুষ') || g.includes('ছেলে')) {
    return isBn ? 'ভাই' : 'Brother';
  }
  return '';
}

function buildReciprocalEntryFromStudent(
  source: Student,
  existingEntry: StudentSibling | undefined,
  isBn: boolean
): StudentSibling {
  return {
    id: existingEntry?.id || `sib_link_${source.id}`,
    studentDbId: source.id,
    studentId: source.studentId,
    name: source.name || source.nameBn || '',
    nameBn: source.nameBn || source.name || '',
    classId: source.classId,
    className: source.class,
    groupId: source.groupId,
    groupName: source.group,
    sectionId: source.sectionId,
    sectionName: source.section,
    roll: source.roll,
    relation: existingEntry?.relation || inferSiblingRelationFromGender(source.gender, isBn),
  };
}

function syncLegacySiblingFieldsFromArray(student: Student, siblings: StudentSibling[], isBn: boolean): Student {
  const first = siblings[0];
  return {
    ...student,
    hasSibling: siblings.length > 0,
    siblings,
    siblingId: first?.studentDbId || first?.studentId || undefined,
    siblingName: first
      ? isBn
        ? first.nameBn || first.name
        : first.name || first.nameBn
      : undefined,
    siblingClass: first?.className || undefined,
    siblingGroup: first?.groupName || undefined,
    siblingSection: first?.sectionName || undefined,
    siblingRoll: first?.roll || undefined,
  };
}

/**
 * Synchronizes reciprocal sibling links across the entire students collection whenever
 * a student is added or updated:
 * 1. Every DB student linked in `targetStudent.siblings` automatically gets `targetStudent` added/updated in their own `siblings[]`.
 * 2. Any DB student that was previously linked in `previousTargetStudent` and later removed gets the reciprocal link removed cleanly.
 * 3. Any DB student that already points to `targetStudent.id` gets updated metadata (class/group/section/roll/name).
 * Returns the updated full students array AND the exact list of other modified sibling records for Dexie/SQLite persistence.
 */
export function applyReciprocalSiblings(
  allStudents: Student[],
  targetStudent: Student,
  previousTargetStudent: Student | undefined,
  isBn: boolean = true
): { students: Student[]; touchedSiblings: Student[] } {
  const targetId = targetStudent.id;
  if (!targetId) return { students: allStudents, touchedSiblings: [] };

  const currentSiblings = targetStudent.hasSibling ? normalizeStudentSiblings(targetStudent) : [];
  const currentLinkedDbIds = new Set<string>(
    currentSiblings
      .map((s) => s.studentDbId)
      .filter((sid): sid is string => Boolean(sid && sid !== targetId))
  );

  const prevSiblings = previousTargetStudent?.hasSibling
    ? normalizeStudentSiblings(previousTargetStudent)
    : [];
  const prevLinkedDbIds = new Set<string>(
    prevSiblings
      .map((s) => s.studentDbId)
      .filter((sid): sid is string => Boolean(sid && sid !== targetId))
  );

  const removedLinkedDbIds = new Set<string>();
  prevLinkedDbIds.forEach((sid) => {
    if (!currentLinkedDbIds.has(sid)) {
      removedLinkedDbIds.add(sid);
    }
  });

  const touchedSiblings: Student[] = [];

  const updatedStudents = (allStudents || []).map((other) => {
    if (!other || other.id === targetId) return other;

    const otherSibs = normalizeStudentSiblings(other);
    const existingIndex = otherSibs.findIndex((s) => s.studentDbId === targetId);
    const shouldLink = currentLinkedDbIds.has(other.id);
    const shouldUnlink = removedLinkedDbIds.has(other.id);

    if (shouldLink) {
      const existingEntry = existingIndex >= 0 ? otherSibs[existingIndex] : undefined;
      const nextEntry = buildReciprocalEntryFromStudent(targetStudent, existingEntry, isBn);

      // Avoid unnecessary writes if nothing changed
      if (
        existingEntry &&
        existingEntry.name === nextEntry.name &&
        existingEntry.nameBn === nextEntry.nameBn &&
        existingEntry.className === nextEntry.className &&
        existingEntry.groupName === nextEntry.groupName &&
        existingEntry.sectionName === nextEntry.sectionName &&
        existingEntry.roll === nextEntry.roll &&
        existingEntry.studentId === nextEntry.studentId &&
        other.hasSibling === true
      ) {
        return other;
      }

      const nextSibs =
        existingIndex >= 0
          ? otherSibs.map((s, idx) => (idx === existingIndex ? nextEntry : s))
          : [...otherSibs, nextEntry];

      const updatedOther = syncLegacySiblingFieldsFromArray(other, nextSibs, isBn);
      touchedSiblings.push(updatedOther);
      return updatedOther;
    }

    if (shouldUnlink && existingIndex >= 0) {
      const nextSibs = otherSibs.filter((s) => s.studentDbId !== targetId);
      const updatedOther = syncLegacySiblingFieldsFromArray(other, nextSibs, isBn);
      touchedSiblings.push(updatedOther);
      return updatedOther;
    }

    // Even if target wasn't explicitly re-linked, refresh cached metadata if `other` already points to `targetId`
    if (existingIndex >= 0 && !shouldUnlink) {
      const existingEntry = otherSibs[existingIndex];
      const nextEntry = buildReciprocalEntryFromStudent(targetStudent, existingEntry, isBn);
      if (
        existingEntry.name !== nextEntry.name ||
        existingEntry.nameBn !== nextEntry.nameBn ||
        existingEntry.className !== nextEntry.className ||
        existingEntry.groupName !== nextEntry.groupName ||
        existingEntry.sectionName !== nextEntry.sectionName ||
        existingEntry.roll !== nextEntry.roll ||
        existingEntry.studentId !== nextEntry.studentId
      ) {
        const nextSibs = otherSibs.map((s, idx) => (idx === existingIndex ? nextEntry : s));
        const updatedOther = syncLegacySiblingFieldsFromArray(other, nextSibs, isBn);
        touchedSiblings.push(updatedOther);
        return updatedOther;
      }
    }

    return other;
  });

  return { students: updatedStudents, touchedSiblings };
}

/**
 * Cleans up reciprocal sibling links from remaining students when a student is deleted.
 */
export function removeReciprocalSiblingsOnDelete(
  allStudents: Student[],
  deletedStudentId: string,
  isBn: boolean = true
): { students: Student[]; touchedSiblings: Student[] } {
  const touchedSiblings: Student[] = [];

  const remaining = (allStudents || [])
    .filter((s) => s.id !== deletedStudentId)
    .map((other) => {
      const otherSibs = normalizeStudentSiblings(other);
      const hadLink = otherSibs.some((s) => s.studentDbId === deletedStudentId);
      if (!hadLink) return other;

      const nextSibs = otherSibs.filter((s) => s.studentDbId !== deletedStudentId);
      const updatedOther = syncLegacySiblingFieldsFromArray(other, nextSibs, isBn);
      touchedSiblings.push(updatedOther);
      return updatedOther;
    });

  return { students: remaining, touchedSiblings };
}

