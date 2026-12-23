import { 
  Student, 
  AcademicClass, 
  AcademicSection, 
  AcademicGroup, 
  AcademicSession, 
  SubjectItem, 
  ExamResult, 
  ExamRoutineItem,
  MasterLookupItem,
  StaffMember,
  Institution
} from '../types';

import {
  defaultMasterGenders,
  defaultMasterReligions,
  defaultMasterBloodGroups,
  defaultMasterNationalities,
  defaultMasterMaritalStatuses,
  defaultMasterDisabilities,
  defaultMasterProfessions,
  defaultMasterRelations,
  defaultMasterBoards,
  defaultMasterFacilities,
  defaultMasterInstitutions,
  defaultMasterParas,
  defaultMasterHouseNames
} from '../constants/masterLookups';
import { LocationItem } from '../constants/bdLocations';
import {
  buildStudentFacilitiesPatch,
  getStudentFacilityIds,
} from './specialFacilityUtils';

/**
 * Normalizes text for resilient comparison (trims, lowers, removes extra spacing)
 */
export function normalizeText(text?: string | null): string {
  if (!text) return '';
  return text.trim().toLowerCase();
}

/**
 * Generic finder for any Master Lookup item by ID, English name, code, or Bengali name
 */
export function findMasterLookup(
  identifier: string | undefined | null,
  list: MasterLookupItem[] = []
): MasterLookupItem | undefined {
  if (!identifier) return undefined;
  const idStr = String(identifier).trim();
  const lower = idStr.toLowerCase();

  return (
    list.find(item => item.id === idStr) ||
    list.find(item => item.name.toLowerCase() === lower) ||
    list.find(item => item.nameBn && item.nameBn.trim().toLowerCase() === lower) ||
    list.find(item => item.code && item.code.toLowerCase() === lower) ||
    list.find(item => item.name.toLowerCase().includes(lower) || (item.nameBn && item.nameBn.includes(idStr)))
  );
}

/**
 * Helper to resolve bilingual text for any master item or ID
 */
export function getBilingualLookupText(
  identifier: string | MasterLookupItem | undefined | null,
  list: MasterLookupItem[] = [],
  isBn: boolean = true
): string {
  if (!identifier) return '';
  if (typeof identifier === 'object' && identifier.name) {
    return isBn ? (identifier.nameBn || identifier.name) : identifier.name;
  }
  const item = findMasterLookup(identifier as string, list);
  if (!item) return String(identifier);
  return isBn ? (item.nameBn || item.name) : item.name;
}

const WORD_GRADE_MAP: Record<string, number> = {
  one: 1, first: 1, '1st': 1, '১': 1, '১ম': 1, 'প্রথম': 1,
  two: 2, second: 2, '2nd': 2, '২': 2, '২য়': 2, '২য়': 2, 'দ্বিতীয়': 2, 'দ্বিতীয়': 2,
  three: 3, third: 3, '3rd': 3, '৩': 3, '৩য়': 3, '৩য়': 3, 'তৃতীয়': 3, 'তৃতীয়': 3,
  four: 4, fourth: 4, '4th': 4, '৪': 4, '৪র্থ': 4, 'চতুর্থ': 4,
  five: 5, fifth: 5, '5th': 5, '৫': 5, '৫ম': 5, 'পঞ্চম': 5,
  six: 6, sixth: 6, '6th': 6, '৬': 6, '৬ষ্ঠ': 6, 'ষষ্ঠ': 6,
  seven: 7, seventh: 7, '7th': 7, '৭': 7, '৭ম': 7, 'সপ্তম': 7,
  eight: 8, eighth: 8, '8th': 8, '৮': 8, '৮ম': 8, 'অষ্টম': 8,
  nine: 9, ninth: 9, '9th': 9, '৯': 9, '৯ম': 9, 'নবম': 9,
  ten: 10, tenth: 10, '10th': 10, '১০': 10, '১০ম': 10, 'দশম': 10,
  eleven: 11, eleventh: 11, '11th': 11, '১১': 11, 'একাদশ': 11,
  twelve: 12, twelfth: 12, '12th': 12, '১২': 12, 'দ্বাদশ': 12,
};

/**
 * Extracts canonical stream + numeric grade from class IDs or names
 * (e.g., 'cls_six', 'Six', 'Class 6', 'cls_6', 'ষষ্ঠ শ্রেণি' -> { stream: 'generic', grade: 6 };
 *  'Dakhil 6', 'cls_dak_6' -> { stream: 'dakhil', grade: 6 };
 *  'Alim 1st Year', 'cls_alim_1' -> { stream: 'alim', grade: 11 }).
 */
export function extractCanonicalClassGrade(
  identifier?: string | null
): { stream: 'generic' | 'ebtedayee' | 'dakhil' | 'alim' | 'hsc'; grade: number } | null {
  if (!identifier) return null;
  const raw = String(identifier).trim().toLowerCase();
  if (!raw) return null;

  const stream: 'generic' | 'ebtedayee' | 'dakhil' | 'alim' | 'hsc' =
    raw.includes('ebteday') || raw.includes('cls_ebt') || raw.includes('এবতেদ') || raw.includes('ইবতেদ')
      ? 'ebtedayee'
      : raw.includes('dakhil') || raw.includes('cls_dak') || raw.includes('দাখিল')
      ? 'dakhil'
      : raw.includes('alim') || raw.includes('cls_alim') || raw.includes('আলিম')
      ? 'alim'
      : raw.includes('hsc')
      ? 'hsc'
      : 'generic';

  // Alim 1st/2nd year -> grade 11 / 12
  if (stream === 'alim') {
    if (/(^|[^0-9])(1|1st|first|১ম)([^0-9]|$)/.test(raw) || raw.endsWith('_1')) return { stream, grade: 11 };
    if (/(^|[^0-9])(2|2nd|second|২য়|২য়)([^0-9]|$)/.test(raw) || raw.endsWith('_2')) return { stream, grade: 12 };
  }

  // Exact numeric token (check 10-12 before 1-9)
  const numMatch = raw.match(/(?:^|[^0-9])(12|11|10|[1-9])(?:st|nd|rd|th)?(?:[^0-9]|$)/);
  if (numMatch) {
    const num = Number(numMatch[1]);
    if (stream === 'hsc' && (num === 1 || num === 2)) {
      return { stream, grade: num === 1 ? 11 : 12 };
    }
    return { stream, grade: num };
  }

  // Word / Bangla ordinal token match
  const tokens = raw.split(/[\s_\-()/]+/).filter(Boolean);
  for (const tok of tokens) {
    if (WORD_GRADE_MAP[tok] !== undefined) {
      return { stream, grade: WORD_GRADE_MAP[tok] };
    }
  }

  return null;
}

/**
 * Finds matching AcademicClass by ID, exact name/nameBn, or canonical grade alias.
 */
