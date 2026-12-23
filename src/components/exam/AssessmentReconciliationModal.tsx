import React, { useState, useMemo } from 'react';
import { AlertTriangle, ShieldAlert, ArrowRight, CheckCircle2, Trash2, RefreshCw, Lock, X } from 'lucide-react';
import {
  AssessmentComponentKey,
  AssessmentReconciliationReport,
  ComponentMigrationMap,
  ReconciliationStrategy
} from '../../utils/assessmentReconciliation';
import { toBengaliNumber } from '../../utils/bengaliUtils';

interface AssessmentReconciliationModalProps {
  isOpen: boolean;
  isBn: boolean;
  subjectLabel: string;
  className: string;
  report: AssessmentReconciliationReport;
  onConfirm: (payload: {
    strategy: ReconciliationStrategy;
    componentMap: ComponentMigrationMap;
    includePublished: boolean;
  }) => void;
  onCancel: () => void;
}

const COMPONENT_LABELS: Record<AssessmentComponentKey, { bn: string; en: string }> = {
  cq: { bn: 'সৃজনশীল (CQ)', en: 'Creative (CQ)' },
  mcq: { bn: 'বহুনির্বাচনী (MCQ)', en: 'MCQ' },
  practical: { bn: 'ব্যবহারিক (Prac)', en: 'Practical (Prac)' },
  continuous: { bn: 'ধারাবাহিক (CA)', en: 'Continuous (CA)' },
  cw: { bn: 'শ্রেণির কাজ (CW)', en: 'Class Work (CW)' },
  ct: { bn: 'শ্রেণি অভীক্ষা (CT)', en: 'Class Test (CT)' }
};

