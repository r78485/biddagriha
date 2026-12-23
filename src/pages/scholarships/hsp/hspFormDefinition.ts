/**
 * বিদ্যালোক • সমন্বিত উপবৃত্তি কর্মসূচি (HSP - PMEAT)
 * সংস্করণযুক্ত একক ফরম সংজ্ঞা (Single Source of Truth for UI, Validation & 5-Page PDF)
 * রেফারেন্স: প্রধানমন্ত্রীর শিক্ষা সহায়তা ট্রাস্ট — উপবৃত্তির আবেদন ফরম (পৃষ্ঠা ১–৫)
 */
import { MasterLookupItem } from '../../../types';
import { defaultMasterBankPayments } from '../../../constants/masterLookups';
import { resolveMasterMfsLabelBn } from '../../../utils/bankMfsResolver';

export type HspTemplateVersion = 'HSP-PMEAT-2026-V2' | 'HSP-PMEAT-2026-V1';

export const CURRENT_HSP_TEMPLATE_VERSION: HspTemplateVersion = 'HSP-PMEAT-2026-V2';

export type HspQuestionAnswerType =
  | 'single'
  | 'boolean'
  | 'multi_exclusive_none';

export interface HspQuestionOption {
  value: string;
  labelBn: string;
  isExclusiveNone?: boolean;
}

export interface HspQuestionDefinition {
  number: number; // 1..30
  numberBn: string; // '০১'..'৩০'
  key: string; // canonical key in familyAnswers
  page: 3 | 4;
  questionBn: string;
  helperNoteBn?: string;
  answerType: HspQuestionAnswerType;
  options: HspQuestionOption[];
  evidenceRequiredWhen?: {
    answerEquals?: string; // e.g. 'yes', 'neither_alive'
    anyNonExclusiveSelected?: boolean; // e.g. Q28 any card selected
    evidenceType: HspEvidenceType;
    evidenceLabelBn: string;
  };
  detailFieldWhen?: {
    answerEquals: string; // e.g. Q19 'yes'
    detailKey: string; // 'q19_ethnicGroupName'
    detailLabelBn: string;
  };
  allowOutOfRangeActualValue?: {
    rawKey: string; // e.g. 'q17_actualFamilyMembers'
    allowedNumericValues: number[]; // [3, 4, 5, 6]
    hintBn: string;
  };
  categoryGroup: 'family' | 'health_priority' | 'income_assets' | 'living_cards';
}

export type HspEvidenceType =
  | 'third_gender_cert'
  | 'parents_death_cert'
  | 'parent_nid_unavailable_cert'
  | 'q7_student_disability_card'
  | 'q8_student_chronic_illness'
  | 'q9_guardian_disability_card'
  | 'q10_guardian_chronic_illness'
  | 'q11_family_member_illness'
  | 'q28_social_safety_card'
  | 'q29_freedom_fighter_cert'
  | 'q30_july_fighter_cert';

export interface HspParentNidUnavailableReasonOption {
  value: import('../../../types').ParentNidUnavailableReason;
  labelBn: string;
  labelEn: string;
  /** Formal Bengali clause used inside the institutional certificate body */
  certificateClauseBn: string;
}

/**
 * Single Source of Truth for Parent NID Unavailability reasons (PMEAT HSP Special Entry Circular).
 * Used across Student Enrollment, Student Profile, HSP Stipend Workspace, Validation, and Certificate PDF.
 */
export const HSP_PARENT_NID_UNAVAILABLE_REASONS: readonly HspParentNidUnavailableReasonOption[] = [
  {
    value: 'deceased',
    labelBn: 'মৃত (ইন্তেকাল করেছেন)',
    labelEn: 'Deceased',
    certificateClauseBn: 'মৃত (ইন্তেকাল করেছেন) হওয়ায় তাঁর জাতীয় পরিচয়পত্র (NID) সংরক্ষণ বা যাচাই করা সম্ভব নয়',
  },
  {
    value: 'divorced',
    labelBn: 'পিতা-মাতার বিবাহ বিচ্ছেদ হয়েছে',
    labelEn: 'Parents Divorced / Separated',
    certificateClauseBn: 'পিতা-মাতার বিবাহ বিচ্ছেদ হওয়ায় এবং যোগাযোগ বিচ্ছিন্ন থাকায় তাঁর জাতীয় পরিচয়পত্র (NID) সংগ্রহ করা সম্ভব নয়',
  },
  {
    value: 'abroad',
    labelBn: 'প্রবাসে অবস্থান করছেন',
    labelEn: 'Living Abroad',
    certificateClauseBn: 'দীর্ঘদিন ধরে প্রবাসে অবস্থান করায় তাঁর জাতীয় পরিচয়পত্র (NID) প্রস্তুত বা সরবরাহ করা সম্ভব হয়নি',
  },
  {
    value: 'no_nid',
    labelBn: 'জাতীয় পরিচয়পত্র (NID) তৈরি করা হয়নি',
    labelEn: 'No NID Issued',
    certificateClauseBn: 'এখনো জাতীয় পরিচয়পত্র (NID) প্রস্তুত/ইস্যু না হওয়ায় তাঁর জাতীয় পরিচয়পত্র নম্বর প্রদান করা সম্ভব নয়',
  },
  {
    value: 'nid_inactive',
    labelBn: 'এনআইডি সচল নয় / যাচাই অযোগ্য',
    labelEn: 'NID Inactive / Unverifiable',
    certificateClauseBn: 'জাতীয় পরিচয়পত্র (NID) নির্বাচন কমিশনের সার্ভারে সচল/যাচাইযোগ্য না থাকায় সাধারণ পদ্ধতিতে এন্ট্রি করা সম্ভব নয়',
  },
] as const;

