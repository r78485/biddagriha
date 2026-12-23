import { SubCommittee, SubCommitteeCategory } from '../types';

export interface CommitteePresetDefinition {
  presetKey: string;
  category: SubCommitteeCategory;
  name: string;
  nameBn: string;
  descriptionBn: string;
  formationBasis: 'mc_resolution' | 'dshe_circular' | 'headmaster_order' | 'general';
  formationBasisBn: string;
  isMandatoryProtection: boolean;
  requiresFemaleHead?: boolean;
  requiresFemaleMajority?: boolean;
  requiresCounselorTag?: boolean;
  suggestedRoles: {
    role: string;
    roleTitleBn: string;
    isLead?: boolean;
    isSecretary?: boolean;
  }[];
  termsOfReference: string[];
}

export const STANDARD_COMMITTEE_PRESETS: CommitteePresetDefinition[] = [
  // ==========================================
  // Category A: আর্থিক ও প্রশাসনিক উপ-কমিটি
  // ==========================================
  {
    presetKey: 'sub_comm_finance',
    category: 'financial_admin',
    name: 'Finance Sub-Committee',
    nameBn: 'অর্থ উপ-কমিটি',
    descriptionBn: 'বিদ্যালয়ের বার্ষিক বাজেট প্রণয়ন, আয়-ব্যয় নিরীক্ষণ ও তহবিল সুষ্ঠু ব্যবস্থাপনা নিশ্চিতকরণ।',
    formationBasis: 'mc_resolution',
    formationBasisBn: 'ম্যানেজিং কমিটির রেজুলেশন অনুযায়ী',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (ম্যানেজিং কমিটি সদস্য)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব (প্রধান শিক্ষক)', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (হিসাবরক্ষক / সিনিয়র শিক্ষক)' },
      { role: 'member', roleTitleBn: 'সদস্য (অভিভাবক প্রতিনিধি)' }
    ],
    termsOfReference: [
      'বিদ্যালয়ের সম্ভাব্য বাৎসরিক আয়-ব্যয়ের বাজেট খসড়া তৈরি ও ম্যানেজিং কমিটিতে উত্থাপন।',
      'মাসিক ও ত্রৈমাসিক আয়-ব্যয় ভাউচার যাচাই এবং হিসাব নিরীক্ষণ।',
      'শিক্ষার্থীদের ফি ও টিউশন ফি সংক্রান্ত আর্থিক নীতিমালা পর্যালোচনা।'
    ]
  },
  {
    presetKey: 'sub_comm_procurement',
    category: 'financial_admin',
    name: 'Procurement & Purchase Committee',
    nameBn: 'ক্রয় উপ-কমিটি',
    descriptionBn: 'প্রাতিষ্ঠানিক আসবাবপত্র, স্টেশনারি ও বৈজ্ঞানিক সরঞ্জাম স্বচ্ছতার সাথে দরপত্র যাচাই ও ক্রয়।',
    formationBasis: 'mc_resolution',
    formationBasisBn: 'ম্যানেজিং কমিটির রেজুলেশন অনুযায়ী',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (সিনিয়র শিক্ষক)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (বিজ্ঞান শিক্ষক / টেকনিক্যাল)' },
      { role: 'member', roleTitleBn: 'সদস্য (ম্যানেজিং কমিটি প্রতিনিধি)' }
    ],
    termsOfReference: [
      'বিদ্যালয়ের সামগ্রিক ক্রয় চাহিদাপত্র প্রস্তুত ও অনুমোদন প্রক্রিয়াকরণ।',
      'নূন্যতম তিনটি কোটেশন বা দরপত্র সংগ্রহ ও তুলনামূলক বিবরণী প্রস্তুতকরণ।',
      'সরবরাহকৃত মালামালের গুণগত মান ও স্পেসিফিকেশন সরেজমিনে যাচাই।'
    ]
  },
  {
    presetKey: 'sub_comm_audit',
    category: 'financial_admin',
    name: 'Internal Audit Committee',
    nameBn: 'অভ্যন্তরীণ নিরীক্ষা / অডিট কমিটি',
    descriptionBn: 'বিদ্যালয়ের সকল হিসাব-নিকাশ, ব্যাংক লেনদেন ও ভাউচার অভ্যন্তরীণভাবে নিয়মিত অডিট সম্পন্নকরণ।',
    formationBasis: 'mc_resolution',
    formationBasisBn: 'ম্যানেজিং কমিটির রেজুলেশন ও সরকারি অডিট বিধি অনুযায়ী',
    isMandatoryProtection: true, // DSHE Mandatory compliance item
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (অর্থনীতি/বাণিজ্য শিক্ষক)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (অভিভাবক প্রতিনিধি)' }
    ],
    termsOfReference: [
      'প্রতি ৬ মাস অন্তর বিদ্যালয়ের ক্যাশবুক, ব্যাংক স্টেটমেন্ট ও রসিদ বই যাচাই।',
      'কোনোরূপ আর্থিক অসংগতি থাকলে পর্যবেক্ষণসহ প্রধান শিক্ষক ও সভাপতিকে রিপোর্ট পেশ।',
      'সরকারি অডিটের পূর্বে প্রয়োজনীয় নথিপত্র প্রস্তুত ও সংরক্ষণ।'
    ]
  },
  {
    presetKey: 'sub_comm_construction',
    category: 'financial_admin',
    name: 'Construction & Maintenance Committee',
    nameBn: 'নির্মাণ ও মেরামত উপ-কমিটি',
    descriptionBn: 'বিদ্যালয়ের ভৌত অবকাঠামো সম্প্রসারণ, সংস্কার, মেরামত ও নির্মাণ কাজ তদারকি।',
    formationBasis: 'mc_resolution',
    formationBasisBn: 'ম্যানেজিং কমিটির রেজুলেশন অনুযায়ী',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (ম্যানেজিং কমিটি সদস্য)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব (প্রধান শিক্ষক)', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (সিনিয়র শিক্ষক)' },
      { role: 'member', roleTitleBn: 'সদস্য (স্থানীয় প্রকৌশলী / বিশেষজ্ঞ)' }
    ],
    termsOfReference: [
      'ভবন, সীমানা প্রাচীর, ড্রেনেজ ও ছাদের নিয়মিত রক্ষণাবেক্ষণ প্রয়োজন চিহ্নিতকরণ।',
      'মেরামত ও নির্মাণ কাজের প্রাক্কলন (এস্টিমেট) প্রস্তুত ও গুণগত মান মনিটরিং।',
      'কাজ সমাপ্তি প্রত্যয়নপত্র ও ব্যয়ের চূড়ান্ত বিল অনুমোদন।'
    ]
  },

  // ==========================================
  // Category B: সরকারি বাধ্যতামূলক সুরক্ষা কমিটি
  // ==========================================
  {
    presetKey: 'sub_comm_anti_bullying',
    category: 'mandatory_protection',
    name: 'Anti-Bullying & Anti-Ragging Committee',
    nameBn: 'বুলিং ও র্যাগিং প্রতিরোধ কমিটি',
    descriptionBn: 'শিক্ষা প্রতিষ্ঠানে বুলিং ও র্যাগিং মুক্ত মানবিক পরিবেশ নিশ্চিতকরণ ও অভিযোগ নিষ্পত্তি (মাউশি নীতিমালা ২০২৩)।',
    formationBasis: 'dshe_circular',
    formationBasisBn: 'মাউশি ও শিক্ষা মন্ত্রণালয় পরিপত্র অনুযায়ী (বাধ্যতামূলক)',
    isMandatoryProtection: true,
    requiresCounselorTag: true,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (প্রধান শিক্ষক / সিনিয়র শিক্ষক)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব (সহকারী শিক্ষক)', isSecretary: true },
      { role: 'counselor_focal', roleTitleBn: 'মনোসামাজিক কাউন্সেলর / ফোকাল পয়েন্ট' },
      { role: 'member', roleTitleBn: 'সদস্য (নারী শিক্ষক প্রতিনিধি)' },
      { role: 'member', roleTitleBn: 'সদস্য (অভিভাবক প্রতিনিধি)' }
    ],
    termsOfReference: [
      'শিক্ষার্থীদের শারীরিক, মানসিক, সামাজিক ও অনলাইন/সাইবার বুলিং থেকে সুরক্ষিত রাখা।',
      'অভিযোগ বাক্স স্থাপন এবং সাপ্তাহিকভিত্তিতে অভিযোগ যাচাই ও গোপনীয় তদন্ত।',
      'ভুক্তভোগী শিক্ষার্থীকে প্রয়োজনীয় মানসিক ও সামাজিক কাউন্সেলিং প্রদান।'
    ]
  },
  {
    presetKey: 'sub_comm_sexual_harassment',
    category: 'mandatory_protection',
    name: 'Sexual Harassment Prevention Committee',
    nameBn: 'যৌন হয়রানি প্রতিরোধ কমিটি',
    descriptionBn: 'মহামান্য হাইকোর্টের রায় ও মাউশি নির্দেশনা অনুযায়ী গঠিত অভিযোগ কমিটি (প্রধান অবশ্যই নারী এবং সংখ্যাগরিষ্ঠ সদস্য নারী)।',
    formationBasis: 'dshe_circular',
    formationBasisBn: 'মহামান্য হাইকোর্টের রিট পিটিশন ৫৯৮৭/২০০৮ ও মাউশি গাইডলাইন (বাধ্যতামূলক)',
    isMandatoryProtection: true,
    requiresFemaleHead: true,
    requiresFemaleMajority: true,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (অবশ্যই জ্যেষ্ঠ নারী শিক্ষক)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব (নারী শিক্ষক)', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (নারী শিক্ষক)' },
      { role: 'member', roleTitleBn: 'সদস্য (নারী অভিভাবক প্রতিনিধি)' },
      { role: 'member', roleTitleBn: 'সদস্য (সমাজকর্মী / স্থানীয় নারী প্রতিনিধি)' }
    ],
    termsOfReference: [
      'প্রতিষ্ঠানের সকল ছাত্রী ও নারী শিক্ষিকা-কর্মচারীদের নিরাপত্তা ও মর্যাদা সুরক্ষা।',
      'যৌন হয়রানি সংক্রান্ত কোনো অভিযোগ পাওয়া গেলে নিরপেক্ষ ও গোপনীয় অনুসন্ধান পরিচালনা।',
      '৩০ কার্যদিবসের মধ্যে সুপারিশসহ কর্তৃপক্ষের নিকট তদন্ত প্রতিবেদন দাখিল।'
    ]
  },
  {
    presetKey: 'sub_comm_anti_drug',
    category: 'mandatory_protection',
    name: 'Anti-Drug & Anti-Eve-Teasing Committee',
    nameBn: 'মাদক ও ইভটিজিং প্রতিরোধ কমিটি',
    descriptionBn: 'শিক্ষা প্রতিষ্ঠান প্রাঙ্গণ ও সংলগ্ন এলাকায় মাদকদ্রব্য নিয়ন্ত্রণ এবং ছাত্রীদের নিরাপদ যাতায়াত নিশ্চিতকরণ।',
    formationBasis: 'dshe_circular',
    formationBasisBn: 'সরকারি পরিপত্র ও জেলা প্রশাসন মনিটরিং নির্দেশনা (বাধ্যতামূলক)',
    isMandatoryProtection: true,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (প্রধান শিক্ষক)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (শারীরিক শিক্ষা শিক্ষক)' },
      { role: 'member', roleTitleBn: 'সদস্য (অভিভাবক প্রতিনিধি)' },
      { role: 'member', roleTitleBn: 'সদস্য (স্থানীয় গণ্যমান্য ব্যক্তি)' }
    ],
    termsOfReference: [
      'ধূমপান ও মাদকবিরোধী সচেতনতামূলক ক্লাস ও সেমিনারের আয়োজন।',
      'স্কুলের প্রবেশদ্বার ও সীমানায় বহিরাগত আড্ডা ও ইভটিজিং প্রতিরোধে নজরদারি।',
      'প্রয়োজনে স্থানীয় থানা ও উপজেলা প্রশাসনের সহায়তা গ্রহণ।'
    ]
  },
  {
    presetKey: 'sub_comm_anti_militancy',
    category: 'mandatory_protection',
    name: 'Anti-Militancy & Anti-Terrorism Committee',
    nameBn: 'জঙ্গিবাদ ও সন্ত্রাসবিরোধী কমিটি',
    descriptionBn: 'শিক্ষার্থীদের উগ্রবাদ ও ধ্বংসাত্মক অপতৎপরতা থেকে বিরত রাখা ও দেশপ্রেমমূলক কার্যক্রমে উদ্বুদ্ধকরণ।',
    formationBasis: 'dshe_circular',
    formationBasisBn: 'শিক্ষা মন্ত্রণালয় সার্কুলার মোতাবেক (বাধ্যতামূলক)',
    isMandatoryProtection: true,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (প্রধান শিক্ষক)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব (সহকারী প্রধান শিক্ষক)', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (ধর্মীয় শিক্ষক)' },
      { role: 'member', roleTitleBn: 'সদস্য (ম্যানেজিং কমিটি প্রতিনিধি)' }
    ],
    termsOfReference: [
      'শিক্ষার্থীদের একটানা অনুপস্থিতির তথ্য যাচাই ও অভিভাবকদের সাথে যোগাযোগ।',
      'সহ-শিক্ষা কার্যক্রম, খেলাধুলা ও সাংস্কৃতিক সম্পৃক্ততা বৃদ্ধি।',
      'জাতীয় ইতিহাস, ঐতিহ্য ও মূল্যবোধ গঠনে নিয়মিত দিকনির্দেশনা প্রদান।'
    ]
  },

  // ==========================================
  // Category C: একাডেমিক ও অভ্যন্তরীণ উপ-কমিটি
  // ==========================================
  {
    presetKey: 'sub_comm_admission',
    category: 'academic_internal',
    name: 'Admission Committee',
    nameBn: 'ভর্তি কমিটি',
    descriptionBn: 'সরকারি লটারি ও ভর্তি নীতিমালা অনুসরণপূর্বক নতুন শিক্ষাবর্ষে শিক্ষার্থী ভর্তি কার্যক্রম পরিচালনা।',
    formationBasis: 'headmaster_order',
    formationBasisBn: 'প্রধান শিক্ষকের অফিস আদেশ অনুযায়ী',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (সহকারী প্রধান শিক্ষক)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (আইসিটি শিক্ষক)' },
      { role: 'member', roleTitleBn: 'সদস্য (শ্রেণি শিক্ষক)' }
    ],
    termsOfReference: [
      'সরকারি কেন্দ্রীয় অনলাইন লটারি ও ভর্তি নির্দেশিকা প্রতিপালন।',
      'ভর্তিকৃত শিক্ষার্থীদের সনদ, জন্মনিবন্ধন ও কোটা যাচাই-বাছাই।',
      'ভর্তি রেজিস্টার হালনাগাদ ও বোর্ডের ইআইআইএন পোর্টালে ডাটা প্রেরণ।'
    ]
  },
  {
    presetKey: 'sub_comm_exam',
    category: 'academic_internal',
    name: 'Exam Management Committee',
    nameBn: 'পরীক্ষা পরিচালনা কমিটি',
    descriptionBn: 'অভ্যন্তরীণ ও বোর্ড পরীক্ষার রুটিন, প্রশ্নপত্র প্রণয়ন, মূল্যায়ন ও ফলাফল প্রকাশ নিশ্চিতকরণ।',
    formationBasis: 'headmaster_order',
    formationBasisBn: 'প্রধান শিক্ষকের অফিস আদেশ অনুযায়ী',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (সিনিয়র শিক্ষক)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (পরীক্ষা নিয়ন্ত্রক শিক্ষক)' },
      { role: 'member', roleTitleBn: 'সদস্য (আইসিটি শিক্ষক)' }
    ],
    termsOfReference: [
      'অভ্যন্তরীণ পরীক্ষার প্রশ্নপত্র মডারেশন, মুদ্রণ ও গোপনীয়তা নিশ্চিতকরণ।',
      'উত্তরপত্র মূল্যায়ন সময়সূচি তদারকি ও প্রগ্রেস রিপোর্ট কার্ড চূড়ান্তকরণ।',
      'এসএসসি/জেএসসি পরীক্ষার কেন্দ্র সমন্বয় ও প্রবেশপত্র বিতরণ।'
    ]
  },
  {
    presetKey: 'sub_comm_discipline',
    category: 'academic_internal',
    name: 'Discipline Committee',
    nameBn: 'শৃঙ্খলা কমিটি',
    descriptionBn: 'শিক্ষক-শিক্ষার্থী ও স্টাফদের নিয়মশৃঙ্খলা, উপস্থিতি, ইউনিফর্ম ও সময়ানুবর্তিতা পরিবীক্ষণ।',
    formationBasis: 'headmaster_order',
    formationBasisBn: 'প্রধান শিক্ষকের অফিস আদেশ অনুযায়ী',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (সহকারী প্রধান শিক্ষক)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (স্কাউট লিডার / রোভার)' },
      { role: 'member', roleTitleBn: 'সদস্য (শারীরিক শিক্ষা শিক্ষক)' }
    ],
    termsOfReference: [
      'প্রাত্যহিক সমাবেশ (অ্যাসেম্বলি) ও জাতীয় সংগীত শুদ্ধ সুরে পরিবেশন তদারকি।',
      'শিক্ষার্থীদের ড্রেসকোড, নির্ধারিত চুল ও পরিচয়পত্র (আইডি কার্ড) পরিধান নিশ্চিতকরণ।',
      'ক্লাস ফাঁকি রোধে নিয়মিত ক্যাম্পাস পরিভ্রমণ।'
    ]
  },
  {
    presetKey: 'sub_comm_sports_cultural',
    category: 'academic_internal',
    name: 'Sports & Cultural Committee',
    nameBn: 'ক্রীড়া ও সাংস্কৃতিক কমিটি',
    descriptionBn: 'বার্ষিক ক্রীড়া প্রতিযোগিতা, জাতীয় দিবসসমূহ ও বিতর্ক-সাংস্কৃতিক উৎসব আয়োজন।',
    formationBasis: 'headmaster_order',
    formationBasisBn: 'প্রধান শিক্ষকের অফিস আদেশ অনুযায়ী',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (শারীরিক শিক্ষা শিক্ষক / চারু ও কারুকলা শিক্ষক)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (সংগীত ও নাট্যকলা শিক্ষক)' },
      { role: 'member', roleTitleBn: 'সদস্য (বাংলা শিক্ষক)' }
    ],
    termsOfReference: [
      'একুশে ফেব্রুয়ারি, স্বাধীনতা দিবস ও বিজয় দিবস ভাবগাম্ভীর্যের সাথে উদযাপন।',
      'বার্ষিক ক্রীড়া ও সাংস্কৃতিক সপ্তাহ আয়োজন ও পুরস্কার বিতরণ।',
      'উপজেলা ও জেলা পর্যায়ের ক্রীড়া প্রতিযোগিতায় অংশগ্রহণের প্রস্তুতি।'
    ]
  },
  {
    presetKey: 'sub_comm_library_lab',
    category: 'academic_internal',
    name: 'Library & Laboratory Committee',
    nameBn: 'গ্রন্থাগার ও ল্যাব কমিটি',
    descriptionBn: 'বিজ্ঞানাগার যন্ত্রপাতি, রাসায়নিক সামগ্রী ও লাইব্রেরির বই রক্ষণাবেক্ষণ ও ব্যবহার নিশ্চিতকরণ।',
    formationBasis: 'headmaster_order',
    formationBasisBn: 'প্রধান শিক্ষকের অফিস আদেশ অনুযায়ী',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (পদার্থ/রসায়ন শিক্ষক)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব (গ্রন্থাগারিক)', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (জীববিজ্ঞান শিক্ষক)' },
      { role: 'member', roleTitleBn: 'সদস্য (ল্যাব সহকারী)' }
    ],
    termsOfReference: [
      'শিক্ষার্থীদের ব্যবহারিক ক্লাসের উপকরণ ও সুরক্ষামূলক সরঞ্জাম তদারকি।',
      'লাইব্রেরির বই ইস্যু রেজিস্টার পর্যবেক্ষণ ও নতুন বই সংযোজন সুপারিশ।',
      'ল্যাবরেটরি বর্জ্য অপসারণ ও অগ্নিনির্বাপক ব্যবস্থা সচল রাখা।'
    ]
  },
  {
    presetKey: 'sub_comm_health_sanitation',
    category: 'academic_internal',
    name: 'Health & Sanitation Committee',
    nameBn: 'স্বাস্থ্য ও স্যানিটেশন কমিটি',
    descriptionBn: 'নিরাপদ খাবার পানি, জেন্ডার-সংবেদনশীল ওয়াশব্লক ও স্বাস্থ্য সুরক্ষা নিশ্চিতকরণ।',
    formationBasis: 'headmaster_order',
    formationBasisBn: 'প্রধান শিক্ষকের অফিস আদেশ অনুযায়ী',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (জীববিজ্ঞান শিক্ষক / নারী শিক্ষক)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (রেড ক্রিসেন্ট সমন্বয়ক)' },
      { role: 'member', roleTitleBn: 'সদস্য (সুইপার সুপারভাইজার)' }
    ],
    termsOfReference: [
      'ছাত্র-ছাত্রীদের পৃথক টয়লেট ও মাসিক স্বাস্থ্য সুরক্ষায় স্যানিটারি ন্যাপকিন প্রাপ্যতা তদারকি।',
      'টিউবওয়েল ও ওয়াটার ফিল্টারের বিশুদ্ধতা এবং আর্সেনিক মুক্ত পানি পরীক্ষা।',
      'প্রাথমিক চিকিৎসা বক্স (ফার্স্ট এইড) সার্বক্ষণিক জীবন রক্ষাকারী ওষুধে সমৃদ্ধ রাখা।'
    ]
  },
  {
    presetKey: 'sub_comm_ict_website',
    category: 'academic_internal',
    name: 'ICT & Website Committee',
    nameBn: 'আইসিটি ও ওয়েবসাইট হালনাগাদ কমিটি',
    descriptionBn: 'মাল্টিমিডিয়া ক্লাসরুম, কম্পিউটার ল্যাব, ইন্টারনেট ও প্রাতিষ্ঠানিক ডিজিটাল পোর্টাল ব্যবস্থাপনা।',
    formationBasis: 'headmaster_order',
    formationBasisBn: 'প্রধান শিক্ষকের অফিস আদেশ অনুযায়ী',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'আহ্বায়ক (আইসিটি শিক্ষক)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব', isSecretary: true },
      { role: 'member', roleTitleBn: 'সদস্য (কম্পিউটার অপারেটর)' },
      { role: 'member', roleTitleBn: 'সদস্য (সহকারী শিক্ষক)' }
    ],
    termsOfReference: [
      'বিদ্যালয়ের অফিসিয়াল ওয়েবসাইট ও সামাজিক যোগাযোগ পাতা নিয়মিত হালনাগাদকরণ।',
      'শেখ রাসেল ডিজিটাল ল্যাব ও অন্যান্য কম্পিউটারের হার্ডওয়্যার রক্ষণাবেক্ষণ।',
      'অনলাইন ভর্তি, পরীক্ষার ফলাফল ও নোটিশ দ্রুত প্রকাশ নিশ্চিতকরণ।'
    ]
  },
  {
    presetKey: 'sub_comm_pta',
    category: 'academic_internal',
    name: 'Parent-Teacher Association (PTA)',
    nameBn: 'অভিভাবক-শিক্ষক সমিতি (পিটিএ)',
    descriptionBn: 'অভিভাবক ও শিক্ষকদের পারস্পরিক মতবিনিময়, ড্রপআউট রোধ ও শিক্ষার মানোন্নয়নে সমন্বয়।',
    formationBasis: 'general',
    formationBasisBn: 'বিদ্যালয়ের সাধারণ সভা ও অভিভাবক সমাবেশ সিদ্ধান্ত অনুযায়ী',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'সভাপতি (অভিভাবক প্রতিনিধি)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'সদস্য-সচিব (প্রধান শিক্ষক)', isSecretary: true },
      { role: 'member', roleTitleBn: 'সহ-সভাপতি (অভিভাবক প্রতিনিধি)' },
      { role: 'member', roleTitleBn: 'সদস্য (শ্রেণি শিক্ষক)' },
      { role: 'member', roleTitleBn: 'সদস্য (নারী অভিভাবক)' }
    ],
    termsOfReference: [
      'শিক্ষার্থীদের পড়াশোনার অগ্রগতি ও আচরণ নিয়ে ত্রৈমাসিক অভিভাবক সমাবেশ আহ্বান।',
      'ঝরে পড়ার ঝুঁকিতে থাকা শিক্ষার্থীদের বিষয়ে বিশেষ পরামর্শ ও সমাধান।',
      'বিদ্যালয় উন্নয়নে অভিভাবকদের সক্রিয় অংশগ্রহণ ও মতামত গ্রহণ।'
    ]
  }
];

