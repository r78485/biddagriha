import {
  AcademicClass,
  AcademicGroup,
  AcademicWingId,
  CurriculumDefinition,
  CurriculumSubjectMapping,
  MasterSubject,
  SubjectCategoryType,
  SubjectItem,
} from '../types';
import { InstitutionProfileDefinition } from '../constants/institutionProfiles';
import {
  ALL_CURRICULUM_DEFINITIONS,
  COMPLETE_MASTER_SUBJECT_DIRECTORY,
  DAKHIL_CLASS_6_8_CA_CODES,
  DAKHIL_FOURTH_SUBJECT_CODES,
  RELIGION_VARIANT_SUBJECT_CODES,
  SECONDARY_CLASS_6_8_CA_CODES,
  SECONDARY_FOURTH_SUBJECT_CODES,
  SPECIALIZED_HSC_GROUPS,
  SpecializedHscGroupId,
} from '../data/curriculumCatalogMaster';
import { defaultCurriculumMappings, deduplicateCurriculumMappings, computeCanonicalCurriculumMappingKey } from '../data/defaultCurriculumData';
import { findClass, linkSubjectIds } from '../utils/academicRelations';
import { resolveEffectiveLevels } from './masterActivationService';

function projectMappingsToSubjects(
  mappings: CurriculumSubjectMapping[],
  classes?: AcademicClass[],
  groups?: AcademicGroup[]
): SubjectItem[] {
  return mappings.map((m) =>
    linkSubjectIds(
      {
        id: m.id,
        code: m.subjectCode,
        name: m.name,
        nameBn: m.nameBn,
        shortName: m.shortName,
        shortNameBn: m.shortNameBn,
        classId: m.classId,
        className: m.className,
        groupId: m.groupId,
        fullMarks: m.fullMarks,
        passMarks: m.passMarks,
        cqMarks: m.cqMarks,
        cqPassMarks: m.cqPassMarks,
        mcqMarks: m.mcqMarks,
        mcqPassMarks: m.mcqPassMarks,
        practicalMarks: m.practicalMarks,
        practicalPassMarks: m.practicalPassMarks,
        continuousMarks: m.continuousMarks,
        weeklyPeriods: m.weeklyPeriods,
        subjectType: m.subjectType,
        electiveGroupId: m.electiveGroupId,
        isOptional: m.isOptional || m.subjectType === 'optional_4th',
        isActive: true,
        groupName: m.groupName,
        passLogic: m.passLogic || 'individual_separator',
        cqMcqPassType: m.cqMcqPassType || (m.passLogic === 'individual_separator' ? 'separate' : 'combined'),
        paperPassType: m.paperPassType || (m.combinedWithSubjectCode || m.combinedWithCode ? 'combined' : undefined),
        combinedWithSubjectCode: m.combinedWithSubjectCode || m.combinedWithCode,
        combinedWithCode: m.combinedWithCode || m.combinedWithSubjectCode,
        combinedTotalMarks: m.combinedTotalMarks,
        combinedPassMarks: m.combinedPassMarks,
        combinedCqTotal: m.combinedCqTotal,
        combinedCqPass: m.combinedCqPass,
        grossPassNoteBn: m.grossPassNoteBn,
      },
      { classes, groups }
    )
  );
}

const MASTER_BY_ID = new Map<string, MasterSubject>(
  COMPLETE_MASTER_SUBJECT_DIRECTORY.map((s) => [s.id, s])
);

