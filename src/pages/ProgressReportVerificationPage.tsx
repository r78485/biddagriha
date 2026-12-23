/**
 * Public & Authenticated Result Verification Page for Student Marksheet QR Codes.
 * Accessible via HashRouter: /#/verify/progress?id=...&term=...&roll=...&year=...&v=...
 *
 * Dual verification mode:
 * 1. Live institutional database lookup (when opened on the institution's ERP / LAN / web database),
 *    displaying the complete subject-wise marks breakdown and merit position.
 * 2. Portable QR snapshot decoding (when scanned on any external mobile device without local DB),
 *    displaying the verified official transcript summary embedded in the QR payload.
 */

import React, { useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  School,
  ArrowLeft,
  Search,
  CheckCircle2,
  XCircle,
  Printer
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  calculateStudentExamSummary,
  calculateClassMeritList,
  toBengaliRank
} from '../utils/examCalculations';
import {
  decodeMarksheetQrToken,
  isContinuousAssessmentSubject,
  sortSubjectsByDisplayOrder,
  sortSubjectReportsByDisplayOrder
} from '../utils/examReportUtils';
import { isClassMatch, isGroupMatch, isSessionMatch } from '../utils/academicRelations';
import { toBengaliNumber } from '../utils/bengaliUtils';
import { CurriculumSubjectMapping, SubjectItem } from '../types';

