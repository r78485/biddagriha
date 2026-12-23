import React, { useState, useMemo, useRef, useEffect, useLayoutEffect } from 'react';
import {
  FileDown,
  RefreshCw,
  User,
  School,
  SlidersHorizontal,
  Search,
  CheckSquare,
  Square,
  RotateCcw,
  Users,
  QrCode,
  Palette,
  Type,
  Layers,
  Save,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ArrowUpDown,
  Lock
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Student,
  SubjectItem,
  CurriculumSubjectMapping,
  ExamResultEntry,
  GradingRule,
  ExamTerm,
  Institution,
  MarksheetStudioSettings,
  MasterLookupItem,
  MasterSubject
} from '../../types';
import { defaultMarksheetSettings } from '../../data/defaultExamData';
import { useAppStore } from '../../store/useAppStore';
import {
  calculateStudentExamSummary,
  calculateClassMeritList,
  toBengaliRank,
  toEnglishRank,
  StudentExamSummary
} from '../../utils/examCalculations';
import {
  buildMarksheetQrPayload,
  extractContinuousAssessmentBreakdown,
  formatStudentResultStatus,
  generateDynamicResultPolicyNote,
  getSubjectCode,
  isContinuousAssessmentSubject,
  isOptionalFourthSubject,
  sortSubjectReportsByDisplayOrder
} from '../../utils/examReportUtils';
import { toBengaliNumber, getBengaliGroup } from '../../utils/bengaliUtils';
import {
  resolveLocalizedClassName,
  resolveLocalizedGroupName,
  resolveLocalizedSectionName,
  resolveLocalizedSubjectName
} from '../../utils/localizationResolver';
import { downloadExamReportPDF } from '../../utils/pdfGenerator';
import { toast } from '../../utils/toast';
import { ReportLanguageToggle, useReportLanguage } from './reports/ReportLanguageToggle';

// Strict A4 Portrait pixel geometry at 96 DPI (210mm x 297mm)
const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

interface StudentMarksheetCardProps {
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
  initialStudentId?: string;
  isBn: boolean;
}

interface MarksheetSheetProps {
  student: Student;
  studentSummary: StudentExamSummary & { rank: number };
  institution?: Institution;
  exam: ExamTerm;
  className: string;
  sectionName?: string;
  groupName?: string;
  sessionName?: string;
  gradingRules: GradingRule[];
  examResults: ExamResultEntry[];
  highestMarksMap: Record<string, number>;
  masterSubjects: MasterSubject[];
  masterReligions: MasterLookupItem[];
  settings: MarksheetStudioSettings;
  principalName: string;
  principalSignatureUrl?: string;
  isBn: boolean;
  onAutoFitChange?: (scalePct: number) => void;
}

function codeKey(reports: { subject: SubjectItem | CurriculumSubjectMapping }[]): string {
  return reports.map((r) => r.subject.id).join(',');
}

/**
 * Pure single-student fixed A4 Marksheet Renderer shared identically between
 * the Live Studio Preview and Single / Selected / Full-Class PDF exports.
 * Strictly locked to A4 portrait (794x1123px) — never stretches vertically.
 */
