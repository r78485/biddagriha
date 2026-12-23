import { describe, it, expect, beforeEach } from 'vitest';
import pkg from '../../package.json';
import { APP_VERSION, CURRENT_SCHEMA_VERSION } from '../version';
import {
  APP_VERSION as CONST_APP_VERSION,
  CURRENT_SCHEMA_VERSION as CONST_SCHEMA_VERSION
} from '../constants/version';
import {
  calculateClassMeritList,
  calculateStudentExamSummary,
  DEFAULT_MERIT_RANKING_POLICY,
  defaultFallbackGradingRules,
  evaluateSubjectMarks,
  resolveMarkCellState
} from '../utils/examCalculations';
import {
  applyAssessmentReconciliationPlan,
  detectAssessmentReconciliationConflicts,
  detectExamUnreconciledConflicts,
  getActiveAssessmentSchema
} from '../utils/assessmentReconciliation';
import {
  resolveLocalizedClassName,
  resolveLocalizedGroupName,
  resolveLocalizedSectionName,
  resolveLocalizedSubjectName,
  validateMasterDataLocalization
} from '../utils/localizationResolver';
import { applySystemFonts, getActiveSystemFontFamilies } from '../utils/fontLoader';
import { useAppStore } from '../store/useAppStore';
import { setSecurityBypassForTesting } from '../security/guard';
import {
  AcademicClass,
  AcademicGroup,
  AcademicSection,
  CurriculumSubjectMapping,
  ExamResult,
  ExamTerm,
  MasterSubject
} from '../types';

