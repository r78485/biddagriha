import { describe, it, expect, beforeEach } from 'vitest';
import {
  calculateStudentExamSummary,
  calculateClassMeritList
} from '../utils/examCalculations';
import { formatStudentResultStatus } from '../utils/examReportUtils';
import {
  useAppStore,
  defaultSystemFontSettings
} from '../store/useAppStore';
import {
  getExamResultTombstones,
  recordExamResultTombstones,
  clearExamResultTombstones
} from '../db/database';
import { getActiveSystemFontFamilies } from '../utils/fontLoader';
import {
  ALL_INSTITUTION_PROFILES,
  INSTITUTION_TYPE_CATALOG,
  getInstitutionProfile,
  validateInstitutionIdentifiers,
  inferLegacyInstitutionProfile,
  needsInstitutionProfileConfirmation,
  buildClassesForInstitutionProfile
} from '../constants/institutionProfiles';
import { APP_VERSION } from '../constants/version';
import { ExamResult, GradingRule, SubjectItem } from '../types';

const RULES: GradingRule[] = [
  { id: 'g1', grade: 'A+', gpa: 5.0, minMarks: 80, maxMarks: 100, remarks: 'Outstanding' },
  { id: 'g2', grade: 'A', gpa: 4.0, minMarks: 70, maxMarks: 79, remarks: 'Excellent' },
  { id: 'g3', grade: 'A-', gpa: 3.5, minMarks: 60, maxMarks: 69, remarks: 'Very Good' },
  { id: 'g4', grade: 'B', gpa: 3.0, minMarks: 50, maxMarks: 59, remarks: 'Good' },
  { id: 'g5', grade: 'C', gpa: 2.0, minMarks: 40, maxMarks: 49, remarks: 'Satisfactory' },
  { id: 'g6', grade: 'D', gpa: 1.0, minMarks: 33, maxMarks: 39, remarks: 'Pass' },
  { id: 'g7', grade: 'F', gpa: 0.0, minMarks: 0, maxMarks: 32, remarks: 'Fail' }
];

const makeSubject = (idx: number): SubjectItem => ({
  id: `sub_${idx}`,
  code: `${100 + idx}`,
  name: `Subject ${idx}`,
  nameBn: `বিষয় ${idx}`,
  className: 'Class 8',
  fullMarks: 100,
  passMarks: 33,
  cqMarks: 70,
  mcqMarks: 30
});

const TEN_SUBJECTS: SubjectItem[] = Array.from({ length: 10 }, (_, i) => makeSubject(i + 1));

const makeResult = (
  studentId: string,
  subjectId: string,
  cq: number,
  mcq: number,
  overrides: Partial<ExamResult> = {}
): ExamResult => ({
  id: `res_exam1_${studentId}_${subjectId}`,
  examId: 'exam1',
  studentId,
  subjectId,
  cq,
  mcq,
  cqMarksObtained: cq,
  mcqMarksObtained: mcq,
  total: cq + mcq,
  totalMarksObtained: cq + mcq,
  grade: cq + mcq >= 33 ? 'A' : 'F',
  gpa: cq + mcq >= 33 ? '4.00' : '0.00',
  isPassed: cq + mcq >= 33,
  ...overrides
});