export function findClass(
  identifier: string | undefined | null,
  classes: AcademicClass[] = []
): AcademicClass | undefined {
  if (!identifier) return undefined;
  const idStr = String(identifier).trim();
  const lower = idStr.toLowerCase();

  // 1. Exact ID / English name / Bengali name match
  const exact =
    classes.find(c => c.id === idStr) ||
    classes.find(c => c.name.toLowerCase() === lower) ||
    classes.find(c => c.nameBn && c.nameBn.trim().toLowerCase() === lower);
  if (exact) return exact;

  // 2. Canonical grade + stream alias match (e.g. 'Six'/'cls_six' <-> 'Class 6'/'cls_6' or 'Dakhil 6'/'cls_dak_6')
  const targetMeta = extractCanonicalClassGrade(idStr);
  if (targetMeta) {
    const withMeta = classes.map(c => ({
      cls: c,
      meta: extractCanonicalClassGrade(c.id) || extractCanonicalClassGrade(c.name) || extractCanonicalClassGrade(c.nameBn),
    }));
    // Prefer exact stream + grade match
    const sameStream = withMeta.find(
      x => x.meta && x.meta.grade === targetMeta.grade && x.meta.stream === targetMeta.stream
    );
    if (sameStream) return sameStream.cls;

    // Allow generic <-> stream fallback (e.g., legacy 'Six' -> 'Class 6' or 'Dakhil 6' when stream is generic)
    if (targetMeta.stream === 'generic') {
      const genericOrStream = withMeta.find(
        x => x.meta && x.meta.grade === targetMeta.grade && (x.meta.stream === 'generic' || x.meta.stream === 'hsc' || x.meta.stream === 'dakhil')
      );
      if (genericOrStream) return genericOrStream.cls;
    } else {
      const fallbackGeneric = withMeta.find(
        x => x.meta && x.meta.grade === targetMeta.grade && x.meta.stream === 'generic'
      );
      if (fallbackGeneric) return fallbackGeneric.cls;
    }
  }

  // 3. Conservative substring fallback (only for non-numeric descriptive names like Pre-Primary/Play/Nursery)
  if (!targetMeta) {
    return classes.find(c => c.name.toLowerCase().includes(lower) || (c.nameBn && c.nameBn.includes(idStr)));
  }

  return undefined;
}

/**
 * Finds matching AcademicSection by ID or name / nameBn
 */
export function findSection(
  identifier: string | undefined | null,
  sections: AcademicSection[] = []
): AcademicSection | undefined {
  if (!identifier) return undefined;
  const idStr = String(identifier).trim();
  const lower = idStr.toLowerCase();

  return (
    sections.find(s => s.id === idStr) ||
    sections.find(s => s.name.toLowerCase() === lower) ||
    sections.find(s => s.nameBn && s.nameBn.trim().toLowerCase() === lower)
  );
}

/**
 * Finds matching AcademicGroup by ID or name / nameBn
 */
export function findGroup(
  identifier: string | undefined | null,
  groups: AcademicGroup[] = []
): AcademicGroup | undefined {
  if (!identifier) return undefined;
  const idStr = String(identifier).trim();
  const lower = idStr.toLowerCase();

  return (
    groups.find(g => g.id === idStr) ||
    groups.find(g => g.name.toLowerCase() === lower) ||
    groups.find(g => g.nameBn && g.nameBn.trim().toLowerCase() === lower)
  );
}

/**
 * Finds matching AcademicSession by ID or name / nameBn
 */
export function findSession(
  identifier: string | undefined | null,
  sessions: AcademicSession[] = []
): AcademicSession | undefined {
  if (!identifier) return undefined;
  const idStr = String(identifier).trim();
  const lower = idStr.toLowerCase();

  return (
    sessions.find(s => s.id === idStr) ||
    sessions.find(s => s.name.toLowerCase() === lower) ||
    sessions.find(s => s.nameBn && s.nameBn.trim().toLowerCase() === lower)
  );
}

/**
 * Checks if student/item matches the given class filter (which could be 'all', a class ID, or class name)
 */
export function isClassMatch(
  item: { classId?: string; class?: string; className?: string },
  targetClassOrId: string | undefined | null,
  classes: AcademicClass[] = []
): boolean {
  if (!targetClassOrId || targetClassOrId === 'all') return true;

  const targetClassObj = findClass(targetClassOrId, classes);
  const targetId = targetClassObj?.id || targetClassOrId;
  const targetName = targetClassObj?.name || targetClassOrId;
  const targetNameBn = targetClassObj?.nameBn || '';

  const itemClassName = item.class || item.className || '';

  if (item.classId && item.classId === targetId) return true;
  if (itemClassName && itemClassName.toLowerCase() === targetName.toLowerCase()) return true;
  if (targetNameBn && itemClassName === targetNameBn) return true;

  // Resolve item's classId or className against canonical classes list
  if (item.classId) {
    const byId = findClass(item.classId, classes);
    if (byId && byId.id === targetId) return true;
  }
  if (itemClassName) {
    const itemClassObj = findClass(itemClassName, classes);
    if (itemClassObj && itemClassObj.id === targetId) return true;
  }

  return false;
}

/**
 * Checks if student/item matches the given section filter
 */
export function isSectionMatch(
  item: { sectionId?: string; section?: string },
  targetSectionOrId: string | undefined | null,
  sections: AcademicSection[] = []
): boolean {
  if (!targetSectionOrId || targetSectionOrId === 'all') return true;

  const targetSecObj = findSection(targetSectionOrId, sections);
  const targetId = targetSecObj?.id || targetSectionOrId;
  const targetName = targetSecObj?.name || targetSectionOrId;
  const targetNameBn = targetSecObj?.nameBn || '';

  const itemSecName = item.section || '';

  if (item.sectionId && item.sectionId === targetId) return true;
  if (itemSecName === targetName) return true;
  if (targetNameBn && itemSecName === targetNameBn) return true;

  if (itemSecName) {
    const itemSecObj = findSection(itemSecName, sections);
    if (itemSecObj && itemSecObj.id === targetId) return true;
  }

  return false;
}

/**
 * Checks if student/item matches the given group filter
 */
export function isGroupMatch(
  item: { groupId?: string; group?: string; groupName?: string },
  targetGroupOrId: string | undefined | null,
  groups: AcademicGroup[] = []
): boolean {
  if (!targetGroupOrId || targetGroupOrId === 'all') return true;

  const targetGrpObj = findGroup(targetGroupOrId, groups);
  const targetId = targetGrpObj?.id || targetGroupOrId;
  const targetName = targetGrpObj?.name || targetGroupOrId;
  const targetNameBn = targetGrpObj?.nameBn || '';

  const itemGrpName = item.group || item.groupName || '';

  if (item.groupId && item.groupId === targetId) return true;
  if (itemGrpName === targetName) return true;
  if (targetNameBn && itemGrpName === targetNameBn) return true;

  if (itemGrpName) {
    const itemGrpObj = findGroup(itemGrpName, groups);
    if (itemGrpObj && itemGrpObj.id === targetId) return true;
  }

  return false;
}

/**
 * Checks if student/item matches the given session filter
 */
export function isSessionMatch(
  item: { sessionId?: string; session?: string },
  targetSessionOrId: string | undefined | null,
  sessions: AcademicSession[] = []
): boolean {
  if (!targetSessionOrId || targetSessionOrId === 'all') return true;

  const targetSessObj = findSession(targetSessionOrId, sessions);
  const targetId = targetSessObj?.id || targetSessionOrId;
  const targetName = targetSessObj?.name || targetSessionOrId;
  const targetNameBn = targetSessObj?.nameBn || '';

  const itemSessName = item.session || '';

  if (item.sessionId && item.sessionId === targetId) return true;
  if (itemSessName === targetName) return true;
  if (targetNameBn && itemSessName === targetNameBn) return true;

  if (itemSessName) {
    const itemSessObj = findSession(itemSessName, sessions);
    if (itemSessObj && itemSessObj.id === targetId) return true;
  }

  return false;
}

