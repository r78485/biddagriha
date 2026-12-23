import { AuthorityLogoCode, AuthorityLogoItem } from '../types';

/**
 * Canonical relational authority slots for institutional & government forms.
 * NOTE: logoDataUrl starts strictly empty ('') — ZERO dummy or hardcoded image data.
 * Admins upload official authority logos once in System Settings -> কর্তৃপক্ষের লোগো,
 * and every form/report across the system resolves them dynamically by relational code.
 */
export const DEFAULT_AUTHORITY_LOGO_SLOTS: AuthorityLogoItem[] = [
  {
    id: 'auth_govt',
    code: 'govt',
    name: 'Government of Bangladesh',
    nameBn: 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার',
    shortLabelBn: 'বাংলাদেশ সরকার',
    usageModulesBn: 'উপবৃত্তি আবেদন ফরম, রাজস্ব বৃত্তি ফরম, সরকারি চিঠিপত্র ও রেজিস্টার',
    logoDataUrl: '',
    isSystem: true,
  },
  {
    id: 'auth_pm_trust',
    code: 'pm_trust',
    name: "Prime Minister's Education Assistance Trust (PMEAT)",
    nameBn: 'প্রধানমন্ত্রীর শিক্ষা সহায়তা ট্রাস্ট (PMEAT)',
    shortLabelBn: 'শিক্ষা সহায়তা ট্রাস্ট',
    usageModulesBn: 'সমন্বিত উপবৃত্তি (HSP) ৫-পৃষ্ঠার আবেদন ফরম ও উপবৃত্তি রেজিস্টার',
    logoDataUrl: '',
    isSystem: true,
  },
  {
    id: 'auth_dshe',
    code: 'dshe',
    name: 'Directorate of Secondary and Higher Education (DSHE)',
    nameBn: 'মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর (মাউশি)',
    shortLabelBn: 'মাউশি (DSHE)',
    usageModulesBn: 'রাজস্ব খাতভুক্ত বৃত্তি ফরম, প্রতিবেদন ও অফিসিয়াল নথিপত্র',
    logoDataUrl: '',
    isSystem: true,
  },
  {
    id: 'auth_board',
    code: 'board',
    name: 'Education Board',
    nameBn: 'মাধ্যমিক ও উচ্চ মাধ্যমিক শিক্ষা বোর্ড',
    shortLabelBn: 'শিক্ষা বোর্ড',
    usageModulesBn: 'প্রশংসাপত্র, বোর্ড ফরম, বৃত্তি ও একাডেমিক নথি',
    logoDataUrl: '',
    isSystem: true,
  },
  {
    id: 'auth_moe',
    code: 'moe',
    name: 'Ministry of Education',
    nameBn: 'শিক্ষা মন্ত্রণালয়',
    shortLabelBn: 'শিক্ষা মন্ত্রণালয়',
    usageModulesBn: 'মন্ত্রণালয়ের ফরম, পরিপত্র ও প্রাতিষ্ঠানিক রিপোর্ট',
    logoDataUrl: '',
    isSystem: true,
  },
  {
    id: 'auth_bmeb',
    code: 'bmeb',
    name: 'Bangladesh Madrasah Education Board / Directorate',
    nameBn: 'বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড / অধিদপ্তর',
    shortLabelBn: 'মাদ্রাসা শিক্ষা বোর্ড',
    usageModulesBn: 'মাদ্রাসা ধারার ফরম, বৃত্তি ও সনদপত্র',
    logoDataUrl: '',
    isSystem: true,
  },
  {
    id: 'auth_bteb',
    code: 'bteb',
    name: 'Bangladesh Technical Education Board (BTEB)',
    nameBn: 'বাংলাদেশ কারিগরি শিক্ষা বোর্ড (BTEB)',
    shortLabelBn: 'কারিগরি শিক্ষা বোর্ড',
    usageModulesBn: 'কারিগরি ধারার ফরম, বৃত্তি ও সনদপত্র',
    logoDataUrl: '',
    isSystem: true,
  },
];

/**
 * Ensures all canonical system authority slots exist alongside any user-created custom authorities,
 * preserving every uploaded logoDataUrl.
 */
export function mergeAuthorityLogoSlots(existing?: AuthorityLogoItem[]): AuthorityLogoItem[] {
  const list = Array.isArray(existing) ? existing : [];
  const byIdOrCode = new Map<string, AuthorityLogoItem>();

  for (const slot of DEFAULT_AUTHORITY_LOGO_SLOTS) {
    const saved = list.find((item) => item.id === slot.id || item.code === slot.code);
    byIdOrCode.set(slot.id, saved ? { ...slot, ...saved, isSystem: true } : { ...slot });
  }

  for (const item of list) {
    if (!item || !item.id) continue;
    const isAlreadyMatched = DEFAULT_AUTHORITY_LOGO_SLOTS.some(
      (s) => s.id === item.id || s.code === item.code
    );
    if (!isAlreadyMatched) {
      byIdOrCode.set(item.id, item);
    }
  }

  return Array.from(byIdOrCode.values());
}

/**
 * Relationally resolves an authority's uploaded logoDataUrl by its canonical code or ID.
 * Falls back cleanly to legacy scholarshipSettings logos if present, otherwise returns ''.
 */
export function resolveAuthorityLogoUrl(
  codeOrId: AuthorityLogoCode,
  authorityLogos?: AuthorityLogoItem[],
  legacyScholarshipSettings?: { pmeatLogo?: string; dsheLogo?: string }
): string {
  const list = Array.isArray(authorityLogos) ? authorityLogos : [];
  const found = list.find(
    (item) => item.code === codeOrId || item.id === codeOrId
  );
  if (found?.logoDataUrl && found.logoDataUrl.trim()) {
    return found.logoDataUrl.trim();
  }

  if (codeOrId === 'pm_trust' && legacyScholarshipSettings?.pmeatLogo) {
    return legacyScholarshipSettings.pmeatLogo;
  }
  if (codeOrId === 'dshe' && legacyScholarshipSettings?.dsheLogo) {
    return legacyScholarshipSettings.dsheLogo;
  }

  return '';
}
