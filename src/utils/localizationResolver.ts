import {
  AcademicClass,
  AcademicGroup,
  AcademicSection,
  CurriculumSubjectMapping,
  MasterSubject,
  SubjectItem
} from '../types';

export type SubjectLikeForLocale = Partial<SubjectItem & CurriculumSubjectMapping> & {
  id?: string;
  code?: string;
  subjectCode?: string;
  masterSubjectId?: string;
  name?: string;
  nameEn?: string;
  nameBn?: string;
};

function isCodeLikeString(val: string | undefined, code: string): boolean {
  const trimmed = String(val || '').trim();
  if (!trimmed) return true;
  if (code && trimmed.toLowerCase() === code.toLowerCase()) return true;
  // Purely numeric strings (e.g. "101", "204", "১০১") are codes, never valid subject names
  return /^[0-9০-৯\-\s]+$/.test(trimmed);
}

function containsBengaliScript(val: string | undefined): boolean {
  return /[\u0980-\u09FF]/.test(String(val || ''));
}

/**
 * Resolves the authoritative localized Subject Name from Academic Master Data + mapping.
 * Strictly NEVER falls back to Subject Code when a valid Subject Name exists.
 */
export function resolveLocalizedSubjectName(
  subject: SubjectLikeForLocale | undefined | null,
  masterSubjects: MasterSubject[] = [],
  isBn: boolean = true
): string {
  if (!subject) return '';

  const code = String(subject.code || subject.subjectCode || '').trim();
  const master = (masterSubjects || []).find(
    (ms) =>
      (code && (String(ms.code || '').trim() === code || String(ms.id || '').trim() === code)) ||
      (subject.masterSubjectId && ms.id === subject.masterSubjectId)
  );

  const subBn = String(subject.nameBn || '').trim();
  const subEn = String(subject.nameEn || subject.name || '').trim();
  const masterBn = String(master?.nameBn || '').trim();
  const masterEn = String(master?.nameEn || master?.name || '').trim();

  if (isBn) {
    if (!isCodeLikeString(subBn, code)) return subBn;
    if (!isCodeLikeString(masterBn, code)) return masterBn;
    if (!isCodeLikeString(subEn, code)) return subEn;
    if (!isCodeLikeString(masterEn, code)) return masterEn;
    return subBn || masterBn || subEn || masterEn || '—';
  }

  // English mode: strictly prefer non-code English name from Subject or Master Data
  if (!isCodeLikeString(subject.nameEn, code) && !containsBengaliScript(subject.nameEn)) {
    return String(subject.nameEn).trim();
  }
  if (!isCodeLikeString(masterEn, code) && !containsBengaliScript(masterEn)) {
    return masterEn;
  }
  if (!isCodeLikeString(subEn, code) && !containsBengaliScript(subEn)) {
    return subEn;
  }
  if (!isCodeLikeString(masterEn, code)) return masterEn;
  if (!isCodeLikeString(subEn, code)) return subEn;
  if (!isCodeLikeString(masterBn, code)) return masterBn;
  if (!isCodeLikeString(subBn, code)) return subBn;
  return '—';
}

/**
 * Resolves localized Class Name (e.g. "৬ষ্ঠ শ্রেণি" vs "Class 6" / "Six") from Academic Master Classes.
 */
export function resolveLocalizedClassName(
  classRef: string | undefined | null,
  academicClasses: AcademicClass[] = [],
  isBn: boolean = true
): string {
  const raw = String(classRef || '').trim();
  if (!raw) return '';

  const norm = raw.toLowerCase();
  const matched = (academicClasses || []).find((c) => {
    const id = String(c.id || '').toLowerCase();
    const name = String(c.name || '').toLowerCase();
    const nameEn = String((c as any).nameEn || '').toLowerCase();
    const nameBn = String(c.nameBn || '').toLowerCase();
    return (
      id === norm ||
      name === norm ||
      nameEn === norm ||
      nameBn === norm ||
      (nameBn && norm.includes(nameBn)) ||
      (name && norm.includes(name))
    );
  });

  if (matched) {
    if (isBn) return matched.nameBn || matched.name;
    return (matched as any).nameEn || matched.name || matched.nameBn || raw;
  }

  return raw;
}

/**
 * Resolves localized Group Name (e.g. "বিজ্ঞান" vs "Science") from Academic Master Groups.
 */
export function resolveLocalizedGroupName(
  groupRef: string | undefined | null,
  academicGroups: AcademicGroup[] = [],
  isBn: boolean = true
): string {
  const raw = String(groupRef || '').trim();
  if (!raw || raw.toLowerCase() === 'all') return '';

  const norm = raw.toLowerCase();
  const matched = (academicGroups || []).find(
    (g) =>
      String(g.id || '').toLowerCase() === norm ||
      String(g.name || '').toLowerCase() === norm ||
      String(g.nameBn || '').toLowerCase() === norm
  );

  if (matched) {
    return isBn ? matched.nameBn || matched.name : matched.name || matched.nameBn || raw;
  }

  if (norm === 'general' || norm === 'common' || raw === 'সাধারণ') {
    return isBn ? 'সাধারণ' : 'General';
  }
  if (norm === 'science' || raw === 'বিজ্ঞান') return isBn ? 'বিজ্ঞান' : 'Science';
  if (norm === 'humanities' || raw === 'মানবিক') return isBn ? 'মানবিক' : 'Humanities';
  if (norm.includes('business') || raw.includes('ব্যবসায়')) {
    return isBn ? 'ব্যবসায় শিক্ষা' : 'Business Studies';
  }
  return raw;
}

