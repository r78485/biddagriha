import { describe, it, expect } from 'vitest';
import { getInstitutionProfile } from '../constants/institutionProfiles';
import {
  ALL_CURRICULUM_DEFINITIONS,
  COMPLETE_MASTER_SUBJECT_DIRECTORY,
  DAKHIL_CLASS_6_8_CA_CODES,
  SECONDARY_CLASS_6_8_CA_CODES,
  SECONDARY_FOURTH_SUBJECT_CODES,
} from '../data/curriculumCatalogMaster';
import { defaultCurriculumMappings } from '../data/defaultCurriculumData';
import {
  buildAutomaticCurriculumActivation,
  resolveActiveCurriculumIdsForProfile,
  validateStudentSubjectSelection,
} from '../services/curriculumActivationService';
import { useAppStore } from '../store/useAppStore';
import { AcademicClass, AcademicGroup, CurriculumSubjectMapping } from '../types';

const SAMPLE_CLASSES: AcademicClass[] = [
  { id: 'cls_1', name: 'Class 1', nameBn: 'প্রথম শ্রেণি', isDefault: true },
  { id: 'cls_2', name: 'Class 2', nameBn: 'দ্বিতীয় শ্রেণি', isDefault: true },
  { id: 'cls_3', name: 'Class 3', nameBn: 'তৃতীয় শ্রেণি', isDefault: true },
  { id: 'cls_4', name: 'Class 4', nameBn: 'চতুর্থ শ্রেণি', isDefault: true },
  { id: 'cls_5', name: 'Class 5', nameBn: 'পঞ্চম শ্রেণি', isDefault: true },
  { id: 'cls_6', name: 'Class 6', nameBn: 'ষষ্ঠ শ্রেণি', isDefault: true },
  { id: 'cls_7', name: 'Class 7', nameBn: 'সপ্তম শ্রেণি', isDefault: true },
  { id: 'cls_8', name: 'Class 8', nameBn: 'অষ্টম শ্রেণি', isDefault: true },
  { id: 'cls_9', name: 'Class 9', nameBn: 'নবম শ্রেণি', isDefault: true },
  { id: 'cls_10', name: 'Class 10', nameBn: 'দশম শ্রেণি', isDefault: true },
  { id: 'cls_11', name: 'Class 11', nameBn: 'একাদশ শ্রেণি', isDefault: true },
  { id: 'cls_12', name: 'Class 12', nameBn: 'দ্বাদশ শ্রেণি', isDefault: true },
];

const SAMPLE_GROUPS: AcademicGroup[] = [
  { id: 'grp_common', name: 'Common', nameBn: 'সাধারণ' },
  { id: 'grp_sci', name: 'Science', nameBn: 'বিজ্ঞান' },
  { id: 'grp_hum', name: 'Humanities', nameBn: 'মানবিক' },
  { id: 'grp_bus', name: 'Business Studies', nameBn: 'ব্যবসায় শিক্ষা' },
  { id: 'grp_gen', name: 'General', nameBn: 'সাধারণ' },
  { id: 'grp_muj', name: 'Mujabbid', nameBn: 'মুজাব্বিদ' },
  { id: 'grp_hifz', name: 'Hifzul Quran', nameBn: 'হিফজুল কুরআন' },
];