export const HSP_SPECIAL_ENTRY_CIRCULAR = {
  memoNoBn: 'এইচএসপি/মাঠ পর্যায় যোগাযোগ/০৪/২০২০(খণ্ড-১)/১৮৬',
  dateBn: '০৩ ডিসেম্বর ২০২৬ খ্রিষ্টাব্দ',
  authorityBn: 'প্রধানমন্ত্রীর শিক্ষা সহায়তা ট্রাস্ট — সমন্বিত উপবৃত্তি কর্মসূচি (HSP)',
  menuNameBn: 'নতুন শিক্ষার্থী এন্ট্রি (বিশেষ)',
} as const;

export function getParentNidUnavailableReasonOption(
  reason?: string | null
): HspParentNidUnavailableReasonOption | undefined {
  if (!reason) return undefined;
  return HSP_PARENT_NID_UNAVAILABLE_REASONS.find((r) => r.value === reason);
}

export function getParentNidUnavailableReasonLabelBn(reason?: string | null): string {
  return getParentNidUnavailableReasonOption(reason)?.labelBn || '';
}

export interface HspOtherGuardianRelationOption {
  value: 'brother' | 'sister' | 'paternal_grandfather' | 'paternal_grandmother' | 'maternal_grandfather' | 'maternal_grandmother';
  labelBn: string;
}

export const HSP_ALLOWED_OTHER_GUARDIAN_RELATIONS: readonly HspOtherGuardianRelationOption[] = [
  { value: 'brother', labelBn: 'আপন ভাই' },
  { value: 'sister', labelBn: 'আপন বোন' },
  { value: 'paternal_grandfather', labelBn: 'দাদা' },
  { value: 'paternal_grandmother', labelBn: 'দাদী' },
  { value: 'maternal_grandfather', labelBn: 'নানা' },
  { value: 'maternal_grandmother', labelBn: 'নানী' },
] as const;

export type HspMfsProviderValue = string;

export const HSP_EDUCATION_OPTIONS: HspQuestionOption[] = [
  { value: 'illiterate', labelBn: 'নিরক্ষর' },
  { value: 'primary', labelBn: 'প্রাথমিক' },
  { value: 'secondary', labelBn: 'মাধ্যমিক' },
  { value: 'higher_secondary', labelBn: 'উচ্চ মাধ্যমিক' },
  { value: 'graduate_plus', labelBn: 'স্নাতক ও তদূর্ধ্ব' },
];

export const HSP_INCOME_EXPENSE_OPTIONS: HspQuestionOption[] = [
  { value: 'below_1_lac', labelBn: '১ লক্ষের নিম্নে' },
  { value: '1_to_2_lac', labelBn: '১ লক্ষ থেকে ২ লক্ষ' },
  { value: '2_to_3_lac', labelBn: '২ লক্ষ থেকে ৩ লক্ষ' },
  { value: 'above_3_lac', labelBn: '৩ লক্ষের অধিক' },
];

export const HSP_YES_NO_OPTIONS: HspQuestionOption[] = [
  { value: 'yes', labelBn: 'হ্যাঁ' },
  { value: 'no', labelBn: 'না' },
];

