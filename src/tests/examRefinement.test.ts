import { describe, it, expect } from 'vitest';
import {
  buildMarksheetQrPayload,
  decodeMarksheetQrToken,
  sortSubjectsByDisplayOrder,
  generateDynamicResultPolicyNote,
  resolveExamCommitteeSignatories,
  extractContinuousAssessmentBreakdown,
  computeExamProgressMetrics,
  paginateRows
} from '../utils/examReportUtils';
import { getPaperDimensions } from '../utils/pdfGenerator';
import { calculateStudentExamSummary, defaultFallbackGradingRules } from '../utils/examCalculations';
import { calculateExamOverviewStatistics } from '../utils/examOverviewCalculations';
import { defaultMarksheetSettings } from '../data/defaultExamData';
import { defaultCurriculumMappings } from '../data/defaultCurriculumData';
import { useAppStore } from '../store/useAppStore';
import {
  CurriculumSubjectMapping,
  ExamResult,
  StaffMember,
  Student,
  SubCommittee
} from '../types';

describe('Examination Module Refinement — Unit & Integration Tests', () => {
  it('orders Class 6–8 subjects in canonical 1–10 sequence with Continuous Assessment strictly after regular subjects', () => {
    const baseClass6 = defaultCurriculumMappings.filter((m) => m.classId === 'cls_six');
    const selectedCa: CurriculumSubjectMapping = {
      id: 'csm_six_134',
      curriculumId: 'curr_nctb_2012',
      classId: 'cls_six',
      className: 'Six',
      subjectCode: '134',
      name: 'Agriculture Studies',
      nameBn: 'কৃষিশিক্ষা',
      subjectType: 'continuous_assessment',
      electiveGroupId: 'continuous_elective_6_8',
      fullMarks: 50,
      passMarks: 17,
      passLogic: 'continuous_non_gpa',
      isActive: true
    };
    const class6Mappings = [...baseClass6, selectedCa];
    expect(class6Mappings.length).toBeGreaterThan(10);
    // Shuffle the order to simulate out-of-order DB reads
    const reversed = [...class6Mappings].reverse();
    // Apply explicit displayOrder matching curriculum sequence
    const orderedSource = class6Mappings.map((m, idx) => ({ ...m, displayOrder: idx + 1 }));
    const shuffledWithOrder = [...orderedSource].sort((a, b) => (b.subjectCode > a.subjectCode ? 1 : -1));

    const sorted = sortSubjectsByDisplayOrder(shuffledWithOrder);
    const codes = sorted.map((s) => s.subjectCode);

    // First 8 compulsory subjects match exact 1..8 sequence
    expect(codes.slice(0, 8)).toEqual(['101', '102', '107', '108', '109', '127', '150', '154']);
    // Religion subjects (111..114) precede all continuous assessment subjects
    const lastReligionIdx = Math.max(
      codes.indexOf('111'),
      codes.indexOf('112'),
      codes.indexOf('113'),
      codes.indexOf('114')
    );
    const firstCaIdx = sorted.findIndex((s) => s.subjectType === 'continuous_assessment');
    expect(firstCaIdx).toBeGreaterThan(lastReligionIdx);
    // Even without displayOrder, CA subjects always sort after regular subjects
    const sortedWithoutOrder = sortSubjectsByDisplayOrder(reversed);
    const firstRegularIdx = sortedWithoutOrder.findIndex((s) => s.subjectType !== 'continuous_assessment');
    const firstCaIdxNoOrder = sortedWithoutOrder.findIndex((s) => s.subjectType === 'continuous_assessment');
    expect(firstRegularIdx).toBe(0);
    expect(firstCaIdxNoOrder).toBeGreaterThan(0);
  });

  it('generates Dynamic Result Policy Note strictly from student actual CA & 4th subjects', () => {
    const regularMath: CurriculumSubjectMapping = {
      id: 'sub_math',
      curriculumId: 'curr_1',
      classId: 'cls_6',
      className: '৬ষ্ঠ শ্রেণি',
      subjectCode: '109',
      name: 'Mathematics',
      nameBn: 'গণিত',
      subjectType: 'compulsory',
      fullMarks: 100,
      passMarks: 33,
      cqMarks: 70,
      mcqMarks: 30
    };

    const caAgri: CurriculumSubjectMapping = {
      id: 'sub_agri_ca',
      curriculumId: 'curr_1',
      classId: 'cls_6',
      className: '৬ষ্ঠ শ্রেণি',
      subjectCode: '134',
      name: 'Agriculture Studies',
      nameBn: 'কৃষিশিক্ষা',
      subjectType: 'continuous_assessment',
      passLogic: 'continuous_non_gpa',
      fullMarks: 50,
      passMarks: 17,
      continuousMarks: 50
    };

    const optHigherMath: CurriculumSubjectMapping = {
      id: 'sub_hm',
      curriculumId: 'curr_1',
      classId: 'cls_9',
      className: '৯ম শ্রেণি',
      subjectCode: '126',
      name: 'Higher Mathematics',
      nameBn: 'উচ্চতর গণিত',
      subjectType: 'optional_4th',
      isOptional: true,
      fullMarks: 100,
      passMarks: 33,
      cqMarks: 50,
      mcqMarks: 25,
      practicalMarks: 25
    };

    const examResults: ExamResult[] = [
      {
        id: 'r1',
        examId: 'ex_1',
        studentId: 'st_1',
        subjectId: 'sub_math',
        cqMarksObtained: 60,
        mcqMarksObtained: 25
      },
      {
        id: 'r2',
        examId: 'ex_1',
        studentId: 'st_1',
        subjectId: 'sub_agri_ca',
        continuousMarksObtained: 45
      },
      {
        id: 'r3',
        examId: 'ex_1',
        studentId: 'st_1',
        subjectId: 'sub_hm',
        cqMarksObtained: 45,
        mcqMarksObtained: 22,
        practicalMarksObtained: 24
      }
    ];

    // 1. Class 6 student with CA only -> must mention কৃষিশিক্ষা and NOT mention 4th subject or hardcoded Career Education
    const summaryClass6 = calculateStudentExamSummary(
      'st_1',
      [regularMath, caAgri],
      examResults,
      'ex_1',
      defaultFallbackGradingRules
    );
    const noteClass6 = generateDynamicResultPolicyNote({ studentSummary: summaryClass6, isBn: true });
    expect(noteClass6).toContain('কৃষিশিক্ষা');
    expect(noteClass6).not.toContain('চতুর্থ বিষয়');
    expect(noteClass6).not.toContain('ক্যারিয়ার শিক্ষা');

    // 2. Class 9 student with 4th subject + CA -> must mention both উচ্চতর গণিত and কৃষিশিক্ষা
    const summaryClass9 = calculateStudentExamSummary(
      'st_1',
      [regularMath, optHigherMath, caAgri],
      examResults,
      'ex_1',
      defaultFallbackGradingRules
    );
    const noteClass9 = generateDynamicResultPolicyNote({ studentSummary: summaryClass9, isBn: true });
    expect(noteClass9).toContain('কৃষিশিক্ষা');
    expect(noteClass9).toContain('উচ্চতর গণিত');
    expect(noteClass9).toContain('২.০০-এর অতিরিক্ত');

    // 3. Regular subjects only -> returns null (no irrelevant policy text)
    const summaryPlain = calculateStudentExamSummary(
      'st_1',
      [regularMath],
      examResults,
      'ex_1',
      defaultFallbackGradingRules
    );
    const notePlain = generateDynamicResultPolicyNote({ studentSummary: summaryPlain, isBn: true });
    expect(notePlain).toBeNull();
  });

  it('resolves Examination Committee signatories relationally from subCommittees & HR staff', () => {
    const staff: StaffMember[] = [
      {
        id: 'staff_ht',
        name: 'Md. Abdul Karim',
        nameBn: 'মোঃ আব্দুল করিম',
        designationId: 'des_head_teacher',
        designation: 'Head Teacher',
        designationBn: 'প্রধান শিক্ষক',
        signaturePhoto: 'data:image/png;base64,HT_SIG'
      } as StaffMember,
      {
        id: 'staff_conv',
        name: 'Salma Akter',
        nameBn: 'সালমা আক্তার',
        designation: 'Senior Teacher',
        designationBn: 'সিনিয়র শিক্ষক',
        signaturePhoto: 'data:image/png;base64,CONV_SIG'
      } as StaffMember
    ];

    const subCommittees: SubCommittee[] = [
      {
        id: 'sc_exam_2026',
        presetKey: 'sub_comm_exam',
        category: 'academic_internal',
        name: 'Exam Management Committee',
        nameBn: 'পরীক্ষা পরিচালনা কমিটি',
        formationDate: '2026-01-01',
        formationBasis: 'headmaster_order',
        status: 'active',
        academicYear: '2026',
        members: [
          {
            id: 'm1',
            subCommitteeId: 'sc_exam_2026',
            sourceType: 'staff',
            staffId: 'staff_conv',
            name: 'Salma Akter',
            nameBn: 'সালমা আক্তার',
            role: 'convener',
            roleTitleBn: 'আহ্বায়ক, পরীক্ষা কমিটি',
            roleTitleEn: 'Convener, Exam Committee',
            status: 'active'
          }
        ]
      }
    ];

    const signatories = resolveExamCommitteeSignatories({
      subCommittees,
      staff,
      academicYear: '2026'
    });

    expect(signatories.length).toBe(2);
    expect(signatories[0].nameBn).toBe('সালমা আক্তার');
    expect(signatories[0].signatureUrl).toBe('data:image/png;base64,CONV_SIG');
    expect(signatories[1].isPrincipal).toBe(true);
    expect(signatories[1].nameBn).toBe('মোঃ আব্দুল করিম');
    expect(signatories[1].signatureUrl).toBe('data:image/png;base64,HT_SIG');
  });

  it('extracts Continuous Assessment MCQ, CW, Prac, CT, Total, GP, and Grade breakdown cleanly', () => {
    const caSub: CurriculumSubjectMapping = {
      id: 'sub_ca_1',
      curriculumId: 'curr_1',
      classId: 'cls_six',
      className: '৬ষ্ঠ শ্রেণি',
      subjectCode: '134',
      name: 'Agriculture',
      nameBn: 'কৃষিশিক্ষা',
      subjectType: 'continuous_assessment',
      passLogic: 'continuous_non_gpa',
      fullMarks: 50,
      passMarks: 17,
      mcqMarks: 10,
      continuousMarks: 50
    };

    const rawResult: ExamResult = {
      id: 'res_ca_1',
      examId: 'ex_1',
      studentId: 'st_1',
      subjectId: 'sub_ca_1',
      mcqMarksObtained: 10,
      cwMarksObtained: 15,
      practicalMarksObtained: 8,
      ctMarksObtained: 12,
      continuousMarksObtained: 27
    };

    const summary = calculateStudentExamSummary(
      'st_1',
      [caSub],
      [rawResult],
      'ex_1',
      defaultFallbackGradingRules
    );
    const caData = extractContinuousAssessmentBreakdown(summary.subjectReports[0], rawResult);
    expect(caData.hasMarks).toBe(true);
    expect(caData.mcq).toBe(10);
    expect(caData.cw).toBe(15);
    expect(caData.prac).toBe(8);
    expect(caData.ct).toBe(12);
    expect(caData.total).toBe(45);
    expect(caData.gp).toBe('5.00');
    expect(caData.grade).toBe('A+');
  });

  it('computes exact Legal, A3, and A4 paper geometry and clean pagination chunks', () => {
    const legalLandscape = getPaperDimensions('legal', 'landscape');
    const a3Landscape = getPaperDimensions('a3', 'landscape');
    const a4Landscape = getPaperDimensions('a4', 'landscape');

    expect(legalLandscape.widthMm).toBeCloseTo(355.6, 1);
    expect(legalLandscape.heightMm).toBeCloseTo(215.9, 1);
    expect(a3Landscape.widthMm).toBe(420);
    expect(a3Landscape.heightMm).toBe(297);
    expect(a4Landscape.widthMm).toBe(297);
    expect(a4Landscape.heightMm).toBe(210);
    expect(a3Landscape.targetWidthPx).toBeGreaterThan(legalLandscape.targetWidthPx);
    expect(legalLandscape.targetWidthPx).toBeGreaterThan(a4Landscape.targetWidthPx);

    const pages = paginateRows(Array.from({ length: 45 }, (_, i) => i + 1), 20, 24);
    expect(pages.length).toBe(3);
    expect(pages[0].length).toBe(20);
    expect(pages[1].length).toBe(24);
    expect(pages[2].length).toBe(1);
  });

  it('persists Marksheet Studio preferences with required defaults and supports QR verify_link vs result_summary payloads', () => {
    expect(defaultMarksheetSettings.showCombinedPaperTotal).toBe(false);
    expect(defaultMarksheetSettings.showAutoSignature).toBe(false);
    expect(defaultMarksheetSettings.qrPosition).toBe('behavior_right');
    expect(defaultMarksheetSettings.qrContentMode).toBe('verify_link');
    expect(defaultMarksheetSettings.showSubjectCode).toBe(true);
    expect(defaultMarksheetSettings.pageMarginMm).toBe(12);
    expect(defaultMarksheetSettings.logoSizePx).toBe(58);

    const store = useAppStore.getState();
    store.resetMarksheetSettings();
    store.updateMarksheetSettings({
      showCombinedPaperTotal: true,
      qrPosition: 'header_right',
      qrContentMode: 'result_summary',
      pageMarginMm: 16,
      logoSizePx: 72
    });
    const updated = useAppStore.getState().marksheetSettings;
    expect(updated.showCombinedPaperTotal).toBe(true);
    expect(updated.qrPosition).toBe('header_right');
    expect(updated.qrContentMode).toBe('result_summary');
    expect(updated.pageMarginMm).toBe(16);
    expect(updated.logoSizePx).toBe(72);

    const linkPayload = buildMarksheetQrPayload({
      mode: 'verify_link',
      origin: 'https://school.example.com',
      exam: { id: 'ex_1', name: 'Annual Exam', year: '2026', status: 'ongoing' },
      className: 'Class 8',
      sessionName: '2026',
      student: { id: 'st_9', studentId: '2026009', name: 'Karim', roll: '5' } as Student,
      studentSummary: {
        studentId: 'st_9',
        totalObtained: 680,
        totalMaxMarks: 750,
        percentage: 90.67,
        gpa: 5.0,
        grade: 'A+',
        isPassed: true,
        failedSubjectCount: 0,
        subjectReports: [],
        rank: 1
      }
    });
    expect(linkPayload).toContain('/#/verify/progress?id=st_9&term=ex_1&roll=5&year=2026');

    const summaryPayload = buildMarksheetQrPayload({
      mode: 'result_summary',
      institution: { name: 'Aziara High School' } as any,
      exam: { id: 'ex_1', name: 'Annual Exam', year: '2026', status: 'ongoing' },
      className: 'Class 8',
      sessionName: '2026',
      student: { id: 'st_9', studentId: '2026009', name: 'Karim', roll: '5' } as Student,
      studentSummary: {
        studentId: 'st_9',
        totalObtained: 680,
        totalMaxMarks: 750,
        percentage: 90.67,
        gpa: 5.0,
        grade: 'A+',
        isPassed: true,
        failedSubjectCount: 0,
        subjectReports: [],
        rank: 1
      }
    });
    expect(summaryPayload).toContain('Aziara High School');
    expect(summaryPayload).toContain('Name: Karim');
    expect(summaryPayload).toContain('GPA: 5.00');
    expect(summaryPayload).toContain('Merit: #1');

    store.resetMarksheetSettings();
    expect(useAppStore.getState().marksheetSettings.showCombinedPaperTotal).toBe(false);
    expect(useAppStore.getState().marksheetSettings.qrContentMode).toBe('verify_link');
  });

  it('computes real database-driven exam progress and grade distribution metrics', () => {
    const mockClasses = [{ id: 'cls_6', name: 'Class 6', nameBn: '৬ষ্ঠ শ্রেণি', orderIndex: 1 }];
    const mockGroups = [{ id: 'grp_general', name: 'General', nameBn: 'সাধারণ' }];
    const mockStudents: Student[] = [
      {
        id: 'st_1',
        studentId: '2026001',
        name: 'Rahim',
        nameBn: 'রহিম',
        class: '৬ষ্ঠ শ্রেণি',
        classId: 'cls_6',
        session: '2026',
        roll: '1',
        gender: 'Male',
        religion: 'Islam',
        status: 'active'
      } as Student
    ];
    const mockMapping: CurriculumSubjectMapping[] = [
      {
        id: 'csm_6_109',
        curriculumId: 'curr_1',
        classId: 'cls_6',
        className: '৬ষ্ঠ শ্রেণি',
        groupId: 'grp_general',
        groupName: 'General',
        subjectCode: '109',
        name: 'Mathematics',
        nameBn: 'গণিত',
        subjectType: 'compulsory',
        fullMarks: 100,
        passMarks: 33,
        cqMarks: 70,
        mcqMarks: 30
      }
    ];
    const mockResults: ExamResult[] = [
      {
        id: 'res_1',
        examId: 'ex_2026',
        studentId: 'st_1',
        subjectId: 'csm_6_109',
        cqMarksObtained: 62,
        mcqMarksObtained: 26
      }
    ];

    const stats = calculateExamOverviewStatistics({
      selectedSession: '2026',
      selectedExamId: 'ex_2026',
      students: mockStudents,
      academicClasses: mockClasses as any,
      academicGroups: mockGroups as any,
      academicSections: [],
      examTerms: [{ id: 'ex_2026', name: 'Annual', year: '2026', status: 'ongoing' }],
      curriculumMappings: mockMapping,
      gradingRules: defaultFallbackGradingRules,
      examResults: mockResults
    });

    const metrics = computeExamProgressMetrics({
      selectedSession: '2026',
      selectedExamId: 'ex_2026',
      students: mockStudents,
      academicClasses: mockClasses as any,
      academicGroups: mockGroups as any,
      academicSections: [],
      curriculumMappings: mockMapping,
      examResults: mockResults,
      stats
    });

    expect(metrics.overallMarksCompletionPercent).toBe(100);
    expect(metrics.resultReadinessStatus).toBe('ready');
    expect(metrics.gradeDistribution.find((g) => g.grade === 'A+')?.count).toBe(1);
  });

  it('round-trips Bengali & English QR verification snapshots and persists custom marksheet titles & UI preferences', () => {
    const qrUrl = buildMarksheetQrPayload({
      mode: 'verify_link',
      origin: 'https://biddalok.example.edu.bd',
      institution: { name: 'Aziara High School', nameBn: 'আজিয়ারা উচ্চ বিদ্যালয়', eiin: '105823' } as any,
      exam: { id: 'ex_2026', name: 'Annual Exam', nameBn: 'বার্ষিক পরীক্ষা', year: '2026', status: 'ongoing' },
      className: '৮ম শ্রেণি',
      sessionName: '2026',
      student: { id: 'st_42', studentId: '2026042', name: 'Tarek', nameBn: 'তারেক হাসান', roll: '3' } as Student,
      studentSummary: {
        studentId: 'st_42',
        totalObtained: 712,
        totalMaxMarks: 800,
        percentage: 89,
        gpa: 5.0,
        grade: 'A+',
        isPassed: true,
        failedSubjectCount: 0,
        subjectReports: [],
        rank: 2
      }
    });

    expect(qrUrl).toContain('/#/verify/progress?id=st_42&term=ex_2026&roll=3&year=2026&v=');
    const token = qrUrl.split('&v=')[1];
    const decoded = decodeMarksheetQrToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.i).toBe('আজিয়ারা উচ্চ বিদ্যালয়');
    expect(decoded?.n).toBe('তারেক হাসান');
    expect(decoded?.g).toBe('5.00');
    expect(decoded?.gr).toBe('A+');
    expect(decoded?.rk).toBe(2);

    const store = useAppStore.getState();
    store.updateMarksheetSettings({ customTitleBn: 'প্রগতিপত্র', customTitleEn: 'Progress Report' });
    expect(useAppStore.getState().marksheetSettings.customTitleBn).toBe('প্রগতিপত্র');
    expect(useAppStore.getState().marksheetSettings.customTitleEn).toBe('Progress Report');
    store.resetMarksheetSettings();
    expect(useAppStore.getState().marksheetSettings.customTitleBn).toBe('');

    store.updateUiPreferences({ theme: 'dark', density: 'compact', sidebarCollapsed: true });
    expect(useAppStore.getState().uiPreferences).toEqual({
      theme: 'dark',
      density: 'compact',
      sidebarCollapsed: true
    });
    store.updateUiPreferences({ theme: 'light', density: 'comfortable', sidebarCollapsed: false });
  });
});
