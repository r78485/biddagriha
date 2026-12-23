import React, { useMemo, useState } from 'react';
import { Building2, CheckCircle2, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  INSTITUTION_TYPE_CATALOG,
  getInstitutionProfile,
  getSubtypesForInstitutionType,
  inferLegacyInstitutionProfile,
  needsInstitutionProfileConfirmation
} from '../../constants/institutionProfiles';
import { InstitutionSubtype, InstitutionType } from '../../types';

/**
 * Non-blocking one-time confirmation banner for legacy Biddalok installations
 * whose Institution Type & Subtype were not previously configured.
 * Preserves 100% of existing data and NEVER forces users to re-run onboarding.
 */
export const InstitutionProfileConfirmBanner: React.FC = () => {
  const { institution, language, applyInstitutionProfile } = useAppStore();
  const isBn = language === 'bn';

  const shouldShow = needsInstitutionProfileConfirmation(institution);
  const inferred = useMemo(() => inferLegacyInstitutionProfile(institution), [institution]);

  const [dismissed, setDismissed] = useState(false);
  const [selectedType, setSelectedType] = useState<InstitutionType>(inferred.type);
  const [selectedSubtype, setSelectedSubtype] = useState<InstitutionSubtype>(inferred.subtype);

  if (!shouldShow || dismissed) return null;

  const subtypes = getSubtypesForInstitutionType(selectedType);
  const activeProfile = getInstitutionProfile(selectedType, selectedSubtype);

  const handleTypeChange = (nextType: InstitutionType) => {
    setSelectedType(nextType);
    const nextSubtypes = getSubtypesForInstitutionType(nextType);
    if (nextSubtypes.length > 0 && !nextSubtypes.some((s) => s.subtype === selectedSubtype)) {
      setSelectedSubtype(nextSubtypes[0].subtype);
    }
  };

  const handleConfirm = () => {
    applyInstitutionProfile(selectedType, selectedSubtype, {
      seedClassesIfEmpty: false,
      markConfirmed: true
    });
  };

  return (
    <div
      data-testid="institution-profile-confirm-banner"
      className="mx-3 mt-2 mb-1 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200/90 text-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 print:hidden"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Building2 className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs leading-snug">
          <p className="font-bold text-amber-950">
            {isBn
              ? 'প্রতিষ্ঠানের ধরন ও উপধরন নিশ্চিত করুন (এককালীন)'
              : 'Confirm Institution Type & Subtype (One-time)'}
          </p>
          <p className="text-[11px] text-amber-900/80">
            {isBn
              ? `আপনার বিদ্যমান কোনো ডাটা পরিবর্তিত হবে না। নির্বাচিত প্রোফাইল: ${activeProfile.typeLabelBn} (${activeProfile.subtypeLabelBn})`
              : `Your existing data will remain untouched. Selected profile: ${activeProfile.typeLabelEn} (${activeProfile.subtypeLabelEn})`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <select
          aria-label={isBn ? 'প্রতিষ্ঠানের ধরন' : 'Institution Type'}
          value={selectedType}
          onChange={(e) => handleTypeChange(e.target.value as InstitutionType)}
          className="text-xs font-semibold bg-white border border-amber-300 rounded-lg px-2.5 py-1.5 text-slate-800"
        >
          {INSTITUTION_TYPE_CATALOG.map((item) => (
            <option key={item.type} value={item.type}>
              {isBn ? item.labelBn : item.labelEn}
            </option>
          ))}
        </select>

        <select
          aria-label={isBn ? 'উপধরন' : 'Subtype'}
          value={selectedSubtype}
          onChange={(e) => setSelectedSubtype(e.target.value as InstitutionSubtype)}
          className="text-xs font-semibold bg-white border border-amber-300 rounded-lg px-2.5 py-1.5 text-slate-800"
        >
          {subtypes.map((st) => (
            <option key={st.subtype} value={st.subtype}>
              {isBn ? st.labelBn : st.labelEn}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleConfirm}
          className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{isBn ? 'নিশ্চিত করুন' : 'Confirm'}</span>
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={isBn ? 'পরে করব' : 'Remind later'}
          className="p-1.5 rounded-lg text-amber-800 hover:bg-amber-100 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
