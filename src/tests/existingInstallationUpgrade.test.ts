import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  DATA_RECONCILIATION_REVISION,
  normalizeLegacyMappingPassLogic,
  reconcileExistingInstallationData,
  runCanonicalUpgradeReconciliation
} from '../db/upgradeReconciliationService';
import {
  ensureNctb2025CurriculumSeed,
  computeCanonicalCurriculumMappingKey,
  defaultCurriculumId
} from '../data/defaultCurriculumData';
import { DatabaseProvider } from '../db/DatabaseProvider';
import {
  recordCurriculumMappingTombstones,
  clearCurriculumMappingTombstones,
  recordExamResultTombstones,
  clearExamResultTombstones
} from '../db/database';
import {
  evaluateSubjectMarks,
  calculateStudentExamSummary,
  calculateClassMeritList
} from '../utils/examCalculations';
import { resolveClassCurriculumSubjects } from '../utils/examReportUtils';
import { CurriculumSubjectMapping, ExamResult, GradingRule, Institution, Student } from '../types';

const RULES: GradingRule[] = [
  { id: 'g1', grade: 'A+', gpa: 5.0, minMarks: 80, maxMarks: 100, remarks: 'Outstanding' },
  { id: 'g2', grade: 'A', gpa: 4.0, minMarks: 70, maxMarks: 79, remarks: 'Excellent' },
  { id: 'g3', grade: 'A-', gpa: 3.5, minMarks: 60, maxMarks: 69, remarks: 'Very Good' },
  { id: 'g4', grade: 'B', gpa: 3.0, minMarks: 50, maxMarks: 59, remarks: 'Good' },
  { id: 'g5', grade: 'C', gpa: 2.0, minMarks: 40, maxMarks: 49, remarks: 'Satisfactory' },
  { id: 'g6', grade: 'D', gpa: 1.0, minMarks: 33, maxMarks: 39, remarks: 'Pass' },
  { id: 'g7', grade: 'F', gpa: 0.0, minMarks: 0, maxMarks: 32, remarks: 'Fail' }
];

const LEGACY_INSTITUTION: Institution = {
  id: 'inst_legacy_001',
  name: 'Model Pilot High School',
  nameBn: 'মডেল পাইলট উচ্চ বিদ্যালয়',
  eiin: '108844',
  address: 'Dhaka',
  mobile: '01711000000',
  email: 'info@modelpilot.edu.bd',
  institutionType: 'secondary',
  institutionSubtype: 'mpo',
} as Institution;

const LEGACY_STUDENTS: Student[] = [
  {
    id: 'stu_001',
    studentId: '202607001',
    name: 'Arif Rahman',
    nameBn: 'আরিফ রহমান',
    roll: '01',
    classId: 'cls_seven',
    sectionId: 'sec_a',
    groupId: 'grp_general',
    sessionId: 'ses_2026',
    status: 'Active',
  } as Student,
  {
    id: 'stu_002',
    studentId: '202607002',
    name: 'Nusrat Jahan',
    nameBn: 'নুসরাত জাহান',
    roll: '02',
    classId: 'cls_seven',
    sectionId: 'sec_a',
    groupId: 'grp_general',
    sessionId: 'ses_2026',
    status: 'Active',
  } as Student,
];

