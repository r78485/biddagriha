import {
  AcademicWingId,
  EducationLevel,
  Institution,
  InstitutionDesignationActivation,
  InstitutionSubjectActivation,
  InstitutionSubtype,
  InstitutionType,
  MasterSubject,
  StaffDesignationItem,
  StaffMember,
  StaffSubjectItem,
} from '../types';
import {
  InstitutionProfileDefinition,
  getInstitutionProfile,
} from '../constants/institutionProfiles';
import {
  ACADEMIC_WING_LABELS,
  GLOBAL_DESIGNATION_MASTER,
  GLOBAL_DESIGNATION_SUBJECT_MAPPINGS,
  GLOBAL_RECRUITMENT_SUBJECT_MASTER,
  MULTI_LEVEL_CURRICULUM_SUBJECTS,
} from '../data/educationPolicyMaster';

/**
 * Resolves effective education levels from profile + selected academic wings.
 */
export function resolveEffectiveLevels(
  profile: InstitutionProfileDefinition,
  wings?: AcademicWingId[]
): EducationLevel[] {
  const levels = new Set<EducationLevel>(profile.educationLevels);
  const activeWings = wings && wings.length > 0 ? wings : profile.defaultWings || [];
  for (const w of activeWings) {
    const meta = ACADEMIC_WING_LABELS[w];
    if (meta) {
      meta.levels.forEach((l) => levels.add(l));
    }
  }
  return Array.from(levels);
}

/**
 * Resolves eligible institution head designations from the Global Designation Master
 * strictly according to institution type, subtype, and academic level.
 * Never returns hardcoded fallback arrays.
 */
export function resolveEligibleHeadDesignations(
  type: InstitutionType,
  subtype: InstitutionSubtype,
  wings?: AcademicWingId[],
  globalMaster: StaffDesignationItem[] = GLOBAL_DESIGNATION_MASTER
): StaffDesignationItem[] {
  const profile = getInstitutionProfile(type, subtype);
  const levels = resolveEffectiveLevels(profile, wings);

  const matches = globalMaster.filter((d) => {
    if (!d.isHeadDesignation) return false;
    if (d.isActive === false || d.isDiscontinued) return false;
    if (d.applicableInstitutionTypes && !d.applicableInstitutionTypes.includes(type)) {
      return false;
    }
    if (d.applicableSubtypes && d.applicableSubtypes.length > 0 && !d.applicableSubtypes.includes(subtype)) {
      return false;
    }
    if (d.applicableLevels && d.applicableLevels.length > 0) {
      const hasLevelOverlap = d.applicableLevels.some((l) => levels.includes(l));
      if (!hasLevelOverlap) return false;
    }
    return true;
  });

  // Sort primary substantive head designation first, additional-duty acting head last
  return matches.sort((a, b) => {
    if (a.id === profile.headDesignation.id) return -1;
    if (b.id === profile.headDesignation.id) return 1;
    if (Boolean(a.isAdditionalDuty) !== Boolean(b.isAdditionalDuty)) {
      return a.isAdditionalDuty ? 1 : -1;
    }
    return a.name.localeCompare(b.name);
  });
}

/**
 * Resolves eligible designations for a given institution profile & academic wings.
 * Strictly isolates unrelated institution types (e.g., Madrasah Superintendent never
 * appears in Primary or Secondary; Primary Head Teacher never appears in College).
 */
