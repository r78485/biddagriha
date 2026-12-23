import {
  Student,
  AcademicClass,
  AcademicGroup,
  AcademicSection,
  AcademicSession,
  CurriculumDefinition,
  ExamTerm,
  ExamResult,
  GradingRule,
  CurriculumSubjectMapping,
  MasterLookupItem,
  SubjectItem,
  ExamineeSelectionRecord
} from '../types';
import {
  isClassMatch,
  isGroupMatch,
  isSessionMatch,
  normalizeText
} from './academicRelations';
import { calculateStudentExamSummary } from './examCalculations';
import { resolveClassCurriculumSubjects } from './examReportUtils';
import { isActiveStudent } from './studentStatus';

export interface GroupOverviewStatRow {
  groupId?: string;
  groupName: string;
  groupNameBn: string;
  isSubtotal?: boolean;
  isGrandTotal?: boolean;
  totalStudents: number;
  femaleStudents: number;
  totalExaminees: number;
  femaleExaminees: number;
  totalPassed: number;
  femalePassed: number;
  totalFailed: number;
  femaleFailed: number;
  gpa5_00: number;
  gpa4_00_4_99: number;
  gpa3_50_3_99: number;
  gpa3_00_3_49: number;
  gpa2_00_2_99: number;
  gpa1_00_1_99: number;
}

export interface ClassOverviewStat {
  classId: string;
  className: string;
  classNameBn: string;
  hasMultipleGroups: boolean;
  groupRows: GroupOverviewStatRow[];
  subtotalRow?: GroupOverviewStatRow;
}

export interface GrandOverviewSummary {
  classes: ClassOverviewStat[];
  grandTotal: GroupOverviewStatRow;
  totalEnrolled: number;
  totalExaminees: number;
  totalPassed: number;
  overallPassRate: number;
}

/**
 * Checks if an exam term is an Annual Examination
 */
export function isAnnualExam(exam?: ExamTerm | null): boolean {
  if (!exam) return false;
  const name = (exam.name || '').toLowerCase();
  const nameBn = exam.nameBn || '';
  const termCode = (exam.termCode || '').toLowerCase();
  return (
    termCode === 'annual' ||
    termCode === 'term_2' ||
    termCode === 'term_final' ||
    nameBn.includes('বার্ষিক') ||
    name.includes('annual') ||
    name.includes('final')
  );
}

/**
 * Checks if an exam term is a Half-Yearly Examination
 */
export function isHalfYearlyExam(exam?: ExamTerm | null): boolean {
  if (!exam) return false;
  const name = (exam.name || '').toLowerCase();
  const nameBn = exam.nameBn || '';
  const termCode = (exam.termCode || '').toLowerCase();
  return (
    termCode === 'half_yearly' ||
    termCode === 'term_1' ||
    nameBn.includes('অর্ধ-বার্ষিক') ||
    nameBn.includes('অর্ধবার্ষিক') ||
    name.includes('half') ||
    name.includes('mid')
  );
}

/**
 * Checks if a class is Class 10 (SSC candidate class)
 */
export function isClassTen(cls: AcademicClass | string): boolean {
  const name = typeof cls === 'string' ? cls : `${cls.name} ${cls.nameBn || ''}`;
  const norm = normalizeText(name);
  return (
    norm.includes('10') ||
    norm.includes('ten') ||
    norm.includes('১০') ||
    norm.includes('দশম')
  );
}

/**
 * Resolves effective exam ID for student taking into account Class 10 Test/Pre-Test substitution
 */
export function getEffectiveExamIdForStudent(
  studentClass: AcademicClass | string,
  selectedExam: ExamTerm | undefined,
  allExams: ExamTerm[],
  selectedSession: string
): string {
  if (!selectedExam) return allExams[0]?.id || '';
  const isTen = isClassTen(studentClass);

  if (isTen && isAnnualExam(selectedExam)) {
    // For Class 10 during Annual Exam, find SSC Test Exam
    const testExam = allExams.find(e => {
      const isMatchYear = !e.year || e.year === selectedSession;
      const isTestCode = e.termCode === 'test' || e.termCode === 'ssc_test';
      const isTestName = (e.nameBn || '').includes('নির্বাচনী') || (e.name || '').toLowerCase().includes('test');
      return isMatchYear && (isTestCode || isTestName);
    });
    if (testExam) return testExam.id;
  }

  if (isTen && isHalfYearlyExam(selectedExam)) {
    // For Class 10 during Half-Yearly Exam, find Pre-Test Exam
    const preTestExam = allExams.find(e => {
      const isMatchYear = !e.year || e.year === selectedSession;
      const isPreTestCode = e.termCode === 'pre_test' || e.termCode === 'pretest';
      const isPreTestName = (e.nameBn || '').includes('প্রাক-নির্বাচনী') || (e.name || '').toLowerCase().includes('pre-test');
      return isMatchYear && (isPreTestCode || isPreTestName);
    });
    if (preTestExam) return preTestExam.id;
  }

  return selectedExam.id;
}