export const AssessmentReconciliationModal: React.FC<AssessmentReconciliationModalProps> = ({
  isOpen,
  isBn,
  subjectLabel,
  className,
  report,
  onConfirm,
  onCancel
}) => {
  const [strategy, setStrategy] = useState<ReconciliationStrategy>(
    report.removedComponents.length > 0 ? 'clear_obsolete' : 'keep_untouched'
  );
  const [componentMap, setComponentMap] = useState<ComponentMigrationMap>(() => {
    const init: ComponentMigrationMap = {};
    report.removedComponents.forEach((k) => {
      init[k] = 'discard';
    });
    return init;
  });

  const activeNewComponents = useMemo(() => {
    return (Object.keys(report.newSchema.components) as AssessmentComponentKey[]).filter(
      (k) => (report.newSchema.components[k] ?? 0) > 0
    );
  }, [report.newSchema.components]);

  if (!isOpen) return null;

  const formatNum = (n: number) => (isBn ? toBengaliNumber(n) : String(n));
  const labelFor = (k: AssessmentComponentKey) => (isBn ? COMPONENT_LABELS[k].bn : COMPONENT_LABELS[k].en);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {isBn
                  ? 'মূল্যায়ন কাঠামো পরিবর্তন ও পূর্বের নম্বর সমন্বয় (Assessment Reconciliation)'
                  : 'Assessment Structure Change & Marks Reconciliation'}
              </h3>
              <p className="text-[11px] text-slate-600">
                {className} • {subjectLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-amber-100 hover:text-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Schema Diff Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 uppercase mb-1.5">
                {isBn ? 'পূর্ববর্তী মূল্যায়ন কাঠামো' : 'Previous Assessment Structure'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(report.oldSchema.components) as AssessmentComponentKey[]).map((k) => (
                  <span
                    key={k}
                    className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                      report.removedComponents.includes(k)
                        ? 'bg-rose-100 text-rose-800 line-through'
                        : 'bg-slate-200/80 text-slate-800'
                    }`}
                  >
                    {labelFor(k)}: {formatNum(report.oldSchema.components[k] || 0)}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <div className="text-[11px] font-bold text-emerald-700 uppercase mb-1.5">
                {isBn ? 'নতুন মূল্যায়ন কাঠামো' : 'New Assessment Structure'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeNewComponents.map((k) => (
                  <span
                    key={k}
                    className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                      report.addedComponents.includes(k)
                        ? 'bg-emerald-600 text-white'
                        : 'bg-emerald-100 text-emerald-900'
                    }`}
                  >
                    {labelFor(k)}: {formatNum(report.newSchema.components[k] || 0)}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Affected Exams Impact */}
          <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900">
                {isBn
                  ? `প্রভাবিত পরীক্ষা ও নম্বর এন্ট্রি (${formatNum(report.totalAffectedResults)}টি রেকর্ড)`
                  : `Affected Exams & Mark Entries (${report.totalAffectedResults} records)`}
              </span>
              {report.hasPublishedExamImpact && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800">
                  <Lock className="w-3 h-3" />
                  {isBn ? 'প্রকাশিত পরীক্ষা সুরক্ষিত থাকবে' : 'Published Exams Protected'}
                </span>
              )}
            </div>

            <div className="divide-y divide-slate-100">
              {report.affectedExams.map((ex) => (
                <div key={ex.examId} className="py-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-slate-800 truncate">
                      {isBn ? ex.examNameBn : ex.examName}
                    </span>
                    {ex.isPublished && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                        {isBn ? 'প্রকাশিত (অপরিবর্তিত)' : 'Published (Locked)'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-600 shrink-0">
                    {isBn
                      ? `${formatNum(ex.affectedStudentCount)} জন শিক্ষার্থী`
                      : `${ex.affectedStudentCount} students`}
                    {ex.obsoleteComponentsWithData.length > 0 && (
                      <span className="ml-1.5 text-rose-600 font-semibold">
                        ({ex.obsoleteComponentsWithData.map((k) => k.toUpperCase()).join(', ')})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Strategy Selection */}
          <div className="space-y-2">
            <div className="font-bold text-slate-900">
              {isBn ? 'পূর্ববর্তী নম্বর কীভাবে সমন্বয় করবেন?' : 'How should existing marks be reconciled?'}
            </div>

            {/* Option 1: Clear Obsolete */}
            <label
              className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                strategy === 'clear_obsolete'
                  ? 'border-emerald-600 bg-emerald-50/50'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <input
                type="radio"
                name="recon_strategy"
                checked={strategy === 'clear_obsolete'}
                onChange={() => setStrategy('clear_obsolete')}
                className="mt-0.5 accent-emerald-600"
              />
              <div className="flex-1">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  {isBn
                    ? 'অকার্যকর পুরোনো কম্পোনেন্ট বাদ দিন ও সক্রিয় নম্বর অক্ষুণ্ণ রাখুন (প্রস্তাবিত)'
                    : 'Clear obsolete legacy components & keep valid active marks (Recommended)'}
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {isBn
                    ? 'বাদ পড়া কম্পোনেন্টের (যেমন পুরোনো MCQ) নম্বর মুছে ফেলা হবে এবং নতুন কাঠামোর পূর্ণমানের সীমা অনুযায়ী বৈধ নম্বর সংরক্ষিত থাকবে।'
                    : 'Removes marks from removed components (e.g. legacy MCQ), clamps values exceeding new max marks, and keeps valid components intact.'}
                </p>
              </div>
            </label>

            {/* Option 2: Map & Merge */}
            {report.removedComponents.length > 0 && activeNewComponents.length > 0 && (
              <label
                className={`block p-3 rounded-xl border cursor-pointer transition-colors ${
                  strategy === 'map_and_merge'
                    ? 'border-indigo-600 bg-indigo-50/40'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="radio"
                    name="recon_strategy"
                    checked={strategy === 'map_and_merge'}
                    onChange={() => setStrategy('map_and_merge')}
                    className="mt-0.5 accent-indigo-600"
                  />
                  <div className="flex-1">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
                      {isBn
                        ? 'পুরোনো কম্পোনেন্ট নতুন কম্পোনেন্টে ম্যাপ/মার্জ করুন'
                        : 'Map & Merge legacy components into new active components'}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {isBn
                        ? 'নতুন কম্পোনেন্টের পূর্ণমান অতিক্রম করলে স্বয়ংক্রিয়ভাবে সর্বোচ্চ পূর্ণমানে সীমাবদ্ধ করা হবে।'
                        : 'Transfers existing scores to chosen target components, clamping automatically to target max marks.'}
                    </p>
                  </div>
                </div>

                {strategy === 'map_and_merge' && (
                  <div className="mt-3 pl-6 space-y-2">
                    {report.removedComponents.map((oldKey) => (
                      <div key={oldKey} className="flex items-center gap-2">
                        <span className="px-2 py-1 rounded bg-rose-100 text-rose-800 font-bold text-[11px] min-w-[130px]">
                          {labelFor(oldKey)}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <select
                          value={componentMap[oldKey] || 'discard'}
                          onChange={(e) =>
                            setComponentMap((prev) => ({
                              ...prev,
                              [oldKey]: e.target.value as AssessmentComponentKey | 'discard'
                            }))
                          }
                          className="flex-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                        >
                          <option value="discard">
                            {isBn ? 'বাদ দিন (Discard)' : 'Discard'}
                          </option>
                          {activeNewComponents.map((newKey) => (
                            <option key={newKey} value={newKey}>
                              {labelFor(newKey)} ({isBn ? 'পূর্ণমান' : 'Max'}: {formatNum(report.newSchema.components[newKey] || 0)})
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </label>
            )}

            {/* Option 3: Reset for Re-entry */}
            <label
              className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                strategy === 'reset_for_reentry'
                  ? 'border-rose-600 bg-rose-50/40'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <input
                type="radio"
                name="recon_strategy"
                checked={strategy === 'reset_for_reentry'}
                onChange={() => setStrategy('reset_for_reentry')}
                className="mt-0.5 accent-rose-600"
              />
              <div className="flex-1">
                <div className="font-bold text-rose-800 flex items-center gap-1.5">
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  {isBn
                    ? 'প্রভাবিত অপ্রকাশিত পরীক্ষার নম্বর রিসেট করুন (পুনরায় এন্ট্রির জন্য)'
                    : 'Reset affected unpublished exam marks for clean re-entry'}
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {isBn
                    ? 'পূর্বের নম্বর ব্যাকআপ স্ন্যাপশটসহ মুছে ফেলা হবে যাতে নতুন কাঠামো অনুযায়ী পুনরায় নম্বর এন্ট্রি করা যায়।'
                    : 'Deletes affected draft marks with a recovery snapshot so teachers can re-enter marks cleanly.'}
                </p>
              </div>
            </label>

            {/* Option 4: Keep Untouched */}
            <label
              className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                strategy === 'keep_untouched'
                  ? 'border-slate-600 bg-slate-100/70'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <input
                type="radio"
                name="recon_strategy"
                checked={strategy === 'keep_untouched'}
                onChange={() => setStrategy('keep_untouched')}
                className="mt-0.5 accent-slate-700"
              />
              <div className="flex-1">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-slate-600" />
                  {isBn
                    ? 'কোনো নম্বর পরিবর্তন না করেই শুধু কনফিগারেশন সংরক্ষণ করুন'
                    : 'Save configuration only without modifying existing marks'}
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {isBn
                    ? 'রেজাল্ট ইঞ্জিন পুরোনো অকার্যকর কম্পোনেন্ট গণনা করবে না, তবে সমন্বয় না করা পর্যন্ত ফলাফল প্রকাশ বন্ধ থাকবে।'
                    : 'Result engine will ignore obsolete components, and final publication will remain blocked until reconciled.'}
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-lg text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
          >
            {isBn ? 'বাতিল করুন' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => onConfirm({ strategy, componentMap, includePublished: false })}
            className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-2xs cursor-pointer"
          >
            {isBn ? 'অনুমোদন ও সংরক্ষণ করুন' : 'Approve & Apply Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};