describe('1. Merit Ranking Algorithm — Failed Subject Count Priority (Total Marks Based)', () => {
  it('ranks 0-fail > 1-fail > 2-fail > 3-fail strictly regardless of higher raw total marks', () => {
    const subjects = TEN_SUBJECTS.slice(0, 5);

    // Student A: Passed all 5 (total 250)
    const resA = subjects.map((s) => makeResult('st_pass', s.id, 35, 15));
    // Student B: Failed 1 subject, high total (4*90 + 20 = 380)
    const resB = [
      makeResult('st_fail1_hi', 'sub_1', 65, 25),
      makeResult('st_fail1_hi', 'sub_2', 65, 25),
      makeResult('st_fail1_hi', 'sub_3', 65, 25),
      makeResult('st_fail1_hi', 'sub_4', 65, 25),
      makeResult('st_fail1_hi', 'sub_5', 15, 5)
    ];
    // Student C: Failed 1 subject, lower total (4*60 + 20 = 260)
    const resC = [
      makeResult('st_fail1_lo', 'sub_1', 45, 15),
      makeResult('st_fail1_lo', 'sub_2', 45, 15),
      makeResult('st_fail1_lo', 'sub_3', 45, 15),
      makeResult('st_fail1_lo', 'sub_4', 45, 15),
      makeResult('st_fail1_lo', 'sub_5', 15, 5)
    ];
    // Student D: Failed 2 subjects, VERY high total (3*100 + 30 + 30 = 360 > Student C's 260!)
    const resD = [
      makeResult('st_fail2_hi', 'sub_1', 70, 30),
      makeResult('st_fail2_hi', 'sub_2', 70, 30),
      makeResult('st_fail2_hi', 'sub_3', 70, 30),
      makeResult('st_fail2_hi', 'sub_4', 20, 10),
      makeResult('st_fail2_hi', 'sub_5', 20, 10)
    ];
    // Student E: Failed 3 subjects
    const resE = [
      makeResult('st_fail3', 'sub_1', 70, 30),
      makeResult('st_fail3', 'sub_2', 70, 30),
      makeResult('st_fail3', 'sub_3', 20, 10),
      makeResult('st_fail3', 'sub_4', 20, 10),
      makeResult('st_fail3', 'sub_5', 20, 10)
    ];
    // Student F: Completely absent
    const resF: ExamResult[] = [];

    const allResults = [...resA, ...resB, ...resC, ...resD, ...resE, ...resF];
    const studentIds = ['st_fail3', 'st_fail2_hi', 'st_fail1_lo', 'st_fail1_hi', 'st_pass', 'st_absent'];
    const summaries = studentIds.map((id) =>
      calculateStudentExamSummary(id, subjects, allResults, 'exam1', RULES)
    );

    const ranked = calculateClassMeritList(
      summaries,
      { st_pass: 5, st_fail1_hi: 2, st_fail1_lo: 3, st_fail2_hi: 1, st_fail3: 4, st_absent: 6 },
      'total_marks'
    );

    expect(ranked.map((r) => r.studentId)).toEqual([
      'st_pass',
      'st_fail1_hi',
      'st_fail1_lo',
      'st_fail2_hi',
      'st_fail3',
      'st_absent'
    ]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 0]);
  });

  it('preserves existing GPA Based ranking logic unchanged', () => {
    const subjects = TEN_SUBJECTS.slice(0, 3);
    // High GPA (5.0), lower total (240)
    const resGpa = subjects.map((s) => makeResult('st_gpa', s.id, 55, 25)); // 80 each = 240, GPA 5.0
    // Lower GPA (4.67), higher total (254: 95 + 95 + 64)
    const resMarks = [
      makeResult('st_marks', 'sub_1', 68, 27), // 95 (5.0)
      makeResult('st_marks', 'sub_2', 68, 27), // 95 (5.0)
      makeResult('st_marks', 'sub_3', 44, 20)  // 64 (3.5)
    ];
    const all = [...resGpa, ...resMarks];
    const summaries = ['st_marks', 'st_gpa'].map((id) =>
      calculateStudentExamSummary(id, subjects, all, 'exam1', RULES)
    );

    const rankedGpa = calculateClassMeritList(summaries, { st_gpa: 2, st_marks: 1 }, 'gpa');
    expect(rankedGpa[0].studentId).toBe('st_gpa');
    expect(rankedGpa[1].studentId).toBe('st_marks');
  });
});

describe('2. Result Processing & Absence Separation (Zero Double Counting)', () => {
  it('treats 1 unentered subject out of 10 (with 3 written fails) as অকৃত: ৩, অনু: ১ without double counting or coercing to 0', () => {
    // 10 subjects: 6 passed, 3 written fails, 1 NOT ENTERED
    const results: ExamResult[] = [
      makeResult('st_1', 'sub_1', 50, 20),
      makeResult('st_1', 'sub_2', 50, 20),
      makeResult('st_1', 'sub_3', 50, 20),
      makeResult('st_1', 'sub_4', 50, 20),
      makeResult('st_1', 'sub_5', 50, 20),
      makeResult('st_1', 'sub_6', 50, 20),
      makeResult('st_1', 'sub_7', 10, 5), // written fail 1
      makeResult('st_1', 'sub_8', 0, 0),  // actual zero = written fail 2
      makeResult('st_1', 'sub_9', 15, 5)  // written fail 3
      // sub_10 intentionally NOT ENTERED
    ];

    const summary = calculateStudentExamSummary('st_1', TEN_SUBJECTS, results, 'exam1', RULES);

    expect(summary.isPassed).toBe(false);
    expect(summary.failedWrittenSubjectCount).toBe(3);
    expect(summary.absentSubjectCount).toBe(1);
    expect(summary.notEnteredSubjectCount).toBe(1);
    expect(summary.failedSubjectCount).toBe(4); // 3 written fails + 1 absent (NO double counting)

    // Verify Actual Zero vs Not Entered preservation
    const zeroReport = summary.subjectReports.find((r) => r.subject.id === 'sub_8')!;
    expect(zeroReport.hasMarks).toBe(true);
    expect(zeroReport.cellStates.cq).toBe('zero');
    expect(zeroReport.scores.cq).toBe(0);

    const missingReport = summary.subjectReports.find((r) => r.subject.id === 'sub_10')!;
    expect(missingReport.hasMarks).toBe(false);
    expect(missingReport.isNotEntered).toBe(true);
    expect(missingReport.cellStates.cq).toBe('not_entered');
    expect(missingReport.scores.cq).toBeNull(); // NEVER coerced to 0!

    // Verify bilingual status strings
    expect(formatStudentResultStatus(summary, true, { compact: true })).toBe('অকৃত: ৩, অনু: ১');
    expect(formatStudentResultStatus(summary, false, { compact: true })).toBe('Fail: 3, Abs: 1');
    expect(formatStudentResultStatus(summary, true, { compact: false })).toBe('অকৃতকার্য: ৩, অনুপস্থিত: ১');
    expect(formatStudentResultStatus(summary, false, { compact: false })).toBe('Failed: 3, Absent: 1');
  });
});