/**
 * Creates an empty stat row
 */
function createEmptyRow(groupName: string, groupNameBn: string, isSubtotal = false, isGrandTotal = false): GroupOverviewStatRow {
  return {
    groupName,
    groupNameBn,
    isSubtotal,
    isGrandTotal,
    totalStudents: 0,
    femaleStudents: 0,
    totalExaminees: 0,
    femaleExaminees: 0,
    totalPassed: 0,
    femalePassed: 0,
    totalFailed: 0,
    femaleFailed: 0,
    gpa5_00: 0,
    gpa4_00_4_99: 0,
    gpa3_50_3_99: 0,
    gpa3_00_3_49: 0,
    gpa2_00_2_99: 0,
    gpa1_00_1_99: 0
  };
}

/**
 * Accumulates source row into target row
 */
function accumulateRow(target: GroupOverviewStatRow, source: GroupOverviewStatRow): void {
  target.totalStudents += source.totalStudents;
  target.femaleStudents += source.femaleStudents;
  target.totalExaminees += source.totalExaminees;
  target.femaleExaminees += source.femaleExaminees;
  target.totalPassed += source.totalPassed;
  target.femalePassed += source.femalePassed;
  target.totalFailed += source.totalFailed;
  target.femaleFailed += source.femaleFailed;
  target.gpa5_00 += source.gpa5_00;
  target.gpa4_00_4_99 += source.gpa4_00_4_99;
  target.gpa3_50_3_99 += source.gpa3_50_3_99;
  target.gpa3_00_3_49 += source.gpa3_00_3_49;
  target.gpa2_00_2_99 += source.gpa2_00_2_99;
  target.gpa1_00_1_99 += source.gpa1_00_1_99;
}

/**
 * Comprehensive calculator for Exam Overview statistics per class & group
 */
