import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Wrench,
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import {
  formatConflictSummary,
  UnreconciledExamSubjectConflict
} from '../../utils/assessmentReconciliation';
import { CurriculumSubjectMapping, SubjectItem } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { toBengaliNumber } from '../../utils/bengaliUtils';

interface AssessmentConflictActionBarProps {
  examId: string;
  classId?: string;
  subjects: (SubjectItem | CurriculumSubjectMapping)[];
  conflicts: UnreconciledExamSubjectConflict[];
  isBn: boolean;
  onSelectSubject?: (subjectId: string) => void;
  onResolved?: (summary: {
    fixedSubjectCount: number;
    updatedRecordCount: number;
    clampedCount: number;
  }) => void;
}

export const AssessmentConflictActionBar: React.FC<AssessmentConflictActionBarProps> = ({
  examId,
  classId,
  subjects,
  conflicts,
  isBn,
  onSelectSubject,
  onResolved
}) => {
  const navigate = useNavigate();
  const { autoFixExamAssessmentConflicts } = useAppStore();

  const [isExpanded, setIsExpanded] = useState(true);
  const [confirmTarget, setConfirmTarget] = useState<{
    mode: 'all' | 'single';
    conflict?: UnreconciledExamSubjectConflict;
  } | null>(null);
  const [resolutionMessage, setResolutionMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const num = (n: number) => (isBn ? toBengaliNumber(n) : String(n));

  const handleOpenCurriculum = (conflict: UnreconciledExamSubjectConflict) => {
    const params = new URLSearchParams();
    if (classId) params.set('classId', classId);
    if (conflict.subjectCode) params.set('subjectCode', conflict.subjectCode);
    params.set('conflict', '1');
    navigate(`/academic/curriculum?${params.toString()}`);
  };

  const handleExecuteAutoFix = () => {
    if (!confirmTarget) return;
    const targetSubjectIds =
      confirmTarget.mode === 'single' && confirmTarget.conflict
        ? [confirmTarget.conflict.subjectId]
        : conflicts.map((c) => c.subjectId);

    const res = autoFixExamAssessmentConflicts({
      examId,
      subjects,
      targetSubjectIds,
      reason:
        confirmTarget.mode === 'single' && confirmTarget.conflict
          ? `Auto-fix ${confirmTarget.conflict.subjectName}`
          : `Auto-fix all (${targetSubjectIds.length} subjects)`
    });

    setConfirmTarget(null);

    if (!res.success) {
      setErrorMessage(res.error || (isBn ? 'অটো-ফিক্স সম্পন্ন করা যায়নি।' : 'Auto-fix failed.'));
      return;
    }

    setErrorMessage(null);
    setResolutionMessage(
      isBn
        ? `সফলভাবে সমাধান হয়েছে: ${num(res.fixedSubjectCount)}টি বিষয়ের ${num(res.updatedRecordCount)}টি নম্বর রেকর্ড সমন্বয় করা হয়েছে${
            res.clampedCount > 0 ? ` (${num(res.clampedCount)}টি পূর্ণমান সীমায় সামঞ্জস্য)` : ''
          }।`
        : `Resolved cleanly: reconciled ${res.updatedRecordCount} mark record(s) across ${res.fixedSubjectCount} subject(s)${
            res.clampedCount > 0 ? ` (${res.clampedCount} clamped to max marks)` : ''
          }.`
    );

    if (onResolved) {
      onResolved({
        fixedSubjectCount: res.fixedSubjectCount,
        updatedRecordCount: res.updatedRecordCount,
        clampedCount: res.clampedCount
      });
    }
  };

  if (conflicts.length === 0 && !resolutionMessage && !errorMessage) {
    return null;
  }

  return (
    <div className="shrink-0 space-y-2 print:hidden">
      {/* Resolution Confirmation Notice */}
      {resolutionMessage && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-emerald-950">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{resolutionMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setResolutionMessage(null)}
            className="p-0.5 rounded text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Error Notice */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-300 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-rose-950">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="p-0.5 rounded text-rose-700 hover:bg-rose-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Active Conflicts Panel */}
      {conflicts.length > 0 && (
        <div className="bg-amber-50/95 border border-amber-300 rounded-xl overflow-hidden text-xs text-amber-950">
          {/* Header Row */}
          <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsExpanded((v) => !v)}
              className="flex items-center gap-2 text-left font-bold text-amber-950 cursor-pointer"
            >
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {isBn
                  ? `অমীমাংসিত মূল্যায়ন কাঠামো শনাক্ত হয়েছে (${num(conflicts.length)}টি বিষয়)`
                  : `Assessment Mismatch Detected (${conflicts.length} subject${conflicts.length > 1 ? 's' : ''})`}
              </span>
              {isExpanded ? (
                <ChevronUp className="w-3.5 h-3.5 text-amber-700" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-amber-700" />
              )}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmTarget({ mode: 'all' })}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shadow-2xs transition-colors cursor-pointer"
              >
                <Wrench className="w-3 h-3" />
                <span>{isBn ? 'সবগুলো অটো-ফিক্স করুন' : 'Auto-Fix All'}</span>
              </button>
            </div>
          </div>

          {/* Per-Subject Actionable List */}
          {isExpanded && (
            <div className="border-t border-amber-200/80 bg-white/80 divide-y divide-amber-100">
              {conflicts.map((conflict) => {
                const subLabel = isBn ? conflict.subjectNameBn : conflict.subjectName;
                const issueText = formatConflictSummary(conflict, isBn);

                return (
                  <div
                    key={conflict.subjectId}
                    className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 hover:bg-amber-50/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {onSelectSubject ? (
                          <button
                            type="button"
                            onClick={() => onSelectSubject(conflict.subjectId)}
                            className="font-bold text-slate-900 hover:text-indigo-700 underline decoration-dotted underline-offset-2 cursor-pointer"
                            title={
                              isBn
                                ? 'এই বিষয়ের নম্বর এন্ট্রিতে যান'
                                : 'Jump to this subject in Mark Entry'
                            }
                          >
                            {subLabel}
                            {conflict.subjectCode ? ` (${conflict.subjectCode})` : ''}
                          </button>
                        ) : (
                          <span className="font-bold text-slate-900">
                            {subLabel}
                            {conflict.subjectCode ? ` (${conflict.subjectCode})` : ''}
                          </span>
                        )}
                        <span className="text-[11px] text-amber-900 font-medium">
                          — {issueText}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                          {isBn
                            ? `${num(conflict.affectedStudentCount)} জন শিক্ষার্থী`
                            : `${conflict.affectedStudentCount} student${conflict.affectedStudentCount > 1 ? 's' : ''}`}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onSelectSubject && (
                        <button
                          type="button"
                          onClick={() => onSelectSubject(conflict.subjectId)}
                          className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold cursor-pointer"
                        >
                          {isBn ? 'মার্ক দেখুন' : 'Inspect Marks'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenCurriculum(conflict)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{isBn ? 'কারিকুলাম' : 'Curriculum'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmTarget({ mode: 'single', conflict })}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold cursor-pointer"
                      >
                        <Wrench className="w-3 h-3" />
                        <span>{isBn ? 'অটো-ফিক্স' : 'Auto-Fix'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Auto-Fix Confirmation Modal */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-emerald-700 shrink-0" />
                <h4 className="text-sm font-bold text-slate-900">
                  {isBn ? 'অটো-ফিক্স নিশ্চিতকরণ' : 'Confirm Assessment Auto-Fix'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-emerald-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-slate-700 leading-relaxed">
                {confirmTarget.mode === 'single' && confirmTarget.conflict
                  ? isBn
                    ? `"${confirmTarget.conflict.subjectNameBn}" বিষয়ের ${num(confirmTarget.conflict.affectedStudentCount)} জন শিক্ষার্থীর অসামঞ্জস্যপূর্ণ নম্বর স্বয়ংক্রিয়ভাবে সমাধান করা হবে:`
                    : `Automatically reconcile conflicting marks for "${confirmTarget.conflict.subjectName}" (${confirmTarget.conflict.affectedStudentCount} student(s)):`
                  : isBn
                  ? `সকল ${num(conflicts.length)}টি বিষয়ের অসামঞ্জস্যপূর্ণ নম্বর স্বয়ংক্রিয়ভাবে সমাধান করা হবে:`
                  : `Automatically reconcile conflicting marks across all ${conflicts.length} subject(s):`}
              </p>

              <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <li>
                  {isBn
                    ? 'সক্রিয় কারিকুলাম কাঠামোর বাইরের অকার্যকর কম্পোনেন্টের নম্বর অপসারণ করা হবে।'
                    : 'Obsolete legacy components outside the active curriculum structure will be cleared.'}
                </li>
                <li>
                  {isBn
                    ? 'পূর্ণমান অতিক্রম করা নম্বর সর্বোচ্চ অনুমোদিত পূর্ণমানে সামঞ্জস্য করা হবে।'
                    : 'Marks exceeding configured max marks will be clamped to the allowed maximum.'}
                </li>
                <li>
                  {isBn
                    ? 'বৈধ নম্বর ও প্রকাশিত পরীক্ষা অক্ষুণ্ণ থাকবে এবং পূর্বের ডাটার রিকভারি স্ন্যাপশট সংরক্ষিত থাকবে।'
                    : 'Valid marks and published exams remain protected, with a recovery snapshot and audit log saved.'}
                </li>
              </ul>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="px-3.5 py-1.5 rounded-lg font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleExecuteAutoFix}
                className="px-4 py-1.5 rounded-lg font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-2xs cursor-pointer"
              >
                {isBn ? 'নিশ্চিত ও সমাধান করুন' : 'Confirm & Auto-Fix'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