/**
 * Auto-links a Student record with master entity IDs (academic, demographic, address, guardian, and facility).
 * Preserves existing text fields while attaching the primary keys.
 */
export function linkStudentIds(
  student: Student,
  master: {
    classes?: AcademicClass[];
    sections?: AcademicSection[];
    groups?: AcademicGroup[];
    sessions?: AcademicSession[];
    genders?: MasterLookupItem[];
    religions?: MasterLookupItem[];
    bloodGroups?: MasterLookupItem[];
    nationalities?: MasterLookupItem[];
    maritalStatuses?: MasterLookupItem[];
    disabilities?: MasterLookupItem[];
    professions?: MasterLookupItem[];
    relations?: MasterLookupItem[];
    boards?: MasterLookupItem[];
    facilities?: MasterLookupItem[];
    institutions?: MasterLookupItem[];
    paras?: MasterLookupItem[];
    houseNames?: MasterLookupItem[];
    locations?: LocationItem[];
  }
): Student {
  const classes = master.classes || [];
  const sections = master.sections || [];
  const groups = master.groups || [];
  const sessions = master.sessions || [];
  const genders = master.genders || defaultMasterGenders;
  const religions = master.religions || defaultMasterReligions;
  const bloodGroups = master.bloodGroups || defaultMasterBloodGroups;
  const nationalities = master.nationalities || defaultMasterNationalities;
  const maritalStatuses = master.maritalStatuses || defaultMasterMaritalStatuses;
  const disabilities = master.disabilities || defaultMasterDisabilities;
  const professions = master.professions || defaultMasterProfessions;
  const relations = master.relations || defaultMasterRelations;
  const boards = master.boards || defaultMasterBoards;
  const facilities = master.facilities || defaultMasterFacilities;
  const institutions = master.institutions || defaultMasterInstitutions;
  const paras = master.paras || defaultMasterParas;
  const houseNames = master.houseNames || defaultMasterHouseNames;

  // Academic IDs - match by relational ID first, then fallback to display string
  let matchedClass = student.classId ? findClass(student.classId, classes) : undefined;
  if (!matchedClass && student.class) {
    matchedClass = findClass(student.class, classes);
  }
  const classId = matchedClass ? matchedClass.id : student.classId;
  const className = matchedClass ? matchedClass.name : student.class;

  let matchedSection = student.sectionId ? findSection(student.sectionId, sections) : undefined;
  if (!matchedSection && student.section) {
    matchedSection = findSection(student.section, sections);
  }
  const sectionId = matchedSection ? matchedSection.id : student.sectionId;
  const sectionName = matchedSection ? matchedSection.name : student.section;

  let matchedGroup = student.groupId ? findGroup(student.groupId, groups) : undefined;
  if (!matchedGroup && student.group) {
    matchedGroup = findGroup(student.group, groups);
  }
  const groupId = matchedGroup ? matchedGroup.id : student.groupId;
  const groupName = matchedGroup ? matchedGroup.name : student.group;

  let matchedSession = student.sessionId ? findSession(student.sessionId, sessions) : undefined;
  if (!matchedSession && student.session) {
    matchedSession = findSession(student.session, sessions);
  }
  const sessionId = matchedSession ? matchedSession.id : student.sessionId;
  const sessionName = matchedSession ? matchedSession.name : student.session;

  // Demographics Lookups
  let matchedGen = student.gender ? findMasterLookup(student.gender, genders) : undefined;
  if (!matchedGen && student.genderId) {
    matchedGen = findMasterLookup(student.genderId, genders);
  }
  const genderId = matchedGen ? matchedGen.id : student.genderId;
  const gender = matchedGen 
    ? (matchedGen.name === 'Female' ? 'Female' : matchedGen.name === 'Other' ? 'Other' : 'Male')
    : student.gender;

  let matchedRel = student.religion ? findMasterLookup(student.religion, religions) : undefined;
  if (!matchedRel && student.religionId) {
    matchedRel = findMasterLookup(student.religionId, religions);
  }
  const religionId = matchedRel ? matchedRel.id : student.religionId;
  const religion = matchedRel ? matchedRel.name : student.religion;

  let matchedBg = student.bloodGroup ? findMasterLookup(student.bloodGroup, bloodGroups) : undefined;
  if (!matchedBg && student.bloodGroupId) {
    matchedBg = findMasterLookup(student.bloodGroupId, bloodGroups);
  }
  const bloodGroupId = matchedBg ? matchedBg.id : student.bloodGroupId;
  const bloodGroup = matchedBg ? matchedBg.name : student.bloodGroup;

  let matchedNat = student.nationality ? findMasterLookup(student.nationality, nationalities) : undefined;
  if (!matchedNat && student.nationalityId) {
    matchedNat = findMasterLookup(student.nationalityId, nationalities);
  }
  const nationalityId = matchedNat ? matchedNat.id : student.nationalityId;
  const nationality = matchedNat ? matchedNat.name : student.nationality;

  let matchedMs = student.maritalStatus ? findMasterLookup(student.maritalStatus, maritalStatuses) : undefined;
  if (!matchedMs && student.maritalStatusId) {
    matchedMs = findMasterLookup(student.maritalStatusId, maritalStatuses);
  }
  const maritalStatusId = matchedMs ? matchedMs.id : student.maritalStatusId;
  const maritalStatus = matchedMs ? matchedMs.name : student.maritalStatus;

  let matchedDis = student.disability ? findMasterLookup(student.disability, disabilities) : undefined;
  if (!matchedDis && student.disabilityId) {
    matchedDis = findMasterLookup(student.disabilityId, disabilities);
  }
  const disabilityId = matchedDis ? matchedDis.id : student.disabilityId;
  const disability = matchedDis ? matchedDis.name : student.disability;

  // Professions & Relations
  let matchedFatherProf = student.fatherProfession ? findMasterLookup(student.fatherProfession, professions) : undefined;
  if (!matchedFatherProf && student.fatherProfessionId) {
    matchedFatherProf = findMasterLookup(student.fatherProfessionId, professions);
  }
  const fatherProfessionId = matchedFatherProf ? matchedFatherProf.id : student.fatherProfessionId;
  const fatherProfession = matchedFatherProf ? matchedFatherProf.name : student.fatherProfession;

  let matchedMotherProf = student.motherProfession ? findMasterLookup(student.motherProfession, professions) : undefined;
  if (!matchedMotherProf && student.motherProfessionId) {
    matchedMotherProf = findMasterLookup(student.motherProfessionId, professions);
  }
  const motherProfessionId = matchedMotherProf ? matchedMotherProf.id : student.motherProfessionId;
  const motherProfession = matchedMotherProf ? matchedMotherProf.name : student.motherProfession;

  let matchedGuardProf = student.guardianProfession ? findMasterLookup(student.guardianProfession, professions) : undefined;
  if (!matchedGuardProf && student.guardianProfessionId) {
    matchedGuardProf = findMasterLookup(student.guardianProfessionId, professions);
  }
  const guardianProfessionId = matchedGuardProf ? matchedGuardProf.id : student.guardianProfessionId;
  const guardianProfession = matchedGuardProf ? matchedGuardProf.name : student.guardianProfession;

  let matchedReln = student.guardianRelation ? findMasterLookup(student.guardianRelation, relations) : undefined;
  if (!matchedReln && student.guardianRelationId) {
    matchedReln = findMasterLookup(student.guardianRelationId, relations);
  }
  const guardianRelationId = matchedReln ? matchedReln.id : student.guardianRelationId;
  const guardianRelation = matchedReln ? matchedReln.name : student.guardianRelation;

  // Boards & Facilities
  const rawBoard = student.board || student.prevBoard || '';
  let matchedBoard = rawBoard ? findMasterLookup(rawBoard, boards) : undefined;
  if (!matchedBoard && (student.prevBoardId || student.boardId)) {
    matchedBoard = findMasterLookup(student.prevBoardId || student.boardId || '', boards);
  }
  const prevBoardId = matchedBoard ? matchedBoard.id : (student.prevBoardId || student.boardId);
  const boardName = student.board || student.prevBoard || (matchedBoard ? matchedBoard.name : '');

  const resolvedFacilityIds = getStudentFacilityIds(student, facilities);
  const facilitiesPatch = buildStudentFacilitiesPatch(resolvedFacilityIds, facilities, true);
  const specialFacilityIds = facilitiesPatch.specialFacilityIds;
  const specialFacilities = facilitiesPatch.specialFacilities;
  const specialFacilityId = facilitiesPatch.specialFacilityId;
  const specialFacility = facilitiesPatch.specialFacility;

  // Previous Institution
  let matchedInst = student.prevSchoolId ? findMasterLookup(student.prevSchoolId, institutions) : undefined;
  if (!matchedInst && student.prevSchoolName) {
    matchedInst = findMasterLookup(student.prevSchoolName, institutions);
  }
  const prevSchoolId = matchedInst ? matchedInst.id : student.prevSchoolId;
  const prevSchoolName = student.prevSchoolName || (matchedInst ? (matchedInst.nameBn || matchedInst.name) : '');

  const yearVal = student.year || student.admissionYear || '';
  const passingYearVal = student.passingYear || student.prevPassingYear || '';
  const registrationNoVal = student.registrationNo || student.prevRegistrationNo || '';

  // Address Relational Linking
  const locations = master.locations || [];
  const findLoc = (idOrName?: string, prefix?: string, parentId?: string): LocationItem | undefined => {
    if (!idOrName) return undefined;
    const str = idOrName.trim();
    const lower = str.toLowerCase();

    const isChittagongAlias = (lower === 'chittagong' || lower === 'chattogram');
    const isCumillaAlias = (lower === 'cumilla' || lower === 'comilla');
    const isBarishalAlias = (lower === 'barishal' || lower === 'barisal');
    const isJashoreAlias = (lower === 'jashore' || lower === 'jessore');
    const isBoguraAlias = (lower === 'bogura' || lower === 'bogra');

    const checkMatch = (l: LocationItem) => {
      const matchId = l.id.toLowerCase() === lower || (prefix && l.id.toLowerCase() === `${prefix}${lower}`);
      const matchName = l.name.toLowerCase() === lower;
      const matchNameBn = l.nameBn === str;
      const matchAlias = (isChittagongAlias && (l.id === 'div_chittagong' || l.id === 'dist_chittagong')) ||
                         (isCumillaAlias && l.id === 'dist_comilla') ||
                         (isBarishalAlias && (l.id === 'div_barishal' || l.id === 'dist_barishal')) ||
                         (isJashoreAlias && l.id === 'dist_jashore') ||
                         (isBoguraAlias && l.id === 'dist_bogura');
      return matchId || matchName || matchNameBn || matchAlias;
    };

    return locations.find(l => {
      const matchPrefix = !prefix || l.id.startsWith(prefix);
      const matchParent = !parentId || l.parentId === parentId;
      return checkMatch(l) && matchPrefix && matchParent;
    }) || locations.find(l => {
      const matchPrefix = !prefix || l.id.startsWith(prefix);
      return checkMatch(l) && matchPrefix;
    });
  };

  const matchedDiv = findLoc(student.divisionId || student.division, 'div_');
  const divisionId = matchedDiv ? matchedDiv.id : student.divisionId;
  const division = matchedDiv ? (student.division || matchedDiv.name) : student.division;
  const divisionBn = matchedDiv ? (student.divisionBn || matchedDiv.nameBn) : student.divisionBn;

  const matchedDist = findLoc(student.districtId || student.district, 'dist_', divisionId);
  const districtId = matchedDist ? matchedDist.id : student.districtId;
  const district = matchedDist ? (student.district || matchedDist.name) : student.district;
  const districtBn = matchedDist ? (student.districtBn || matchedDist.nameBn) : student.districtBn;

  const matchedUpz = findLoc(student.upazilaId || student.upazila, 'upz_', districtId);
  const upazilaId = matchedUpz ? matchedUpz.id : student.upazilaId;
  const upazila = matchedUpz ? (student.upazila || matchedUpz.name) : student.upazila;
  const upazilaBn = matchedUpz ? (student.upazilaBn || matchedUpz.nameBn) : student.upazilaBn;

  const matchedUni = findLoc(student.unionId || student.union, 'uni_', upazilaId);
  const unionId = matchedUni ? matchedUni.id : student.unionId;
  const union = matchedUni ? (student.union || matchedUni.name) : student.union;
  const unionBn = matchedUni ? (student.unionBn || matchedUni.nameBn) : student.unionBn;

  const matchedPo = findLoc(student.postOfficeId || student.postOffice, 'po_', unionId || upazilaId);
  const postOfficeId = matchedPo ? matchedPo.id : student.postOfficeId;
  const postOffice = matchedPo ? (student.postOffice || matchedPo.name) : student.postOffice;
  const postOfficeBn = matchedPo ? (student.postOfficeBn || matchedPo.nameBn) : student.postOfficeBn;

  const matchedVil = findLoc(student.villageId || student.village, 'vil_', unionId);
  const villageId = matchedVil ? matchedVil.id : student.villageId;
  const village = matchedVil ? (student.village || matchedVil.name) : student.village;
  const villageBn = matchedVil ? (student.villageBn || matchedVil.nameBn) : student.villageBn;

  // Para & House Name relational lookup
  let matchedPara = student.paraId ? findMasterLookup(student.paraId, paras) : undefined;
  if (!matchedPara && student.para) {
    matchedPara = findMasterLookup(student.para, paras);
  }
  const paraId = matchedPara ? matchedPara.id : student.paraId;
  const para = student.para || (matchedPara ? (matchedPara.nameBn || matchedPara.name) : undefined);

  let matchedHouse = student.houseNameId ? findMasterLookup(student.houseNameId, houseNames) : undefined;
  if (!matchedHouse && student.houseNo) {
    matchedHouse = findMasterLookup(student.houseNo, houseNames);
  }
  const houseNameId = matchedHouse ? matchedHouse.id : student.houseNameId;
  const houseNo = student.houseNo || (matchedHouse ? (matchedHouse.nameBn || matchedHouse.name) : undefined);

  // Present Address
  const isAddressSame = student.isAddressSame;
  const presentDivisionId = isAddressSame ? divisionId : (findLoc(student.presentDivisionId || student.presentDivision, 'div_')?.id || student.presentDivisionId);
  const presentDivision = isAddressSame ? division : (findLoc(student.presentDivisionId || student.presentDivision, 'div_')?.name || student.presentDivision);
  const presentDistrictId = isAddressSame ? districtId : (findLoc(student.presentDistrictId || student.presentDistrict, 'dist_', presentDivisionId)?.id || student.presentDistrictId);
  const presentDistrict = isAddressSame ? district : (findLoc(student.presentDistrictId || student.presentDistrict, 'dist_', presentDivisionId)?.name || student.presentDistrict);
  const presentUpazilaId = isAddressSame ? upazilaId : (findLoc(student.presentUpazilaId || student.presentUpazila, 'upz_', presentDistrictId)?.id || student.presentUpazilaId);
  const presentUpazila = isAddressSame ? upazila : (findLoc(student.presentUpazilaId || student.presentUpazila, 'upz_', presentDistrictId)?.name || student.presentUpazila);
  const presentUnionId = isAddressSame ? unionId : (findLoc(student.presentUnionId || student.presentUnion, 'uni_', presentUpazilaId)?.id || student.presentUnionId);
  const presentUnion = isAddressSame ? union : (findLoc(student.presentUnionId || student.presentUnion, 'uni_', presentUpazilaId)?.name || student.presentUnion);
  const presentPostOfficeId = isAddressSame ? postOfficeId : (findLoc(student.presentPostOfficeId || student.presentPostOffice, 'po_', presentUnionId || presentUpazilaId)?.id || student.presentPostOfficeId);
  const presentPostOffice = isAddressSame ? postOffice : (findLoc(student.presentPostOfficeId || student.presentPostOffice, 'po_', presentUnionId || presentUpazilaId)?.name || student.presentPostOffice);
  const presentVillageId = isAddressSame ? villageId : (findLoc(student.presentVillageId || student.presentVillage, 'vil_', presentUnionId)?.id || student.presentVillageId);
  const presentVillage = isAddressSame ? village : (findLoc(student.presentVillageId || student.presentVillage, 'vil_', presentUnionId)?.name || student.presentVillage);

  const matchedPresentPara = !isAddressSame
    ? ((student.presentParaId ? findMasterLookup(student.presentParaId, paras) : undefined) ||
      (student.presentPara ? findMasterLookup(student.presentPara, paras) : undefined))
    : matchedPara;
  const presentParaId = isAddressSame ? paraId : (matchedPresentPara ? matchedPresentPara.id : student.presentParaId);
  const presentPara = isAddressSame ? para : (student.presentPara || (matchedPresentPara ? (matchedPresentPara.nameBn || matchedPresentPara.name) : undefined));

  const matchedPresentHouse = !isAddressSame
    ? ((student.presentHouseNameId ? findMasterLookup(student.presentHouseNameId, houseNames) : undefined) ||
      (student.presentHouseNo ? findMasterLookup(student.presentHouseNo, houseNames) : undefined))
    : matchedHouse;
  const presentHouseNameId = isAddressSame ? houseNameId : (matchedPresentHouse ? matchedPresentHouse.id : student.presentHouseNameId);
  const presentHouseNo = isAddressSame ? houseNo : (student.presentHouseNo || (matchedPresentHouse ? (matchedPresentHouse.nameBn || matchedPresentHouse.name) : undefined));

  // Normalize siblings array and sync legacy single-sibling fields with siblings[0]
  const normalizedSiblings = Array.isArray(student.siblings)
    ? student.siblings.filter(sb => sb && (sb.name || sb.nameBn || sb.roll || sb.studentId))
    : (student.hasSibling && (student.siblingName || student.siblingRoll || student.siblingId)
      ? [{
          id: student.siblingId || `sib_${student.id || 'legacy'}_0`,
          studentDbId: student.siblingId,
          name: student.siblingName || '',
          className: student.siblingClass,
          groupName: student.siblingGroup,
          sectionName: student.siblingSection,
          roll: student.siblingRoll,
        }]
      : []);
  const firstSibling = normalizedSiblings[0];
  const hasSibling = Boolean(student.hasSibling || normalizedSiblings.length > 0);

  return {
    ...student,
    classId,
    class: className,
    sectionId,
    section: sectionName,
    groupId,
    group: groupName,
    sessionId,
    session: sessionName,
    year: yearVal,
    admissionYear: yearVal,
    passingYear: passingYearVal,
    prevPassingYear: passingYearVal,
    registrationNo: registrationNoVal,
    prevRegistrationNo: registrationNoVal,
    genderId,
    gender: student.gender || gender,
    religionId,
    religion: student.religion || religion,
    bloodGroupId,
    bloodGroup: student.bloodGroup || bloodGroup,
    nationalityId,
    nationality: student.nationality || nationality,
    maritalStatusId,
    maritalStatus: student.maritalStatus || maritalStatus,
    disabilityId,
    disability: student.disability || disability,
    fatherProfessionId,
    fatherProfession: student.fatherProfession || fatherProfession,
    motherProfessionId,
    motherProfession: student.motherProfession || motherProfession,
    guardianProfessionId,
    guardianProfession: student.guardianProfession || guardianProfession,
    guardianRelationId,
    guardianRelation: student.guardianRelation || guardianRelation,
    board: boardName,
    prevBoard: boardName,
    prevBoardId,
    specialFacilityId,
    specialFacility,
    specialFacilityIds,
    specialFacilities,
    prevSchoolId,
    prevSchoolName,
    divisionId,
    division,
    divisionBn,
    districtId,
    district,
    districtBn,
    upazilaId,
    upazila,
    upazilaBn,
    unionId,
    union,
    unionBn,
    postOfficeId,
    postOffice,
    postOfficeBn,
    villageId,
    village,
    villageBn,
    paraId,
    para,
    houseNameId,
    houseNo,
    isAddressSame,
    presentDivisionId,
    presentDivision,
    presentDistrictId,
    presentDistrict,
    presentUpazilaId,
    presentUpazila,
    presentUnionId,
    presentUnion,
    presentPostOfficeId,
    presentPostOffice,
    presentVillageId,
    presentVillage,
    presentParaId,
    presentPara,
    presentHouseNameId,
    presentHouseNo,
    hasSibling,
    siblings: hasSibling ? normalizedSiblings : [],
    siblingId: hasSibling ? (firstSibling?.studentDbId || firstSibling?.studentId || student.siblingId) : undefined,
    siblingName: hasSibling ? (firstSibling?.nameBn || firstSibling?.name || student.siblingName) : undefined,
    siblingClass: hasSibling ? (firstSibling?.className || student.siblingClass) : undefined,
    siblingGroup: hasSibling ? (firstSibling?.groupName || student.siblingGroup) : undefined,
    siblingSection: hasSibling ? (firstSibling?.sectionName || student.siblingSection) : undefined,
    siblingRoll: hasSibling ? (firstSibling?.roll || student.siblingRoll) : undefined,
  };
}

