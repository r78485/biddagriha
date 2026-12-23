import {
  getHspFormDefinition,
  HSP_ALLOWED_OTHER_GUARDIAN_RELATIONS,
  HspEvidenceType,
  HspTemplateVersion,
} from './hspFormDefinition';
import {
  HspEvidenceAttachment,
  HspGuardianSelectionType,
  HspPaymentDetails,
  HspPaymentServiceType,
  HspStipendApplication,
} from './hspTypes';
import { MasterLookupItem } from '../../../types';
import { defaultMasterBankPayments } from '../../../constants/masterLookups';
import { isValidMasterMfsProvider } from '../../../utils/bankMfsResolver';

const BN_TO_EN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const EN_TO_BN_DIGITS: Record<string, string> = {
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

/**
 * Converts Bengali digits to ASCII digits and removes spaces/hyphens,
 * STRICTLY preserving all leading zeros (e.g. "০১৭১২৩৪৫৬৭৮" -> "01712345678").
 */
export function normalizeDigitsPreserveLeadingZeros(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  const raw = String(input);
  const converted = raw.replace(/[০-৯]/g, (ch) => BN_TO_EN_DIGITS[ch] ?? ch);
  return converted.replace(/[\s\-]/g, '').trim();
}

/**
 * Converts ASCII digits to Bengali digits while strictly preserving leading zeros.
 */
export function toBengaliDigitsPreserveLeadingZeros(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  return String(input).replace(/[0-9]/g, (ch) => EN_TO_BN_DIGITS[ch] ?? ch);
}

/**
 * Checks if string consists strictly of digits after normalizing Bengali/English digits.
 */
export function isAllDigits(input: string): boolean {
  const normalized = normalizeDigitsPreserveLeadingZeros(input);
  return /^\d+$/.test(normalized);
}

/**
 * Masks sensitive numeric identifiers (NID, Birth Registration, Bank/MFS Account)
 * for lists and audit logs — displays only the last 4 digits.
 */
export function maskSensitiveIdentifier(
  input: string | null | undefined,
  visibleTail = 4
): string {
  const normalized = normalizeDigitsPreserveLeadingZeros(input);
  if (!normalized) return '—';
  if (normalized.length <= visibleTail) {
    return '•'.repeat(normalized.length);
  }
  const maskedLen = Math.max(4, normalized.length - visibleTail);
  return `${'•'.repeat(maskedLen)}${normalized.slice(-visibleTail)}`;
}

/**
 * Produces a safe, PII-masked summary object suitable for security audit logs.
 */
export function sanitizeHspApplicationForAudit(app: HspStipendApplication): Record<string, unknown> {
  const activeAccount =
    app.payment.serviceType === 'mobile_banking'
      ? app.payment.mfsAccountNumber
      : app.payment.serviceType === 'agent_banking'
      ? app.payment.agentAccountNumber
      : app.payment.accountNumber;

  return {
    applicationId: app.id,
    institutionId: app.institutionId,
    studentId: app.studentId,
    admissionSession: app.admissionSession,
    templateVersion: app.templateVersion,
    workflowStatus: app.workflowStatus,
    committeeDecision: app.committeeReview.decision,
    hspMisSyncStatus: app.hspMisSyncStatus,
    revision: app.revision,
    birthRegMasked: maskSensitiveIdentifier(app.studentInfo.birthRegistrationNo),
    guardianNidMasked: maskSensitiveIdentifier(app.selectedGuardian.nid),
    paymentService: app.payment.serviceType || 'none',
    accountMasked: maskSensitiveIdentifier(activeAccount),
  };
}

/**
 * Creates a clean empty payment block.
 */
export function createEmptyPaymentDetails(): HspPaymentDetails {
  return {
    accountOwner: null,
    serviceType: null,
    studentAgentOwnerTickPolicy: 'leave_owner_box_blank',
    bankId: undefined,
    bankName: '',
    branchId: undefined,
    branchName: '',
    routingNumber: '',
    accountHolderName: '',
    accountNumber: '',
    agentBankId: undefined,
    agentBankName: '',
    agentBranchName: '',
    agentAccountHolderName: '',
    agentAccountNumber: '',
    mfsProvider: '',
    mfsAccountNumber: '',
    mfsAccountHolderName: '',
    simRegisteredWithGuardianNid: false,
    mfsOpenedWithGuardianNid: false,
    mfsOwnershipVerified: false,
  };
}

/**
 * Clears inactive payment channel branches when switching serviceType or guardian,
 * ensuring stale data from previous choices NEVER leaks into active payment or PDF.
 */
export function sanitizePaymentForActiveChannel(
  payment: HspPaymentDetails,
  guardianSelection: HspGuardianSelectionType | ''
): HspPaymentDetails {
  const next: HspPaymentDetails = { ...payment };

  // Enforce guardian-coupled owner when guardian switches
  if (guardianSelection === 'other') {
    next.accountOwner = 'student';
    next.serviceType = 'school_banking';
  } else if (
    (guardianSelection === 'father' || guardianSelection === 'mother') &&
    next.accountOwner &&
    next.accountOwner !== 'student' &&
    next.accountOwner !== guardianSelection
  ) {
    next.accountOwner = guardianSelection;
    // Guardian changed => reset account holder & verification flags so stale verification does not carry over
    next.accountHolderName = '';
    next.agentAccountHolderName = '';
    next.mfsAccountHolderName = '';
    next.mfsAccountNumber = '';
    next.simRegisteredWithGuardianNid = false;
    next.mfsOpenedWithGuardianNid = false;
    next.mfsOwnershipVerified = false;
  }

  // Clear inactive service branches
  if (next.serviceType !== 'general_banking' && next.serviceType !== 'school_banking') {
    next.bankId = undefined;
    next.bankName = '';
    next.branchId = undefined;
    next.branchName = '';
    next.routingNumber = '';
    next.accountHolderName = '';
    next.accountNumber = '';
  }

  if (next.serviceType !== 'agent_banking') {
    next.agentBankId = undefined;
    next.agentBankName = '';
    next.agentBranchName = '';
    next.agentAccountHolderName = '';
    next.agentAccountNumber = '';
  }

  if (next.serviceType !== 'mobile_banking') {
    next.mfsProvider = '';
    next.mfsAccountNumber = '';
    next.mfsAccountHolderName = '';
    next.simRegisteredWithGuardianNid = false;
    next.mfsOpenedWithGuardianNid = false;
    next.mfsOwnershipVerified = false;
    next.mfsOwnershipVerifiedAt = undefined;
    next.mfsOwnershipVerifiedBy = undefined;
  }

  return next;
}

/**
 * Helper to toggle multi-select answers with an exclusive "none" option (Q23 & Q28).
 */
export function toggleMultiSelectWithExclusiveNone(
  current: string[] | null | undefined,
  optionValue: string,
  isExclusiveNone: boolean
): string[] {
  const arr = Array.isArray(current) ? [...current] : [];
  if (isExclusiveNone) {
    return arr.includes(optionValue) ? [] : [optionValue];
  }
  const withoutNone = arr.filter((v) => v !== 'none');
  if (withoutNone.includes(optionValue)) {
    return withoutNone.filter((v) => v !== optionValue);
  }
  return [...withoutNone, optionValue];
}

export interface RequiredEvidenceDescriptor {
  evidenceType: HspEvidenceType;
  labelBn: string;
  reasonBn: string;
  fieldId: string;
}

/**
 * Determines every proof document currently required by the application's answers & gender.
 */
export function getRequiredEvidenceTypes(
  app: HspStipendApplication,
  version?: HspTemplateVersion
): RequiredEvidenceDescriptor[] {
  const def = getHspFormDefinition(version || app.templateVersion);
  const required: RequiredEvidenceDescriptor[] = [];

  // Page 1: Third gender proof
  if (app.studentInfo.gender === 'Other') {
    required.push({
      evidenceType: 'third_gender_cert',
      labelBn: 'তৃতীয় লিঙ্গের প্রমাণপত্র',
      reasonBn: 'জেন্ডার ‘তৃতীয় লিঙ্গ’ নির্বাচিত হয়েছে',
      fieldId: 'evidence-third_gender_cert',
    });
  }

  // Page 1: Special Entry (PMEAT Circular 03 Dec 2026) — Institutional Certificate when Father/Mother lacks NID
  const fatherNidUnavailable = app.father?.nidStatus === 'unavailable';
  const motherNidUnavailable = app.mother?.nidStatus === 'unavailable';
  if (fatherNidUnavailable || motherNidUnavailable) {
    const missingWhoBn =
      fatherNidUnavailable && motherNidUnavailable
        ? 'পিতা ও মাতা উভয়ের'
        : fatherNidUnavailable
        ? 'পিতার'
        : 'মাতার';
    required.push({
      evidenceType: 'parent_nid_unavailable_cert',
      labelBn: 'পিতা/মাতার এনআইডি না থাকার প্রাতিষ্ঠানিক প্রত্যয়নপত্র',
      reasonBn: `${missingWhoBn} এনআইডি নেই — ‘নতুন শিক্ষার্থী এন্ট্রি (বিশেষ)’ এর জন্য প্রতিষ্ঠান প্রধানের প্রত্যয়নপত্র আবশ্যক`,
      fieldId: 'evidence-parent_nid_unavailable_cert',
    });
  }

  // Questions Q1–Q30 conditional proofs
  for (const q of def.questions) {
    const rule = q.evidenceRequiredWhen;
    if (!rule) continue;
    const ans = app.familyAnswers[q.key];

    let triggered = false;
    if (rule.answerEquals && ans === rule.answerEquals) {
      triggered = true;
    }
    if (
      rule.anyNonExclusiveSelected &&
      Array.isArray(ans) &&
      ans.some((v) => v && v !== 'none')
    ) {
      triggered = true;
    }

    if (triggered) {
      required.push({
        evidenceType: rule.evidenceType,
        labelBn: rule.evidenceLabelBn,
        reasonBn: `প্রশ্ন ${q.numberBn} এর উত্তরের জন্য আবশ্যক`,
        fieldId: `evidence-${rule.evidenceType}`,
      });
    }
  }

  return required;
}

export interface HspValidationIssue {
  fieldId: string;
  section: 'conflicts' | 'student' | 'parents_guardian' | 'payment' | 'address' | 'family' | 'evidence';
  messageBn: string;
  severity: 'error' | 'warning';
}

function validateNidDigits(nidRaw: string, labelBn: string): string | null {
  const digits = normalizeDigitsPreserveLeadingZeros(nidRaw);
  if (!digits) return `${labelBn} প্রদান করা আবশ্যক।`;
  if (!/^\d+$/.test(digits)) return `${labelBn} শুধুমাত্র সংখ্যা হতে হবে।`;
  if (digits.length === 13) {
    return `${labelBn} ১৩ অঙ্কের; সরকারি নিয়ম অনুযায়ী জন্মসালের ৪ অঙ্ক শুরুতে যোগ করে ১৭ অঙ্কে রূপান্তর করুন।`;
  }
  if (digits.length !== 10 && digits.length !== 17) {
    return `${labelBn} অবশ্যই ১০ অথবা ১৭ অঙ্কের হতে হবে (বর্তমান: ${toBengaliDigitsPreserveLeadingZeros(digits.length)} অঙ্ক)।`;
  }
  return null;
}

/**
 * Comprehensive finalization validator covering Pages 1–5 rules.
 * Draft saves bypass strict blocking; finalization enforces every error.
 */
export function validateHspApplicationForFinalization(
  app: HspStipendApplication,
  evidences: HspEvidenceAttachment[],
  masterBankPayments?: MasterLookupItem[]
): {
  isValid: boolean;
  errors: HspValidationIssue[];
  warnings: HspValidationIssue[];
} {
  const def = getHspFormDefinition(app.templateVersion);
  const issues: HspValidationIssue[] = [];

  const addError = (
    fieldId: string,
    section: HspValidationIssue['section'],
    messageBn: string
  ) => issues.push({ fieldId, section, messageBn, severity: 'error' });

  const addWarning = (
    fieldId: string,
    section: HspValidationIssue['section'],
    messageBn: string
  ) => issues.push({ fieldId, section, messageBn, severity: 'warning' });

  // 0. Unresolved Source Conflicts
  const pendingConflicts = (app.unresolvedConflicts || []).filter((c) => !c.resolvedChoice);
  if (pendingConflicts.length > 0) {
    addError(
      'section-conflicts',
      'conflicts',
      `${toBengaliDigitsPreserveLeadingZeros(pendingConflicts.length)}টি তথ্যের উৎসে অমিল রয়েছে; চূড়ান্ত করার আগে সঠিক মান নির্ধারণ করুন।`
    );
  }

  // 1. Page 1 — Student Personal & Admission Fields
  if (!app.studentInfo.admissionSession?.trim()) {
    addError('field-admissionSession', 'student', 'ভর্তির শিক্ষাবর্ষ/সেশন উল্লেখ করা আবশ্যক।');
  }
  if (!app.studentInfo.currentClassNameBn?.trim()) {
    addError('field-currentClass', 'student', 'শিক্ষার্থীর বর্তমান শ্রেণি নির্ধারিত নেই।');
  }
  const birthRegDigits = normalizeDigitsPreserveLeadingZeros(app.studentInfo.birthRegistrationNo);
  if (!birthRegDigits || !/^\d{17}$/.test(birthRegDigits)) {
    addError(
      'field-birthRegistrationNo',
      'student',
      `শিক্ষার্থীর ১৭ অঙ্কের অনলাইন জন্মসনদ নম্বর আবশ্যক (বর্তমান: ${toBengaliDigitsPreserveLeadingZeros(birthRegDigits.length)} অঙ্ক)।`
    );
  }
  if (!app.studentInfo.dateOfBirth?.trim()) {
    addError('field-dateOfBirth', 'student', 'শিক্ষার্থীর জন্মতারিখ আবশ্যক।');
  }
  if (!app.studentInfo.nameBn?.trim()) {
    addError('field-nameBn', 'student', 'শিক্ষার্থীর বাংলা নাম আবশ্যক।');
  }
  if (!app.studentInfo.nameEn?.trim()) {
    addError('field-nameEn', 'student', 'শিক্ষার্থীর ইংরেজি নাম আবশ্যক।');
  }
  if (!app.studentInfo.gender) {
    addError('field-gender', 'student', 'শিক্ষার্থীর জেন্ডার নির্বাচন করুন।');
  }
  if (!app.studentInfo.birthPlace?.trim()) {
    addError('field-birthPlace', 'student', 'শিক্ষার্থীর জন্মস্থান উল্লেখ করুন।');
  }
  if (!app.studentInfo.religion?.trim()) {
    addError('field-religion', 'student', 'শিক্ষার্থীর ধর্ম উল্লেখ করুন।');
  }
  // Nationality mismatch review check
  const natProfile = (app.studentInfo.nationalityProfileValue || '').trim();
  const isBangladeshi =
    !natProfile ||
    natProfile === 'বাংলাদেশী' ||
    natProfile === 'বাংলাদেশি' ||
    natProfile.toLowerCase() === 'bangladeshi';
  if (!isBangladeshi && !app.studentInfo.nationalityMismatchConfirmed) {
    addError(
      'field-nationality-mismatch',
      'student',
      `প্রোফাইলে জাতীয়তা ‘${natProfile}’ রয়েছে কিন্তু ফরমে মুদ্রিত মান ‘বাংলাদেশী’। যাচাই করে নিশ্চিত করুন।`
    );
  }

  // 2. Page 1 — Father & Mother Information (including PMEAT Special Entry NID availability rules)
  const parentsAlive = app.familyAnswers.q2_parentsAlive;
  const fatherAlive = parentsAlive !== 'only_mother' && parentsAlive !== 'neither_alive';
  const motherAlive = parentsAlive !== 'only_father' && parentsAlive !== 'neither_alive';
  const fatherNidUnavailable = app.father?.nidStatus === 'unavailable';
  const motherNidUnavailable = app.mother?.nidStatus === 'unavailable';
  const bothParentsNidUnavailable = fatherNidUnavailable && motherNidUnavailable;

  if (!app.father.nameBn?.trim()) {
    addError('field-fatherNameBn', 'parents_guardian', 'পিতার বাংলা নাম আবশ্যক।');
  }
  if (!app.father.nameEn?.trim()) {
    addError('field-fatherNameEn', 'parents_guardian', 'পিতার ইংরেজি নাম আবশ্যক।');
  }
  if (fatherNidUnavailable) {
    if (!app.father.nidUnavailableReason) {
      addError(
        'field-fatherNidUnavailableReason',
        'parents_guardian',
        'পিতার এনআইডি না থাকার কারণ নির্বাচন করুন।'
      );
    }
  } else if (fatherAlive) {
    const fNidErr = validateNidDigits(app.father.nid, 'পিতার এনআইডি');
    if (fNidErr) addError('field-fatherNid', 'parents_guardian', fNidErr);
    if (!app.father.dob?.trim()) {
      addError('field-fatherDob', 'parents_guardian', 'পিতার জন্মতারিখ আবশ্যক।');
    }
  } else if (app.father.nid?.trim()) {
    const fNidErr = validateNidDigits(app.father.nid, 'পিতার এনআইডি');
    if (fNidErr) addError('field-fatherNid', 'parents_guardian', fNidErr);
  }

  if (!app.mother.nameBn?.trim()) {
    addError('field-motherNameBn', 'parents_guardian', 'মাতার বাংলা নাম আবশ্যক।');
  }
  if (!app.mother.nameEn?.trim()) {
    addError('field-motherNameEn', 'parents_guardian', 'মাতার ইংরেজি নাম আবশ্যক।');
  }
  if (motherNidUnavailable) {
    if (!app.mother.nidUnavailableReason) {
      addError(
        'field-motherNidUnavailableReason',
        'parents_guardian',
        'মাতার এনআইডি না থাকার কারণ নির্বাচন করুন।'
      );
    }
  } else if (motherAlive) {
    const mNidErr = validateNidDigits(app.mother.nid, 'মাতার এনআইডি');
    if (mNidErr) addError('field-motherNid', 'parents_guardian', mNidErr);
    if (!app.mother.dob?.trim()) {
      addError('field-motherDob', 'parents_guardian', 'মাতার জন্মতারিখ আবশ্যক।');
    }
  } else if (app.mother.nid?.trim()) {
    const mNidErr = validateNidDigits(app.mother.nid, 'মাতার এনআইডি');
    if (mNidErr) addError('field-motherNid', 'parents_guardian', mNidErr);
  }

  // 3. Page 1–2 — Guardian Selection & Rules (Regular + Special Entry 02a / 02b)
  const gSel = app.guardianSelection;
  if (!gSel) {
    addError('field-guardianSelection', 'parents_guardian', 'শিক্ষার্থীর অভিভাবক (পিতা/মাতা/অন্যান্য) নির্বাচন করুন।');
  } else {
    if (gSel === 'other') {
      const canUseOtherGuardian = parentsAlive === 'neither_alive' || bothParentsNidUnavailable;
      if (!canUseOtherGuardian) {
        addError(
          'field-guardianSelection',
          'parents_guardian',
          'পিতা বা মাতার বৈধ এনআইডি থাকা অবস্থায় ‘অন্যান্য অভিভাবক’ নির্বাচন করা যাবে না (উভয় মৃত অথবা উভয়ের এনআইডি না থাকলেই কেবল প্রযোজ্য)।'
        );
      }
      const validRel = HSP_ALLOWED_OTHER_GUARDIAN_RELATIONS.some(
        (r) => r.value === app.otherGuardianRelation
      );
      if (!validRel) {
        addError(
          'field-otherGuardianRelation',
          'parents_guardian',
          'অন্যান্য অভিভাবকের সম্পর্ক অবশ্যই আপন ভাই, আপন বোন, দাদা, দাদী, নানা অথবা নানী হতে হবে।'
        );
      }
    } else if (gSel === 'father') {
      if (fatherNidUnavailable) {
        addError(
          'field-guardianSelection',
          'parents_guardian',
          'পিতার এনআইডি নেই; অনুচ্ছেদ ০২(ক) অনুযায়ী বৈধ এনআইডি-ধারী মাতা অথবা অনুমোদিত অভিভাবক নির্বাচন করুন।'
        );
      } else if (parentsAlive && !fatherAlive) {
        addError(
          'field-guardianSelection',
          'parents_guardian',
          'প্রশ্ন ০২ অনুযায়ী পিতা জীবিত নন; জীবিত মাতা অথবা অনুমোদিত অভিভাবক নির্বাচন করুন।'
        );
      }
    } else if (gSel === 'mother') {
      if (motherNidUnavailable) {
        addError(
          'field-guardianSelection',
          'parents_guardian',
          'মাতার এনআইডি নেই; অনুচ্ছেদ ০২(ক) অনুযায়ী বৈধ এনআইডি-ধারী পিতা অথবা অনুমোদিত অভিভাবক নির্বাচন করুন।'
        );
      } else if (parentsAlive && !motherAlive) {
        addError(
          'field-guardianSelection',
          'parents_guardian',
          'প্রশ্ন ০২ অনুযায়ী মাতা জীবিত নন; জীবিত পিতা অথবা অনুমোদিত অভিভাবক নির্বাচন করুন।'
        );
      }
    }
  }

  // Selected Guardian Details (Page 2 top table)
  const gNidErr = validateNidDigits(app.selectedGuardian.nid, 'নির্বাচিত অভিভাবকের এনআইডি');
  if (gNidErr) addError('field-guardianNid', 'parents_guardian', gNidErr);
  if (!app.selectedGuardian.dob?.trim()) {
    addError('field-guardianDob', 'parents_guardian', 'নির্বাচিত অভিভাবকের জন্মতারিখ আবশ্যক।');
  }
  if (!app.selectedGuardian.nameBn?.trim()) {
    addError('field-guardianNameBn', 'parents_guardian', 'নির্বাচিত অভিভাবকের বাংলা নাম আবশ্যক।');
  }
  if (!app.selectedGuardian.nameEn?.trim()) {
    addError('field-guardianNameEn', 'parents_guardian', 'নির্বাচিত অভিভাবকের ইংরেজি নাম আবশ্যক।');
  }
  const gMobile = normalizeDigitsPreserveLeadingZeros(app.selectedGuardian.mobile);
  if (!gMobile || !/^01\d{9}$/.test(gMobile)) {
    addError('field-guardianMobile', 'parents_guardian', 'নির্বাচিত অভিভাবকের ১১ অঙ্কের বৈধ মোবাইল নম্বর (০১ দিয়ে শুরু) আবশ্যক।');
  }
  if (!app.selectedGuardian.occupation?.trim()) {
    addError('field-guardianOccupation', 'parents_guardian', 'নির্বাচিত অভিভাবকের পেশা উল্লেখ করুন।');
  }

  // 4. Page 2 & Page 5 — Payment Account Validation
  const pay = app.payment;
  if (!pay.serviceType) {
    addError('field-paymentServiceType', 'payment', 'আর্থিক সেবার ধরন (জেনারেল/স্কুল/এজেন্ট/মোবাইল ব্যাংকিং) নির্বাচন করুন।');
  }
  if (!pay.accountOwner) {
    addError('field-paymentAccountOwner', 'payment', 'হিসাবধারীর মালিকানা (পিতা/মাতা/শিক্ষার্থী) নির্বাচন করুন।');
  }

  if (pay.serviceType && pay.accountOwner) {
    // Rule 2: Other guardian => Student's own Online School Banking mandatory
    if (gSel === 'other') {
      if (pay.serviceType !== 'school_banking' || pay.accountOwner !== 'student') {
        addError(
          'field-paymentServiceType',
          'payment',
          'অন্যান্য অভিভাবক নির্বাচনের ক্ষেত্রে আবশ্যিকভাবে শিক্ষার্থীর নিজ নামীয় অনলাইন স্কুল ব্যাংকিং হিসাব নির্বাচন করতে হবে।'
        );
      }
    }

    // Rule 1a: General Banking => selected Father/Mother
    if (pay.serviceType === 'general_banking') {
      if (pay.accountOwner === 'student') {
        addError(
          'field-paymentAccountOwner',
          'payment',
          'জেনারেল ব্যাংকিং একাউন্ট শিক্ষার্থীর নামে হতে পারবে না; নির্বাচিত পিতা বা মাতার নামে হতে হবে।'
        );
      } else if (gSel && gSel !== 'other' && pay.accountOwner !== gSel) {
        addError(
          'field-paymentAccountOwner',
          'payment',
          'জেনারেল ব্যাংকিং একাউন্ট অবশ্যই নির্বাচিত অভিভাবকের (পিতা/মাতা) নিজ নামে হতে হবে।'
        );
      }
      if (!pay.bankName?.trim()) addError('field-bankName', 'payment', 'ব্যাংকের নাম নির্বাচন করুন।');
      if (!pay.branchName?.trim()) addError('field-branchName', 'payment', 'ব্যাংকের শাখার নাম উল্লেখ করুন।');
      if (!pay.accountHolderName?.trim()) addError('field-accountHolderName', 'payment', 'একাউন্টধারীর নাম আবশ্যক।');
      const acc = normalizeDigitsPreserveLeadingZeros(pay.accountNumber);
      if (!acc || !/^\d{13,17}$/.test(acc)) {
        addError(
          'field-accountNumber',
          'payment',
          `ব্যাংক একাউন্ট নম্বর ১৩ থেকে ১৭ অঙ্কের হতে হবে (বর্তমান: ${toBengaliDigitsPreserveLeadingZeros(acc.length)} অঙ্ক)।`
        );
      }
    }

    // Rule 1b: School Banking => Student's own name
    if (pay.serviceType === 'school_banking') {
      if (pay.accountOwner !== 'student') {
        addError(
          'field-paymentAccountOwner',
          'payment',
          'স্কুল ব্যাংকিং একাউন্ট অবশ্যই শিক্ষার্থীর নিজের নামে হতে হবে।'
        );
      }
      if (!pay.bankName?.trim()) addError('field-bankName', 'payment', 'ব্যাংকের নাম নির্বাচন করুন।');
      if (!pay.branchName?.trim()) addError('field-branchName', 'payment', 'ব্যাংকের শাখার নাম উল্লেখ করুন।');
      if (!pay.accountHolderName?.trim()) addError('field-accountHolderName', 'payment', 'একাউন্টধারীর নাম আবশ্যক।');
      const acc = normalizeDigitsPreserveLeadingZeros(pay.accountNumber);
      if (!acc || !/^\d{13,17}$/.test(acc)) {
        addError(
          'field-accountNumber',
          'payment',
          `স্কুল ব্যাংকিং একাউন্ট নম্বর ১৩ থেকে ১৭ অঙ্কের হতে হবে (বর্তমান: ${toBengaliDigitsPreserveLeadingZeros(acc.length)} অঙ্ক)।`
        );
      }
    }

    // Rule 3: Agent Banking => Student OR selected Parent
    if (pay.serviceType === 'agent_banking') {
      if (pay.accountOwner !== 'student' && gSel && gSel !== 'other' && pay.accountOwner !== gSel) {
        addError(
          'field-paymentAccountOwner',
          'payment',
          'এজেন্ট ব্যাংকিং একাউন্ট শিক্ষার্থী অথবা নির্বাচিত অভিভাবকের (পিতা/মাতা) নামে হতে হবে।'
        );
      }
      if (pay.accountOwner === 'student') {
        addWarning(
          'field-studentAgentPolicy',
          'payment',
          'পৃষ্ঠা ৫ (নিয়ম ৩) শিক্ষার্থীর নামে এজেন্ট ব্যাংকিং অনুমোদন করে, কিন্তু পৃষ্ঠা ২-এর মালিকানা ঘর ‘নিজ নামীয় স্কুল ব্যাংকিং’ লেখা। অনুমোদিত মুদ্রণ ব্যাখ্যা যাচাই করুন।'
        );
      }
      if (!pay.agentBankName?.trim()) addError('field-agentBankName', 'payment', 'এজেন্ট ব্যাংকের নাম নির্বাচন করুন।');
      if (!pay.agentBranchName?.trim()) addError('field-agentBranchName', 'payment', 'এজেন্ট ব্যাংকিং শাখার নাম উল্লেখ করুন।');
      if (!pay.agentAccountHolderName?.trim()) addError('field-agentAccountHolderName', 'payment', 'এজেন্ট একাউন্টধারীর নাম আবশ্যক।');
      const acc = normalizeDigitsPreserveLeadingZeros(pay.agentAccountNumber);
      if (!acc || !/^\d{13,17}$/.test(acc)) {
        addError(
          'field-agentAccountNumber',
          'payment',
          `এজেন্ট ব্যাংকিং একাউন্ট নম্বর ১৩ থেকে ১৭ অঙ্কের হতে হবে (বর্তমান: ${toBengaliDigitsPreserveLeadingZeros(acc.length)} অঙ্ক)।`
        );
      }
    }

    // Rule 4: Mobile Banking => selected Parent ONLY + explicit NID SIM & Account ownership verification
    if (pay.serviceType === 'mobile_banking') {
      if (pay.accountOwner === 'student') {
        addError(
          'field-paymentAccountOwner',
          'payment',
          'মোবাইল ব্যাংকিং হিসাব শিক্ষার্থীর নামে নয়; নির্বাচিত পিতা বা মাতার নামে ও তাঁর এনআইডি দিয়ে খোলা হতে হবে।'
        );
      } else if (gSel && gSel !== 'other' && pay.accountOwner !== gSel) {
        addError(
          'field-paymentAccountOwner',
          'payment',
          'মোবাইল ব্যাংকিং হিসাব অবশ্যই নির্বাচিত অভিভাবকের (পিতা/মাতা) নামে হতে হবে।'
        );
      }
      const activeMasterPayments =
        masterBankPayments && masterBankPayments.length > 0
          ? masterBankPayments
          : defaultMasterBankPayments;
      const validProvider = isValidMasterMfsProvider(pay.mfsProvider, activeMasterPayments);
      if (!validProvider) {
        addError('field-mfsProvider', 'payment', 'মাস্টার ডাটা থেকে বৈধ মোবাইল ব্যাংকিং (MFS) সেবার নাম নির্বাচন করুন।');
      }
      const mfsAcc = normalizeDigitsPreserveLeadingZeros(pay.mfsAccountNumber);
      if (!mfsAcc || !/^01\d{9}$/.test(mfsAcc)) {
        addError(
          'field-mfsAccountNumber',
          'payment',
          `মোবাইল ব্যাংকিং একাউন্ট নম্বর ১১ অঙ্কের (০১ দিয়ে শুরু) হতে হবে (বর্তমান: ${toBengaliDigitsPreserveLeadingZeros(mfsAcc.length)} অঙ্ক)।`
        );
      }
      if (!pay.mfsAccountHolderName?.trim()) {
        addError('field-mfsAccountHolderName', 'payment', 'মোবাইল ব্যাংকিং একাউন্টধারীর নাম আবশ্যক।');
      }
      if (!pay.simRegisteredWithGuardianNid || !pay.mfsOpenedWithGuardianNid || !pay.mfsOwnershipVerified) {
        addError(
          'field-mfsOwnershipVerified',
          'payment',
          'মোবাইল ব্যাংকিংয়ের সিম ও একাউন্ট নির্বাচিত পিতা/মাতার এনআইডি দিয়ে নিবন্ধিত ও মালিকানা যাচাইকৃত মর্মে নিশ্চিত করা আবশ্যক (শুধু ১১ অঙ্কের নম্বর পর্যাপ্ত নয়)।'
        );
      }
    }
  }

  // 5. Page 3 — Permanent & Present Address + Institution Info
  const perm = app.permanentAddress;
  if (!perm.divisionBn?.trim() || !perm.districtBn?.trim() || !perm.upazilaBn?.trim() || !perm.villageOrHouseBn?.trim()) {
    addError('section-address-permanent', 'address', 'স্থায়ী ঠিকানার বিভাগ, জেলা, উপজেলা/থানা এবং গ্রাম/বাসার নম্বর পূর্ণ করুন।');
  }
  const pres = app.presentAddressSameAsPermanent ? perm : app.presentAddress;
  if (!pres.divisionBn?.trim() || !pres.districtBn?.trim() || !pres.upazilaBn?.trim() || !pres.villageOrHouseBn?.trim()) {
    addError('section-address-present', 'address', 'বর্তমান ঠিকানার বিভাগ, জেলা, উপজেলা/থানা এবং গ্রাম/বাসার নম্বর পূর্ণ করুন।');
  }
  if (!app.institutionInfo.nameBn?.trim() || !app.institutionInfo.eiin?.trim()) {
    addError('section-institution', 'student', 'প্রতিষ্ঠানের নাম ও EIIN নম্বর সেটিংসে যুক্ত থাকা আবশ্যক।');
  }

  // 6. Page 3–4 — All 30 (or 29 in V1) Family Financial Questions
  for (const q of def.questions) {
    const val = app.familyAnswers[q.key];

    if (q.number === 17) {
      const actualMembers = app.familyAnswers.q17_actualFamilyMembers;
      const hasValidChoice = val === '3' || val === '4' || val === '5' || val === '6';
      const hasValidActual = typeof actualMembers === 'number' && actualMembers >= 1 && Number.isInteger(actualMembers);

      if (!hasValidChoice && !hasValidActual) {
        addError(`field-${q.key}`, 'family', `প্রশ্ন ${q.numberBn}: পরিবারের সদস্যসংখ্যা উল্লেখ করুন।`);
      } else if (hasValidActual && ![3, 4, 5, 6].includes(actualMembers!)) {
        if (hasValidChoice) {
          addError(
            `field-${q.key}`,
            'family',
            `প্রশ্ন ${q.numberBn}: প্রকৃত সদস্যসংখ্যা ${toBengaliDigitsPreserveLeadingZeros(actualMembers)} জন হওয়ায় ভুল বিকল্প নির্বাচন করবেন না; প্রকৃত মান সংরক্ষণ করুন।`
          );
        } else {
          addWarning(
            `field-${q.key}`,
            'family',
            `প্রশ্ন ${q.numberBn}: প্রকৃত সদস্যসংখ্যা ${toBengaliDigitsPreserveLeadingZeros(actualMembers)} জন, যা ফরমের ৩–৬ বিকল্পের বাইরে। প্রকৃত মান পর্যালোচনায় সংরক্ষিত আছে।`
          );
        }
      }
      continue;
    }

    if (q.answerType === 'multi_exclusive_none') {
      const list = Array.isArray(val) ? val : [];
      if (list.length === 0) {
        addError(`field-${q.key}`, 'family', `প্রশ্ন ${q.numberBn}: কমপক্ষে একটি বিকল্প নির্বাচন করুন।`);
      } else if (list.includes('none') && list.length > 1) {
        addError(
          `field-${q.key}`,
          'family',
          `প্রশ্ন ${q.numberBn}: ‘কোনটি না / কোনো কার্ড নেই’ এর সাথে অন্য বিকল্প একসাথে নির্বাচন করা যাবে না।`
        );
      }
      continue;
    }

    if (val === null || val === undefined || val === '') {
      addError(`field-${q.key}`, 'family', `প্রশ্ন ${q.numberBn}: উত্তর নির্বাচন করা আবশ্যক।`);
      continue;
    }

    // Q1 consistency check (Regular + Special Entry Rule 02b)
    if (
      q.number === 1 &&
      val === 'other' &&
      parentsAlive &&
      parentsAlive !== 'neither_alive' &&
      !bothParentsNidUnavailable
    ) {
      addError(
        `field-${q.key}`,
        'family',
        'প্রশ্ন ০১: পিতা-মাতার বৈধ এনআইডি থাকা অবস্থায় খরচ বহনকারী হিসেবে ‘অন্যান্য অভিভাবক’ প্রযোজ্য নয়।'
      );
    }

    // Detail field check (Q19 ethnic group name)
    if (q.detailFieldWhen && val === q.detailFieldWhen.answerEquals) {
      const detailVal = String(app.familyAnswers[q.detailFieldWhen.detailKey] || '').trim();
      if (!detailVal) {
        addError(
          `field-${q.detailFieldWhen.detailKey}`,
          'family',
          `প্রশ্ন ${q.numberBn}: ${q.detailFieldWhen.detailLabelBn} উল্লেখ করা আবশ্যক।`
        );
      }
    }
  }

  // 7. Required Conditional Evidences
  const requiredEvidences = getRequiredEvidenceTypes(app);
  const uploadedTypes = new Set(evidences.map((e) => e.evidenceType));
  for (const req of requiredEvidences) {
    if (!uploadedTypes.has(req.evidenceType)) {
      addError(req.fieldId, 'evidence', `প্রয়োজনীয় প্রমাণপত্র সংযুক্ত নেই: ${req.labelBn} (${req.reasonBn})।`);
    }
  }

  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}
