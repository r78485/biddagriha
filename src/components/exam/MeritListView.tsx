import React, { useMemo, useRef, useState } from 'react';
import { FileDown, RefreshCw, Download, Trophy, PenTool } from 'lucide-react';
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
import {
  resolveExamCommitteeSignatories,
  paginateRows,
  formatStudentResultStatus
} from '../../utils/examReportUtils';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import {
  resolveLocalizedClassName,
  resolveLocalizedGroupName,
  resolveLocalizedSectionName
} from '../../utils/localizationResolver';
import { downloadExamReportPDF } from '../../utils/pdfGenerator';
import { ExamLetterhead } from './reports/ExamLetterhead';
import { ExamCommitteeSignatureFooter } from './reports/ExamCommitteeSignatureFooter';
import { ReportLanguageToggle, useReportLanguage } from './reports/ReportLanguageToggle';

interface MeritListViewProps {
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

export const MeritListView: React.FC<MeritListViewProps> = ({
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
    academicClasses,
    academicGroups,
    academicSections,
    staff,
    subCommittees,
    examRankingPolicy
  } = useAppStore();
  const reportRef = useRef<HTMLDivElement>(null);
  const [reportLang, setReportLang, rptIsBn] = useReportLanguage(isBn);
  const basePolicy = exam.meritRankingPolicy || examRankingPolicy;
  const [rankingBasis, setRankingBasis] = useState<MeritRankingBasis>(basePolicy?.basis || 'total_marks');
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(null);
  // Auto Signature strictly OFF by default
  const [showAutoSignature, setShowAutoSignature] = useState<boolean>(false);

  const committeeSignatories = useMemo(() => {
    return resolveExamCommitteeSignatories({
      subCommittees,
      staff,
      institution,
      academicYear: sessionName || exam.year
    });
  }, [subCommittees, staff, institution, sessionName, exam.year]);

  const studentById = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach(s => map.set(s.id, s));
    return map;
  }, [students]);

  const rollsMap = useMemo(() => {
    const map: Record<string, number> = {};
    students.forEach(st => {
      map[st.id] = parseInt(st.roll || '999999', 10) || 999999;
    });
    return map;
  }, [students]);

  const summaries = useMemo(() => {
    return students.map(st =>
      calculateStudentExamSummary(
        st.id,
        subjects,
        examResults,
        exam.id,
        gradingRules,
        st,
        masterReligions,
        academicGroups
      )
    );
  }, [students, subjects, examResults, exam.id, gradingRules, masterReligions, academicGroups]);

  const rankedStudents = useMemo(() => {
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

  // Paginate cleanly so every page repeats header, table header, committee signatures & page numbers
  const pages = useMemo(() => {
    return paginateRows(rankedStudents, 20, 24);
  }, [rankedStudents]);

  const handleExportExcel = () => {
    const rows = rankedStudents.map((item, idx) => {
      const student = studentById.get(item.studentId);
      return {
        [rptIsBn ? 'ক্রম' : 'SL']: idx + 1,
        [rptIsBn ? 'শিক্ষার্থী আইডি' : 'Student ID']: student?.studentId || '',
        [rptIsBn ? 'শিক্ষার্থীর নাম' : 'Student Name']: rptIsBn
          ? student?.nameBn || student?.name || ''
          : student?.name || '',
        [rptIsBn ? 'বর্তমান রোল' : 'Current Roll']: student?.roll || '',
        [rptIsBn ? 'প্রাপ্ত নম্বর' : 'Obtained Marks']: item.hasAnyMarks ? item.totalObtained : '',
        [rptIsBn ? 'জিপিএ' : 'GPA']: item.hasAnyMarks ? item.gpa.toFixed(2) : '',
        [rptIsBn ? 'গ্রেড' : 'Grade']: item.hasAnyMarks ? item.grade : '',
        [rptIsBn ? 'ফলাফল' : 'Result']: formatStudentResultStatus(item, rptIsBn),
        [rptIsBn ? 'মেরিট পজিশন' : 'Merit Position']:
          item.rank > 0 ? (rptIsBn ? toBengaliRank(item.rank) : toEnglishRank(item.rank)) : '-'
      };
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Merit_List');
    XLSX.writeFile(wb, `Merit_List_${className}_${sessionName || exam.year || '2026'}.xlsx`);
  };

  const handleDownloadPdf = async () => {
    if (!reportRef.current || isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    setExportProgress({ current: 1, total: pages.length });
    try {
      const safeClass = (className || 'Class').replace(/\s+/g, '_');
      const fileName = `Merit_List_${safeClass}_${sessionName || exam.year || '2026'}.pdf`;
      await downloadExamReportPDF(reportRef.current, fileName, {
        orientation: 'portrait',
        format: 'a4',
        onProgress: (current, total) => setExportProgress({ current, total })
      });
    } catch (err) {
      console.error('Failed to download Merit List PDF:', err);
    } finally {
      setIsDownloadingPdf(false);
      setExportProgress(null);
    }
  };

  const displayYear = sessionName || exam.year || '2026';
  const examLine = rptIsBn
    ? `পরীক্ষা: ${exam.nameBn || exam.name} — ${toBengaliNumber(displayYear)}`
    : `Examination: ${exam.name} — ${displayYear}`;

  const localizedClass = resolveLocalizedClassName(className, academicClasses || [], rptIsBn);
  const localizedGroup = groupName
    ? resolveLocalizedGroupName(groupName, academicGroups || [], rptIsBn)
    : '';
  const localizedSection = sectionName
    ? resolveLocalizedSectionName(sectionName, academicSections || [], rptIsBn)
    : '';

  const classParts = [
    `${rptIsBn ? 'শ্রেণি:' : 'Class:'} ${localizedClass}`,
    localizedGroup ? `${rptIsBn ? 'বিভাগ:' : 'Group:'} ${localizedGroup}` : '',
    localizedSection ? `${rptIsBn ? 'শাখা:' : 'Section:'} ${localizedSection}` : ''
  ].filter(Boolean);
  const classLine = classParts.join(' • ');

  return (
    <div className="space-y-4">
      {/* Compact Action, Ranking Basis & Language Control Bar */}
      <div className="bg-white px-4 py-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
          <h2 className="text-sm font-bold text-slate-900">
            {isBn ? 'মেধাতালিকা' : 'Merit List'}
          </h2>
          <span className="text-xs text-slate-500">
            ({isBn ? `${toBengaliNumber(rankedStudents.length)} জন` : `${rankedStudents.length} Students`}
            {' • '}
            {isBn ? `${toBengaliNumber(pages.length)} পৃষ্ঠা` : `${pages.length} Pages`})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Ranking Basis Switcher (Default: Total Marks) */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setRankingBasis('total_marks')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                rankingBasis === 'total_marks'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isBn ? 'মোট নম্বরের ভিত্তিতে' : 'By Total Marks'}
            </button>
            <button
              type="button"
              onClick={() => setRankingBasis('gpa')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                rankingBasis === 'gpa'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isBn ? 'GPA-এর ভিত্তিতে' : 'By GPA'}
            </button>
          </div>

          <ReportLanguageToggle value={reportLang} onChange={setReportLang} />

          {/* Optional Auto Signature Toggle (OFF by default) */}
          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer select-none">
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
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>{isBn ? 'এক্সেল' : 'Excel'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isDownloadingPdf}
            className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            {isDownloadingPdf ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>
                  {exportProgress
                    ? isBn
                      ? `তৈরি হচ্ছে (${toBengaliNumber(exportProgress.current)}/${toBengaliNumber(
                          exportProgress.total
                        )})`
                      : `Generating (${exportProgress.current}/${exportProgress.total})`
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

      {/* Multi-Page Institutional Print Preview */}
      <div ref={reportRef} className="space-y-6">
        {pages.map((pageRows, pageIndex) => {
          const isFirstPage = pageIndex === 0;
          const pageOffset = pageIndex === 0 ? 0 : 20 + (pageIndex - 1) * 24;
          return (
            <div
              key={`merit_page_${pageIndex + 1}`}
              data-exact-sheet="true"
              className="pdf-page-sheet bg-white p-7 rounded-xl border border-slate-300 shadow-xs text-slate-900 mx-auto flex flex-col justify-between"
              style={{ width: '100%', maxWidth: '794px', minHeight: '1060px' }}
            >
              <div>
                <ExamLetterhead
                  institution={institution}
                  reportTitle={rptIsBn ? 'মেধাতালিকা' : 'Merit List'}
                  examLine={examLine}
                  classLine={classLine}
                  isBn={rptIsBn}
                  variant="left-logo"
                  compact={!isFirstPage}
                />

                <table className="w-full border-collapse border border-slate-800 text-[11.5px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-900 font-bold text-center">
                      <th className="border border-slate-800 px-1.5 py-2 w-10">
                        {rptIsBn ? 'ক্রম' : 'SL'}
                      </th>
                      <th className="border border-slate-800 px-1.5 py-2 w-24">
                        {rptIsBn ? 'শিক্ষার্থী আইডি' : 'Student ID'}
                      </th>
                      <th className="border border-slate-800 px-2 py-2 text-left">
                        {rptIsBn ? 'শিক্ষার্থীর নাম' : 'Student Name'}
                      </th>
                      <th className="border border-slate-800 px-1.5 py-2 w-14">
                        {rptIsBn ? 'বর্তমান রোল' : 'Roll'}
                      </th>
                      <th className="border border-slate-800 px-1.5 py-2 w-16">
                        {rptIsBn ? 'প্রাপ্ত নম্বর' : 'Marks'}
                      </th>
                      <th className="border border-slate-800 px-1.5 py-2 w-14">
                        {rptIsBn ? 'জিপিএ' : 'GPA'}
                      </th>
                      <th className="border border-slate-800 px-1.5 py-2 w-12">
                        {rptIsBn ? 'গ্রেড' : 'Grade'}
                      </th>
                      <th className="border border-slate-800 px-2 py-2 w-32">
                        {rptIsBn ? 'ফলাফল' : 'Result'}
                      </th>
                      <th className="border border-slate-800 px-1.5 py-2 w-16">
                        {rptIsBn ? 'মেরিট পজিশন' : 'Merit'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={9}
                          className="border border-slate-800 p-6 text-center text-slate-500"
                        >
                          {rptIsBn ? 'কোনো শিক্ষার্থীর ফলাফল পাওয়া যায়নি' : 'No student results found'}
                        </td>
                      </tr>
                    ) : (
                      pageRows.map((item, idx) => {
                        const student = studentById.get(item.studentId);
                        if (!student) return null;
                        const sl = pageOffset + idx + 1;
                        const statusLabel = formatStudentResultStatus(item, rptIsBn);
                        return (
                          <tr key={student.id} className="text-center h-8">
                            <td className="border border-slate-800 px-1.5 py-1.5 font-medium text-slate-700">
                              {rptIsBn ? toBengaliNumber(sl) : sl}
                            </td>
                            <td className="border border-slate-800 px-1.5 py-1.5 text-[11px] font-mono text-slate-700">
                              {rptIsBn
                                ? toBengaliNumber(student.studentId || '—')
                                : student.studentId || '—'}
                            </td>
                            <td className="border border-slate-800 px-2 py-1.5 text-left font-semibold text-slate-900">
                              {rptIsBn ? student.nameBn || student.name : student.name}
                            </td>
                            <td className="border border-slate-800 px-1.5 py-1.5 font-semibold">
                              {rptIsBn ? toBengaliNumber(student.roll || '—') : student.roll || '—'}
                            </td>
                            <td className="border border-slate-800 px-1.5 py-1.5 font-bold">
                              {item.hasAnyMarks && !item.isCompletelyAbsent
                                ? rptIsBn
                                  ? toBengaliNumber(item.totalObtained)
                                  : item.totalObtained
                                : '—'}
                            </td>
                            <td className="border border-slate-800 px-1.5 py-1.5 font-bold">
                              {item.hasAnyMarks && !item.isCompletelyAbsent
                                ? rptIsBn
                                  ? toBengaliNumber(item.gpa.toFixed(2))
                                  : item.gpa.toFixed(2)
                                : '—'}
                            </td>
                            <td className="border border-slate-800 px-1.5 py-1.5 font-bold">
                              <span
                                className={item.grade === 'F' ? 'text-rose-700' : 'text-slate-900'}
                              >
                                {item.grade}
                              </span>
                            </td>
                            <td className="border border-slate-800 px-2 py-1.5 font-semibold text-[11px]">
                              <span
                                className={
                                  item.isPassed
                                    ? 'text-emerald-700'
                                    : item.isCompletelyAbsent
                                    ? 'text-slate-500'
                                    : 'text-rose-700'
                                }
                              >
                                {statusLabel}
                              </span>
                            </td>
                            <td className="border border-slate-800 px-1.5 py-1.5 font-bold bg-slate-50/60">
                              {item.rank > 0
                                ? rptIsBn
                                  ? toBengaliRank(item.rank)
                                  : toEnglishRank(item.rank)
                                : '—'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Committee Signatures & Page Number on Every Page */}
              <ExamCommitteeSignatureFooter
                signatories={committeeSignatories}
                showAutoSignature={showAutoSignature}
                pageNumber={pageIndex + 1}
                totalPages={pages.length}
                isBn={rptIsBn}
                compact
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MeritListView;