const QUESTIONS_1_TO_29: HspQuestionDefinition[] = [
  {
    number: 1,
    numberBn: '০১',
    key: 'q1_costBearer',
    page: 3,
    questionBn: 'আবেদনকারীর পড়ালেখার খরচ কে বহন করে?',
    helperNoteBn: '(অন্যান্য অভিভাবক বলতে কেবল মাত্র পিতা ও মাতার মৃত্যুজনিত কারণে আপন ভাই/বোন/দাদা/দাদী/নানা/নানী-কে বুঝাবে)।',
    answerType: 'single',
    options: [
      { value: 'father', labelBn: 'পিতা' },
      { value: 'mother', labelBn: 'মাতা' },
      { value: 'other', labelBn: 'অন্যান্য অভিভাবক' },
    ],
    categoryGroup: 'family',
  },
  {
    number: 2,
    numberBn: '০২',
    key: 'q2_parentsAlive',
    page: 3,
    questionBn: 'আবেদনকারীর পিতা-মাতা কি জীবিত?',
    helperNoteBn: '(পিতা মাতা কেউ জীবিত না থাকলে প্রমাণপত্র সংযুক্ত করতে হবে)।',
    answerType: 'single',
    options: [
      { value: 'both_alive', labelBn: 'দুই জনই জীবিত' },
      { value: 'only_mother', labelBn: 'শুধু মা জীবিত' },
      { value: 'only_father', labelBn: 'শুধু বাবা জীবিত' },
      { value: 'neither_alive', labelBn: 'কেউ জীবিত নেই' },
    ],
    evidenceRequiredWhen: {
      answerEquals: 'neither_alive',
      evidenceType: 'parents_death_cert',
      evidenceLabelBn: 'পিতা-মাতার মৃত্যু সনদ/প্রমাণপত্র',
    },
    categoryGroup: 'family',
  },
  {
    number: 3,
    numberBn: '০৩',
    key: 'q3_fatherEducation',
    page: 3,
    questionBn: 'আবেদনকারীর পিতার শিক্ষাগত যোগ্যতা:',
    helperNoteBn: '(পিতা মৃত হলেও শিক্ষাগত যোগ্যতা নির্বাচন করতে হবে)।',
    answerType: 'single',
    options: HSP_EDUCATION_OPTIONS,
    categoryGroup: 'family',
  },
  {
    number: 4,
    numberBn: '০৪',
    key: 'q4_motherEducation',
    page: 3,
    questionBn: 'আবেদনকারীর মাতার শিক্ষাগত যোগ্যতা:',
    helperNoteBn: '(মাতা মৃত হলেও শিক্ষাগত যোগ্যতা নির্বাচন করতে হবে)।',
    answerType: 'single',
    options: HSP_EDUCATION_OPTIONS,
    categoryGroup: 'family',
  },
  {
    number: 5,
    numberBn: '০৫',
    key: 'q5_studyingSiblings',
    page: 3,
    questionBn: 'আবেদনকারীর কত জন ভাই/বোন শিক্ষা প্রতিষ্ঠানে অধ্যয়নরত আছে?',
    answerType: 'single',
    options: [
      { value: '1', labelBn: '১ জন' },
      { value: '2', labelBn: '২ জন' },
      { value: 'more_than_2', labelBn: '২ জনের অধিক' },
      { value: 'none', labelBn: 'কেউ না' },
    ],
    categoryGroup: 'family',
  },
  {
    number: 6,
    numberBn: '০৬',
    key: 'q6_otherStipend',
    page: 3,
    questionBn: 'আবেদনকারী কি অন্য কোনো উৎস থেকে উপবৃত্তি/শিক্ষাভাতা পান?',
    answerType: 'boolean',
    options: HSP_YES_NO_OPTIONS,
    categoryGroup: 'family',
  },
  {
    number: 7,
    numberBn: '০৭',
    key: 'q7_studentDisabilityCard',
    page: 3,
    questionBn: 'আবেদনকারীর কি কোনো শারীরিক প্রতিবন্ধিতার কার্ড আছে?',
    helperNoteBn: '(হ্যাঁ হলে প্রমাণপত্র দিতে হবে)।',
    answerType: 'boolean',
    options: HSP_YES_NO_OPTIONS,
    evidenceRequiredWhen: {
      answerEquals: 'yes',
      evidenceType: 'q7_student_disability_card',
      evidenceLabelBn: 'শিক্ষার্থীর শারীরিক প্রতিবন্ধিতার কার্ড/প্রমাণপত্র',
    },
    categoryGroup: 'health_priority',
  },
  {
    number: 8,
    numberBn: '০৮',
    key: 'q8_studentChronicIllness',
    page: 3,
    questionBn: 'আবেদনকারী কি জন্মগতভাবে/দীর্ঘমেয়াদী কোনো রোগে ভুগছেন?',
    helperNoteBn: '(হ্যাঁ হলে প্রমাণপত্র দিতে হবে)।',
    answerType: 'boolean',
    options: HSP_YES_NO_OPTIONS,
    evidenceRequiredWhen: {
      answerEquals: 'yes',
      evidenceType: 'q8_student_chronic_illness',
      evidenceLabelBn: 'শিক্ষার্থীর জন্মগত/দীর্ঘমেয়াদী রোগের প্রমাণপত্র',
    },
    categoryGroup: 'health_priority',
  },
  {
    number: 9,
    numberBn: '০৯',
    key: 'q9_guardianDisabilityCard',
    page: 3,
    questionBn: 'আবেদনকারীর পিতা/মাতা/অভিভাবকের কি কোনো শারীরিক প্রতিবন্ধিতার কার্ড আছে?',
    helperNoteBn: '(হ্যাঁ হলে প্রমাণপত্র দিতে হবে)।',
    answerType: 'boolean',
    options: HSP_YES_NO_OPTIONS,
    evidenceRequiredWhen: {
      answerEquals: 'yes',
      evidenceType: 'q9_guardian_disability_card',
      evidenceLabelBn: 'পিতা/মাতা/অভিভাবকের শারীরিক প্রতিবন্ধিতার কার্ড/প্রমাণপত্র',
    },
    categoryGroup: 'health_priority',
  },
  {
    number: 10,
    numberBn: '১০',
    key: 'q10_guardianChronicIllness',
    page: 3,
    questionBn: 'আবেদনকারীর পিতা/মাতা/অভিভাবক কি জন্মগতভাবে/দীর্ঘমেয়াদী কোন রোগে ভুগছেন?',
    helperNoteBn: '(হ্যাঁ হলে প্রমাণপত্র দিতে হবে)।',
    answerType: 'boolean',
    options: HSP_YES_NO_OPTIONS,
    evidenceRequiredWhen: {
      answerEquals: 'yes',
      evidenceType: 'q10_guardian_chronic_illness',
      evidenceLabelBn: 'পিতা/মাতা/অভিভাবকের দীর্ঘমেয়াদী রোগের প্রমাণপত্র',
    },
    categoryGroup: 'health_priority',
  },
  {
    number: 11,
    numberBn: '১১',
    key: 'q11_otherFamilyChronicIllness',
    page: 4,
    questionBn: 'আবেদনকারীর পিতা-মাতা ব্যতীত পরিবারের অন্য কোনো সদস্য জন্মগতভাবে/দীর্ঘমেয়াদী শারীরিক/মানসিক রোগে ভুগছেন?',
    helperNoteBn: '(হ্যাঁ হলে প্রমাণপত্র দিতে হবে)।',
    answerType: 'boolean',
    options: HSP_YES_NO_OPTIONS,
    evidenceRequiredWhen: {
      answerEquals: 'yes',
      evidenceType: 'q11_family_member_illness',
      evidenceLabelBn: 'পরিবারের অন্য সদস্যের রোগের প্রমাণপত্র',
    },
    categoryGroup: 'health_priority',
  },
  {
    number: 12,
    numberBn: '১২',
    key: 'q12_guardianOccupation',
    page: 4,
    questionBn: 'আবেদনকারী পিতা/মাতা/অভিভাবকের পেশা কি?',
    answerType: 'single',
    options: [
      { value: 'job', labelBn: 'চাকুরি' },
      { value: 'agriculture', labelBn: 'কৃষি' },
      { value: 'business', labelBn: 'ব্যবসা' },
      { value: 'other', labelBn: 'অন্যান্য' },
      { value: 'unemployed', labelBn: 'কর্মহীন' },
    ],
    categoryGroup: 'income_assets',
  },
  {
    number: 13,
    numberBn: '১৩',
    key: 'q13_guardianWorksAbroad',
    page: 4,
    questionBn: 'আবেদনকারীর পিতা/মাতা/অভিভাবক বিদেশে কর্মরত কিনা?',
    answerType: 'boolean',
    options: HSP_YES_NO_OPTIONS,
    categoryGroup: 'income_assets',
  },
  {
    number: 14,
    numberBn: '১৪',
    key: 'q14_incomeSourceLocation',
    page: 4,
    questionBn: 'আবেদনকারীর পিতা/মাতা/অভিভাবকের আয়ের উৎস কোথায়?',
    answerType: 'single',
    options: [
      { value: 'city', labelBn: 'শহরে' },
      { value: 'village', labelBn: 'গ্রামে' },
    ],
    categoryGroup: 'income_assets',
  },
  {
    number: 15,
    numberBn: '১৫',
    key: 'q15_annualIncome',
    page: 4,
    questionBn: 'আবেদনকারীর পরিবারের বার্ষিক আয়ের পরিমাণ কত?',
    answerType: 'single',
    options: HSP_INCOME_EXPENSE_OPTIONS,
    categoryGroup: 'income_assets',
  },
  {
    number: 16,
    numberBn: '১৬',
    key: 'q16_earningMembers',
    page: 4,
    questionBn: 'আবেদনকারীর পরিবারের উপার্জনরত সদস্য সংখ্যা কত জন?',
    answerType: 'single',
    options: [
      { value: '1', labelBn: '০১ জন' },
      { value: '2', labelBn: '০২ জন' },
      { value: '3', labelBn: '০৩ জন' },
      { value: 'more_than_3', labelBn: '০৩ জনের অধিক' },
    ],
    categoryGroup: 'income_assets',
  },
  {
    number: 17,
    numberBn: '১৭',
    key: 'q17_familyMembers',
    page: 4,
    questionBn: 'আবেদনকারীর পরিবারের সদস্য সংখ্যা কত জন?',
    helperNoteBn: 'মূল ফরমে ৩, ৪, ৫, ৬ জন বিকল্প আছে। প্রকৃত সংখ্যা এর বাইরে হলে প্রকৃত সংখ্যা লিখুন (ভুল শ্রেণিতে বসাবেন না)।',
    answerType: 'single',
    options: [
      { value: '3', labelBn: '৩ জন' },
      { value: '4', labelBn: '৪ জন' },
      { value: '5', labelBn: '৫ জন' },
      { value: '6', labelBn: '৬ জন' },
    ],
    allowOutOfRangeActualValue: {
      rawKey: 'q17_actualFamilyMembers',
      allowedNumericValues: [3, 4, 5, 6],
      hintBn: 'প্রকৃত সদস্যসংখ্যা ৩–৬ এর বাইরে হলে তা সংরক্ষিত থাকবে এবং পর্যালোচনায় দৃশ্যমান হবে।',
    },
    categoryGroup: 'family',
  },
  {
    number: 18,
    numberBn: '১৮',
    key: 'q18_institutionAreaType',
    page: 4,
    questionBn: 'আবেদনকারী কোন্ এলাকার শিক্ষা প্রতিষ্ঠানে অধ্যয়নরত?',
    answerType: 'single',
    options: [
      { value: 'hilly', labelBn: 'পাহাড়ি' },
      { value: 'haor', labelBn: 'হাওড়' },
      { value: 'char', labelBn: 'চর' },
      { value: 'coastal', labelBn: 'উপকূলীয়' },
      { value: 'plains', labelBn: 'সমতল' },
    ],
    categoryGroup: 'living_cards',
  },
  {
    number: 19,
    numberBn: '১৯',
    key: 'q19_ethnicMinority',
    page: 4,
    questionBn: 'আবেদনকারী কি বাংলাদেশের ক্ষুদ্র নৃ-গোষ্ঠী পরিবারের সদস্য?',
    helperNoteBn: '(হ্যাঁ হলে ক্ষুদ্র নৃ-গোষ্ঠীর নাম উল্লেখ করতে হবে)।',
    answerType: 'boolean',
    options: HSP_YES_NO_OPTIONS,
    detailFieldWhen: {
      answerEquals: 'yes',
      detailKey: 'q19_ethnicGroupName',
      detailLabelBn: 'ক্ষুদ্র নৃ-গোষ্ঠীর নাম',
    },
    categoryGroup: 'health_priority',
  },
  {
    number: 20,
    numberBn: '২০',
    key: 'q20_houseRooms',
    page: 4,
    questionBn: 'আবেদনকারীর বসতঘরে কয়টি কক্ষ আছে?',
    answerType: 'single',
    options: [
      { value: '1', labelBn: 'একটি' },
      { value: '2', labelBn: 'দুইটি' },
      { value: '3', labelBn: 'তিনটি' },
      { value: 'more_than_3', labelBn: 'তিনের অধিক' },
    ],
    categoryGroup: 'living_cards',
  },
  {
    number: 21,
    numberBn: '২১',
    key: 'q21_houseType',
    page: 4,
    questionBn: 'আবেদনকারীর বসতঘর কি ধরনের?',
    answerType: 'single',
    options: [
      { value: 'pucca', labelBn: 'পাকা' },
      { value: 'semi_pucca', labelBn: 'সেমিপাকা' },
      { value: 'tin', labelBn: 'টিন' },
      { value: 'kacha', labelBn: 'কাঁচা' },
    ],
    categoryGroup: 'living_cards',
  },
  {
    number: 22,
    numberBn: '২২',
    key: 'q22_toiletType',
    page: 4,
    questionBn: 'আবেদনকারীর বাড়িতে কোন্ ধরনের টয়লেট আছে?',
    answerType: 'single',
    options: [
      { value: 'pucca', labelBn: 'পাকা' },
      { value: 'semi_pucca', labelBn: 'সেমি পাকা' },
      { value: 'kacha', labelBn: 'কাঁচা' },
    ],
    categoryGroup: 'living_cards',
  },
  {
    number: 23,
    numberBn: '২৩',
    key: 'q23_electronics',
    page: 4,
    questionBn: 'আবেদনকারীর বসতঘরে কোন্ ধরনের ইলেক্ট্রনিক্স দ্রব্য ব্যবহার করে?',
    answerType: 'multi_exclusive_none',
    options: [
      { value: 'laptop', labelBn: 'ল্যাপটপ' },
      { value: 'computer', labelBn: 'কম্পিউটার' },
      { value: 'tv', labelBn: 'টিভি' },
      { value: 'fridge', labelBn: 'ফ্রিজ' },
      { value: 'none', labelBn: 'কোনটি না', isExclusiveNone: true },
    ],
    categoryGroup: 'living_cards',
  },
  {
    number: 24,
    numberBn: '২৪',
    key: 'q24_drinkingWaterSource',
    page: 4,
    questionBn: 'আবেদনকারীর পরিবারের খাবার পানির উৎস কি?',
    answerType: 'single',
    options: [
      { value: 'supply', labelBn: 'সাপ্লাই' },
      { value: 'tubewell', labelBn: 'টিউবওয়েল' },
      { value: 'other', labelBn: 'অন্যান্য উৎস' },
    ],
    categoryGroup: 'living_cards',
  },
  {
    number: 25,
    numberBn: '২৫',
    key: 'q25_annualExpense',
    page: 4,
    questionBn: 'আবেদনকারীর পরিবারের বার্ষিক ব্যয় কত?',
    answerType: 'single',
    options: HSP_INCOME_EXPENSE_OPTIONS,
    categoryGroup: 'income_assets',
  },
  {
    number: 26,
    numberBn: '২৬',
    key: 'q26_landAmount',
    page: 4,
    questionBn: 'আবেদনকারীর পিতা/মাতার মোট জমির পরিমাণ কত?',
    answerType: 'single',
    options: [
      { value: 'landless', labelBn: 'ভূমিহীন' },
      { value: '1_to_5_decimal', labelBn: '১-৫ শতাংশ' },
      { value: '6_to_10_decimal', labelBn: '৬-১০ শতাংশ' },
      { value: 'above_10_decimal', labelBn: '১০ শতাংশের অধিক' },
    ],
    categoryGroup: 'income_assets',
  },
  {
    number: 27,
    numberBn: '২৭',
    key: 'q27_microLoan',
    page: 4,
    questionBn: 'আবেদনকারীর পিতা/মাতা/অভিভাবকের কি কোন ক্ষুদ্র ঋণ/কিস্তি ঋণ আছে?',
    answerType: 'boolean',
    options: HSP_YES_NO_OPTIONS,
    categoryGroup: 'income_assets',
  },
  {
    number: 28,
    numberBn: '২৮',
    key: 'q28_socialCards',
    page: 4,
    questionBn: 'আবেদনকারীর পিতা/মাতার কোন্ ধরনের কার্ড আছে?',
    helperNoteBn: '(কার্ড থাকলে প্রমাণপত্র দিতে হবে)।',
    answerType: 'multi_exclusive_none',
    options: [
      { value: 'vgd', labelBn: 'ভিজিডি কার্ড' },
      { value: 'vgf', labelBn: 'ভিজিএফ কার্ড' },
      { value: 'old_age', labelBn: 'বয়স্ক ভাতার কার্ড' },
      { value: 'widow', labelBn: 'বিধবা ভাতার কার্ড' },
      { value: 'deserted_wife', labelBn: 'স্বামী পরিত্যক্তা কার্ড' },
      { value: 'family_card', labelBn: 'ফ্যামিলি কার্ড' },
      { value: 'tcb', labelBn: 'টিসিবি কার্ড' },
      { value: 'farmer', labelBn: 'কৃষক কার্ড' },
      { value: 'none', labelBn: 'কোনো কার্ড নেই', isExclusiveNone: true },
    ],
    evidenceRequiredWhen: {
      anyNonExclusiveSelected: true,
      evidenceType: 'q28_social_safety_card',
      evidenceLabelBn: 'পিতা/মাতার সামাজিক নিরাপত্তা/সরকারি কার্ডের প্রমাণপত্র',
    },
    categoryGroup: 'living_cards',
  },
  {
    number: 29,
    numberBn: '২৯',
    key: 'q29_freedomFighterChild',
    page: 4,
    questionBn: 'আবেদনকারী কি বীর মুক্তিযোদ্ধার সন্তান?',
    helperNoteBn: '(হ্যাঁ হলে বীর মুক্তিযোদ্ধার প্রমাণপত্র দিতে হবে)।',
    answerType: 'boolean',
    options: HSP_YES_NO_OPTIONS,
    evidenceRequiredWhen: {
      answerEquals: 'yes',
      evidenceType: 'q29_freedom_fighter_cert',
      evidenceLabelBn: 'বীর মুক্তিযোদ্ধার প্রমাণপত্র',
    },
    categoryGroup: 'health_priority',
  },
];