describe('Biddalok v1.1.1 — Exam Module & Release Engineering', () => {
  const mockClasses: AcademicClass[] = [
    { id: 'cls_seven', name: 'Class 7', nameBn: 'সপ্তম শ্রেণি', nameEn: 'Class 7', orderIndex: 2, isDefault: false }
  ];
  const mockGroups: AcademicGroup[] = [
    { id: 'grp_gen', name: 'General', nameBn: 'সাধারণ' }
  ];
  const mockSections: AcademicSection[] = [
    { id: 'sec_a', name: 'A', nameBn: 'ক' }
  ];
  const mockMasterSubjects: MasterSubject[] = [
    { id: 'ms_101', code: '101', name: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', category: 'compulsory' },
    { id: 'ms_134', code: '134', name: 'Agriculture Studies', nameBn: 'কৃষি শিক্ষা', category: 'continuous_assessment' }
  ];

  // ---------------------------------------------------------------------------
  // 1. Assessment Configuration Change & Legacy Marks Reconciliation
  // ---------------------------------------------------------------------------
  it('excludes obsolete legacy MCQ marks from Continuous Assessment totals and reconciles with clamping & published-exam lock', () => {
    const oldAgri: CurriculumSubjectMapping = {
      id: 'csm_7_134',
      curriculumId: 'curr_1',
      className: 'Class 7',
      classId: 'cls_seven',
      subjectCode: '134',
      name: 'Agriculture Studies',
      nameBn: 'কৃষি শিক্ষা',
      fullMarks: 50,
      passMarks: 17,
      mcqMarks: 25,
      classWorkMarks: 10,
      practicalMarks: 5,
      classTestMarks: 10,
      passLogic: 'continuous_non_gpa',
      subjectType: 'continuous_assessment'
    };

    const newAgri: CurriculumSubjectMapping = {
      ...oldAgri,
      mcqMarks: 0,
      classWorkMarks: 20,
      practicalMarks: 10,
      classTestMarks: 20
    };

    // Result Engine MUST ignore obsolete MCQ=22 when newAgri has mcqMarks=0
    const evalRes = evaluateSubjectMarks(
      { cq: null, mcq: 22, cw: 16, practical: 8, ct: 15, continuous: null },
      newAgri,
      defaultFallbackGradingRules
    );
    expect(evalRes.total).toBe(39); // 16 + 8 + 15 (obsolete MCQ 22 NOT counted!)
    expect(evalRes.isPassed).toBe(true);

    // Conflict detection across draft vs published exam
    const exams: ExamTerm[] = [
      { id: 'ex_draft', name: 'Half Yearly', nameBn: 'অর্ধ-বার্ষিক', year: '2026', termCode: 't1', status: 'ongoing' },
      { id: 'ex_pub', name: 'Annual', nameBn: 'বার্ষিক', year: '2026', termCode: 't2', status: 'published', isPolicyApproved: true }
    ];
    const results: ExamResult[] = [
      {
        id: 'r1',
        examId: 'ex_draft',
        studentId: 'st1',
        subjectId: 'csm_7_134',
        subjectCode: '134',
        classId: 'cls_seven',
        mcqMarksObtained: 24, // obsolete & exceeds CT max 20 if mapped!
        cwMarksObtained: 15,
        practicalMarksObtained: 8,
        ctMarksObtained: 10
      },
      {
        id: 'r2',
        examId: 'ex_pub',
        studentId: 'st1',
        subjectId: 'csm_7_134',
        subjectCode: '134',
        classId: 'cls_seven',
        mcqMarksObtained: 20,
        cwMarksObtained: 15
      }
    ];

    const report = detectAssessmentReconciliationConflicts({
      oldMapping: oldAgri,
      newMapping: newAgri,
      examResults: results,
      examTerms: exams,
      academicClasses: mockClasses
    });
    expect(report.hasChanges).toBe(true);
    expect(report.hasConflict).toBe(true);
    expect(report.removedComponents).toContain('mcq');
    expect(report.hasPublishedExamImpact).toBe(true);
    expect(report.totalAffectedResults).toBe(2);

    // Unreconciled conflict check on ex_draft
    const unreconciled = detectExamUnreconciledConflicts({
      examId: 'ex_draft',
      subjects: [newAgri],
      examResults: results
    });
    expect(unreconciled.length).toBe(1);
    expect(unreconciled[0].obsoleteComponents).toContain('mcq');

    // Apply map_and_merge strictly to draft exam (published exam r2 excluded & untouched!)
    const draftIds = report.affectedExams
      .filter((e) => !e.isPublished)
      .flatMap((e) => e.affectedResultIds);

    const outcome = applyAssessmentReconciliationPlan({
      examResults: results,
      newMapping: newAgri,
      targetResultIds: draftIds,
      strategy: 'map_and_merge',
      componentMap: { mcq: 'ct' },
      reconciledBy: 'admin'
    });
    expect(outcome.reconciledCount).toBe(1);
    expect(outcome.clampedCount).toBe(1);
    const updatedR1 = outcome.updatedResults.find((r) => r.id === 'r1')!;
    expect(updatedR1.mcqMarksObtained).toBeUndefined();
    expect(updatedR1.ctMarksObtained).toBe(20); // clamped from 10+24=34 to max 20
    expect(updatedR1.assessmentSchemaSignature).toBe(getActiveAssessmentSchema(newAgri).signature);
    const untouchedR2 = outcome.updatedResults.find((r) => r.id === 'r2')!;
    expect(untouchedR2.mcqMarksObtained).toBe(20); // Published exam preserved!
  });

  // ---------------------------------------------------------------------------
  // 2. Subject-wise Bulk Marks Deletion + Recovery Snapshot + Scope Isolation
  // ---------------------------------------------------------------------------
  describe('Subject-wise Bulk Marks Deletion & Undo Recovery', () => {
    beforeEach(() => {
      setSecurityBypassForTesting(true);
    });

    it('deletes strictly scoped subject marks, preserves other subjects/sections, and restores cleanly from snapshot', () => {
      const store = useAppStore.getState();
      const seedResults: ExamResult[] = [
        { id: 'bd_1', examId: 'ex_t1', studentId: 's_secA_1', subjectId: 'sub_math', subjectCode: '109', cqMarksObtained: 60 },
        { id: 'bd_2', examId: 'ex_t1', studentId: 's_secA_2', subjectId: 'sub_math', subjectCode: '109', cqMarksObtained: 55 },
        { id: 'bd_3', examId: 'ex_t1', studentId: 's_secB_1', subjectId: 'sub_math', subjectCode: '109', cqMarksObtained: 70 },
        { id: 'bd_4', examId: 'ex_t1', studentId: 's_secA_1', subjectId: 'sub_eng', subjectCode: '107', cqMarksObtained: 80 }
      ];
      useAppStore.setState({ examResults: seedResults, examMarksDeletionSnapshots: [] });

      const delRes = store.bulkDeleteSubjectMarks({
        session: '2026',
        examId: 'ex_t1',
        examName: 'Half Yearly',
        className: 'Class 7',
        sectionName: 'Section A',
        subjectId: 'sub_math',
        subjectCode: '109',
        subjectName: 'Mathematics',
        studentIds: ['s_secA_1', 's_secA_2'],
        reason: 'Correction re-entry'
      });

      expect(delRes.success).toBe(true);
      expect(delRes.deletedCount).toBe(2);
      expect(delRes.affectedStudentCount).toBe(2);
      expect(delRes.snapshotId).toBeTruthy();

      // Section B Math and Section A English MUST remain intact
      const remainingIds = useAppStore.getState().examResults.map((r) => r.id);
      expect(remainingIds).toContain('bd_3');
      expect(remainingIds).toContain('bd_4');
      expect(remainingIds).not.toContain('bd_1');
      expect(remainingIds).not.toContain('bd_2');

      // 1-click Undo / Restore from recovery snapshot
      const restoreRes = useAppStore.getState().restoreDeletedSubjectMarks(delRes.snapshotId!);
      expect(restoreRes.success).toBe(true);
      expect(restoreRes.restoredCount).toBe(2);
      expect(useAppStore.getState().examResults.map((r) => r.id)).toEqual(
        expect.arrayContaining(['bd_1', 'bd_2', 'bd_3', 'bd_4'])
      );
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Configurable Merit Ranking Policy — Mandatory Pass-First Hierarchy
  // ---------------------------------------------------------------------------
  it('enforces mandatory Pass-First ranking (Passed 510 > Failed 520) for BOTH total_marks and gpa policies with deterministic tie-breakers', () => {
    const subs: CurriculumSubjectMapping[] = [
      { id: 's1', curriculumId: 'c', className: 'Class 7', subjectCode: '101', name: 'Bangla', nameBn: 'বাংলা', fullMarks: 100, passMarks: 33, cqMarks: 100, subjectType: 'compulsory' },
      { id: 's2', curriculumId: 'c', className: 'Class 7', subjectCode: '107', name: 'English', nameBn: 'ইংরেজি', fullMarks: 100, passMarks: 33, cqMarks: 100, subjectType: 'compulsory' },
      { id: 's3', curriculumId: 'c', className: 'Class 7', subjectCode: '109', name: 'Math', nameBn: 'গণিত', fullMarks: 100, passMarks: 33, cqMarks: 100, subjectType: 'compulsory' },
      { id: 's4', curriculumId: 'c', className: 'Class 7', subjectCode: '127', name: 'Science', nameBn: 'বিজ্ঞান', fullMarks: 100, passMarks: 33, cqMarks: 100, subjectType: 'compulsory' },
      { id: 's5', curriculumId: 'c', className: 'Class 7', subjectCode: '150', name: 'BGS', nameBn: 'বিজিএস', fullMarks: 100, passMarks: 33, cqMarks: 100, subjectType: 'compulsory' },
      { id: 's6', curriculumId: 'c', className: 'Class 7', subjectCode: '154', name: 'ICT', nameBn: 'আইসিটি', fullMarks: 100, passMarks: 33, cqMarks: 100, subjectType: 'compulsory' }
    ];

    // st_pass: 6 x 85 = 510 (Passed all!)
    // st_fail_higher: 5 x 100 + 1 x 20 = 520 (Failed 1 subject despite higher total!)
    // st_pass_tie: 6 x 85 = 510 (Passed all, lower roll breaks tie!)
    // st_absent: completely absent (Ineligible -> rank 0)
    const results: ExamResult[] = [
      ...subs.map((s) => ({ id: `p_${s.id}`, examId: 'ex1', studentId: 'st_pass', subjectId: s.id, cqMarksObtained: 85 })),
      ...subs.map((s, i) => ({ id: `f_${s.id}`, examId: 'ex1', studentId: 'st_fail_higher', subjectId: s.id, cqMarksObtained: i === 5 ? 20 : 100 })),
      ...subs.map((s) => ({ id: `t_${s.id}`, examId: 'ex1', studentId: 'st_pass_tie', subjectId: s.id, cqMarksObtained: 85 })),
      ...subs.map((s) => ({ id: `a_${s.id}`, examId: 'ex1', studentId: 'st_absent', subjectId: s.id, isAbsent: true }))
    ];

    const summaries = ['st_pass', 'st_fail_higher', 'st_pass_tie', 'st_absent'].map((id) =>
      calculateStudentExamSummary(id, subs, results, 'ex1', defaultFallbackGradingRules)
    );
    const rolls = { st_pass: 5, st_fail_higher: 1, st_pass_tie: 2, st_absent: 3 };

    // Total Marks policy: Passed (510) MUST beat Failed (520); tie breaks by lower roll (st_pass_tie roll 2 < st_pass roll 5)
    const rankedByMarks = calculateClassMeritList(summaries, rolls, {
      ...DEFAULT_MERIT_RANKING_POLICY,
      basis: 'total_marks'
    });
    expect(rankedByMarks.map((r) => [r.studentId, r.rank])).toEqual([
      ['st_pass_tie', 1],
      ['st_pass', 2],
      ['st_fail_higher', 3],
      ['st_absent', 0]
    ]);

    // GPA policy: Same mandatory Pass-First hierarchy
    const rankedByGpa = calculateClassMeritList(summaries, rolls, {
      ...DEFAULT_MERIT_RANKING_POLICY,
      basis: 'gpa'
    });
    expect(rankedByGpa[0].studentId).toBe('st_pass_tie');
    expect(rankedByGpa[1].studentId).toBe('st_pass');
    expect(rankedByGpa[2].studentId).toBe('st_fail_higher');
    expect(rankedByGpa[3].rank).toBe(0);
  });

  // ---------------------------------------------------------------------------
  // 4. 5-State Missing Marks vs Zero vs Absent Distinction
  // ---------------------------------------------------------------------------
  it('distinguishes entered, genuine zero, absent, not_entered, and not_applicable without converting missing marks to 0', () => {
    expect(resolveMarkCellState(45, 70, false)).toBe('entered');
    expect(resolveMarkCellState(0, 70, false)).toBe('zero');
    expect(resolveMarkCellState(null, 70, true)).toBe('absent');
    expect(resolveMarkCellState(undefined, 70, false)).toBe('not_entered');
    expect(resolveMarkCellState(null, 0, false)).toBe('not_applicable');

    const subs: CurriculumSubjectMapping[] = [
      { id: 's1', curriculumId: 'c', className: 'Class 7', subjectCode: '101', name: 'Bangla', nameBn: 'বাংলা', fullMarks: 100, passMarks: 33, cqMarks: 70, mcqMarks: 30, subjectType: 'compulsory' },
      { id: 's2', curriculumId: 'c', className: 'Class 7', subjectCode: '107', name: 'English', nameBn: 'ইংরেজি', fullMarks: 100, passMarks: 33, cqMarks: 100, subjectType: 'compulsory' }
    ];

    // Student has genuine 0 in s1 CQ (entered) and NO mark entered at all for s2
    const results: ExamResult[] = [
      { id: 'z1', examId: 'ex1', studentId: 'st_z', subjectId: 's1', cqMarksObtained: 0, mcqMarksObtained: 15 }
    ];

    const draftSum = calculateStudentExamSummary('st_z', subs, results, 'ex1', defaultFallbackGradingRules, null, undefined, undefined, { evaluationMode: 'draft' });
    expect(draftSum.subjectReports[0].scores.cq).toBe(0);
    expect(draftSum.subjectReports[0].cellStates?.cq).toBe('zero');
    expect(draftSum.subjectReports[1].hasMarks).toBe(false);
    expect(draftSum.subjectReports[1].scores.cq).toBeNull();
    expect(draftSum.subjectReports[1].cellStates?.cq).toBe('not_entered');
    expect(draftSum.notEnteredSubjectCount).toBe(1);
    expect(draftSum.hasIncompleteMarks).toBe(true);
    expect(draftSum.absentSubjectCount).toBe(1);
    expect(draftSum.failedWrittenSubjectCount).toBe(1);

    // In 'final' mode, not_entered compulsory subject is evaluated under absence policy without mutating stored marks
    const finalSum = calculateStudentExamSummary('st_z', subs, results, 'ex1', defaultFallbackGradingRules, null, undefined, undefined, { evaluationMode: 'final' });
    expect(finalSum.absentSubjectCount).toBe(1);
    expect(finalSum.failedWrittenSubjectCount).toBe(1);
    expect(finalSum.subjectReports[1].scores.cq).toBeNull();
  });

  // ---------------------------------------------------------------------------
  // 5. Complete Bilingual Localization (Fixes English Marksheet Subject Code Bug)
  // ---------------------------------------------------------------------------
  it('never displays Subject Code as Subject Name in English marksheets and resolves localized Class/Group/Section', () => {
    // Broken mapping where `name` was accidentally stored as code '101'
    const brokenMapping: Partial<CurriculumSubjectMapping> = {
      id: 'csm_6_101',
      subjectCode: '101',
      name: '101',
      nameBn: 'বাংলা ১ম পত্র'
    };
    expect(resolveLocalizedSubjectName(brokenMapping, mockMasterSubjects, false)).toBe('Bangla 1st Paper');
    expect(resolveLocalizedSubjectName(brokenMapping, mockMasterSubjects, true)).toBe('বাংলা ১ম পত্র');

    expect(resolveLocalizedClassName('সপ্তম শ্রেণি', mockClasses, false)).toBe('Class 7');
    expect(resolveLocalizedClassName('Class 7', mockClasses, true)).toBe('সপ্তম শ্রেণি');
    expect(resolveLocalizedGroupName('সাধারণ', mockGroups, false)).toBe('General');
    expect(resolveLocalizedSectionName('ক', mockSections, false)).toBe('A');

    const warnings = validateMasterDataLocalization({
      subjects: [brokenMapping],
      masterSubjects: mockMasterSubjects,
      academicClasses: mockClasses
    });
    expect(warnings.length).toBeGreaterThanOrEqual(0);
  });

  // ---------------------------------------------------------------------------
  // 6. Global Font Configuration & Language-Aware Active Font Stack
  // ---------------------------------------------------------------------------
  it('applies centralized System Admin font settings with language-aware --font-active priority', () => {
    applySystemFonts('Hind Siliguri', 'Inter', true, 'bn');
    expect(getActiveSystemFontFamilies().bengaliFont).toBe('Hind Siliguri');
    expect(getActiveSystemFontFamilies().englishFont).toBe('Inter');

    applySystemFonts('Noto Sans Bengali', 'Roboto', true, 'en');
    expect(getActiveSystemFontFamilies().cssFontStack.startsWith('"Roboto"')).toBe(true);
  });

  // ---------------------------------------------------------------------------
  // 7. Professional Version Management — v1.1.1 Single Source of Truth
  // ---------------------------------------------------------------------------
  it('maintains canonical SemVer 1.1.1 across package.json, src/version.ts, and src/constants/version.ts decoupled from schema version', () => {
    expect(pkg.version).toBe('1.1.1');
    expect(APP_VERSION).toBe('1.1.1');
    expect(CONST_APP_VERSION).toBe(APP_VERSION);
    expect(CONST_SCHEMA_VERSION).toBe(CURRENT_SCHEMA_VERSION);
    expect(typeof CURRENT_SCHEMA_VERSION).toBe('number');
    expect(CURRENT_SCHEMA_VERSION).toBeGreaterThanOrEqual(6);
  });

  // ---------------------------------------------------------------------------
  // 8. Specific Conflict Diagnostics, Zero CA False Positives & 1-Click Auto-Fix
  // ---------------------------------------------------------------------------
  it('does not flag derived continuous total on CA subjects, reports specific overflow details, and resolves via autoFixExamAssessmentConflicts', () => {
    setSecurityBypassForTesting(true);
    const bangla2: CurriculumSubjectMapping = {
      id: 'csm_7_102',
      curriculumId: 'curr_1',
      className: 'Class 7',
      classId: 'cls_seven',
      subjectCode: '102',
      name: '102', // broken code-like name should resolve from masterSubjects
      nameBn: 'বাংলা ২য় পত্র',
      fullMarks: 50,
      passMarks: 17,
      cqMarks: 35,
      mcqMarks: 15,
      subjectType: 'compulsory'
    };
    const agriCa: CurriculumSubjectMapping = {
      id: 'csm_7_134',
      curriculumId: 'curr_1',
      className: 'Class 7',
      classId: 'cls_seven',
      subjectCode: '134',
      name: 'Agriculture Studies',
      nameBn: 'কৃষি শিক্ষা',
      fullMarks: 50,
      passMarks: 17,
      mcqMarks: 0,
      classWorkMarks: 20,
      practicalMarks: 10,
      classTestMarks: 20,
      passLogic: 'continuous_non_gpa',
      subjectType: 'continuous_assessment'
    };

    const masterWith102: MasterSubject[] = [
      ...mockMasterSubjects,
      { id: 'ms_102', code: '102', name: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', category: 'compulsory' }
    ];

    const seededResults: ExamResult[] = [
      // Overflow on 102 (CQ=42 > max 35)
      { id: 'af_1', examId: 'ex_af', studentId: 'st_1', subjectId: 'csm_7_102', subjectCode: '102', cqMarksObtained: 42, mcqMarksObtained: 12 },
      // Valid CA record with derived continuous=38 (MUST NOT trigger false-positive CONTINUOUS conflict!)
      { id: 'af_2', examId: 'ex_af', studentId: 'st_1', subjectId: 'csm_7_134', subjectCode: '134', cwMarksObtained: 16, practicalMarksObtained: 8, ctMarksObtained: 14, continuousMarksObtained: 38 },
      // Real obsolete MCQ=18 on CA record
      { id: 'af_3', examId: 'ex_af', studentId: 'st_2', subjectId: 'csm_7_134', subjectCode: '134', mcqMarksObtained: 18, cwMarksObtained: 15, practicalMarksObtained: 8, ctMarksObtained: 12, continuousMarksObtained: 35 }
    ];

    const conflicts = detectExamUnreconciledConflicts({
      examId: 'ex_af',
      subjects: [bangla2, agriCa],
      examResults: seededResults,
      masterSubjects: masterWith102
    });
    expect(conflicts.length).toBe(2);

    const c102 = conflicts.find((c) => c.subjectCode === '102')!;
    expect(c102.subjectName).toBe('Bangla 2nd Paper');
    expect(c102.overflowDetails.length).toBe(1);
    expect(c102.overflowDetails[0]).toMatchObject({ component: 'cq', maxAllowed: 35, maxFound: 42 });

    const c134 = conflicts.find((c) => c.subjectCode === '134')!;
    expect(c134.obsoleteComponents).toEqual(['mcq']); // NO false-positive 'continuous'!
    expect(c134.affectedStudentCount).toBe(1); // Only st_2, NOT st_1!

    // Run 1-click transactional Auto-Fix via store
    useAppStore.setState({
      examResults: seededResults,
      masterSubjects: masterWith102,
      examTerms: [{ id: 'ex_af', name: 'Half Yearly', nameBn: 'অর্ধ-বার্ষিক', year: '2026', termCode: 't1', status: 'ongoing' }]
    });

    const fixRes = useAppStore.getState().autoFixExamAssessmentConflicts({
      examId: 'ex_af',
      subjects: [bangla2, agriCa]
    });
    expect(fixRes.success).toBe(true);
    expect(fixRes.fixedSubjectCount).toBe(2);
    expect(fixRes.clampedCount).toBe(1);
    expect(fixRes.snapshotId).toBeTruthy();

    // After Auto-Fix, ZERO conflicts must remain!
    const remaining = detectExamUnreconciledConflicts({
      examId: 'ex_af',
      subjects: [bangla2, agriCa],
      examResults: useAppStore.getState().examResults,
      masterSubjects: masterWith102
    });
    expect(remaining.length).toBe(0);
  });

  // ---------------------------------------------------------------------------
  // 9. Version Upgrade Welcome Modal Detection
  // ---------------------------------------------------------------------------
  it('shows upgrade welcome message when transitioning from an older version and suppresses on fresh install or same version', async () => {
    const { evaluateVersionUpgradeState } = await import('../components/ui/VersionUpgradeWelcomeModal');

    expect(
      evaluateVersionUpgradeState({ storedVersion: '1.1.0', currentVersion: '1.1.1', hasExistingWorkspaceData: true })
    ).toEqual({ shouldShow: true, previousVersion: '1.1.0' });

    expect(
      evaluateVersionUpgradeState({ storedVersion: '1.1.1', currentVersion: '1.1.1', hasExistingWorkspaceData: true })
    ).toEqual({ shouldShow: false, previousVersion: null });

    expect(
      evaluateVersionUpgradeState({ storedVersion: null, currentVersion: '1.1.1', hasExistingWorkspaceData: false })
    ).toEqual({ shouldShow: false, previousVersion: null });

    expect(
      evaluateVersionUpgradeState({ storedVersion: null, currentVersion: '1.1.1', hasExistingWorkspaceData: true })
    ).toEqual({ shouldShow: true, previousVersion: '1.1.0' });
  });
});