/**
 * Resolves localized Section Name (e.g. "ক" vs "A" / "Kaa") from Academic Master Sections.
 */
export function resolveLocalizedSectionName(
  sectionRef: string | undefined | null,
  academicSections: AcademicSection[] = [],
  isBn: boolean = true
): string {
  const raw = String(sectionRef || '').trim();
  if (!raw || raw.toLowerCase() === 'all') return '';

  const norm = raw.toLowerCase();
  const matched = (academicSections || []).find(
    (s) =>
      String(s.id || '').toLowerCase() === norm ||
      String(s.name || '').toLowerCase() === norm ||
      String(s.nameBn || '').toLowerCase() === norm
  );

  if (matched) {
    return isBn ? matched.nameBn || matched.name : matched.name || matched.nameBn || raw;
  }

  return raw;
}

export interface LocalizationWarning {
  entityType: 'subject' | 'class' | 'group' | 'section';
  id: string;
  code?: string;
  missingLanguage: 'bn' | 'en';
  messageBn: string;
  messageEn: string;
}

/**
 * Validates Master Data localization completeness so admins receive clear configuration warnings
 * whenever any subject, class, group, or section is missing Bengali or English names.
 */
export function validateMasterDataLocalization(params: {
  subjects?: SubjectLikeForLocale[];
  masterSubjects?: MasterSubject[];
  academicClasses?: AcademicClass[];
  academicGroups?: AcademicGroup[];
  academicSections?: AcademicSection[];
}): LocalizationWarning[] {
  const warnings: LocalizationWarning[] = [];
  const { subjects = [], masterSubjects = [], academicClasses = [], academicGroups = [], academicSections = [] } = params;

  subjects.forEach((sub) => {
    const code = String(sub.code || sub.subjectCode || '').trim();
    const enName = resolveLocalizedSubjectName(sub, masterSubjects, false);
    const bnName = resolveLocalizedSubjectName(sub, masterSubjects, true);

    if (!enName || enName === '—' || containsBengaliScript(enName) || isCodeLikeString(enName, code)) {
      warnings.push({
        entityType: 'subject',
        id: String(sub.id || code),
        code,
        missingLanguage: 'en',
        messageBn: `বিষয় কোড ${code || sub.id}-এর ইংরেজি নাম অনুপস্থিত বা অসম্পূর্ণ।`,
        messageEn: `Subject code ${code || sub.id} is missing a valid English name.`
      });
    }
    if (!bnName || bnName === '—' || isCodeLikeString(bnName, code)) {
      warnings.push({
        entityType: 'subject',
        id: String(sub.id || code),
        code,
        missingLanguage: 'bn',
        messageBn: `বিষয় কোড ${code || sub.id}-এর বাংলা নাম অনুপস্থিত।`,
        messageEn: `Subject code ${code || sub.id} is missing a Bengali name.`
      });
    }
  });

  academicClasses.forEach((cls) => {
    if (!cls.nameBn) {
      warnings.push({
        entityType: 'class',
        id: cls.id,
        missingLanguage: 'bn',
        messageBn: `শ্রেণি "${cls.name}"-এর বাংলা নাম যুক্ত নেই।`,
        messageEn: `Class "${cls.name}" is missing a Bengali name.`
      });
    }
    if (!cls.name) {
      warnings.push({
        entityType: 'class',
        id: cls.id,
        missingLanguage: 'en',
        messageBn: `শ্রেণি "${cls.nameBn}"-এর ইংরেজি নাম যুক্ত নেই।`,
        messageEn: `Class "${cls.nameBn}" is missing an English name.`
      });
    }
  });

  academicGroups.forEach((grp) => {
    if (!grp.nameBn) {
      warnings.push({
        entityType: 'group',
        id: grp.id,
        missingLanguage: 'bn',
        messageBn: `বিভাগ "${grp.name}"-এর বাংলা নাম যুক্ত নেই।`,
        messageEn: `Group "${grp.name}" is missing a Bengali name.`
      });
    }
  });

  academicSections.forEach((sec) => {
    if (!sec.nameBn) {
      warnings.push({
        entityType: 'section',
        id: sec.id,
        missingLanguage: 'bn',
        messageBn: `শাখা "${sec.name}"-এর বাংলা নাম যুক্ত নেই।`,
        messageEn: `Section "${sec.name}" is missing a Bengali name.`
      });
    }
  });

  return warnings;
}
