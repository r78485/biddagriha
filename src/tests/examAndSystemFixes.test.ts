import { describe, it, expect } from 'vitest';
import {
  calculateStudentExamSummary,
  calculateClassMeritList,
  evaluateSubjectMarks,
  defaultFallbackGradingRules
} from '../utils/examCalculations';
import {
  formatStudentResultStatus,
  resolveClassCurriculumSubjects
} from '../utils/examReportUtils';
import {
  defaultCurriculumMappings,
  defaultCurriculums,
  defaultMasterSubjects,
  defaultCurriculumId,
  madrasahCurriculumId,
  ensureNctb2025CurriculumSeed
} from '../data/defaultCurriculumData';
import { generateStudentId } from '../utils/generateId';
import { encryptBackupPayload, decryptBackupPayload } from '../security/backupCrypto';
import { AcademicClass, CurriculumSubjectMapping, ExamResult, Student } from '../types';

const mockClasses: AcademicClass[] = [
  { id: 'cls_six', name: 'Class 6', nameBn: '৬ষ্ঠ শ্রেণি', orderIndex: 1, isDefault: true },
  { id: 'cls_seven', name: 'Class 7', nameBn: '৭ম শ্রেণি', orderIndex: 2, isDefault: false },
  { id: 'cls_eight', name: 'Class 8', nameBn: '৮ম শ্রেণি', orderIndex: 3, isDefault: false },
  { id: 'cls_nine', name: 'Class 9', nameBn: '৯ম শ্রেণি', orderIndex: 4, isDefault: false },
  { id: 'cls_ten', name: 'Class 10', nameBn: '১০ম শ্রেণি', orderIndex: 5, isDefault: false }
];