function buildMapping(params: {
  curriculumId: string;
  className: string;
  groupName?: string;
  subjectId: string;
  subjectType: SubjectCategoryType;
  electiveGroupId?: string;
  electiveGroupNameBn?: string;
  isOptional?: boolean;
  displayOrder: number;
}): CurriculumSubjectMapping | null {
  const sub = MASTER_BY_ID.get(params.subjectId);
  if (!sub) return null;

  const groupSlug = (params.groupName || 'common').toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const classSlug = params.className.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const fullMarks = sub.defaultFullMarks ?? 100;
  const passMarks = Math.round(fullMarks * 0.33);

  return {
    id: `csm_${params.curriculumId}_${classSlug}_${groupSlug}_${sub.code.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    curriculumId: params.curriculumId,
    className: params.className,
    groupName: params.groupName || 'Common',
    subjectCode: sub.code,
    code: sub.code,
    name: sub.name,
    nameBn: sub.nameBn,
    shortName: sub.shortName,
    shortNameBn: sub.shortNameBn,
    fullMarks,
    passMarks,
    cqMarks: sub.defaultCqMarks,
    mcqMarks: sub.defaultMcqMarks,
    practicalMarks: sub.defaultPracticalMarks,
    continuousMarks: sub.isContinuousAssessmentOnly ? fullMarks : sub.defaultContinuousMarks,
    passLogic: sub.isContinuousAssessmentOnly ? 'continuous_non_gpa' : 'overall_simple',
    hasSecondPaper: sub.hasSecondPaper,
    pairedSubjectCode: sub.pairedSubjectCode,
    subjectType: params.subjectType,
    category: params.subjectType,
    electiveGroupId: params.electiveGroupId,
    electiveGroupNameBn: params.electiveGroupNameBn,
    isOptional: params.isOptional ?? params.subjectType === 'optional_4th',
    displayOrder: params.displayOrder,
  };
}

function generatePrimaryMappings(): CurriculumSubjectMapping[] {
  const out: CurriculumSubjectMapping[] = [];
  const c12Ids = [
    'msub_pri_bangla',
    'msub_pri_english',
    'msub_pri_math',
    'msub_pri_soc_sci',
    'msub_pri_religion',
    'msub_pri_art',
    'msub_pri_health',
  ];
  const c35Ids = [
    'msub_pri_bangla',
    'msub_pri_english',
    'msub_pri_math',
    'msub_pri_bgs',
    'msub_pri_science',
    'msub_pri_religion',
    'msub_pri_art',
    'msub_pri_health',
  ];

  for (const cls of ['Class 1', 'Class 2']) {
    c12Ids.forEach((sid, idx) => {
      const sub = MASTER_BY_ID.get(sid);
      const m = buildMapping({
        curriculumId: 'curr_nctb_primary',
        className: cls,
        subjectId: sid,
        subjectType: sub?.category === 'continuous_assessment' ? 'continuous_assessment' : sub?.category === 'religion' ? 'religion' : 'compulsory',
        displayOrder: idx + 1,
      });
      if (m) out.push(m);
    });
  }

  for (const cls of ['Class 3', 'Class 4', 'Class 5']) {
    c35Ids.forEach((sid, idx) => {
      const sub = MASTER_BY_ID.get(sid);
      const m = buildMapping({
        curriculumId: 'curr_nctb_primary',
        className: cls,
        subjectId: sid,
        subjectType: sub?.category === 'continuous_assessment' ? 'continuous_assessment' : sub?.category === 'religion' ? 'religion' : 'compulsory',
        displayOrder: idx + 1,
      });
      if (m) out.push(m);
    });
  }

  // Note: Pre-Primary, Play, Nursery, KG are intentionally NOT seeded with official NCTB mappings
  // so institutions define their own pre-primary subjects separately.
  return out;
}

function generateHscMappings(approvedSpecializedGroups: SpecializedHscGroupId[] = []): CurriculumSubjectMapping[] {
  const out: CurriculumSubjectMapping[] = [];
  const classes = ['Class 11 (HSC 1st Year)', 'Class 12 (HSC 2nd Year)'];

  const commonIds = ['msub_hsc_101', 'msub_hsc_102', 'msub_hsc_107', 'msub_hsc_108', 'msub_hsc_275'];
  const scienceIds = ['msub_hsc_174', 'msub_hsc_175', 'msub_hsc_176', 'msub_hsc_177', 'msub_hsc_178', 'msub_hsc_179', 'msub_hsc_265', 'msub_hsc_266'];
  const humanitiesIds = [
    'msub_hsc_304', 'msub_hsc_305', 'msub_hsc_267', 'msub_hsc_268',
    'msub_hsc_269', 'msub_hsc_270', 'msub_hsc_109', 'msub_hsc_110',
    'msub_hsc_117', 'msub_hsc_118', 'msub_hsc_271', 'msub_hsc_272',
    'msub_hsc_121', 'msub_hsc_122', 'msub_hsc_125', 'msub_hsc_126',
    'msub_hsc_123', 'msub_hsc_124', 'msub_hsc_249', 'msub_hsc_250',
  ];
  const businessIds = ['msub_hsc_253', 'msub_hsc_254', 'msub_hsc_277', 'msub_hsc_278', 'msub_hsc_292', 'msub_hsc_293', 'msub_hsc_286', 'msub_hsc_287'];
  const electiveIds = ['msub_hsc_239', 'msub_hsc_240', 'msub_hsc_129', 'msub_hsc_130', 'msub_hsc_273', 'msub_hsc_274'];

  for (const cls of classes) {
    commonIds.forEach((sid, idx) => {
      const m = buildMapping({ curriculumId: 'curr_nctb_hsc', className: cls, groupName: 'Common', subjectId: sid, subjectType: 'compulsory', displayOrder: idx + 1 });
      if (m) out.push(m);
    });
    scienceIds.forEach((sid, idx) => {
      const m = buildMapping({ curriculumId: 'curr_nctb_hsc', className: cls, groupName: 'Science', subjectId: sid, subjectType: 'group_compulsory', displayOrder: 20 + idx });
      if (m) out.push(m);
    });
    humanitiesIds.forEach((sid, idx) => {
      const m = buildMapping({
        curriculumId: 'curr_nctb_hsc',
        className: cls,
        groupName: 'Humanities',
        subjectId: sid,
        subjectType: 'elective_group',
        electiveGroupId: 'hsc_humanities_electives',
        electiveGroupNameBn: 'মানবিক বিভাগীয় ঐচ্ছিক তালিকা',
        displayOrder: 40 + idx,
      });
      if (m) out.push(m);
    });
    businessIds.forEach((sid, idx) => {
      const m = buildMapping({ curriculumId: 'curr_nctb_hsc', className: cls, groupName: 'Business Studies', subjectId: sid, subjectType: 'group_compulsory', displayOrder: 70 + idx });
      if (m) out.push(m);
    });
    electiveIds.forEach((sid, idx) => {
      const m = buildMapping({
        curriculumId: 'curr_nctb_hsc',
        className: cls,
        groupName: 'Common',
        subjectId: sid,
        subjectType: 'optional_4th',
        electiveGroupId: 'hsc_additional_electives',
        electiveGroupNameBn: 'অতিরিক্ত ঐচ্ছিক বিষয়',
        isOptional: true,
        displayOrder: 90 + idx,
      });
      if (m) out.push(m);
    });

    // Activate specialized HSC groups ONLY when institutionally approved
    for (const specKey of approvedSpecializedGroups) {
      const spec = SPECIALIZED_HSC_GROUPS[specKey];
      if (!spec) continue;
      spec.subjectIds.forEach((sid, idx) => {
        const m = buildMapping({
          curriculumId: 'curr_nctb_hsc',
          className: cls,
          groupName: spec.nameEn,
          subjectId: sid,
          subjectType: 'elective_group',
          electiveGroupId: `hsc_specialized_${specKey}`,
          electiveGroupNameBn: spec.nameBn,
          displayOrder: 120 + idx,
        });
        if (m) out.push(m);
      });
    }
  }

  return out;
}

function generateEbtedayeeMappings(): CurriculumSubjectMapping[] {
  const out: CurriculumSubjectMapping[] = [];
  const c12 = ['msub_ebt_quran', 'msub_ebt_arabic', 'msub_ebt_aqaid', 'msub_ebt_bangla', 'msub_ebt_english', 'msub_ebt_math'];
  const c34 = [...c12, 'msub_ebt_bgs', 'msub_ebt_science'];
  // Class 5 replaces single Arabic with Arabic 1st Paper + Arabic 2nd Paper
  const c5 = ['msub_ebt_quran', 'msub_ebt_arabic_1', 'msub_ebt_arabic_2', 'msub_ebt_aqaid', 'msub_ebt_bangla', 'msub_ebt_english', 'msub_ebt_math', 'msub_ebt_bgs', 'msub_ebt_science'];

  for (const cls of ['Ebtedayee 1', 'Ebtedayee 2']) {
    c12.forEach((sid, idx) => {
      const m = buildMapping({ curriculumId: 'curr_bmeb_ebtedayee', className: cls, subjectId: sid, subjectType: 'compulsory', displayOrder: idx + 1 });
      if (m) out.push(m);
    });
  }
  for (const cls of ['Ebtedayee 3', 'Ebtedayee 4']) {
    c34.forEach((sid, idx) => {
      const m = buildMapping({ curriculumId: 'curr_bmeb_ebtedayee', className: cls, subjectId: sid, subjectType: 'compulsory', displayOrder: idx + 1 });
      if (m) out.push(m);
    });
  }
  c5.forEach((sid, idx) => {
    const m = buildMapping({ curriculumId: 'curr_bmeb_ebtedayee', className: 'Ebtedayee 5', subjectId: sid, subjectType: 'compulsory', displayOrder: idx + 1 });
    if (m) out.push(m);
  });

  return out;
}

function generateDakhilSupplementalMappings(): CurriculumSubjectMapping[] {
  const out: CurriculumSubjectMapping[] = [];
  // Supplement existing curr_bmeb_dakhil with Mujabbid & Hifzul Quran groups for Dakhil 9-10
  for (const cls of ['Dakhil 9', 'Dakhil 10']) {
    const mujabbid = ['msub_dak_qiraat', 'msub_210', 'msub_154', 'msub_156'];
    mujabbid.forEach((sid, idx) => {
      const m = buildMapping({ curriculumId: 'curr_bmeb_dakhil', className: cls, groupName: 'Mujabbid', subjectId: sid, subjectType: 'group_compulsory', displayOrder: 40 + idx });
      if (m) out.push(m);
    });
    const hifzul = ['msub_212', 'msub_dak_hifz', 'msub_154', 'msub_156'];
    hifzul.forEach((sid, idx) => {
      const m = buildMapping({ curriculumId: 'curr_bmeb_dakhil', className: cls, groupName: 'Hifzul Quran', subjectId: sid, subjectType: 'group_compulsory', displayOrder: 50 + idx });
      if (m) out.push(m);
    });
  }
  return out;
}

function generateAlimMappings(): CurriculumSubjectMapping[] {
  const out: CurriculumSubjectMapping[] = [];
  const classes = ['Alim 1st Year', 'Alim 2nd Year'];

  const generalIds = [
    'msub_alm_quran', 'msub_alm_hadith', 'msub_alm_fiqh_1', 'msub_alm_fiqh_2',
    'msub_alm_arabic_1', 'msub_alm_arabic_2', 'msub_alm_ihist', 'msub_alm_balagat',
    'msub_hsc_101', 'msub_hsc_102', 'msub_hsc_107', 'msub_hsc_108', 'msub_hsc_275',
  ];
  const electiveIds = ['msub_hsc_109', 'msub_hsc_110', 'msub_hsc_269', 'msub_hsc_270', 'msub_alm_urdu', 'msub_alm_persian'];
  const scienceIds = [
    'msub_alm_quran', 'msub_alm_hadith', 'msub_alm_fiqh_1', 'msub_alm_arabic_single',
    'msub_hsc_101', 'msub_hsc_102', 'msub_hsc_107', 'msub_hsc_108', 'msub_hsc_275',
    'msub_hsc_174', 'msub_hsc_175', 'msub_hsc_176', 'msub_hsc_177',
    'msub_hsc_178', 'msub_hsc_179', 'msub_hsc_265', 'msub_hsc_266',
  ];
  const mujabbidMahirIds = [
    'msub_alm_quran', 'msub_alm_hadith', 'msub_alm_fiqh_1', 'msub_alm_arabic_single',
    'msub_alm_tajvid_1', 'msub_alm_tajvid_2', 'msub_alm_tartil', 'msub_alm_hadr',
    'msub_hsc_101', 'msub_hsc_102', 'msub_hsc_107', 'msub_hsc_108', 'msub_hsc_275',
  ];

  for (const cls of classes) {
    generalIds.forEach((sid, idx) => {
      const m = buildMapping({ curriculumId: 'curr_bmeb_alim', className: cls, groupName: 'General', subjectId: sid, subjectType: 'compulsory', displayOrder: idx + 1 });
      if (m) out.push(m);
    });
    electiveIds.forEach((sid, idx) => {
      const m = buildMapping({
        curriculumId: 'curr_bmeb_alim',
        className: cls,
        groupName: 'General',
        subjectId: sid,
        subjectType: 'optional_4th',
        electiveGroupId: 'alim_electives',
        electiveGroupNameBn: 'আলিম ঐচ্ছিক বিষয়',
        isOptional: true,
        displayOrder: 30 + idx,
      });
      if (m) out.push(m);
    });
    scienceIds.forEach((sid, idx) => {
      const m = buildMapping({ curriculumId: 'curr_bmeb_alim', className: cls, groupName: 'Science', subjectId: sid, subjectType: 'group_compulsory', displayOrder: 50 + idx });
      if (m) out.push(m);
    });
    mujabbidMahirIds.forEach((sid, idx) => {
      const m = buildMapping({ curriculumId: 'curr_bmeb_alim', className: cls, groupName: 'Mujabbid Mahir', subjectId: sid, subjectType: 'group_compulsory', displayOrder: 80 + idx });
      if (m) out.push(m);
    });
  }

  return out;
}

/**
 * Resolves the ordered list of active Curriculum IDs for an Institution Profile & its Academic Wings.
 * School & College reuses Primary (if enabled), Secondary, and Higher Secondary without duplicating subjects.
 */
export function resolveActiveCurriculumIdsForProfile(
  profile: InstitutionProfileDefinition,
  wings?: AcademicWingId[]
): string[] {
  const levels = resolveEffectiveLevels(profile, wings);
  const ids = new Set<string>();

  if (levels.includes('primary')) ids.add('curr_nctb_primary');
  if (levels.includes('junior_secondary') || levels.includes('secondary')) ids.add('curr_nctb_2012');
  if (levels.includes('higher_secondary') || levels.includes('degree_pass')) ids.add('curr_nctb_hsc');
  if (levels.includes('ebtedayee')) ids.add('curr_bmeb_ebtedayee');
  if (levels.includes('dakhil')) ids.add('curr_bmeb_dakhil');
  if (levels.includes('alim')) ids.add('curr_bmeb_alim');
  if ((wings || profile.defaultWings || []).includes('vocational_wing')) ids.add('curr_bteb_voc');

  if (ids.size === 0) ids.add('curr_nctb_2012');
  return Array.from(ids);
}

/**
 * Automatic, Idempotent, Assessment-Policy-Preserving Curriculum Activation.
 *
 * CRITICAL GUARANTEE:
 * - Never overwrites or resets existing `fullMarks`, `passMarks`, `cqMarks`, `mcqMarks`,
 *   `practicalMarks`, `continuousMarks`, `passLogic`, or `assessmentConfigVersion` on existing mappings.
 * - Never duplicates subject records (stable IDs across Primary, Secondary, HSC, School & College, Madrasah).
 * - Preserves all custom institution-defined subjects (including Pre-Primary / Play / Nursery / KG).
 */
export function buildAutomaticCurriculumActivation(params: {
  profile: InstitutionProfileDefinition;
  wings?: AcademicWingId[];
  approvedSpecializedGroups?: SpecializedHscGroupId[];
  academicClasses: AcademicClass[];
  academicGroups: AcademicGroup[];
  existingCurriculums: CurriculumDefinition[];
  existingMasterSubjects: MasterSubject[];
  existingMappings: CurriculumSubjectMapping[];
  deletedTombstones?: Set<string>;
}): {
  activeCurriculumIds: string[];
  curriculums: CurriculumDefinition[];
  masterSubjects: MasterSubject[];
  curriculumMappings: CurriculumSubjectMapping[];
  subjects: SubjectItem[];
} {
  const {
    profile,
    wings,
    approvedSpecializedGroups = [],
    academicClasses,
    academicGroups,
    existingCurriculums,
    existingMasterSubjects,
    existingMappings,
  } = params;

  const activeCurriculumIds = resolveActiveCurriculumIdsForProfile(profile, wings);
  const primaryDefaultId = activeCurriculumIds[0];

  // 1. Merge CurriculumDefinitions idempotently (preserving user edits)
  const currMap = new Map<string, CurriculumDefinition>();
  for (const c of existingCurriculums || []) currMap.set(c.id, c);
  for (const def of ALL_CURRICULUM_DEFINITIONS) {
    if (!currMap.has(def.id)) currMap.set(def.id, def);
  }
  const curriculums = Array.from(currMap.values()).map((c) => ({
    ...c,
    isDefault: c.id === primaryDefaultId,
    isActive: activeCurriculumIds.includes(c.id) || c.isActive,
  }));

  // 2. Merge MasterSubject Directory idempotently (preserving existing/custom records & zero duplication)
  const masterMap = new Map<string, MasterSubject>();
  for (const s of existingMasterSubjects || []) {
    masterMap.set(s.id, s);
  }
  for (const verified of COMPLETE_MASTER_SUBJECT_DIRECTORY) {
    if (!masterMap.has(verified.id)) {
      masterMap.set(verified.id, verified);
    }
  }
  const masterSubjects = Array.from(masterMap.values());

  // 3. Collect target predefined mappings for active curricula
  const generated: CurriculumSubjectMapping[] = [];
  if (activeCurriculumIds.includes('curr_nctb_primary')) {
    generated.push(...generatePrimaryMappings());
  }
  if (activeCurriculumIds.includes('curr_nctb_2012')) {
    generated.push(...defaultCurriculumMappings.filter((m) => m.curriculumId === 'curr_nctb_2012'));
    // Ensure 158 Basic Trade is available in Class 9-10 4th-subject directory
    for (const cls of ['Nine', 'Ten']) {
      const m158 = buildMapping({
        curriculumId: 'curr_nctb_2012',
        className: cls,
        groupName: 'Common',
        subjectId: 'msub_158',
        subjectType: 'optional_4th',
        electiveGroupId: 'sec_fourth_subject',
        electiveGroupNameBn: 'চতুর্থ বিষয় তালিকা',
        isOptional: true,
        displayOrder: 58,
      });
      if (m158) generated.push(m158);
    }
  }
  if (activeCurriculumIds.includes('curr_nctb_hsc')) {
    generated.push(...generateHscMappings(approvedSpecializedGroups));
  }
  if (activeCurriculumIds.includes('curr_bmeb_ebtedayee')) {
    generated.push(...generateEbtedayeeMappings());
  }
  if (activeCurriculumIds.includes('curr_bmeb_dakhil')) {
    generated.push(...defaultCurriculumMappings.filter((m) => m.curriculumId === 'curr_bmeb_dakhil'));
    generated.push(...generateDakhilSupplementalMappings());
  }
  if (activeCurriculumIds.includes('curr_bmeb_alim')) {
    generated.push(...generateAlimMappings());
  }

  // 4. Bind canonical classId + className from academicClasses & non-destructively merge
  //    (existing mappings ALWAYS win so customized assessment policy & marks distribution are preserved!)
  const bindCanonicalClass = (m: CurriculumSubjectMapping): CurriculumSubjectMapping => {
    if (!academicClasses || academicClasses.length === 0) return m;
    const matched =
      (m.classId ? findClass(m.classId, academicClasses) : undefined) ||
      (m.className ? findClass(m.className, academicClasses) : undefined);
    if (!matched) return m;
    if (m.classId === matched.id && m.className === matched.name) return m;
    return {
      ...m,
      classId: matched.id,
      className: matched.name,
    };
  };

  const normGroup = (g?: string) => {
    const t = (g || '').trim().toLowerCase();
    return !t || t === 'common' || t === 'general' ? 'common' : t;
  };

  const keyOf = (m: CurriculumSubjectMapping) =>
    `${m.curriculumId}::${(m.classId || m.className || '').trim().toLowerCase()}::${normGroup(m.groupName)}::${(m.subjectCode || m.code || '').trim().toLowerCase()}`;

  const existingKeys = new Set<string>();
  const mergedMappings: CurriculumSubjectMapping[] = [];
  const tombstones = params.deletedTombstones || new Set<string>();
  const isTombstoned = (m: CurriculumSubjectMapping): boolean => {
    if (tombstones.size === 0) return false;
    if (m.id && tombstones.has(m.id)) return true;
    const canon = computeCanonicalCurriculumMappingKey(m);
    return Boolean(canon && tombstones.has(canon));
  };

  for (const raw of existingMappings || []) {
    if (isTombstoned(raw)) continue;
    const bound = bindCanonicalClass(raw);
    const k = keyOf(bound);
    if (!existingKeys.has(k)) {
      existingKeys.add(k);
      mergedMappings.push(bound);
    }
  }
  for (const rawGen of generated) {
    const bound = bindCanonicalClass(rawGen);
    if (isTombstoned(bound) || isTombstoned(rawGen)) continue;
    const k = keyOf(bound);
    if (!existingKeys.has(k)) {
      existingKeys.add(k);
      mergedMappings.push(bound);
    }
  }

  const { deduplicated } = deduplicateCurriculumMappings(mergedMappings);

  // 5. Sync active curriculum mappings (isActive !== false) to relational `subjects[]` (Single Source of Truth for Exams/Results/Reports)
  const activeMappings = deduplicated.filter(
    (m) => activeCurriculumIds.includes(m.curriculumId) && m.isActive !== false
  );
  const subjects = projectMappingsToSubjects(activeMappings, academicClasses, academicGroups);

  return {
    activeCurriculumIds,
    curriculums,
    masterSubjects,
    curriculumMappings: deduplicated,
    subjects,
  };
}

/**
 * Validates student subject selection rules:
 * - Religion variants: assign at most 1 applicable religion per student (never require all 4)
 * - Class 6–8 CA subjects: select exactly 1 permitted continuous-assessment subject
 * - Group choice pairs: Biology vs Higher Math (Secondary Science / Alim Science), Economics vs Civics (Secondary Humanities)
 * - Fourth-subject non-duplication & directory eligibility
 * - Specialized HSC group approval check
 */
export function validateStudentSubjectSelection(params: {
  curriculumId: string;
  className: string;
  groupName?: string;
  selectedCompulsoryCodes: string[];
  selectedCaCodes?: string[];
  fourthSubjectCode?: string;
  approvedSpecializedGroups?: SpecializedHscGroupId[];
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const {
    curriculumId,
    className,
    groupName = 'Common',
    selectedCompulsoryCodes,
    selectedCaCodes = [],
    fourthSubjectCode,
    approvedSpecializedGroups = [],
  } = params;

  const compSet = new Set(selectedCompulsoryCodes);

  // 1. Religion variant rule (never require all 4; max 1 per student)
  const selectedReligions = selectedCompulsoryCodes.filter((c) =>
    (RELIGION_VARIANT_SUBJECT_CODES as readonly string[]).includes(c)
  );
  if (selectedReligions.length > 1) {
    errors.push('Only one religion subject variant (Islam/Hindu/Buddhist/Christian) may be assigned per student.');
  }

  // 2. Class 6-8 Continuous Assessment Select-1 rule
  const isClass6To8 = /Class [678]|Dakhil [678]/i.test(className);
  if (isClass6To8 && selectedCaCodes.length > 0) {
    if (selectedCaCodes.length > 1) {
      errors.push('Select only one continuous-assessment subject for Classes 6–8.');
    }
    const allowedCa: readonly string[] =
      curriculumId === 'curr_bmeb_dakhil' ? DAKHIL_CLASS_6_8_CA_CODES : SECONDARY_CLASS_6_8_CA_CODES;
    for (const ca of selectedCaCodes) {
      if (!allowedCa.includes(ca)) {
        errors.push(`Continuous-assessment subject code ${ca} is not permitted in ${curriculumId}.`);
      }
    }
  }

  // 3. Group choice-pair exclusivity (Secondary Science: 138 vs 126; Secondary Humanities: 141 vs 140)
  if (curriculumId === 'curr_nctb_2012' && /Science/i.test(groupName)) {
    if (compSet.has('138') && compSet.has('126')) {
      errors.push('Biology (138) and Higher Mathematics (126) cannot both be compulsory group subjects; assign one as 4th subject.');
    }
  }
  if (curriculumId === 'curr_nctb_2012' && /Humanities/i.test(groupName)) {
    if (compSet.has('141') && compSet.has('140')) {
      errors.push('Economics (141) and Civics & Citizenship (140) cannot both be compulsory group subjects; assign one as 4th subject.');
    }
  }

  // 4. Fourth-subject non-duplication & directory eligibility
  if (fourthSubjectCode) {
    if (compSet.has(fourthSubjectCode)) {
      errors.push(`Fourth subject (${fourthSubjectCode}) cannot duplicate an already selected compulsory/group subject.`);
    }
    if (curriculumId === 'curr_nctb_2012' && !(SECONDARY_FOURTH_SUBJECT_CODES as readonly string[]).includes(fourthSubjectCode)) {
      errors.push(`Subject code ${fourthSubjectCode} is not in the permitted Secondary fourth-subject directory.`);
    }
    if (curriculumId === 'curr_bmeb_dakhil' && !(DAKHIL_FOURTH_SUBJECT_CODES as readonly string[]).includes(fourthSubjectCode)) {
      errors.push(`Subject code ${fourthSubjectCode} is not in the permitted Dakhil fourth-subject directory.`);
    }
  }

  // 5. Specialized HSC group approval check
  if (curriculumId === 'curr_nctb_hsc') {
    const normalizedGroup = groupName.toLowerCase();
    const specMap: [string, SpecializedHscGroupId][] = [
      ['islamic', 'islamic_studies'],
      ['home science', 'home_science'],
      ['music', 'music'],
    ];
    for (const [token, specId] of specMap) {
      if (normalizedGroup.includes(token) && !approvedSpecializedGroups.includes(specId)) {
        errors.push(`Specialized HSC group "${groupName}" requires institutional approval before activation.`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

// ============================================================================
// CANONICAL SINGLE-ACTIVE CONTINUOUS ASSESSMENT (CA) LIFECYCLE ENGINE
// ============================================================================

export function isCaSubjectMapping(m: Pick<CurriculumSubjectMapping, 'subjectType' | 'passLogic' | 'category' | 'electiveGroupId'>): boolean {
  return (
    m.subjectType === 'continuous_assessment' ||
    m.passLogic === 'continuous_non_gpa' ||
    m.category === 'continuous_assessment' ||
    m.electiveGroupId === 'continuous_elective_6_8'
  );
}

/**
 * Determines whether a (curriculum, class) supports class-wise Single-Active Continuous Assessment
 * subject selection from the Master Subject Directory.
 */
export function isClassEligibleForSingleCaSelection(
  curriculumId: string,
  className: string,
  classId?: string
): boolean {
  const token = `${classId || ''} ${className || ''}`.toLowerCase();
  const isClass6To8 =
    /cls_(six|seven|eight|6|7|8|dak_6|dak_7|dak_8)\b/i.test(token) ||
    /\b(class\s*[678]|dakhil\s*[678]|six|seven|eight)\b/i.test(token) ||
    /(ষষ্ঠ|সপ্তম|অষ্টম|৬ষ্ঠ|৭ম|৮ম)/.test(token);

  if (curriculumId === 'curr_nctb_2012' || curriculumId === 'curr_bmeb_dakhil') {
    return isClass6To8;
  }
  return false;
}

/**
 * Dynamically resolves eligible Continuous Assessment master subjects for a given
 * curriculum and class from the Master Subject Directory (zero hardcoded UI lists).
 */
export function getEligibleMasterCaSubjects(params: {
  curriculumId: string;
  className: string;
  classId?: string;
  masterSubjects: MasterSubject[];
}): MasterSubject[] {
  const { curriculumId, className, classId, masterSubjects } = params;
  const source = (masterSubjects && masterSubjects.length > 0)
    ? masterSubjects
    : COMPLETE_MASTER_SUBJECT_DIRECTORY;

  if (!isClassEligibleForSingleCaSelection(curriculumId, className, classId)) {
    return [];
  }

  const allowedCodes: readonly string[] =
    curriculumId === 'curr_bmeb_dakhil'
      ? DAKHIL_CLASS_6_8_CA_CODES
      : SECONDARY_CLASS_6_8_CA_CODES;

  const byCode = new Map<string, MasterSubject>();
  for (const ms of source) {
    if (ms.isActive === false) continue;
    const code = String(ms.code || '').trim();
    if (!code) continue;
    if (allowedCodes.includes(code) || ms.category === 'continuous_assessment') {
      if (allowedCodes.includes(code)) {
        byCode.set(code, ms);
      }
    }
  }

  // Fallback to canonical master catalog for any permitted code not yet present in store masterSubjects
  for (const code of allowedCodes) {
    if (!byCode.has(code)) {
      const def = COMPLETE_MASTER_SUBJECT_DIRECTORY.find(m => m.code === code);
      if (def) byCode.set(code, def);
    }
  }

  return allowedCodes
    .map(code => byCode.get(code))
    .filter((m): m is MasterSubject => Boolean(m));
}

export interface ClassCaAuditState {
  eligible: boolean;
  status: 'not_applicable' | 'none' | 'single' | 'multiple';
  activeCaMappings: CurriculumSubjectMapping[];
  inactiveCaMappings: CurriculumSubjectMapping[];
}

/**
 * Audits a class's current CA assignment state.
 * For upgraded installations with 2+ active CA mappings, returns `status: 'multiple'`
 * so the UI requires explicit user selection instead of silently picking one.
 */
export function auditClassCaSelectionState(params: {
  curriculumId: string;
  classId?: string;
  className: string;
  curriculumMappings: CurriculumSubjectMapping[];
  academicClasses: AcademicClass[];
}): ClassCaAuditState {
  const { curriculumId, classId, className, curriculumMappings, academicClasses } = params;
  const eligible = isClassEligibleForSingleCaSelection(curriculumId, className, classId);

  const classCa = (curriculumMappings || []).filter(m => {
    if (m.curriculumId !== curriculumId) return false;
    if (!isCaSubjectMapping(m)) return false;
    if (classId && m.classId === classId) return true;
    const matchedCls = findClass(m.classId || m.className, academicClasses);
    const targetCls = findClass(classId || className, academicClasses);
    if (matchedCls && targetCls) return matchedCls.id === targetCls.id;
    return m.className.toLowerCase() === className.toLowerCase();
  });

  const activeCaMappings = classCa.filter(m => m.isActive !== false);
  const inactiveCaMappings = classCa.filter(m => m.isActive === false);

  if (!eligible && classCa.length === 0) {
    return { eligible: false, status: 'not_applicable', activeCaMappings: [], inactiveCaMappings: [] };
  }
  const status: ClassCaAuditState['status'] =
    activeCaMappings.length === 0
      ? 'none'
      : activeCaMappings.length === 1
      ? 'single'
      : 'multiple';

  return { eligible: eligible || classCa.length > 0, status, activeCaMappings, inactiveCaMappings };
}

export interface SingleCaSelectionOutcome {
  applied: boolean;
  requiresConfirmation?: boolean;
  impactedMarkCount?: number;
  impactedStudentCount?: number;
  previousActiveSubjects?: { id: string; code: string; name: string; nameBn: string }[];
  nextMappings?: CurriculumSubjectMapping[];
  activatedMapping?: CurriculumSubjectMapping;
  deactivatedIds?: string[];
}

/**
 * Service-layer invariant enforcement: guarantees EXACTLY ONE active CA subject per applicable class.
 * - Atomically deactivates any previous active CA mapping(s) without deleting historical marks or published snapshots.
 * - Detects existing marks on the replaced CA subject and requires explicit confirmation (never silently transfers marks).
 */
export function reconcileSingleActiveCaSelection(params: {
  curriculumId: string;
  classId?: string;
  className: string;
  masterSubject: MasterSubject;
  existingMappings: CurriculumSubjectMapping[];
  academicClasses: AcademicClass[];
  examResults?: { examId?: string; studentId: string; subjectId?: string; subjectCode?: string; classId?: string; className?: string }[];
  examTerms?: { id: string; status?: string; isPublished?: boolean }[];
  confirmReplacement?: boolean;
}): SingleCaSelectionOutcome {
  const {
    curriculumId,
    classId,
    className,
    masterSubject,
    existingMappings,
    academicClasses,
    examResults = [],
    examTerms = [],
    confirmReplacement = false,
  } = params;

  const targetCls = findClass(classId || className, academicClasses);
  const resolvedClassId = targetCls?.id || classId || `cls_${className.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  const resolvedClassName = targetCls?.name || className;

  const audit = auditClassCaSelectionState({
    curriculumId,
    classId: resolvedClassId,
    className: resolvedClassName,
    curriculumMappings: existingMappings,
    academicClasses,
  });

  const previousOtherActive = audit.activeCaMappings.filter(
    m => m.subjectCode !== masterSubject.code
  );

  // Check for existing draft/unpublished marks on any CA subject being deactivated
  if (previousOtherActive.length > 0 && !confirmReplacement) {
    const publishedExamIds = new Set(
      examTerms.filter(e => e.isPublished || e.status === 'Published').map(e => e.id)
    );
    const prevIds = new Set(previousOtherActive.map(m => m.id));
    const prevCodes = new Set(previousOtherActive.map(m => m.subjectCode));
    const impactedResults = examResults.filter(r => {
      if (r.examId && publishedExamIds.has(r.examId)) return false;
      const matchSub =
        (r.subjectId ? prevIds.has(r.subjectId) : false) ||
        (r.subjectCode && prevCodes.has(r.subjectCode)) ||
        Array.from(prevCodes).some(c => String(r.subjectId || '').endsWith(`_${c}`));
      if (!matchSub) return false;
      if (r.classId && targetCls) return r.classId === targetCls.id;
      return true;
    });

    if (impactedResults.length > 0) {
      const uniqueStudents = new Set(impactedResults.map(r => r.studentId));
      return {
        applied: false,
        requiresConfirmation: true,
        impactedMarkCount: impactedResults.length,
        impactedStudentCount: uniqueStudents.size,
        previousActiveSubjects: previousOtherActive.map(m => ({
          id: m.id,
          code: m.subjectCode,
          name: m.name,
          nameBn: m.nameBn,
        })),
      };
    }
  }

  const deactivatedIds: string[] = [];
  let foundTargetExisting = false;
  let activatedMapping: CurriculumSubjectMapping | undefined;

  const sameClass = (m: CurriculumSubjectMapping) => {
    if (m.curriculumId !== curriculumId) return false;
    if (m.classId === resolvedClassId) return true;
    const mCls = findClass(m.classId || m.className, academicClasses);
    if (mCls && targetCls) return mCls.id === targetCls.id;
    return m.className.toLowerCase() === resolvedClassName.toLowerCase();
  };

  const updatedList = existingMappings.map(m => {
    if (!sameClass(m) || !isCaSubjectMapping(m)) return m;
    if (m.subjectCode === masterSubject.code) {
      foundTargetExisting = true;
      activatedMapping = {
        ...m,
        classId: resolvedClassId,
        className: resolvedClassName,
        isActive: true,
        subjectType: 'continuous_assessment',
        electiveGroupId: 'continuous_elective_6_8',
        passLogic: 'continuous_non_gpa',
        fullMarks: m.fullMarks || 50,
        passMarks: m.passMarks || 17,
        classWorkMarks: m.classWorkMarks ?? 20,
        practicalMarks: (m.practicalMarks && m.practicalMarks > 0) ? m.practicalMarks : 10,
        assignmentProjectMarks: m.assignmentProjectMarks ?? 10,
        classTestMarks: m.classTestMarks ?? 20,
        continuousMarks: m.continuousMarks || 50,
        continuousBreakdown: m.continuousBreakdown || { classWork: 20, project: 10, classTest: 20 },
      };
      return activatedMapping;
    }
    if (m.isActive !== false) {
      deactivatedIds.push(m.id);
    }
    return { ...m, isActive: false };
  });

  if (!foundTargetExisting) {
    const clsSlug = resolvedClassName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    activatedMapping = {
      id: `csm_${curriculumId}_${clsSlug}_${masterSubject.code}`,
      curriculumId,
      classId: resolvedClassId,
      className: resolvedClassName,
      groupId: 'grp_general',
      groupName: 'General',
      subjectCode: masterSubject.code,
      name: masterSubject.name,
      nameBn: masterSubject.nameBn,
      shortName: masterSubject.shortName || masterSubject.code,
      shortNameBn: masterSubject.shortNameBn || masterSubject.nameBn,
      subjectType: 'continuous_assessment',
      electiveGroupId: 'continuous_elective_6_8',
      fullMarks: 50,
      passMarks: 17,
      cqMarks: 0,
      mcqMarks: 0,
      classWorkMarks: 20,
      classWorkPassMarks: 0,
      practicalMarks: 10,
      practicalPassMarks: 0,
      assignmentProjectMarks: 10,
      classTestMarks: 20,
      classTestPassMarks: 0,
      continuousMarks: 50,
      continuousBreakdown: { classWork: 20, project: 10, classTest: 20 },
      passLogic: 'continuous_non_gpa',
      cqMcqPassType: 'combined',
      weeklyPeriods: 1,
      isActive: true,
      displayOrder: 50,
    };
    updatedList.push(activatedMapping);
  }

  return {
    applied: true,
    nextMappings: updatedList,
    activatedMapping,
    deactivatedIds,
  };
}