describe('3. Marks Deletion Persistence & Resurrection Prevention', () => {
  beforeEach(async () => {
    useAppStore.setState({ examResults: [] });
    await clearExamResultTombstones(['res_exam1_st1_sub_1']);
  });

  it('removes cleared marks atomically from store and records tombstones to prevent resurrection', async () => {
    const entry1 = makeResult('st1', 'sub_1', 55, 25);
    const entry2 = makeResult('st2', 'sub_1', 60, 20);

    useAppStore.getState().saveExamResults([entry1, entry2]);
    expect(useAppStore.getState().examResults).toHaveLength(2);

    // Clear st1's mark while keeping st2 untouched
    useAppStore.getState().saveExamResults([entry2], [entry1.id]);

    const remaining = useAppStore.getState().examResults;
    expect(remaining).toHaveLength(1);
    expect(remaining[0].studentId).toBe('st2');

    // Verify tombstone recorded durably
    await recordExamResultTombstones([entry1.id]);
    const tombstones = await getExamResultTombstones();
    expect(tombstones.has(entry1.id)).toBe(true);

    // Re-entering mark clears tombstone cleanly
    await clearExamResultTombstones([entry1.id]);
    const afterClear = await getExamResultTombstones();
    expect(afterClear.has(entry1.id)).toBe(false);
  });
});

describe('4. System-Wide Default Font (Noto Serif Bengali)', () => {
  it('sets Noto Serif Bengali as the default Bengali font on fresh installation', () => {
    expect(defaultSystemFontSettings.defaultBengaliFont).toBe('Noto Serif Bengali');
    const active = getActiveSystemFontFamilies();
    expect(active.bengaliFont).toBe('Noto Serif Bengali');
    expect(active.cssFontStack).toContain('Noto Serif Bengali');
  });
});

describe('5. Universal Institution Onboarding & Multi-Level Profile Architecture', () => {
  it('supports all 5 Bangladesh institution types and all 14 subtypes', () => {
    expect(INSTITUTION_TYPE_CATALOG).toHaveLength(5);
    expect(ALL_INSTITUTION_PROFILES).toHaveLength(14);

    // Multi-level School & College supports both secondary & higher_secondary
    const sc = getInstitutionProfile('school_and_college', 'mpo');
    expect(sc.educationLevels).toContain('secondary');
    expect(sc.educationLevels).toContain('higher_secondary');
    expect(buildClassesForInstitutionProfile(sc).map((c) => c.id)).toContain('cls_12');

    // Multi-level Alim Madrasah supports ebtedayee, dakhil & alim
    const alim = getInstitutionProfile('madrasah', 'alim');
    expect(alim.educationLevels).toEqual(['ebtedayee', 'dakhil', 'alim']);
    expect(alim.defaultBoard).toContain('Madrasah');
  });

  it('never forces inapplicable identifiers on Kindergarten or Government Primary', () => {
    const kg = getInstitutionProfile('primary', 'kindergarten');
    expect(kg.identifiers.mpoCode.applicable).toBe(false);
    expect(kg.identifiers.eiin.required).toBe(false);

    const validation = validateInstitutionIdentifiers({ name: 'Sunshine KG', eiin: '' }, kg, false);
    expect(validation.valid).toBe(true);

    // Whereas MPO Secondary requires EIIN
    const secMpo = getInstitutionProfile('secondary', 'mpo');
    expect(secMpo.identifiers.mpoCode.applicable).toBe(true);
    expect(secMpo.identifiers.eiin.required).toBe(true);
    const secFail = validateInstitutionIdentifiers({ name: 'Model High School', eiin: '' }, secMpo, false);
    expect(secFail.valid).toBe(false);
  });

  it('handles backward-compatible legacy institution migration without forcing re-onboarding', () => {
    const legacy = { name: 'Adarsha High School', mpoCode: '2601041301', eiin: '105882' };
    expect(needsInstitutionProfileConfirmation(legacy)).toBe(true);
    const inferred = inferLegacyInstitutionProfile(legacy);
    expect(inferred.type).toBe('secondary');
    expect(inferred.subtype).toBe('mpo');
    expect(inferred.confidence).toBe('high');

    // Once confirmed via applyInstitutionProfile, banner no longer prompts
    useAppStore.getState().updateInstitution(legacy);
    useAppStore.getState().applyInstitutionProfile('secondary', 'mpo', { markConfirmed: true });
    expect(needsInstitutionProfileConfirmation(useAppStore.getState().institution)).toBe(false);
  });

  it('preserves canonical release version 1.1.1 without unauthorized version bumps', () => {
    expect(APP_VERSION).toBe('1.1.1');
  });
});
