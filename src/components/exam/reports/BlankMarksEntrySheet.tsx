import React, { useMemo, useRef, useState } from 'react';
import { FileDown, RefreshCw, Layers, FileText } from 'lucide-react';
import {
  ExamTerm,
  Institution,
  Student,
  SubjectItem,
  CurriculumSubjectMapping
} from '../../../types';
import { isReligionSubject, doesStudentMatchReligionSubject } from '../../../utils/academicRelations';
import {
  getSubjectCode,
  isContinuousAssessmentSubject,
  paginateRows
} from '../../../utils/examReportUtils';
import { toBengaliNumber } from '../../../utils/bengaliUtils';
import { resolveLocalizedSubjectName } from '../../../utils/localizationResolver';
import { useAppStore } from '../../../store/useAppStore';
import { downloadExamReportPDF } from '../../../utils/pdfGenerator';
import { ExamLetterhead } from './ExamLetterhead';
import { ReportLanguageToggle, useReportLanguage } from './ReportLanguageToggle';

interface BlankMarksEntrySheetProps {
  institution?: Institution;
  exam: ExamTerm;
  className: string;
  groupName?: string;
  sectionName?: string;
  sessionName: string;
  activeSubject?: SubjectItem | CurriculumSubjectMapping;
  allSubjects: (SubjectItem | CurriculumSubjectMapping)[];
  students: Student[];
  isBn: boolean;
}

interface BlankSheetPage {
  key: string;
  subject: SubjectItem | CurriculumSubjectMapping;
  rows: Student[];
  isFirstPageOfSubject: boolean;
  pageNumber: number;
  totalPages: number;
}