const MarksheetDocumentSheet: React.FC<MarksheetSheetProps> = ({
  student,
  studentSummary,
  institution,
  exam,
  className,
  sectionName,
  groupName,
  sessionName,
  gradingRules,
  examResults,
  highestMarksMap,
  masterSubjects,
  settings,
  principalName,
  principalSignatureUrl,
  isBn,
  onAutoFitChange
}) => {
  const innerFlowRef = useRef<HTMLDivElement>(null);
  const [contentFitScale, setContentFitScale] = useState<number>(1);

  const orderedReports = useMemo(
    () => sortSubjectReportsByDisplayOrder(studentSummary.subjectReports, masterSubjects),
    [studentSummary.subjectReports, masterSubjects]
  );

  // Separate Core/4th Optional subjects from Continuous Assessment subjects
  const coreReports = useMemo(
    () => orderedReports.filter((r) => !isContinuousAssessmentSubject(r.subject)),
    [orderedReports]
  );

  const continuousReports = useMemo(
    () => orderedReports.filter((r) => isContinuousAssessmentSubject(r.subject)),
    [orderedReports]
  );

  // Core subject rows; Bangla/English combined paper totals OFF by default
  const coreSubjectRows = useMemo(() => {
    const rows: {
      type: 'single' | 'subtotal';
      sl?: number;
      report?: (typeof coreReports)[0];
      subtotalData?: {
        nameBn: string;
        nameEn: string;
        mcq: number;
        cq: number;
        practical: number;
        total: number;
        highest: number;
        gpa: number;
        grade: string;
      };
    }[] = [];

    const processedIndices = new Set<number>();
    let slCounter = 0;

    coreReports.forEach((rep, idx) => {
      if (processedIndices.has(idx)) return;
      processedIndices.add(idx);

      const sub = rep.subject;
      const pairedCode =
        (sub as SubjectItem).pairedSubjectCode ||
        (sub as SubjectItem).combinedWithSubjectCode ||
        (sub as SubjectItem).combinedWithCode;

      slCounter += 1;
      rows.push({ type: 'single', sl: slCounter, report: rep });

      if (settings.showCombinedPaperTotal && pairedCode) {
        const pairIdx = coreReports.findIndex(
          (r, rIdx) => !processedIndices.has(rIdx) && getSubjectCode(r.subject) === pairedCode
        );
        if (pairIdx !== -1) {
          const nextRep = coreReports[pairIdx];
          processedIndices.add(pairIdx);
          slCounter += 1;
          rows.push({ type: 'single', sl: slCounter, report: nextRep });

          const totalMcq = Number(rep.scores.mcq || 0) + Number(nextRep.scores.mcq || 0);
          const totalCq = Number(rep.scores.cq || 0) + Number(nextRep.scores.cq || 0);
          const totalPrac = Number(rep.scores.practical || 0) + Number(nextRep.scores.practical || 0);
          const combinedTotal = rep.evaluation.total + nextRep.evaluation.total;
          const combinedHighest =
            (highestMarksMap[sub.id] || rep.evaluation.total) +
            (highestMarksMap[nextRep.subject.id] || nextRep.evaluation.total);
          const fullSum = (sub.fullMarks || 100) + (nextRep.subject.fullMarks || 100);
          const combinedPct = fullSum > 0 ? (combinedTotal / fullSum) * 100 : 0;
          const combinedPassed = Boolean(rep.evaluation.isPassed && nextRep.evaluation.isPassed);
          const matchedRule = combinedPassed
            ? gradingRules.find(
                (r) => Math.round(combinedPct) >= r.minMarks && Math.round(combinedPct) <= r.maxMarks
              )
            : undefined;

          const subNameBnResolved = resolveLocalizedSubjectName(sub, masterSubjects, true);
          const subNameEnResolved = resolveLocalizedSubjectName(sub, masterSubjects, false);
          rows.push({
            type: 'subtotal',
            subtotalData: {
              nameBn: `${subNameBnResolved
                .replace(/১ম পত্র|প্রথম পত্র|1st Paper/i, '')
                .trim()} (সম্মিলিত)`,
              nameEn: `${subNameEnResolved.replace(/1st Paper/i, '').trim()} (Combined)`,
              mcq: totalMcq,
              cq: totalCq,
              practical: totalPrac,
              total: combinedTotal,
              highest: combinedHighest,
              gpa: !combinedPassed ? 0.0 : matchedRule ? matchedRule.gpa : 1.0,
              grade: !combinedPassed ? 'F' : matchedRule ? matchedRule.grade : 'D'
            }
          });
        }
      }
    });

    return rows;
  }, [coreReports, settings.showCombinedPaperTotal, highestMarksMap, gradingRules, codeKey(coreReports)]);

  const studentRawResultMap = useMemo(() => {
    const map = new Map<string, ExamResultEntry>();
    (examResults || []).forEach((r) => {
      if (r.examId === exam.id && r.studentId === student.id && r.subjectId) {
        map.set(r.subjectId, r);
      }
    });
    return map;
  }, [examResults, exam.id, student.id]);

  const dynamicPolicyNote = useMemo(
    () => generateDynamicResultPolicyNote({ studentSummary, isBn }),
    [studentSummary, isBn]
  );

  const studentGroupLabel = isBn
    ? getBengaliGroup(groupName || student.group || student.groupId)
    : groupName || student.group || 'General';

  const displayYear = sessionName || exam.year || '2026';

  // Resolve customizable marksheet title (falls back cleanly to default)
  const resolvedMarksheetTitle = useMemo(() => {
    const customBn = (settings.customTitleBn || '').trim();
    const customEn = (settings.customTitleEn || '').trim();
    const yearDisplay = isBn ? toBengaliNumber(displayYear) : displayYear;

    if (isBn) {
      if (!customBn) return `ফলাফল বিবরণী — ${yearDisplay}`;
      return customBn.includes(yearDisplay) || customBn.includes(displayYear)
        ? customBn
        : `${customBn} — ${yearDisplay}`;
    }
    if (!customEn) return `Academic Transcript — ${yearDisplay}`;
    return customEn.includes(displayYear) ? customEn : `${customEn} — ${yearDisplay}`;
  }, [settings.customTitleBn, settings.customTitleEn, displayYear, isBn]);

  const qrValue = useMemo(
    () =>
      buildMarksheetQrPayload({
        mode: settings.qrContentMode || 'verify_link',
        origin: typeof window !== 'undefined' ? window.location.origin : '',
        institution,
        exam,
        className,
        sessionName: displayYear,
        student,
        studentSummary
      }),
    [settings.qrContentMode, institution, exam, className, displayYear, student, studentSummary]
  );

  const studentPhotoUrl =
    student.photo ||
    (student as unknown as Record<string, string>).photoUrl ||
    (student as unknown as Record<string, string>).studentPhoto ||
    (student as unknown as Record<string, string>).image;

  // Granular studio CSS tokens
  const marginPx = Math.round((settings.pageMarginMm ?? 12) * 2.2);
  const baseFontPx = settings.baseFontSizePx ?? 11.5;
  const headerTitlePx = settings.headerTitleSizePx ?? 20;
  const cellPadY = settings.rowPaddingY ?? 5;
  const sectionGapPx = settings.sectionGapPx ?? 10;
  const logoSizePx = settings.logoSizePx ?? 58;
  const photoW = settings.photoWidthPx ?? 58;
  const photoH = Math.round(photoW * 1.24);
  const sigGapPx = settings.signatureGapPx ?? 28;
  const qrSize = settings.qrSizePx ?? 68;

  // Strict A4 Inner Auto-Fit Engine: guarantees content NEVER elongates the A4 page beyond 1123px
  useLayoutEffect(() => {
    const el = innerFlowRef.current;
    if (!el) return;

    const recomputeFit = () => {
      const availableInnerHeight = A4_HEIGHT_PX - marginPx * 2 - 8;
      const naturalHeight = el.scrollHeight;
      if (naturalHeight > availableInnerHeight && naturalHeight > 0) {
        const nextScale = Math.max(0.68, Math.min(1, availableInnerHeight / naturalHeight));
        const rounded = Math.floor(nextScale * 1000) / 1000;
        setContentFitScale(rounded);
        onAutoFitChange?.(Math.round(rounded * 100));
      } else {
        setContentFitScale(1);
        onAutoFitChange?.(100);
      }
    };

    recomputeFit();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(recomputeFit);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [
    marginPx,
    baseFontPx,
    headerTitlePx,
    cellPadY,
    sectionGapPx,
    logoSizePx,
    photoW,
    sigGapPx,
    qrSize,
    settings.showLogo,
    settings.showStudentPhoto,
    settings.showGradingScale,
    settings.showBehaviorSection,
    settings.showPolicyNote,
    settings.showSignatures,
    settings.showCombinedPaperTotal,
    settings.qrPosition,
    coreSubjectRows.length,
    continuousReports.length,
    student.id,
    onAutoFitChange
  ]);

  const borderClasses =
    settings.borderStyle === 'navy'
      ? 'border-2 border-indigo-800'
      : settings.borderStyle === 'slate'
      ? 'border-2 border-slate-800'
      : settings.borderStyle === 'double'
      ? 'border-4 border-double border-slate-800'
      : settings.borderStyle === 'none'
      ? 'border border-slate-200'
      : 'border-2 border-emerald-700';

  const accentDividerClass =
    settings.borderStyle === 'navy'
      ? 'border-indigo-800'
      : settings.borderStyle === 'slate' || settings.borderStyle === 'double'
      ? 'border-slate-800'
      : 'border-emerald-700';

  const accentTitleColor =
    settings.borderStyle === 'navy'
      ? 'text-indigo-900'
      : settings.borderStyle === 'slate' || settings.borderStyle === 'double'
      ? 'text-slate-900'
      : 'text-emerald-800';

  const showQrInHeader = settings.qrPosition === 'header_right';
  const showQrInBehaviorRight = settings.qrPosition === 'behavior_right';
  const qrEcLevel = settings.qrContentMode === 'result_summary' ? 'M' : 'L';

  const cellStyle: React.CSSProperties = {
    paddingTop: `${cellPadY}px`,
    paddingBottom: `${cellPadY}px`,
    paddingLeft: '6px',
    paddingRight: '6px'
  };

  const innerAvailableHeight = A4_HEIGHT_PX - marginPx * 2 - 8;

  return (
    <div
      data-exact-sheet="true"
      className={`pdf-page-sheet bg-white rounded-xl ${borderClasses} text-slate-900 font-sans mx-auto relative overflow-hidden box-border`}
      style={{
        width: `${A4_WIDTH_PX}px`,
        height: `${A4_HEIGHT_PX}px`,
        minHeight: `${A4_HEIGHT_PX}px`,
        maxHeight: `${A4_HEIGHT_PX}px`,
        padding: `${marginPx}px`,
        fontSize: `${baseFontPx}px`,
        lineHeight: 1.35
      }}
    >
      <div
        ref={innerFlowRef}
        className="flex flex-col justify-between origin-top"
        style={{
          minHeight: `${innerAvailableHeight}px`,
          transform: contentFitScale < 1 ? `scale(${contentFitScale})` : undefined,
          transformOrigin: 'top center',
          width: contentFitScale < 1 ? `${(100 / contentFitScale).toFixed(2)}%` : '100%',
          marginLeft: contentFitScale < 1 ? `${-((100 / contentFitScale - 100) / 2).toFixed(2)}%` : undefined
        }}
      >
      <div style={{ display: 'flex', flexDirection: 'column', gap: `${sectionGapPx}px` }}>
        {/* 1. Institutional Header (Clean Logo without EIIN underneath) */}
        <div className={`flex items-center justify-between gap-3 pb-2.5 border-b-2 ${accentDividerClass}`}>
          {settings.showLogo ? (
            <div className="shrink-0 flex items-center justify-center" style={{ width: `${logoSizePx + 8}px` }}>
              {institution?.logoUrl || institution?.logo ? (
                <img
                  src={institution.logoUrl || institution.logo}
                  alt=""
                  style={{ width: `${logoSizePx}px`, height: `${logoSizePx}px` }}
                  className="object-contain"
                />
              ) : (
                <div
                  style={{ width: `${logoSizePx}px`, height: `${logoSizePx}px` }}
                  className="rounded-md bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700"
                >
                  <School className="w-7 h-7" />
                </div>
              )}
            </div>
          ) : (
            <div className="w-2 shrink-0" />
          )}

          <div className="flex-1 text-center space-y-0.5 px-1">
            <h1
              className={`font-bold tracking-tight leading-tight ${accentTitleColor}`}
              style={{ fontSize: `${headerTitlePx}px` }}
            >
              {isBn
                ? institution?.nameBn || institution?.name || ''
                : institution?.name || institution?.nameBn || ''}
            </h1>
            <p className="font-medium text-slate-700 leading-snug" style={{ fontSize: `${Math.max(10, baseFontPx - 0.5)}px` }}>
              {isBn
                ? institution?.addressBn || institution?.address || ''
                : institution?.address || institution?.addressBn || ''}
            </p>
            <div className="pt-0.5">
              <h2
                className="font-bold text-rose-700 inline-block border-b border-rose-300 pb-0.5"
                style={{ fontSize: `${Math.max(13, baseFontPx + 3)}px` }}
              >
                {resolvedMarksheetTitle}
              </h2>
            </div>
            <p className="font-semibold text-slate-700" style={{ fontSize: `${Math.max(10.5, baseFontPx)}px` }}>
              {isBn ? exam.nameBn || exam.name : exam.name}
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-2">
            {settings.showStudentPhoto && (
              <div
                data-keep-overflow="true"
                style={{ width: `${photoW}px`, height: `${photoH}px` }}
                className="border border-slate-400 rounded bg-slate-50 overflow-hidden flex flex-col items-center justify-center text-slate-400"
              >
                {studentPhotoUrl ? (
                  <img src={studentPhotoUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="flex flex-col items-center justify-center p-1 text-center">
                    <User className="w-5 h-5 text-slate-400" />
                    <span className="text-[8px] text-slate-400 font-bold">
                      {isBn ? 'ছবি' : 'Photo'}
                    </span>
                  </div>
                )}
              </div>
            )}

            {showQrInHeader && (
              <div className="p-1.5 border border-slate-300 rounded bg-white flex items-center justify-center">
                <QRCodeSVG value={qrValue} size={Math.min(qrSize, 68)} level={qrEcLevel} includeMargin={false} />
              </div>
            )}
          </div>
        </div>

        {/* 2. Student Biodata & Optional Grading Scale */}
        <div className="grid grid-cols-12 gap-3 pb-2 border-b border-slate-300 items-start">
          <div className={`${settings.showGradingScale ? 'col-span-8' : 'col-span-12'} space-y-1 text-slate-800`}>
            <div className="grid grid-cols-12 items-center">
              <span className="col-span-3 font-bold text-slate-700">{isBn ? 'নাম' : 'Name'}</span>
              <span className="col-span-1 text-center font-bold">:</span>
              <span
                className="col-span-8 font-bold text-slate-950"
                style={{ fontSize: `${baseFontPx + 1.5}px` }}
              >
                {isBn ? student.nameBn || student.name : student.name}
              </span>
            </div>

            <div className="grid grid-cols-12 items-center">
              <span className="col-span-3 font-bold text-slate-700">
                {isBn ? 'পিতার নাম' : "Father's Name"}
              </span>
              <span className="col-span-1 text-center font-bold">:</span>
              <span className="col-span-8 font-semibold">
                {isBn
                  ? student.fatherNameBn || student.fatherName || '—'
                  : student.fatherName || '—'}
              </span>
            </div>

            <div className="grid grid-cols-12 items-center">
              <span className="col-span-3 font-bold text-slate-700">
                {isBn ? 'মাতার নাম' : "Mother's Name"}
              </span>
              <span className="col-span-1 text-center font-bold">:</span>
              <span className="col-span-8 font-semibold">
                {isBn
                  ? student.motherNameBn || student.motherName || '—'
                  : student.motherName || '—'}
              </span>
            </div>

            <div className="grid grid-cols-12 items-center pt-1 border-t border-dashed border-slate-200">
              <div className="col-span-6 grid grid-cols-6">
                <span className="col-span-3 font-bold text-slate-700">{isBn ? 'শ্রেণি' : 'Class'}</span>
                <span className="col-span-1 text-center font-bold">:</span>
                <span className="col-span-2 font-bold text-slate-900">{className}</span>
              </div>
              <div className="col-span-6 grid grid-cols-6">
                <span className="col-span-3 font-bold text-slate-700">{isBn ? 'বিভাগ' : 'Group'}</span>
                <span className="col-span-1 text-center font-bold">:</span>
                <span className="col-span-2 font-bold text-slate-900">{studentGroupLabel}</span>
              </div>
            </div>

            <div className="grid grid-cols-12 items-center">
              <div className="col-span-6 grid grid-cols-6">
                <span className="col-span-3 font-bold text-slate-700">{isBn ? 'শাখা' : 'Section'}</span>
                <span className="col-span-1 text-center font-bold">:</span>
                <span className="col-span-2 font-bold text-slate-900">
                  {sectionName || student.section || (isBn ? 'সাধারণ' : 'General')}
                </span>
              </div>
              <div className="col-span-6 grid grid-cols-6">
                <span className="col-span-3 font-bold text-slate-700">{isBn ? 'রোল নং' : 'Roll'}</span>
                <span className="col-span-1 text-center font-bold">:</span>
                <span className="col-span-2 font-bold font-mono text-slate-950">
                  {isBn ? toBengaliNumber(student.roll || '—') : student.roll || '—'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-12 items-center">
              <div className="col-span-6 grid grid-cols-6">
                <span className="col-span-3 font-bold text-slate-700">{isBn ? 'শিক্ষাবর্ষ' : 'Session'}</span>
                <span className="col-span-1 text-center font-bold">:</span>
                <span className="col-span-2 font-mono font-bold text-slate-800">
                  {isBn ? toBengaliNumber(displayYear) : displayYear}
                </span>
              </div>
              <div className="col-span-6 grid grid-cols-6">
                <span className="col-span-3 font-bold text-slate-700">{isBn ? 'আইডি' : 'ID'}</span>
                <span className="col-span-1 text-center font-bold">:</span>
                <span className="col-span-2 font-mono font-semibold text-slate-700">
                  {student.studentId}
                </span>
              </div>
            </div>
          </div>

          {settings.showGradingScale && (
            <div className="col-span-4 border border-slate-700 rounded text-[9px] bg-slate-50/50 overflow-hidden">
              <table className="w-full text-center border-collapse">
                <thead>
                  <tr className="bg-slate-200 text-slate-900 font-bold border-b border-slate-700">
                    <th className="p-0.5 border-r border-slate-700">{isBn ? 'গ্রেড' : 'Grade'}</th>
                    <th className="p-0.5 border-r border-slate-700">{isBn ? 'নম্বর (%)' : 'Marks (%)'}</th>
                    <th className="p-0.5">{isBn ? 'পয়েন্ট' : 'GP'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300 font-mono text-slate-800">
                  {(gradingRules.length > 0 ? gradingRules : []).map((rule) => (
                    <tr
                      key={rule.id}
                      className={rule.grade === 'F' ? 'bg-rose-50 text-rose-700' : ''}
                    >
                      <td className="p-0.5 font-bold border-r border-slate-700">{rule.grade}</td>
                      <td className="p-0.5 border-r border-slate-700">
                        {rule.minMarks} - {rule.maxMarks}
                      </td>
                      <td className="p-0.5 font-bold">{rule.gpa.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 3A. Core & 4th Optional Subject Marks Table */}
        <table className="w-full border-collapse border border-slate-800 text-center">
          <thead>
            <tr className="bg-slate-100 text-slate-900 font-bold border-b border-slate-800">
              {settings.showSubjectCode && (
                <th className="border border-slate-800 w-16" style={cellStyle}>
                  {isBn ? 'কোড / ক্রম' : 'Code / Sl'}
                </th>
              )}
              <th className="border border-slate-800 text-left pl-2.5" style={cellStyle}>
                {isBn ? 'বিষয়' : 'Subject'}
              </th>
              <th className="border border-slate-800 w-14" style={cellStyle}>
                {isBn ? 'সৃজনশীল' : 'CQ'}
              </th>
              <th className="border border-slate-800 w-14" style={cellStyle}>
                {isBn ? 'বহুনির্বাচনী' : 'MCQ'}
              </th>
              <th className="border border-slate-800 w-14" style={cellStyle}>
                {isBn ? 'ব্যবহারিক' : 'Prac'}
              </th>
              <th className="border border-slate-800 w-16 bg-slate-200/50" style={cellStyle}>
                {isBn ? 'মোট নম্বর' : 'Total'}
              </th>
              {settings.showHighestMarks && (
                <th className="border border-slate-800 w-14 text-slate-700" style={cellStyle}>
                  {isBn ? 'সর্বোচ্চ' : 'Highest'}
                </th>
              )}
              <th className="border border-slate-800 w-14" style={cellStyle}>
                {isBn ? 'জিপি' : 'GP'}
              </th>
              <th className="border border-slate-800 w-14" style={cellStyle}>
                {isBn ? 'গ্রেড' : 'Grade'}
              </th>
            </tr>
          </thead>

          <tbody>
            {coreSubjectRows.map((item, idx) => {
              if (item.type === 'subtotal' && item.subtotalData) {
                const s = item.subtotalData;
                return (
                  <tr
                    key={`subtotal_${idx}`}
                    className="border-b-2 border-slate-800 font-bold bg-slate-100 text-slate-950"
                  >
                    {settings.showSubjectCode && (
                      <td className="border border-slate-800 text-slate-500" style={cellStyle}>
                        —
                      </td>
                    )}
                    <td className="border border-slate-800 text-left pl-4 font-bold" style={cellStyle}>
                      {isBn ? s.nameBn : s.nameEn}
                    </td>
                    <td className="border border-slate-800 font-mono" style={cellStyle}>
                      {s.cq > 0 ? (isBn ? toBengaliNumber(s.cq) : s.cq) : '—'}
                    </td>
                    <td className="border border-slate-800 font-mono" style={cellStyle}>
                      {s.mcq > 0 ? (isBn ? toBengaliNumber(s.mcq) : s.mcq) : '—'}
                    </td>
                    <td className="border border-slate-800 font-mono" style={cellStyle}>
                      {s.practical > 0 ? (isBn ? toBengaliNumber(s.practical) : s.practical) : '—'}
                    </td>
                    <td className="border border-slate-800 font-mono font-bold bg-slate-200/70" style={cellStyle}>
                      {isBn ? toBengaliNumber(s.total) : s.total}
                    </td>
                    {settings.showHighestMarks && (
                      <td className="border border-slate-800 font-mono text-slate-700" style={cellStyle}>
                        {isBn ? toBengaliNumber(s.highest) : s.highest}
                      </td>
                    )}
                    <td className="border border-slate-800 font-mono font-bold" style={cellStyle}>
                      {isBn ? toBengaliNumber(s.gpa.toFixed(2)) : s.gpa.toFixed(2)}
                    </td>
                    <td
                      className={`border border-slate-800 font-mono font-bold ${
                        s.grade === 'F' ? 'text-rose-700' : 'text-slate-900'
                      }`}
                      style={cellStyle}
                    >
                      {s.grade}
                    </td>
                  </tr>
                );
              }

              if (!item.report) return null;
              const rep = item.report;
              const sub = rep.subject;
              const code = getSubjectCode(sub);
              const scores = rep.scores;
              const evalRes = rep.evaluation;
              const highest = highestMarksMap[sub.id] || evalRes.total;
              const isOpt = isOptionalFourthSubject(sub);

              return (
                <tr key={sub.id} className="border-b border-slate-800 text-center">
                  {settings.showSubjectCode && (
                    <td className="border border-slate-800 font-mono text-slate-700" style={cellStyle}>
                      {code
                        ? isBn
                          ? toBengaliNumber(code)
                          : code
                        : isBn
                        ? toBengaliNumber(item.sl || idx + 1)
                        : item.sl || idx + 1}
                    </td>
                  )}
                  <td
                    className="border border-slate-800 text-left pl-2.5 font-semibold text-slate-900"
                    style={cellStyle}
                  >
                    <span>{resolveLocalizedSubjectName(sub, masterSubjects, isBn)}</span>
                    {isOpt && (
                      <span className="ml-1 text-[9.5px] text-amber-800 font-semibold">
                        ({isBn ? 'চতুর্থ বিষয়' : '4th Subject'})
                      </span>
                    )}
                  </td>
                  <td className="border border-slate-800 font-mono" style={cellStyle}>
                    {!sub.cqMarks
                      ? '—'
                      : rep.isAbsent
                      ? isBn ? 'অনু.' : 'A'
                      : rep.hasMarks && scores.cq !== null && scores.cq !== undefined
                      ? isBn ? toBengaliNumber(scores.cq) : scores.cq
                      : ''}
                  </td>
                  <td className="border border-slate-800 font-mono" style={cellStyle}>
                    {!sub.mcqMarks
                      ? '—'
                      : rep.isAbsent
                      ? isBn ? 'অনু.' : 'A'
                      : rep.hasMarks && scores.mcq !== null && scores.mcq !== undefined
                      ? isBn ? toBengaliNumber(scores.mcq) : scores.mcq
                      : ''}
                  </td>
                  <td className="border border-slate-800 font-mono" style={cellStyle}>
                    {!sub.practicalMarks
                      ? '—'
                      : rep.isAbsent
                      ? isBn ? 'অনু.' : 'A'
                      : rep.hasMarks && scores.practical !== null && scores.practical !== undefined
                      ? isBn ? toBengaliNumber(scores.practical) : scores.practical
                      : ''}
                  </td>
                  <td className="border border-slate-800 font-mono font-bold text-slate-950 bg-slate-50" style={cellStyle}>
                    {rep.isAbsent
                      ? isBn ? 'অনু.' : 'A'
                      : rep.hasMarks
                      ? isBn ? toBengaliNumber(evalRes.total) : evalRes.total
                      : ''}
                  </td>
                  {settings.showHighestMarks && (
                    <td className="border border-slate-800 font-mono text-slate-600" style={cellStyle}>
                      {isBn ? toBengaliNumber(highest) : highest}
                    </td>
                  )}
                  <td className="border border-slate-800 font-mono font-bold text-slate-900" style={cellStyle}>
                    {rep.hasMarks
                      ? isBn
                        ? toBengaliNumber(evalRes.gpa.toFixed(2))
                        : evalRes.gpa.toFixed(2)
                      : ''}
                  </td>
                  <td
                    className={`border border-slate-800 font-mono font-bold ${
                      evalRes.grade === 'F' ? 'text-rose-700' : 'text-slate-900'
                    }`}
                    style={cellStyle}
                  >
                    {rep.hasMarks ? evalRes.grade : ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* 3B. Separated Continuous Assessment Section (Larger, Center-Aligned Title) */}
        {continuousReports.length > 0 && (
          <div className="pt-1">
            <div
              className="font-bold text-slate-900 text-center mb-1.5"
              style={{ fontSize: `${Math.max(12.5, baseFontPx + 1.5)}px` }}
            >
              {isBn
                ? 'ধারাবাহিক মূল্যায়ন (সর্বমোট নম্বর ও জিপিএ বহির্ভূত)'
                : 'Continuous Assessment (Excluded from Total Marks & GPA)'}
            </div>
            <table className="w-full border-collapse border border-slate-800 text-center">
              <thead>
                <tr className="bg-amber-50/70 text-slate-900 font-bold border-b border-slate-800">
                  {settings.showSubjectCode && (
                    <th className="border border-slate-800 w-16" style={cellStyle}>
                      {isBn ? 'কোড / ক্রম' : 'Code / Sl'}
                    </th>
                  )}
                  <th className="border border-slate-800 text-left pl-2.5" style={cellStyle}>
                    {isBn ? 'ধারাবাহিক মূল্যায়ন বিষয়' : 'Continuous Assessment Subject'}
                  </th>
                  <th className="border border-slate-800 w-20" style={cellStyle}>
                    {isBn ? 'শ্রেণির কাজ (CW)' : 'Class Work (CW)'}
                  </th>
                  <th className="border border-slate-800 w-22" style={cellStyle}>
                    {isBn ? 'ব্যবহারিক (Prac)' : 'Practical (Prac)'}
                  </th>
                  <th className="border border-slate-800 w-22" style={cellStyle}>
                    {isBn ? 'শ্রেণি অভীক্ষা (CT)' : 'Class Test (CT)'}
                  </th>
                  <th className="border border-slate-800 w-14 bg-amber-100/50" style={cellStyle}>
                    {isBn ? 'মোট' : 'Total'}
                  </th>
                  {settings.showHighestMarks && (
                    <th className="border border-slate-800 w-14 text-slate-700" style={cellStyle}>
                      {isBn ? 'সর্বোচ্চ' : 'Highest'}
                    </th>
                  )}
                  <th className="border border-slate-800 w-14" style={cellStyle}>
                    {isBn ? 'জিপি' : 'GP'}
                  </th>
                  <th className="border border-slate-800 w-14" style={cellStyle}>
                    {isBn ? 'গ্রেড' : 'Grade'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {continuousReports.map((rep, cIdx) => {
                  const sub = rep.subject;
                  const code = getSubjectCode(sub);
                  const raw =
                    studentRawResultMap.get(sub.id) ||
                    (code ? studentRawResultMap.get(code) : undefined);
                  const ca = extractContinuousAssessmentBreakdown(rep, raw);
                  const highest = highestMarksMap[sub.id] || ca.total;

                  return (
                    <tr key={sub.id} className="border-b border-slate-800 text-center bg-amber-50/15">
                      {settings.showSubjectCode && (
                        <td className="border border-slate-800 font-mono text-slate-700" style={cellStyle}>
                          {code
                            ? isBn
                              ? toBengaliNumber(code)
                              : code
                            : isBn
                            ? toBengaliNumber(cIdx + 1)
                            : cIdx + 1}
                        </td>
                      )}
                      <td
                        className="border border-slate-800 text-left pl-2.5 font-semibold text-slate-900"
                        style={cellStyle}
                      >
                        {resolveLocalizedSubjectName(sub, masterSubjects, isBn)}
                      </td>
                      <td className="border border-slate-800 font-mono" style={cellStyle}>
                        {rep.isAbsent
                          ? isBn ? 'অনু.' : 'A'
                          : ca.hasMarks && ca.cw !== null
                          ? isBn ? toBengaliNumber(ca.cw) : ca.cw
                          : ''}
                      </td>
                      <td className="border border-slate-800 font-mono" style={cellStyle}>
                        {rep.isAbsent
                          ? isBn ? 'অনু.' : 'A'
                          : ca.hasMarks && ca.prac !== null
                          ? isBn ? toBengaliNumber(ca.prac) : ca.prac
                          : ''}
                      </td>
                      <td className="border border-slate-800 font-mono" style={cellStyle}>
                        {rep.isAbsent
                          ? isBn ? 'অনু.' : 'A'
                          : ca.hasMarks && ca.ct !== null
                          ? isBn ? toBengaliNumber(ca.ct) : ca.ct
                          : ''}
                      </td>
                      <td className="border border-slate-800 font-mono font-bold bg-amber-50/40" style={cellStyle}>
                        {rep.isAbsent
                          ? isBn ? 'অনু.' : 'A'
                          : ca.hasMarks
                          ? isBn ? toBengaliNumber(ca.total) : ca.total
                          : ''}
                      </td>
                      {settings.showHighestMarks && (
                        <td className="border border-slate-800 font-mono text-slate-600" style={cellStyle}>
                          {isBn ? toBengaliNumber(highest) : highest}
                        </td>
                      )}
                      <td className="border border-slate-800 font-mono font-bold" style={cellStyle}>
                        {ca.hasMarks ? (isBn ? toBengaliNumber(ca.gp) : ca.gp) : ''}
                      </td>
                      <td className="border border-slate-800 font-mono font-bold" style={cellStyle}>
                        {ca.hasMarks ? ca.grade : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 4. Dynamic Result Policy Note (Larger & Center-Aligned) */}
        {settings.showPolicyNote && dynamicPolicyNote && (
          <div className="border border-slate-400 bg-slate-50 px-3.5 py-2.5 rounded text-center text-slate-900">
            <p
              className="font-semibold leading-relaxed"
              style={{ fontSize: `${Math.max(11.5, baseFontPx + 0.5)}px` }}
            >
              {dynamicPolicyNote}
            </p>
          </div>
        )}

        {/* 5. Overall Result Summary */}
        <div className="grid grid-cols-4 gap-2 p-2.5 rounded-lg border-2 border-slate-800 bg-slate-50 text-center">
          <div>
            <div className="text-[10px] text-slate-600 font-bold">
              {isBn ? 'মোট প্রাপ্ত নম্বর' : 'Total Marks'}
            </div>
            <div className="text-sm font-bold font-mono text-slate-950 mt-0.5">
              {isBn
                ? `${toBengaliNumber(studentSummary.totalObtained)} / ${toBengaliNumber(
                    studentSummary.totalMaxMarks
                  )}`
                : `${studentSummary.totalObtained} / ${studentSummary.totalMaxMarks}`}
            </div>
          </div>

          <div>
            <div className="text-[10px] text-slate-600 font-bold">{isBn ? 'জিপিএ' : 'GPA'}</div>
            <div className="text-sm font-bold font-mono text-emerald-800 mt-0.5">
              {isBn ? toBengaliNumber(studentSummary.gpa.toFixed(2)) : studentSummary.gpa.toFixed(2)}
            </div>
          </div>

          <div>
            <div className="text-[10px] text-slate-600 font-bold">
              {isBn ? 'লেটার গ্রেড' : 'Grade'}
            </div>
            <div
              className={`text-sm font-bold font-mono mt-0.5 ${
                studentSummary.grade === 'F' ? 'text-rose-700' : 'text-slate-950'
              }`}
            >
              {studentSummary.grade}
            </div>
          </div>

          <div>
            <div className="text-[10px] text-slate-600 font-bold">
              {isBn ? 'মেধাক্রম ও ফলাফল' : 'Merit & Result'}
            </div>
            <div className="text-sm font-bold mt-0.5">
              {studentSummary.isPassed ? (
                <span className="text-indigo-900">
                  {isBn ? toBengaliRank(studentSummary.rank) : toEnglishRank(studentSummary.rank)} (
                  {isBn ? 'উত্তীর্ণ' : 'Passed'})
                </span>
              ) : (
                <span className="text-rose-700">
                  {studentSummary.rank > 0
                    ? `${isBn ? toBengaliRank(studentSummary.rank) : toEnglishRank(studentSummary.rank)} • `
                    : ''}
                  {formatStudentResultStatus(studentSummary, isBn)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 6. Behavior & Co-curricular Section + Default Right-Side QR Reflow (Caption-Free Scannable QR) */}
        {(settings.showBehaviorSection || showQrInBehaviorRight) && (
          <div className="flex items-stretch gap-2.5">
            {settings.showBehaviorSection && (
              <div className="flex-1 min-w-0 p-2.5 rounded border border-slate-700 text-[9.5px] space-y-1.5 bg-white">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="font-bold text-slate-900">
                    {isBn ? 'শিক্ষার্থীর আচরণ:' : 'Behavior:'}
                  </span>
                  {(isBn
                    ? ['অতি উত্তম', 'উত্তম', 'ভাল', 'অগ্রগতি প্রয়োজন']
                    : ['Excellent', 'Good', 'Satisfactory', 'Needs Improvement']
                  ).map((lbl) => (
                    <span key={lbl} className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 border border-slate-600 inline-block rounded-xs" />
                      {lbl}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="font-bold text-slate-900">
                    {isBn ? 'মূল্যবোধ ও শৃঙ্খলা:' : 'Values & Discipline:'}
                  </span>
                  {(isBn
                    ? ['অতি উত্তম', 'উত্তম', 'ভাল', 'অগ্রগতি প্রয়োজন']
                    : ['Excellent', 'Good', 'Satisfactory', 'Needs Improvement']
                  ).map((lbl) => (
                    <span key={lbl} className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 border border-slate-600 inline-block rounded-xs" />
                      {lbl}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-bold text-slate-900">
                      {isBn ? 'সহশিক্ষা:' : 'Co-curricular:'}
                    </span>
                    {(isBn
                      ? ['সাংস্কৃতিক', 'স্কাউট/গাইড', 'ক্রীড়া']
                      : ['Cultural', 'Scout/Guide', 'Sports']
                    ).map((lbl) => (
                      <span key={lbl} className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 border border-slate-600 inline-block rounded-xs" />
                        {lbl}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-slate-800">
                    <span>
                      {isBn ? 'উপস্থিত:' : 'Present:'}{' '}
                      <span className="inline-block w-10 border-b border-slate-700" />
                    </span>
                    <span>
                      {isBn ? 'অনুপস্থিত:' : 'Absent:'}{' '}
                      <span className="inline-block w-10 border-b border-slate-700" />
                    </span>
                  </div>
                </div>
              </div>
            )}

            {showQrInBehaviorRight && (
              <div
                className="shrink-0 p-2 rounded border border-slate-700 bg-white flex items-center justify-center"
                style={{ width: `${Math.max(82, qrSize + 18)}px` }}
              >
                <QRCodeSVG value={qrValue} size={qrSize} level={qrEcLevel} includeMargin={false} />
              </div>
            )}
          </div>
        )}
      </div>

      {/* 7. Official Signatures */}
      {settings.showSignatures && (
        <div
          className="mt-auto grid grid-cols-3 text-center text-xs font-bold text-slate-800 items-end"
          style={{ paddingTop: `${sigGapPx}px` }}
        >
          <div className="space-y-1">
            <div className="h-9" />
            <div className="w-36 border-t border-slate-800 mx-auto pt-1 text-[11px]">
              {isBn ? 'শ্রেণি শিক্ষকের স্বাক্ষর' : 'Class Teacher'}
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-9" />
            <div className="w-36 border-t border-slate-800 mx-auto pt-1 text-[11px]">
              {isBn ? 'অভিভাবকের স্বাক্ষর' : 'Guardian Signature'}
            </div>
          </div>

          <div className="flex flex-col items-center justify-end">
            <div className="h-9 flex items-end justify-center">
              {settings.showAutoSignature && principalSignatureUrl ? (
                <img
                  src={principalSignatureUrl}
                  alt=""
                  className="max-h-9 max-w-[130px] object-contain"
                />
              ) : null}
            </div>
            <div className="w-40 border-t border-slate-800 mx-auto pt-1">
              <div className="text-[11px] font-bold text-slate-900">
                {institution?.headmasterTitleBn && isBn
                  ? institution.headmasterTitleBn
                  : institution?.headmasterTitle ||
                    (isBn ? 'প্রধান শিক্ষক / অধ্যক্ষ' : 'Headmaster / Principal')}
              </div>
              {principalName && (
                <div className="text-[10px] font-medium text-slate-600">{principalName}</div>
              )}
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}

const SliderControl: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = 'px',
  onChange
}) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="font-semibold text-slate-700">{label}</span>
      <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded text-[10px]">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
    />
  </div>
);

export const StudentMarksheetCard: React.FC<StudentMarksheetCardProps> = ({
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
  initialStudentId,
  isBn
}) => {
  const {
    masterReligions,
    masterSubjects,
    academicGroups,
    staff,
    academicClasses,
    academicSections,
    examRankingPolicy,
    marksheetSettings: rawSettings,
    updateMarksheetSettings,
    resetMarksheetSettings
  } = useAppStore();

  // Persisted baseline merged defensively with defaults
  const persistedSettings = useMemo<MarksheetStudioSettings>(
    () => ({ ...defaultMarksheetSettings, ...(rawSettings || {}) }),
    [rawSettings]
  );

  // Local draft for live studio editing + explicit Save Layout Settings action
  const [draftSettings, setDraftSettings] = useState<MarksheetStudioSettings>(persistedSettings);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    setDraftSettings(persistedSettings);
  }, [persistedSettings]);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(draftSettings) !== JSON.stringify(persistedSettings),
    [draftSettings, persistedSettings]
  );

  const patchDraftSettings = (patch: Partial<MarksheetStudioSettings>) => {
    setDraftSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleSaveLayoutSettings = () => {
    updateMarksheetSettings(draftSettings);
    setJustSaved(true);
    toast.success(
      isBn ? 'মার্কশীট লেআউট সেটিংস সংরক্ষিত হয়েছে' : 'Marksheet layout settings saved'
    );
    setTimeout(() => setJustSaved(false), 2200);
  };

  const handleResetLayoutSettings = () => {
    resetMarksheetSettings();
    setDraftSettings({ ...defaultMarksheetSettings });
    toast.success(isBn ? 'ডিফল্ট লেআউট পুনরুদ্ধার হয়েছে' : 'Default layout restored');
  };

  const previewRef = useRef<HTMLDivElement>(null);
  const previewStageRef = useRef<HTMLDivElement>(null);
  const bulkRenderRef = useRef<HTMLDivElement>(null);

  const [reportLang, setReportLang, rptIsBn] = useReportLanguage(isBn);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    initialStudentId || students[0]?.id || ''
  );
  const [checkedStudentIds, setCheckedStudentIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [resultFilter, setResultFilter] = useState<'all' | 'passed' | 'failed' | 'a_plus'>('all');
  const [sortBy, setSortBy] = useState<'roll' | 'merit' | 'name'>('roll');
  const [showControls, setShowControls] = useState(true);
  const [controlTab, setControlTab] = useState<'elements' | 'layout' | 'design' | 'qr'>('layout');
  const [a4FitPct, setA4FitPct] = useState<number>(100);
  const [stageScale, setStageScale] = useState<number>(1);

  const [bulkExportIds, setBulkExportIds] = useState<string[] | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(
    null
  );

  // Measure preview stage width so the fixed 794x1123px A4 sheet always fits cleanly without clipping
  useEffect(() => {
    const stageEl = previewStageRef.current;
    if (!stageEl || typeof ResizeObserver === 'undefined') return;
    const updateScale = () => {
      const availW = Math.max(320, stageEl.clientWidth - 24);
      setStageScale(availW < A4_WIDTH_PX ? Math.max(0.42, availW / A4_WIDTH_PX) : 1);
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(stageEl);
    return () => ro.disconnect();
  }, [showControls]);

  const headTeacher = useMemo(() => {
    return (staff || []).find(
      (s) =>
        s.designationId === 'des_head_teacher' ||
        s.designation === 'Head Teacher' ||
        s.designation === 'Principal' ||
        s.designationBn === 'প্রধান শিক্ষক' ||
        s.designationBn === 'অধ্যক্ষ'
    );
  }, [staff]);

  const principalSignatureUrl = headTeacher?.signaturePhoto || institution?.headmasterSignature;
  const principalName = headTeacher
    ? isBn
      ? headTeacher.nameBn || headTeacher.name
      : headTeacher.name
    : institution?.headmasterName || '';

  const rollsMap = useMemo(() => {
    const map: Record<string, number> = {};
    students.forEach((st) => {
      map[st.id] = parseInt(st.roll || '999999', 10) || 999999;
    });
    return map;
  }, [students]);

  const summaries = useMemo(() => {
    return students.map((st) =>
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

  const activeRankingPolicy = exam.meritRankingPolicy || examRankingPolicy;

  const rankedStudents = useMemo(() => {
    return calculateClassMeritList(summaries, rollsMap, activeRankingPolicy);
  }, [summaries, rollsMap, activeRankingPolicy]);

  const localizedClassName = useMemo(
    () => resolveLocalizedClassName(className, academicClasses || [], rptIsBn),
    [className, academicClasses, rptIsBn]
  );
  const localizedGroupName = useMemo(
    () => (groupName ? resolveLocalizedGroupName(groupName, academicGroups || [], rptIsBn) : ''),
    [groupName, academicGroups, rptIsBn]
  );
  const localizedSectionName = useMemo(
    () => (sectionName ? resolveLocalizedSectionName(sectionName, academicSections || [], rptIsBn) : ''),
    [sectionName, academicSections, rptIsBn]
  );

  const summaryByStudentId = useMemo(() => {
    const map = new Map<string, (typeof rankedStudents)[0]>();
    rankedStudents.forEach((r) => map.set(r.studentId, r));
    return map;
  }, [rankedStudents]);

  const cohortQuickStats = useMemo(() => {
    let passed = 0;
    let failed = 0;
    let aPlus = 0;
    students.forEach((st) => {
      const sum = summaryByStudentId.get(st.id);
      if (sum?.isPassed) {
        passed += 1;
        if (sum.grade === 'A+') aPlus += 1;
      } else {
        failed += 1;
      }
    });
    const passRate = students.length > 0 ? Math.round((passed / students.length) * 100) : 0;
    return { total: students.length, passed, failed, aPlus, passRate };
  }, [students, summaryByStudentId]);

  const highestMarksMap = useMemo(() => {
    const map: Record<string, number> = {};
    subjects.forEach((sub) => {
      let maxScore = 0;
      const subCode = getSubjectCode(sub);
      examResults.forEach((r) => {
        if (r.examId === exam.id && (r.subjectId === sub.id || (subCode && r.subjectId === subCode))) {
          const hasSplit = r.cwMarksObtained !== undefined || r.ctMarksObtained !== undefined;
          const tot =
            r.totalMarksObtained ||
            (hasSplit
              ? (r.cqMarksObtained || 0) +
                (r.mcqMarksObtained || 0) +
                (r.practicalMarksObtained || 0) +
                (r.cwMarksObtained || 0) +
                (r.ctMarksObtained || 0)
              : (r.cqMarksObtained || 0) +
                (r.mcqMarksObtained || 0) +
                (r.practicalMarksObtained || 0) +
                (r.continuousMarksObtained || 0));
          if (tot > maxScore) maxScore = tot;
        }
      });
      map[sub.id] = maxScore;
    });
    return map;
  }, [subjects, examResults, exam.id]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = students.filter((st) => {
      const sum = summaryByStudentId.get(st.id);
      if (resultFilter === 'passed' && !sum?.isPassed) return false;
      if (resultFilter === 'failed' && sum?.isPassed) return false;
      if (resultFilter === 'a_plus' && sum?.grade !== 'A+') return false;

      if (!q) return true;
      return (
        (st.name || '').toLowerCase().includes(q) ||
        (st.nameBn || '').toLowerCase().includes(q) ||
        (st.fatherName || '').toLowerCase().includes(q) ||
        (st.fatherNameBn || '').toLowerCase().includes(q) ||
        String(st.mobile || st.guardianMobile || '').toLowerCase().includes(q) ||
        String(st.roll || '').toLowerCase().includes(q) ||
        String(st.studentId || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'merit') {
        const sA = summaryByStudentId.get(a.id);
        const sB = summaryByStudentId.get(b.id);
        if (sA?.isPassed !== sB?.isPassed) return sA?.isPassed ? -1 : 1;
        if ((sB?.gpa ?? 0) !== (sA?.gpa ?? 0)) return (sB?.gpa ?? 0) - (sA?.gpa ?? 0);
        return (sB?.totalObtained ?? 0) - (sA?.totalObtained ?? 0);
      }
      if (sortBy === 'name') {
        const nA = (isBn ? a.nameBn || a.name : a.name) || '';
        const nB = (isBn ? b.nameBn || b.name : b.name) || '';
        return nA.localeCompare(nB);
      }
      return (rollsMap[a.id] ?? 999999) - (rollsMap[b.id] ?? 999999);
    });
  }, [students, searchQuery, resultFilter, sortBy, summaryByStudentId, rollsMap, isBn]);

  const currentStudent =
    filteredStudents.find((s) => s.id === selectedStudentId) ||
    students.find((s) => s.id === selectedStudentId) ||
    filteredStudents[0] ||
    students[0];
  const currentSummary = currentStudent ? summaryByStudentId.get(currentStudent.id) : undefined;
  const currentIndexInFiltered = currentStudent
    ? filteredStudents.findIndex((s) => s.id === currentStudent.id)
    : -1;

  const handleStepStudent = (delta: -1 | 1) => {
    if (filteredStudents.length === 0) return;
    const baseIdx = currentIndexInFiltered >= 0 ? currentIndexInFiltered : 0;
    const nextIdx = (baseIdx + delta + filteredStudents.length) % filteredStudents.length;
    setSelectedStudentId(filteredStudents[nextIdx].id);
  };

  const toggleStudentCheck = (id: string) => {
    setCheckedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (checkedStudentIds.size === filteredStudents.length && filteredStudents.length > 0) {
      setCheckedStudentIds(new Set());
    } else {
      setCheckedStudentIds(new Set(filteredStudents.map((s) => s.id)));
    }
  };

  const selectPassedOnly = () => {
    const passedIds = filteredStudents
      .filter((st) => summaryByStudentId.get(st.id)?.isPassed)
      .map((st) => st.id);
    setCheckedStudentIds(new Set(passedIds));
  };

  const handleTestQrLink = () => {
    if (!currentStudent || !currentSummary) return;
    const url = buildMarksheetQrPayload({
      mode: 'verify_link',
      origin: typeof window !== 'undefined' ? window.location.origin : '',
      institution,
      exam,
      className,
      sessionName: sessionName || exam.year || '2026',
      student: currentStudent,
      studentSummary: currentSummary
    });
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadSinglePdf = async () => {
    if (!previewRef.current || !currentStudent || isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    setExportProgress({ current: 1, total: 1 });
    try {
      const safeRoll = currentStudent.roll || currentStudent.studentId || 'Student';
      const safeClass = (className || 'Class').replace(/\s+/g, '_');
      const fileName = `Marksheet_${safeClass}_Roll_${safeRoll}_${sessionName || exam.year || '2026'}.pdf`;
      await downloadExamReportPDF(previewRef.current, fileName, {
        orientation: 'portrait',
        format: 'a4',
        fitSinglePage: true
      });
    } catch (err) {
      console.error('Failed to download single Marksheet PDF:', err);
    } finally {
      setIsDownloadingPdf(false);
      setExportProgress(null);
    }
  };

  const handleDownloadBulkPdf = async (targetIds: string[], label: string) => {
    if (targetIds.length === 0 || isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    setBulkExportIds(targetIds);
    setExportProgress({ current: 1, total: targetIds.length });

    await new Promise((r) => setTimeout(r, 120));

    try {
      if (!bulkRenderRef.current) return;
      const safeClass = (className || 'Class').replace(/\s+/g, '_');
      const fileName = `Marksheets_${safeClass}_${label}_${sessionName || exam.year || '2026'}.pdf`;
      await downloadExamReportPDF(bulkRenderRef.current, fileName, {
        orientation: 'portrait',
        format: 'a4',
        onProgress: (current, total) => setExportProgress({ current, total })
      });
    } catch (err) {
      console.error('Failed to download bulk Marksheets PDF:', err);
    } finally {
      setBulkExportIds(null);
      setIsDownloadingPdf(false);
      setExportProgress(null);
    }
  };

  if (!currentStudent || !currentSummary) {
    return (
      <div className="px-4 sm:px-6">
        <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
          {isBn ? 'কোনো শিক্ষার্থী পাওয়া যায়নি' : 'No students found'}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5 px-4 sm:px-6 py-1">
      {/* Studio Top Command Bar */}
      <div className="bg-white dark:bg-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <Users className="w-4 h-4 text-emerald-600" />
          <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {isBn ? 'ফলাফল বিবরণী স্টুডিও' : 'Marksheet Studio'}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            ({isBn ? `${toBengaliNumber(students.length)} জন` : `${students.length} Students`})
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-700 dark:text-slate-300">
            <Lock className="w-2.5 h-2.5 text-emerald-600" />
            <span>
              {isBn
                ? `A4 ফিক্সড${a4FitPct < 100 ? ` • অটো-ফিট ${toBengaliNumber(a4FitPct)}%` : ''}`
                : `A4 Fixed${a4FitPct < 100 ? ` • Auto-fit ${a4FitPct}%` : ''}`}
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <ReportLanguageToggle value={reportLang} onChange={setReportLang} />
          {hasUnsavedChanges && (
            <button
              type="button"
              onClick={handleSaveLayoutSettings}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isBn ? 'লেআউট সংরক্ষণ' : 'Save Layout'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadSinglePdf}
            disabled={isDownloadingPdf}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {isDownloadingPdf && !bulkExportIds ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileDown className="w-3.5 h-3.5" />
            )}
            <span>{isBn ? 'একক পিডিএফ' : 'Single PDF'}</span>
          </button>

          {checkedStudentIds.size > 0 && (
            <button
              type="button"
              onClick={() =>
                handleDownloadBulkPdf(
                  Array.from(checkedStudentIds),
                  `Selected_${checkedStudentIds.size}`
                )
              }
              disabled={isDownloadingPdf}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {isDownloadingPdf && bulkExportIds ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>
                {isBn
                  ? `নির্বাচিত (${toBengaliNumber(checkedStudentIds.size)}) পিডিএফ`
                  : `Selected (${checkedStudentIds.size}) PDF`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleDownloadBulkPdf(students.map((s) => s.id), 'All_Class')}
            disabled={isDownloadingPdf}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {isDownloadingPdf && bulkExportIds ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>
                  {exportProgress ? `${exportProgress.current}/${exportProgress.total}` : '...'}
                </span>
              </>
            ) : (
              <>
                <FileDown className="w-3.5 h-3.5" />
                <span>{isBn ? 'সম্পূর্ণ শ্রেণির পিডিএফ' : 'Full Class PDF'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowControls(!showControls)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors cursor-pointer ${
              showControls
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{isBn ? 'লেআউট কন্ট্রোল' : 'Controls'}</span>
          </button>
        </div>
      </div>

      {/* 3-Pane Desktop Studio: Left = Smart Student Finder | Center = Strict A4 Preview | Right = Saved Layout Studio */}
      <div className="flex flex-col xl:flex-row gap-4 items-start">
        {/* 1. Left: Rich Smart Student Search & Filter Panel */}
        <div className="w-full xl:w-72 shrink-0 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[82vh] overflow-hidden print:hidden shadow-2xs">
          {/* Cohort Summary Strip + Quick Prev/Next Stepper */}
          <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <span className="text-emerald-700 dark:text-emerald-400">
                {isBn
                  ? `পাস ${toBengaliNumber(cohortQuickStats.passRate)}%`
                  : `Pass ${cohortQuickStats.passRate}%`}
              </span>
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span className="text-indigo-700 dark:text-indigo-400">
                A+: {isBn ? toBengaliNumber(cohortQuickStats.aPlus) : cohortQuickStats.aPlus}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleStepStudent(-1)}
                title={isBn ? 'পূর্ববর্তী শিক্ষার্থী' : 'Previous Student'}
                className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-mono text-slate-500 px-1 tabular-nums">
                {filteredStudents.length > 0
                  ? `${isBn ? toBengaliNumber(Math.max(1, currentIndexInFiltered + 1)) : Math.max(1, currentIndexInFiltered + 1)}/${isBn ? toBengaliNumber(filteredStudents.length) : filteredStudents.length}`
                  : '0/0'}
              </span>
              <button
                type="button"
                onClick={() => handleStepStudent(1)}
                title={isBn ? 'পরবর্তী শিক্ষার্থী' : 'Next Student'}
                className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Search + Status Filter Chips + Sort */}
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isBn ? 'নাম, রোল, আইডি বা পিতার নাম...' : 'Search name, roll, ID, father...'}
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-indigo-500 text-slate-900 dark:text-slate-100"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter Pills */}
            <div className="grid grid-cols-4 gap-1 text-[10px] font-semibold">
              {(
                [
                  { id: 'all', bn: 'সব', en: 'All', count: cohortQuickStats.total },
                  { id: 'passed', bn: 'পাস', en: 'Pass', count: cohortQuickStats.passed },
                  { id: 'failed', bn: 'ফেল', en: 'Fail', count: cohortQuickStats.failed },
                  { id: 'a_plus', bn: 'A+', en: 'A+', count: cohortQuickStats.aPlus }
                ] as const
              ).map((f) => {
                const active = resultFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setResultFilter(f.id)}
                    className={`py-1 px-1 rounded-md border text-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div>{isBn ? f.bn : f.en}</div>
                    <div className={`text-[9px] font-mono ${active ? 'text-indigo-100' : 'text-slate-400'}`}>
                      {isBn ? toBengaliNumber(f.count) : f.count}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Sort & Bulk Selection Controls */}
            <div className="flex items-center justify-between gap-2 text-[11px] pt-0.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-400 hover:text-indigo-900 cursor-pointer"
                >
                  {checkedStudentIds.size === filteredStudents.length && filteredStudents.length > 0 ? (
                    <CheckSquare className="w-3.5 h-3.5" />
                  ) : (
                    <Square className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {checkedStudentIds.size === filteredStudents.length && filteredStudents.length > 0
                      ? isBn
                        ? 'বাতিল'
                        : 'Clear'
                      : isBn
                      ? 'সব'
                      : 'All'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={selectPassedOnly}
                  className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {isBn ? 'শুধু পাস' : 'Pass only'}
                </button>
              </div>

              <div className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                <ArrowUpDown className="w-3 h-3 shrink-0" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'roll' | 'merit' | 'name')}
                  aria-label={isBn ? 'ক্রম' : 'Sort'}
                  className="bg-transparent font-semibold text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer"
                >
                  <option value="roll">{isBn ? 'রোল' : 'Roll'}</option>
                  <option value="merit">{isBn ? 'মেধাক্রম' : 'Merit'}</option>
                  <option value="name">{isBn ? 'নাম' : 'Name'}</option>
                </select>
              </div>
            </div>
          </div>

          {/* Rich Student Directory List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 custom-scrollbar">
            {filteredStudents.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-400">
                {isBn ? 'ফিল্টার অনুযায়ী কোনো শিক্ষার্থী নেই' : 'No matching students'}
              </div>
            ) : (
              filteredStudents.map((st) => {
                const sum = summaryByStudentId.get(st.id);
                const isActive = st.id === currentStudent.id;
                const isChecked = checkedStudentIds.has(st.id);
                return (
                  <div
                    key={st.id}
                    onClick={() => setSelectedStudentId(st.id)}
                    className={`px-3 py-2 flex items-center gap-2.5 cursor-pointer transition-colors text-xs ${
                      isActive
                        ? 'bg-indigo-50/90 dark:bg-indigo-950/50 border-l-2 border-indigo-600'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => toggleStudentCheck(st.id)}
                      aria-label={st.name}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {isBn ? st.nameBn || st.name : st.name}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 tabular-nums">
                        <span>
                          {isBn
                            ? `রোল: ${toBengaliNumber(st.roll || '—')}`
                            : `Roll: ${st.roll || '—'}`}
                        </span>
                        <span>•</span>
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                          GPA {sum ? (isBn ? toBengaliNumber(sum.gpa.toFixed(2)) : sum.gpa.toFixed(2)) : '0.00'}
                        </span>
                        {sum?.isPassed && (
                          <>
                            <span>•</span>
                            <span className="text-indigo-700 dark:text-indigo-400 font-semibold">
                              {isBn ? toBengaliRank(sum.rank) : `#${sum.rank}`}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 font-mono ${
                        sum?.grade === 'A+'
                          ? 'bg-emerald-100 text-emerald-800'
                          : sum?.isPassed
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {sum?.grade || '-'}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* 2. Center: Strict Fixed-A4 Live Marksheet Preview Stage */}
        <div
          ref={previewStageRef}
          className="flex-1 min-w-0 w-full flex justify-center overflow-hidden bg-slate-100/80 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3"
        >
          <div
            style={{
              width: `${Math.round(A4_WIDTH_PX * stageScale)}px`,
              height: `${Math.round(A4_HEIGHT_PX * stageScale)}px`,
              position: 'relative'
            }}
          >
            <div
              ref={previewRef}
              style={{
                width: `${A4_WIDTH_PX}px`,
                height: `${A4_HEIGHT_PX}px`,
                transform: stageScale < 1 ? `scale(${stageScale})` : undefined,
                transformOrigin: 'top left'
              }}
              className="shadow-md rounded-xl"
            >
              <MarksheetDocumentSheet
                student={currentStudent}
                studentSummary={currentSummary}
                institution={institution}
                exam={exam}
                className={localizedClassName}
                sectionName={localizedSectionName}
                groupName={localizedGroupName}
                sessionName={sessionName}
                gradingRules={gradingRules}
                examResults={examResults}
                highestMarksMap={highestMarksMap}
                masterSubjects={masterSubjects || []}
                masterReligions={masterReligions || []}
                settings={draftSettings}
                principalName={principalName}
                principalSignatureUrl={principalSignatureUrl}
                isBn={rptIsBn}
                onAutoFitChange={setA4FitPct}
              />
            </div>
          </div>
        </div>

        {/* 3. Right: Professional Tabbed Studio Layout Control Panel (With Explicit Save + Custom Title) */}
        {showControls && (
          <aside className="w-full xl:w-76 shrink-0 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden print:hidden xl:sticky xl:top-0 shadow-2xs">
            <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" />
                <span>{isBn ? 'লেআউট ও ডিজাইন কন্ট্রোল' : 'Layout Studio Controls'}</span>
              </span>
              <button
                type="button"
                onClick={handleResetLayoutSettings}
                title={isBn ? 'ডিফল্ট রিসেট' : 'Reset Defaults'}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isBn ? 'রিসেট' : 'Reset'}</span>
              </button>
            </div>

            {/* 4 Compact Icon Tabs */}
            <div className="grid grid-cols-4 gap-1 p-1.5 bg-slate-100/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px]">
              {(
                [
                  { id: 'layout', bn: 'লেআউট', en: 'Layout', icon: Type },
                  { id: 'design', bn: 'ডিজাইন', en: 'Design', icon: Palette },
                  { id: 'elements', bn: 'উপাদান', en: 'Items', icon: Layers },
                  { id: 'qr', bn: 'QR কোড', en: 'QR', icon: QrCode }
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = controlTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setControlTab(t.id)}
                    className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-400 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="truncate max-w-full">{isBn ? t.bn : t.en}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Tab Controls */}
            <div className="p-3.5 space-y-3.5 text-xs max-h-[60vh] overflow-y-auto custom-scrollbar">
              {controlTab === 'layout' && (
                <>
                  {/* Customizable Marksheet Title Control */}
                  <div className="space-y-1.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <label className="text-[11px] font-bold text-slate-800 dark:text-slate-200 block">
                      {isBn ? 'মার্কশীটের নাম / শিরোনাম' : 'Marksheet Title'}
                    </label>
                    <input
                      type="text"
                      value={isBn ? draftSettings.customTitleBn || '' : draftSettings.customTitleEn || ''}
                      onChange={(e) =>
                        patchDraftSettings(
                          isBn
                            ? { customTitleBn: e.target.value }
                            : { customTitleEn: e.target.value }
                        )
                      }
                      placeholder={
                        isBn ? 'যেমন: ফলাফল বিবরণী / প্রগতিপত্র' : 'e.g. Academic Transcript / Progress Report'
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                    />
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {(isBn
                        ? ['ফলাফল বিবরণী', 'একাডেমিক ট্রান্সক্রিপ্ট', 'প্রগতিপত্র', 'নম্বরপত্র']
                        : ['Academic Transcript', 'Progress Report', 'Marksheet', 'Result Sheet']
                      ).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            patchDraftSettings(
                              isBn ? { customTitleBn: preset } : { customTitleEn: preset }
                            )
                          }
                          className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 hover:text-indigo-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 cursor-pointer"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <SliderControl
                    label={isBn ? 'পেজ মার্জিন' : 'Page Margin'}
                    value={draftSettings.pageMarginMm}
                    min={6}
                    max={22}
                    step={1}
                    unit="mm"
                    onChange={(v) => patchDraftSettings({ pageMarginMm: v })}
                  />
                  <SliderControl
                    label={isBn ? 'মূল ফন্ট সাইজ' : 'Base Font Size'}
                    value={draftSettings.baseFontSizePx}
                    min={9.5}
                    max={14}
                    step={0.5}
                    unit="px"
                    onChange={(v) => patchDraftSettings({ baseFontSizePx: v })}
                  />
                  <SliderControl
                    label={isBn ? 'প্রতিষ্ঠানের নামের ফন্ট' : 'Header Title Size'}
                    value={draftSettings.headerTitleSizePx}
                    min={16}
                    max={26}
                    step={1}
                    unit="px"
                    onChange={(v) => patchDraftSettings({ headerTitleSizePx: v })}
                  />
                  <SliderControl
                    label={isBn ? 'টেবিল রো হাইট / প্যাডিং' : 'Row Height / Padding'}
                    value={draftSettings.rowPaddingY}
                    min={2}
                    max={10}
                    step={0.5}
                    unit="px"
                    onChange={(v) => patchDraftSettings({ rowPaddingY: v })}
                  />
                  <SliderControl
                    label={isBn ? 'সেকশন স্পেসিং' : 'Section Spacing'}
                    value={draftSettings.sectionGapPx}
                    min={4}
                    max={18}
                    step={1}
                    unit="px"
                    onChange={(v) => patchDraftSettings({ sectionGapPx: v })}
                  />
                  <SliderControl
                    label={isBn ? 'স্বাক্ষর ঘরের দূরত্ব' : 'Signature Top Gap'}
                    value={draftSettings.signatureGapPx}
                    min={12}
                    max={56}
                    step={2}
                    unit="px"
                    onChange={(v) => patchDraftSettings({ signatureGapPx: v })}
                  />
                </>
              )}

              {controlTab === 'design' && (
                <>
                  <SliderControl
                    label={isBn ? 'প্রতিষ্ঠানের লোগো সাইজ' : 'Logo Size'}
                    value={draftSettings.logoSizePx}
                    min={36}
                    max={88}
                    step={2}
                    unit="px"
                    onChange={(v) => patchDraftSettings({ logoSizePx: v })}
                  />
                  <SliderControl
                    label={isBn ? 'শিক্ষার্থীর ছবির প্রস্থ' : 'Student Photo Width'}
                    value={draftSettings.photoWidthPx}
                    min={44}
                    max={80}
                    step={2}
                    unit="px"
                    onChange={(v) => patchDraftSettings({ photoWidthPx: v })}
                  />

                  <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                      {isBn ? 'বর্ডার ও থিম স্টাইল' : 'Frame & Border Theme'}
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'emerald', bn: 'সবুজ ক্লাসিক', en: 'Emerald' },
                          { id: 'navy', bn: 'নেভি প্রফেশনাল', en: 'Navy Blue' },
                          { id: 'slate', bn: 'মনোক্রোম', en: 'Monochrome' },
                          { id: 'double', bn: 'ডাবল ফ্রেম', en: 'Double Frame' },
                          { id: 'none', bn: 'বর্ডারবিহীন', en: 'Minimal' }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patchDraftSettings({ borderStyle: opt.id })}
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                            draftSettings.borderStyle === opt.id
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {isBn ? opt.bn : opt.en}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {controlTab === 'elements' && (
                <div className="space-y-1.5">
                  {(
                    [
                      { key: 'showLogo', bn: 'প্রতিষ্ঠানের লোগো', en: 'Institution Logo' },
                      { key: 'showStudentPhoto', bn: 'শিক্ষার্থীর ছবি', en: 'Student Photo' },
                      { key: 'showGradingScale', bn: 'গ্রেডিং স্কেল ছক', en: 'Grading Scale' },
                      { key: 'showSubjectCode', bn: 'বিষয় কোড / ক্রম', en: 'Subject Code / Sl' },
                      { key: 'showHighestMarks', bn: 'সর্বোচ্চ নম্বর কলাম', en: 'Highest Marks' },
                      {
                        key: 'showCombinedPaperTotal',
                        bn: '১ম+২য় পত্র সম্মিলিত মোট',
                        en: 'Combined Paper Total'
                      },
                      { key: 'showPolicyNote', bn: 'ডায়নামিক বি.দ্র. নোট', en: 'Dynamic Policy Note' },
                      { key: 'showBehaviorSection', bn: 'আচরণ ও সহশিক্ষা ছক', en: 'Behavior Section' },
                      { key: 'showSignatures', bn: 'স্বাক্ষরের ঘর', en: 'Signature Block' },
                      { key: 'showAutoSignature', bn: 'স্বয়ংক্রিয় স্বাক্ষর', en: 'Auto Signature' }
                    ] as { key: keyof MarksheetStudioSettings; bn: string; en: string }[]
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 hover:bg-slate-100 cursor-pointer select-none"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {isBn ? item.bn : item.en}
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(draftSettings[item.key])}
                        onChange={(e) =>
                          patchDraftSettings({ [item.key]: e.target.checked })
                        }
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              )}

              {controlTab === 'qr' && (
                <div className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                      {isBn ? 'QR কোডের অবস্থান' : 'QR Code Position'}
                    </label>
                    <div className="grid grid-cols-1 gap-1.5">
                      {(
                        [
                          { id: 'behavior_right', bn: 'আচরণ সেকশনের ডানপাশে (ডিফল্ট)', en: 'Right of Behavior Section (Default)' },
                          { id: 'header_right', bn: 'উপরের হেডারের ডানপাশে', en: 'Top Header Right' },
                          { id: 'hidden', bn: 'QR কোড বন্ধ রাখুন', en: 'Hide QR Code' }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patchDraftSettings({ qrPosition: opt.id })}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-left border transition-colors cursor-pointer ${
                            draftSettings.qrPosition === opt.id
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {isBn ? opt.bn : opt.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                      {isBn ? 'QR কোড স্ক্যান করলে যা দেখাবে' : 'QR Code Content'}
                    </label>
                    <div className="grid grid-cols-1 gap-1.5">
                      {(
                        [
                          {
                            id: 'verify_link',
                            bn: 'অনলাইন ভেরিফাই লিংক',
                            en: 'Verification Portal Link',
                            descBn: 'স্ক্যান করলে ফলাফল যাচাই পাতায় ফলাফল খুলবে',
                            descEn: 'Opens verified result portal with embedded snapshot'
                          },
                          {
                            id: 'result_summary',
                            bn: 'রেজাল্ট সামারি (অফলাইন টেক্সট)',
                            en: 'Result Summary (Offline Text)',
                            descBn: 'ইন্টারনেট ছাড়াই নাম, রোল, নম্বর, GPA ও মেধাক্রম দেখাবে',
                            descEn: 'Displays name, roll, marks, GPA & merit directly'
                          }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patchDraftSettings({ qrContentMode: opt.id })}
                          className={`px-2.5 py-2 rounded-lg text-left border transition-colors cursor-pointer ${
                            draftSettings.qrContentMode === opt.id
                              ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-950 dark:text-indigo-100 border-indigo-500'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <div className="text-[11px] font-bold">{isBn ? opt.bn : opt.en}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {isBn ? opt.descBn : opt.descEn}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <SliderControl
                      label={isBn ? 'QR কোড সাইজ' : 'QR Code Size'}
                      value={draftSettings.qrSizePx}
                      min={48}
                      max={92}
                      step={2}
                      unit="px"
                      onChange={(v) => patchDraftSettings({ qrSizePx: v })}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleTestQrLink}
                    className="w-full py-2 px-3 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 text-indigo-800 dark:text-indigo-200 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isBn ? 'যাচাই পাতা প্রিভিউ করুন' : 'Open QR Verification Page'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Persistent Save Layout Settings Footer */}
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900 space-y-1.5">
              <button
                type="button"
                onClick={handleSaveLayoutSettings}
                className={`w-full py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  hasUnsavedChanges
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                    : justSaved
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-800 hover:bg-slate-900 text-white'
                }`}
              >
                {justSaved ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{isBn ? 'সেটিংস সংরক্ষিত' : 'Settings Saved'}</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {hasUnsavedChanges
                        ? isBn
                          ? 'লেআউট সেটিংস সংরক্ষণ করুন'
                          : 'Save Layout Settings'
                        : isBn
                        ? 'সেটিংস সংরক্ষিত আছে'
                        : 'Layout Settings Saved'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* Offscreen Bulk Render Container (Only mounted during Selected/Full-Class PDF export) */}
      {bulkExportIds && bulkExportIds.length > 0 && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            top: 0,
            left: '-99999px',
            width: `${A4_WIDTH_PX}px`,
            pointerEvents: 'none'
          }}
        >
          <div ref={bulkRenderRef}>
            {bulkExportIds.map((stId) => {
              const st = students.find((s) => s.id === stId);
              const sum = summaryByStudentId.get(stId);
              if (!st || !sum) return null;
              return (
                <MarksheetDocumentSheet
                  key={`bulk_${st.id}`}
                  student={st}
                  studentSummary={sum}
                  institution={institution}
                  exam={exam}
                  className={localizedClassName}
                  sectionName={localizedSectionName}
                  groupName={localizedGroupName}
                  sessionName={sessionName}
                  gradingRules={gradingRules}
                  examResults={examResults}
                  highestMarksMap={highestMarksMap}
                  masterSubjects={masterSubjects || []}
                  masterReligions={masterReligions || []}
                  settings={draftSettings}
                  principalName={principalName}
                  principalSignatureUrl={principalSignatureUrl}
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

export default StudentMarksheetCard;