export function calculateExamOverviewStatistics(params: {
  selectedSession: string;
  selectedExamId: string;
  students: Student[];
  academicClasses: AcademicClass[];
  academicGroups: AcademicGroup[];
  academicSections?: AcademicSection[];
  examTerms: ExamTerm[];
  curriculumMappings: CurriculumSubjectMapping[];
  curriculums?: CurriculumDefinition[];
  gradingRules: GradingRule[];
  examResults: ExamResult[];
  masterReligions?: MasterLookupItem[];
  examineeSelections?: ExamineeSelectionRecord[];
}): GrandOverviewSummary {
  const {
    selectedSession,
    selectedExamId,
    students,
    academicClasses,
    academicGroups,
    examTerms,
    curriculumMappings,
    curriculums,
    gradingRules,
    examResults,
    masterReligions,
    examineeSelections
  } = params;

  const selectedExam = (examTerms || []).find(e => e.id === selectedExamId) || examTerms?.[0];
  const grandTotal = createEmptyRow('Total', 'সর্বমোট', false, true);
  const classesStats: ClassOverviewStat[] = [];

  // Sort classes predictably (6th, 7th, 8th, 9th, 10th...)
  const sortedClasses = [...(academicClasses || [])].sort((a, b) => {
    const aOrder = a.orderIndex !== undefined ? a.orderIndex : 999;
    const bOrder = b.orderIndex !== undefined ? b.orderIndex : 999;
    return aOrder - bOrder;
  });

  const examParticipantIds = new Set<string>();
  const targetExamId = selectedExam?.id || selectedExamId;
  (examResults || []).forEach(r => {
    if (!targetExamId || r.examId === targetExamId) {
      if (r.studentId) examParticipantIds.add(r.studentId);
      if (r.studentDbId) examParticipantIds.add(r.studentDbId);
    }
  });

  for (const cls of sortedClasses) {
    const classStudents = (students || []).filter(st => {
      const matchCls = isClassMatch(st, cls.nameBn || cls.name, academicClasses);
      const matchSes = isSessionMatch(st, selectedSession);
      const hasExamHistory =
        examParticipantIds.has(st.id) || (st.studentId ? examParticipantIds.has(st.studentId) : false);
      return matchCls && matchSes && (isActiveStudent(st) || hasExamHistory);
    });

    // Check if this class has groups (usually Class 9, 10 or whenever students have groups assigned)
    const distinctGroupNames = Array.from(
      new Set(
        classStudents
          .map(st => st.group)
          .filter((g): g is string => Boolean(g && g !== 'General' && g !== 'সাধারণ' && g.trim() !== ''))
      )
    );

    const hasGroups = distinctGroupNames.length > 0;
    const groupRows: GroupOverviewStatRow[] = [];

    // Define groups to iterate for this class
    const targetGroups: { id?: string; name: string; nameBn: string }[] = hasGroups
      ? [
          { name: 'Humanities', nameBn: 'মানবিক' },
          { name: 'Business Studies', nameBn: 'ব্যবসায় শিক্ষা' },
          { name: 'Science', nameBn: 'বিজ্ঞান' }
        ]
      : [{ name: 'General', nameBn: 'সাধারণ' }];

    // If there are other custom groups present in students, include them too
    if (hasGroups) {
      distinctGroupNames.forEach(gName => {
        const alreadyIncluded = targetGroups.some(tg =>
          tg.name.toLowerCase() === gName.toLowerCase() || tg.nameBn === gName
        );
        if (!alreadyIncluded) {
          targetGroups.push({ name: gName, nameBn: gName });
        }
      });
    }

    const subtotalRow = hasGroups ? createEmptyRow('Subtotal', 'উপমোট', true) : undefined;

    // Effective exam ID for this class
    const effectiveExamId = getEffectiveExamIdForStudent(cls, selectedExam, examTerms, selectedSession);

    // Subjects mapped strictly for active curriculum & this class (deduplicated)
    const classSubjectMappings = resolveClassCurriculumSubjects({
      curriculumMappings,
      curriculums,
      exam: selectedExam,
      targetClass: cls.id,
      academicClasses,
      academicGroups,
      dedupeAcrossGroups: false
    });

    for (const grp of targetGroups) {
      const row = createEmptyRow(grp.name, grp.nameBn);

      const cohort = classStudents.filter(st => {
        if (!hasGroups) return true;
        return isGroupMatch(st, grp.name, academicGroups);
      });

      row.totalStudents = cohort.length;
      row.femaleStudents = cohort.filter(st => {
        const g = (st.gender || '').toLowerCase();
        return g === 'female' || g === 'ছাত্রী' || g === 'মহিলা';
      }).length;

      for (const st of cohort) {
        const g = String(st.gender || '').toLowerCase();
        const isFemale = g === 'female' || g === 'ছাত্রী' || g === 'মহিলা';
        
        // Compute student summary using effectiveExamId
        const summary = calculateStudentExamSummary(
          st.id,
          classSubjectMappings,
          examResults,
          effectiveExamId,
          gradingRules,
          st,
          masterReligions,
          academicGroups
        );

        const examineeRecord = (examineeSelections || []).find(
          es => es.examId === effectiveExamId && es.studentId === st.id
        );
        const isExcludedExaminee = examineeRecord && examineeRecord.status === 'absent';
        const isExplicitExaminee = examineeRecord && examineeRecord.status === 'present';

        const isExaminee = !isExcludedExaminee && (isExplicitExaminee || summary.subjectReports.some(r => r.hasMarks));
        if (isExaminee) {
          row.totalExaminees += 1;
          if (isFemale) row.femaleExaminees += 1;

          if (summary.isPassed) {
            row.totalPassed += 1;
            if (isFemale) row.femalePassed += 1;

            const gpa = summary.gpa || 0;
            if (gpa >= 5.0) {
              row.gpa5_00 += 1;
            } else if (gpa >= 4.0) {
              row.gpa4_00_4_99 += 1;
            } else if (gpa >= 3.5) {
              row.gpa3_50_3_99 += 1;
            } else if (gpa >= 3.0) {
              row.gpa3_00_3_49 += 1;
            } else if (gpa >= 2.0) {
              row.gpa2_00_2_99 += 1;
            } else if (gpa >= 1.0) {
              row.gpa1_00_1_99 += 1;
            }
          } else {
            row.totalFailed += 1;
            if (isFemale) row.femaleFailed += 1;
          }
        }
      }

      groupRows.push(row);
      if (subtotalRow) {
        accumulateRow(subtotalRow, row);
      }
      accumulateRow(grandTotal, row);
    }

    classesStats.push({
      classId: cls.id,
      className: cls.name,
      classNameBn: cls.nameBn || cls.name,
      hasMultipleGroups: hasGroups,
      groupRows,
      subtotalRow
    });
  }

  const overallPassRate =
    grandTotal.totalExaminees > 0
      ? Math.round((grandTotal.totalPassed / grandTotal.totalExaminees) * 100)
      : 0;

  return {
    classes: classesStats,
    grandTotal,
    totalEnrolled: grandTotal.totalStudents,
    totalExaminees: grandTotal.totalExaminees,
    totalPassed: grandTotal.totalPassed,
    overallPassRate
  };
}