export function resolveEligibleDesignationsForProfile(
  profile: InstitutionProfileDefinition,
  wings?: AcademicWingId[],
  globalMaster: StaffDesignationItem[] = GLOBAL_DESIGNATION_MASTER,
  options: { includeConditional?: boolean; includeHistorical?: boolean } = {}
): StaffDesignationItem[] {
  const activeWings = wings && wings.length > 0 ? wings : profile.defaultWings || [];
  const levels = resolveEffectiveLevels(profile, activeWings);
  const includeConditional = options.includeConditional ?? true;
  const includeHistorical = options.includeHistorical ?? false;

  return globalMaster.filter((d) => {
    if (d.isDiscontinued && !includeHistorical) return false;
    if (d.originType === 'conditional' && !includeConditional) return false;

    // Must match institution type
    if (d.applicableInstitutionTypes && !d.applicableInstitutionTypes.includes(profile.type)) {
      return false;
    }

    // If subtype-restricted, must match subtype
    if (d.applicableSubtypes && d.applicableSubtypes.length > 0 && !d.applicableSubtypes.includes(profile.subtype)) {
      return false;
    }

    // If wing-restricted, must match at least one active wing (prevents vocational posts appearing without vocational_wing)
    if (d.applicableWings && d.applicableWings.length > 0) {
      const hasWingOverlap = d.applicableWings.some((w) => activeWings.includes(w));
      if (!hasWingOverlap) return false;
    }

    // Must match at least one active academic level
    if (d.applicableLevels && d.applicableLevels.length > 0) {
      const hasLevelOverlap = d.applicableLevels.some((l) => levels.includes(l));
      if (!hasLevelOverlap) return false;
    }

    return true;
  });
}

/**
 * Resolves eligible recruitment subjects (StaffSubjectItem) for an institution profile.
 */
export function resolveEligibleRecruitmentSubjectsForProfile(
  profile: InstitutionProfileDefinition,
  wings?: AcademicWingId[],
  globalSubjects: StaffSubjectItem[] = GLOBAL_RECRUITMENT_SUBJECT_MASTER
): StaffSubjectItem[] {
  const activeWings = wings && wings.length > 0 ? wings : profile.defaultWings || [];
  const hasVocational = activeWings.includes('vocational_wing');

  return globalSubjects.filter((s) => {
    if (s.isActive === false) return false;
    if (s.type === 'vocational' && !hasVocational) return false;
    if (s.applicableInstitutionTypes && !s.applicableInstitutionTypes.includes(profile.type)) {
      return false;
    }
    return true;
  });
}

/**
 * Resolves eligible curriculum MasterSubjects for a given profile and academic wings.
 */
export function resolveEligibleCurriculumSubjectsForProfile(
  profile: InstitutionProfileDefinition,
  wings: AcademicWingId[] | undefined,
  existingMasterSubjects: MasterSubject[]
): MasterSubject[] {
  const activeWings = wings && wings.length > 0 ? wings : profile.defaultWings || [];
  const levels = resolveEffectiveLevels(profile, activeWings);

  // Merge existing master subjects with verified multi-level subjects by unique id (idempotent)
  const mergedMap = new Map<string, MasterSubject>();
  for (const s of existingMasterSubjects) {
    mergedMap.set(s.id, s);
  }
  for (const extra of MULTI_LEVEL_CURRICULUM_SUBJECTS) {
    if (!mergedMap.has(extra.id)) {
      mergedMap.set(extra.id, extra);
    }
  }

  const isMadrasah = profile.type === 'madrasah';
  const hasPrimary = levels.includes('pre_primary') || levels.includes('primary');
  const hasSecondary = levels.includes('junior_secondary') || levels.includes('secondary');
  const hasHigherSecondary = levels.includes('higher_secondary') || levels.includes('degree_pass');
  const hasEbtedayee = levels.includes('ebtedayee');
  const hasDakhil = levels.includes('dakhil');
  const hasAlim = levels.includes('alim');
  const hasVocational = activeWings.includes('vocational_wing');

  return Array.from(mergedMap.values()).filter((s) => {
    if (s.isCustom) return true; // Always preserve institution-created custom subjects

    if (s.applicableLevels && s.applicableLevels.length > 0) {
      return s.applicableLevels.some((l) => levels.includes(l));
    }

    // Legacy MasterSubject records without explicit applicableLevels: classify cleanly by stream
    if (s.stream === 'madrasah') {
      return isMadrasah && (hasEbtedayee || hasDakhil || hasAlim);
    }
    if (s.stream === 'vocational') {
      return hasVocational;
    }
    // General secondary subjects (codes 101..156) apply to secondary, dakhil, and school_and_college
    if (hasSecondary || hasDakhil) return true;
    // Pure primary or pure college without secondary/dakhil uses explicit level-tagged subjects
    if (hasPrimary && !hasSecondary && !hasHigherSecondary) return false;
    if (hasHigherSecondary && !hasSecondary) return false;
    return false;
  });
}

