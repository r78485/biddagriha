import { describe, it, expect, beforeEach } from 'vitest';
import {
  evaluateSubjectMarks,
  calculateStudentExamSummary,
  resolveCqMcqPassMode,
  isCombinedPaperSubjectConfig
} from '../utils/examCalculations';
import { resolveClassCurriculumSubjects } from '../utils/examReportUtils';
import {
  ensureNctb2025CurriculumSeed,
  computeCanonicalCurriculumMappingKey,
  defaultCurriculumId,
  madrasahCurriculumId
} from '../data/defaultCurriculumData';
import {
  buildAutomaticCurriculumActivation,
  auditClassCaSelectionState,
  getEligibleMasterCaSubjects
} from '../services/curriculumActivationService';
import { getInstitutionProfile } from '../constants/institutionProfiles';
import {
  getCurriculumMappingTombstones,
  recordCurriculumMappingTombstones,
  clearCurriculumMappingTombstones
} from '../db/database';
import { useAppStore } from '../store/useAppStore';
import { CurriculumSubjectMapping, ExamResult, GradingRule } from '../types';

const RULES: GradingRule[] = [
  { id: 'g1', grade: 'A+', gpa: 5.0, minMarks: 80, maxMarks: 100, remarks: 'Outstanding' },
  { id: 'g2', grade: 'A', gpa: 4.0, minMarks: 70, maxMarks: 79, remarks: 'Excellent' },
  { id: 'g3', grade: 'A-', gpa: 3.5, minMarks: 60, maxMarks: 69, remarks: 'Very Good' },
  { id: 'g4', grade: 'B', gpa: 3.0, minMarks: 50, maxMarks: 59, remarks: 'Good' },
  { id: 'g5', grade: 'C', gpa: 2.0, minMarks: 40, maxMarks: 49, remarks: 'Satisfactory' },
  { id: 'g6', grade: 'D', gpa: 1.0, minMarks: 33, maxMarks: 39, remarks: 'Pass' },
  { id: 'g7', grade: 'F', gpa: 0.0, minMarks: 0, maxMarks: 32, remarks: 'Fail' }
];