export const BlankMarksEntrySheet: React.FC<BlankMarksEntrySheetProps> = ({
  institution,
  exam,
  className,
  groupName,
  sectionName,
  sessionName,
  activeSubject,
  allSubjects,
  students,
  isBn
}) => {
  const { masterSubjects } = useAppStore();
  const [reportLang, setReportLang, rptIsBn] = useReportLanguage(isBn);
  const [scope, setScope] = useState<'single' | 'all'>('single');
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(null);
  const sheetsRef = useRef<HTMLDivElement>(null);

  const targetSubjects = useMemo(() => {
    if (scope === 'all') return allSubjects;
    if (activeSubject) return [activeSubject];
    return allSubjects.slice(0, 1);
  }, [scope, activeSubject, allSubjects]);

  const pages = useMemo<BlankSheetPage[]>(() => {
    const built: Omit<BlankSheetPage, 'pageNumber' | 'totalPages'>[] = [];

    targetSubjects.forEach((subject) => {
      const eligible = students.filter((st) =>
        isReligionSubject(subject) ? doesStudentMatchReligionSubject(st, subject) : true
      );
      if (eligible.length === 0 && scope === 'all') return;

      const chunks = paginateRows(eligible, 18, 22);
      chunks.forEach((rows, idx) => {
        built.push({
          key: `${subject.id}_p${idx + 1}`,
          subject,
          rows,
          isFirstPageOfSubject: idx === 0
        });
      });
    });

    const total = built.length;
    return built.map((item, idx) => ({
      ...item,
      pageNumber: idx + 1,
      totalPages: total
    }));
  }, [targetSubjects, students, scope]);

  const getColumnsForSubject = (sub: SubjectItem | CurriculumSubjectMapping) => {
    const isCA = isContinuousAssessmentSubject(sub);
    const cols: { key: string; label: string; max?: number }[] = [];

    if (isCA) {
      const mcqMax = sub.mcqMarks && sub.mcqMarks > 0 ? sub.mcqMarks : 0;
      const cwMax = (sub as CurriculumSubjectMapping).classWorkMarks ?? 20;
      const pracMax =
        sub.practicalMarks && sub.practicalMarks > 0
          ? sub.practicalMarks
          : (sub as CurriculumSubjectMapping).assignmentProjectMarks ?? 10;
      const ctMax = (sub as CurriculumSubjectMapping).classTestMarks ?? 20;
      if (mcqMax > 0) {
        cols.push({ key: 'mcq', label: `MCQ (${mcqMax})`, max: mcqMax });
      }
      cols.push({ key: 'cw', label: `CW (${cwMax})`, max: cwMax });
      cols.push({ key: 'prac', label: `Prac (${pracMax})`, max: pracMax });
      cols.push({ key: 'ct', label: `CT (${ctMax})`, max: ctMax });
    } else {
      if (sub.cqMarks && sub.cqMarks > 0) {
        cols.push({
          key: 'cq',
          label: rptIsBn ? `সৃজনশীল (${toBengaliNumber(sub.cqMarks)})` : `CQ (${sub.cqMarks})`,
          max: sub.cqMarks
        });
      }
      if (sub.mcqMarks && sub.mcqMarks > 0) {
        cols.push({
          key: 'mcq',
          label: rptIsBn ? `বহুনির্বাচনী (${toBengaliNumber(sub.mcqMarks)})` : `MCQ (${sub.mcqMarks})`,
          max: sub.mcqMarks
        });
      }
      if (sub.practicalMarks && sub.practicalMarks > 0) {
        cols.push({
          key: 'prac',
          label: rptIsBn ? `ব্যবহারিক (${toBengaliNumber(sub.practicalMarks)})` : `Practical (${sub.practicalMarks})`,
          max: sub.practicalMarks
        });
      }
      const caMarks = (sub as SubjectItem).continuousMarks || (sub as CurriculumSubjectMapping).caMarks || 0;
      if (caMarks > 0) {
        cols.push({
          key: 'ca',
          label: rptIsBn ? `ধারাবাহিক (${toBengaliNumber(caMarks)})` : `CA (${caMarks})`,
          max: caMarks
        });
      }
      if (cols.length === 0) {
        cols.push({
          key: 'written',
          label: rptIsBn ? `লিখিত (${toBengaliNumber(sub.fullMarks || 100)})` : `Written (${sub.fullMarks || 100})`,
          max: sub.fullMarks || 100
        });
      }
    }

    cols.push({
      key: 'total',
      label: rptIsBn ? `মোট (${toBengaliNumber(sub.fullMarks || 100)})` : `Total (${sub.fullMarks || 100})`
    });

    return cols;
  };

  const handleDownloadPdf = async () => {
    if (!sheetsRef.current || isDownloadingPdf || pages.length === 0) return;
    setIsDownloadingPdf(true);
    setExportProgress({ current: 1, total: pages.length });
    try {
      const safeClass = (className || 'Class').replace(/\s+/g, '_');
      const suffix =
        scope === 'all'
          ? 'All_Subjects'
          : (activeSubject?.name || 'Subject').replace(/\s+/g, '_');
      const fileName = `Blank_Marks_Sheet_${safeClass}_${suffix}_${sessionName}.pdf`;
      await downloadExamReportPDF(sheetsRef.current, fileName, {
        orientation: 'portrait',
        format: 'a4',
        onProgress: (current, total) => setExportProgress({ current, total })
      });
    } catch (err) {
      console.error('Failed to download Blank Marks Sheet PDF:', err);
    } finally {
      setIsDownloadingPdf(false);
      setExportProgress(null);
    }
  };

  const examNameDisplay = rptIsBn ? exam.nameBn || exam.name : exam.name;
  const classDetailsParts = [
    `${rptIsBn ? 'শ্রেণি:' : 'Class:'} ${className}`,
    groupName ? `${rptIsBn ? 'বিভাগ:' : 'Group:'} ${groupName}` : '',
    sectionName ? `${rptIsBn ? 'শাখা:' : 'Section:'} ${sectionName}` : '',
    `${rptIsBn ? 'শিক্ষাবর্ষ:' : 'Session:'} ${rptIsBn ? toBengaliNumber(sessionName) : sessionName}`
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      {/* Compact Scope & Download Bar */}
      <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="inline-flex items-center bg-white p-1 rounded-lg border border-slate-200 gap-1">
          <button
            type="button"
            onClick={() => setScope('single')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              scope === 'single'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{isBn ? 'নির্বাচিত বিষয়' : 'Selected Subject'}</span>
          </button>
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              scope === 'all'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>
              {isBn
                ? `শ্রেণির সকল বিষয় (${toBengaliNumber(allSubjects.length)})`
                : `All Subjects (${allSubjects.length})`}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ReportLanguageToggle value={reportLang} onChange={setReportLang} />
          <span className="text-xs font-medium text-slate-600">
            {isBn
              ? `মোট পৃষ্ঠা: ${toBengaliNumber(pages.length)}`
              : `Total Pages: ${pages.length}`}
          </span>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isDownloadingPdf || pages.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
          >
            {isDownloadingPdf ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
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
                <FileDown className="w-4 h-4" />
                <span>{isBn ? 'পিডিএফ ডাউনলোড' : 'Download PDF'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Multi-Page Institutional Print Preview Container */}
      <div ref={sheetsRef} className="space-y-6">
        {pages.map((page) => {
          const sub = page.subject;
          const subCode = getSubjectCode(sub);
          const subTitle = resolveLocalizedSubjectName(sub, masterSubjects || [], rptIsBn);
          const cols = getColumnsForSubject(sub);

          return (
            <div
              key={page.key}
              data-exact-sheet="true"
              className="pdf-page-sheet bg-white border border-slate-300 rounded-xl shadow-xs p-7 flex flex-col justify-between text-slate-900 mx-auto"
              style={{ width: '100%', maxWidth: '794px', minHeight: '1060px' }}
            >
              <div>
                <ExamLetterhead
                  institution={institution}
                  reportTitle={rptIsBn ? 'ব্লাঙ্ক নম্বর ফর্দ' : 'Blank Marks Entry Sheet'}
                  examLine={`${rptIsBn ? 'পরীক্ষা:' : 'Examination:'} ${examNameDisplay}`}
                  classLine={classDetailsParts.join(' • ')}
                  extraMetaLine={`${rptIsBn ? 'বিষয়:' : 'Subject:'} ${subTitle}${
                    subCode ? ` (${rptIsBn ? toBengaliNumber(subCode) : subCode})` : ''
                  } • ${rptIsBn ? 'পূর্ণমান:' : 'Full Marks:'} ${
                    rptIsBn ? toBengaliNumber(sub.fullMarks || 100) : sub.fullMarks || 100
                  }`}
                  isBn={rptIsBn}
                  variant="left-logo"
                  compact={!page.isFirstPageOfSubject}
                />

                {/* Examiner Metadata Row (First Page of Subject) */}
                {page.isFirstPageOfSubject && (
                  <div className="mb-3 grid grid-cols-2 gap-4 text-xs text-slate-700 bg-slate-50 px-3 py-2 rounded border border-slate-300">
                    <div>
                      <span className="font-bold">{rptIsBn ? 'বিষয় শিক্ষকের নাম:' : 'Examiner Name:'}</span>{' '}
                      <span className="inline-block w-44 border-b border-dotted border-slate-500" />
                    </div>
                    <div className="text-right">
                      <span className="font-bold">{rptIsBn ? 'তারিখ:' : 'Date:'}</span>{' '}
                      <span className="inline-block w-28 border-b border-dotted border-slate-500" />
                    </div>
                  </div>
                )}

                {/* Generously Spaced Table for Handwritten Marks */}
                <table className="w-full border-collapse border border-slate-800 text-[12px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-900 font-bold text-center">
                      <th className="border border-slate-800 px-2 py-2 w-12">
                        {rptIsBn ? 'ক্রম' : 'Sl'}
                      </th>
                      <th className="border border-slate-800 px-2 py-2 w-16">
                        {rptIsBn ? 'রোল' : 'Roll'}
                      </th>
                      <th className="border border-slate-800 px-2.5 py-2 text-left">
                        {rptIsBn ? 'শিক্ষার্থীর নাম' : 'Student Name'}
                      </th>
                      {cols.map((col) => (
                        <th key={col.key} className="border border-slate-800 px-2 py-2 w-20">
                          {col.label}
                        </th>
                      ))}
                      <th className="border border-slate-800 px-2 py-2 w-20">
                        {rptIsBn ? 'মন্তব্য' : 'Remarks'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {page.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4 + cols.length}
                          className="border border-slate-800 p-6 text-center text-slate-500"
                        >
                          {rptIsBn ? 'এই বিষয়ে কোনো শিক্ষার্থী পাওয়া যায়নি' : 'No eligible students'}
                        </td>
                      </tr>
                    ) : (
                      page.rows.map((st, rIdx) => {
                        const globalIdx =
                          (page.isFirstPageOfSubject ? 0 : 18 + (page.pageNumber - 2) * 22) +
                          rIdx +
                          1;
                        return (
                          <tr key={st.id} className="h-9 text-center">
                            <td className="border border-slate-800 px-2 py-1.5 text-slate-600">
                              {rptIsBn ? toBengaliNumber(globalIdx) : globalIdx}
                            </td>
                            <td className="border border-slate-800 px-2 py-1.5 font-bold text-slate-900">
                              {rptIsBn ? toBengaliNumber(st.roll || '—') : st.roll || '—'}
                            </td>
                            <td className="border border-slate-800 px-2.5 py-1.5 text-left font-medium text-slate-900">
                              {rptIsBn ? st.nameBn || st.name : st.name}
                            </td>
                            {cols.map((col) => (
                              <td key={col.key} className="border border-slate-800 px-2 py-1.5" />
                            ))}
                            <td className="border border-slate-800 px-2 py-1.5" />
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Page Footer: Examiner & Headmaster Signatures + Page Number */}
              <div className="pt-8 mt-auto">
                <div className="grid grid-cols-3 gap-6 text-center text-xs font-bold text-slate-800">
                  <div>
                    <div className="w-36 border-t border-slate-800 mx-auto pt-1">
                      {rptIsBn ? 'বিষয় শিক্ষকের স্বাক্ষর' : 'Examiner Signature'}
                    </div>
                  </div>
                  <div>
                    <div className="w-36 border-t border-slate-800 mx-auto pt-1">
                      {rptIsBn ? 'নিরীক্ষকের স্বাক্ষর' : 'Scrutinizer Signature'}
                    </div>
                  </div>
                  <div>
                    <div className="w-36 border-t border-slate-800 mx-auto pt-1">
                      {rptIsBn
                        ? institution?.headmasterTitleBn || 'প্রধান শিক্ষক'
                        : institution?.headmasterTitle || 'Headmaster'}
                    </div>
                  </div>
                </div>
                <div className="mt-3 pt-1.5 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
                  <span>
                    {subTitle} {subCode ? `(${rptIsBn ? toBengaliNumber(subCode) : subCode})` : ''}
                  </span>
                  <span className="font-semibold text-slate-700">
                    {rptIsBn
                      ? `পৃষ্ঠা ${toBengaliNumber(page.pageNumber)} / ${toBengaliNumber(
                          page.totalPages
                        )}`
                      : `Page ${page.pageNumber} of ${page.totalPages}`}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default BlankMarksEntrySheet;