describe('Institution-specific Curriculum & Subject Management', () => {
  it('A. Primary: activates Class 1-2 (7 subjects) and Class 3-5 (8 subjects) without seeding Pre-Primary/KG', () => {
    const profile = getInstitutionProfile('primary', 'kindergarten');
    const res = buildAutomaticCurriculumActivation({
      profile,
      academicClasses: SAMPLE_CLASSES,
      academicGroups: SAMPLE_GROUPS,
      existingCurriculums: ALL_CURRICULUM_DEFINITIONS,
      existingMasterSubjects: COMPLETE_MASTER_SUBJECT_DIRECTORY,
      existingMappings: [],
    });

    expect(res.activeCurriculumIds).toEqual(['curr_nctb_primary']);
    const c1 = res.curriculumMappings.filter((m) => m.curriculumId === 'curr_nctb_primary' && m.className === 'Class 1');
    const c3 = res.curriculumMappings.filter((m) => m.curriculumId === 'curr_nctb_primary' && m.className === 'Class 3');
    const prePrimary = res.curriculumMappings.filter(
      (m) => m.curriculumId === 'curr_nctb_primary' && /Play|Nursery|KG|Pre-Primary/i.test(m.className)
    );

    expect(c1).toHaveLength(7);
    expect(c1.some((m) => m.nameBn.includes('সামাজিক বিজ্ঞান ও বিজ্ঞান'))).toBe(true);
    expect(c3).toHaveLength(8);
    expect(c3.some((m) => m.nameBn.includes('প্রাথমিক বিজ্ঞান'))).toBe(true);
    expect(prePrimary).toHaveLength(0);
  });

  it('B. Secondary: includes Class 6-8 CA options, Class 9-10 groups, Basic Trade (158), and 4 religion variants', () => {
    const profile = getInstitutionProfile('secondary', 'mpo');
    const res = buildAutomaticCurriculumActivation({
      profile,
      academicClasses: SAMPLE_CLASSES,
      academicGroups: SAMPLE_GROUPS,
      existingCurriculums: ALL_CURRICULUM_DEFINITIONS,
      existingMasterSubjects: COMPLETE_MASTER_SUBJECT_DIRECTORY,
      existingMappings: [],
    });

    expect(res.activeCurriculumIds).toEqual(['curr_nctb_2012']);
    expect(SECONDARY_CLASS_6_8_CA_CODES).toHaveLength(9);
    expect(SECONDARY_FOURTH_SUBJECT_CODES).toContain('158');
    expect(
      res.curriculumMappings.some(
        (m) => m.curriculumId === 'curr_nctb_2012' && m.classId === 'cls_9' && m.subjectCode === '158'
      )
    ).toBe(true);
    const religionCodes = new Set(
      res.curriculumMappings
        .filter((m) => m.curriculumId === 'curr_nctb_2012' && m.classId === 'cls_9')
        .map((m) => m.subjectCode)
    );
    expect(['111', '112', '113', '114'].every((code) => religionCodes.has(code))).toBe(true);
  });

  it('C. Higher Secondary / College: creates individual Paper 1 & 2 records in both Class 11 & 12 and gates specialized groups', () => {
    const profile = getInstitutionProfile('college', 'government');
    const withoutSpecialized = buildAutomaticCurriculumActivation({
      profile,
      approvedSpecializedGroups: [],
      academicClasses: SAMPLE_CLASSES,
      academicGroups: SAMPLE_GROUPS,
      existingCurriculums: ALL_CURRICULUM_DEFINITIONS,
      existingMasterSubjects: COMPLETE_MASTER_SUBJECT_DIRECTORY,
      existingMappings: [],
    });

    expect(withoutSpecialized.activeCurriculumIds).toEqual(['curr_nctb_hsc']);
    // Both Paper 1 (174) and Paper 2 (175) of Physics present in Class 11 AND Class 12
    const c11Physics = withoutSpecialized.curriculumMappings.filter(
      (m) => m.curriculumId === 'curr_nctb_hsc' && m.classId === 'cls_11' && (m.subjectCode === '174' || m.subjectCode === '175')
    );
    const c12Physics = withoutSpecialized.curriculumMappings.filter(
      (m) => m.curriculumId === 'curr_nctb_hsc' && m.classId === 'cls_12' && (m.subjectCode === '174' || m.subjectCode === '175')
    );
    expect(c11Physics).toHaveLength(2);
    expect(c12Physics).toHaveLength(2);

    // Specialized groups are NOT activated unless approved
    expect(
      withoutSpecialized.curriculumMappings.some((m) => m.groupName === 'Home Science' || m.groupName === 'Music')
    ).toBe(false);

    const withSpecialized = buildAutomaticCurriculumActivation({
      profile,
      approvedSpecializedGroups: ['islamic_studies', 'home_science', 'music'],
      academicClasses: SAMPLE_CLASSES,
      academicGroups: SAMPLE_GROUPS,
      existingCurriculums: ALL_CURRICULUM_DEFINITIONS,
      existingMasterSubjects: COMPLETE_MASTER_SUBJECT_DIRECTORY,
      existingMappings: [],
    });
    expect(withSpecialized.curriculumMappings.some((m) => m.groupName === 'Home Science (Specialized)')).toBe(true);
    expect(withSpecialized.curriculumMappings.some((m) => m.groupName === 'Islamic Studies (Specialized)')).toBe(true);
    expect(withSpecialized.curriculumMappings.some((m) => m.groupName === 'Music (Specialized)')).toBe(true);
  });

  it('D. School & College: reuses Primary, Secondary, and Higher Secondary without duplicating master subject IDs', () => {
    const profile = getInstitutionProfile('school_and_college', 'mpo');
    const ids = resolveActiveCurriculumIdsForProfile(profile, ['primary_wing', 'secondary_wing', 'higher_secondary_wing']);
    expect(ids).toEqual(['curr_nctb_primary', 'curr_nctb_2012', 'curr_nctb_hsc']);

    const res = buildAutomaticCurriculumActivation({
      profile,
      wings: ['primary_wing', 'secondary_wing', 'higher_secondary_wing'],
      academicClasses: SAMPLE_CLASSES,
      academicGroups: SAMPLE_GROUPS,
      existingCurriculums: ALL_CURRICULUM_DEFINITIONS,
      existingMasterSubjects: COMPLETE_MASTER_SUBJECT_DIRECTORY,
      existingMappings: [],
    });

    const uniqueMasterIds = new Set(res.masterSubjects.map((s) => s.id));
    expect(uniqueMasterIds.size).toBe(res.masterSubjects.length);
  });

  it('E. Ebtedayi Madrasah: Class 1-2 (6), Class 3-4 (8), Class 5 (9 with split Arabic 1st & 2nd Paper)', () => {
    const profile = getInstitutionProfile('madrasah', 'ebtedayee');
    const res = buildAutomaticCurriculumActivation({
      profile,
      academicClasses: SAMPLE_CLASSES,
      academicGroups: SAMPLE_GROUPS,
      existingCurriculums: ALL_CURRICULUM_DEFINITIONS,
      existingMasterSubjects: COMPLETE_MASTER_SUBJECT_DIRECTORY,
      existingMappings: [],
    });

    expect(res.activeCurriculumIds).toEqual(['curr_bmeb_ebtedayee']);
    const e1 = res.curriculumMappings.filter((m) => m.curriculumId === 'curr_bmeb_ebtedayee' && m.classId === 'cls_1');
    const e3 = res.curriculumMappings.filter((m) => m.curriculumId === 'curr_bmeb_ebtedayee' && m.classId === 'cls_3');
    const e5 = res.curriculumMappings.filter((m) => m.curriculumId === 'curr_bmeb_ebtedayee' && m.classId === 'cls_5');

    expect(e1).toHaveLength(6);
    expect(e3).toHaveLength(8);
    expect(e5).toHaveLength(9);
    expect(e5.some((m) => m.subjectCode === 'EBT-103' && m.nameBn.includes('আরবি ১ম পত্র'))).toBe(true);
    expect(e5.some((m) => m.subjectCode === 'EBT-104' && m.nameBn.includes('আরবি ২'))).toBe(true);
    expect(e5.some((m) => m.subjectCode === 'EBT-102')).toBe(false);
  });

  it('F. Dakhil Madrasah: activates General, Science, Mujabbid, Hifzul Quran groups & 6 CA choices', () => {
    const profile = getInstitutionProfile('madrasah', 'dakhil');
    const res = buildAutomaticCurriculumActivation({
      profile,
      academicClasses: SAMPLE_CLASSES,
      academicGroups: SAMPLE_GROUPS,
      existingCurriculums: ALL_CURRICULUM_DEFINITIONS,
      existingMasterSubjects: COMPLETE_MASTER_SUBJECT_DIRECTORY,
      existingMappings: [],
    });

    expect(res.activeCurriculumIds).toContain('curr_bmeb_dakhil');
    expect(DAKHIL_CLASS_6_8_CA_CODES).toHaveLength(6);
    expect(res.curriculumMappings.some((m) => m.curriculumId === 'curr_bmeb_dakhil' && m.groupName === 'Mujabbid')).toBe(true);
    expect(res.curriculumMappings.some((m) => m.curriculumId === 'curr_bmeb_dakhil' && m.groupName === 'Hifzul Quran')).toBe(true);
  });

  it('G. Alim Madrasah: activates General, Science, and Mujabbid Mahir groups with electives', () => {
    const profile = getInstitutionProfile('madrasah', 'alim');
    const res = buildAutomaticCurriculumActivation({
      profile,
      academicClasses: SAMPLE_CLASSES,
      academicGroups: SAMPLE_GROUPS,
      existingCurriculums: ALL_CURRICULUM_DEFINITIONS,
      existingMasterSubjects: COMPLETE_MASTER_SUBJECT_DIRECTORY,
      existingMappings: [],
    });

    expect(res.activeCurriculumIds).toContain('curr_bmeb_alim');
    const alimGroups = new Set(
      res.curriculumMappings.filter((m) => m.curriculumId === 'curr_bmeb_alim').map((m) => m.groupName)
    );
    expect(alimGroups.has('General')).toBe(true);
    expect(alimGroups.has('Science')).toBe(true);
    expect(alimGroups.has('Mujabbid Mahir')).toBe(true);
  });

  it('enforces religion single-variant, Class 6-8 CA select-1, group choice-pair, 4th-subject non-duplication, and specialized HSC approval', () => {
    // Multiple religion variants rejected
    const multiReligion = validateStudentSubjectSelection({
      curriculumId: 'curr_nctb_2012',
      className: 'Class 9',
      groupName: 'Science',
      selectedCompulsoryCodes: ['101', '111', '112'],
    });
    expect(multiReligion.valid).toBe(false);

    // Class 6-8 multiple CA subjects rejected
    const multiCa = validateStudentSubjectSelection({
      curriculumId: 'curr_nctb_2012',
      className: 'Class 7',
      selectedCompulsoryCodes: ['101', '111'],
      selectedCaCodes: ['134', '151'],
    });
    expect(multiCa.valid).toBe(false);

    // Biology (138) + Higher Math (126) both compulsory rejected; 126 as 4th subject accepted
    const bothComp = validateStudentSubjectSelection({
      curriculumId: 'curr_nctb_2012',
      className: 'Class 9',
      groupName: 'Science',
      selectedCompulsoryCodes: ['136', '137', '138', '126'],
    });
    expect(bothComp.valid).toBe(false);

    const validFourth = validateStudentSubjectSelection({
      curriculumId: 'curr_nctb_2012',
      className: 'Class 9',
      groupName: 'Science',
      selectedCompulsoryCodes: ['136', '137', '138', '111'],
      fourthSubjectCode: '126',
    });
    expect(validFourth.valid).toBe(true);

    // Duplicate 4th subject rejected
    const dupFourth = validateStudentSubjectSelection({
      curriculumId: 'curr_nctb_2012',
      className: 'Class 9',
      groupName: 'Science',
      selectedCompulsoryCodes: ['136', '137', '138', '111'],
      fourthSubjectCode: '138',
    });
    expect(dupFourth.valid).toBe(false);

    // Unapproved specialized HSC group rejected
    const unapprovedSpec = validateStudentSubjectSelection({
      curriculumId: 'curr_nctb_hsc',
      className: 'Class 11',
      groupName: 'Home Science',
      selectedCompulsoryCodes: ['101', '107', '275'],
      approvedSpecializedGroups: [],
    });
    expect(unapprovedSpec.valid).toBe(false);
  });

  it('CRITICAL: preserves existing customized assessment policy (marks, passMarks, cqMarks, mcqMarks, passLogic) and avoids duplicates across repeated activations', () => {
    const baseNineMath = defaultCurriculumMappings.find(
      (m) => m.curriculumId === 'curr_nctb_2012' && m.className === 'Nine' && m.subjectCode === '109'
    );
    expect(baseNineMath).toBeDefined();

    const customMapping: CurriculumSubjectMapping = {
      ...baseNineMath!,
      fullMarks: 80,
      passMarks: 32,
      cqMarks: 60,
      mcqMarks: 20,
      passLogic: 'component_33',
    };

    const profile = getInstitutionProfile('secondary', 'mpo');
    const first = buildAutomaticCurriculumActivation({
      profile,
      academicClasses: SAMPLE_CLASSES,
      academicGroups: SAMPLE_GROUPS,
      existingCurriculums: ALL_CURRICULUM_DEFINITIONS,
      existingMasterSubjects: COMPLETE_MASTER_SUBJECT_DIRECTORY,
      existingMappings: [customMapping],
    });

    const second = buildAutomaticCurriculumActivation({
      profile,
      academicClasses: SAMPLE_CLASSES,
      academicGroups: SAMPLE_GROUPS,
      existingCurriculums: first.curriculums,
      existingMasterSubjects: first.masterSubjects,
      existingMappings: first.curriculumMappings,
    });

    // Idempotent count
    expect(second.curriculumMappings.length).toBe(first.curriculumMappings.length);

    // Customized assessment policy untouched in mappings AND synced subjects[]
    const preserved = second.curriculumMappings.find(
      (m) => m.curriculumId === 'curr_nctb_2012' && m.classId === 'cls_9' && m.subjectCode === '109'
    );
    expect(preserved?.fullMarks).toBe(80);
    expect(preserved?.passMarks).toBe(32);
    expect(preserved?.cqMarks).toBe(60);
    expect(preserved?.mcqMarks).toBe(20);
    expect(preserved?.passLogic).toBe('component_33');

    const syncedSubject = second.subjects.find((s) => s.classId === 'cls_9' && s.code === '109');
    expect(syncedSubject?.fullMarks).toBe(80);
    expect(syncedSubject?.passMarks).toBe(32);

    // End-to-end store action preserves customized policy as well
    useAppStore.setState({ curriculumMappings: [customMapping] });
    useAppStore.getState().applyInstitutionProfile('secondary', 'mpo', { seedClassesIfEmpty: false });
    const storePreserved = useAppStore
      .getState()
      .curriculumMappings.find(
        (m) => m.curriculumId === 'curr_nctb_2012' && (m.classId === 'cls_9' || m.className === 'Class 9' || m.className === 'Nine') && m.subjectCode === '109'
      );
    expect(storePreserved?.fullMarks).toBe(80);
    expect(storePreserved?.passMarks).toBe(32);
  });

  it('P0 REGRESSION: fresh onboarding for ALL 14 institution profiles populates non-empty class-wise mappings & exam subjects for every non-pre-primary class', async () => {
    const { ALL_INSTITUTION_PROFILES } = await import('../constants/institutionProfiles');
    const { isClassMatch } = await import('../utils/academicRelations');

    for (const prof of ALL_INSTITUTION_PROFILES) {
      // Simulate clean fresh browser state (empty classes, empty mappings, no students)
      useAppStore.setState({
        students: [],
        academicClasses: [],
        curriculumMappings: [],
        subjects: [],
      });

      useAppStore.getState().applyInstitutionProfile(prof.type, prof.subtype, {
        seedClassesIfEmpty: true,
        markConfirmed: true,
        wings: prof.defaultWings,
        activateMasterData: true,
      });

      const state = useAppStore.getState();
      expect(state.academicClasses.length, `${prof.id}: should seed academicClasses`).toBeGreaterThan(0);

      for (const cls of state.academicClasses) {
        // Pre-Primary / Play / Nursery / KG are intentionally institution-defined
        if (/Pre-Primary|Play|Nursery|KG/i.test(cls.name)) continue;

        const matchedMappings = state.curriculumMappings.filter(
          (m) => m.classId === cls.id || isClassMatch({ classId: m.classId, className: m.className }, cls.id, state.academicClasses)
        );
        expect(
          matchedMappings.length,
          `${prof.id} -> ${cls.id} (${cls.name}) must have non-empty class-wise curriculum mappings`
        ).toBeGreaterThan(0);

        // Verify canonical classId is persisted directly on the mapping (no broken cls_six vs cls_6 mismatch)
        expect(
          matchedMappings.some((m) => m.classId === cls.id),
          `${prof.id} -> ${cls.id} (${cls.name}) must have mappings bound to canonical classId`
        ).toBe(true);

        // Verify Single Source of Truth projection into relational exam/report subjects[]
        const matchedExamSubjects = state.subjects.filter(
          (s) => s.classId === cls.id || isClassMatch({ classId: s.classId, className: s.className }, cls.id, state.academicClasses)
        );
        expect(
          matchedExamSubjects.length,
          `${prof.id} -> ${cls.id} (${cls.name}) must project assigned subjects into exam/report subjects[]`
        ).toBeGreaterThan(0);
      }
    }
  });

  it('supports different student-wise subject selections in the same class/group with mutual exclusion and never counts unassigned subjects as failed/absent', async () => {
    const { filterSubjectsForStudent } = await import('../utils/academicRelations');
    const { calculateStudentExamSummary } = await import('../utils/examCalculations');
    const { defaultGradingRules } = await import('../data/defaultExamData');

    const profile = getInstitutionProfile('secondary', 'mpo');
    const activated = buildAutomaticCurriculumActivation({
      profile,
      academicClasses: SAMPLE_CLASSES,
      academicGroups: SAMPLE_GROUPS,
      existingCurriculums: ALL_CURRICULUM_DEFINITIONS,
      existingMasterSubjects: COMPLETE_MASTER_SUBJECT_DIRECTORY,
      existingMappings: [],
    });

    const class9SciencePool = activated.curriculumMappings.filter(
      (m) => m.curriculumId === 'curr_nctb_2012' && m.classId === 'cls_9'
    );

    const stuA: any = {
      id: 'stu_sci_a',
      studentId: 'S-101',
      name: 'Student A',
      class: 'Class 9',
      classId: 'cls_9',
      group: 'Science',
      groupId: 'grp_sci',
      religion: 'Islam',
      optionalSubjectId: '126',
      subjectSelection: {
        electiveSubjectCodes: ['138'], // Biology compulsory
        fourthSubjectCode: '126',      // Higher Math 4th
      },
    };

    const stuB: any = {
      id: 'stu_sci_b',
      studentId: 'S-102',
      name: 'Student B',
      class: 'Class 9',
      classId: 'cls_9',
      group: 'Science',
      groupId: 'grp_sci',
      religion: 'Islam',
      optionalSubjectId: '134',
      subjectSelection: {
        electiveSubjectCodes: ['126'], // Higher Math compulsory
        fourthSubjectCode: '134',      // Agriculture 4th
      },
    };

    const subsA = filterSubjectsForStudent(class9SciencePool, stuA, [], undefined, SAMPLE_GROUPS);
    const subsB = filterSubjectsForStudent(class9SciencePool, stuB, [], undefined, SAMPLE_GROUPS);

    // Student A: 138 compulsory, 126 4th, NO 134, NO duplicate codes
    expect(subsA.some((s) => s.subjectCode === '138' && !s.isOptional)).toBe(true);
    expect(subsA.some((s) => s.subjectCode === '126' && (s.isOptional || s.subjectType === 'optional_4th'))).toBe(true);
    expect(subsA.some((s) => s.subjectCode === '134')).toBe(false);

    // Student B: 126 compulsory (or non-duplicate), 134 4th, NO 138 compulsory
    expect(subsB.some((s) => s.subjectCode === '134' && (s.isOptional || s.subjectType === 'optional_4th'))).toBe(true);
    expect(subsB.some((s) => s.subjectCode === '138' && !s.isOptional)).toBe(false);

    // Verify Result Engine uses Student A's exact assigned subjects and does NOT count unassigned 134 as absent/failed
    const examResultsA = subsA.map((s) => ({
      id: `res_${stuA.id}_${s.subjectCode}`,
      examId: 'exam_test_1',
      studentId: stuA.id,
      subjectId: s.id,
      subjectCode: s.subjectCode,
      cqMarksObtained: s.cqMarks ? Math.min(s.cqMarks, 60) : 0,
      mcqMarksObtained: s.mcqMarks ? Math.min(s.mcqMarks, 25) : 0,
      practicalMarksObtained: s.practicalMarks ? Math.min(s.practicalMarks, 22) : 0,
      cwMarksObtained: s.subjectType === 'continuous_assessment' ? 18 : 0,
      ctMarksObtained: s.subjectType === 'continuous_assessment' ? 18 : 0,
      isAbsent: false,
    }));

    const summaryA = calculateStudentExamSummary(
      stuA.id,
      class9SciencePool,
      examResultsA as any,
      'exam_test_1',
      defaultGradingRules,
      stuA,
      undefined,
      SAMPLE_GROUPS
    );

    expect(summaryA.isPassed).toBe(true);
    expect(summaryA.failedSubjectCount).toBe(0);
    expect(summaryA.subjectReports.some((r) => ((r.subject as any).subjectCode || (r.subject as any).code) === '134')).toBe(false);

    // Class 7 CA select-1 isolation: Student C = Agriculture (134), Student D = Home Science (151)
    const baseClass7 = activated.curriculumMappings.filter(
      (m) => m.curriculumId === 'curr_nctb_2012' && m.classId === 'cls_7'
    );
    const class7Pool: any[] = [
      ...baseClass7,
      { id: 'ca_7_134', curriculumId: 'curr_nctb_2012', classId: 'cls_7', className: 'Class 7', subjectCode: '134', name: 'Agriculture Studies', nameBn: 'কৃষিশিক্ষা', subjectType: 'continuous_assessment', electiveGroupId: 'continuous_elective_6_8', fullMarks: 50, passMarks: 17, passLogic: 'continuous_non_gpa', isActive: true },
      { id: 'ca_7_151', curriculumId: 'curr_nctb_2012', classId: 'cls_7', className: 'Class 7', subjectCode: '151', name: 'Home Science', nameBn: 'গার্হস্থ্যবিজ্ঞান', subjectType: 'continuous_assessment', electiveGroupId: 'continuous_elective_6_8', fullMarks: 50, passMarks: 17, passLogic: 'continuous_non_gpa', isActive: true }
    ];
    const stuC: any = { id: 'stu_7c', class: 'Class 7', classId: 'cls_7', religion: 'Islam', subjectSelection: { continuousAssessmentCode: '134' } };
    const stuD: any = { id: 'stu_7d', class: 'Class 7', classId: 'cls_7', religion: 'Islam', subjectSelection: { continuousAssessmentCode: '151' } };

    const subsC = filterSubjectsForStudent(class7Pool, stuC, [], undefined, SAMPLE_GROUPS);
    const subsD = filterSubjectsForStudent(class7Pool, stuD, [], undefined, SAMPLE_GROUPS);

    expect(subsC.filter((s) => s.electiveGroupId === 'continuous_elective_6_8').map((s) => s.subjectCode)).toEqual(['134']);
    expect(subsD.filter((s) => s.electiveGroupId === 'continuous_elective_6_8').map((s) => s.subjectCode)).toEqual(['151']);
  });
});