/**
 * Auto-links a SubjectItem record with classId and groupId
 */
export function linkSubjectIds(
  subject: SubjectItem,
  master: {
    classes?: AcademicClass[];
    groups?: AcademicGroup[];
  }
): SubjectItem {
  const classes = master.classes || [];
  const groups = master.groups || [];

  let classId = subject.classId;
  let className = subject.className;
  const matchedClass = classId ? findClass(classId, classes) : findClass(subject.className, classes);
  if (matchedClass) {
    classId = matchedClass.id;
    if (!className) className = matchedClass.name;
  }

  let groupId = subject.groupId;
  let groupName = subject.groupName;
  if (subject.groupName || subject.groupId) {
    const matchedGroup = groupId ? findGroup(groupId, groups) : findGroup(subject.groupName, groups);
    if (matchedGroup) {
      groupId = matchedGroup.id;
      if (!groupName) groupName = matchedGroup.name;
    }
  }

  return {
    ...subject,
    classId,
    className,
    groupId,
    groupName,
  };
}

/**
 * Auto-links an ExamRoutineItem record with classId
 */
export function linkExamRoutineIds(
  routine: ExamRoutineItem,
  master: {
    classes?: AcademicClass[];
    subjects?: SubjectItem[];
  }
): ExamRoutineItem {
  const classes = master.classes || [];
  const subjects = master.subjects || [];

  let classId = routine.classId;
  let className = routine.className;
  const matchedClass = classId ? findClass(classId, classes) : findClass(routine.className, classes);
  if (matchedClass) {
    classId = matchedClass.id;
    if (!className) className = matchedClass.name;
  }

  let subjectId = routine.subjectId;
  if (!subjectId && routine.subjectName) {
    const matchedSubj = subjects.find(
      s => s.name.toLowerCase() === routine.subjectName.toLowerCase() || (s.nameBn && s.nameBn === routine.subjectName)
    );
    if (matchedSubj) {
      subjectId = matchedSubj.id;
    }
  }

  return {
    ...routine,
    classId,
    className,
    subjectId,
  };
}

