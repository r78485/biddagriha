import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  FileCheck2,
  RotateCcw,
} from 'lucide-react';
import { Modal } from '../../../../components/common/Modal';
import { useAppStore } from '../../../../store/useAppStore';
import { checkPermission } from '../../../../security/guard';
import {
  TransferApplication,
  TransferCertificateRecord,
  WithdrawalModuleSettings,
} from '../../../../types/withdrawal';
import {
  APPLICANT_RELATION_LABELS_BN,
  APPLICATION_STATUS_LABELS_BN,
} from '../../../../services/withdrawalDefaults';
import {
  composeFinancialClearanceStatementBn,
  formatBengaliDobForTc,
  formatDateLongBn,
  resolveInstitutionHeadmaster,
  resolveStudentAddressParts,
} from '../../../../services/withdrawalResolvers';
import {
  issueTransferCertificate,
  recordFinancialClearanceDecision,
  refreshApplicationVerificationData,
  reverseStudentWithdrawal,
  transitionApplicationStatus,
} from '../../../../services/withdrawalService';
import { toBengaliNumber } from '../../../../utils/bengaliUtils';
import { toast } from '../../../../utils/toast';

interface ApplicationReviewModalProps {
  application: TransferApplication | null;
  settings: WithdrawalModuleSettings;
  onClose: () => void;
  onUpdated: (app: TransferApplication) => void;
  onCertificateIssued: (cert: TransferCertificateRecord) => void;
  onOpenCertificate: (certificateId: string) => void;
}

