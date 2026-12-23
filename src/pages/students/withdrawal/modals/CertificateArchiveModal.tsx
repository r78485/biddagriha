import React, { useRef, useState } from 'react';
import {
  Download,
  Printer,
  Send,
  FileText,
  Receipt,
  ShieldAlert,
  Upload,
  CheckCircle2,
  Copy,
  RefreshCcw,
} from 'lucide-react';
import { Modal } from '../../../../components/common/Modal';
import { useAppStore } from '../../../../store/useAppStore';
import { checkPermission } from '../../../../security/guard';
import {
  TransferApplication,
  TransferCertificateRecord,
  TransferCopyType,
  TransferDeliveryRecord,
} from '../../../../types/withdrawal';
import { COPY_TYPE_LABELS_BN } from '../../../../services/withdrawalDefaults';
import {
  attachSignedAcknowledgementReceipt,
  generateOfficialTransferLetter,
  recordCertificateReprint,
  reissueCorrectedCertificate,
  revokeTransferCertificate,
} from '../../../../services/withdrawalService';
import { TransferCertificateDocument } from '../documents/TransferCertificateDocument';
import { OfficialLetterDocument } from '../documents/OfficialLetterDocument';
import { AcknowledgementDocument } from '../documents/AcknowledgementDocument';
import {
  downloadAcknowledgementPdf,
  downloadOfficialLetterPdf,
  downloadTransferCertificatePdf,
  triggerIsolatedPrint,
} from '../utils/withdrawalPdfExporter';
import { toast } from '../../../../utils/toast';

interface CertificateArchiveModalProps {
  certificate: TransferCertificateRecord | null;
  application?: TransferApplication | null;
  delivery?: TransferDeliveryRecord | null;
  onClose: () => void;
  onCertificateUpdated: (cert: TransferCertificateRecord) => void;
  onDeliveryUpdated: (del: TransferDeliveryRecord) => void;
  onRequestDeliver: (cert: TransferCertificateRecord) => void;
}

type ArchiveTab = 'tc' | 'letter' | 'acknowledgement' | 'controls';