/**
 * Auto-links an ExamResult record with classId, groupId, sessionId
 */
export function linkExamResultIds(
  result: ExamResult,
  master: {
    classes?: AcademicClass[];
    groups?: AcademicGroup[];
    sessions?: AcademicSession[];
  }
): ExamResult {
  const classes = master.classes || [];
  const groups = master.groups || [];
  const sessions = master.sessions || [];

  let classId = result.classId;
  let className = result.className;
  if (result.className || result.classId) {
    const matchedClass = classId ? findClass(classId, classes) : findClass(result.className, classes);
    if (matchedClass) {
      classId = matchedClass.id;
      if (!className) className = matchedClass.name;
    }
  }

  let groupId = result.groupId;
  let groupName = result.group;
  if (result.group || result.groupId) {
    const matchedGroup = groupId ? findGroup(groupId, groups) : findGroup(result.group, groups);
    if (matchedGroup) {
      groupId = matchedGroup.id;
      if (!groupName) groupName = matchedGroup.name;
    }
  }

  let sessionId = result.sessionId;
  let sessionName = result.session;
  if (result.session || result.sessionId) {
    const matchedSession = sessionId ? findSession(sessionId, sessions) : findSession(result.session, sessions);
    if (matchedSession) {
      sessionId = matchedSession.id;
      if (!sessionName) sessionName = matchedSession.name;
    }
  }

  return {
    ...result,
    classId,
    className,
    groupId,
    group: groupName,
    sessionId,
    session: sessionName,
  };
}