export const ProgressReportVerificationPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    language,
    institution,
    students,
    examTerms,
    examResults,
    curriculumMappings,
    masterSubjects,
    masterReligions,
    academicClasses,
    academicGroups,
    gradingRules
  } = useAppStore();

  const isBn = language === 'bn';

  const paramId = searchParams.get('id') || '';
  const paramTerm = searchParams.get('term') || '';
  const paramRoll = searchParams.get('roll') || '';
  const paramYear = searchParams.get('year') || '';
  const paramToken = searchParams.get('v') || '';

  const [manualQuery, setManualQuery] = useState(paramRoll || paramId);

  const decodedSnapshot = useMemo(() => decodeMarksheetQrToken(paramToken), [paramToken]);

  // Attempt live institutional DB verification
  const liveVerification = useMemo(() => {
    const cleanId = paramId.trim();
    const cleanRoll = paramRoll.trim();
    if (!cleanId && !cleanRoll) return null;

    const student = (students || []).find(
      (s) =>
        (cleanId && (s.id === cleanId || s.studentId === cleanId)) ||
        (cleanRoll &&
          String(s.roll || '').trim() === cleanRoll &&
          (!paramYear || isSessionMatch(s, paramYear)))
    );
    if (!student) return null;

    const exam =
      (examTerms || []).find((t) => t.id === paramTerm) ||
      (examTerms || []).find((t) =>
        (examResults || []).some((r) => r.studentId === student.id && r.examId === t.id)
      );
    if (!exam) return null;

    const studentClassLabel = student.class || '';
    const targetCurriculumId = exam.curriculumId || '';

    const matchedMappings = (curriculumMappings || []).filter((cm) => {
      if (targetCurriculumId && cm.curriculumId !== targetCurriculumId) return false;
      const matchCls = isClassMatch(
        { class: cm.className, classId: cm.classId },
        student.classId || studentClassLabel,
        academicClasses
      );
      const isCommon =
        (!cm.groupName || cm.groupName === 'General' || cm.groupName === 'সাধারণ' || cm.groupName === 'Common') &&
        (!cm.groupId || cm.groupId === 'grp_general');
      const matchGrp =
        isCommon ||
        !student.group ||
        isGroupMatch({ group: cm.groupName, groupId: cm.groupId }, student.groupId || student.group, academicGroups);
      return matchCls && matchGrp;
    });

    const subjects = sortSubjectsByDisplayOrder(
      matchedMappings.map((cm) => ({
        ...cm,
        code: cm.subjectCode,
        continuousMarks: cm.continuousMarks || cm.caMarks
      })) as (SubjectItem | CurriculumSubjectMapping)[],
      masterSubjects || []
    );

    const hasAnyStudentResult = (examResults || []).some(
      (r) => r.examId === exam.id && r.studentId === student.id
    );
    if (!hasAnyStudentResult || subjects.length === 0) return null;

    const cohortStudents = (students || []).filter(
      (st) =>
        isClassMatch(st, student.classId || studentClassLabel, academicClasses) &&
        (!paramYear || isSessionMatch(st, paramYear))
    );
    const rollsMap: Record<string, number> = {};
    cohortStudents.forEach((st) => {
      rollsMap[st.id] = parseInt(st.roll || '999999', 10) || 999999;
    });

    const summaries = cohortStudents.map((st) =>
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
    const ranked = calculateClassMeritList(summaries, rollsMap);
    const matchedSummary = ranked.find((r) => r.studentId === student.id);
    if (!matchedSummary) return null;

    const orderedReports = sortSubjectReportsByDisplayOrder(
      matchedSummary.subjectReports,
      masterSubjects || []
    );

    return {
      student,
      exam,
      summary: matchedSummary,
      coreReports: orderedReports.filter((r) => !isContinuousAssessmentSubject(r.subject)),
      caReports: orderedReports.filter((r) => isContinuousAssessmentSubject(r.subject))
    };
  }, [
    paramId,
    paramRoll,
    paramTerm,
    paramYear,
    students,
    examTerms,
    examResults,
    curriculumMappings,
    masterSubjects,
    masterReligions,
    academicClasses,
    academicGroups,
    gradingRules
  ]);

  const handleManualLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const q = manualQuery.trim();
    if (!q) return;
    setSearchParams({
      id: q,
      roll: q,
      ...(paramTerm ? { term: paramTerm } : {}),
      ...(paramYear ? { year: paramYear } : {})
    });
  };

  const isVerified = Boolean(liveVerification || decodedSnapshot);

  const instDisplayName =
    (liveVerification
      ? isBn
        ? institution?.nameBn || institution?.name
        : institution?.name || institution?.nameBn
      : decodedSnapshot?.i || institution?.nameBn || institution?.name) ||
    (isBn ? 'বিদ্যাগৃহ ফলাফল যাচাই পোর্টাল' : 'Biddyagriho Result Verification');

  const instEiin = liveVerification ? institution?.eiin : decodedSnapshot?.eiin || institution?.eiin;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 print:hidden">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {institution?.logoUrl || institution?.logo ? (
              <img
                src={institution.logoUrl || institution.logo}
                alt=""
                className="w-9 h-9 object-contain rounded-lg border border-slate-200 p-0.5 bg-white shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <School className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {instDisplayName}
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                {isBn ? 'অফিসিয়াল ফলাফল বিবরণী যাচাই পোর্টাল' : 'Official Academic Transcript Verification'}
                {instEiin ? ` • EIIN: ${instEiin}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isVerified && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isBn ? 'প্রিন্ট' : 'Print'}</span>
              </button>
            )}
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isBn ? 'অ্যাপে ফিরুন' : 'Back to App'}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 flex-1 space-y-5">
        {/* Manual Lookup Bar */}
        <form
          onSubmit={handleManualLookup}
          className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-2.5 print:hidden"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={manualQuery}
              onChange={(e) => setManualQuery(e.target.value)}
              placeholder={
                isBn
                  ? 'শিক্ষার্থীর আইডি বা রোল নম্বর দিয়ে যাচাই করুন...'
                  : 'Verify by Student ID or Roll number...'
              }
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-900 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            {isBn ? 'যাচাই করুন' : 'Verify Result'}
          </button>
        </form>

        {isVerified ? (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            {/* Verification Status Banner */}
            <div className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-emerald-950">
                    {isBn ? 'ফলাফল বিবরণী যাচাইকৃত ও বৈধ' : 'Verified Official Academic Result'}
                  </div>
                  <div className="text-[11px] text-emerald-800">
                    {liveVerification
                      ? isBn
                        ? 'প্রতিষ্ঠানের ডাটাবেজ থেকে সরাসরি যাচাইকৃত'
                        : 'Verified directly against institutional database'
                      : isBn
                      ? 'ডিজিটাল QR স্ন্যাপশট থেকে যাচাইকৃত'
                      : 'Verified via embedded digital QR snapshot'}
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-bold">
                {isBn ? 'বৈধ / VERIFIED' : 'VERIFIED'}
              </span>
            </div>

            {/* Verified Student & Exam Metadata */}
            <div className="p-5 space-y-5">
              <div className="text-center border-b border-slate-200 pb-4">
                <h2 className="text-lg font-bold text-slate-900">{instDisplayName}</h2>
                <p className="text-xs font-semibold text-indigo-700 mt-0.5">
                  {liveVerification
                    ? isBn
                      ? liveVerification.exam.nameBn || liveVerification.exam.name
                      : liveVerification.exam.name
                    : decodedSnapshot?.e}
                  {' — '}
                  {isBn
                    ? toBengaliNumber(paramYear || decodedSnapshot?.y || liveVerification?.exam.year || '')
                    : paramYear || decodedSnapshot?.y || liveVerification?.exam.year || ''}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                  <div className="text-[10px] font-semibold text-slate-500">
                    {isBn ? 'শিক্ষার্থীর নাম' : 'Student Name'}
                  </div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {liveVerification
                      ? isBn
                        ? liveVerification.student.nameBn || liveVerification.student.name
                        : liveVerification.student.name
                      : decodedSnapshot?.n}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                  <div className="text-[10px] font-semibold text-slate-500">
                    {isBn ? 'শ্রেণি' : 'Class'}
                  </div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {liveVerification ? liveVerification.student.class : decodedSnapshot?.c}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                  <div className="text-[10px] font-semibold text-slate-500">
                    {isBn ? 'রোল নম্বর' : 'Roll No'}
                  </div>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    {isBn
                      ? toBengaliNumber(liveVerification?.student.roll || decodedSnapshot?.r || '—')
                      : liveVerification?.student.roll || decodedSnapshot?.r || '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                  <div className="text-[10px] font-semibold text-slate-500">
                    {isBn ? 'শিক্ষার্থী আইডি' : 'Student ID'}
                  </div>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    {liveVerification?.student.studentId || decodedSnapshot?.s || '—'}
                  </div>
                </div>
              </div>

              {/* Overall Result Strip */}
              {(() => {
                const totalObtained = liveVerification
                  ? liveVerification.summary.totalObtained
                  : decodedSnapshot?.t ?? 0;
                const totalMax = liveVerification
                  ? liveVerification.summary.totalMaxMarks
                  : decodedSnapshot?.m ?? 0;
                const gpaStr = liveVerification
                  ? liveVerification.summary.gpa.toFixed(2)
                  : decodedSnapshot?.g ?? '0.00';
                const gradeStr = liveVerification
                  ? liveVerification.summary.grade
                  : decodedSnapshot?.gr ?? '-';
                const passed = liveVerification
                  ? liveVerification.summary.isPassed
                  : decodedSnapshot?.p === 1;
                const rank = liveVerification ? liveVerification.summary.rank : decodedSnapshot?.rk;

                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="p-3 rounded-lg border border-slate-200 bg-white">
                      <div className="text-[10px] font-semibold text-slate-500">
                        {isBn ? 'মোট প্রাপ্ত নম্বর' : 'Total Marks'}
                      </div>
                      <div className="text-base font-bold font-mono text-slate-900 mt-0.5">
                        {isBn
                          ? `${toBengaliNumber(totalObtained)} / ${toBengaliNumber(totalMax)}`
                          : `${totalObtained} / ${totalMax}`}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg border border-slate-200 bg-white">
                      <div className="text-[10px] font-semibold text-slate-500">
                        {isBn ? 'জিপিএ' : 'GPA'}
                      </div>
                      <div className="text-base font-bold font-mono text-emerald-700 mt-0.5">
                        {isBn ? toBengaliNumber(gpaStr) : gpaStr}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg border border-slate-200 bg-white">
                      <div className="text-[10px] font-semibold text-slate-500">
                        {isBn ? 'লেটার গ্রেড' : 'Grade'}
                      </div>
                      <div
                        className={`text-base font-bold font-mono mt-0.5 ${
                          gradeStr === 'F' ? 'text-rose-700' : 'text-slate-900'
                        }`}
                      >
                        {gradeStr}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg border border-slate-200 bg-white">
                      <div className="text-[10px] font-semibold text-slate-500">
                        {isBn ? 'ফলাফল ও মেধাক্রম' : 'Result & Merit'}
                      </div>
                      <div className="text-sm font-bold mt-1 flex items-center justify-center gap-1">
                        {passed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" />
                            {rank
                              ? `${isBn ? toBengaliRank(rank) : `#${rank}`} (${isBn ? 'উত্তীর্ণ' : 'Pass'})`
                              : isBn
                              ? 'উত্তীর্ণ'
                              : 'Passed'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700">
                            <XCircle className="w-4 h-4" />
                            {isBn ? 'অনুত্তীর্ণ' : 'Failed'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Subject-wise Breakdown when live DB matches */}
              {liveVerification && liveVerification.coreReports.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse border border-slate-300 text-center">
                    <thead>
                      <tr className="bg-slate-100 text-slate-800 font-bold">
                        <th className="border border-slate-300 px-2.5 py-2 text-left">
                          {isBn ? 'বিষয়' : 'Subject'}
                        </th>
                        <th className="border border-slate-300 px-2 py-2">{isBn ? 'মোট নম্বর' : 'Marks'}</th>
                        <th className="border border-slate-300 px-2 py-2">{isBn ? 'জিপি' : 'GP'}</th>
                        <th className="border border-slate-300 px-2 py-2">{isBn ? 'গ্রেড' : 'Grade'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {liveVerification.coreReports.map((rep) => (
                        <tr key={rep.subject.id} className="border-b border-slate-200">
                          <td className="border border-slate-300 px-2.5 py-1.5 text-left font-semibold">
                            {isBn ? rep.subject.nameBn || rep.subject.name : rep.subject.name}
                          </td>
                          <td className="border border-slate-300 px-2 py-1.5 font-mono font-bold">
                            {rep.hasMarks
                              ? isBn
                                ? toBengaliNumber(rep.evaluation.total)
                                : rep.evaluation.total
                              : '—'}
                          </td>
                          <td className="border border-slate-300 px-2 py-1.5 font-mono">
                            {rep.hasMarks
                              ? isBn
                                ? toBengaliNumber(rep.evaluation.gpa.toFixed(2))
                                : rep.evaluation.gpa.toFixed(2)
                              : '—'}
                          </td>
                          <td
                            className={`border border-slate-300 px-2 py-1.5 font-mono font-bold ${
                              rep.evaluation.grade === 'F' ? 'text-rose-700' : 'text-slate-900'
                            }`}
                          >
                            {rep.hasMarks ? rep.evaluation.grade : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-2">
            <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto" />
            <h2 className="text-base font-bold text-slate-900">
              {isBn ? 'ফলাফলের তথ্য পাওয়া যায়নি' : 'Result Record Not Found'}
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {isBn
                ? 'সঠিক QR কোড স্ক্যান করুন অথবা শিক্ষার্থীর রোল/আইডি নম্বর দিয়ে পুনরায় অনুসন্ধান করুন।'
                : 'Scan a valid marksheet QR code or search using the student roll or ID above.'}
            </p>
          </div>
        )}
      </main>
    </div>
  );
};

export default ProgressReportVerificationPage;