/**
 * Idempotent, transactional institution activation helper.
 * Produces deduplicated active designations, recruitment subjects, curriculum subjects,
 * and activation ledger rows without deleting referenced/custom records or creating dummy staff.
 */
export function buildIdempotentProfileActivation(params: {
  institutionId: string;
  profile: InstitutionProfileDefinition;
  wings?: AcademicWingId[];
  existingDesignations: StaffDesignationItem[];
  existingStaff: StaffMember[];
  existingMasterSubjects: MasterSubject[];
  existingRecruitmentSubjects: StaffSubjectItem[];
}): {
  staffDesignations: StaffDesignationItem[];
  staffSubjects: StaffSubjectItem[];
  masterSubjects: MasterSubject[];
  designationActivations: InstitutionDesignationActivation[];
  subjectActivations: InstitutionSubjectActivation[];
} {
  const {
    institutionId,
    profile,
    wings,
    existingDesignations,
    existingStaff,
    existingMasterSubjects,
    existingRecruitmentSubjects,
  } = params;

  const now = new Date().toISOString();
  const eligibleDesignations = resolveEligibleDesignationsForProfile(profile, wings);
  const eligibleIdSet = new Set(eligibleDesignations.map((d) => d.id));

  // Track designation IDs actively referenced by existing employees (never delete referenced records!)
  const referencedDesignationIds = new Set<string>();
  for (const emp of existingStaff || []) {
    if (emp.designationId) referencedDesignationIds.add(emp.designationId);
  }

  const byId = new Map<string, StaffDesignationItem>();
  // 1. Add eligible profile designations (preserving any institution-customized sanctionedPosts)
  for (const des of eligibleDesignations) {
    const existing = (existingDesignations || []).find((e) => e.id === des.id);
    byId.set(des.id, {
      ...des,
      sanctionedPosts: existing ? existing.sanctionedPosts : des.sanctionedPosts,
      isActive: true,
    });
  }

  // 2. Preserve custom designations AND any historical/referenced designations (marked inactive if out of profile)
  for (const prev of existingDesignations || []) {
    if (byId.has(prev.id)) continue;
    const isReferenced = referencedDesignationIds.has(prev.id);
    const isCustom = prev.originType === 'custom';
    if (isReferenced || isCustom) {
      byId.set(prev.id, {
        ...prev,
        isActive: isCustom ? prev.isActive ?? true : false,
        isDiscontinued: !isCustom && !eligibleIdSet.has(prev.id) ? true : prev.isDiscontinued,
      });
    }
  }

  const finalDesignations = Array.from(byId.values());

  // Recruitment subjects (deduplicated & preserving custom entries)
  const eligibleRecSubjects = resolveEligibleRecruitmentSubjectsForProfile(profile, wings);
  const recSubMap = new Map<string, StaffSubjectItem>();
  for (const s of eligibleRecSubjects) recSubMap.set(s.id, s);
  for (const prev of existingRecruitmentSubjects || []) {
    if (!recSubMap.has(prev.id) && !GLOBAL_RECRUITMENT_SUBJECT_MASTER.some((g) => g.id === prev.id)) {
      recSubMap.set(prev.id, prev);
    }
  }
  const finalRecSubjects = Array.from(recSubMap.values());

  // Curriculum MasterSubjects (preserve all existing IDs, activate eligible, mark others inactive)
  const eligibleCurrSubjects = resolveEligibleCurriculumSubjectsForProfile(
    profile,
    wings,
    existingMasterSubjects || []
  );
  const eligibleCurrIds = new Set(eligibleCurrSubjects.map((s) => s.id));
  const currMap = new Map<string, MasterSubject>();
  for (const s of existingMasterSubjects || []) {
    currMap.set(s.id, { ...s, isActive: eligibleCurrIds.has(s.id) || Boolean(s.isCustom) });
  }
  for (const s of eligibleCurrSubjects) {
    if (!currMap.has(s.id)) {
      currMap.set(s.id, { ...s, isActive: true });
    }
  }
  const finalMasterSubjects = Array.from(currMap.values());

  const designationActivations: InstitutionDesignationActivation[] = finalDesignations.map((d) => ({
    id: `act_des_${institutionId}_${d.id}`,
    institutionId,
    designationId: d.id,
    isActive: d.isActive !== false && !d.isDiscontinued,
    sanctionedPosts: d.sanctionedPosts,
    originType: d.originType || 'official',
    activatedAt: now,
    updatedAt: now,
  }));

  const subjectActivations: InstitutionSubjectActivation[] = eligibleCurrSubjects.map((s) => ({
    id: `act_sub_${institutionId}_${s.id}`,
    institutionId,
    subjectId: s.id,
    isActive: true,
    activatedAt: now,
    updatedAt: now,
  }));

  return {
    staffDesignations: finalDesignations,
    staffSubjects: finalRecSubjects,
    masterSubjects: finalMasterSubjects,
    designationActivations,
    subjectActivations,
  };
}