const QUESTION_30_JULY_FIGHTER: HspQuestionDefinition = {
  number: 30,
  numberBn: '৩০',
  key: 'q30_julyFighter',
  page: 4,
  questionBn: 'আবেদনকারী কি জুলাইযোদ্ধা?',
  helperNoteBn: '(হ্যাঁ হলে জুলাইযোদ্ধার প্রমাণপত্র দিতে হবে)।',
  answerType: 'boolean',
  options: HSP_YES_NO_OPTIONS,
  evidenceRequiredWhen: {
    answerEquals: 'yes',
    evidenceType: 'q30_july_fighter_cert',
    evidenceLabelBn: 'জুলাইযোদ্ধার প্রমাণপত্র',
  },
  categoryGroup: 'health_priority',
};

export interface HspFormDefinition {
  version: HspTemplateVersion;
  effectiveLabelBn: string;
  header: {
    govtTitleBn: string;
    trustTitleBn: string;
    programTitleBn: string;
    addressBn: string;
    formTitleBn: string;
  };
  printedDefaults: {
    nationalityBn: string;
    occupationBn: string;
  };
  otherGuardianRuleNoteBn: string;
  page5: {
    titleBn: string;
    instructions: readonly { numberBn: string; textBn: string }[];
    declarationBoxBn: string;
  };
  questions: HspQuestionDefinition[];
  totalPages: 5;
  sourcePageSizePt: { width: 612; height: 792 };
  printTargetPaper: 'A4';
}