export const ApplicationReviewModal: React.FC<ApplicationReviewModalProps> = ({
  application,
  settings,
  onClose,
  onUpdated,
  onCertificateIssued,
  onOpenCertificate,
}) => {
  const { students, staff, institution, examTerms, examResults, learnedLocations } = useAppStore();

  const [busy, setBusy] = useState(false);
  const [reviewNotes, setReviewNotes] = useState(application?.reviewNotes || '');
  const [decisionReason, setDecisionReason] = useState('');
  const [activeDecisionPrompt, setActiveDecisionPrompt] = useState<
    null | 'correction_required' | 'rejected' | 'cancelled' | 'reverse_withdrawal'
  >(null);

  // Financial clearance form state (only used when accountant/admin explicitly clears)
  const [showFinanceForm, setShowFinanceForm] = useState(false);
  const [clearanceType, setClearanceType] = useState<'manual_verified' | 'authorized_waiver'>(
    'manual_verified'
  );
  const [paidUpToDate, setPaidUpToDate] = useState(
    application?.financialClearance?.paidUpToDate || new Date().toISOString().split('T')[0]
  );
  const [clearanceNote, setClearanceNote] = useState('');

  // Issuance options state (only shown when application is approved)
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [delegatedStaffId, setDelegatedStaffId] = useState('');
  const [includeDigitalSig, setIncludeDigitalSig] = useState(settings.includeDigitalSignatureOnTc);

  const student = useMemo(
    () => (application ? students.find((s) => s.id === application.studentId) : undefined),
    [application, students]
  );

  const address = useMemo(
    () => (student ? resolveStudentAddressParts(student, learnedLocations) : null),
    [student, learnedLocations]
  );

  const headmaster = useMemo(
    () => resolveInstitutionHeadmaster(institution, staff, delegatedStaffId || undefined),
    [institution, staff, delegatedStaffId]
  );

  const studentExamTerms = useMemo(() => {
    if (!student) return [];
    const rows = examResults.filter(
      (r) =>
        r.studentId === student.id ||
        r.studentDbId === student.id ||
        (student.studentId && r.studentId === student.studentId)
    );
    return examTerms.filter((t) => rows.some((r) => r.examId === t.id));
  }, [student, examResults, examTerms]);

  if (!application) return null;

  const canReview = checkPermission('withdrawal:review');
  const canApprove = checkPermission('withdrawal:approve');
  const canClearFinance = checkPermission('withdrawal:financial_clear');
  const canIssue = checkPermission('withdrawal:issue');
  const canRevoke = checkPermission('withdrawal:revoke_correct');
  const canCreate = checkPermission('withdrawal:create');

  const academic = application.academicAssessment;
  const finance = application.financialClearance;
  const reasonLabel =
    settings.withdrawalReasons.find((r) => r.id === application.reasonId)?.labelBn ||
    application.reasonId;

  const handleRefreshVerification = async (newTermId?: string) => {
    setBusy(true);
    try {
      const refreshed = await refreshApplicationVerificationData(
        application.id,
        newTermId ?? application.selectedExamTermId
      );
      onUpdated(refreshed);
      toast.success('একাডেমিক ও আর্থিক তথ্য হালনাগাদ হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'তথ্য হালনাগাদ করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordFinance = async () => {
    setBusy(true);
    try {
      const updated = await recordFinancialClearanceDecision(application.id, {
        status: clearanceType,
        paidUpToDate,
        clearanceNote,
      });
      onUpdated(updated);
      setShowFinanceForm(false);
      setClearanceNote('');
      toast.success('আর্থিক ছাড়পত্র সংরক্ষিত হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'আর্থিক ছাড়পত্র সংরক্ষণ ব্যর্থ হয়েছে।');
    } finally {
      setBusy(false);
    }
  };

  const handleTransition = async (
    target: TransferApplication['status'],
    reason?: string
  ) => {
    setBusy(true);
    try {
      const updated = await transitionApplicationStatus(application.id, target, {
        reason,
        reviewNotes,
      });
      onUpdated(updated);
      setActiveDecisionPrompt(null);
      setDecisionReason('');
      toast.success(`আবেদনের অবস্থা "${APPLICATION_STATUS_LABELS_BN[target]}"-এ উন্নীত হয়েছে।`);
    } catch (err: any) {
      toast.error(err?.message || 'অবস্থা পরিবর্তন করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  const handleIssueCertificate = async () => {
    setBusy(true);
    try {
      const cert = await issueTransferCertificate(application.id, {
        issueDate,
        delegatedSignatoryStaffId: delegatedStaffId || undefined,
        includeDigitalSignature: includeDigitalSig,
      });
      toast.success(`বিদ্যালয় পরিত্যাগপত্র ইস্যু সম্পন্ন (টিসি নং: ${cert.tcNumber})`);
      onCertificateIssued(cert);
    } catch (err: any) {
      toast.error(err?.message || 'সনদ ইস্যু করতে সমস্যা হয়েছে।');
    } finally {
      setBusy(false);
    }
  };

  const handleReverseWithdrawal = async () => {
    setBusy(true);
    try {
      await reverseStudentWithdrawal(application.id, decisionReason);
      toast.success('শিক্ষার্থীর প্রত্যাহার অবস্থা পূর্বাবস্থায় ফিরিয়ে আনা হয়েছে।');
      setActiveDecisionPrompt(null);
      setDecisionReason('');
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'প্রত্যাহার বাতিল করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  const isLocked =
    application.status === 'issued' ||
    application.status === 'delivered' ||
    application.status === 'completed' ||
    application.status === 'revoked';

  return (
    <Modal
      isOpen={Boolean(application)}
      onClose={onClose}
      title={`আবেদন পর্যালোচনা — ${application.applicationNo}`}
      description={`বর্তমান অবস্থা: ${APPLICATION_STATUS_LABELS_BN[application.status]} • উৎস: ${
        application.source === 'public_website' ? 'অনলাইন ওয়েবসাইট' : 'অভ্যন্তরীণ অফিস'
      }`}
      maxWidth="4xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {!isLocked && canReview && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRefreshVerification()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                তথ্য পুনঃযাচাই
              </button>
            )}
            {application.withdrawalEffectiveAt &&
              !application.withdrawalReversedAt &&
              canRevoke && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setActiveDecisionPrompt('reverse_withdrawal')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  প্রত্যাহার স্থিতি প্রত্যাবর্তন
                </button>
              )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Contextual Actions Strictly Based on Status & Permissions */}
            {application.status === 'draft' && canCreate && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setActiveDecisionPrompt('cancelled')}
                  className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTransition('submitted')}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                >
                  জমা দিন
                </button>
              </>
            )}

            {application.status === 'submitted' && canReview && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTransition('under_review')}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-800 rounded-lg hover:bg-slate-900 cursor-pointer"
              >
                পর্যালোচনা শুরু করুন
              </button>
            )}

            {application.status === 'correction_required' && canCreate && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTransition('submitted')}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
              >
                সংশোধন শেষে পুনরায় জমা দিন
              </button>
            )}

            {application.status === 'under_review' && (
              <>
                {canReview && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setActiveDecisionPrompt('correction_required')}
                    className="px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer"
                  >
                    সংশোধনের জন্য ফেরত
                  </button>
                )}
                {canApprove && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setActiveDecisionPrompt('rejected')}
                      className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-300 rounded-lg hover:bg-rose-100 cursor-pointer"
                    >
                      নামঞ্জুর
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleTransition('approved')}
                      className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                    >
                      অনুমোদন
                    </button>
                  </>
                )}
              </>
            )}

            {application.status === 'rejected' && canReview && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTransition('under_review')}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                পুনর্বিবেচনায় নিন
              </button>
            )}

            {application.status === 'approved' && canIssue && (
              <button
                type="button"
                disabled={busy}
                onClick={handleIssueCertificate}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                {busy ? 'ইস্যু হচ্ছে...' : 'বিদ্যালয় পরিত্যাগপত্র ইস্যু করুন'}
              </button>
            )}

            {application.certificateId && (
              <button
                type="button"
                onClick={() => onOpenCertificate(application.certificateId!)}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-800 rounded-lg hover:bg-slate-900 cursor-pointer"
              >
                সনদ ও নথি দেখুন
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Inline Reason Prompt when returning/rejecting/cancelling/reversing */}
        {activeDecisionPrompt && (
          <div className="bg-amber-50 border border-amber-300 rounded-lg p-3.5 space-y-2.5">
            <div className="text-xs font-bold text-amber-900">
              {activeDecisionPrompt === 'correction_required' && 'সংশোধনের জন্য ফেরত পাঠানোর কারণ লিখুন'}
              {activeDecisionPrompt === 'rejected' && 'আবেদন নামঞ্জুর করার কারণ লিখুন'}
              {activeDecisionPrompt === 'cancelled' && 'আবেদন বাতিলের কারণ লিখুন'}
              {activeDecisionPrompt === 'reverse_withdrawal' && 'শিক্ষার্থীর প্রত্যাহার স্থিতি প্রত্যাবর্তনের কারণ লিখুন'}
            </div>
            <textarea
              rows={2}
              value={decisionReason}
              onChange={(e) => setDecisionReason(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-amber-300 rounded-lg"
              placeholder="সুনির্দিষ্ট কারণ উল্লেখ করুন..."
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveDecisionPrompt(null);
                  setDecisionReason('');
                }}
                className="px-3 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer"
              >
                বাদ দিন
              </button>
              <button
                type="button"
                disabled={busy || !decisionReason.trim()}
                onClick={() =>
                  activeDecisionPrompt === 'reverse_withdrawal'
                    ? handleReverseWithdrawal()
                    : handleTransition(activeDecisionPrompt, decisionReason)
                }
                className="px-3.5 py-1 text-xs font-semibold text-white bg-amber-700 rounded hover:bg-amber-800 disabled:opacity-50 cursor-pointer"
              >
                নিশ্চিত করুন
              </button>
            </div>
          </div>
        )}

        {/* Group 1: Student Identity */}
        <section className="border border-slate-200 rounded-lg p-4 space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            ১. শিক্ষার্থীর পরিচয় (মূল ডাটাবেস হতে প্রাপ্ত)
          </h4>
          {student ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">শিক্ষার্থীর নাম</span>
                <span className="font-semibold text-slate-900">
                  {student.nameBn || student.name}
                  {student.name && student.nameBn && ` (${student.name})`}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">পিতার নাম</span>
                <span className="font-semibold text-slate-900">
                  {student.fatherNameBn || student.fatherName || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">মাতার নাম</span>
                <span className="font-semibold text-slate-900">
                  {student.motherNameBn || student.motherName || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">শিক্ষার্থীর আইডি ও ভর্তি বছর</span>
                <span className="font-mono font-semibold text-slate-900">
                  {student.studentId}{' '}
                  {student.admissionYear || student.year
                    ? `(${toBengaliNumber(student.admissionYear || student.year || '')})`
                    : ''}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">জন্ম তারিখ (ভর্তি বহি)</span>
                <span className="font-semibold text-slate-900">
                  {formatBengaliDobForTc(student.dateOfBirth) || (
                    <span className="text-rose-600">অনুপস্থিত</span>
                  )}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">বর্তমান ঠিকানা</span>
                <span className="text-slate-800">{address?.formattedBn || '—'}</span>
              </div>
            </div>
          ) : (
            <div className="text-xs text-rose-600">শিক্ষার্থীর মূল রেকর্ড পাওয়া যায়নি।</div>
          )}
        </section>

        {/* Group 2: Academic Verification */}
        <section className="border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              ২. একাডেমিক তথ্য ও পরীক্ষার ফলাফল যাচাই
            </h4>
            {!isLocked && canReview && studentExamTerms.length > 0 && (
              <select
                value={application.selectedExamTermId || ''}
                onChange={(e) => handleRefreshVerification(e.target.value || undefined)}
                className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
              >
                <option value="">স্বয়ংক্রিয় প্রযোজ্য পরীক্ষা</option>
                {studentExamTerms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nameBn || t.name} ({toBengaliNumber(t.year)})
                  </option>
                ))}
              </select>
            )}
          </div>

          {academic && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block">শিক্ষাবর্ষ / সেশন</span>
                  <span className="font-semibold text-slate-900">
                    {toBengaliNumber(academic.sessionName || '—')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">শ্রেণি, শাখা ও রোল</span>
                  <span className="font-semibold text-slate-900">
                    {academic.classNameBn}
                    {academic.sectionNameBn ? ` (${academic.sectionNameBn})` : ''}, রোল{' '}
                    {toBengaliNumber(academic.classRoll || '—')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">বোর্ড রেজিস্ট্রেশন</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {academic.boardRegistrationNo || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">ফলাফল ও মেধাস্থান</span>
                  <span className="font-semibold text-slate-900">
                    {academic.isResultFinalized
                      ? `${academic.isPassed ? 'উত্তীর্ণ' : 'অনুত্তীর্ণ'}${
                          academic.meritPosition
                            ? ` (মেধাস্থান: ${toBengaliNumber(academic.meritPosition)})`
                            : ''
                        }${
                          academic.promotedToClassNameBn
                            ? ` → ${academic.promotedToClassNameBn}`
                            : ''
                        }`
                      : 'চূড়ান্ত ফলাফল নেই'}
                  </span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded p-2.5 text-xs text-slate-800 leading-relaxed">
                <span className="font-semibold text-slate-600 block mb-0.5">
                  সনদে প্রদর্শিতব্য একাডেমিক বিবরণ (স্বয়ংক্রিয়ভাবে নির্ণীত):
                </span>
                {academic.narrativeBn}
              </div>

              {academic.warningsBn.length > 0 && (
                <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <ul className="list-disc pl-4 space-y-0.5">
                    {academic.warningsBn.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>

        {/* Group 3: Financial Clearance */}
        <section className="border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              ৩. আর্থিক পাওনা ও ছাড়পত্র যাচাই
            </h4>
            {!isLocked && canClearFinance && (
              <button
                type="button"
                onClick={() => setShowFinanceForm((v) => !v)}
                className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
              >
                {showFinanceForm ? 'ফর্ম বন্ধ করুন' : 'আর্থিক ছাড়পত্র নথিভুক্ত করুন'}
              </button>
            )}
          </div>

          {finance && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">অবস্থা</span>
                {finance.status === 'verified_clear' || finance.status === 'manual_verified' ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {finance.status === 'verified_clear' ? 'লেজার অনুযায়ী পরিশোধিত' : 'যাচাইকৃত পরিশোধিত'}
                  </span>
                ) : finance.status === 'authorized_waiver' ? (
                  <span className="inline-flex items-center gap-1 font-bold text-sky-700">
                    <ShieldCheck className="w-3.5 h-3.5" /> অনুমোদিত ছাড়পত্র
                  </span>
                ) : finance.status === 'dues_outstanding' ? (
                  <span className="inline-flex items-center gap-1 font-bold text-rose-700">
                    <AlertTriangle className="w-3.5 h-3.5" /> বকেয়া রয়েছে
                  </span>
                ) : (
                  <span className="font-semibold text-amber-700">আর্থিক লেজার অসম্পূর্ণ</span>
                )}
              </div>
              <div>
                <span className="text-slate-500 block">মোট ধার্য / পরিশোধিত</span>
                <span className="font-semibold text-slate-900">
                  {toBengaliNumber((finance.totalBilledMinor / 100).toFixed(0))} ৳ /{' '}
                  {toBengaliNumber((finance.totalPaidMinor / 100).toFixed(0))} ৳
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">নিট বকেয়া</span>
                <span
                  className={`font-bold ${
                    finance.netBalanceDueMinor > 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {toBengaliNumber((finance.netBalanceDueMinor / 100).toFixed(2))} ৳
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">পরিশোধের সর্বশেষ তারিখ</span>
                <span className="font-semibold text-slate-900">
                  {finance.paidUpToDate ? formatDateLongBn(finance.paidUpToDate) : '—'}
                </span>
              </div>
            </div>
          )}

          {finance && composeFinancialClearanceStatementBn(finance) && (
            <div className="text-xs bg-emerald-50/70 border border-emerald-200 rounded px-3 py-2 text-emerald-900">
              সনদের আর্থিক বিবৃতি: <strong>{composeFinancialClearanceStatementBn(finance)}</strong>
            </div>
          )}

          {finance?.clearanceNote && (
            <div className="text-xs text-slate-600">
              মন্তব্য ({finance.clearedByName}): {finance.clearanceNote}
            </div>
          )}

          {showFinanceForm && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ছাড়পত্রের ধরন
                  </label>
                  <select
                    value={clearanceType}
                    onChange={(e) =>
                      setClearanceType(e.target.value as 'manual_verified' | 'authorized_waiver')
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  >
                    <option value="manual_verified">
                      যাচাইকৃত পাওনা পরিশোধ (অফলাইন/ক্যাশবই অনুযায়ী)
                    </option>
                    <option value="authorized_waiver">
                      কর্তৃপক্ষ কর্তৃক অনুমোদিত আর্থিক মওকুফ/ছাড়পত্র
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    কোন তারিখ পর্যন্ত পরিশোধিত / ছাড়কৃত
                  </label>
                  <input
                    type="date"
                    value={paidUpToDate}
                    onChange={(e) => setPaidUpToDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  প্রমাণক / রসিদ নম্বর ও মন্তব্য *
                </label>
                <input
                  type="text"
                  value={clearanceNote}
                  onChange={(e) => setClearanceNote(e.target.value)}
                  placeholder="যেমন: ক্যাশবই পৃষ্ঠা ৪২ ও রসিদ নং ১০৮৪ অনুযায়ী ডিসেম্বর ২০২৫ পর্যন্ত সকল বেতন পরিশোধিত।"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy || !clearanceNote.trim()}
                  onClick={handleRecordFinance}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  ছাড়পত্র সংরক্ষণ করুন
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Group 4: Application Details, Review Notes & Issuance Options */}
        <section className="border border-slate-200 rounded-lg p-4 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            ৪. আবেদনের তথ্য ও সিদ্ধান্ত
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block">আবেদনকারী ও সম্পর্ক</span>
              <span className="font-semibold text-slate-900">
                {application.applicantName} ({APPLICANT_RELATION_LABELS_BN[application.applicantRelation]})
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">মোবাইল ও আবেদনের তারিখ</span>
              <span className="font-semibold text-slate-900">
                <span className="font-mono">{application.applicantMobile}</span> •{' '}
                {formatDateLongBn(application.applicationDate)}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">প্রত্যাহারের কারণ</span>
              <span className="font-semibold text-slate-900">
                {reasonLabel}
                {application.reasonCustomNote ? ` (${application.reasonCustomNote})` : ''}
              </span>
            </div>
          </div>

          {!isLocked && canReview && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                পর্যালোচনা মন্তব্য (অভ্যন্তরীণ)
              </label>
              <textarea
                rows={2}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                placeholder="যাচাই-বাছাই সংক্রান্ত অভ্যন্তরীণ নোট..."
              />
            </div>
          )}

          {/* Issuance Options Panel when Approved */}
          {application.status === 'approved' && canIssue && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3.5 space-y-3">
              <div className="text-xs font-bold text-emerald-900">
                বিদ্যালয় পরিত্যাগপত্র (TC) ইস্যু প্রস্তুতি
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ইস্যুর তারিখ</label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    স্বাক্ষরকারী প্রতিষ্ঠান প্রধান / দায়িত্বপ্রাপ্ত
                  </label>
                  <select
                    value={delegatedStaffId}
                    onChange={(e) => setDelegatedStaffId(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="">
                      স্বয়ংক্রিয়: {headmaster.nameBn || 'প্রতিষ্ঠান প্রধান'} ({headmaster.designationBn})
                    </option>
                    {staff
                      .filter((s) => !s.status || s.status === 'active')
                      .map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.nameBn || st.name} — {st.designationBn || st.designation}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeDigitalSig}
                      onChange={(e) => setIncludeDigitalSig(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    অনুমোদিত ডিজিটাল স্বাক্ষর সংযুক্ত করুন
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Compact Audit Trail */}
          {application.auditTrail.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <div className="text-[11px] font-bold text-slate-500 mb-1.5">কার্যক্রমের ইতিহাস</div>
              <div className="space-y-1 max-h-28 overflow-y-auto text-[11px] text-slate-600">
                {application.auditTrail.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-2">
                    <span>
                      <strong className="text-slate-800">{entry.actorName}</strong>: {entry.action}
                      {entry.note ? ` — ${entry.note}` : ''}
                    </span>
                    <span className="font-mono text-slate-400 shrink-0">
                      {new Date(entry.timestamp).toLocaleString('bn-BD')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </Modal>
  );
};