describe('Curriculum Lifecycle, Single-Active CA Invariant, Migration & Pass-Logic Consistency', () => {
  beforeEach(async () => {
    await clearCurriculumMappingTombstones([
      'csm_sec2025_c7_154',
      'curr_nctb_2012::seven::general::154'
    ]);
    useAppStore.setState({ examResults: [], examTerms: [] });
  });

  it('1. Fresh onboarding NEVER auto-assigns all CA subjects to Class 6–8; eligible CA subjects remain in Master Subject Directory', () => {
    const seeded = ensureNctb2025CurriculumSeed(undefined, undefined);
    const isClass7Sec = (m: { classId?: string; className?: string }) =>
      m.classId === 'cls_seven' || /Class 7|Seven|সপ্তম/i.test(m.className || '');

    const autoAssignedSecCa = seeded.curriculumMappings.filter(
      m => m.curriculumId === defaultCurriculumId && isClass7Sec(m) && m.subjectType === 'continuous_assessment'
    );
    expect(autoAssignedSecCa).toHaveLength(0);

    const autoAssignedDakhilCa = seeded.curriculumMappings.filter(
      m => m.curriculumId === madrasahCurriculumId && /Dakhil 7|দাখিল ৭ম/i.test(m.className) && m.subjectType === 'continuous_assessment'
    );
    expect(autoAssignedDakhilCa).toHaveLength(0);

    // Eligible CA subjects are dynamically populated from Master Subject Directory
    const eligibleSec = getEligibleMasterCaSubjects({
      curriculumId: defaultCurriculumId,
      className: 'Seven',
      classId: 'cls_seven',
      masterSubjects: seeded.masterSubjects
    });
    expect(eligibleSec.length).toBeGreaterThanOrEqual(5);
    expect(eligibleSec.some(ms => ms.code === '134')).toBe(true);
    expect(eligibleSec.some(ms => ms.code === '151')).toBe(true);

    const eligibleDakhil = getEligibleMasterCaSubjects({
      curriculumId: madrasahCurriculumId,
      className: 'Dakhil 7',
      masterSubjects: seeded.masterSubjects
    });
    expect(eligibleDakhil.length).toBeGreaterThanOrEqual(4);
  });

  it('2. Enforces EXACTLY ONE active CA subject per class and handles replacement with & without existing marks (never transfers marks)', () => {
    const seeded = ensureNctb2025CurriculumSeed(undefined, undefined);
    useAppStore.setState({
      curriculumMappings: seeded.curriculumMappings,
      masterSubjects: seeded.masterSubjects,
      examTerms: [{ id: 'ex_draft', name: 'Half Yearly', year: '2026', status: 'Active', isPublished: false }] as any
    });

    const eligible = getEligibleMasterCaSubjects({
      curriculumId: defaultCurriculumId,
      className: 'Seven',
      classId: 'cls_seven',
      masterSubjects: seeded.masterSubjects
    });
    const agri = eligible.find(m => m.code === '134')!;
    const homeSci = eligible.find(m => m.code === '151')!;

    // Select first CA subject (Agriculture 134) — no existing marks, applies immediately
    const firstRes = useAppStore.getState().selectSingleClassCaSubject({
      curriculumId: defaultCurriculumId,
      classId: 'cls_seven',
      className: 'Seven',
      masterSubject: agri
    });
    expect(firstRes.applied).toBe(true);
    expect(firstRes.activatedMapping?.subjectCode).toBe('134');

    // Add an unpublished draft mark on Agriculture (134)
    const agriMappingId = firstRes.activatedMapping!.id;
    useAppStore.setState({
      examResults: [
        {
          id: `res_ex_draft_st1_${agriMappingId}`,
          examId: 'ex_draft',
          studentId: 'st1',
          subjectId: agriMappingId,
          subjectCode: '134',
          classId: 'cls_seven',
          cwMarksObtained: 18,
          practicalMarksObtained: 8,
          ctMarksObtained: 16,
          totalMarksObtained: 42
        }
      ]
    });

    // Attempting to switch to Home Science (151) without confirmation MUST require confirmation
    const unconfirmed = useAppStore.getState().selectSingleClassCaSubject({
      curriculumId: defaultCurriculumId,
      classId: 'cls_seven',
      className: 'Seven',
      masterSubject: homeSci,
      confirmReplacement: false
    });
    expect(unconfirmed.applied).toBe(false);
    expect(unconfirmed.requiresConfirmation).toBe(true);
    expect(unconfirmed.impactedMarkCount).toBe(1);
    expect(unconfirmed.impactedStudentCount).toBe(1);

    // Confirmed switch atomically deactivates Agriculture (134) and activates ONLY Home Science (151)
    const confirmed = useAppStore.getState().selectSingleClassCaSubject({
      curriculumId: defaultCurriculumId,
      classId: 'cls_seven',
      className: 'Seven',
      masterSubject: homeSci,
      confirmReplacement: true
    });
    expect(confirmed.applied).toBe(true);

    // Canonical resolver returns ONLY Home Science (151) — Agriculture (134) is excluded from all exam outputs
    const resolvedForReports = resolveClassCurriculumSubjects({
      curriculumMappings: useAppStore.getState().curriculumMappings,
      curriculums: useAppStore.getState().curriculums,
      targetClass: 'Seven',
      academicClasses: useAppStore.getState().academicClasses,
      academicGroups: useAppStore.getState().academicGroups
    });
    const activeCa = resolvedForReports.filter(
      m => m.subjectType === 'continuous_assessment' || m.passLogic === 'continuous_non_gpa'
    );
    expect(activeCa).toHaveLength(1);
    expect(activeCa[0].subjectCode).toBe('151');

    // Original historical mark on 134 is preserved untouched and NEVER silently transferred to 151
    const storedResults = useAppStore.getState().examResults;
    expect(storedResults).toHaveLength(1);
    expect(storedResults[0].subjectCode).toBe('134');
  });

  it('3. Existing installation upgrade with multiple active CA subjects flags status="multiple" instead of arbitrarily picking one', () => {
    const legacyMappings: CurriculumSubjectMapping[] = [
      {
        id: 'legacy_ca_134',
        curriculumId: defaultCurriculumId,
        classId: 'cls_seven',
        className: 'Seven',
        subjectCode: '134',
        name: 'Agriculture Studies',
        nameBn: 'কৃষিশিক্ষা',
        subjectType: 'continuous_assessment',
        passLogic: 'continuous_non_gpa',
        fullMarks: 50,
        passMarks: 17,
        isActive: true
      },
      {
        id: 'legacy_ca_151',
        curriculumId: defaultCurriculumId,
        classId: 'cls_seven',
        className: 'Seven',
        subjectCode: '151',
        name: 'Home Science',
        nameBn: 'গার্হস্থ্যবিজ্ঞান',
        subjectType: 'continuous_assessment',
        passLogic: 'continuous_non_gpa',
        fullMarks: 50,
        passMarks: 17,
        isActive: true
      }
    ];

    const audit = auditClassCaSelectionState({
      curriculumId: defaultCurriculumId,
      classId: 'cls_seven',
      className: 'Seven',
      curriculumMappings: legacyMappings,
      academicClasses: useAppStore.getState().academicClasses
    });
    expect(audit.status).toBe('multiple');
    expect(audit.activeCaMappings).toHaveLength(2);
  });

  it('4. Deleted curriculum subject NEVER resurrects across ensureNctb2025CurriculumSeed or buildAutomaticCurriculumActivation on restart', async () => {
    const initial = ensureNctb2025CurriculumSeed(undefined, undefined);
    const isClass7 = (m: { classId?: string; className?: string }) =>
      m.classId === 'cls_seven' || m.classId === 'cls_7' || /Class 7|Seven|সপ্তম/i.test(m.className || '');
    const targetSub = initial.curriculumMappings.find(
      m => m.curriculumId === defaultCurriculumId && isClass7(m) && m.subjectCode === '154'
    );
    expect(targetSub).toBeDefined();

    const deletedId = targetSub!.id;
    const deletedKey = computeCanonicalCurriculumMappingKey(targetSub!);

    await recordCurriculumMappingTombstones([deletedId, deletedKey]);
    const remainingMappings = initial.curriculumMappings.filter(m => m.id !== deletedId);
    const tombstones = await getCurriculumMappingTombstones();

    const afterSeed = ensureNctb2025CurriculumSeed(remainingMappings, initial.masterSubjects, tombstones);
    expect(afterSeed.curriculumMappings.some(m => m.id === deletedId)).toBe(false);

    const profile = getInstitutionProfile('secondary', 'mpo');
    const afterActivate = buildAutomaticCurriculumActivation({
      profile,
      academicClasses: useAppStore.getState().academicClasses,
      academicGroups: useAppStore.getState().academicGroups,
      existingCurriculums: useAppStore.getState().curriculums,
      existingMasterSubjects: afterSeed.masterSubjects,
      existingMappings: afterSeed.curriculumMappings,
      deletedTombstones: tombstones
    });

    expect(afterActivate.curriculumMappings.some(m => m.id === deletedId)).toBe(false);
    expect(afterActivate.subjects.some(s => isClass7(s) && s.code === '154')).toBe(false);
  });

  it('5. Class 7 Bangla 1st Paper CQ+MCQ=33 matches 100% between Mark Entry and Marksheet under Combined & Separate Pass rules', () => {
    const bangla1Combined: CurriculumSubjectMapping = {
      id: 'csm_c7_101',
      curriculumId: defaultCurriculumId,
      className: 'Class 7',
      subjectCode: '101',
      name: 'Bangla 1st Paper',
      nameBn: 'বাংলা ১ম পত্র',
      fullMarks: 100,
      passMarks: 33,
      cqMarks: 70,
      cqPassMarks: 23,
      mcqMarks: 30,
      mcqPassMarks: 10,
      subjectType: 'compulsory',
      cqMcqPassType: 'combined',
      paperPassType: 'separate',
      passLogic: 'individual_separator'
    };

    expect(resolveCqMcqPassMode(bangla1Combined)).toBe('combined');
    expect(isCombinedPaperSubjectConfig(bangla1Combined)).toBe(false);

    const markEntryEval = evaluateSubjectMarks({ cq: 20, mcq: 13, practical: null, continuous: null }, bangla1Combined, RULES);
    expect(markEntryEval.isPassed).toBe(true);
    expect(markEntryEval.grade).toBe('D');

    const results: ExamResult[] = [
      { id: 'res_ex1_st1_101', examId: 'ex1', studentId: 'st1', subjectId: bangla1Combined.id, cqMarksObtained: 20, mcqMarksObtained: 13 }
    ];
    const summary = calculateStudentExamSummary('st1', [bangla1Combined], results, 'ex1', RULES);
    expect(summary.isPassed).toBe(true);
    expect(summary.subjectReports[0].evaluation.isPassed).toBe(true);
    expect(summary.subjectReports[0].evaluation.grade).toBe('D');

    // Separate Pass fails consistently in BOTH Mark Entry and Marksheet when CQ < 23
    const bangla1Sep: CurriculumSubjectMapping = { ...bangla1Combined, cqMcqPassType: 'separate' };
    expect(evaluateSubjectMarks({ cq: 20, mcq: 13, practical: null, continuous: null }, bangla1Sep, RULES).isPassed).toBe(false);
    expect(calculateStudentExamSummary('st1', [bangla1Sep], results, 'ex1', RULES).isPassed).toBe(false);
  });
});
