import {
  EffectiveWithdrawalPolicy,
  TransferApplicantRelation,
  TransferApplicationStatus,
  TransferCopyType,
  WithdrawalModuleSettings,
  WithdrawalReasonItem,
} from '../types/withdrawal';
import { DatabaseProvider } from '../db/DatabaseProvider';

export const WITHDRAWAL_SETTINGS_KEY = 'withdrawalSettings';
const LOCAL_SETTINGS_FALLBACK_KEY = 'biddalok_withdrawal_settings_v1';

/**
 * Single canonical source of institutional withdrawal reasons.
 * Reference TC includes: "বাসস্থান পরিবর্তন" and "অভিভাবকের অভিপ্রায়".
 */
export const DEFAULT_WITHDRAWAL_REASONS: WithdrawalReasonItem[] = [
  {
    id: 'reason_residence_change',
    labelBn: 'বাসস্থান পরিবর্তন',
    labelEn: 'Change of Residence',
    narrativePhraseBn: 'বাসস্থান পরিবর্তনজনিত কারণে সে বিদ্যালয় থেকে পরিত্যাগ করে।',
    showOnCertificateCheckbox: true,
    isSystem: true,
    isActive: true,
  },
  {
    id: 'reason_guardian_wish',
    labelBn: 'অভিভাবকের অভিপ্রায়',
    labelEn: "Guardian's Wish",
    narrativePhraseBn: 'অভিভাবকের অভিপ্রায় অনুযায়ী সে বিদ্যালয় থেকে পরিত্যাগ করে।',
    showOnCertificateCheckbox: true,
    isSystem: true,
    isActive: true,
  },
  {
    id: 'reason_other_institution',
    labelBn: 'অন্য প্রতিষ্ঠানে ভর্তি/বদলি',
    labelEn: 'Transfer to Another Institution',
    narrativePhraseBn: 'অন্য প্রতিষ্ঠানে ভর্তির উদ্দেশ্যে সে বিদ্যালয় থেকে পরিত্যাগ করে।',
    showOnCertificateCheckbox: false,
    isSystem: true,
    isActive: true,
  },
  {
    id: 'reason_other',
    labelBn: 'অন্যান্য নথিভুক্ত কারণ',
    labelEn: 'Other Documented Reason',
    narrativePhraseBn: 'নথিভুক্ত কারণবশত সে বিদ্যালয় থেকে পরিত্যাগ করে।',
    showOnCertificateCheckbox: false,
    isSystem: true,
    isActive: true,
  },
];

export const DEFAULT_WITHDRAWAL_SETTINGS: WithdrawalModuleSettings = {
  withdrawalReasons: DEFAULT_WITHDRAWAL_REASONS,
  effectiveWithdrawalPolicy: 'on_issuance',
  allowApprovalWithOutstandingDues: false,
  tcNumberPrefix: '',
  memoPrefix: '',
  registerPaperSize: 'a4',
  publicVerificationBaseUrl: '',
  publicSubmissionEndpointUrl: '',
  enablePublicOnlineApplication: false,
  includeDigitalSignatureOnTc: false,
};

/**
 * Validated canonical workflow state machine transitions.
 * Prevents skipping approval/issuance stages without authorized transitions.
 */
export const ALLOWED_STATUS_TRANSITIONS: Record<
  TransferApplicationStatus,
  readonly TransferApplicationStatus[]
> = {
  draft: ['submitted', 'cancelled'],
  submitted: ['under_review', 'cancelled'],
  under_review: ['approved', 'correction_required', 'rejected', 'cancelled'],
  correction_required: ['submitted', 'under_review', 'cancelled'],
  approved: ['issued', 'under_review', 'cancelled'],
  rejected: ['under_review'], // Authorized reconsideration only
  issued: ['delivered', 'revoked'],
  delivered: ['completed', 'revoked'],
  completed: ['revoked'],
  cancelled: [],
  revoked: [],
};

export const ACTIVE_APPLICATION_STATUSES: ReadonlySet<TransferApplicationStatus> = new Set([
  'draft',
  'submitted',
  'under_review',
  'correction_required',
  'approved',
  'issued',
]);

