import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../../../../components/common/Modal';
import {
  EffectiveWithdrawalPolicy,
  RegisterPaperSize,
  WithdrawalModuleSettings,
  WithdrawalReasonItem,
} from '../../../../types/withdrawal';
import {
  EFFECTIVE_POLICY_LABELS_BN,
  saveWithdrawalSettings,
} from '../../../../services/withdrawalDefaults';
import { assertPermission } from '../../../../security/guard';
import { toast } from '../../../../utils/toast';

interface WithdrawalSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: WithdrawalModuleSettings;
  onSaved: (settings: WithdrawalModuleSettings) => void;
}

export const WithdrawalSettingsModal: React.FC<WithdrawalSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaved,
}) => {
  const [draft, setDraft] = useState<WithdrawalModuleSettings>(settings);
  const [newReasonBn, setNewReasonBn] = useState('');
  const [newReasonEn, setNewReasonEn] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAddReason = () => {
    if (!newReasonBn.trim()) return;
    const item: WithdrawalReasonItem = {
      id: `reason_custom_${Date.now()}`,
      labelBn: newReasonBn.trim(),
      labelEn: newReasonEn.trim() || newReasonBn.trim(),
      narrativePhraseBn: `${newReasonBn.trim()} কারণে সে বিদ্যালয় থেকে পরিত্যাগ করে।`,
      showOnCertificateCheckbox: false,
      isSystem: false,
      isActive: true,
    };
    setDraft((prev) => ({
      ...prev,
      withdrawalReasons: [...prev.withdrawalReasons, item],
    }));
    setNewReasonBn('');
    setNewReasonEn('');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      assertPermission('withdrawal:manage_settings', 'Update Withdrawal Module Settings');
      const saved = await saveWithdrawalSettings(draft);
      onSaved(saved);
      toast.success('প্রত্যাহার মডিউল নীতিমালা ও কনফিগারেশন সংরক্ষিত হয়েছে।');
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'সেটিংস সংরক্ষণ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="প্রত্যাহার ও টিসি নীতিমালা সেটিংস"
      description="প্রাতিষ্ঠানিক প্রত্যাহার নীতিমালা, নম্বর ফরম্যাট, রেজিস্টার কাগজের মাপ এবং প্রত্যাহারের কারণ নির্ধারণ করুন।"
      maxWidth="2xl"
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
            onClick={handleSave}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
          </button>
        </div>
      }
    >
      <div className="space-y-5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              কার্যকর প্রত্যাহারের পর্যায় (Effective Withdrawal Policy)
            </label>
            <select
              value={draft.effectiveWithdrawalPolicy}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  effectiveWithdrawalPolicy: e.target.value as EffectiveWithdrawalPolicy,
                })
              }
              className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
            >
              {(Object.keys(EFFECTIVE_POLICY_LABELS_BN) as EffectiveWithdrawalPolicy[]).map((k) => (
                <option key={k} value={k}>
                  {EFFECTIVE_POLICY_LABELS_BN[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              বিতরণ রেজিস্টারের কাগজের মাপ (Landscape)
            </label>
            <select
              value={draft.registerPaperSize}
              onChange={(e) =>
                setDraft({ ...draft, registerPaperSize: e.target.value as RegisterPaperSize })
              }
              className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="a4">A4 Landscape (297 × 210 mm)</option>
              <option value="letter">Letter Landscape (11 × 8.5 in)</option>
              <option value="legal">Legal Landscape (14 × 8.5 in)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              টিসি নম্বর প্রিফিক্স (ঐচ্ছিক; খালি রাখলে বছর+ক্রমিক)
            </label>
            <input
              type="text"
              value={draft.tcNumberPrefix || ''}
              onChange={(e) => setDraft({ ...draft, tcNumberPrefix: e.target.value })}
              className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
              placeholder="খালি রাখলে যেমন: 260001"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              স্মারক প্রিফিক্স (ঐচ্ছিক; খালি রাখলে প্রতিষ্ঠানের সংক্ষিপ্ত নাম)
            </label>
            <input
              type="text"
              value={draft.memoPrefix || ''}
              onChange={(e) => setDraft({ ...draft, memoPrefix: e.target.value })}
              className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
              placeholder="খালি রাখলে স্বয়ংক্রিয় সংক্ষিপ্ত রূপ"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">
              পাবলিক সনদ যাচাই URL (ঐচ্ছিক — অনলাইন হোস্টিং থাকলে দিন, নতুবা খালি রাখুন)
            </label>
            <input
              type="url"
              value={draft.publicVerificationBaseUrl || ''}
              onChange={(e) => setDraft({ ...draft, publicVerificationBaseUrl: e.target.value })}
              className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
              placeholder="https://your-institution-portal.edu.bd"
            />
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-200 pt-3">
          <label className="flex items-center gap-2 text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.allowApprovalWithOutstandingDues}
              onChange={(e) =>
                setDraft({ ...draft, allowApprovalWithOutstandingDues: e.target.checked })
              }
            />
            বকেয়া থাকা অবস্থায়ও কর্তৃপক্ষের সিদ্ধান্তে আবেদন অনুমোদনের অনুমতি দিন
          </label>

          <label className="flex items-center gap-2 text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.includeDigitalSignatureOnTc}
              onChange={(e) =>
                setDraft({ ...draft, includeDigitalSignatureOnTc: e.target.checked })
              }
            />
            টিসি সনদে অনুমোদিত ডিজিটাল স্বাক্ষর (যদি HR-এ আপলোড থাকে) ডিফল্টভাবে দেখান
          </label>
        </div>

        {/* Canonical Withdrawal Reasons */}
        <div className="border-t border-slate-200 pt-3 space-y-2.5">
          <div className="font-bold text-slate-700">প্রত্যাহারের অনুমোদিত কারণসমূহ</div>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {draft.withdrawalReasons.map((reason) => (
              <div key={reason.id} className="flex items-center justify-between px-3 py-2 gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reason.isActive}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        withdrawalReasons: prev.withdrawalReasons.map((r) =>
                          r.id === reason.id ? { ...r, isActive: e.target.checked } : r
                        ),
                      }))
                    }
                  />
                  <span className="font-medium text-slate-900">{reason.labelBn}</span>
                  <span className="text-slate-500">({reason.labelEn})</span>
                </label>
                {!reason.isSystem && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        withdrawalReasons: prev.withdrawalReasons.filter((r) => r.id !== reason.id),
                      }))
                    }
                    className="text-rose-600 hover:text-rose-700 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newReasonBn}
              onChange={(e) => setNewReasonBn(e.target.value)}
              placeholder="নতুন কারণ (বাংলা)"
              className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded"
            />
            <input
              type="text"
              value={newReasonEn}
              onChange={(e) => setNewReasonEn(e.target.value)}
              placeholder="English label"
              className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded"
            />
            <button
              type="button"
              onClick={handleAddReason}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 text-white font-semibold rounded hover:bg-slate-900 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> যোগ
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