export const MANDATORY_DSHE_PRESET_KEYS = [
  'sub_comm_anti_bullying',
  'sub_comm_sexual_harassment',
  'sub_comm_anti_drug',
  'sub_comm_audit'
];

export const SUB_COMMITTEE_CATEGORIES: {
  id: SubCommitteeCategory;
  name: string;
  nameBn: string;
  badgeColor: string;
  borderAccent: string;
  iconBg: string;
  descriptionBn: string;
}[] = [
  {
    id: 'financial_admin',
    name: 'Financial & Administrative',
    nameBn: 'আর্থিক ও প্রশাসনিক উপ-কমিটি',
    badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    borderAccent: 'border-l-emerald-600',
    iconBg: 'bg-emerald-100 text-emerald-700',
    descriptionBn: 'ম্যানেজিং কমিটির রেজুলেশন অনুযায়ী গঠিত অর্থ, ক্রয়, অডিট ও অবকাঠামো উপ-কমিটি।'
  },
  {
    id: 'mandatory_protection',
    name: 'Mandatory Protection (DSHE)',
    nameBn: 'সরকারি বাধ্যতামূলক সুরক্ষা কমিটি',
    badgeColor: 'bg-rose-50 text-rose-800 border-rose-200',
    borderAccent: 'border-l-rose-600',
    iconBg: 'bg-rose-100 text-rose-700',
    descriptionBn: 'মাউশি ও শিক্ষা মন্ত্রণালয়ের পরিপত্র অনুযায়ী শিক্ষার্থী ও নারী সুরক্ষায় গঠিত কমিটি।'
  },
  {
    id: 'academic_internal',
    name: 'Academic & Co-Curricular',
    nameBn: 'একাডেমিক ও অভ্যন্তরীণ উপ-কমিটি',
    badgeColor: 'bg-blue-50 text-blue-800 border-blue-200',
    borderAccent: 'border-l-blue-600',
    iconBg: 'bg-blue-100 text-blue-700',
    descriptionBn: 'প্রধান শিক্ষকের বার্ষিক অফিস আদেশ অনুযায়ী গঠিত শিক্ষা ও সহ-শিক্ষা কমিটি।'
  },
  {
    id: 'custom',
    name: 'Ad-hoc & Special',
    nameBn: 'বিশেষ ও অ্যাডহক উপ-কমিটি',
    badgeColor: 'bg-purple-50 text-purple-800 border-purple-200',
    borderAccent: 'border-l-purple-600',
    iconBg: 'bg-purple-100 text-purple-700',
    descriptionBn: 'নির্দিষ্ট মেয়াদে বিশেষ প্রয়োজনে গঠিত প্রাতিষ্ঠানিক উপ-কমিটি।'
  }
];

export const DEFAULT_ROLE_OPTIONS = [
  { value: 'convener', labelBn: 'আহ্বায়ক (Convener)', roleTitleEn: 'Convener' },
  { value: 'member_secretary', labelBn: 'সদস্য-সচিব (Member Secretary)', roleTitleEn: 'Member Secretary' },
  { value: 'counselor_focal', labelBn: 'ফোকাল পয়েন্ট / কাউন্সেলর', roleTitleEn: 'Counselor / Focal Point' },
  { value: 'member', labelBn: 'সদস্য (Member)', roleTitleEn: 'Member' },
  { value: 'advisor', labelBn: 'উপদেষ্টা (Advisor)', roleTitleEn: 'Advisor' }
];
