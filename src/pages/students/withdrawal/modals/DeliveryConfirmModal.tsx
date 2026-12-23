import React, { useState, useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Modal } from '../../../../components/common/Modal';
import {
  TransferApplication,
  TransferCertificateRecord,
  TransferDeliveryRecord,
} from '../../../../types/withdrawal';
import { APPLICANT_RELATION_LABELS_BN } from '../../../../services/withdrawalDefaults';
import { confirmCertificateDelivery } from '../../../../services/withdrawalService';
import { toast } from '../../../../utils/toast';

interface DeliveryConfirmModalProps {
  certificate: TransferCertificateRecord | null;
  application?: TransferApplication | null;
  onClose: () => void;
  onDelivered: (delivery: TransferDeliveryRecord) => void;
}

export const DeliveryConfirmModal: React.FC<DeliveryConfirmModalProps> = ({
  certificate,
  application,
  onClose,
  onDelivered,
}) => {
  const [deliveryDate, setDeliveryDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [deliveryMethod, setDeliveryMethod] = useState<
    'physical_in_person' | 'authorized_representative'
  >('physical_in_person');
  const [recipientName, setRecipientName] = useState('');
  const [recipientRelation, setRecipientRelation] = useState('');
  const [recipientMobile, setRecipientMobile] = useState('');
  const [recipientIdNote, setRecipientIdNote] = useState('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!certificate) return;
    setRecipientName(application?.applicantName || certificate.snapshot.student.fatherNameBn || '');
    setRecipientRelation(
      application ? APPLICANT_RELATION_LABELS_BN[application.applicantRelation] : 'পিতা'
    );
    setRecipientMobile(
      application?.applicantMobile || certificate.snapshot.student.guardianMobile || ''
    );
  }, [certificate, application]);

  if (!certificate) return null;

  const handleConfirm = async () => {
    setSaving(true);
    try {
      const rec = await confirmCertificateDelivery(certificate.id, {
        deliveryDate,
        deliveryMethod,
        recipientName,
        recipientRelation,
        recipientMobile,
        recipientIdNote,
        remarks,
      });
      toast.success(`সনদ বিতরণ নিশ্চিত হয়েছে (প্রাপ্তি নং: ${rec.acknowledgementNo})`);
      onDelivered(rec);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'বিতরণ নিশ্চিত করতে সমস্যা হয়েছে।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(certificate)}
      onClose={onClose}
      title={`সনদ বিতরণ নিশ্চিতকরণ — টিসি নং: ${certificate.tcNumber}`}
      description={`শিক্ষার্থী: ${certificate.snapshot.student.nameBn} (${certificate.snapshot.student.classNameBn})`}
      maxWidth="xl"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            বাতিল
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {saving ? 'সংরক্ষণ হচ্ছে...' : 'বিতরণ নিশ্চিত করুন ও রেজিস্টারে যুক্ত করুন'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
          বিতরণ নিশ্চিত করলে এই সনদটি স্বয়ংক্রিয়ভাবে{' '}
          <strong>বিদ্যালয় পরিত্যাগপত্র (ট্রান্সফার সার্টিফিকেট) বিতরণ রেজিস্টারে</strong> অন্তর্ভুক্ত
          হবে এবং প্রাপ্তি স্বীকারপত্রের নম্বর সংরক্ষিত হবে।
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              প্রকৃত বিতরণের তারিখ *
            </label>
            <input
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              বিতরণের মাধ্যম *
            </label>
            <select
              value={deliveryMethod}
              onChange={(e) =>
                setDeliveryMethod(
                  e.target.value as 'physical_in_person' | 'authorized_representative'
                )
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="physical_in_person">সশরীরে গ্রহণ (অভিভাবক / শিক্ষার্থী)</option>
              <option value="authorized_representative">অনুমোদিত প্রতিনিধির মাধ্যমে গ্রহণ</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              গ্রহীতার পূর্ণ নাম *
            </label>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              শিক্ষার্থীর সাথে সম্পর্ক *
            </label>
            <input
              type="text"
              value={recipientRelation}
              onChange={(e) => setRecipientRelation(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              placeholder="পিতা / মাতা / অভিভাবক"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              গ্রহীতার মোবাইল নম্বর *
            </label>
            <input
              type="text"
              value={recipientMobile}
              onChange={(e) => setRecipientMobile(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              পরিচয়পত্রের বিবরণ (ঐচ্ছিক)
            </label>
            <input
              type="text"
              value={recipientIdNote}
              onChange={(e) => setRecipientIdNote(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              placeholder="এনআইডি যাচাইকৃত / অভিভাবক কার্ড"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              মন্তব্য (ঐচ্ছিক)
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              placeholder="অতিরিক্ত কোনো দাপ্তরিক মন্তব্য..."
            />
          </div>
        </div>
      </div>
    </Modal>
  );
};
