import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  FileDown,
  RefreshCw,
  Search,
  CheckSquare,
  Square,
  Users,
  TrendingUp,
  Calculator,
  PenTool
} from 'lucide-react';
import {
  AcademicClass,
  AcademicGroup,
  CurriculumSubjectMapping,
  ExamResultEntry,
  ExamTerm,
  GradingRule,
  Institution,
  MasterLookupItem,
  MasterSubject,
  StaffMember,
  Student,
  SubCommittee,
  SubjectItem
} from '../../../types';
import {
  calculateClassMeritList,
  calculateStudentExamSummary,
  defaultFallbackGradingRules,
  StudentExamSummary,
  toBengaliRank,
  toEnglishRank
} from '../../../utils/examCalculations';
import {
  extractContinuousAssessmentBreakdown,
  formatStudentResultStatus,
  getSubjectCode,
  isContinuousAssessmentSubject,
  resolveExamCommitteeSignatories,
  sortSubjectReportsByDisplayOrder
} from '../../../utils/examReportUtils';
import { toBengaliNumber, getBengaliGroup } from '../../../utils/bengaliUtils';
import {
  resolveLocalizedClassName,
  resolveLocalizedGroupName,
  resolveLocalizedSectionName,
  resolveLocalizedSubjectName
} from '../../../utils/localizationResolver';
import { useAppStore } from '../../../store/useAppStore';
import { downloadExamReportPDF } from '../../../utils/pdfGenerator';
import { ExamLetterhead } from './ExamLetterhead';
import { ExamCommitteeSignatureFooter } from './ExamCommitteeSignatureFooter';
import { ReportLanguageToggle, useReportLanguage } from './ReportLanguageToggle';

interface PromotionReportStudioProps {
  institution?: Institution;
  sessionName: string;
  className: string;
  groupName?: string;
  sectionName?: string;
  examTerms: ExamTerm[];
  subjects: (SubjectItem | CurriculumSubjectMapping)[];
  students: Student[];
  gradingRules: GradingRule[];
  examResults: ExamResultEntry[];
  masterSubjects: MasterSubject[];
  masterReligions: MasterLookupItem[];
  academicGroups: AcademicGroup[];
  academicClasses?: AcademicClass[];
  staff?: StaffMember[];
  subCommittees?: SubCommittee[];
  isBn: boolean;
}

interface SinglePromotionSheetProps {
  student: Student;
  institution?: Institution;
  sessionName: string;
  className: string;
  groupName?: string;
  sectionName?: string;
  activeExams: ExamTerm[];
  summariesByExamId: Map<string, Map<string, StudentExamSummary & { rank: number }>>;
  rawResultMap: Map<string, ExamResultEntry>;
  gradingRules: GradingRule[];
  masterSubjects: MasterSubject[];
  includeAverage: boolean;
  showAutoSignature: boolean;
  signatories: ReturnType<typeof resolveExamCommitteeSignatories>;
  pageNumber: number;
  totalPages: number;
  isBn: boolean;
}

function getGradeForPercent(pct: number, rules: GradingRule[]): { grade: string; gpa: number } {
  const list = rules.length > 0 ? rules : defaultFallbackGradingRules;
  const rounded = Math.round(pct);
  const matched = list.find((r) => rounded >= r.minMarks && rounded <= r.maxMarks);
  if (matched) return { grade: matched.grade, gpa: matched.gpa };
  return { grade: 'F', gpa: 0.0 };
}

function getGradeForGpa(gpa: number, rules: GradingRule[]): string {
  const list = rules.length > 0 ? rules : defaultFallbackGradingRules;
  const matched = list.find((r) => gpa >= r.gpa);
  return matched ? matched.grade : gpa >= 1.0 ? 'D' : 'F';
}

