import React, { useMemo, useRef, useState } from 'react';
import {
  FileDown,
  RefreshCw,
  Download,
  LayoutGrid,
  ShieldAlert,
  ShieldCheck,
  PenTool,
  FileText
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  Student,
  SubjectItem,
  CurriculumSubjectMapping,
  ExamResultEntry,
  GradingRule,
  ExamTerm,
  Institution
} from '../../types';
import { useAppStore } from '../../store/useAppStore';
import {
  calculateStudentExamSummary,
  calculateClassMeritList,
  toBengaliRank,
  toEnglishRank,
  MeritRankingBasis
} from '../../utils/examCalculations';
import { isReligionSubject } from '../../utils/academicRelations';
import {
  extractContinuousAssessmentBreakdown,
  formatStudentResultStatus,
  getSubjectCode,
  isContinuousAssessmentSubject,
  isOptionalFourthSubject,
  paginateRows,
  resolveExamCommitteeSignatories,
  sortSubjectsByDisplayOrder
} from '../../utils/examReportUtils';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { detectExamUnreconciledConflicts } from '../../utils/assessmentReconciliation';
import {
  resolveLocalizedClassName,
  resolveLocalizedGroupName,
  resolveLocalizedSectionName,
  resolveLocalizedSubjectName
} from '../../utils/localizationResolver';
import {
  downloadExamReportPDF,
  getPaperDimensions,
  PdfPaperFormat
} from '../../utils/pdfGenerator';
import { ExamLetterhead } from './reports/ExamLetterhead';
import { ExamCommitteeSignatureFooter } from './reports/ExamCommitteeSignatureFooter';
import { ReportLanguageToggle, useReportLanguage } from './reports/ReportLanguageToggle';
import { AssessmentConflictActionBar } from './AssessmentConflictActionBar';
import { PieDonutChart } from '../ui/DataCharts';

interface TabulationSheetViewProps {
  institution?: Institution;
  exam: ExamTerm;
  className: string;
  sectionName?: string;
  groupName?: string;
  sessionName?: string;
  subjects: (SubjectItem | CurriculumSubjectMapping)[];
  students: Student[];
  gradingRules: GradingRule[];
  examResults: ExamResultEntry[];
  isBn: boolean;
}

interface TabulationColumn {
  id: string;
  subject: SubjectItem | CurriculumSubjectMapping;
  displayNameBn: string;
  displayNameEn: string;
  fullNameBn: string;
  fullNameEn: string;
  codeLabel: string;
  isConsolidatedReligion: boolean;
  isContinuousAssessment: boolean;
  showCaMcq: boolean;
  subColsCount: number;
  slotKind?: 'regular' | 'religion' | 'alternative_compulsory' | 'fourth_subject' | 'ca_elective';
  slotSubjectCodes?: string[];
}