/**
 * Checks whether a subject (MasterSubject, CurriculumSubjectMapping, or SubjectItem)
 * is a Religion & Moral Education subject.
 */
export function isReligionSubject(
  sub: {
    code?: string;
    subjectCode?: string;
    category?: string;
    electiveGroupId?: string;
    name?: string;
    nameBn?: string;
  } | undefined | null
): boolean {
  if (!sub) return false;
  if (sub.electiveGroupId === 'religion_group' || sub.category === 'religion') return true;
  const code = String(sub.subjectCode || sub.code || '').trim();
  if (['111', '112', '113', '114'].includes(code)) return true;
  const name = `${sub.name || ''} ${sub.nameBn || ''}`.toLowerCase();
  return (
    name.includes('ইসলাম শিক্ষা') ||
    name.includes('হিন্দুধর্ম') ||
    name.includes('বৌদ্ধধর্ম') ||
    name.includes('খ্রীষ্টধর্ম') ||
    name.includes('খ্রিস্টধর্ম') ||
    name.includes('islam education') ||
    name.includes('hindu religion') ||
    name.includes('buddhist religion') ||
    name.includes('christian religion')
  );
}

/**
 * Normalizes any religion identifier (ID, English name, Bengali name, or subject code)
 * into a canonical religion key: 'islam' | 'hindu' | 'buddhist' | 'christian'
 */
export function resolveReligionKey(
  identifier: string | undefined | null,
  masterReligions: MasterLookupItem[] = defaultMasterReligions
): 'islam' | 'hindu' | 'buddhist' | 'christian' | null {
  if (!identifier) return null;
  const raw = String(identifier).trim();
  if (!raw) return null;

  // 1. Check relational lookup first
  const lookup = findMasterLookup(raw, masterReligions);
  const target = lookup
    ? `${lookup.id} ${lookup.name} ${lookup.nameBn || ''} ${lookup.code || ''}`.toLowerCase()
    : raw.toLowerCase();

  if (
    target.includes('rel_islam') ||
    target.includes('islam') ||
    target.includes('muslim') ||
    target.includes('ইসলাম') ||
    target.includes('মুসলিম') ||
    raw === '111'
  ) {
    return 'islam';
  }
  if (
    target.includes('rel_hindu') ||
    target.includes('hindu') ||
    target.includes('হিন্দু') ||
     target.includes('সনাতন') ||
    raw === '112'
  ) {
    return 'hindu';
  }
  if (
    target.includes('rel_buddhist') ||
    target.includes('buddh') ||
    target.includes('বৌদ্ধ') ||
    raw === '113'
  ) {
    return 'buddhist';
  }
  if (
    target.includes('rel_christian') ||
    target.includes('christ') ||
    target.includes('খ্রিস্ট') ||
    target.includes('খ্রীষ্ট') ||
    raw === '114'
  ) {
    return 'christian';
  }
  return null;
}

/**
 * Resolves the canonical religion key for a Religion subject (111 -> islam, 112 -> hindu, 113 -> buddhist, 114 -> christian)
 */
export function resolveSubjectReligionKey(
  sub: {
    code?: string;
    subjectCode?: string;
    name?: string;
    nameBn?: string;
    electiveGroupId?: string;
    category?: string;
  } | undefined | null
): 'islam' | 'hindu' | 'buddhist' | 'christian' | null {
  if (!sub || !isReligionSubject(sub)) return null;
  const code = String(sub.subjectCode || sub.code || '').trim();
  if (code === '111') return 'islam';
  if (code === '112') return 'hindu';
  if (code === '113') return 'buddhist';
  if (code === '114') return 'christian';
  return resolveReligionKey(`${sub.name || ''} ${sub.nameBn || ''}`);
}