export const APPLICATION_STATUS_LABELS_BN: Record<TransferApplicationStatus, string> = {
  draft: 'খসড়া',
  submitted: 'জমাকৃত',
  under_review: 'পর্যালোচনাধীন',
  correction_required: 'সংশোধন প্রয়োজন',
  approved: 'অনুমোদিত',
  rejected: 'নামঞ্জুর',
  issued: 'সনদ ইস্যুকৃত',
  delivered: 'বিতরণকৃত',
  completed: 'সম্পন্ন',
  cancelled: 'বাতিলকৃত',
  revoked: 'প্রত্যাহৃত / বাতিল',
};

export const COPY_TYPE_LABELS_BN: Record<TransferCopyType, string> = {
  original: 'মূল কপি',
  office_copy: 'অফিস কপি',
  reprint: 'পুনর্মুদ্রিত কপি',
  corrected: 'সংশোধিত কপি',
  revoked: 'বাতিল কপি',
};

export const APPLICANT_RELATION_LABELS_BN: Record<TransferApplicantRelation, string> = {
  father: 'পিতা',
  mother: 'মাতা',
  guardian: 'অভিভাবক',
  self: 'শিক্ষার্থী নিজে',
  authorized_representative: 'অনুমোদিত প্রতিনিধি',
};

export const EFFECTIVE_POLICY_LABELS_BN: Record<EffectiveWithdrawalPolicy, string> = {
  on_approval: 'আবেদন অনুমোদনের পর',
  on_issuance: 'সনদ ইস্যু করার পর (সুপারিশকৃত)',
  on_delivery: 'সনদ বিতরণ নিশ্চিত হওয়ার পর',
};

export function normalizeWithdrawalSettings(
  raw?: Partial<WithdrawalModuleSettings> | null
): WithdrawalModuleSettings {
  const mergedReasons =
    Array.isArray(raw?.withdrawalReasons) && raw.withdrawalReasons.length > 0
      ? raw.withdrawalReasons
      : DEFAULT_WITHDRAWAL_REASONS;

  return {
    ...DEFAULT_WITHDRAWAL_SETTINGS,
    ...(raw || {}),
    withdrawalReasons: mergedReasons,
  };
}

let memoryWithdrawalSettings: WithdrawalModuleSettings | null = null;

export async function loadWithdrawalSettings(): Promise<WithdrawalModuleSettings> {
  try {
    const stored = await DatabaseProvider.getSettings(WITHDRAWAL_SETTINGS_KEY);
    if (stored) {
      const normalized = normalizeWithdrawalSettings(stored as Partial<WithdrawalModuleSettings>);
      memoryWithdrawalSettings = normalized;
      return normalized;
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const ls = typeof window !== 'undefined' ? window.localStorage : (globalThis as any).localStorage;
    if (ls && typeof ls.getItem === 'function') {
      const raw = ls.getItem(LOCAL_SETTINGS_FALLBACK_KEY);
      if (raw) {
        const normalized = normalizeWithdrawalSettings(JSON.parse(raw));
        memoryWithdrawalSettings = normalized;
        return normalized;
      }
    }
  } catch {
    // Ignore corrupt or unavailable localStorage
  }

  if (memoryWithdrawalSettings) {
    return normalizeWithdrawalSettings(memoryWithdrawalSettings);
  }

  return normalizeWithdrawalSettings(null);
}

export async function saveWithdrawalSettings(
  settings: WithdrawalModuleSettings
): Promise<WithdrawalModuleSettings> {
  const normalized = normalizeWithdrawalSettings(settings);
  memoryWithdrawalSettings = normalized;
  try {
    await DatabaseProvider.saveSettings(WITHDRAWAL_SETTINGS_KEY, normalized);
  } catch {
    // Fallback below
  }
  try {
    const ls = typeof window !== 'undefined' ? window.localStorage : (globalThis as any).localStorage;
    if (ls && typeof ls.setItem === 'function') {
      ls.setItem(LOCAL_SETTINGS_FALLBACK_KEY, JSON.stringify(normalized));
    }
  } catch {
    // Ignore storage quota or headless localStorage issues
  }
  return normalized;
}