describe('Exam Calculation, Curriculum Isolation, YYCCRRR ID & Backup Crypto Suite', () => {
  it('treats combined 2-paper subjects (Bangla 1st+2nd, English 1st+2nd) as 1 subject each (9 papers -> 7 subjects)', () => {
    const class6Subjects = resolveClassCurriculumSubjects({
      curriculumMappings: defaultCurriculumMappings,
      curriculums: defaultCurriculums,
      targetClass: 'cls_six',
      academicClasses: mockClasses,
      masterSubjects: defaultMasterSubjects
    });

    const student: Student = {
      id: 'st_c6_1',
      studentId: '2606001',
      name: 'Rahim',
      nameBn: 'রহিম',
      class: '৬ষ্ঠ শ্রেণি',
      classId: 'cls_six',
      roll: '1',
      religion: 'Islam',
      session: '2026'
    } as Student;

    // 9 regular papers (101+102 combined, 107+108 combined, 109, 127, 150, 154, 111) + CA 134 & 148
    // Bangla 1st (60/100) + 2nd (30/50) = 90/150 = 60% -> A- (3.5)
    // English 1st (80/100) + 2nd (40/50) = 120/150 = 80% -> A+ (5.0)
    // Math 80 (5.0), Science 70 (4.0), BGS 70 (4.0), ICT 40/50 = 80% (5.0), Islam 80 (5.0)
    // Combined GPA = (3.5 + 5.0 + 5.0 + 4.0 + 4.0 + 5.0 + 5.0) / 7 = 31.5 / 7 = 4.50
    const results: ExamResult[] = [
      { id: 'r1', examId: 'ex1', studentId: 'st_c6_1', subjectId: '101', cqMarksObtained: 40, mcqMarksObtained: 20 },
      { id: 'r2', examId: 'ex1', studentId: 'st_c6_1', subjectId: '102', cqMarksObtained: 20, mcqMarksObtained: 10 },
      { id: 'r3', examId: 'ex1', studentId: 'st_c6_1', subjectId: '107', cqMarksObtained: 80, mcqMarksObtained: 0 },
      { id: 'r4', examId: 'ex1', studentId: 'st_c6_1', subjectId: '108', cqMarksObtained: 40, mcqMarksObtained: 0 },
      { id: 'r5', examId: 'ex1', studentId: 'st_c6_1', subjectId: '109', cqMarksObtained: 55, mcqMarksObtained: 25 },
      { id: 'r6', examId: 'ex1', studentId: 'st_c6_1', subjectId: '127', cqMarksObtained: 50, mcqMarksObtained: 20 },
      { id: 'r7', examId: 'ex1', studentId: 'st_c6_1', subjectId: '150', cqMarksObtained: 50, mcqMarksObtained: 20 },
      { id: 'r8', examId: 'ex1', studentId: 'st_c6_1', subjectId: '154', cqMarksObtained: 20, mcqMarksObtained: 20 },
      { id: 'r9', examId: 'ex1', studentId: 'st_c6_1', subjectId: '111', cqMarksObtained: 55, mcqMarksObtained: 25 },
      // CA subject (excluded from Total & GPA)
      { id: 'r10', examId: 'ex1', studentId: 'st_c6_1', subjectId: '134', cwMarksObtained: 18, practicalMarksObtained: 9, ctMarksObtained: 18 }
    ];

    const combinedSummary = calculateStudentExamSummary(
      'st_c6_1',
      class6Subjects,
      results,
      'ex1',
      defaultFallbackGradingRules,
      student
    );

    expect(combinedSummary.isPassed).toBe(true);
    expect(combinedSummary.effectiveSubjectCount).toBe(7);
    expect(combinedSummary.gpa).toBe(4.5);
    expect(combinedSummary.grade).toBe('A');

    // When user switches 101/102 and 107/108 to paperPassType: 'separate', subject count becomes 9
    const separateSubjects = class6Subjects.map((s) =>
      ['101', '102', '107', '108'].includes(s.subjectCode)
        ? { ...s, paperPassType: 'separate' as const, passLogic: 'overall_simple' as const }
        : s
    );
    const separateSummary = calculateStudentExamSummary(
      'st_c6_1',
      separateSubjects,
      results,
      'ex1',
      defaultFallbackGradingRules,
      student
    );
    expect(separateSummary.effectiveSubjectCount).toBe(9);
  });

  it('evaluates Continuous Assessment with CW (20) + Prac (10) + CT (20) = 50 and enforces pass marks', () => {
    const caSubject: CurriculumSubjectMapping = {
      id: 'csm_ca_134',
      curriculumId: defaultCurriculumId,
      classId: 'cls_six',
      className: 'Class 6',
      subjectCode: '134',
      name: 'Agriculture Studies',
      nameBn: 'কৃষিশিক্ষা',
      subjectType: 'continuous_assessment',
      fullMarks: 50,
      passMarks: 17,
      cqMarks: 0,
      mcqMarks: 0,
      classWorkMarks: 20,
      classWorkPassMarks: 7,
      practicalMarks: 10,
      practicalPassMarks: 3,
      classTestMarks: 20,
      classTestPassMarks: 7,
      continuousMarks: 50,
      passLogic: 'continuous_non_gpa'
    };

    const passedEval = evaluateSubjectMarks({ cq: null, mcq: null, cw: 18, practical: 8, ct: 16 }, caSubject);
    expect(passedEval.total).toBe(42);
    expect(passedEval.isPassed).toBe(true);
    expect(passedEval.grade).toBe('A+');

    const failedCwEval = evaluateSubjectMarks({ cq: null, mcq: null, cw: 4, practical: 10, ct: 18 }, caSubject);
    expect(failedCwEval.total).toBe(32);
    expect(failedCwEval.isPassed).toBe(false);
    expect(failedCwEval.grade).toBe('F');
  });

  it('ranks all participating students by Total Marks (default) or GPA and formats Failed + Absent status accurately', () => {
    const subs = [
      { id: 's1', name: 'Sub 1', code: '101', className: 'Class 6', fullMarks: 100, passMarks: 33 },
      { id: 's2', name: 'Sub 2', code: '107', className: 'Class 6', fullMarks: 100, passMarks: 33 },
      { id: 's3', name: 'Sub 3', code: '109', className: 'Class 6', fullMarks: 100, passMarks: 33 }
    ];

    const results: ExamResult[] = [
      // st1: Passed all, total 180 (GPA 3.5)
      { id: 'a1', examId: 'ex1', studentId: 'st1', subjectId: 's1', cqMarksObtained: 60 },
      { id: 'a2', examId: 'ex1', studentId: 'st1', subjectId: 's2', cqMarksObtained: 60 },
      { id: 'a3', examId: 'ex1', studentId: 'st1', subjectId: 's3', cqMarksObtained: 60 },
      // st2: Failed 1 (20), Absent 1, Passed 1 (95) -> total 115
      { id: 'b1', examId: 'ex1', studentId: 'st2', subjectId: 's1', cqMarksObtained: 95 },
      { id: 'b2', examId: 'ex1', studentId: 'st2', subjectId: 's2', cqMarksObtained: 20 },
      { id: 'b3', examId: 'ex1', studentId: 'st2', subjectId: 's3', cqMarksObtained: 0, isAbsent: true },
      // st3: Failed 1 (25), Passed 2 (90+90) -> total 205 (higher total than st1!)
      { id: 'c1', examId: 'ex1', studentId: 'st3', subjectId: 's1', cqMarksObtained: 90 },
      { id: 'c2', examId: 'ex1', studentId: 'st3', subjectId: 's2', cqMarksObtained: 90 },
      { id: 'c3', examId: 'ex1', studentId: 'st3', subjectId: 's3', cqMarksObtained: 25 },
      // st4: Completely absent in all subjects
      { id: 'd1', examId: 'ex1', studentId: 'st4', subjectId: 's1', cqMarksObtained: 0, isAbsent: true },
      { id: 'd2', examId: 'ex1', studentId: 'st4', subjectId: 's2', cqMarksObtained: 0, isAbsent: true },
      { id: 'd3', examId: 'ex1', studentId: 'st4', subjectId: 's3', cqMarksObtained: 0, isAbsent: true }
    ];

    const sums = ['st1', 'st2', 'st3', 'st4'].map((id) =>
      calculateStudentExamSummary(id, subs, results, 'ex1', defaultFallbackGradingRules)
    );
    const rolls = { st1: 1, st2: 2, st3: 3, st4: 4 };

    // Default rankingBasis: 'total_marks' with mandatory Pass-First hierarchy:
    // Passed student st1 (180) ALWAYS ranks ahead of failed st3 (205) and st2
    const byMarks = calculateClassMeritList(sums, rolls, 'total_marks');
    expect(byMarks[0].studentId).toBe('st1');
    expect(byMarks[0].rank).toBe(1);
    expect(byMarks[1].studentId).toBe('st3');
    expect(byMarks[1].rank).toBe(2);
    expect(byMarks[2].studentId).toBe('st2');
    expect(byMarks[2].rank).toBe(3);
    expect(byMarks[3].studentId).toBe('st4');
    expect(byMarks[3].rank).toBe(0); // Completely absent excluded from merit rank

    // GPA rankingBasis: 'gpa' -> Passed student st1 also ranks 1st
    const byGpa = calculateClassMeritList(sums, rolls, 'gpa');
    expect(byGpa[0].studentId).toBe('st1');
    expect(byGpa[0].rank).toBe(1);

    // Status formatting for st2 (1 written fail + 1 absent)
    const st2Sum = sums.find((s) => s.studentId === 'st2')!;
    expect(formatStudentResultStatus(st2Sum, true)).toBe('অকৃতকার্য: ১, অনুপস্থিত: ১');
    expect(formatStudentResultStatus(st2Sum, false)).toBe('Failed: 1, Absent: 1');
    // Tabulation mode excludes absent from fail label
    expect(formatStudentResultStatus(st2Sum, true, { excludeAbsentInFailLabel: true })).toBe('অকৃতকার্য: ১');
    expect(formatStudentResultStatus(sums.find((s) => s.studentId === 'st4')!, true)).toBe('অনুপস্থিত');
  });

  it('seeds Madrasah Class 6-10 curriculum and isolates/deduplicates subjects strictly', () => {
    const madrasahCurrs = defaultCurriculums.map((c) => ({
      ...c,
      isDefault: c.id === madrasahCurriculumId
    }));

    const madrasahClass6 = resolveClassCurriculumSubjects({
      curriculumMappings: defaultCurriculumMappings,
      curriculums: madrasahCurrs,
      targetClass: 'cls_six',
      academicClasses: mockClasses,
      masterSubjects: defaultMasterSubjects,
      dedupeAcrossGroups: true
    });

    // Must contain authentic BMEB Madrasah subjects (e.g., 201 Quran Mazid, 203 Al-Akaid, 204 Arabic 1st)
    const codes = madrasahClass6.map((s) => s.subjectCode);
    expect(codes).toContain('201');
    expect(codes).toContain('203');
    expect(codes).toContain('204');
    // Zero duplicates
    expect(new Set(codes).size).toBe(codes.length);

    // Injecting legacy duplicate IDs must still deduplicate cleanly
    const polluted = [
      ...defaultCurriculumMappings,
      { ...defaultCurriculumMappings[0], id: 'csm_curr_nctb_2012_cls_six_101' },
      { ...defaultCurriculumMappings[0], id: 'csm_curr_nctb_2012_cclssix_101' }
    ];
    const seeded = ensureNctb2025CurriculumSeed(polluted, defaultMasterSubjects);
    const generalClass6 = resolveClassCurriculumSubjects({
      curriculumMappings: seeded.curriculumMappings,
      curriculums: defaultCurriculums,
      targetClass: 'cls_six',
      academicClasses: mockClasses,
      masterSubjects: seeded.masterSubjects,
      dedupeAcrossGroups: true
    });
    const bangla1stCount = generalClass6.filter((s) => s.subjectCode === '101').length;
    expect(bangla1stCount).toBe(1);
  });

  it('generates student IDs strictly in YYCCRRR format', () => {
    expect(
      generateStudentId('৬ষ্ঠ শ্রেণি', [], { year: '2026', roll: '1', academicClasses: mockClasses })
    ).toBe('2606001');
    expect(
      generateStudentId('Class 6', [], { year: '2026', roll: '101', academicClasses: mockClasses })
    ).toBe('2606101');
    expect(
      generateStudentId('৯ম শ্রেণি', [], { year: '২০২৭', roll: '৫', academicClasses: mockClasses })
    ).toBe('2709005');
    expect(
      generateStudentId('১০ম শ্রেণি', [], { year: '2028', roll: '12', academicClasses: mockClasses })
    ).toBe('2810012');
  });

  it('encrypts and decrypts backup payloads cleanly with zero data corruption', async () => {
    const samplePayload = {
      schemaVersion: '1.0',
      institution: { name: 'Biddalok Test School', eiin: '123456' },
      students: [{ id: 'st1', studentId: '2606001', name: 'Test Student' }]
    };
    const manifest = {
      appVersion: '1.1.0',
      schemaVersion: '1.0',
      backupType: 'full' as const,
      institutionName: 'Biddalok Test School',
      createdAt: new Date().toISOString(),
      createdBy: 'admin',
      recordCounts: { students: 1 },
      totalRecords: 1,
      payloadSha256: ''
    };
    const { envelope, serialized } = await encryptBackupPayload(samplePayload as any, manifest as any, 'TestPass123!');
    expect(envelope.magic).toBe('BIDDALOK_ENCRYPTED_BACKUP_V5');
    expect(serialized.length).toBeGreaterThan(50);

    const decrypted = await decryptBackupPayload(serialized, 'TestPass123!');
    expect(decrypted.isLegacy).toBe(false);
    expect(decrypted.payload).toEqual(samplePayload);
  });
});