/**
 * Determines whether a student's religion matches the given Religion subject.
 * For non-religion subjects, always returns true.
 */
export function doesStudentMatchReligionSubject(
  student: Pick<Student, 'religion' | 'religionId'> | undefined | null,
  sub: {
    code?: string;
    subjectCode?: string;
    name?: string;
    nameBn?: string;
    electiveGroupId?: string;
    category?: string;
  } | undefined | null,
  masterReligions: MasterLookupItem[] = defaultMasterReligions
): boolean {
  if (!sub || !isReligionSubject(sub)) return true;
  if (!student) return true;

  const subjectRelKey = resolveSubjectReligionKey(sub);
  if (!subjectRelKey) return true;

  const studentRelKey =
    resolveReligionKey(student.religionId, masterReligions) ||
    resolveReligionKey(student.religion, masterReligions) ||
    'islam'; // Default to Islam if student record has no religion specified

  return studentRelKey === subjectRelKey;
}

/**
 * Filters a class/cohort subject list for a specific student based on:
 * 1. Student's academic group (Science / Humanities / Business Studies + General common subjects)
 * 2. Student's religion (maps 111/112/113/114 to student's religion from student database)
 * 3. Optional (4th) subject selection (if multiple optional subjects exist in the group, selects the one with marks entered for the student, or the primary optional subject)
 * 4. Continuous assessment electives in Classes 6-8 (keeps entered continuous subjects or primary defaults so unentered alternatives don't clutter transcript)
 */
export function filterSubjectsForStudent<
  T extends {
    id?: string;
    code?: string;
    subjectCode?: string;
    name?: string;
    nameBn?: string;
    category?: string;
    electiveGroupId?: string;
    groupId?: string;
    groupName?: string;
    isOptional?: boolean;
    subjectType?: string;
    passLogic?: string;
    combinedWithSubjectCode?: string;
  }