const COMMON_HEADER = {
  govtTitleBn: 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার',
  trustTitleBn: 'প্রধানমন্ত্রীর শিক্ষা সহায়তা ট্রাস্ট',
  programTitleBn: 'সমন্বিত উপবৃত্তি কর্মসূচি',
  addressBn: 'বাড়ি-৪৪, সড়ক-১২/এ, ধানমন্ডি, ঢাকা',
  formTitleBn: 'উপবৃত্তির আবেদন ফরম',
};

const COMMON_PAGE_5_RULES_V2 = [
  {
    numberBn: '১।',
    textBn:
      'জেনারেল ব্যাংকিং এর ক্ষেত্রে পিতা/মাতার মধ্যে যাকে অভিভাবক হিসাবে নির্বাচন করা হবে তাঁর নামে একাউন্ট খুলতে হবে এবং একাউন্টধারীর নাম হিসাবে অভিভাবকের নাম দিতে হবে। স্কুল ব্যাংকিং একাউন্ট এর ক্ষেত্রে শিক্ষার্থীর নামে একাউন্ট খুলতে হবে এবং একাউন্টধারীর নাম হিসাবে শিক্ষার্থীর নিজের নাম দিতে হবে।',
  },
  {
    numberBn: '২।',
    textBn:
      'পিতা ও মাতা কেউ জীবিত না থাকলে অন্যান্য অভিভাবক হিসাবে আপন ভাই/বোন/দাদা/দাদী/নানা/নানী-কে নির্বাচন করলে শিক্ষার্থীর নিজ নামীয় একাউন্ট হিসাবে অনলাইন স্কুল ব্যাংকিং একাউন্ট খুলতে হবে এবং একাউন্টধারীর নাম হিসাবে শিক্ষার্থীর নিজের নাম দিতে হবে।',
  },
  {
    numberBn: '৩।',
    textBn:
      'এজেন্ট ব্যাংকিং এর ক্ষেত্রে শিক্ষার্থীর নামে একাউন্ট খুললে একাউন্টধারীর নাম হিসাবে শিক্ষার্থীর নাম লিখতে হবে অথবা পিতা/মাতার মধ্যে যাকে অভিভাবক করা হবে তাঁর নামে একাউন্ট খুললে পিতা/মাতার নাম একাউন্টধারীর নাম হিসাবে লিখতে হবে।',
  },
  {
    numberBn: '৪।',
    textBn:
      'মোবাইল ব্যাংকিং এর ক্ষেত্রে পিতা/মাতার মধ্যে যাকে অভিভাবক হিসাবে নির্বাচন করা হবে তাঁর এনআইডি দিয়ে সংশ্লিষ্ট সিম রেজিস্ট্রেশন এবং একাউন্ট খুলতে হবে এবং একাউন্টধারীর নাম হিসাবে পিতা/মাতার নাম লিখতে হবে।',
  },
  {
    numberBn: '৫।',
    textBn:
      '“৯ম শ্রেণিতে বিশেষ ক্ষেত্রে” বলতে সমন্বিত উপবৃত্তি কর্মসূচির আওতাবহির্ভূত প্রতিষ্ঠান থেকে ৮ম শ্রেণি উত্তীর্ণ হয়ে ৯ম শ্রেণিতে ভর্তি হওয়া শিক্ষার্থী অথবা ৬ষ্ঠ শ্রেণিতে এন্ট্রি না হওয়া শিক্ষার্থী কিংবা ৬ষ্ঠ শ্রেণিতে এন্ট্রি করা সত্ত্বেও উপবৃত্তির জন্য নির্বাচিত না হওয়া শিক্ষার্থী যারা ৮ম শ্রেণি উত্তীর্ণ হয়ে ৯ম শ্রেণিতে ভর্তি হয়েছে তাদের বোঝাবে।',
  },
] as const;