export const CertificateArchiveModal: React.FC<CertificateArchiveModalProps> = ({
  certificate,
  application,
  delivery,
  onClose,
  onCertificateUpdated,
  onDeliveryUpdated,
  onRequestDeliver,
}) => {
  const { institution } = useAppStore();
  const [activeTab, setActiveTab] = useState<ArchiveTab>('tc');
  const [selectedCopyType, setSelectedCopyType] = useState<TransferCopyType>('original');
  const [reprintReason, setReprintReason] = useState('');
  const [busy, setBusy] = useState(false);

  // Official Letter form state (recipient is derived from application or explicitly entered — never invented)
  const [recipientTitleBn, setRecipientTitleBn] = useState(
    certificate?.officialLetter?.recipientTitleBn || 'প্রধান শিক্ষক / অধ্যক্ষ'
  );
  const [recipientNameBn, setRecipientNameBn] = useState(
    certificate?.officialLetter?.recipientNameBn || ''
  );
  const [recipientInstitutionBn, setRecipientInstitutionBn] = useState(
    certificate?.officialLetter?.recipientInstitutionBn ||
      application?.destinationInstitution ||
      ''
  );
  const [recipientAddressBn, setRecipientAddressBn] = useState(
    certificate?.officialLetter?.recipientAddressBn || ''
  );
  const [letterCustomBody, setLetterCustomBody] = useState('');

  // Revocation / Correction form state
  const [actionReason, setActionReason] = useState('');
  const [alsoReverseStudent, setAlsoReverseStudent] = useState(false);

  const printContainerRef = useRef<HTMLDivElement>(null);

  if (!certificate) return null;

  const canDeliver = checkPermission('withdrawal:deliver');
  const canIssue = checkPermission('withdrawal:issue');
  const canRevoke = checkPermission('withdrawal:revoke_correct');
  const isRevoked = certificate.status === 'revoked';
  const isSuperseded = certificate.status === 'superseded';

  const effectiveCopy: TransferCopyType = isRevoked
    ? 'revoked'
    : selectedCopyType === 'original'
      ? certificate.copyType
      : selectedCopyType;

  const handleDownloadTcPdf = async () => {
    setBusy(true);
    try {
      if (selectedCopyType !== 'original' && !isRevoked) {
        const updated = await recordCertificateReprint(
          certificate.id,
          selectedCopyType,
          reprintReason || `${COPY_TYPE_LABELS_BN[selectedCopyType]} PDF ডাউনলোড`
        );
        onCertificateUpdated(updated);
      }
      await downloadTransferCertificatePdf(certificate, {
        copyTypeOverride: effectiveCopy,
      });
      toast.success('বিদ্যালয় পরিত্যাগপত্র (PDF) ডাউনলোড সম্পন্ন হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'PDF তৈরি করতে সমস্যা হয়েছে।');
    } finally {
      setBusy(false);
    }
  };

  const handlePrintCurrent = async () => {
    if (!printContainerRef.current) return;
    if (activeTab === 'tc' && selectedCopyType !== 'original' && !isRevoked) {
      try {
        const updated = await recordCertificateReprint(
          certificate.id,
          selectedCopyType,
          reprintReason || `${COPY_TYPE_LABELS_BN[selectedCopyType]} প্রিন্ট`
        );
        onCertificateUpdated(updated);
      } catch {
        // Non-blocking
      }
    }
    const title =
      activeTab === 'tc'
        ? `Transfer Certificate - ${certificate.tcNumber}`
        : activeTab === 'letter'
          ? `Official Letter - ${certificate.tcNumber}`
          : `Acknowledgement - ${certificate.tcNumber}`;
    triggerIsolatedPrint(printContainerRef.current, title, 'portrait', 'a4');
  };

  const handleGenerateLetter = async () => {
    setBusy(true);
    try {
      const updated = await generateOfficialTransferLetter(certificate.id, {
        recipientTitleBn,
        recipientNameBn,
        recipientInstitutionBn,
        recipientAddressBn,
        customBodyBn: letterCustomBody,
      });
      onCertificateUpdated(updated);
      toast.success('দাপ্তরিক পত্র সংরক্ষিত ও প্রস্তুত হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'দাপ্তরিক পত্র তৈরি করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  const handleAttachSignedReceipt = async (file: File) => {
    if (!delivery) return;
    setBusy(true);
    try {
      const updated = await attachSignedAcknowledgementReceipt(delivery.id, file);
      onDeliveryUpdated(updated);
      toast.success('স্বাক্ষরিত প্রাপ্তি স্বীকারপত্র নিরাপদে সংযুক্ত হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'ফাইল সংযুক্ত করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    setBusy(true);
    try {
      const updated = await revokeTransferCertificate(
        certificate.id,
        actionReason,
        alsoReverseStudent
      );
      onCertificateUpdated(updated);
      setActionReason('');
      toast.success('সনদটি বাতিল (Revoked) হিসেবে নথিভুক্ত হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'সনদ বাতিল করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  const handleCorrectReissue = async () => {
    setBusy(true);
    try {
      const reissued = await reissueCorrectedCertificate(certificate.id, actionReason);
      onCertificateUpdated(reissued);
      setActionReason('');
      setActiveTab('tc');
      toast.success(`সংশোধিত সনদ ইস্যু সম্পন্ন (টিসি নং: ${reissued.tcNumber})`);
    } catch (err: any) {
      toast.error(err?.message || 'সংশোধিত সনদ পুনঃইস্যু ব্যর্থ হয়েছে।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(certificate)}
      onClose={onClose}
      title={`সনদ ও নথি সংরক্ষণাগার — টিসি নং: ${certificate.tcNumber}`}
      description={`${certificate.snapshot.student.nameBn} • স্মারক: ${certificate.memoNo} • সংস্করণ: ${certificate.version}`}
      maxWidth="5xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-slate-500 font-mono">
            Verify Token: {certificate.verificationToken}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {certificate.status === 'issued' && !delivery && canDeliver && (
              <button
                type="button"
                onClick={() => onRequestDeliver(certificate)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                সনদ বিতরণ করুন
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Document Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'tc' as const, label: 'বিদ্যালয় পরিত্যাগপত্র (TC)', icon: FileText },
              { id: 'letter' as const, label: 'দাপ্তরিক পত্র', icon: Copy },
              { id: 'acknowledgement' as const, label: 'প্রাপ্তি স্বীকারপত্র', icon: Receipt },
              { id: 'controls' as const, label: 'সংশোধন / বাতিল ও অডিট', icon: ShieldAlert },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Contextual Print / Download Toolbar */}
          {activeTab !== 'controls' && (
            <div className="flex items-center gap-2">
              {activeTab === 'tc' && !isRevoked && (
                <select
                  value={selectedCopyType}
                  onChange={(e) => setSelectedCopyType(e.target.value as TransferCopyType)}
                  className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                  title="কপির ধরন নির্বাচন"
                >
                  <option value="original">{COPY_TYPE_LABELS_BN[certificate.copyType]}</option>
                  <option value="office_copy">অফিস কপি</option>
                  <option value="reprint">পুনর্মুদ্রিত কপি</option>
                </select>
              )}

              <button
                type="button"
                disabled={busy || (activeTab === 'letter' && !certificate.officialLetter)}
                onClick={handlePrintCurrent}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                প্রিন্ট
              </button>

              <button
                type="button"
                disabled={busy || (activeTab === 'letter' && !certificate.officialLetter)}
                onClick={async () => {
                  if (activeTab === 'tc') {
                    await handleDownloadTcPdf();
                  } else if (activeTab === 'letter') {
                    setBusy(true);
                    try {
                      await downloadOfficialLetterPdf(institution, certificate);
                      toast.success('দাপ্তরিক পত্র (PDF) ডাউনলোড সম্পন্ন হয়েছে।');
                    } finally {
                      setBusy(false);
                    }
                  } else if (activeTab === 'acknowledgement') {
                    setBusy(true);
                    try {
                      await downloadAcknowledgementPdf(certificate, delivery, {
                        name: application?.applicantName,
                        mobile: application?.applicantMobile,
                      });
                      toast.success('প্রাপ্তি স্বীকারপত্র (PDF) ডাউনলোড সম্পন্ন হয়েছে।');
                    } finally {
                      setBusy(false);
                    }
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                PDF ডাউনলোড
              </button>
            </div>
          )}
        </div>

        {/* Reprint reason bar if non-original selected */}
        {activeTab === 'tc' && selectedCopyType !== 'original' && !isRevoked && (
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs">
            <span className="font-semibold text-slate-700 shrink-0">পুনর্মুদ্রণের কারণ:</span>
            <input
              type="text"
              value={reprintReason}
              onChange={(e) => setReprintReason(e.target.value)}
              placeholder="অফিস সংরক্ষণের জন্য / মূল কপি হারানো সাপেক্ষে পুনর্মুদ্রণ..."
              className="flex-1 px-2.5 py-1 bg-white border border-slate-300 rounded"
            />
          </div>
        )}

        {/* TAB 1: Transfer Certificate Preview */}
        {activeTab === 'tc' && (
          <div className="bg-slate-100 border border-slate-200 rounded-lg p-4 overflow-x-auto">
            <div ref={printContainerRef} className="shadow-sm mx-auto w-fit bg-white">
              <TransferCertificateDocument
                certificate={certificate}
                copyTypeOverride={effectiveCopy}
              />
            </div>
          </div>
        )}

        {/* TAB 2: Official Institutional Letter */}
        {activeTab === 'letter' && (
          <div className="space-y-4">
            {canIssue && !isRevoked && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3 text-xs">
                <div className="font-bold text-slate-800">
                  {certificate.officialLetter
                    ? 'দাপ্তরিক পত্র হালনাগাদ / পুনঃপ্রস্তুত করুন'
                    : 'দাপ্তরিক পত্র প্রস্তুত করুন (বিদ্যালয় পরিত্যাগপত্র প্রদান সংক্রান্ত পত্র)'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      প্রাপকের পদবি/পরিচয় *
                    </label>
                    <input
                      type="text"
                      value={recipientTitleBn}
                      onChange={(e) => setRecipientTitleBn(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded"
                      placeholder="যেমন: প্রধান শিক্ষক / অভিভাবক"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      প্রাপকের নাম (ঐচ্ছিক)
                    </label>
                    <input
                      type="text"
                      value={recipientNameBn}
                      onChange={(e) => setRecipientNameBn(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      প্রাপক প্রতিষ্ঠান (যদি প্রযোজ্য হয়)
                    </label>
                    <input
                      type="text"
                      value={recipientInstitutionBn}
                      onChange={(e) => setRecipientInstitutionBn(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      প্রাপকের ঠিকানা (ঐচ্ছিক)
                    </label>
                    <input
                      type="text"
                      value={recipientAddressBn}
                      onChange={(e) => setRecipientAddressBn(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">
                      অতিরিক্ত দাপ্তরিক বক্তব্য (ঐচ্ছিক)
                    </label>
                    <input
                      type="text"
                      value={letterCustomBody}
                      onChange={(e) => setLetterCustomBody(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded"
                      placeholder="খালি রাখলে আদর্শ প্রাতিষ্ঠানিক বক্তব্য ব্যবহৃত হবে"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={busy || !recipientTitleBn.trim()}
                    onClick={handleGenerateLetter}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-800 rounded-lg hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
                  >
                    {certificate.officialLetter ? 'পত্র হালনাগাদ করুন' : 'দাপ্তরিক পত্র তৈরি করুন'}
                  </button>
                </div>
              </div>
            )}

            {certificate.officialLetter && (
              <div className="bg-slate-100 border border-slate-200 rounded-lg p-4 overflow-x-auto">
                <div ref={printContainerRef} className="shadow-sm mx-auto w-fit bg-white">
                  <OfficialLetterDocument institution={institution} certificate={certificate} />
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Acknowledgement of Receipt */}
        {activeTab === 'acknowledgement' && (
          <div className="space-y-3">
            {delivery && delivery.confirmationStatus === 'confirmed' && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2 text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>
                    বিতরণ নিশ্চিতকৃত • প্রাপ্তি নং:{' '}
                    <strong className="font-mono">{delivery.acknowledgementNo}</strong> • গ্রহীতা:{' '}
                    <strong>{delivery.recipientName}</strong>
                  </span>
                </div>
                {canDeliver && (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-emerald-300 text-emerald-800 font-semibold rounded hover:bg-emerald-50 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {delivery.signedReceiptDocumentId
                      ? 'স্বাক্ষরিত কপি সংযুক্ত (পরিবর্তন)'
                      : 'স্বাক্ষরিত রসিদ সংযুক্ত করুন'}
                    <input
                      type="file"
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleAttachSignedReceipt(f);
                      }}
                    />
                  </label>
                )}
              </div>
            )}

            <div className="bg-slate-100 border border-slate-200 rounded-lg p-4 overflow-x-auto">
              <div ref={printContainerRef} className="shadow-sm mx-auto w-fit bg-white">
                <AcknowledgementDocument
                  certificate={certificate}
                  delivery={delivery}
                  draftRecipientName={application?.applicantName}
                  draftRecipientMobile={application?.applicantMobile}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Governance, Integrity Hash, Reprint Log, Correction & Revocation */}
        {activeTab === 'controls' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-slate-200 rounded-lg p-3.5 bg-slate-50">
              <div>
                <span className="text-slate-500 block">অপরিবর্তনীয় স্ন্যাপশট SHA-256 হ্যাশ</span>
                <span className="font-mono text-[11px] break-all text-slate-900">
                  {certificate.snapshotHash}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">ইস্যুকারী ও সময়</span>
                <span className="font-semibold text-slate-900">
                  {certificate.issuedByName} •{' '}
                  {new Date(certificate.issuedAt).toLocaleString('bn-BD')}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">পাবলিক যাচাই টোকেন</span>
                <span className="font-mono text-slate-900">{certificate.verificationToken}</span>
              </div>
              <div>
                <span className="text-slate-500 block">সনদের বর্তমান স্থিতি</span>
                <span className="font-bold text-slate-900 uppercase">{certificate.status}</span>
                {certificate.revocationReason && (
                  <span className="block text-rose-700 mt-0.5">
                    বাতিলের কারণ: {certificate.revocationReason}
                  </span>
                )}
              </div>
            </div>

            {/* Reprint History */}
            <div className="border border-slate-200 rounded-lg p-3.5 space-y-2">
              <div className="font-bold text-slate-700">
                পুনর্মুদ্রণের ইতিহাস ({certificate.reprintHistory?.length || 0})
              </div>
              {!certificate.reprintHistory || certificate.reprintHistory.length === 0 ? (
                <div className="text-slate-500">কোনো পুনর্মুদ্রণ রেকর্ড নেই।</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {certificate.reprintHistory.map((ev) => (
                    <div key={ev.id} className="py-1.5 flex items-center justify-between gap-2">
                      <span>
                        <strong>{COPY_TYPE_LABELS_BN[ev.copyType]}</strong> — {ev.reason} (
                        {ev.actorName})
                      </span>
                      <span className="font-mono text-slate-500">
                        {new Date(ev.printedAt).toLocaleString('bn-BD')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Authorized Correction / Revocation Panel */}
            {canRevoke && !isRevoked && !isSuperseded && (
              <div className="border border-rose-200 bg-rose-50/50 rounded-lg p-4 space-y-3">
                <div className="font-bold text-rose-900">
                  অনুমোদিত সংশোধন (পুনঃইস্যু) অথবা সনদ বাতিল (Revocation)
                </div>
                <p className="text-slate-700">
                  ইস্যুকৃত সনদ কখনো মুছে ফেলা হয় না। মূল তথ্যে ভুল সংশোধনের পর নতুন সংস্করণ হিসেবে{' '}
                  <strong>সংশোধিত কপি</strong> পুনঃইস্যু করতে পারেন অথবা সম্পূর্ণ{' '}
                  <strong>বাতিল (Revoke)</strong> হিসেবে চিহ্নিত করতে পারেন।
                </p>
                <textarea
                  rows={2}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="সংশোধন বা বাতিলের সুনির্দিষ্ট দাপ্তরিক কারণ লিখুন (আবশ্যক)..."
                  className="w-full px-3 py-2 bg-white border border-rose-300 rounded-lg"
                />
                <label className="inline-flex items-center gap-2 text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoReverseStudent}
                    onChange={(e) => setAlsoReverseStudent(e.target.checked)}
                  />
                  বাতিলের সাথে শিক্ষার্থীর প্রত্যাহার স্থিতি পূর্বাবস্থায় (সক্রিয়) ফিরিয়ে আনুন
                </label>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy || !actionReason.trim()}
                    onClick={handleCorrectReissue}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-100 border border-amber-300 rounded-lg hover:bg-amber-200 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCcw className="w-3.5 h-3.5" />
                    সংশোধিত কপি পুনঃইস্যু করুন
                  </button>
                  <button
                    type="button"
                    disabled={busy || !actionReason.trim()}
                    onClick={handleRevoke}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-rose-700 rounded-lg hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    সনদ বাতিল (Revoke) করুন
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