>(
  subjects: T[],
  student?: Student | null,
  examResultsForStudent?: ExamResult[],
  masterReligions: MasterLookupItem[] = defaultMasterReligions,
  academicGroups: AcademicGroup[] = []
): T[] {
  if (!subjects || subjects.length === 0) return [];

  let filtered = [...subjects];

  // 1. Filter by Student's Group (if student has a specific group in Class 9-10)
  if (student && (student.groupId || student.group)) {
    const stuGroupRaw = (student.group || '').trim();
    const stuGroupId = (student.groupId || '').trim();
    const isGeneralStudent =
      (!stuGroupId || stuGroupId === 'grp_general') &&
      (!stuGroupRaw || stuGroupRaw === 'General' || stuGroupRaw === 'সাধারণ' || stuGroupRaw === 'N/A');

    if (!isGeneralStudent) {
      const hasGroupSpecificSubjects = filtered.some(
        s =>
          (s.groupName && s.groupName !== 'General' && s.groupName !== 'সাধারণ') ||
          (s.groupId && s.groupId !== 'grp_general')
      );
      if (hasGroupSpecificSubjects) {
        filtered = filtered.filter(s => {
          const isCommon =
            (!s.groupName || s.groupName === 'General' || s.groupName === 'সাধারণ') &&
            (!s.groupId || s.groupId === 'grp_general');
          if (isCommon) return true;
          return isGroupMatch(
            { groupId: s.groupId, groupName: s.groupName },
            stuGroupId || stuGroupRaw,
            academicGroups
          );
        });
      }
    }
  }

  const getSubCode = (s: any) => String(s.subjectCode || s.code || '').trim();
  const sel = student?.subjectSelection;

  // 2. Filter Religion Subjects based on Student's explicit selection or Religion
  const religionSubjects = filtered.filter(s => isReligionSubject(s));
  if (religionSubjects.length > 0) {
    if (student) {
      const explicitRelCode = String(sel?.religionSubjectCode || '').trim();
      const explicitMatch = explicitRelCode
        ? religionSubjects.find(s => getSubCode(s) === explicitRelCode || s.id === explicitRelCode)
        : undefined;
      const matchedRelSubs = explicitMatch
        ? [explicitMatch]
        : religionSubjects.filter(s =>
            doesStudentMatchReligionSubject(student, s, masterReligions)
          );
      const chosenRelSub = matchedRelSubs[0] || religionSubjects[0];
      filtered = filtered.filter(s => !isReligionSubject(s) || s === chosenRelSub);
    } else if (religionSubjects.length > 1) {
      const relWithResult = examResultsForStudent?.length
        ? religionSubjects.find(rs => {
            const rsCode = getSubCode(rs);
            return examResultsForStudent.some(
              r =>
                r.subjectId === rs.id ||
                (rsCode &&
                  (r.subjectId === rsCode ||
                    (r as any).subjectCode === rsCode ||
                    String(r.subjectId || '').endsWith(`_${rsCode}`)))
            );
          })
        : undefined;
      const chosenRelSub = relWithResult || religionSubjects[0];
      filtered = filtered.filter(s => !isReligionSubject(s) || s === chosenRelSub);
    }
  }

  const matchesResultSubject = (r: ExamResult, sub: any) => {
    const code = getSubCode(sub);
    return (
      r.subjectId === sub.id ||
      Boolean(
        code &&
          (r.subjectId === code ||
            (r as any).subjectCode === code ||
            String(r.subjectId || '').endsWith(`_${code}`))
      )
    );
  };

  const hasEnteredMarkFor = (sub: any) =>
    Boolean(
      examResultsForStudent?.some(
        r =>
          matchesResultSubject(r, sub) &&
          ((r.cqMarksObtained ?? r.cq ?? 0) > 0 ||
            (r.mcqMarksObtained ?? r.mcq ?? 0) > 0 ||
            (r.practicalMarksObtained ?? r.practical ?? 0) > 0 ||
            (r.continuousMarksObtained ?? r.continuous ?? 0) > 0 ||
            (r.cwMarksObtained ?? r.cw ?? 0) > 0 ||
            (r.ctMarksObtained ?? r.ct ?? 0) > 0 ||
            r.isAbsent ||
            r.isWithheld)
      )
    );

  // 2b. Resolve Alternative Compulsory Choice Pairs & Elective Group Selections
  //     (e.g. Science: Biology 138 vs Higher Math 126; Humanities: Economics 141 vs Civics 140; HSC electives)
  const explicitElectives = new Set((sel?.electiveSubjectCodes || []).map(c => String(c).trim()).filter(Boolean));
  const explicitFourthCode = String(
    sel?.fourthSubjectCode ||
      (student as any)?.optionalSubjectId ||
      (student as any)?.fourthSubjectCode ||
      (student as any)?.optionalSubjectCode ||
      ''
  ).trim();

  const MUTUAL_EXCLUSION_PAIRS: [string, string][] = [
    ['138', '126'], // Biology vs Higher Mathematics (Secondary Science)
    ['141', '140'], // Economics vs Civics & Citizenship (Secondary Humanities)
  ];

  if (student) {
    for (const [codeA, codeB] of MUTUAL_EXCLUSION_PAIRS) {
      const compA = filtered.find(s => !(s.isOptional || s.subjectType === 'optional_4th') && getSubCode(s) === codeA);
      const compB = filtered.find(s => !(s.isOptional || s.subjectType === 'optional_4th') && getSubCode(s) === codeB);
      const optA = filtered.find(s => (s.isOptional || s.subjectType === 'optional_4th') && getSubCode(s) === codeA);
      const optB = filtered.find(s => (s.isOptional || s.subjectType === 'optional_4th') && getSubCode(s) === codeB);

      if (compA && compB) {
        let keepCode: string = codeA;
        if (explicitElectives.has(codeA) && !explicitElectives.has(codeB)) keepCode = codeA;
        else if (explicitElectives.has(codeB) && !explicitElectives.has(codeA)) keepCode = codeB;
        else if (explicitFourthCode === codeA) keepCode = codeB;
        else if (explicitFourthCode === codeB) keepCode = codeA;
        else if (hasEnteredMarkFor(compA) && !hasEnteredMarkFor(compB)) keepCode = codeA;
        else if (hasEnteredMarkFor(compB) && !hasEnteredMarkFor(compA)) keepCode = codeB;

        const dropCode = keepCode === codeA ? codeB : codeA;
        filtered = filtered.filter(
          s => (s.isOptional || s.subjectType === 'optional_4th') || getSubCode(s) !== dropCode
        );
      } else if (compA && optB && explicitElectives.has(codeB) && !explicitElectives.has(codeA)) {
        // Student explicitly chose codeB (e.g. 126 Higher Math) as compulsory alternative over codeA (e.g. 138 Biology)
        filtered = filtered.filter(s => s !== compA);
        filtered.push({ ...optB, isOptional: false, subjectType: 'group_compulsory' } as T);
      } else if (compB && optA && explicitElectives.has(codeA) && !explicitElectives.has(codeB)) {
        filtered = filtered.filter(s => s !== compB);
        filtered.push({ ...optA, isOptional: false, subjectType: 'group_compulsory' } as T);
      }
    }

    // Filter elective_group subjects (e.g. HSC Humanities / Specialized electives) when student has explicit selections
    const electiveGroupSubs = filtered.filter(
      s => s.subjectType === 'elective_group' && !s.isOptional
    );
    if (electiveGroupSubs.length > 0 && explicitElectives.size > 0) {
      const selectedWithPairs = new Set<string>(explicitElectives);
      electiveGroupSubs.forEach(s => {
        const c = getSubCode(s);
        const paired = String((s as any).pairedSubjectCode || s.combinedWithSubjectCode || '').trim();
        if (selectedWithPairs.has(c) && paired) selectedWithPairs.add(paired);
      });
      filtered = filtered.filter(
        s =>
          s.subjectType !== 'elective_group' ||
          s.isOptional ||
          selectedWithPairs.has(getSubCode(s)) ||
          selectedWithPairs.has(String(s.id || ''))
      );
    }
  }

  // Track compulsory/group subject codes selected for this student to enforce 4th-subject non-duplication
  const compulsoryCodes = new Set(
    filtered
      .filter(s => !(s.isOptional || s.subjectType === 'optional_4th'))
      .map(s => getSubCode(s))
      .filter(Boolean)
  );

  // 3. Filter Optional (4th) Subjects when multiple optional subjects exist in the cohort
  const optionalSubjects = filtered.filter(
    s => s.isOptional || s.subjectType === 'optional_4th'
  );
  if (optionalSubjects.length > 0) {
    // Exclude any 4th-subject candidate that duplicates an already-selected compulsory subject
    const nonDuplicateOptionals = optionalSubjects.filter(opt => !compulsoryCodes.has(getSubCode(opt)));
    const candidateOptionals = nonDuplicateOptionals.length > 0 ? nonDuplicateOptionals : optionalSubjects;

    if (optionalSubjects.length > 1 || nonDuplicateOptionals.length !== optionalSubjects.length) {
      const matchedStudentOpt = explicitFourthCode
        ? candidateOptionals.find(
            opt =>
              opt.id === explicitFourthCode ||
              getSubCode(opt) === explicitFourthCode
          )
        : undefined;

      if (matchedStudentOpt) {
        filtered = filtered.filter(
          s => !(s.isOptional || s.subjectType === 'optional_4th') || s === matchedStudentOpt
        );
      } else if (examResultsForStudent && examResultsForStudent.length > 0) {
        const enteredOptionals = candidateOptionals.filter(opt => hasEnteredMarkFor(opt));
        const chosenOptional = enteredOptionals.length > 0 ? [enteredOptionals[0]] : [candidateOptionals[0]];
        filtered = filtered.filter(
          s => !(s.isOptional || s.subjectType === 'optional_4th') || chosenOptional.includes(s)
        );
      } else if (student) {
        const chosenOptional = candidateOptionals[0];
        filtered = filtered.filter(
          s => !(s.isOptional || s.subjectType === 'optional_4th') || s === chosenOptional
        );
      }
    }
  }

  // 4. Filter Class 6-8 Continuous Elective Subjects (continuous_elective_6_8) when multiple exist
  const continuousElectives = filtered.filter(
    s => s.electiveGroupId === 'continuous_elective_6_8'
  );
  if (continuousElectives.length > 1) {
    const explicitCaCode = String(sel?.continuousAssessmentCode || '').trim();
    const matchedExplicitCa = explicitCaCode
      ? continuousElectives.find(ce => getSubCode(ce) === explicitCaCode || ce.id === explicitCaCode)
      : undefined;

    if (matchedExplicitCa) {
      filtered = filtered.filter(
        s => s.electiveGroupId !== 'continuous_elective_6_8' || s === matchedExplicitCa
      );
    } else if (continuousElectives.length > 2) {
      const enteredContElectives = examResultsForStudent?.length
        ? continuousElectives.filter(ce => hasEnteredMarkFor(ce))
        : [];
      const chosenContElectives =
        enteredContElectives.length > 0
          ? enteredContElectives
          : continuousElectives.filter(ce => ['134', '148'].includes(getSubCode(ce)));
      const finalContElectives =
        chosenContElectives.length > 0 ? chosenContElectives : continuousElectives.slice(0, 2);
      filtered = filtered.filter(
        s => s.electiveGroupId !== 'continuous_elective_6_8' || finalContElectives.includes(s)
      );
    }
  }

  // 5. Final canonical deduplication by subjectCode / id so a student never gets duplicate subjects
  const seenCodes = new Set<string>();
  filtered = filtered.filter(s => {
    const key = String(s.subjectCode || s.code || s.id || '').trim().toLowerCase();
    if (!key) return true;
    if (seenCodes.has(key)) return false;
    seenCodes.add(key);
    return true;
  });

  return filtered;
}

/**
 * Resolves Principal / Headmaster signature relationally from staff[] first, falling back to institution.headmasterSignature
 */
export function getPrincipalSignature(
  staff?: StaffMember[],
  institution?: Institution | null
): string | undefined {
  const headTeacher = (staff || []).find(
    s =>
      s.designationId === 'des_head_teacher' ||
      s.designation === 'Head Teacher' ||
      s.designationBn === 'প্রধান শিক্ষক' ||
      s.designation === 'Principal' ||
      s.designationBn === 'অধ্যক্ষ'
  );
  return headTeacher?.signaturePhoto || institution?.headmasterSignature;
}