export const HSP_FORM_DEFINITIONS: Record<HspTemplateVersion, HspFormDefinition> = {
  'HSP-PMEAT-2026-V2': {
    version: 'HSP-PMEAT-2026-V2',
    effectiveLabelBn: 'সমন্বিত উপবৃত্তি আবেদন ফরম (৩০ প্রশ্ন ও ৯ম শ্রেণি বিশেষ ক্ষেত্রসহ)',
    header: COMMON_HEADER,
    printedDefaults: {
      nationalityBn: 'বাংলাদেশী',
      occupationBn: 'শিক্ষার্থী',
    },
    otherGuardianRuleNoteBn:
      '(অন্যান্য অভিভাবক বলতে কেবল মাত্র পিতা ও মাতার মৃত্যুজনিত কারণে আপন ভাই/বোন/দাদা/দাদী/নানা/নানী-কে বুঝাবে এবং সে ক্ষেত্রে শিক্ষার্থীর নিজ নামীয় স্কুল ব্যাংকিং হিসাব খুলতে হবে)।',
    page5: {
      titleBn: 'উপবৃত্তির অর্থ প্রাপ্তির লক্ষ্যে নিম্নবর্ণিত নির্দেশনাবলী আবশ্যিকভাবে অনুসরণ করতে হবে',
      instructions: COMMON_PAGE_5_RULES_V2,
      declarationBoxBn:
        'উপবৃত্তির জন্য শিক্ষার্থীর তথ্য HSP-MIS এ এন্ট্রি/আবেদন করলেই উপবৃত্তি প্রাপ্তির নিশ্চয়তা প্রদান করে না',
    },
    questions: [...QUESTIONS_1_TO_29, QUESTION_30_JULY_FIGHTER],
    totalPages: 5,
    sourcePageSizePt: { width: 612, height: 792 },
    printTargetPaper: 'A4',
  },
  'HSP-PMEAT-2026-V1': {
    version: 'HSP-PMEAT-2026-V1',
    effectiveLabelBn: 'সমন্বিত উপবৃত্তি আবেদন ফরম (পূর্ববর্তী ২৯ প্রশ্ন সংস্করণ)',
    header: COMMON_HEADER,
    printedDefaults: {
      nationalityBn: 'বাংলাদেশী',
      occupationBn: 'শিক্ষার্থী',
    },
    otherGuardianRuleNoteBn:
      '(অন্যান্য অভিভাবক বলতে কেবল মাত্র পিতা ও মাতার মৃত্যুজনিত কারণে আপন ভাই/বোন/দাদা/দাদী/নানা/নানী-কে বুঝাবে এবং সে ক্ষেত্রে শিক্ষার্থীর নিজ নামীয় স্কুল ব্যাংকিং হিসাব খুলতে হবে)।',
    page5: {
      titleBn: 'উপবৃত্তির অর্থ প্রাপ্তির লক্ষ্যে নিম্নবর্ণিত নির্দেশনাবলী আবশ্যিকভাবে অনুসরণ করতে হবে',
      instructions: COMMON_PAGE_5_RULES_V2.slice(0, 4),
      declarationBoxBn:
        'উপবৃত্তির জন্য শিক্ষার্থীর তথ্য HSP-MIS এ এন্ট্রি/আবেদন করলেই উপবৃত্তি প্রাপ্তির নিশ্চয়তা প্রদান করে না',
    },
    questions: QUESTIONS_1_TO_29.map((q) =>
      q.number === 28
        ? {
            ...q,
            options: q.options.filter(
              (o) => !['family_card', 'tcb', 'farmer'].includes(o.value)
            ),
          }
        : q
    ),
    totalPages: 5,
    sourcePageSizePt: { width: 612, height: 792 },
    printTargetPaper: 'A4',
  },
};

