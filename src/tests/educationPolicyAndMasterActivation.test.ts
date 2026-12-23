import { describe, it, expect, beforeEach } from 'vitest';
import {
  ALL_INSTITUTION_PROFILES,
  INSTITUTION_TYPE_CATALOG,
  getInstitutionProfile,
} from '../constants/institutionProfiles';
import {
  GLOBAL_DESIGNATION_MASTER,
  GLOBAL_RECRUITMENT_SUBJECT_MASTER,
  POLICY_REGULATIONS,
} from '../data/educationPolicyMaster';
import {
  buildIdempotentProfileActivation,
  previewProfileChangeImpact,
  resolveAuthoritativeExamCenter,
  resolveEligibleCurriculumSubjectsForProfile,
  resolveEligibleDesignationsForProfile,
  resolveEligibleHeadDesignations,
  validateTeacherSubjectAllocation,
} from '../services/masterActivationService';
import { defaultMasterSubjects } from '../data/defaultCurriculumData';
import { useAppStore } from '../store/useAppStore';
import { StaffMember } from '../types';

describe('Bangladesh Education Policy Master & Profile-Driven Activation', () => {
  beforeEach(() => {
    useAppStore.setState({
      staff: [],
      students: [],
      staffDesignations: [],
      staffSubjects: [],
      masterSubjects: defaultMasterSubjects,
    });
  });

  it('maintains the exact 5 institution types and required subtypes with distinct relational attributes', () => {
    expect(INSTITUTION_TYPE_CATALOG.map((c) => c.type)).toEqual([
      'primary',
      'secondary',
      'school_and_college',
      'college',
      'madrasah',
    ]);

    const byType = Object.fromEntries(INSTITUTION_TYPE_CATALOG.map((c) => [c.type, c.subtypes.map((s) => s.labelBn)]));
    expect(byType.primary).toEqual(['সরকারি', 'কিন্ডারগার্টেন']);
    expect(byType.secondary).toEqual(['সরকারি', 'এমপিও', 'নন-এমপিও']);
    expect(byType.school_and_college).toEqual(['সরকারি', 'এমপিও', 'নন-এমপিও']);
    expect(byType.college).toEqual(['সরকারি', 'এমপিও', 'নন-এমপিও']);
    expect(byType.madrasah).toEqual(['স্বতন্ত্র ইবতেদায়ী', 'দাখিল', 'আলিম']);

    for (const profile of ALL_INSTITUTION_PROFILES) {
      expect(profile.ownershipType).toMatch(/^(government|private)$/);
      expect(profile.managementType).toBeTruthy();
      expect(profile.mpoStatus).toMatch(/^(not_applicable|mpo|non_mpo)$/);
      expect(profile.namePlaceholderBn).toBeTruthy();
      expect(profile.defaultWings && profile.defaultWings.length).toBeGreaterThan(0);
      expect(profile.policyIds && profile.policyIds.length).toBeGreaterThan(0);
    }

    expect(POLICY_REGULATIONS.length).toBeGreaterThanOrEqual(6);
    for (const reg of POLICY_REGULATIONS) {
      expect(reg.code).toBeTruthy();
      expect(reg.version).toBeTruthy();
      expect(reg.effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('resolves eligible head designations strictly from Designation Master for every institution profile', () => {
    const priGovt = resolveEligibleHeadDesignations('primary', 'government');
    expect(priGovt.map((d) => d.id)).toContain('des_pri_head_teacher');
    expect(priGovt.map((d) => d.id)).not.toContain('des_superintendent');
    expect(priGovt.map((d) => d.id)).not.toContain('des_principal');

    const priKg = resolveEligibleHeadDesignations('primary', 'kindergarten');
    expect(priKg.map((d) => d.id)).toContain('des_kg_principal');

    const secMpo = resolveEligibleHeadDesignations('secondary', 'mpo');
    expect(secMpo[0].id).toBe('des_head_teacher');
    expect(secMpo.map((d) => d.id)).not.toContain('des_superintendent');

    const colMpo = resolveEligibleHeadDesignations('college', 'mpo');
    expect(colMpo[0].id).toBe('des_principal');
    expect(colMpo.map((d) => d.id)).not.toContain('des_pri_head_teacher');

    const ebt = resolveEligibleHeadDesignations('madrasah', 'ebtedayee');
    expect(ebt[0].id).toBe('des_ebt_head');

    const dakhil = resolveEligibleHeadDesignations('madrasah', 'dakhil');
    expect(dakhil[0].id).toBe('des_superintendent');

    const alim = resolveEligibleHeadDesignations('madrasah', 'alim');
    expect(alim[0].id).toBe('des_madrasah_principal');
  });

  it('enforces strict cross-profile isolation and multi-wing activation without creating dummy staff', () => {
    const primaryProfile = getInstitutionProfile('primary', 'government');
    const primaryDes = resolveEligibleDesignationsForProfile(primaryProfile);
    const primaryIds = primaryDes.map((d) => d.id);
    expect(primaryIds).toContain('des_pri_head_teacher');
    expect(primaryIds).toContain('des_pri_asst_teacher');
    expect(primaryIds).not.toContain('des_lecturer');
    expect(primaryIds).not.toContain('des_superintendent');
    expect(primaryIds).not.toContain('des_trade_instructor');

    // Secondary without vocational wing excludes Trade Instructor; with vocational_wing includes it
    const secProfile = getInstitutionProfile('secondary', 'mpo');
    const secBase = resolveEligibleDesignationsForProfile(secProfile, ['secondary_wing']);
    expect(secBase.map((d) => d.id)).not.toContain('des_trade_instructor');
    expect(secBase.map((d) => d.id)).not.toContain('des_asst_moulvi');

    const secWithVoc = resolveEligibleDesignationsForProfile(secProfile, ['secondary_wing', 'vocational_wing']);
    expect(secWithVoc.map((d) => d.id)).toContain('des_trade_instructor');
    expect(secWithVoc.map((d) => d.id)).toContain('des_trade_assistant');

    // Multi-wing School & College activates both Secondary & Higher Secondary subjects
    const scProfile = getInstitutionProfile('school_and_college', 'mpo');
    const scSubjects = resolveEligibleCurriculumSubjectsForProfile(
      scProfile,
      ['secondary_wing', 'higher_secondary_wing'],
      defaultMasterSubjects
    );
    expect(scSubjects.some((s) => s.id === 'HSC-275')).toBe(true);
    expect(scSubjects.some((s) => s.code === '101')).toBe(true);

    // Store activation is idempotent and never creates dummy employees
    useAppStore.getState().applyInstitutionProfile('madrasah', 'dakhil', { activateMasterData: true });
    const firstCount = useAppStore.getState().staffDesignations.length;
    useAppStore.getState().applyInstitutionProfile('madrasah', 'dakhil', { activateMasterData: true });
    const secondCount = useAppStore.getState().staffDesignations.length;
    expect(secondCount).toBe(firstCount);
    expect(useAppStore.getState().staff.length).toBe(0);
    expect(useAppStore.getState().staffDesignations.some((d) => d.id === 'des_superintendent')).toBe(true);
    expect(useAppStore.getState().staffDesignations.some((d) => d.id === 'des_asst_moulvi')).toBe(true);
  });

  it('preserves referenced designations, flags incompatible staff on profile change, and blocks referenced deletion', () => {
    useAppStore.getState().applyInstitutionProfile('secondary', 'mpo', { activateMasterData: true });
    const mockStaff: StaffMember = {
      id: 'stf_test_1',
      customStaffId: 'STF-001',
      staffType: 'teaching',
      name: 'Synthetic Teacher',
      nameBn: 'সিন্থেটিক শিক্ষক',
      designation: 'Head Teacher',
      designationBn: 'প্রধান শিক্ষক',
      designationId: 'des_head_teacher',
      subjectId: 'sub_mathematics',
      role: 'headmaster',
      contact: '01700000001',
    };
    useAppStore.setState({ staff: [mockStaff] });

    // Deleting a referenced designation must NOT remove it — marks discontinued/inactive instead
    useAppStore.getState().deleteStaffDesignation('des_head_teacher');
    const stillPresent = useAppStore.getState().staffDesignations.find((d) => d.id === 'des_head_teacher');
    expect(stillPresent).toBeDefined();
    expect(stillPresent?.isActive).toBe(false);
    expect(stillPresent?.isDiscontinued).toBe(true);

    // Previewing profile change to Madrasah (Dakhil) flags incompatible staff assignment
    const impact = previewProfileChangeImpact({
      currentInstitution: useAppStore.getState().institution,
      targetType: 'madrasah',
      targetSubtype: 'dakhil',
      existingDesignations: useAppStore.getState().staffDesignations,
      existingStaff: useAppStore.getState().staff,
      existingMasterSubjects: useAppStore.getState().masterSubjects,
    });
    expect(impact.preservesHistoricalData).toBe(true);
    expect(impact.incompatibleStaffAssignments.length).toBe(1);
    expect(impact.incompatibleStaffAssignments[0].staffId).toBe('stf_test_1');

    // Applying profile change still preserves referenced designation for historical records
    const activated = buildIdempotentProfileActivation({
      institutionId: 'inst_1',
      profile: getInstitutionProfile('madrasah', 'dakhil'),
      existingDesignations: useAppStore.getState().staffDesignations,
      existingStaff: [mockStaff],
      existingMasterSubjects: defaultMasterSubjects,
      existingRecruitmentSubjects: GLOBAL_RECRUITMENT_SUBJECT_MASTER,
    });
    expect(activated.staffDesignations.some((d) => d.id === 'des_head_teacher')).toBe(true);
  });

  it('validates recruitment subject eligibility separately from teaching subject allocation', () => {
    const mathTeacher: StaffMember = {
      id: 'stf_math',
      customStaffId: 'STF-002',
      staffType: 'teaching',
      name: 'Synthetic Math Teacher',
      designation: 'Assistant Teacher',
      designationId: 'des_asst_teacher',
      subjectId: 'sub_mathematics',
      role: 'teacher',
      contact: '01700000002',
    };

    const matchCheck = validateTeacherSubjectAllocation({
      staff: mathTeacher,
      teachingSubjectCode: '109',
      designations: GLOBAL_DESIGNATION_MASTER,
      recruitmentSubjects: GLOBAL_RECRUITMENT_SUBJECT_MASTER,
    });
    expect(matchCheck.isRecruitmentMatched).toBe(true);
    expect(matchCheck.canAllocateTeaching).toBe(true);

    const mismatchCheck = validateTeacherSubjectAllocation({
      staff: mathTeacher,
      teachingSubjectCode: '101',
      designations: GLOBAL_DESIGNATION_MASTER,
      recruitmentSubjects: GLOBAL_RECRUITMENT_SUBJECT_MASTER,
    });
    expect(mismatchCheck.isRecruitmentMatched).toBe(false);
    expect(mismatchCheck.canAllocateTeaching).toBe(true);
    expect(mismatchCheck.warningBn).toBeTruthy();
  });

  it('resolves authoritative examination centre centrally and preserves exam-specific overrides', () => {
    const inst = { examCenter: 'Dhaka-4', examCenterBn: 'ঢাকা-৪' };
    expect(resolveAuthoritativeExamCenter(inst)).toEqual({
      examCenterEn: 'Dhaka-4',
      examCenterBn: 'ঢাকা-৪',
    });
    expect(resolveAuthoritativeExamCenter(inst, { examCenter: 'Mirpur-2', examCenterBn: 'মিরপুর-২' })).toEqual({
      examCenterEn: 'Mirpur-2',
      examCenterBn: 'মিরপুর-২',
    });
    // Never falls back to hardcoded location when unset
    expect(resolveAuthoritativeExamCenter({})).toEqual({
      examCenterEn: '',
      examCenterBn: '',
    });
  });
});