function buildLegacyMappingsFixture(): CurriculumSubjectMapping[] {
  return [
    // Legacy Class 7 Bangla 1st Paper with conflicting stale passLogic vs explicit cqMcqPassType/paperPassType
    {
      id: 'csm_nctb2012_class7_101',
      curriculumId: defaultCurriculumId,
      classId: 'cls_seven',
      className: 'Seven',
      groupName: 'General',
      name: 'Bangla 1st Paper',
      nameBn: 'বাংলা ১ম পত্র',
      subjectCode: '101',
      subjectType: 'compulsory',
      fullMarks: 100,
      cqMarks: 70,
      mcqMarks: 30,
      practicalMarks: 0,
      continuousMarks: 0,
      passMarks: 33,
      cqPassMarks: 23,
      mcqPassMarks: 10,
      cqMcqPassType: 'combined',
      paperPassType: 'separate',
      passLogic: 'gross_combined', // Stale legacy conflict!
      isActive: true,
      displayOrder: 1,
    },
    // Legacy Class 7 English 1st Paper with stale individual_separator conflict
    {
      id: 'csm_nctb2012_class7_107',
      curriculumId: defaultCurriculumId,
      classId: 'cls_seven',
      className: 'Seven',
      groupName: 'General',
      name: 'English 1st Paper',
      nameBn: 'ইংরেজি ১ম পত্র',
      subjectCode: '107',
      subjectType: 'compulsory',
      fullMarks: 100,
      cqMarks: 100,
      mcqMarks: 0,
      practicalMarks: 0,
      continuousMarks: 0,
      passMarks: 33,
      cqMcqPassType: 'combined',
      passLogic: 'individual_separator', // Stale legacy conflict!
      isActive: true,
      displayOrder: 2,
    },
    // Legacy duplicated CA subjects (2 active in Class 7 — must be flagged, NOT silently deleted)
    {
      id: 'csm_nctb2012_class7_134',
      curriculumId: defaultCurriculumId,
      classId: 'cls_seven',
      className: 'Seven',
      groupName: 'General',
      name: 'Agriculture Studies',
      nameBn: 'কৃষিশিক্ষা',
      subjectCode: '134',
      subjectType: 'continuous_assessment',
      fullMarks: 50,
      continuousMarks: 50,
      passMarks: 17,
      passLogic: 'overall_simple', // Legacy CA passLogic — should normalize to continuous_non_gpa
      isActive: true,
      displayOrder: 10,
    },
    {
      id: 'csm_nctb2012_class7_151',
      curriculumId: defaultCurriculumId,
      classId: 'cls_seven',
      className: 'Seven',
      groupName: 'General',
      name: 'Home Science',
      nameBn: 'গার্হস্থ্য বিজ্ঞান',
      subjectCode: '151',
      subjectType: 'continuous_assessment',
      fullMarks: 50,
      continuousMarks: 50,
      passMarks: 17,
      passLogic: 'continuous_non_gpa',
      cqMcqPassType: 'combined',
      isActive: true,
      displayOrder: 11,
    },
    // Intentionally deleted subject (will be tombstoned)
    {
      id: 'csm_nctb2012_class7_154',
      curriculumId: defaultCurriculumId,
      classId: 'cls_seven',
      className: 'Seven',
      groupName: 'General',
      name: 'ICT',
      nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি',
      subjectCode: '154',
      subjectType: 'compulsory',
      fullMarks: 50,
      cqMarks: 0,
      mcqMarks: 25,
      practicalMarks: 25,
      passMarks: 17,
      isActive: true,
      displayOrder: 9,
    },
  ];
}