export interface ProfileChangeImpactPreview {
  fromLabelEn: string;
  fromLabelBn: string;
  toLabelEn: string;
  toLabelBn: string;
  designationsToActivate: StaffDesignationItem[];
  designationsToDeactivate: StaffDesignationItem[];
  incompatibleStaffAssignments: {
    staffId: string;
    staffName: string;
    designationId: string;
    designationName: string;
  }[];
  subjectsToActivateCount: number;
  preservesHistoricalData: boolean;
}

/**
 * Computes a non-destructive diff preview before changing an institution's profile,
 * academic levels, MPO status, or academic wings.
 */
export function previewProfileChangeImpact(params: {
  currentInstitution: Institution;
  targetType: InstitutionType;
  targetSubtype: InstitutionSubtype;
  targetWings?: AcademicWingId[];
  existingDesignations: StaffDesignationItem[];
  existingStaff: StaffMember[];
  existingMasterSubjects: MasterSubject[];
}): ProfileChangeImpactPreview {
  const {
    currentInstitution,
    targetType,
    targetSubtype,
    targetWings,
    existingDesignations,
    existingStaff,
    existingMasterSubjects,
  } = params;

  const fromProfile = getInstitutionProfile(
    currentInstitution.institutionType,
    currentInstitution.institutionSubtype
  );
  const toProfile = getInstitutionProfile(targetType, targetSubtype);

  const eligibleTarget = resolveEligibleDesignationsForProfile(toProfile, targetWings);
  const eligibleTargetIds = new Set(eligibleTarget.map((d) => d.id));
  const currentActiveIds = new Set(
    (existingDesignations || []).filter((d) => d.isActive !== false && !d.isDiscontinued).map((d) => d.id)
  );

  const designationsToActivate = eligibleTarget.filter((d) => !currentActiveIds.has(d.id));
  const designationsToDeactivate = (existingDesignations || []).filter(
    (d) => d.isActive !== false && !d.isDiscontinued && d.originType !== 'custom' && !eligibleTargetIds.has(d.id)
  );

  const incompatibleStaffAssignments: ProfileChangeImpactPreview['incompatibleStaffAssignments'] = [];
  for (const emp of existingStaff || []) {
    if (!emp.designationId) continue;
    const desObj = (existingDesignations || []).find((d) => d.id === emp.designationId);
    if (desObj?.originType === 'custom') continue;
    if (!eligibleTargetIds.has(emp.designationId)) {
      incompatibleStaffAssignments.push({
        staffId: emp.id,
        staffName: emp.nameBn || emp.name,
        designationId: emp.designationId,
        designationName: desObj?.nameBn || emp.designationBn || emp.designation || emp.designationId,
      });
    }
  }

  const eligibleSubjects = resolveEligibleCurriculumSubjectsForProfile(
    toProfile,
    targetWings,
    existingMasterSubjects || []
  );

  return {
    fromLabelEn: `${fromProfile.typeLabelEn} (${fromProfile.subtypeLabelEn})`,
    fromLabelBn: `${fromProfile.typeLabelBn} (${fromProfile.subtypeLabelBn})`,
    toLabelEn: `${toProfile.typeLabelEn} (${toProfile.subtypeLabelEn})`,
    toLabelBn: `${toProfile.typeLabelBn} (${toProfile.subtypeLabelBn})`,
    designationsToActivate,
    designationsToDeactivate,
    incompatibleStaffAssignments,
    subjectsToActivateCount: eligibleSubjects.length,
    preservesHistoricalData: true,
  };
}