const PromotionStudentSheet: React.FC<SinglePromotionSheetProps> = ({
  student,
  institution,
  sessionName,
  className,
  groupName,
  sectionName,
  activeExams,
  summariesByExamId,
  rawResultMap,
  gradingRules,
  masterSubjects,
  includeAverage,
  showAutoSignature,
  signatories,
  pageNumber,
  totalPages,
  isBn
}) => {
  const num = (v: number | string) => (isBn ? toBengaliNumber(v) : String(v));

  const studentExamSummaries = useMemo(() => {
    return activeExams.map((ex) => ({
      exam: ex,
      summary: summariesByExamId.get(ex.id)?.get(student.id)
    }));
  }, [activeExams, summariesByExamId, student.id]);

  // Unified ordered subject list from the student's evaluated reports across active exams
  const { coreSubjects, caSubjects, hasAnyPractical } = useMemo(() => {
    const firstValid = studentExamSummaries.find((s) => s.summary && s.summary.subjectReports.length > 0);
    const ordered = firstValid?.summary
      ? sortSubjectReportsByDisplayOrder(firstValid.summary.subjectReports, masterSubjects).map((r) => r.subject)
      : [];

    const core = ordered.filter((s) => !isContinuousAssessmentSubject(s));
    const ca = ordered.filter((s) => isContinuousAssessmentSubject(s));
    const hasPrac = core.some((s) => Number(s.practicalMarks || 0) > 0);
    return { coreSubjects: core, caSubjects: ca, hasAnyPractical: hasPrac };
  }, [studentExamSummaries, masterSubjects]);

  const showAvgCol = includeAverage && activeExams.length >= 2;
  const coreSubColCount = hasAnyPractical ? 6 : 5; // CQ, MCQ, [Prac], Total, GP, Grade

  // Overall average summary across participated exams
  const overallAverage = useMemo(() => {
    const valid = studentExamSummaries.filter(
      (item) => item.summary && (item.summary.hasAnyMarks ?? item.summary.subjectReports.some((r) => r.hasMarks)) && !item.summary.isCompletelyAbsent
    );
    if (valid.length === 0) return null;
    const avgTotal = Number(
      (valid.reduce((acc, item) => acc + (item.summary?.totalObtained || 0), 0) / valid.length).toFixed(1)
    );
    const allPassed = valid.every((item) => item.summary?.isPassed);
    const avgGpa = allPassed
      ? Number((valid.reduce((acc, item) => acc + (item.summary?.gpa || 0), 0) / valid.length).toFixed(2))
      : 0.0;
    const avgGrade = allPassed ? getGradeForGpa(avgGpa, gradingRules) : 'F';
    return { avgTotal, avgGpa, avgGrade, allPassed, examCount: valid.length };
  }, [studentExamSummaries, gradingRules]);

  const isLandscape = activeExams.length >= 2;
  const sheetWidthPx = isLandscape ? 1080 : 794;
  const sheetMinHeightPx = isLandscape ? 760 : 1060;

  const classLine = [
    `${isBn ? 'শ্রেণি:' : 'Class:'} ${className}`,
    groupName ? `${isBn ? 'বিভাগ:' : 'Group:'} ${isBn ? getBengaliGroup(groupName) : groupName}` : '',
    sectionName ? `${isBn ? 'শাখা:' : 'Section:'} ${sectionName}` : '',
    `${isBn ? 'শিক্ষাবর্ষ:' : 'Session:'} ${num(sessionName)}`
  ]
    .filter(Boolean)
    .join(' • ');

  const examNamesJoined = activeExams
    .map((e) => (isBn ? e.nameBn || e.name : e.name))
    .join(' | ');

  return (
    <div
      data-exact-sheet="true"
      className="pdf-page-sheet bg-white border border-slate-300 rounded-xl shadow-xs text-slate-900 mx-auto flex flex-col justify-between"
      style={{
        width: `${sheetWidthPx}px`,
        minHeight: `${sheetMinHeightPx}px`,
        padding: '22px 24px'
      }}
    >
      <div className="space-y-3">
        <ExamLetterhead
          institution={institution}
          reportTitle={isBn ? 'পাঠোন্নতির বিবরণী (Academic Progress Report)' : 'Academic Progress & Promotion Report'}
          examLine={examNamesJoined}
          classLine={classLine}
          isBn={isBn}
          variant="left-logo"
        />

        {/* Student Identity Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1.5 text-[11px] bg-slate-50 border border-slate-300 rounded-lg px-3 py-2">
          <div>
            <span className="text-slate-500 font-semibold">{isBn ? 'শিক্ষার্থীর নাম:' : 'Student Name:'}</span>{' '}
            <span className="font-bold text-slate-900">{isBn ? student.nameBn || student.name : student.name}</span>
          </div>
          <div>
            <span className="text-slate-500 font-semibold">{isBn ? 'শিক্ষার্থী আইডি:' : 'Student ID:'}</span>{' '}
            <span className="font-mono font-bold text-slate-900">{num(student.studentId || '—')}</span>
          </div>
          <div>
            <span className="text-slate-500 font-semibold">{isBn ? 'রোল নম্বর:' : 'Roll No:'}</span>{' '}
            <span className="font-mono font-bold text-slate-900">{num(student.roll || '—')}</span>
          </div>
          <div>
            <span className="text-slate-500 font-semibold">{isBn ? 'বিভাগ / শাখা:' : 'Group / Sec:'}</span>{' '}
            <span className="font-semibold text-slate-800">
              {student.group ? (isBn ? getBengaliGroup(student.group) : student.group) : isBn ? 'সাধারণ' : 'General'}
              {student.section ? ` (${student.section})` : ''}
            </span>
          </div>
          <div>
            <span className="text-slate-500 font-semibold">{isBn ? 'পিতার নাম:' : "Father's Name:"}</span>{' '}
            <span className="font-medium text-slate-800">
              {isBn ? student.fatherNameBn || student.fatherName || '—' : student.fatherName || '—'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 font-semibold">{isBn ? 'মাতার নাম:' : "Mother's Name:"}</span>{' '}
            <span className="font-medium text-slate-800">
              {isBn ? student.motherNameBn || student.motherName || '—' : student.motherName || '—'}
            </span>
          </div>
        </div>

        {/* Core Subjects Multi-Exam Side-by-Side Comparison Table */}
        <table className="w-full border-collapse border border-slate-800 text-center tabular-nums text-[10.5px]">
          <thead>
            <tr className="bg-slate-100 text-slate-900 font-bold">
              <th rowSpan={2} className="border border-slate-800 px-1.5 py-1.5 w-14">
                {isBn ? 'বিষয় কোড' : 'Code'}
              </th>
              <th rowSpan={2} className="border border-slate-800 px-2 py-1.5 text-left min-w-[140px]">
                {isBn ? 'বিষয়ের নাম' : 'Subject Name'}
              </th>
              {activeExams.map((ex, idx) => (
                <th
                  key={ex.id}
                  colSpan={coreSubColCount}
                  className={`border border-slate-800 px-1.5 py-1.5 ${
                    idx % 2 === 0 ? 'bg-indigo-50/70 text-indigo-950' : 'bg-emerald-50/70 text-emerald-950'
                  }`}
                >
                  {isBn ? ex.nameBn || ex.name : ex.name}
                </th>
              ))}
              {showAvgCol && (
                <th colSpan={3} className="border border-slate-800 px-1.5 py-1.5 bg-amber-50/80 text-amber-950">
                  {isBn ? 'গড় ফলাফল' : 'Average Result'}
                </th>
              )}
            </tr>
            <tr className="bg-slate-50 text-slate-700 font-semibold text-[9.5px]">
              {activeExams.map((ex) => (
                <React.Fragment key={`${ex.id}_subhdr`}>
                  <th className="border border-slate-800 px-1 py-1">CQ</th>
                  <th className="border border-slate-800 px-1 py-1">MCQ</th>
                  {hasAnyPractical && <th className="border border-slate-800 px-1 py-1">Prac</th>}
                  <th className="border border-slate-800 px-1 py-1 bg-slate-100 font-bold">Total</th>
                  <th className="border border-slate-800 px-1 py-1 font-bold">GP</th>
                  <th className="border border-slate-800 px-1 py-1 font-bold">Grd</th>
                </React.Fragment>
              ))}
              {showAvgCol && (
                <>
                  <th className="border border-slate-800 px-1 py-1 bg-amber-50/50 font-bold">
                    {isBn ? 'গড়' : 'Avg'}
                  </th>
                  <th className="border border-slate-800 px-1 py-1 bg-amber-50/50 font-bold">GP</th>
                  <th className="border border-slate-800 px-1 py-1 bg-amber-50/50 font-bold">Grd</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {coreSubjects.length === 0 ? (
              <tr>
                <td
                  colSpan={2 + activeExams.length * coreSubColCount + (showAvgCol ? 3 : 0)}
                  className="border border-slate-800 p-4 text-slate-500"
                >
                  {isBn ? 'কোনো বিষয়ের তথ্য পাওয়া যায়নি' : 'No subject records available'}
                </td>
              </tr>
            ) : (
              coreSubjects.map((sub) => {
                const subCode = getSubjectCode(sub);
                const perExamReports = studentExamSummaries.map(({ summary }) =>
                  summary?.subjectReports.find(
                    (r) => r.subject.id === sub.id || (subCode && getSubjectCode(r.subject) === subCode)
                  )
                );

                // Compute average across exams where student has marks for this subject
                const enteredReps = perExamReports.filter((r) => r && r.hasMarks);
                const avgTotal =
                  enteredReps.length > 0
                    ? Number(
                        (
                          enteredReps.reduce((acc, r) => acc + (r?.evaluation.total || 0), 0) /
                          enteredReps.length
                        ).toFixed(1)
                      )
                    : null;
                const fullMarks = Number(sub.fullMarks || 100);
                const avgEval =
                  avgTotal !== null
                    ? getGradeForPercent(fullMarks > 0 ? (avgTotal / fullMarks) * 100 : 0, gradingRules)
                    : null;

                return (
                  <tr key={sub.id} className="border-b border-slate-300">
                    <td className="border border-slate-800 px-1.5 py-1 font-mono text-slate-700">
                      {subCode || '—'}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-left font-semibold text-slate-900">
                      {resolveLocalizedSubjectName(sub, masterSubjects, isBn)}
                      {(sub.isOptional || (sub as CurriculumSubjectMapping).subjectType === 'optional_4th') && (
                        <span className="ml-1 text-[9px] text-indigo-700 font-bold">
                          ({isBn ? '৪র্থ' : '4th'})
                        </span>
                      )}
                    </td>
                    {perExamReports.map((rep, idx) => {
                      const hasMarks = Boolean(rep?.hasMarks);
                      const isAbs = Boolean(rep?.isAbsent);
                      return (
                        <React.Fragment key={`${sub.id}_ex_${idx}`}>
                          <td className="border border-slate-800 px-1 py-1 font-mono text-slate-700">
                            {!(sub.cqMarks || 0)
                              ? '—'
                              : isAbs
                              ? isBn ? 'অনু.' : 'A'
                              : hasMarks && rep?.scores.cq !== null && rep?.scores.cq !== undefined
                              ? rep.scores.cq
                              : ''}
                          </td>
                          <td className="border border-slate-800 px-1 py-1 font-mono text-slate-700">
                            {!(sub.mcqMarks || 0)
                              ? '—'
                              : isAbs
                              ? isBn ? 'অনু.' : 'A'
                              : hasMarks && rep?.scores.mcq !== null && rep?.scores.mcq !== undefined
                              ? rep.scores.mcq
                              : ''}
                          </td>
                          {hasAnyPractical && (
                            <td className="border border-slate-800 px-1 py-1 font-mono text-slate-700">
                              {!(sub.practicalMarks || 0)
                                ? '—'
                                : isAbs
                                ? isBn ? 'অনু.' : 'A'
                                : hasMarks && rep?.scores.practical !== null && rep?.scores.practical !== undefined
                                ? rep.scores.practical
                                : ''}
                            </td>
                          )}
                          <td className="border border-slate-800 px-1 py-1 font-mono font-bold bg-slate-50/70">
                            {isAbs ? (isBn ? 'অনু.' : 'A') : hasMarks ? rep?.evaluation.total : ''}
                          </td>
                          <td
                            className={`border border-slate-800 px-1 py-1 font-mono font-bold ${
                              hasMarks && !rep?.evaluation.isPassed ? 'text-rose-700 bg-rose-50/40' : 'text-slate-900'
                            }`}
                          >
                            {hasMarks ? rep?.evaluation.gpa.toFixed(2) : ''}
                          </td>
                          <td
                            className={`border border-slate-800 px-1 py-1 font-mono font-bold ${
                              hasMarks && rep?.evaluation.grade === 'F' ? 'text-rose-700' : 'text-slate-900'
                            }`}
                          >
                            {hasMarks ? rep?.evaluation.grade : ''}
                          </td>
                        </React.Fragment>
                      );
                    })}
                    {showAvgCol && (
                      <>
                        <td className="border border-slate-800 px-1 py-1 font-mono font-bold bg-amber-50/40">
                          {avgTotal !== null ? avgTotal : '—'}
                        </td>
                        <td className="border border-slate-800 px-1 py-1 font-mono font-bold bg-amber-50/20">
                          {avgEval ? avgEval.gpa.toFixed(2) : '—'}
                        </td>
                        <td
                          className={`border border-slate-800 px-1 py-1 font-mono font-bold bg-amber-50/20 ${
                            avgEval?.grade === 'F' ? 'text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {avgEval ? avgEval.grade : '—'}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Separated Continuous Assessment Comparison Section (if configured) */}
        {caSubjects.length > 0 && (
          <div className="space-y-1">
            <div className="text-[11px] font-bold text-slate-800 text-center">
              {isBn
                ? 'ধারাবাহিক মূল্যায়ন (সর্বমোট নম্বর ও জিপিএ বহির্ভূত)'
                : 'Continuous Assessment (Excluded from Total Marks & GPA)'}
            </div>
            <table className="w-full border-collapse border border-slate-800 text-center tabular-nums text-[10px]">
              <thead>
                <tr className="bg-amber-50/70 text-slate-900 font-bold">
                  <th rowSpan={2} className="border border-slate-800 px-1.5 py-1 w-14">
                    {isBn ? 'কোড' : 'Code'}
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-2 py-1 text-left min-w-[140px]">
                    {isBn ? 'ধারাবাহিক মূল্যায়ন বিষয়' : 'Continuous Assessment Subject'}
                  </th>
                  {activeExams.map((ex) => (
                    <th key={`ca_h_${ex.id}`} colSpan={5} className="border border-slate-800 px-1.5 py-1">
                      {isBn ? ex.nameBn || ex.name : ex.name}
                    </th>
                  ))}
                  {showAvgCol && (
                    <th colSpan={2} className="border border-slate-800 px-1.5 py-1 bg-amber-100/60">
                      {isBn ? 'গড়' : 'Average'}
                    </th>
                  )}
                </tr>
                <tr className="bg-amber-50/40 text-slate-700 font-semibold text-[9px]">
                  {activeExams.map((ex) => (
                    <React.Fragment key={`ca_sh_${ex.id}`}>
                      <th className="border border-slate-800 px-1 py-0.5">CW</th>
                      <th className="border border-slate-800 px-1 py-0.5">Prac</th>
                      <th className="border border-slate-800 px-1 py-0.5">CT</th>
                      <th className="border border-slate-800 px-1 py-0.5 font-bold">Total</th>
                      <th className="border border-slate-800 px-1 py-0.5 font-bold">Grd</th>
                    </React.Fragment>
                  ))}
                  {showAvgCol && (
                    <>
                      <th className="border border-slate-800 px-1 py-0.5 font-bold">{isBn ? 'গড়' : 'Avg'}</th>
                      <th className="border border-slate-800 px-1 py-0.5 font-bold">Grd</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {caSubjects.map((sub) => {
                  const subCode = getSubjectCode(sub);
                  const caRows = studentExamSummaries.map(({ exam, summary }) => {
                    const rep = summary?.subjectReports.find(
                      (r) => r.subject.id === sub.id || (subCode && getSubjectCode(r.subject) === subCode)
                    );
                    const raw =
                      rawResultMap.get(`${exam.id}::${student.id}::${sub.id}`) ||
                      (subCode ? rawResultMap.get(`${exam.id}::${student.id}::${subCode}`) : undefined);
                    return extractContinuousAssessmentBreakdown(rep, raw);
                  });

                  const enteredCa = caRows.filter((c) => c.hasMarks);
                  const avgCaTotal =
                    enteredCa.length > 0
                      ? Number((enteredCa.reduce((acc, c) => acc + c.total, 0) / enteredCa.length).toFixed(1))
                      : null;
                  const caFull = Number(sub.fullMarks || 50);
                  const avgCaEval =
                    avgCaTotal !== null
                      ? getGradeForPercent(caFull > 0 ? (avgCaTotal / caFull) * 100 : 0, gradingRules)
                      : null;

                  return (
                    <tr key={`ca_${sub.id}`}>
                      <td className="border border-slate-800 px-1.5 py-1 font-mono">{subCode || '—'}</td>
                      <td className="border border-slate-800 px-2 py-1 text-left font-semibold">
                        {isBn ? sub.nameBn || sub.name : sub.name}
                      </td>
                      {caRows.map((ca, idx) => (
                        <React.Fragment key={`ca_${sub.id}_${idx}`}>
                          <td className="border border-slate-800 px-1 py-1 font-mono">{ca.hasMarks && ca.cw !== null ? ca.cw : '—'}</td>
                          <td className="border border-slate-800 px-1 py-1 font-mono">{ca.hasMarks && ca.prac !== null ? ca.prac : '—'}</td>
                          <td className="border border-slate-800 px-1 py-1 font-mono">{ca.hasMarks && ca.ct !== null ? ca.ct : '—'}</td>
                          <td className="border border-slate-800 px-1 py-1 font-mono font-bold bg-amber-50/40">{ca.hasMarks ? ca.total : '—'}</td>
                          <td className="border border-slate-800 px-1 py-1 font-mono font-bold">{ca.hasMarks ? ca.grade : '—'}</td>
                        </React.Fragment>
                      ))}
                      {showAvgCol && (
                        <>
                          <td className="border border-slate-800 px-1 py-1 font-mono font-bold bg-amber-50/40">
                            {avgCaTotal !== null ? avgCaTotal : '—'}
                          </td>
                          <td className="border border-slate-800 px-1 py-1 font-mono font-bold">
                            {avgCaEval ? avgCaEval.grade : '—'}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Exam-by-Exam & Average Overall Summary Bar */}
        <div
          className="grid gap-2.5 text-[11px]"
          style={{
            gridTemplateColumns: `repeat(${activeExams.length + (showAvgCol ? 1 : 0)}, minmax(0, 1fr))`
          }}
        >
          {studentExamSummaries.map(({ exam, summary }) => {
            const hasMarks = Boolean(summary && (summary.hasAnyMarks ?? summary.subjectReports.some((r) => r.hasMarks)) && !summary.isCompletelyAbsent);
            return (
              <div key={`sum_${exam.id}`} className="border border-slate-800 rounded-md p-2 bg-slate-50/70">
                <div className="font-bold text-slate-900 border-b border-slate-300 pb-1 mb-1 text-center truncate">
                  {isBn ? exam.nameBn || exam.name : exam.name}
                </div>
                <div className="grid grid-cols-2 gap-y-0.5 text-[10.5px]">
                  <span className="text-slate-600">{isBn ? 'মোট নম্বর:' : 'Total:'}</span>
                  <span className="font-mono font-bold text-right">
                    {hasMarks ? num(summary?.totalObtained ?? 0) : '—'}
                  </span>
                  <span className="text-slate-600">{isBn ? 'জিপিএ / গ্রেড:' : 'GPA / Grade:'}</span>
                  <span className="font-mono font-bold text-right">
                    {hasMarks ? `${num((summary?.gpa ?? 0).toFixed(2))} (${summary?.grade})` : '—'}
                  </span>
                  <span className="text-slate-600">{isBn ? 'মেধাক্রম:' : 'Merit:'}</span>
                  <span className="font-bold text-right text-indigo-800">
                    {summary && summary.rank > 0
                      ? isBn
                        ? toBengaliRank(summary.rank)
                        : toEnglishRank(summary.rank)
                      : '—'}
                  </span>
                  <span className="text-slate-600">{isBn ? 'ফলাফল:' : 'Result:'}</span>
                  <span
                    className={`font-bold text-right ${
                      summary?.isPassed ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {formatStudentResultStatus(summary, isBn)}
                  </span>
                </div>
              </div>
            );
          })}

          {showAvgCol && (
            <div className="border-2 border-amber-600 rounded-md p-2 bg-amber-50/50">
              <div className="font-bold text-amber-950 border-b border-amber-300 pb-1 mb-1 text-center">
                {isBn ? 'গড় ফলাফল ও পাঠোন্নতি' : 'Average & Promotion'}
              </div>
              <div className="grid grid-cols-2 gap-y-0.5 text-[10.5px]">
                <span className="text-slate-700">{isBn ? 'গড় নম্বর:' : 'Avg Marks:'}</span>
                <span className="font-mono font-bold text-right">
                  {overallAverage ? num(overallAverage.avgTotal) : '—'}
                </span>
                <span className="text-slate-700">{isBn ? 'গড় জিপিএ:' : 'Avg GPA:'}</span>
                <span className="font-mono font-bold text-right">
                  {overallAverage ? `${num(overallAverage.avgGpa.toFixed(2))} (${overallAverage.avgGrade})` : '—'}
                </span>
                <span className="text-slate-700">{isBn ? 'পাঠোন্নতি:' : 'Promotion:'}</span>
                <span
                  className={`font-bold text-right ${
                    overallAverage?.allPassed ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {overallAverage
                    ? overallAverage.allPassed
                      ? isBn
                        ? 'উত্তীর্ণ'
                        : 'Promoted'
                      : isBn
                      ? 'বিবেচনাধীন'
                      : 'Under Review'
                    : '—'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Signatures & Page Number Footer */}
      <ExamCommitteeSignatureFooter
        signatories={signatories}
        showAutoSignature={showAutoSignature}
        pageNumber={pageNumber}
        totalPages={totalPages}
        isBn={isBn}
        compact
      />
    </div>
  );
};

export const PromotionReportStudio: React.FC<PromotionReportStudioProps> = ({
  institution,
  sessionName,
  className,
  groupName,
  sectionName,
  examTerms,
  subjects,
  students,
  gradingRules,
  examResults,
  masterSubjects,
  masterReligions,
  academicGroups,
  staff,
  subCommittees,
  isBn
}) => {
  const { examRankingPolicy, academicClasses, academicSections } = useAppStore();
  const [reportLang, setReportLang, rptIsBn] = useReportLanguage(isBn);
  const localizedClassName = resolveLocalizedClassName(className, academicClasses || [], rptIsBn);
  const localizedGroupName = groupName
    ? resolveLocalizedGroupName(groupName, academicGroups || [], rptIsBn)
    : undefined;
  const localizedSectionName = sectionName
    ? resolveLocalizedSectionName(sectionName, academicSections || [], rptIsBn)
    : undefined;
  const [includeAverage, setIncludeAverage] = useState<boolean>(true);
  const [showAutoSignature, setShowAutoSignature] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id || '');
  const [checkedStudentIds, setCheckedStudentIds] = useState<Set<string>>(new Set());
  const [bulkExportIds, setBulkExportIds] = useState<string[] | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(null);

  const previewRef = useRef<HTMLDivElement>(null);
  const bulkRenderRef = useRef<HTMLDivElement>(null);

  // Discover session exams chronologically (Half-Yearly -> Pre-Test -> Annual -> Test)
  const sessionExams = useMemo(() => {
    const inSession = (examTerms || []).filter((e) => !e.year || e.year === sessionName);
    const list = inSession.length > 0 ? inSession : examTerms || [];
    const examRank = (e: ExamTerm) => {
      const code = (e.termCode || '').toLowerCase();
      const name = `${e.name || ''} ${e.nameBn || ''}`.toLowerCase();
      if (code.includes('term_1') || code.includes('half') || name.includes('অর্ধ') || name.includes('half')) return 1;
      if (code.includes('pre') || name.includes('প্রাক')) return 2;
      if (code.includes('term_2') || code.includes('annual') || name.includes('বার্ষিক') || name.includes('annual')) return 3;
      if (code.includes('test') || name.includes('নির্বাচনী')) return 4;
      return 5;
    };
    return [...list].sort((a, b) => examRank(a) - examRank(b));
  }, [examTerms, sessionName]);

  const studentIdSet = useMemo(() => new Set(students.map((s) => s.id)), [students]);

  const [selectedExamIds, setSelectedExamIds] = useState<string[]>([]);

  useEffect(() => {
    const participatedIds = sessionExams
      .filter((ex) => examResults.some((r) => r.examId === ex.id && studentIdSet.has(r.studentId)))
      .map((ex) => ex.id);
    if (participatedIds.length > 0) {
      setSelectedExamIds(participatedIds);
    } else {
      setSelectedExamIds(sessionExams.slice(0, 2).map((e) => e.id));
    }
  }, [sessionExams, examResults, studentIdSet]);

  useEffect(() => {
    if (students.length > 0 && !students.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  const activeExams = useMemo(() => {
    const picked = sessionExams.filter((e) => selectedExamIds.includes(e.id));
    return picked.length > 0 ? picked : sessionExams.slice(0, 1);
  }, [sessionExams, selectedExamIds]);

  const rollsMap = useMemo(() => {
    const map: Record<string, number> = {};
    students.forEach((st) => {
      map[st.id] = parseInt(st.roll || '999999', 10) || 999999;
    });
    return map;
  }, [students]);

  const summariesByExamId = useMemo(() => {
    const outer = new Map<string, Map<string, StudentExamSummary & { rank: number }>>();
    activeExams.forEach((ex) => {
      const summaries = students.map((st) =>
        calculateStudentExamSummary(
          st.id,
          subjects,
          examResults,
          ex.id,
          gradingRules,
          st,
          masterReligions,
          academicGroups
        )
      );
      const ranked = calculateClassMeritList(summaries, rollsMap, ex.meritRankingPolicy || examRankingPolicy);
      const inner = new Map<string, StudentExamSummary & { rank: number }>();
      ranked.forEach((r) => inner.set(r.studentId, r));
      outer.set(ex.id, inner);
    });
    return outer;
  }, [activeExams, students, subjects, examResults, gradingRules, masterReligions, academicGroups, rollsMap, examRankingPolicy]);

  const rawResultMap = useMemo(() => {
    const map = new Map<string, ExamResultEntry>();
    const activeIds = new Set(activeExams.map((e) => e.id));
    (examResults || []).forEach((r) => {
      if (activeIds.has(r.examId) && r.studentId && r.subjectId) {
        map.set(`${r.examId}::${r.studentId}::${r.subjectId}`, r);
        const suffix = String(r.subjectId).match(/_([0-9]{2,4})$/);
        if (suffix) {
          map.set(`${r.examId}::${r.studentId}::${suffix[1]}`, r);
        }
      }
    });
    return map;
  }, [examResults, activeExams]);

  const signatories = useMemo(() => {
    return resolveExamCommitteeSignatories({
      subCommittees,
      staff,
      institution,
      academicYear: sessionName
    });
  }, [subCommittees, staff, institution, sessionName]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (st) =>
        (st.name || '').toLowerCase().includes(q) ||
        (st.nameBn || '').toLowerCase().includes(q) ||
        String(st.roll || '').includes(q) ||
        String(st.studentId || '').toLowerCase().includes(q)
    );
  }, [students, searchQuery]);

  const currentStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || students[0],
    [students, selectedStudentId]
  );

  const toggleExam = (examId: string) => {
    setSelectedExamIds((prev) => {
      if (prev.includes(examId)) {
        return prev.length > 1 ? prev.filter((id) => id !== examId) : prev;
      }
      return [...prev, examId];
    });
  };

  const toggleCheckStudent = (id: string) => {
    setCheckedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const isLandscape = activeExams.length >= 2;

  const handleDownloadSinglePdf = async () => {
    if (!previewRef.current || !currentStudent || isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      const safeName = (currentStudent.name || currentStudent.roll || 'Student').replace(/\s+/g, '_');
      await downloadExamReportPDF(
        previewRef.current,
        `Promotion_Report_${className}_${safeName}_${sessionName}.pdf`,
        { orientation: isLandscape ? 'landscape' : 'portrait', format: 'a4' }
      );
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleDownloadBulkPdf = async (targetIds: string[], label: string) => {
    if (targetIds.length === 0 || isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    setBulkExportIds(targetIds);
    setExportProgress({ current: 1, total: targetIds.length });
    await new Promise((r) => setTimeout(r, 150));
    try {
      if (bulkRenderRef.current) {
        await downloadExamReportPDF(
          bulkRenderRef.current,
          `Promotion_Report_${className}_${label}_${sessionName}.pdf`,
          {
            orientation: isLandscape ? 'landscape' : 'portrait',
            format: 'a4',
            onProgress: (current, total) => setExportProgress({ current, total })
          }
        );
      }
    } finally {
      setIsDownloadingPdf(false);
      setBulkExportIds(null);
      setExportProgress(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* Studio Command Bar */}
      <div className="bg-white px-4 py-2.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2.5 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-bold text-slate-900">
            {isBn ? 'পাঠোন্নতির বিবরণী স্টুডিও' : 'Promotion Report Studio'}
          </h3>
          <span className="text-xs text-slate-500">
            ({isBn ? `${toBengaliNumber(students.length)} জন` : `${students.length} Students`})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Exam Comparison Selector */}
          <div className="flex flex-wrap items-center gap-1 bg-slate-50 px-2 py-1 rounded-lg border border-slate-200">
            <span className="text-[11px] font-bold text-slate-500 mr-1">
              {isBn ? 'পরীক্ষা:' : 'Exams:'}
            </span>
            {sessionExams.map((ex) => {
              const checked = selectedExamIds.includes(ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => toggleExam(ex.id)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                    checked
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {isBn ? ex.nameBn || ex.name : ex.name}
                </button>
              );
            })}
          </div>

          {/* Include Average Toggle */}
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer select-none">
            <Calculator className="w-3.5 h-3.5 text-amber-600" />
            <span>{isBn ? 'গড় ফলাফল' : 'Include Average'}</span>
            <input
              type="checkbox"
              checked={includeAverage}
              onChange={(e) => setIncludeAverage(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 cursor-pointer"
            />
          </label>

          {/* Auto Signature Toggle (OFF by default) */}
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer select-none">
            <PenTool className="w-3.5 h-3.5 text-slate-500" />
            <span>{isBn ? 'স্বাক্ষর' : 'Auto Sign'}</span>
            <input
              type="checkbox"
              checked={showAutoSignature}
              onChange={(e) => setShowAutoSignature(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 cursor-pointer"
            />
          </label>

          <ReportLanguageToggle value={reportLang} onChange={setReportLang} />

          <button
            type="button"
            onClick={handleDownloadSinglePdf}
            disabled={isDownloadingPdf || !currentStudent}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{isBn ? 'একক পিডিএফ' : 'Single PDF'}</span>
          </button>

          {checkedStudentIds.size > 0 && (
            <button
              type="button"
              onClick={() => handleDownloadBulkPdf(Array.from(checkedStudentIds), `Selected_${checkedStudentIds.size}`)}
              disabled={isDownloadingPdf}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>
                {isBn
                  ? `নির্বাচিত (${toBengaliNumber(checkedStudentIds.size)})`
                  : `Selected (${checkedStudentIds.size})`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleDownloadBulkPdf(students.map((s) => s.id), 'All')}
            disabled={isDownloadingPdf || students.length === 0}
            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {isDownloadingPdf ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>
                  {exportProgress ? `${exportProgress.current}/${exportProgress.total}` : '...'}
                </span>
              </>
            ) : (
              <>
                <Users className="w-3.5 h-3.5" />
                <span>{isBn ? 'সকল শিক্ষার্থীর পিডিএফ' : 'All Students PDF'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Left Student List + Right Live Separate-Page Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        <aside className="lg:col-span-3 bg-white rounded-xl border border-slate-200 overflow-hidden print:hidden">
          <div className="p-2.5 border-b border-slate-200 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isBn ? 'রোল বা নাম খুঁজুন...' : 'Search roll or name...'}
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-indigo-500"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
              <span>
                {isBn ? `${toBengaliNumber(filteredStudents.length)} জন` : `${filteredStudents.length} Students`}
              </span>
              <button
                type="button"
                onClick={() =>
                  setCheckedStudentIds(
                    checkedStudentIds.size === filteredStudents.length
                      ? new Set()
                      : new Set(filteredStudents.map((s) => s.id))
                  )
                }
                className="text-indigo-600 font-semibold hover:underline cursor-pointer"
              >
                {checkedStudentIds.size === filteredStudents.length
                  ? isBn
                    ? 'সব বাতিল'
                    : 'Clear All'
                  : isBn
                  ? 'সব নির্বাচন'
                  : 'Select All'}
              </button>
            </div>
          </div>

          <div className="max-h-[650px] overflow-y-auto divide-y divide-slate-100">
            {filteredStudents.map((st) => {
              const isSelected = st.id === currentStudent?.id;
              const isChecked = checkedStudentIds.has(st.id);
              return (
                <div
                  key={st.id}
                  onClick={() => setSelectedStudentId(st.id)}
                  className={`px-2.5 py-2 flex items-center gap-2 cursor-pointer transition-colors ${
                    isSelected ? 'bg-indigo-50 border-l-2 border-indigo-600' : 'hover:bg-slate-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleCheckStudent(st.id);
                    }}
                    className="text-slate-400 hover:text-indigo-600 cursor-pointer shrink-0"
                  >
                    {isChecked ? (
                      <CheckSquare className="w-4 h-4 text-indigo-600" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {isBn ? st.nameBn || st.name : st.name}
                    </div>
                    <div className="text-[10.5px] text-slate-500 font-mono">
                      {isBn ? `রোল: ${toBengaliNumber(st.roll || '—')}` : `Roll: ${st.roll || '—'}`}
                      {st.studentId ? ` • ${st.studentId}` : ''}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Right Live Preview */}
        <div className="lg:col-span-9 overflow-x-auto pb-2">
          {currentStudent ? (
            <div ref={previewRef} className="inline-block min-w-full">
              <PromotionStudentSheet
                student={currentStudent}
                institution={institution}
                sessionName={sessionName}
                className={localizedClassName}
                groupName={localizedGroupName}
                sectionName={localizedSectionName}
                activeExams={activeExams}
                summariesByExamId={summariesByExamId}
                rawResultMap={rawResultMap}
                gradingRules={gradingRules}
                masterSubjects={masterSubjects}
                includeAverage={includeAverage}
                showAutoSignature={showAutoSignature}
                signatories={signatories}
                pageNumber={1}
                totalPages={1}
                isBn={rptIsBn}
              />
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500 text-xs">
              {isBn ? 'এই শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি' : 'No students found in this class'}
            </div>
          )}
        </div>
      </div>

      {/* Off-screen Bulk Separate-Page Renderer */}
      {bulkExportIds && bulkExportIds.length > 0 && (
        <div className="fixed -left-[99999px] top-0 pointer-events-none opacity-0" aria-hidden="true">
          <div ref={bulkRenderRef} className="space-y-4">
            {bulkExportIds.map((stId, idx) => {
              const st = students.find((s) => s.id === stId);
              if (!st) return null;
              return (
                <PromotionStudentSheet
                  key={`promo_bulk_${st.id}`}
                  student={st}
                  institution={institution}
                  sessionName={sessionName}
                  className={className}
                  groupName={groupName}
                  sectionName={sectionName}
                  activeExams={activeExams}
                  summariesByExamId={summariesByExamId}
                  rawResultMap={rawResultMap}
                  gradingRules={gradingRules}
                  masterSubjects={masterSubjects}
                  includeAverage={includeAverage}
                  showAutoSignature={showAutoSignature}
                  signatories={signatories}
                  pageNumber={idx + 1}
                  totalPages={bulkExportIds.length}
                  isBn={rptIsBn}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default PromotionReportStudio;