describe('Existing-Installation In-Place Upgrade & Data Preservation', () => {
  beforeEach(async () => {
    await clearCurriculumMappingTombstones([
      'csm_nctb2012_class7_154',
      'curr_nctb_2012::seven::general::154',
    ]);
    await clearExamResultTombstones(['res_deleted_001']);
  });

  it('1. Normalizes conflicting legacy passLogic fields without altering explicit institutional settings', () => {
    const legacyMappings = buildLegacyMappingsFixture();
    const bangla1 = normalizeLegacyMappingPassLogic(legacyMappings[0]);
    expect(bangla1.changed).toBe(true);
    expect(bangla1.mapping.passLogic).toBe('overall_simple');
    expect(bangla1.mapping.cqMcqPassType).toBe('combined');
    expect(bangla1.mapping.paperPassType).toBe('separate');

    const english1 = normalizeLegacyMappingPassLogic(legacyMappings[1]);
    expect(english1.changed).toBe(true);
    expect(english1.mapping.passLogic).toBe('overall_simple');

    const agri = normalizeLegacyMappingPassLogic(legacyMappings[2]);
    expect(agri.changed).toBe(true);
    expect(agri.mapping.passLogic).toBe('continuous_non_gpa');
    expect(agri.mapping.cqMcqPassType).toBe('combined');

    // Idempotent second normalization
    expect(normalizeLegacyMappingPassLogic(bangla1.mapping).changed).toBe(false);
    expect(normalizeLegacyMappingPassLogic(agri.mapping).changed).toBe(false);
  });

  it('2. Reconciles legacy DB preserving 100% of students/staff/finance/live marks, honoring tombstones, and flagging duplicate CA without deletion', () => {
    const seeded = ensureNctb2025CurriculumSeed(undefined, undefined);
    const legacyMappings = buildLegacyMappingsFixture();
    const deletedMapping = legacyMappings[4];
    const deletedKey = computeCanonicalCurriculumMappingKey(deletedMapping);

    const legacyResults: ExamResult[] = [
      {
        id: 'res_live_stu1_101',
        examTermId: 'ex_2026_hy',
        studentId: 'stu_001',
        subjectId: 'csm_nctb2012_class7_101',
        cqMarks: 21,
        mcqMarks: 12,
        totalObtained: 33,
      } as ExamResult,
      {
        id: 'res_live_stu2_101',
        examTermId: 'ex_2026_hy',
        studentId: 'stu_002',
        subjectId: 'csm_nctb2012_class7_101',
        cqMarks: 50,
        mcqMarks: 22,
        totalObtained: 72,
      } as ExamResult,
      {
        id: 'res_deleted_001',
        examTermId: 'ex_2026_hy',
        studentId: 'stu_001',
        subjectId: 'csm_nctb2012_class7_107',
        cqMarks: 45,
        totalObtained: 45,
      } as ExamResult,
    ];

    const result = reconcileExistingInstallationData({
      institution: LEGACY_INSTITUTION,
      curriculums: [],
      masterSubjects: seeded.masterSubjects,
      curriculumMappings: legacyMappings,
      academicClasses: [{ id: 'cls_seven', name: 'Seven', nameBn: 'সপ্তম', level: 'secondary' } as any],
      academicGroups: [],
      examResults: legacyResults,
      studentsCount: LEGACY_STUDENTS.length,
      staffCount: 14,
      financialTransactionsCount: 82,
      curriculumTombstones: new Set([deletedMapping.id, deletedKey]),
      examResultTombstones: new Set(['res_deleted_001']),
    });

    // Strict data preservation counts
    expect(result.preCounts.students).toBe(2);
    expect(result.postCounts.students).toBe(2);
    expect(result.preCounts.staff).toBe(14);
    expect(result.postCounts.staff).toBe(14);
    expect(result.preCounts.financialTransactions).toBe(82);
    expect(result.postCounts.financialTransactions).toBe(82);
    expect(result.postCounts.institutionName).toBe('Model Pilot High School');

    // Tombstoned subject is NOT resurrected
    expect(
      result.curriculumMappings.some(
        m => m.id === 'csm_nctb2012_class7_154' || computeCanonicalCurriculumMappingKey(m) === deletedKey
      )
    ).toBe(false);

    // Tombstoned mark is purged while live marks are 100% preserved
    expect(result.purgedExamResultIds).toEqual(['res_deleted_001']);
    expect(result.examResults.map(r => r.id)).toEqual(['res_live_stu1_101', 'res_live_stu2_101']);

    // Duplicate CA subjects in Class 7 are detected & preserved for user resolution (never arbitrarily deleted)
    const dupClass7 = result.classesWithDuplicateCa.find(c => /Seven|7/i.test(c.className));
    expect(dupClass7).toBeDefined();
    expect(dupClass7?.activeCount).toBe(2);
    expect(result.curriculumMappings.some(m => m.subjectCode === '134' && m.isActive !== false)).toBe(true);
    expect(result.curriculumMappings.some(m => m.subjectCode === '151' && m.isActive !== false)).toBe(true);

    // Pass-logic normalization count
    expect(result.normalizedPassLogicCount).toBeGreaterThanOrEqual(3);
  });

  it('3. runCanonicalUpgradeReconciliation executes pre-upgrade backup, persists ledger, and is idempotent on repeated upgrades', async () => {
    const settingsStore = new Map<string, any>();
    const getSettingsSpy = vi
      .spyOn(DatabaseProvider, 'getSettings')
      .mockImplementation(async (key: string) => settingsStore.get(key) ?? null);
    const saveSettingsSpy = vi
      .spyOn(DatabaseProvider, 'saveSettings')
      .mockImplementation(async (key: string, val: any) => {
        settingsStore.set(key, val);
      });
    const backupSpy = vi
      .spyOn(DatabaseProvider, 'createPreUpgradeBackup')
      .mockResolvedValue({
        backedUp: true,
        path: 'C:/BiddalokData/pre_upgrade_backups/biddalok_pre_upgrade_r2026122301.sqlite',
        sizeBytes: 65536,
      });

    try {
      const seeded = ensureNctb2025CurriculumSeed(undefined, undefined);
      const legacyMappings = buildLegacyMappingsFixture();
      const deletedKey = computeCanonicalCurriculumMappingKey(legacyMappings[4]);
      await recordCurriculumMappingTombstones([legacyMappings[4].id, deletedKey]);
      await recordExamResultTombstones(['res_deleted_001']);

      let projectedCount = 0;
      const mockState: any = {
        institution: LEGACY_INSTITUTION,
        curriculums: [],
        masterSubjects: seeded.masterSubjects,
        curriculumMappings: legacyMappings,
        academicClasses: [{ id: 'cls_seven', name: 'Seven', nameBn: 'সপ্তম', level: 'secondary' }],
        academicGroups: [],
        examResults: [
          { id: 'res_live_001', examTermId: 'ex_1', studentId: 'stu_001', subjectId: 'csm_nctb2012_class7_101', cqMarks: 21, mcqMarks: 12, totalObtained: 33 },
          { id: 'res_deleted_001', examTermId: 'ex_1', studentId: 'stu_001', subjectId: 'csm_nctb2012_class7_107', cqMarks: 40, totalObtained: 40 },
        ],
        students: LEGACY_STUDENTS,
        staff: [{ id: 'stf_1' }],
        financialTransactions: [{ id: 'fin_1' }, { id: 'fin_2' }],
        syncCurriculumToExamSubjects: () => {
          projectedCount += 1;
        },
      };

      // First run: executes full upgrade reconciliation
      const run1 = await runCanonicalUpgradeReconciliation({
        getState: () => mockState,
        setState: (patch) => Object.assign(mockState, patch),
      });

      expect(run1.skipped).toBe(false);
      expect(backupSpy).toHaveBeenCalledTimes(1);
      expect(backupSpy).toHaveBeenCalledWith(DATA_RECONCILIATION_REVISION);
      expect(run1.ledger?.revision).toBe(DATA_RECONCILIATION_REVISION);
      expect(run1.ledger?.backupPath).toContain('biddalok_pre_upgrade_r2026122301.sqlite');
      expect(mockState.examResults.map((r: ExamResult) => r.id)).toEqual(['res_live_001']);
      expect(projectedCount).toBe(1);

      const mappingCountAfterRun1 = mockState.curriculumMappings.length;

      // Second run (simulated restart / repeated upgrade): idempotent skip, zero duplicates
      const run2 = await runCanonicalUpgradeReconciliation({
        getState: () => mockState,
        setState: (patch) => Object.assign(mockState, patch),
      });

      expect(run2.skipped).toBe(true);
      expect(backupSpy).toHaveBeenCalledTimes(1); // No redundant backup on already-migrated DB
      expect(mockState.curriculumMappings.length).toBe(mappingCountAfterRun1);
      expect(projectedCount).toBe(2); // Still guarantees active subjects[] projection
    } finally {
      getSettingsSpy.mockRestore();
      saveSettingsSpy.mockRestore();
      backupSpy.mockRestore();
    }
  });

  it('4. Ensures consistent Mark Entry, Tabulation/Marksheet, and Merit List results after upgrade reconciliation', () => {
    const legacyMappings = buildLegacyMappingsFixture();
    // Simulate user having resolved Class 7 CA to Agriculture only (Home Science deactivated)
    legacyMappings[3] = { ...legacyMappings[3], isActive: false };

    const reconciled = reconcileExistingInstallationData({
      institution: LEGACY_INSTITUTION,
      curriculums: [],
      masterSubjects: [],
      curriculumMappings: legacyMappings,
      academicClasses: [{ id: 'cls_seven', name: 'Seven', nameBn: 'সপ্তম', level: 'secondary' } as any],
      academicGroups: [],
      examResults: [],
      curriculumTombstones: new Set([
        legacyMappings[4].id,
        computeCanonicalCurriculumMappingKey(legacyMappings[4]),
      ]),
    });

    // Resolve active class subjects via the canonical report resolver
    const class7Def = [{ id: 'cls_seven', name: 'Seven', nameBn: 'সপ্তম', level: 'secondary' } as any];
    const resolvedSubjects = resolveClassCurriculumSubjects({
      targetClass: 'Seven',
      academicClasses: class7Def,
      curriculumMappings: reconciled.curriculumMappings.filter(
        m =>
          (m.classId === 'cls_seven' || /Seven|Class 7/i.test(m.className || '')) &&
          ['101', '107', '134', '151', '154'].includes(m.subjectCode)
      ),
    });

    // Inactive Home Science (151) and tombstoned ICT (154) must be excluded
    const codes = resolvedSubjects.map(s => s.code);
    expect(codes).toContain('101');
    expect(codes).toContain('107');
    expect(codes).toContain('134');
    expect(codes).not.toContain('151');
    expect(codes).not.toContain('154');

    const bangla1 = resolvedSubjects.find(s => s.code === '101')!;
    const english1 = resolvedSubjects.find(s => s.code === '107')!;
    const agri = resolvedSubjects.find(s => s.code === '134')!;

    // Student 1 scored CQ=21 + MCQ=12 = 33 in Bangla 1st Paper (combined CQ+MCQ pass -> PASS everywhere!)
    const stu1Results: ExamResult[] = [
      { id: 'r1', examId: 'ex1', studentId: 'stu_001', subjectId: bangla1.id, cqMarksObtained: 21, mcqMarksObtained: 12 },
      { id: 'r2', examId: 'ex1', studentId: 'stu_001', subjectId: english1.id, cqMarksObtained: 55 },
      { id: 'r3', examId: 'ex1', studentId: 'stu_001', subjectId: agri.id, continuousMarksObtained: 40 },
    ];
    const stu2Results: ExamResult[] = [
      { id: 'r4', examId: 'ex1', studentId: 'stu_002', subjectId: bangla1.id, cqMarksObtained: 60, mcqMarksObtained: 25 },
      { id: 'r5', examId: 'ex1', studentId: 'stu_002', subjectId: english1.id, cqMarksObtained: 70 },
      { id: 'r6', examId: 'ex1', studentId: 'stu_002', subjectId: agri.id, continuousMarksObtained: 45 },
    ];
    const allResults = [...stu1Results, ...stu2Results];

    // Mark Entry evaluation agrees with Tabulation/Marksheet summary
    const markEntryEval = evaluateSubjectMarks({ cq: 21, mcq: 12, practical: null, continuous: null }, bangla1, RULES);
    expect(markEntryEval.isPassed).toBe(true);
    expect(markEntryEval.grade).toBe('D');

    const stu1Summary = calculateStudentExamSummary('stu_001', resolvedSubjects, allResults, 'ex1', RULES);
    const stu2Summary = calculateStudentExamSummary('stu_002', resolvedSubjects, allResults, 'ex1', RULES);
    expect(stu1Summary.isPassed).toBe(true);
    expect(stu1Summary.failedSubjectCount).toBe(0);
    expect(stu1Summary.absentSubjectCount).toBe(0);

    // Merit List ranks Student 2 (#1) ahead of Student 1 (#2), both passed
    const meritList = calculateClassMeritList(
      [stu1Summary, stu2Summary],
      { stu_001: 1, stu_002: 2 },
      'total_marks'
    );
    expect(meritList[0].studentId).toBe('stu_002');
    expect(meritList[0].rank).toBe(1);
    expect(meritList[1].studentId).toBe('stu_001');
    expect(meritList[1].rank).toBe(2);
    expect(meritList[1].isPassed).toBe(true);
  });

  it('5. Fresh installation regression check & Electron/Desktop upgrade infrastructure verification', () => {
    const rootDir = path.resolve(__dirname, '..', '..');
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    expect(pkg.version).toBe('1.1.1');
    const electronMain = fs.readFileSync(path.join(rootDir, 'electron', 'main.cjs'), 'utf8');
    const electronDb = fs.readFileSync(path.join(rootDir, 'electron', 'database.cjs'), 'utf8');
    const startupOrch = fs.readFileSync(path.join(rootDir, 'src', 'db', 'startupOrchestrator.ts'), 'utf8');
    const backupSvc = fs.readFileSync(path.join(rootDir, 'src', 'services', 'backupService.ts'), 'utf8');

    // Electron clears Chromium HTTP disk cache on launch so upgraded renderer bundles always load
    expect(electronMain).toContain('session.defaultSession.clearCache()');
    // SQLite supports WAL-safe pre-upgrade backup preserving user-selected DB path
    expect(electronDb).toContain("if (action === 'createPreUpgradeBackup')");
    expect(electronDb).toContain('VACUUM INTO');
    expect(electronDb).toContain('pre_upgrade_backups');
    // SQLite backup restore & reset disable foreign_keys OUTSIDE transaction and re-enable in finally
    expect(electronDb).toContain("db.pragma('foreign_keys = OFF')");
    expect(electronDb).toContain("db.pragma('foreign_keys = ON')");
    expect(electronDb).toContain('PRAGMA foreign_key_list');
    // Post-restore always reconciles legacy backups
    expect(backupSvc).toContain('runCanonicalUpgradeReconciliation');
    expect(backupSvc).toContain('force: true');
    // Post-login desktop hydration serializes behind startupPromise and executes canonical reconciliation
    expect(startupOrch).toContain('await this.startupPromise');
    expect(startupOrch).toContain('runCanonicalUpgradeReconciliation');
    expect(startupOrch).toContain("'curriculumMappings'");
  });
});