export function getHspFormDefinition(version?: string): HspFormDefinition {
  if (version === 'HSP-PMEAT-2026-V1') {
    return HSP_FORM_DEFINITIONS['HSP-PMEAT-2026-V1'];
  }
  return HSP_FORM_DEFINITIONS['HSP-PMEAT-2026-V2'];
}

export function getOptionLabelBn(
  question: HspQuestionDefinition,
  value: string | string[] | null | undefined
): string {
  if (value === null || value === undefined || value === '') return '';
  if (Array.isArray(value)) {
    if (value.length === 0) return '';
    return value
      .map((v) => question.options.find((o) => o.value === v)?.labelBn || v)
      .join(', ');
  }
  return question.options.find((o) => o.value === value)?.labelBn || value;
}

export function getOtherGuardianRelationLabelBn(value?: string): string {
  if (!value) return '';
  return HSP_ALLOWED_OTHER_GUARDIAN_RELATIONS.find((r) => r.value === value)?.labelBn || value;
}

export function getMfsProviderLabelBn(
  value?: string,
  masterBankPayments?: MasterLookupItem[]
): string {
  if (!value) return '';
  return resolveMasterMfsLabelBn(
    value,
    masterBankPayments && masterBankPayments.length > 0
      ? masterBankPayments
      : defaultMasterBankPayments
  );
}