export const TabulationSheetView: React.FC<TabulationSheetViewProps> = ({
  institution,
  exam,
  className,
  sectionName,
  groupName,
  sessionName,
  subjects,
  students,
  gradingRules,
  examResults,
  isBn
}) => {
  const {
    masterReligions,
    masterSubjects,
    academicClasses,
    academicGroups,
    academicSections,
    staff,
    subCommittees,
    examRankingPolicy,
    updateExamTerm
  } = useAppStore();
  const reportRef = useRef<HTMLDivElement>(null);

  const [reportLang, setReportLang, rptIsBn] = useReportLanguage(isBn);
  const basePolicy = exam.meritRankingPolicy || examRankingPolicy;
  const [rankingBasis, setRankingBasis] = useState<MeritRankingBasis>(basePolicy?.basis || 'total_marks');
  // Default paper size: Legal (8.5 x 14 in); alternatives: A3, A4
  const [paperFormat, setPaperFormat] = useState<PdfPaperFormat>('legal');
  // Auto Signature OFF by default
  const [showAutoSignature, setShowAutoSignature] = useState<boolean>(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(
    null
  );

  const committeeSignatories = useMemo(() => {
    return resolveExamCommitteeSignatories({
      subCommittees,
      staff,
      institution,
      academicYear: sessionName || exam.year
    });
  }, [subCommittees, staff, institution, sessionName, exam.year]);

  const rollsMap = useMemo(() => {
    const map: Record<string, number> = {};
    students.forEach((st) => {
      map[st.id] = parseInt(st.roll || '999999', 10) || 999999;
    });
    return map;
  }, [students]);

  const orderedSubjects = useMemo(() => {
    return sortSubjectsByDisplayOrder(subjects, masterSubjects || []);
  }, [subjects, masterSubjects]);

  const unreconciledConflicts = useMemo(() => {
    return detectExamUnreconciledConflicts({
      examId: exam.id,
      subjects: orderedSubjects,
      examResults: examResults || [],
      masterSubjects: masterSubjects || []
    });
  }, [exam.id, orderedSubjects, examResults, masterSubjects]);

  const summaries = useMemo(() => {
    return students.map((st) =>
      calculateStudentExamSummary(
        st.id,
        orderedSubjects,
        examResults,
        exam.id,
        gradingRules,
        st,
        masterReligions,
        academicGroups
      )
    );
  }, [students, orderedSubjects, examResults, exam.id, gradingRules, masterReligions, academicGroups]);

  const rankedSummaries = useMemo(() => {
    return calculateClassMeritList(summaries, rollsMap, {
      ...(basePolicy || {
        basis: rankingBasis,
        requireAllCompulsoryPassFirst: true,
        tieBreakerOrder: ['gpa', 'total_marks', 'failed_count', 'roll'],
        incompletePolicy: 'exclude_from_merit'
      }),
      basis: rankingBasis
    });
  }, [summaries, rollsMap, basePolicy, rankingBasis]);

  const summaryByStudentId = useMemo(() => {
    const map = new Map<string, (typeof rankedSummaries)[0]>();
    rankedSummaries.forEach((s) => map.set(s.studentId, s));
    return map;
  }, [rankedSummaries]);

  const rawResultMap = useMemo(() => {
    const map = new Map<string, ExamResultEntry>();
    (examResults || []).forEach((r) => {
      if (r.examId === exam.id && r.studentId && r.subjectId) {
        map.set(`${r.studentId}::${r.subjectId}`, r);
        const suffixMatch = String(r.subjectId).match(/_([0-9]{2,4})$/);
        if (suffixMatch) {
          map.set(`${r.studentId}::${suffixMatch[1]}`, r);
        }
      }
    });
    return map;
  }, [examResults, exam.id]);

  // Dual Top Summary Statistics (100% real cohort database calculations)
  const cohortSummaryStats = useMemo(() => {
    const totalStudents = students.length;
    let appeared = 0;
    let passedAll = 0;
    let failedOne = 0;
    let failedMultiple = 0;
    let absentCount = 0;

    let countAPlus = 0;
    let countA = 0;
    let countAMinus = 0;
    let countB = 0;
    let countC = 0;
    let countD = 0;
    let countF = 0;

    rankedSummaries.forEach((sum) => {
      const hasMarks = sum.hasAnyMarks ?? sum.subjectReports.some((r) => r.hasMarks);
      if (sum.isCompletelyAbsent || !hasMarks) {
        absentCount += 1;
        return;
      }
      appeared += 1;
      if (sum.isPassed) {
        passedAll += 1;
        if (sum.grade === 'A+') countAPlus += 1;
        else if (sum.grade === 'A') countA += 1;
        else if (sum.grade === 'A-') countAMinus += 1;
        else if (sum.grade === 'B') countB += 1;
        else if (sum.grade === 'C') countC += 1;
        else if (sum.grade === 'D') countD += 1;
      } else {
        countF += 1;
        if (sum.failedSubjectCount === 1) failedOne += 1;
        else if (sum.failedSubjectCount > 1) failedMultiple += 1;
      }
    });

    const passRate = appeared > 0 ? ((passedAll / appeared) * 100).toFixed(2) : '0.00';

    return {
      totalStudents,
      appeared,
      passedAll,
      passRate,
      failedOne,
      failedMultiple,
      absentCount,
      grades: {
        'A+': countAPlus,
        A: countA,
        'A-': countAMinus,
        B: countB,
        C: countC,
        D: countD,
        F: countF
      }
    };
  }, [students.length, rankedSummaries]);

  // Build Tabulation Columns:
  // 1. All regular & optional subjects first (consolidating religion, multi-choice alternative compulsory, and multi-choice 4th subjects into shared logical slots)
  // 2. All Continuous Assessment subjects strictly AFTER regular subjects (consolidating multi-choice Class 6-8 CA electives into 1 logical slot)
  const tabulationColumns = useMemo<TabulationColumn[]>(() => {
    const regularCols: TabulationColumn[] = [];
    const caCols: TabulationColumn[] = [];
    let religionAdded = false;
    let fourthSlotAdded = false;
    let caElectiveSlotAdded = false;
    const altSlotAdded = new Set<string>();

    const religionSubs = orderedSubjects.filter((s) => isReligionSubject(s));

    const isAssignedToAnyStudent = (sub: SubjectItem | CurriculumSubjectMapping, requireOptional?: boolean) => {
      const code = getSubjectCode(sub);
      return summaries.some((sum) =>
        sum.subjectReports.some((r) => {
          const matches = r.subject.id === sub.id || (code && getSubjectCode(r.subject) === code);
          if (!matches) return false;
          if (requireOptional === true) return isOptionalFourthSubject(r.subject);
          if (requireOptional === false) return !isOptionalFourthSubject(r.subject);
          return true;
        })
      );
    };

    const activeFourthSubs = orderedSubjects.filter(
      (s) => !isContinuousAssessmentSubject(s) && isOptionalFourthSubject(s) && isAssignedToAnyStudent(s, true)
    );
    const activeCaElectiveSubs = orderedSubjects.filter(
      (s) =>
        isContinuousAssessmentSubject(s) &&
        (s as CurriculumSubjectMapping).electiveGroupId === 'continuous_elective_6_8' &&
        isAssignedToAnyStudent(s)
    );
    const ALT_PAIRS: { key: string; codes: [string, string] }[] = [
      { key: 'alt_sci_138_126', codes: ['138', '126'] },
      { key: 'alt_hum_141_140', codes: ['141', '140'] },
    ];
    const activeAltPairByCode = new Map<string, { key: string; subs: (SubjectItem | CurriculumSubjectMapping)[] }>();
    for (const pair of ALT_PAIRS) {
      const present = orderedSubjects.filter(
        (s) =>
          !isOptionalFourthSubject(s) &&
          !isContinuousAssessmentSubject(s) &&
          pair.codes.includes(getSubjectCode(s)) &&
          isAssignedToAnyStudent(s, false)
      );
      if (present.length > 1) {
        present.forEach((s) => activeAltPairByCode.set(getSubjectCode(s), { key: pair.key, subs: present }));
      }
    }

    const mergeSlotSubjectTemplate = (subs: (SubjectItem | CurriculumSubjectMapping)[]) => ({
      ...subs[0],
      cqMarks: Math.max(...subs.map((s) => Number(s.cqMarks || 0))),
      mcqMarks: Math.max(...subs.map((s) => Number(s.mcqMarks || 0))),
      practicalMarks: Math.max(...subs.map((s) => Number(s.practicalMarks || 0))),
    });

    orderedSubjects.forEach((sub) => {
      const subCode = getSubjectCode(sub);
      const isCA = isContinuousAssessmentSubject(sub);

      if (isReligionSubject(sub)) {
        if (!religionAdded) {
          religionAdded = true;
          const codes = religionSubs.map((r) => getSubjectCode(r)).filter(Boolean);
          const subColsCount =
            2 +
            (sub.cqMarks ? 1 : 0) +
            (sub.mcqMarks ? 1 : 0) +
            (sub.practicalMarks ? 1 : 0);
          regularCols.push({
            id: 'col_religion_consolidated',
            subject: sub,
            displayNameBn: 'ধর্ম',
            displayNameEn: 'Rel',
            fullNameBn: 'ধর্ম ও নৈতিক শিক্ষা',
            fullNameEn: 'Religion & Moral Education',
            codeLabel: codes.length > 1 ? `${codes[0]}-${codes[codes.length - 1]}` : codes[0] || '',
            isConsolidatedReligion: true,
            isContinuousAssessment: false,
            showCaMcq: false,
            subColsCount,
            slotKind: 'religion',
            slotSubjectCodes: codes
          });
        }
        return;
      }

      // Shared logical slot for mutually exclusive alternative compulsory subjects (e.g. Biology 138 / Higher Math 126)
      if (!isCA && !isOptionalFourthSubject(sub) && activeAltPairByCode.has(subCode)) {
        const pairInfo = activeAltPairByCode.get(subCode)!;
        if (!altSlotAdded.has(pairInfo.key)) {
          altSlotAdded.add(pairInfo.key);
          const tpl = mergeSlotSubjectTemplate(pairInfo.subs);
          const codes = pairInfo.subs.map((s) => getSubjectCode(s)).filter(Boolean);
          const subColsCount =
            2 + (tpl.cqMarks ? 1 : 0) + (tpl.mcqMarks ? 1 : 0) + (tpl.practicalMarks ? 1 : 0);
          regularCols.push({
            id: `col_${pairInfo.key}`,
            subject: tpl,
            displayNameBn: 'বিভাগীয় ঐচ্ছিক',
            displayNameEn: 'Choice Sub',
            fullNameBn: 'বিভাগীয় বিকল্প আবশ্যিক বিষয়',
            fullNameEn: 'Alternative Compulsory Subject',
            codeLabel: codes.join('/'),
            isConsolidatedReligion: false,
            isContinuousAssessment: false,
            showCaMcq: false,
            subColsCount,
            slotKind: 'alternative_compulsory',
            slotSubjectCodes: codes
          });
        }
        return;
      }

      // Shared logical slot for 4th / Optional subjects when students in the same cohort take different 4th subjects
      if (!isCA && isOptionalFourthSubject(sub) && activeFourthSubs.length > 1) {
        if (!fourthSlotAdded) {
          fourthSlotAdded = true;
          const tpl = mergeSlotSubjectTemplate(activeFourthSubs);
          const codes = activeFourthSubs.map((s) => getSubjectCode(s)).filter(Boolean);
          const subColsCount =
            2 + (tpl.cqMarks ? 1 : 0) + (tpl.mcqMarks ? 1 : 0) + (tpl.practicalMarks ? 1 : 0);
          regularCols.push({
            id: 'col_fourth_subject_slot',
            subject: tpl,
            displayNameBn: '৪র্থ বিষয়',
            displayNameEn: '4th Sub',
            fullNameBn: 'চতুর্থ (ঐচ্ছিক) বিষয়',
            fullNameEn: 'Fourth (Optional) Subject',
            codeLabel: codes.join('/'),
            isConsolidatedReligion: false,
            isContinuousAssessment: false,
            showCaMcq: false,
            subColsCount,
            slotKind: 'fourth_subject',
            slotSubjectCodes: codes
          });
        }
        return;
      }

      // Shared logical slot for Class 6-8 selective CA subjects when students take different CA electives
      if (
        isCA &&
        (sub as CurriculumSubjectMapping).electiveGroupId === 'continuous_elective_6_8' &&
        activeCaElectiveSubs.length > 1
      ) {
        if (!caElectiveSlotAdded) {
          caElectiveSlotAdded = true;
          const tpl = mergeSlotSubjectTemplate(activeCaElectiveSubs);
          const codes = activeCaElectiveSubs.map((s) => getSubjectCode(s)).filter(Boolean);
          const showCaMcq = Boolean(tpl.mcqMarks && tpl.mcqMarks > 0);
          caCols.push({
            id: 'col_ca_elective_slot',
            subject: tpl,
            displayNameBn: 'ঐচ্ছিক ধারাবাহিক',
            displayNameEn: 'Selective CA',
            fullNameBn: 'ঐচ্ছিক ধারাবাহিক মূল্যায়ন বিষয়',
            fullNameEn: 'Selective Continuous Assessment',
            codeLabel: codes.join('/'),
            isConsolidatedReligion: false,
            isContinuousAssessment: true,
            showCaMcq,
            subColsCount: showCaMcq ? 6 : 5,
            slotKind: 'ca_elective',
            slotSubjectCodes: codes
          });
        }
        return;
      }

      if (
        (sub as CurriculumSubjectMapping).electiveGroupId === 'continuous_elective_6_8' ||
        sub.isOptional ||
        (sub as CurriculumSubjectMapping).subjectType === 'optional_4th'
      ) {
        if (!isAssignedToAnyStudent(sub)) return;
      }

      const masterSub = (masterSubjects || []).find(
        (ms) => ms.code === subCode || ms.id === subCode
      );
      const resolvedFullBn = resolveLocalizedSubjectName(sub, masterSubjects || [], true);
      const resolvedFullEn = resolveLocalizedSubjectName(sub, masterSubjects || [], false);
      const shortBn = sub.shortNameBn || masterSub?.shortNameBn || resolvedFullBn;
      const shortEn = sub.shortName || masterSub?.shortName || resolvedFullEn;

      // Strictly follow active Assessment Configuration: show CA MCQ ONLY when configured (mcqMarks > 0).
      // Obsolete legacy MCQ marks never resurrect a removed column.
      const anyStudentHasCaMcq = Boolean(isCA && sub.mcqMarks && sub.mcqMarks > 0);

      const subColsCount = isCA
        ? anyStudentHasCaMcq
          ? 6
          : 5
        : 2 +
          (sub.cqMarks ? 1 : 0) +
          (sub.mcqMarks ? 1 : 0) +
          (sub.practicalMarks ? 1 : 0);

      const colObj: TabulationColumn = {
        id: sub.id,
        subject: sub,
        displayNameBn: shortBn,
        displayNameEn: shortEn,
        fullNameBn: sub.nameBn || sub.name,
        fullNameEn: sub.name,
        codeLabel: subCode,
        isConsolidatedReligion: false,
        isContinuousAssessment: isCA,
        showCaMcq: Boolean(anyStudentHasCaMcq),
        subColsCount,
        slotKind: 'regular'
      };

      if (isCA) caCols.push(colObj);
      else regularCols.push(colObj);
    });

    return [...regularCols, ...caCols];
  }, [orderedSubjects, summaries, masterSubjects]);

  // Shared resolver for both Excel export and HTML/PDF tabulation rows
  const resolveColumnReport = (
    col: TabulationColumn,
    sum: (typeof rankedSummaries)[0] | undefined
  ) => {
    if (!sum) return undefined;
    if (col.isConsolidatedReligion || col.slotKind === 'religion') {
      return sum.subjectReports.find((r) => isReligionSubject(r.subject));
    }
    if (col.slotSubjectCodes && col.slotSubjectCodes.length > 1) {
      return sum.subjectReports.find((r) => {
        const code = getSubjectCode(r.subject);
        if (!col.slotSubjectCodes!.includes(code)) return false;
        if (col.slotKind === 'fourth_subject') return isOptionalFourthSubject(r.subject);
        if (col.slotKind === 'alternative_compulsory') return !isOptionalFourthSubject(r.subject);
        if (col.slotKind === 'ca_elective') return isContinuousAssessmentSubject(r.subject);
        return true;
      });
    }
    const subCode = getSubjectCode(col.subject);
    return sum.subjectReports.find(
      (r) => r.subject.id === col.subject.id || (subCode && getSubjectCode(r.subject) === subCode)
    );
  };

  const getShortCodeBadge = (
    col: TabulationColumn,
    rep: ReturnType<typeof resolveColumnReport>
  ): string => {
    if (!rep || !col.slotSubjectCodes || col.slotSubjectCodes.length <= 1 || col.isConsolidatedReligion) {
      return '';
    }
    const code = getSubjectCode(rep.subject);
    const ms = (masterSubjects || []).find((m) => m.code === code || m.id === code);
    const shortLabel = rptIsBn
      ? rep.subject.shortNameBn || ms?.shortNameBn || code
      : rep.subject.shortName || ms?.shortName || code;
    return shortLabel || code || '';
  };

  // Dynamic Policy Note for Center Header (derived strictly from actual CA & 4th subjects)
  const tabulationPolicyNote = useMemo(() => {
    const caNames = Array.from(
      new Set(
        tabulationColumns
          .filter((c) => c.isContinuousAssessment)
          .map((c) => (rptIsBn ? c.fullNameBn : c.fullNameEn))
      )
    );
    const hasOptional = tabulationColumns.some(
      (c) => !c.isContinuousAssessment && isOptionalFourthSubject(c.subject)
    );

    const parts: string[] = [];
    if (caNames.length > 0) {
      parts.push(
        rptIsBn
          ? `বি.দ্র.: সর্বমোট নম্বর ও জিপিএ নির্ধারণের ক্ষেত্রে ${caNames.join(', ')} বিষয়ের প্রাপ্ত নম্বর হিসাবে ধরা হয়নি।`
          : `Note: ${caNames.join(', ')} marks are excluded from Total Marks and GPA.`
      );
    }
    if (hasOptional) {
      parts.push(
        rptIsBn
          ? 'চতুর্থ বিষয়ের ২.০০-এর অতিরিক্ত গ্রেড পয়েন্ট মূল জিপিএ-তে যোগ হয়েছে।'
          : '4th optional subject GP above 2.00 is added to final GPA.'
      );
    }
    return parts.join(' ');
  }, [tabulationColumns, rptIsBn]);

  // Dynamic Content-Aware Column-Fit & Full-Page Height Pagination Engine
  const layoutMetrics = useMemo(() => {
    const dims = getPaperDimensions(paperFormat, 'landscape');
    const padX = 16;
    const printableWidthPx = dims.targetWidthPx - padX * 2;
    const subjectMicroCols = tabulationColumns.reduce((acc, c) => acc + c.subColsCount, 0);

    // Content-aware width analysis across actual cohort data
    const maxRollChars = Math.max(
      2,
      ...students.map((st) => String(st.roll || '').trim().length)
    );
    const maxNameChars = Math.max(
      10,
      ...students.map((st) => String(rptIsBn ? st.nameBn || st.name : st.name || '').trim().length)
    );
    const hasCombinedFailAbsent = summaries.some(
      (s) => (s.failedWrittenSubjectCount || 0) > 0 && (s.absentSubjectCount || 0) > 0
    );

    // Content-aware clamped widths: compact Roll/Merit/Totals -> maximum usable space for subject marks
    const rollW = Math.min(
      paperFormat === 'a3' ? 34 : 30,
      Math.max(24, maxRollChars * 6 + 10)
    );
    const baseNameW = Math.min(
      paperFormat === 'a3' ? 148 : paperFormat === 'legal' ? 122 : 98,
      Math.max(paperFormat === 'a4' ? 84 : 96, Math.round(maxNameChars * (paperFormat === 'a3' ? 5.2 : 4.4)))
    );
    const nameW = baseNameW;
    const totalW = paperFormat === 'a3' ? 42 : paperFormat === 'legal' ? 38 : 34;
    const gpaW = paperFormat === 'a3' ? 38 : paperFormat === 'legal' ? 34 : 30;
    const gradeW = paperFormat === 'a3' ? 30 : paperFormat === 'legal' ? 27 : 24;
    const statusW = hasCombinedFailAbsent
      ? paperFormat === 'a3'
        ? 86
        : paperFormat === 'legal'
        ? 76
        : 66
      : paperFormat === 'a3'
      ? 66
      : paperFormat === 'legal'
      ? 58
      : 50;
    const meritW = paperFormat === 'a3' ? 42 : paperFormat === 'legal' ? 38 : 34;

    const fixedWidthSum = rollW + nameW + totalW + gpaW + gradeW + statusW + meritW;
    const remainingForSubjects = Math.max(260, printableWidthPx - fixedWidthSum);
    const microColWidth = remainingForSubjects / Math.max(1, subjectMicroCols);

    // Controlled shrink-to-fit typography so ZERO text or digits ever cross cell borders
    const computedFont = Math.min(
      paperFormat === 'a3' ? 11.0 : paperFormat === 'legal' ? 9.8 : 8.6,
      Math.max(6.8, Number((microColWidth * 0.43).toFixed(1)))
    );
    const headerFontPx = Math.max(6.8, Number((computedFont * 0.95).toFixed(1)));
    const subHeaderFontPx = Math.max(6.3, Number((computedFont * 0.86).toFixed(1)));
    const cellPadY = paperFormat === 'a3' ? 3.2 : paperFormat === 'legal' ? 2.4 : 1.8;
    const cellPadX = microColWidth < 19 ? 1 : 2;

    // Exact vertical pagination so each page fills cleanly without wasted footer gap
    const rowHeightPx = Math.max(16, Math.ceil(computedFont * 1.32 + cellPadY * 2 + 1.5));
    const tableHeaderHeightPx = Math.ceil(headerFontPx * 2.2 + subHeaderFontPx * 1.4 + 12);
    const page1HeaderHeightPx = paperFormat === 'a3' ? 174 : 162;
    const nextPageHeaderHeightPx = 56;
    const footerHeightPx = 58;
    const outerPadY = 24;

    const page1AvailablePx =
      dims.targetHeightPx - outerPadY - page1HeaderHeightPx - tableHeaderHeightPx - footerHeightPx;
    const nextPageAvailablePx =
      dims.targetHeightPx - outerPadY - nextPageHeaderHeightPx - tableHeaderHeightPx - footerHeightPx;

    const firstPageRows = Math.max(12, Math.floor(page1AvailablePx / rowHeightPx));
    const nextPageRows = Math.max(16, Math.floor(nextPageAvailablePx / rowHeightPx));

    return {
      ...dims,
      padX,
      subjectMicroCols,
      totalMicroCols: 2 + subjectMicroCols + 5,
      rollW,
      nameW,
      totalW,
      gpaW,
      gradeW,
      statusW,
      meritW,
      microColWidth,
      baseFontPx: computedFont,
      headerFontPx,
      subHeaderFontPx,
      cellPadX,
      cellPadY,
      firstPageRows,
      nextPageRows
    };
  }, [paperFormat, tabulationColumns, students, summaries, rptIsBn]);

  const studentPages = useMemo(() => {
    return paginateRows(students, layoutMetrics.firstPageRows, layoutMetrics.nextPageRows);
  }, [students, layoutMetrics.firstPageRows, layoutMetrics.nextPageRows]);

  const handleDownloadPdf = async () => {
    if (!reportRef.current || isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    setExportProgress({ current: 1, total: studentPages.length });
    try {
      const safeClass = (className || 'Class').replace(/\s+/g, '_');
      const fileName = `Tabulation_Sheet_${safeClass}_${sessionName || exam.year || '2026'}.pdf`;
      await downloadExamReportPDF(reportRef.current, fileName, {
        orientation: 'landscape',
        format: paperFormat,
        onProgress: (current, total) => setExportProgress({ current, total })
      });
    } catch (err) {
      console.error('Failed to download Tabulation Sheet PDF:', err);
    } finally {
      setIsDownloadingPdf(false);
      setExportProgress(null);
    }
  };

  const handleExportExcel = () => {
    const rows = students.map((st) => {
      const sum = summaryByStudentId.get(st.id);
      const row: Record<string, string | number> = {
        [rptIsBn ? 'রোল' : 'Roll']: st.roll || '',
        [rptIsBn ? 'শিক্ষার্থীর নাম' : 'Student Name']: rptIsBn ? st.nameBn || st.name : st.name,
        [rptIsBn ? 'আইডি' : 'ID']: st.studentId || ''
      };

      tabulationColumns.forEach((col) => {
        const sub = col.subject;
        const rep = resolveColumnReport(col, sum);
        const actualSub = rep?.subject || col.subject;
        const actualSubCode = getSubjectCode(actualSub);
        const subLabel = rptIsBn ? col.displayNameBn : col.displayNameEn;
        const slotBadge = getShortCodeBadge(col, rep);
        if (slotBadge) {
          row[`${subLabel}_Sub`] = slotBadge;
        }

        if (col.isContinuousAssessment) {
          const raw =
            rawResultMap.get(`${st.id}::${actualSub.id}`) ||
            (actualSubCode ? rawResultMap.get(`${st.id}::${actualSubCode}`) : undefined);
          const ca = extractContinuousAssessmentBreakdown(rep, raw);
          if (col.showCaMcq) row[`${subLabel}_MCQ`] = ca.hasMarks && ca.mcq !== null ? ca.mcq : '';
          row[`${subLabel}_CW`] = ca.hasMarks && ca.cw !== null ? ca.cw : '';
          row[`${subLabel}_Prac`] = ca.hasMarks && ca.prac !== null ? ca.prac : '';
          row[`${subLabel}_CT`] = ca.hasMarks && ca.ct !== null ? ca.ct : '';
          row[`${subLabel}_Total`] = ca.hasMarks ? ca.total : '';
          row[`${subLabel}_GP`] = ca.hasMarks ? ca.gp : '';
        } else {
          if (sub.cqMarks)
            row[`${subLabel}_CQ`] =
              rep?.hasMarks && rep.scores.cq !== null && rep.scores.cq !== undefined ? rep.scores.cq : '';
          if (sub.mcqMarks)
            row[`${subLabel}_MCQ`] =
              rep?.hasMarks && rep.scores.mcq !== null && rep.scores.mcq !== undefined ? rep.scores.mcq : '';
          if (sub.practicalMarks)
            row[`${subLabel}_Prac`] =
              rep?.hasMarks && rep.scores.practical !== null && rep.scores.practical !== undefined
                ? rep.scores.practical
                : '';
          row[`${subLabel}_Total`] = rep?.hasMarks ? rep.evaluation.total : '';
          row[`${subLabel}_GP`] = rep?.hasMarks ? rep.evaluation.gpa.toFixed(2) : '';
        }
      });

      row['Total'] = sum?.hasAnyMarks ? sum.totalObtained : '';
      row['GPA'] = sum?.hasAnyMarks ? sum.gpa.toFixed(2) : '';
      row['Grade'] = sum?.hasAnyMarks ? sum.grade : '';
      row[rptIsBn ? 'ফলাফল' : 'Status'] = formatStudentResultStatus(sum, rptIsBn, {
        excludeAbsentInFailLabel: true,
        compact: true
      });
      row[rptIsBn ? 'মেধাক্রম' : 'Merit'] = sum && sum.rank > 0 ? sum.rank : '';

      return row;
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Tabulation_Sheet');
    XLSX.writeFile(wb, `Tabulation_Sheet_${className}_${sessionName || exam.year || '2026'}.xlsx`);
  };

  const displayYear = sessionName || exam.year || '2026';
  const examLine = rptIsBn
    ? `${exam.nameBn || exam.name} — ${toBengaliNumber(displayYear)}`
    : `${exam.name} — ${displayYear}`;
  const localizedClass = resolveLocalizedClassName(className, academicClasses || [], rptIsBn);
  const localizedGroup = groupName
    ? resolveLocalizedGroupName(groupName, academicGroups || [], rptIsBn)
    : '';
  const localizedSection = sectionName
    ? resolveLocalizedSectionName(sectionName, academicSections || [], rptIsBn)
    : '';
  const classLine = [
    `${rptIsBn ? 'শ্রেণি:' : 'Class:'} ${localizedClass}`,
    localizedGroup ? `${rptIsBn ? 'বিভাগ:' : 'Group:'} ${localizedGroup}` : '',
    localizedSection ? `${rptIsBn ? 'শাখা:' : 'Section:'} ${localizedSection}` : ''
  ]
    .filter(Boolean)
    .join(' • ');

  const instName = rptIsBn
    ? institution?.nameBn || institution?.name || ''
    : institution?.name || institution?.nameBn || '';
  const instAddress = rptIsBn
    ? institution?.addressBn || institution?.address || ''
    : institution?.address || institution?.addressBn || '';
  const logoSrc = institution?.logoUrl || institution?.logo;

  const isPolicyApproved = exam.isPolicyApproved === true;
  const hasUnreconciledConflicts = unreconciledConflicts.length > 0;

  const handleApproveExamPolicy = () => {
    if (hasUnreconciledConflicts) return;
    updateExamTerm(exam.id, {
      isPolicyApproved: true,
      policyApprovedAt: new Date().toISOString(),
      policyApprovedBy: 'Academic Authority',
      policyVersion: '2025.1.0'
    });
  };

  return (
    <div className="space-y-3">
      {!isPolicyApproved && (
        <div className="bg-amber-50 border border-amber-300 px-3 py-2 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 print:hidden">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-medium">
              {hasUnreconciledConflicts
                ? isBn
                  ? `অমীমাংসিত মূল্যায়ন কাঠামো (${toBengaliNumber(unreconciledConflicts.length)}টি বিষয়) — চূড়ান্ত অনুমোদনের আগে একাডেমিক কারিকুলাম থেকে পূর্বের নম্বর সমন্বয় করুন।`
                  : `Unreconciled assessment data (${unreconciledConflicts.length} subject(s)) — reconcile legacy marks before finalizing results.`
                : isBn
                ? 'খসড়া ট্যাবুলেশন শীট — পরীক্ষা নীতিমালা এখনো চূড়ান্ত অনুমোদিত হয়নি।'
                : 'Draft Tabulation Sheet — Examination policy is not finalized yet.'}
            </span>
          </div>
          <button
            type="button"
            disabled={hasUnreconciledConflicts}
            onClick={handleApproveExamPolicy}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-bold transition-colors shrink-0 ${
              hasUnreconciledConflicts
                ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isBn ? 'নীতিমালা চূড়ান্ত অনুমোদন করুন' : 'Approve Exam Policy'}</span>
          </button>
        </div>
      )}

      {hasUnreconciledConflicts && (
        <AssessmentConflictActionBar
          examId={exam.id}
          subjects={orderedSubjects}
          conflicts={unreconciledConflicts}
          isBn={isBn}
        />
      )}

      {/* Control Bar: Paper Size (Legal default / A3 / A4), Ranking Basis, Language, Auto Signature, Excel & PDF */}
      <div className="bg-white px-4 py-2.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2">
          <LayoutGrid className="w-4 h-4 text-indigo-600 shrink-0" />
          <h2 className="text-sm font-bold text-slate-900">
            {isBn ? 'ট্যাবুলেশন শীট' : 'Tabulation Sheet'}
          </h2>
          <span className="text-xs text-slate-500">
            ({isBn ? `${toBengaliNumber(students.length)} জন` : `${students.length} Students`}
            {' • '}
            {isBn ? `${toBengaliNumber(studentPages.length)} পৃষ্ঠা` : `${studentPages.length} Pages`})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Merit Ranking Basis Switcher (Default: Total Marks) */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setRankingBasis('total_marks')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                rankingBasis === 'total_marks'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isBn ? 'মেধা: মোট নম্বর' : 'Merit: Marks'}
            </button>
            <button
              type="button"
              onClick={() => setRankingBasis('gpa')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                rankingBasis === 'gpa'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isBn ? 'মেধা: GPA' : 'Merit: GPA'}
            </button>
          </div>

          <ReportLanguageToggle value={reportLang} onChange={setReportLang} />

          <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
            <span className="px-2 text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <FileText className="w-3 h-3" />
              {isBn ? 'কাগজ:' : 'Paper:'}
            </span>
            {(
              [
                { id: 'legal', label: 'Legal (8.5×14")' },
                { id: 'a3', label: 'A3' },
                { id: 'a4', label: 'A4' }
              ] as { id: PdfPaperFormat; label: string }[]
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPaperFormat(p.id)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  paperFormat === p.id
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer select-none">
            <PenTool className="w-3.5 h-3.5 text-slate-500" />
            <span>{isBn ? 'স্বয়ংক্রিয় স্বাক্ষর' : 'Auto Signature'}</span>
            <input
              type="checkbox"
              checked={showAutoSignature}
              onChange={(e) => setShowAutoSignature(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
            />
          </label>

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isBn ? 'এক্সেল' : 'Excel'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isDownloadingPdf}
            className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {isDownloadingPdf ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>
                  {exportProgress
                    ? `${exportProgress.current}/${exportProgress.total}`
                    : isBn
                    ? 'তৈরি হচ্ছে...'
                    : 'Generating...'}
                </span>
              </>
            ) : (
              <>
                <FileDown className="w-3.5 h-3.5" />
                <span>{isBn ? 'পিডিএফ ডাউনলোড' : 'Download PDF'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Multi-Page Exact-Fit Tabulation Sheets */}
      <div className="overflow-x-auto pb-2">
        <div
          ref={reportRef}
          className="space-y-6 mx-auto"
          style={{ width: `${layoutMetrics.targetWidthPx}px` }}
        >
          {studentPages.map((pageStudents, pageIndex) => {
            const isFirstPage = pageIndex === 0;
            return (
              <div
                key={`tab_page_${pageIndex + 1}`}
                data-exact-sheet="true"
                className="pdf-page-sheet bg-white border border-slate-300 rounded-xl shadow-xs text-slate-900 flex flex-col"
                style={{
                  width: `${layoutMetrics.targetWidthPx}px`,
                  padding: `12px ${layoutMetrics.padX}px`
                }}
              >
                <div>
                  {/* Page 1: Dual Summary Boxes with Proportional Pie Charts + Centered Logo-Above-Name Header */}
                  {isFirstPage ? (
                    <div className="grid grid-cols-12 gap-3 items-stretch mb-2.5 pb-2.5 border-b border-slate-300">
                      {/* Left Summary Box: সংক্ষিপ্ত ফলাফল বিবরণী + Pie Chart */}
                      <div className="col-span-4 border border-slate-800 rounded-xs p-2 text-[9.5px] leading-snug bg-white flex flex-col">
                        <div className="font-bold text-slate-900 border-b border-slate-400 pb-0.5 mb-1.5 text-center">
                          {isBn ? 'সংক্ষিপ্ত ফলাফল বিবরণী' : 'Result Summary'}
                        </div>
                        <div className="flex-1 flex items-center gap-2.5">
                          <div className="flex-1 min-w-0 space-y-0.5">
                            <div className="flex justify-between gap-1">
                              <span className="inline-flex items-center gap-1 truncate">
                                <span className="w-2 h-2 rounded-full bg-slate-800 shrink-0" />
                                {isBn ? 'মোট শিক্ষার্থী' : 'Total Students'}
                              </span>
                              <span className="font-mono font-bold shrink-0">
                                : {isBn ? toBengaliNumber(cohortSummaryStats.totalStudents) : cohortSummaryStats.totalStudents}
                              </span>
                            </div>
                            <div className="flex justify-between gap-1">
                              <span className="inline-flex items-center gap-1 truncate">
                                <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" />
                                {isBn ? 'পরীক্ষায় অংশগ্রহণকারী' : 'Appeared'}
                              </span>
                              <span className="font-mono font-bold shrink-0">
                                : {isBn ? toBengaliNumber(cohortSummaryStats.appeared) : cohortSummaryStats.appeared}
                              </span>
                            </div>
                            <div className="flex justify-between gap-1">
                              <span className="inline-flex items-center gap-1 truncate">
                                <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
                                {isBn ? 'সকল বিষয়ে পাসকৃত' : 'Passed All'}
                              </span>
                              <span className="font-mono font-bold text-emerald-800 shrink-0">
                                : {isBn ? toBengaliNumber(cohortSummaryStats.passedAll) : cohortSummaryStats.passedAll}
                              </span>
                            </div>
                            <div className="flex justify-between gap-1">
                              <span className="inline-flex items-center gap-1 truncate">
                                <span className="w-2 h-2 rounded-full bg-teal-600 shrink-0" />
                                {isBn ? 'পাসের হার (%)' : 'Pass Rate (%)'}
                              </span>
                              <span className="font-mono font-bold shrink-0">
                                : {isBn ? `${toBengaliNumber(cohortSummaryStats.passRate)}%` : `${cohortSummaryStats.passRate}%`}
                              </span>
                            </div>
                            <div className="flex justify-between gap-1">
                              <span className="inline-flex items-center gap-1 truncate">
                                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                                {isBn ? 'এক বিষয়ে অকৃতকার্য' : 'Failed 1 Subject'}
                              </span>
                              <span className="font-mono font-bold text-amber-700 shrink-0">
                                : {isBn ? toBengaliNumber(cohortSummaryStats.failedOne) : cohortSummaryStats.failedOne}
                              </span>
                            </div>
                            <div className="flex justify-between gap-1">
                              <span className="inline-flex items-center gap-1 truncate">
                                <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" />
                                {isBn ? 'একাধিক বিষয়ে অকৃতকার্য' : 'Failed Multiple'}
                              </span>
                              <span className="font-mono font-bold text-rose-700 shrink-0">
                                : {isBn ? toBengaliNumber(cohortSummaryStats.failedMultiple) : cohortSummaryStats.failedMultiple}
                              </span>
                            </div>
                            <div className="flex justify-between gap-1">
                              <span className="inline-flex items-center gap-1 truncate">
                                <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
                                {isBn ? 'অনুপস্থিত' : 'Absent'}
                              </span>
                              <span className="font-mono font-bold shrink-0">
                                : {isBn ? toBengaliNumber(cohortSummaryStats.absentCount) : cohortSummaryStats.absentCount}
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0 flex flex-col items-center justify-center pl-1 border-l border-slate-200">
                            <PieDonutChart
                              variant="pie"
                              size={paperFormat === 'a3' ? 88 : 78}
                              interactive={false}
                              isBn={isBn}
                              slices={[
                                {
                                  id: 'passed',
                                  label: isBn ? 'পাস' : 'Passed',
                                  value: cohortSummaryStats.passedAll,
                                  color: '#059669'
                                },
                                {
                                  id: 'fail1',
                                  label: isBn ? '১ বিষয়ে ফেল' : 'Failed 1',
                                  value: cohortSummaryStats.failedOne,
                                  color: '#f59e0b'
                                },
                                {
                                  id: 'failMulti',
                                  label: isBn ? 'একাধিক ফেল' : 'Failed 2+',
                                  value: cohortSummaryStats.failedMultiple,
                                  color: '#e11d48'
                                },
                                {
                                  id: 'absent',
                                  label: isBn ? 'অনুপস্থিত' : 'Absent',
                                  value: cohortSummaryStats.absentCount,
                                  color: '#94a3b8'
                                }
                              ]}
                            />
                            <span className="text-[8.5px] font-bold text-emerald-800 font-mono mt-0.5">
                              {isBn
                                ? `পাস ${toBengaliNumber(cohortSummaryStats.passRate)}%`
                                : `Pass ${cohortSummaryStats.passRate}%`}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Center Block: Logo Strictly ABOVE Institution Name & Address (All Center-Aligned) */}
                      <div className="col-span-4 flex flex-col items-center justify-center text-center px-2">
                        {logoSrc && (
                          <img
                            src={logoSrc}
                            alt=""
                            className="w-12 h-12 object-contain mx-auto mb-1 shrink-0"
                          />
                        )}
                        <h1 className="text-base font-bold text-slate-900 leading-tight text-center">
                          {instName}
                        </h1>
                        {instAddress && (
                          <p className="text-[10.5px] text-slate-700 leading-snug text-center mt-0.5">
                            {instAddress}
                          </p>
                        )}
                        <div className="mt-1 font-bold text-xs text-slate-900 underline underline-offset-2 text-center">
                          {isBn ? 'ফলাফল বিবরণী (ট্যাবুলেশন শীট)' : 'Tabulation Sheet'}
                        </div>
                        <div className="text-[11px] font-bold text-slate-800 mt-0.5 text-center">
                          {examLine}
                        </div>
                        <div className="text-[11px] font-bold text-slate-800 text-center">
                          {classLine}
                        </div>

                        {tabulationPolicyNote && (
                          <div className="mt-1 text-[9px] font-semibold text-slate-700 leading-snug text-center">
                            {tabulationPolicyNote}
                          </div>
                        )}
                      </div>

                      {/* Right Summary Box: GPA-এর ভিত্তিতে ফলাফল বিবরণী + Pie Chart */}
                      <div className="col-span-4 border border-slate-800 rounded-xs p-2 text-[9.5px] leading-snug bg-white flex flex-col">
                        <div className="font-bold text-slate-900 border-b border-slate-400 pb-0.5 mb-1.5 text-center">
                          {isBn ? 'GPA-এর ভিত্তিতে ফলাফল বিবরণী' : 'GPA-wise Result Summary'}
                        </div>
                        <div className="flex-1 flex items-center gap-2.5">
                          <div className="flex-1 min-w-0 space-y-0.5">
                            {(
                              [
                                ['A+', isBn ? 'A+ প্রাপ্ত শিক্ষার্থী' : 'Grade A+', '#059669'],
                                ['A', isBn ? 'A প্রাপ্ত শিক্ষার্থী' : 'Grade A', '#0284c7'],
                                ['A-', isBn ? 'A- প্রাপ্ত শিক্ষার্থী' : 'Grade A-', '#4f46e5'],
                                ['B', isBn ? 'B প্রাপ্ত শিক্ষার্থী' : 'Grade B', '#7c3aed'],
                                ['C', isBn ? 'C প্রাপ্ত শিক্ষার্থী' : 'Grade C', '#d97706'],
                                ['D', isBn ? 'D প্রাপ্ত শিক্ষার্থী' : 'Grade D', '#64748b'],
                                ['F', isBn ? 'F প্রাপ্ত শিক্ষার্থী' : 'Grade F', '#e11d48']
                              ] as [keyof typeof cohortSummaryStats.grades, string, string][]
                            ).map(([gradeKey, label, dotColor]) => (
                              <div key={gradeKey} className="flex justify-between gap-1">
                                <span className="inline-flex items-center gap-1 truncate">
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: dotColor }}
                                  />
                                  {label}
                                </span>
                                <span className="font-mono font-bold shrink-0">
                                  : {isBn ? toBengaliNumber(cohortSummaryStats.grades[gradeKey]) : cohortSummaryStats.grades[gradeKey]}
                                </span>
                              </div>
                            ))}
                            <div className="flex justify-between gap-1">
                              <span className="inline-flex items-center gap-1 truncate">
                                <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
                                {isBn ? 'অনুপস্থিত শিক্ষার্থী' : 'Absent Students'}
                              </span>
                              <span className="font-mono font-bold shrink-0">
                                : {isBn ? toBengaliNumber(cohortSummaryStats.absentCount) : cohortSummaryStats.absentCount}
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0 flex flex-col items-center justify-center pl-1 border-l border-slate-200">
                            <PieDonutChart
                              variant="pie"
                              size={paperFormat === 'a3' ? 88 : 78}
                              interactive={false}
                              isBn={isBn}
                              slices={[
                                { id: 'A+', label: 'A+', value: cohortSummaryStats.grades['A+'], color: '#059669' },
                                { id: 'A', label: 'A', value: cohortSummaryStats.grades.A, color: '#0284c7' },
                                { id: 'A-', label: 'A-', value: cohortSummaryStats.grades['A-'], color: '#4f46e5' },
                                { id: 'B', label: 'B', value: cohortSummaryStats.grades.B, color: '#7c3aed' },
                                { id: 'C', label: 'C', value: cohortSummaryStats.grades.C, color: '#d97706' },
                                { id: 'D', label: 'D', value: cohortSummaryStats.grades.D, color: '#64748b' },
                                { id: 'F', label: 'F', value: cohortSummaryStats.grades.F, color: '#e11d48' },
                                { id: 'Abs', label: isBn ? 'অনুপস্থিত' : 'Absent', value: cohortSummaryStats.absentCount, color: '#94a3b8' }
                              ]}
                            />
                            <span className="text-[8.5px] font-bold text-slate-700 font-mono mt-0.5">
                              {isBn
                                ? `A+: ${toBengaliNumber(cohortSummaryStats.grades['A+'])}`
                                : `A+: ${cohortSummaryStats.grades['A+']}`}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Compact Repeating Header on Pages 2+ (NO Paper Size Label!) */
                    <ExamLetterhead
                      institution={institution}
                      reportTitle={rptIsBn ? 'ট্যাবুলেশন শীট' : 'Tabulation Sheet'}
                      examLine={`${rptIsBn ? 'পরীক্ষা:' : 'Exam:'} ${examLine}`}
                      classLine={classLine}
                      isBn={rptIsBn}
                      variant="left-logo"
                      compact
                    />
                  )}

                  {/* Dynamic Content-Aware Column-Fit Table (Arial Numerics + User Bengali Font; Zero Overflow) */}
                  <table
                    data-tabulation-table="true"
                    className="w-full border-collapse border border-slate-800 table-fixed text-center tabular-nums"
                    style={{
                      fontSize: `${layoutMetrics.baseFontPx}px`,
                      lineHeight: 1.25,
                      fontFamily: "Arial, Helvetica, var(--font-bengali, 'Noto Serif Bengali'), sans-serif"
                    }}
                  >
                    <colgroup>
                      <col style={{ width: `${layoutMetrics.rollW}px` }} />
                      <col style={{ width: `${layoutMetrics.nameW}px` }} />
                      {tabulationColumns.map((col) =>
                        Array.from({ length: col.subColsCount }).map((_, sIdx) => (
                          <col key={`${col.id}_c_${sIdx}`} />
                        ))
                      )}
                      <col style={{ width: `${layoutMetrics.totalW}px` }} />
                      <col style={{ width: `${layoutMetrics.gpaW}px` }} />
                      <col style={{ width: `${layoutMetrics.gradeW}px` }} />
                      <col style={{ width: `${layoutMetrics.statusW}px` }} />
                      <col style={{ width: `${layoutMetrics.meritW}px` }} />
                    </colgroup>

                    <thead>
                      {/* Row 1: Subject Headers */}
                      <tr
                        className="bg-slate-100 text-slate-900 font-bold border-b border-slate-800"
                        style={{ fontSize: `${layoutMetrics.headerFontPx}px` }}
                      >
                        <th
                          rowSpan={2}
                          className="border border-slate-800 whitespace-nowrap overflow-hidden"
                          style={{ padding: `${layoutMetrics.cellPadY}px 2px` }}
                        >
                          {rptIsBn ? 'রোল' : 'Roll'}
                        </th>
                        <th
                          rowSpan={2}
                          className="border border-slate-800 text-left whitespace-nowrap overflow-hidden"
                          style={{ padding: `${layoutMetrics.cellPadY}px 4px` }}
                        >
                          {rptIsBn ? 'শিক্ষার্থীর নাম' : 'Student Name'}
                        </th>

                        {tabulationColumns.map((col) => {
                          const fullName = rptIsBn ? col.fullNameBn : col.fullNameEn;
                          return (
                            <th
                              key={col.id}
                              colSpan={col.subColsCount}
                              title={`${fullName} (${col.codeLabel})`}
                              className={`border border-slate-800 overflow-hidden ${
                                col.isContinuousAssessment ? 'bg-amber-50/70' : 'bg-slate-50'
                              }`}
                              style={{ padding: `${layoutMetrics.cellPadY}px 2px` }}
                            >
                              <div className="font-bold text-slate-900 truncate">
                                {rptIsBn ? col.displayNameBn : col.displayNameEn}
                              </div>
                              <div
                                className="font-normal text-slate-600 truncate"
                                style={{
                                  fontSize: `${Math.max(6.0, layoutMetrics.subHeaderFontPx - 0.5)}px`
                                }}
                              >
                                {col.codeLabel
                                  ? `${col.codeLabel} (${col.subject.fullMarks})`
                                  : `(${col.subject.fullMarks})`}
                              </div>
                            </th>
                          );
                        })}

                        <th
                          colSpan={5}
                          className="border border-slate-800 bg-slate-200/80 whitespace-nowrap overflow-hidden"
                          style={{ padding: `${layoutMetrics.cellPadY}px 2px` }}
                        >
                          {rptIsBn ? 'সর্বমোট ফলাফল ও মেধাক্রম' : 'Overall Result & Merit'}
                        </th>
                      </tr>

                      {/* Row 2: Component Sub-Headers (CQ, MCQ, CW, Prac, CT, Total, GP) + Merit Last */}
                      <tr
                        className="bg-slate-50 text-slate-800 font-semibold border-b border-slate-800"
                        style={{ fontSize: `${layoutMetrics.subHeaderFontPx}px` }}
                      >
                        {tabulationColumns.map((col) => {
                          const sub = col.subject;
                          if (col.isContinuousAssessment) {
                            return (
                              <React.Fragment key={col.id}>
                                {col.showCaMcq && (
                                  <th className="border border-slate-800 bg-amber-50/40 whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>
                                    MCQ
                                  </th>
                                )}
                                <th className="border border-slate-800 bg-amber-50/40 whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>CW</th>
                                <th className="border border-slate-800 bg-amber-50/40 whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>Prac</th>
                                <th className="border border-slate-800 bg-amber-50/40 whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>CT</th>
                                <th className="border border-slate-800 bg-amber-100/50 font-bold whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>Total</th>
                                <th className="border border-slate-800 bg-amber-50/40 font-bold whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>GP</th>
                              </React.Fragment>
                            );
                          }
                          return (
                            <React.Fragment key={col.id}>
                              {sub.cqMarks ? (
                                <th className="border border-slate-800 whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>CQ</th>
                              ) : null}
                              {sub.mcqMarks ? (
                                <th className="border border-slate-800 whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>MCQ</th>
                              ) : null}
                              {sub.practicalMarks ? (
                                <th className="border border-slate-800 whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>Prac</th>
                              ) : null}
                              <th className="border border-slate-800 bg-slate-100 font-bold whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>Total</th>
                              <th className="border border-slate-800 font-bold whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>GP</th>
                            </React.Fragment>
                          );
                        })}

                        <th className="border border-slate-800 font-bold whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>Total</th>
                        <th className="border border-slate-800 font-bold whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>GPA</th>
                        <th className="border border-slate-800 font-bold whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>Grd</th>
                        <th className="border border-slate-800 font-bold whitespace-nowrap overflow-hidden" style={{ padding: '2px 1px' }}>
                          {rptIsBn ? 'ফলাফল' : 'Status'}
                        </th>
                        <th className="border border-slate-800 font-bold whitespace-nowrap overflow-hidden bg-indigo-50/60" style={{ padding: '2px 1px' }}>
                          {rptIsBn ? 'মেধা' : 'Merit'}
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {pageStudents.length === 0 ? (
                        <tr>
                          <td
                            colSpan={layoutMetrics.totalMicroCols}
                            className="border border-slate-800 p-6 text-center text-slate-500"
                          >
                            {rptIsBn ? 'কোনো শিক্ষার্থীর ডাটা পাওয়া যায়নি' : 'No student records found'}
                          </td>
                        </tr>
                      ) : (
                        pageStudents.map((st) => {
                          const sum = summaryByStudentId.get(st.id);
                          return (
                            <tr key={st.id} className="border-b border-slate-800 text-center">
                              <td
                                className="border border-slate-800 font-bold text-slate-900 whitespace-nowrap overflow-hidden"
                                style={{ padding: `${layoutMetrics.cellPadY}px 2px` }}
                              >
                                {st.roll || '—'}
                              </td>
                              <td
                                className="border border-slate-800 text-left font-semibold text-slate-900 overflow-hidden break-words leading-tight"
                                style={{
                                  padding: `${layoutMetrics.cellPadY}px 4px`,
                                  fontFamily: rptIsBn
                                    ? "var(--font-bengali, 'Noto Serif Bengali'), Arial, sans-serif"
                                    : "Arial, Helvetica, var(--font-bengali, 'Noto Serif Bengali'), sans-serif"
                                }}
                                title={rptIsBn ? st.nameBn || st.name : st.name}
                              >
                                {rptIsBn ? st.nameBn || st.name : st.name}
                              </td>

                              {tabulationColumns.map((col) => {
                                const sub = col.subject;
                                const rep = resolveColumnReport(col, sum);
                                const actualSub = rep?.subject || sub;
                                const actualSubCode = getSubjectCode(actualSub);
                                const slotBadge = getShortCodeBadge(col, rep);

                                if (col.isContinuousAssessment) {
                                  const raw =
                                    rawResultMap.get(`${st.id}::${actualSub.id}`) ||
                                    (actualSubCode
                                      ? rawResultMap.get(`${st.id}::${actualSubCode}`)
                                      : undefined);
                                  const ca = extractContinuousAssessmentBreakdown(rep, raw);
                                  return (
                                    <React.Fragment key={col.id}>
                                      {col.showCaMcq && (
                                        <td
                                          className="border border-slate-800 text-slate-800 bg-amber-50/15 whitespace-nowrap overflow-hidden"
                                          style={{ padding: `${layoutMetrics.cellPadY}px ${layoutMetrics.cellPadX}px` }}
                                        >
                                          {rep?.isAbsent ? 'A' : ca.hasMarks && ca.mcq !== null ? ca.mcq : ''}
                                        </td>
                                      )}
                                      <td
                                        className="border border-slate-800 text-slate-800 bg-amber-50/15 whitespace-nowrap overflow-hidden"
                                        style={{ padding: `${layoutMetrics.cellPadY}px ${layoutMetrics.cellPadX}px` }}
                                      >
                                        {rep?.isAbsent ? 'A' : ca.hasMarks && ca.cw !== null ? ca.cw : ''}
                                      </td>
                                      <td
                                        className="border border-slate-800 text-slate-800 bg-amber-50/15 whitespace-nowrap overflow-hidden"
                                        style={{ padding: `${layoutMetrics.cellPadY}px ${layoutMetrics.cellPadX}px` }}
                                      >
                                        {rep?.isAbsent ? 'A' : ca.hasMarks && ca.prac !== null ? ca.prac : ''}
                                      </td>
                                      <td
                                        className="border border-slate-800 text-slate-800 bg-amber-50/15 whitespace-nowrap overflow-hidden"
                                        style={{ padding: `${layoutMetrics.cellPadY}px ${layoutMetrics.cellPadX}px` }}
                                      >
                                        {rep?.isAbsent ? 'A' : ca.hasMarks && ca.ct !== null ? ca.ct : ''}
                                      </td>
                                      <td
                                        className="border border-slate-800 font-bold text-slate-900 bg-amber-50/35 whitespace-nowrap overflow-hidden"
                                        style={{ padding: `${layoutMetrics.cellPadY}px ${layoutMetrics.cellPadX}px` }}
                                        title={slotBadge ? `${slotBadge} (${actualSubCode})` : undefined}
                                      >
                                        {rep?.isAbsent ? 'A' : ca.hasMarks ? ca.total : ''}
                                        {slotBadge && (ca.hasMarks || rep?.isAbsent) ? (
                                          <span className="ml-0.5 text-[7px] font-semibold text-teal-800">({slotBadge})</span>
                                        ) : null}
                                      </td>
                                      <td
                                        className="border border-slate-800 font-bold text-slate-900 bg-amber-50/15 whitespace-nowrap overflow-hidden"
                                        style={{ padding: `${layoutMetrics.cellPadY}px ${layoutMetrics.cellPadX}px` }}
                                      >
                                        {ca.hasMarks ? ca.gp : ''}
                                      </td>
                                    </React.Fragment>
                                  );
                                }

                                const scores = rep?.scores || {
                                  cq: null,
                                  mcq: null,
                                  practical: null,
                                  continuous: null
                                };
                                const evalRes = rep?.evaluation;
                                const hasMarks = rep?.hasMarks;
                                const isAbsentCell = Boolean(rep?.isAbsent);

                                return (
                                  <React.Fragment key={col.id}>
                                    {sub.cqMarks ? (
                                      <td
                                        className="border border-slate-800 text-slate-800 whitespace-nowrap overflow-hidden"
                                        style={{ padding: `${layoutMetrics.cellPadY}px ${layoutMetrics.cellPadX}px` }}
                                      >
                                        {isAbsentCell
                                          ? 'A'
                                          : hasMarks && scores.cq !== null && scores.cq !== undefined
                                          ? scores.cq
                                          : ''}
                                      </td>
                                    ) : null}
                                    {sub.mcqMarks ? (
                                      <td
                                        className="border border-slate-800 text-slate-800 whitespace-nowrap overflow-hidden"
                                        style={{ padding: `${layoutMetrics.cellPadY}px ${layoutMetrics.cellPadX}px` }}
                                      >
                                        {isAbsentCell
                                          ? 'A'
                                          : hasMarks && scores.mcq !== null && scores.mcq !== undefined
                                          ? scores.mcq
                                          : ''}
                                      </td>
                                    ) : null}
                                    {sub.practicalMarks ? (
                                      <td
                                        className="border border-slate-800 text-slate-800 whitespace-nowrap overflow-hidden"
                                        style={{ padding: `${layoutMetrics.cellPadY}px ${layoutMetrics.cellPadX}px` }}
                                      >
                                        {isAbsentCell
                                          ? 'A'
                                          : hasMarks && scores.practical !== null && scores.practical !== undefined
                                          ? scores.practical
                                          : ''}
                                      </td>
                                    ) : null}
                                    <td
                                      className="border border-slate-800 font-bold text-slate-900 bg-slate-50/50 whitespace-nowrap overflow-hidden"
                                      style={{ padding: `${layoutMetrics.cellPadY}px ${layoutMetrics.cellPadX}px` }}
                                      title={slotBadge ? `${slotBadge} (${actualSubCode})` : undefined}
                                    >
                                      {isAbsentCell ? 'A' : hasMarks ? evalRes?.total : ''}
                                      {slotBadge && (hasMarks || isAbsentCell) ? (
                                        <span className="ml-0.5 text-[7px] font-semibold text-teal-800">({slotBadge})</span>
                                      ) : null}
                                    </td>
                                    <td
                                      className={`border border-slate-800 font-bold whitespace-nowrap overflow-hidden ${
                                        !hasMarks
                                          ? 'text-slate-400'
                                          : evalRes?.isPassed
                                          ? 'text-slate-900'
                                          : 'text-rose-700 bg-rose-50/50'
                                      }`}
                                      style={{ padding: `${layoutMetrics.cellPadY}px ${layoutMetrics.cellPadX}px` }}
                                    >
                                      {hasMarks ? evalRes?.gpa.toFixed(1) ?? '0.0' : ''}
                                    </td>
                                  </React.Fragment>
                                );
                              })}

                              {/* Overall Totals + Status (with separate Fail & Absent counts) + Merit Last */}
                              <td
                                className="border border-slate-800 font-bold text-slate-950 bg-slate-100/70 whitespace-nowrap overflow-hidden"
                                style={{ padding: `${layoutMetrics.cellPadY}px 2px` }}
                              >
                                {sum?.totalObtained ?? 0}
                              </td>
                              <td
                                className="border border-slate-800 font-bold text-slate-900 whitespace-nowrap overflow-hidden"
                                style={{ padding: `${layoutMetrics.cellPadY}px 2px` }}
                              >
                                {sum?.gpa.toFixed(2) ?? '0.00'}
                              </td>
                              <td
                                className="border border-slate-800 font-bold whitespace-nowrap overflow-hidden"
                                style={{ padding: `${layoutMetrics.cellPadY}px 2px` }}
                              >
                                <span
                                  className={
                                    sum?.grade === 'F' ? 'text-rose-700' : 'text-slate-900'
                                  }
                                >
                                  {sum?.grade ?? '-'}
                                </span>
                              </td>
                              <td
                                className="border border-slate-800 font-bold overflow-hidden leading-tight"
                                style={{
                                  padding: `${layoutMetrics.cellPadY}px 2px`,
                                  fontSize: `${Math.max(6.2, layoutMetrics.baseFontPx - 0.6)}px`
                                }}
                              >
                                <span
                                  className={
                                    sum?.isPassed
                                      ? 'text-emerald-700'
                                      : sum?.isCompletelyAbsent
                                      ? 'text-slate-500'
                                      : 'text-rose-700'
                                  }
                                >
                                  {formatStudentResultStatus(sum, rptIsBn, {
                                    excludeAbsentInFailLabel: false,
                                    compact: true
                                  })}
                                </span>
                              </td>
                              <td
                                className="border border-slate-800 font-bold text-indigo-900 bg-indigo-50/40 whitespace-nowrap overflow-hidden"
                                style={{ padding: `${layoutMetrics.cellPadY}px 2px` }}
                              >
                                {sum && sum.rank > 0
                                  ? rptIsBn
                                    ? toBengaliRank(sum.rank)
                                    : toEnglishRank(sum.rank)
                                  : '—'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Repeating Committee Signature & Page Number Footer */}
                <ExamCommitteeSignatureFooter
                  signatories={committeeSignatories}
                  showAutoSignature={showAutoSignature}
                  pageNumber={pageIndex + 1}
                  totalPages={studentPages.length}
                  isBn={rptIsBn}
                  dense
                  pinBottom={false}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default TabulationSheetView;