/**
 * Validates recruitment-subject eligibility separately from teaching-subject allocation.
 */
export function validateTeacherSubjectAllocation(params: {
  staff: StaffMember;
  teachingSubjectCode: string;
  designations?: StaffDesignationItem[];
  recruitmentSubjects?: StaffSubjectItem[];
}): {
  isRecruitmentMatched: boolean;
  canAllocateTeaching: boolean;
  warningBn?: string;
  warningEn?: string;
} {
  const {
    staff,
    teachingSubjectCode,
    designations = GLOBAL_DESIGNATION_MASTER,
    recruitmentSubjects = GLOBAL_RECRUITMENT_SUBJECT_MASTER,
  } = params;

  const des = designations.find((d) => d.id === staff.designationId);
  if (des && des.isDiscontinued) {
    return {
      isRecruitmentMatched: false,
      canAllocateTeaching: false,
      warningBn: 'এই পদবিটি পূর্বতন/বিলুপ্ত; নতুন পাঠদান বরাদ্দের আগে পদবি হালনাগাদ করুন।',
      warningEn: 'This designation is discontinued; update designation before new allocation.',
    };
  }

  const recSubId = staff.subjectId;
  if (!recSubId) {
    return { isRecruitmentMatched: true, canAllocateTeaching: true };
  }

  const recSub = recruitmentSubjects.find((s) => s.id === recSubId);
  if (!recSub || !recSub.mappedCurriculumSubjectCodes || recSub.mappedCurriculumSubjectCodes.length === 0) {
    return { isRecruitmentMatched: true, canAllocateTeaching: true };
  }

  const matched =
    recSub.mappedCurriculumSubjectCodes.includes(teachingSubjectCode) ||
    recSub.code === teachingSubjectCode;

  if (!matched) {
    return {
      isRecruitmentMatched: false,
      canAllocateTeaching: true,
      warningBn: `সতর্কতা: শিক্ষকের নিয়োগের বিষয় (${recSub.nameBn}) এই পাঠদান বিষয়ের (${teachingSubjectCode}) সাথে সরাসরি মিলছে না।`,
      warningEn: `Advisory: Teacher's recruitment subject (${recSub.name}) does not directly match teaching subject (${teachingSubjectCode}).`,
    };
  }

  return { isRecruitmentMatched: true, canAllocateTeaching: true };
}

/**
 * Centralized authoritative Examination Centre resolver.
 * Preserves explicit exam-specific centre assignments; falls back cleanly to the
 * onboarding/institution-defined authoritative exam centre (never hardcoded locations).
 */
export function resolveAuthoritativeExamCenter(
  institution?: Partial<Institution> | null,
  examOverride?: { examCenter?: string; examCenterBn?: string } | null
): { examCenterEn: string; examCenterBn: string } {
  const overrideEn = (examOverride?.examCenter || '').trim();
  const overrideBn = (examOverride?.examCenterBn || '').trim();
  const instEn = (institution?.examCenter || '').trim();
  const instBn = (institution?.examCenterBn || '').trim();

  const examCenterEn = overrideEn || instEn || '';
  const examCenterBn = overrideBn || instBn || examCenterEn;

  return { examCenterEn, examCenterBn };
}

export function getMappedRecruitmentSubjectsForDesignation(
  designationId: string,
  recruitmentSubjects: StaffSubjectItem[] = GLOBAL_RECRUITMENT_SUBJECT_MASTER
): StaffSubjectItem[] {
  const mappedIds = new Set(
    GLOBAL_DESIGNATION_SUBJECT_MAPPINGS.filter(
      (m) => m.designationId === designationId && m.isActive
    ).map((m) => m.recruitmentSubjectId)
  );
  if (mappedIds.size === 0) return [];
  return recruitmentSubjects.filter((s) => mappedIds.has(s.id));
}