export type HspFamilyPresetContext = 'rural' | 'urban';

function inferOccupationOption(
  guardianOccupation?: string,
  fallback: 'agriculture' | 'other' = 'agriculture'
): 'job' | 'agriculture' | 'business' | 'other' | 'unemployed' {
  const raw = (guardianOccupation || '').trim().toLowerCase();
  if (!raw) return fallback;
  if (raw.includes('কৃষি') || raw.includes('কৃষক') || raw.includes('farm') || raw.includes('agri')) {
    return 'agriculture';
  }
  if (raw.includes('ব্যবসা') || raw.includes('business') || raw.includes('shop') || raw.includes('দোকান')) {
    return 'business';
  }
  if (raw.includes('চাকুরি') || raw.includes('চাকরি') || raw.includes('service') || raw.includes('job') || raw.includes('শিক্ষক') || raw.includes('teacher')) {
    return 'job';
  }
  if (raw.includes('কর্মহীন') || raw.includes('বেকার') || raw.includes('unemploy')) {
    return 'unemployed';
  }
  return fallback;
}

/**
 * Builds one-click Rural or Urban preset answers for HSP Family Financial Questions (Q01–Q30),
 * relationally preserving guardianSelection & DB guardian occupation when available.
 */
export function buildHspFamilyContextPreset(
  context: HspFamilyPresetContext,
  options?: {
    guardianSelection?: 'father' | 'mother' | 'other' | '';
    guardianOccupation?: string;
    templateVersion?: HspTemplateVersion;
    existing?: Record<string, any>;
    onlyEmpty?: boolean;
  }
): Record<string, any> {
  const gSel = options?.guardianSelection || '';
  const costBearer = gSel === 'mother' ? 'mother' : gSel === 'other' ? 'other' : 'father';
  const parentsAlive = gSel === 'other' ? 'neither_alive' : 'both_alive';
  const isRural = context === 'rural';
  const version = options?.templateVersion || CURRENT_HSP_TEMPLATE_VERSION;

  const basePreset: Record<string, any> = {
    q1_costBearer: costBearer,
    q2_parentsAlive: parentsAlive,
    q3_fatherEducation: isRural ? 'primary' : 'secondary',
    q4_motherEducation: isRural ? 'primary' : 'secondary',
    q5_studyingSiblings: '1',
    q6_otherStipend: 'no',
    q7_studentDisabilityCard: 'no',
    q8_studentChronicIllness: 'no',
    q9_guardianDisabilityCard: 'no',
    q10_guardianChronicIllness: 'no',
    q11_otherFamilyChronicIllness: 'no',
    q12_guardianOccupation: inferOccupationOption(
      options?.guardianOccupation,
      isRural ? 'agriculture' : 'other'
    ),
    q13_guardianWorksAbroad: 'no',
    q14_incomeSourceLocation: isRural ? 'village' : 'city',
    q15_annualIncome: isRural ? 'below_1_lac' : '1_to_2_lac',
    q16_earningMembers: '1',
    q17_familyMembers: '4',
    q17_actualFamilyMembers: 4,
    q18_institutionAreaType: 'plains',
    q19_ethnicMinority: 'no',
    q19_ethnicGroupName: '',
    q20_houseRooms: '2',
    q21_houseType: isRural ? 'tin' : 'semi_pucca',
    q22_toiletType: isRural ? 'semi_pucca' : 'pucca',
    q23_electronics: isRural ? ['none'] : ['tv'],
    q24_drinkingWaterSource: isRural ? 'tubewell' : 'supply',
    q25_annualExpense: isRural ? 'below_1_lac' : '1_to_2_lac',
    q26_landAmount: isRural ? '1_to_5_decimal' : 'landless',
    q27_microLoan: 'no',
    q28_socialCards: ['none'],
    q29_freedomFighterChild: 'no',
    ...(version === 'HSP-PMEAT-2026-V2' ? { q30_julyFighter: 'no' } : {}),
  };

  if (!options?.onlyEmpty || !options?.existing) {
    return { ...(options?.existing || {}), ...basePreset };
  }

  const merged: Record<string, any> = { ...options.existing };
  for (const [key, val] of Object.entries(basePreset)) {
    const cur = merged[key];
    const isEmpty =
      cur === null ||
      cur === undefined ||
      cur === '' ||
      (Array.isArray(cur) && cur.length === 0);
    if (isEmpty) {
      merged[key] = val;
    }
  }
  return merged;
}

