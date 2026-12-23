import {
  AcademicClass,
  AcademicWingId,
  EducationLevel,
  Institution,
  InstitutionSubtype,
  InstitutionType,
  ManagementType,
  MpoStatus,
  OwnershipType
} from '../types';

export const INSTITUTION_PROFILE_SCHEMA_VERSION = 2;

export interface IdentifierRequirement {
  applicable: boolean;
  required: boolean;
  labelBn: string;
  labelEn: string;
  placeholder: string;
}

export interface InstitutionProfileDefinition {
  id: string;
  type: InstitutionType;
  subtype: InstitutionSubtype;
  typeLabelBn: string;
  typeLabelEn: string;
  subtypeLabelBn: string;
  subtypeLabelEn: string;
  descriptionBn: string;
  descriptionEn: string;
  ownershipType?: OwnershipType;
  managementType?: ManagementType;
  mpoStatus?: MpoStatus;
  defaultWings?: AcademicWingId[];
  optionalWings?: AcademicWingId[];
  namePlaceholderBn?: string;
  namePlaceholderEn?: string;
  hasExamCenter?: boolean;
  policyIds?: string[];
  educationLevels: EducationLevel[];
  regulatoryAuthorityBn: string;
  regulatoryAuthorityEn: string;
  defaultBoard: string;
  applicableBoards: { id: string; nameEn: string; nameBn: string }[];
  headDesignation: {
    id: string;
    nameEn: string;
    nameBn: string;
  };
  identifiers: {
    eiin: IdentifierRequirement;
    schoolCode: IdentifierRequirement;
    mpoCode: IdentifierRequirement;
    emisCode: IdentifierRequirement;
    collegeCode: IdentifierRequirement;
    madrasahCode: IdentifierRequirement;
  };
  hasAcademicGroups: boolean;
  curriculumProfileId: string;
  defaultClasses: {
    id: string;
    name: string;
    nameBn: string;
    level: EducationLevel;
    order: number;
  }[];
  moduleCapabilities: {
    academicGroups: boolean;
    boardRegistration: boolean;
    mpoPayroll: boolean;
    hspStipend: boolean;
    practicalAssessment: boolean;
    continuousAssessment: boolean;
    publicExams: string[];
  };
}

export const GENERAL_EDUCATION_BOARDS = [
  { id: 'dhaka', nameEn: 'Board of Intermediate and Secondary Education, Dhaka', nameBn: 'মাধ্যমিক ও উচ্চমাধ্যমিক শিক্ষা বোর্ড, ঢাকা' },
  { id: 'rajshahi', nameEn: 'Board of Intermediate and Secondary Education, Rajshahi', nameBn: 'মাধ্যমিক ও উচ্চমাধ্যমিক শিক্ষা বোর্ড, রাজশাহী' },
  { id: 'comilla', nameEn: 'Board of Intermediate and Secondary Education, Cumilla', nameBn: 'মাধ্যমিক ও উচ্চমাধ্যমিক শিক্ষা বোর্ড, কুমিল্লা' },
  { id: 'jessore', nameEn: 'Board of Intermediate and Secondary Education, Jashore', nameBn: 'মাধ্যমিক ও উচ্চমাধ্যমিক শিক্ষা বোর্ড, যশোর' },
  { id: 'chittagong', nameEn: 'Board of Intermediate and Secondary Education, Chattogram', nameBn: 'মাধ্যমিক ও উচ্চমাধ্যমিক শিক্ষা বোর্ড, চট্টগ্রাম' },
  { id: 'barishal', nameEn: 'Board of Intermediate and Secondary Education, Barishal', nameBn: 'মাধ্যমিক ও উচ্চমাধ্যমিক শিক্ষা বোর্ড, বরিশাল' },
  { id: 'sylhet', nameEn: 'Board of Intermediate and Secondary Education, Sylhet', nameBn: 'মাধ্যমিক ও উচ্চমাধ্যমিক শিক্ষা বোর্ড, সিলেট' },
  { id: 'dinajpur', nameEn: 'Board of Intermediate and Secondary Education, Dinajpur', nameBn: 'মাধ্যমিক ও উচ্চমাধ্যমিক শিক্ষা বোর্ড, দিনাজপুর' },
  { id: 'mymensingh', nameEn: 'Board of Intermediate and Secondary Education, Mymensingh', nameBn: 'মাধ্যমিক ও উচ্চমাধ্যমিক শিক্ষা বোর্ড, ময়মনসিংহ' }
];

export const MADRASAH_BOARDS = [
  { id: 'bmeb', nameEn: 'Bangladesh Madrasah Education Board (BMEB)', nameBn: 'বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড, ঢাকা' }
];

export const PRIMARY_AUTHORITIES = [
  { id: 'dpe', nameEn: 'Directorate of Primary Education (DPE)', nameBn: 'প্রাথমিক শিক্ষা অধিদপ্তর (DPE)' }
];

export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, { bn: string; en: string }> = {
  pre_primary: { bn: 'প্রাক-প্রাথমিক', en: 'Pre-Primary' },
  primary: { bn: 'প্রাথমিক (১ম–৫ম)', en: 'Primary (1–5)' },
  junior_secondary: { bn: 'নিম্ন মাধ্যমিক (৬ষ্ঠ–৮ম)', en: 'Junior Secondary (6–8)' },
  secondary: { bn: 'মাধ্যমিক (৬ষ্ঠ–১০ম)', en: 'Secondary (6–10)' },
  higher_secondary: { bn: 'উচ্চমাধ্যমিক (একাদশ–দ্বাদশ)', en: 'Higher Secondary (11–12)' },
  ebtedayee: { bn: 'ইবতেদায়ী (১ম–৫ম)', en: 'Ebtedayee (1–5)' },
  dakhil: { bn: 'দাখিল (৬ষ্ঠ–১০ম)', en: 'Dakhil (6–10)' },
  alim: { bn: 'আলিম (একাদশ–দ্বাদশ)', en: 'Alim (11–12)' },
  degree_pass: { bn: 'স্নাতক (পাস)', en: 'Degree (Pass)' }
};

const PRIMARY_CLASSES: InstitutionProfileDefinition['defaultClasses'] = [
  { id: 'cls_pre_primary', name: 'Pre-Primary', nameBn: 'প্রাক-প্রাথমিক', level: 'pre_primary', order: 0 },
  { id: 'cls_1', name: 'Class 1', nameBn: 'প্রথম শ্রেণি', level: 'primary', order: 1 },
  { id: 'cls_2', name: 'Class 2', nameBn: 'দ্বিতীয় শ্রেণি', level: 'primary', order: 2 },
  { id: 'cls_3', name: 'Class 3', nameBn: 'তৃতীয় শ্রেণি', level: 'primary', order: 3 },
  { id: 'cls_4', name: 'Class 4', nameBn: 'চতুর্থ শ্রেণি', level: 'primary', order: 4 },
  { id: 'cls_5', name: 'Class 5', nameBn: 'পঞ্চম শ্রেণি', level: 'primary', order: 5 }
];

const KG_CLASSES: InstitutionProfileDefinition['defaultClasses'] = [
  { id: 'cls_play', name: 'Play', nameBn: 'প্লে', level: 'pre_primary', order: -2 },
  { id: 'cls_nursery', name: 'Nursery', nameBn: 'নার্সারি', level: 'pre_primary', order: -1 },
  { id: 'cls_kg', name: 'KG', nameBn: 'কেজি', level: 'pre_primary', order: 0 },
  ...PRIMARY_CLASSES.filter(c => c.level === 'primary')
];

const SECONDARY_CLASSES: InstitutionProfileDefinition['defaultClasses'] = [
  { id: 'cls_6', name: 'Class 6', nameBn: 'ষষ্ঠ শ্রেণি', level: 'secondary', order: 6 },
  { id: 'cls_7', name: 'Class 7', nameBn: 'সপ্তম শ্রেণি', level: 'secondary', order: 7 },
  { id: 'cls_8', name: 'Class 8', nameBn: 'অষ্টম শ্রেণি', level: 'secondary', order: 8 },
  { id: 'cls_9', name: 'Class 9', nameBn: 'নবম শ্রেণি', level: 'secondary', order: 9 },
  { id: 'cls_10', name: 'Class 10', nameBn: 'দশম শ্রেণি', level: 'secondary', order: 10 }
];

const COLLEGE_CLASSES: InstitutionProfileDefinition['defaultClasses'] = [
  { id: 'cls_11', name: 'Class 11 (HSC 1st Year)', nameBn: 'একাদশ শ্রেণি', level: 'higher_secondary', order: 11 },
  { id: 'cls_12', name: 'Class 12 (HSC 2nd Year)', nameBn: 'দ্বাদশ শ্রেণি', level: 'higher_secondary', order: 12 }
];

const EBTEDAYEE_CLASSES: InstitutionProfileDefinition['defaultClasses'] = [
  { id: 'cls_ebt_1', name: 'Ebtedayee 1', nameBn: 'এবতেদায়ী ১ম শ্রেণি', level: 'ebtedayee', order: 1 },
  { id: 'cls_ebt_2', name: 'Ebtedayee 2', nameBn: 'এবতেদায়ী ২য় শ্রেণি', level: 'ebtedayee', order: 2 },
  { id: 'cls_ebt_3', name: 'Ebtedayee 3', nameBn: 'এবতেদায়ী ৩য় শ্রেণি', level: 'ebtedayee', order: 3 },
  { id: 'cls_ebt_4', name: 'Ebtedayee 4', nameBn: 'এবতেদায়ী ৪র্থ শ্রেণি', level: 'ebtedayee', order: 4 },
  { id: 'cls_ebt_5', name: 'Ebtedayee 5', nameBn: 'এবতেদায়ী ৫ম শ্রেণি', level: 'ebtedayee', order: 5 }
];

const DAKHIL_CLASSES: InstitutionProfileDefinition['defaultClasses'] = [
  { id: 'cls_dak_6', name: 'Dakhil 6', nameBn: 'দাখিল ৬ষ্ঠ শ্রেণি', level: 'dakhil', order: 6 },
  { id: 'cls_dak_7', name: 'Dakhil 7', nameBn: 'দাখিল ৭ম শ্রেণি', level: 'dakhil', order: 7 },
  { id: 'cls_dak_8', name: 'Dakhil 8', nameBn: 'দাখিল ৮ম শ্রেণি', level: 'dakhil', order: 8 },
  { id: 'cls_dak_9', name: 'Dakhil 9', nameBn: 'দাখিল ৯ম শ্রেণি', level: 'dakhil', order: 9 },
  { id: 'cls_dak_10', name: 'Dakhil 10', nameBn: 'দাখিল ১০ম শ্রেণি', level: 'dakhil', order: 10 }
];

const ALIM_CLASSES: InstitutionProfileDefinition['defaultClasses'] = [
  { id: 'cls_alim_1', name: 'Alim 1st Year', nameBn: 'আলিম ১ম বর্ষ', level: 'alim', order: 11 },
  { id: 'cls_alim_2', name: 'Alim 2nd Year', nameBn: 'আলিম ২য় বর্ষ', level: 'alim', order: 12 }
];

const NOT_APPLICABLE: IdentifierRequirement = {
  applicable: false,
  required: false,
  labelBn: '',
  labelEn: '',
  placeholder: ''
};

export interface InstitutionTypeCatalogEntry {
  type: InstitutionType;
  labelBn: string;
  labelEn: string;
  shortDescBn: string;
  shortDescEn: string;
  subtypes: {
    subtype: InstitutionSubtype;
    labelBn: string;
    labelEn: string;
  }[];
}

export const INSTITUTION_TYPE_CATALOG: InstitutionTypeCatalogEntry[] = [
  {
    type: 'primary',
    labelBn: 'প্রাথমিক',
    labelEn: 'Primary',
    shortDescBn: 'প্রাক-প্রাথমিক থেকে ৫ম শ্রেণি',
    shortDescEn: 'Pre-Primary to Class 5',
    subtypes: [
      { subtype: 'government', labelBn: 'সরকারি', labelEn: 'Government' },
      { subtype: 'kindergarten', labelBn: 'কিন্ডারগার্টেন', labelEn: 'Kindergarten' }
    ]
  },
  {
    type: 'secondary',
    labelBn: 'মাধ্যমিক',
    labelEn: 'Secondary',
    shortDescBn: '৬ষ্ঠ থেকে ১০ম শ্রেণি (এসএসসি)',
    shortDescEn: 'Class 6 to 10 (SSC)',
    subtypes: [
      { subtype: 'government', labelBn: 'সরকারি', labelEn: 'Government' },
      { subtype: 'mpo', labelBn: 'এমপিও', labelEn: 'MPO' },
      { subtype: 'private', labelBn: 'নন-এমপিও', labelEn: 'Non-MPO' }
    ]
  },
  {
    type: 'school_and_college',
    labelBn: 'স্কুল অ্যান্ড কলেজ',
    labelEn: 'School & College',
    shortDescBn: 'মাধ্যমিক ও উচ্চমাধ্যমিক সমন্বিত (৬ষ্ঠ–১২শ)',
    shortDescEn: 'Combined Secondary & Higher Secondary (6–12)',
    subtypes: [
      { subtype: 'government', labelBn: 'সরকারি', labelEn: 'Government' },
      { subtype: 'mpo', labelBn: 'এমপিও', labelEn: 'MPO' },
      { subtype: 'private', labelBn: 'নন-এমপিও', labelEn: 'Non-MPO' }
    ]
  },
  {
    type: 'college',
    labelBn: 'কলেজ',
    labelEn: 'College',
    shortDescBn: 'উচ্চমাধ্যমিক (একাদশ–দ্বাদশ / এইচএসসি)',
    shortDescEn: 'Higher Secondary (Class 11–12 / HSC)',
    subtypes: [
      { subtype: 'government', labelBn: 'সরকারি', labelEn: 'Government' },
      { subtype: 'mpo', labelBn: 'এমপিও', labelEn: 'MPO' },
      { subtype: 'private', labelBn: 'নন-এমপিও', labelEn: 'Non-MPO' }
    ]
  },
  {
    type: 'madrasah',
    labelBn: 'মাদ্রাসা',
    labelEn: 'Madrasah',
    shortDescBn: 'বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড অনুমোদিত স্তর',
    shortDescEn: 'Bangladesh Madrasah Education Board Levels',
    subtypes: [
      { subtype: 'ebtedayee', labelBn: 'স্বতন্ত্র ইবতেদায়ী', labelEn: 'Independent Ebtedayee' },
      { subtype: 'dakhil', labelBn: 'দাখিল', labelEn: 'Dakhil' },
      { subtype: 'alim', labelBn: 'আলিম', labelEn: 'Alim' }
    ]
  }
];

function makeProfileKey(type: InstitutionType, subtype: InstitutionSubtype): string {
  return `${type}::${subtype}`;
}

const PROFILES_LIST: InstitutionProfileDefinition[] = [
  // 1. PRIMARY
  {
    id: makeProfileKey('primary', 'government'),
    type: 'primary',
    subtype: 'government',
    typeLabelBn: 'প্রাথমিক',
    typeLabelEn: 'Primary',
    subtypeLabelBn: 'সরকারি',
    subtypeLabelEn: 'Government',
    descriptionBn: 'সরকারি প্রাথমিক বিদ্যালয় (প্রাক-প্রাথমিক থেকে ৫ম শ্রেণি)',
    descriptionEn: 'Government Primary School (Pre-Primary to Class 5)',
    educationLevels: ['pre_primary', 'primary'],
    regulatoryAuthorityBn: 'প্রাথমিক শিক্ষা অধিদপ্তর (DPE)',
    regulatoryAuthorityEn: 'Directorate of Primary Education (DPE)',
    defaultBoard: 'Directorate of Primary Education (DPE)',
    applicableBoards: PRIMARY_AUTHORITIES,
    headDesignation: { id: 'des_head_teacher', nameEn: 'Head Teacher', nameBn: 'প্রধান শিক্ষক' },
    identifiers: {
      eiin: { applicable: true, required: false, labelBn: 'EIIN (ঐচ্ছিক)', labelEn: 'EIIN (Optional)', placeholder: '100001' },
      schoolCode: { applicable: true, required: false, labelBn: 'বিদ্যালয় কোড', labelEn: 'School Code', placeholder: '9101' },
      mpoCode: NOT_APPLICABLE,
      emisCode: { applicable: true, required: false, labelBn: 'EMIS / DPE কোড', labelEn: 'EMIS / DPE Code', placeholder: '912040101' },
      collegeCode: NOT_APPLICABLE,
      madrasahCode: NOT_APPLICABLE
    },
    hasAcademicGroups: false,
    curriculumProfileId: 'curr_nctb_primary',
    defaultClasses: PRIMARY_CLASSES,
    moduleCapabilities: {
      academicGroups: false,
      boardRegistration: false,
      mpoPayroll: false,
      hspStipend: true,
      practicalAssessment: false,
      continuousAssessment: true,
      publicExams: []
    }
  },
  {
    id: makeProfileKey('primary', 'kindergarten'),
    type: 'primary',
    subtype: 'kindergarten',
    typeLabelBn: 'প্রাথমিক',
    typeLabelEn: 'Primary',
    subtypeLabelBn: 'কিন্ডারগার্টেন',
    subtypeLabelEn: 'Kindergarten',
    descriptionBn: 'কিন্ডারগার্টেন ও প্রাইভেট প্রাথমিক বিদ্যালয় (প্লে থেকে ৫ম শ্রেণি)',
    descriptionEn: 'Kindergarten & Private Primary School (Play to Class 5)',
    educationLevels: ['pre_primary', 'primary'],
    regulatoryAuthorityBn: 'প্রাথমিক শিক্ষা অধিদপ্তর (DPE)',
    regulatoryAuthorityEn: 'Directorate of Primary Education (DPE)',
    defaultBoard: 'Directorate of Primary Education (DPE)',
    applicableBoards: PRIMARY_AUTHORITIES,
    headDesignation: { id: 'des_principal', nameEn: 'Principal', nameBn: 'অধ্যক্ষ' },
    identifiers: {
      eiin: { applicable: true, required: false, labelBn: 'EIIN (যদি থাকে)', labelEn: 'EIIN (If Available)', placeholder: '100001' },
      schoolCode: { applicable: true, required: false, labelBn: 'নিবন্ধন / বিদ্যালয় কোড', labelEn: 'Registration / School Code', placeholder: 'KG-101' },
      mpoCode: NOT_APPLICABLE,
      emisCode: NOT_APPLICABLE,
      collegeCode: NOT_APPLICABLE,
      madrasahCode: NOT_APPLICABLE
    },
    hasAcademicGroups: false,
    curriculumProfileId: 'curr_nctb_primary',
    defaultClasses: KG_CLASSES,
    moduleCapabilities: {
      academicGroups: false,
      boardRegistration: false,
      mpoPayroll: false,
      hspStipend: false,
      practicalAssessment: false,
      continuousAssessment: true,
      publicExams: []
    }
  },

  // 2. SECONDARY
  ...(['government', 'mpo', 'private'] as const).map((subtype): InstitutionProfileDefinition => ({
    id: makeProfileKey('secondary', subtype),
    type: 'secondary',
    subtype,
    typeLabelBn: 'মাধ্যমিক',
    typeLabelEn: 'Secondary',
    subtypeLabelBn: subtype === 'government' ? 'সরকারি' : subtype === 'mpo' ? 'এমপিও' : 'প্রাইভেট',
    subtypeLabelEn: subtype === 'government' ? 'Government' : subtype === 'mpo' ? 'MPO' : 'Private',
    descriptionBn:
      subtype === 'government'
        ? 'সরকারি মাধ্যমিক বিদ্যালয় (৬ষ্ঠ–১০ম শ্রেণি)'
        : subtype === 'mpo'
        ? 'এমপিওভুক্ত মাধ্যমিক বিদ্যালয় (৬ষ্ঠ–১০ম শ্রেণি)'
        : 'বেসরকারি / প্রাইভেট মাধ্যমিক বিদ্যালয় (৬ষ্ঠ–১০ম শ্রেণি)',
    descriptionEn: `${subtype === 'government' ? 'Government' : subtype === 'mpo' ? 'MPO' : 'Private'} Secondary School (Class 6–10)`,
    educationLevels: ['junior_secondary', 'secondary'],
    regulatoryAuthorityBn: 'মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর (DSHE)',
    regulatoryAuthorityEn: 'Directorate of Secondary and Higher Education (DSHE)',
    defaultBoard: GENERAL_EDUCATION_BOARDS[0].nameEn,
    applicableBoards: GENERAL_EDUCATION_BOARDS,
    headDesignation: { id: 'des_head_teacher', nameEn: 'Head Teacher', nameBn: 'প্রধান শিক্ষক' },
    identifiers: {
      eiin: {
        applicable: true,
        required: subtype !== 'private',
        labelBn: subtype === 'private' ? 'EIIN (ঐচ্ছিক)' : 'EIIN নম্বর',
        labelEn: subtype === 'private' ? 'EIIN (Optional)' : 'EIIN Number',
        placeholder: '123456'
      },
      schoolCode: { applicable: true, required: false, labelBn: 'বিদ্যালয় কোড', labelEn: 'School Code', placeholder: '4521' },
      mpoCode:
        subtype === 'mpo'
          ? { applicable: true, required: false, labelBn: 'এমপিও কোড', labelEn: 'MPO Code', placeholder: '2601041301' }
          : NOT_APPLICABLE,
      emisCode: NOT_APPLICABLE,
      collegeCode: NOT_APPLICABLE,
      madrasahCode: NOT_APPLICABLE
    },
    hasAcademicGroups: true,
    curriculumProfileId: 'curr_nctb_2012',
    defaultClasses: SECONDARY_CLASSES,
    moduleCapabilities: {
      academicGroups: true,
      boardRegistration: true,
      mpoPayroll: subtype === 'mpo',
      hspStipend: true,
      practicalAssessment: true,
      continuousAssessment: true,
      publicExams: ['SSC']
    }
  })),

  // 3. SCHOOL & COLLEGE (Multi-level: Secondary + Higher Secondary)
  ...(['government', 'mpo', 'private'] as const).map((subtype): InstitutionProfileDefinition => ({
    id: makeProfileKey('school_and_college', subtype),
    type: 'school_and_college',
    subtype,
    typeLabelBn: 'স্কুল অ্যান্ড কলেজ',
    typeLabelEn: 'School & College',
    subtypeLabelBn: subtype === 'government' ? 'সরকারি' : subtype === 'mpo' ? 'এমপিও' : 'প্রাইভেট',
    subtypeLabelEn: subtype === 'government' ? 'Government' : subtype === 'mpo' ? 'MPO' : 'Private',
    descriptionBn: 'মাধ্যমিক ও উচ্চমাধ্যমিক সমন্বিত প্রতিষ্ঠান (৬ষ্ঠ থেকে দ্বাদশ শ্রেণি)',
    descriptionEn: 'Multi-level School & College (Class 6 to 12)',
    educationLevels: ['junior_secondary', 'secondary', 'higher_secondary'],
    regulatoryAuthorityBn: 'মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর (DSHE)',
    regulatoryAuthorityEn: 'Directorate of Secondary and Higher Education (DSHE)',
    defaultBoard: GENERAL_EDUCATION_BOARDS[0].nameEn,
    applicableBoards: GENERAL_EDUCATION_BOARDS,
    headDesignation: { id: 'des_principal', nameEn: 'Principal', nameBn: 'অধ্যক্ষ' },
    identifiers: {
      eiin: {
        applicable: true,
        required: subtype !== 'private',
        labelBn: subtype === 'private' ? 'EIIN (ঐচ্ছিক)' : 'EIIN নম্বর',
        labelEn: subtype === 'private' ? 'EIIN (Optional)' : 'EIIN Number',
        placeholder: '123456'
      },
      schoolCode: { applicable: true, required: false, labelBn: 'বিদ্যালয় কোড', labelEn: 'School Code', placeholder: '4521' },
      collegeCode: { applicable: true, required: false, labelBn: 'কলেজ কোড', labelEn: 'College Code', placeholder: '1045' },
      mpoCode:
        subtype === 'mpo'
          ? { applicable: true, required: false, labelBn: 'এমপিও কোড', labelEn: 'MPO Code', placeholder: '2601041301' }
          : NOT_APPLICABLE,
      emisCode: NOT_APPLICABLE,
      madrasahCode: NOT_APPLICABLE
    },
    hasAcademicGroups: true,
    curriculumProfileId: 'curr_nctb_2012',
    defaultClasses: [...SECONDARY_CLASSES, ...COLLEGE_CLASSES],
    moduleCapabilities: {
      academicGroups: true,
      boardRegistration: true,
      mpoPayroll: subtype === 'mpo',
      hspStipend: true,
      practicalAssessment: true,
      continuousAssessment: true,
      publicExams: ['SSC', 'HSC']
    }
  })),

  // 4. COLLEGE
  ...(['government', 'mpo', 'private'] as const).map((subtype): InstitutionProfileDefinition => ({
    id: makeProfileKey('college', subtype),
    type: 'college',
    subtype,
    typeLabelBn: 'কলেজ',
    typeLabelEn: 'College',
    subtypeLabelBn: subtype === 'government' ? 'সরকারি' : subtype === 'mpo' ? 'এমপিও' : 'প্রাইভেট',
    subtypeLabelEn: subtype === 'government' ? 'Government' : subtype === 'mpo' ? 'MPO' : 'Private',
    descriptionBn: 'উচ্চমাধ্যমিক কলেজ (একাদশ ও দ্বাদশ শ্রেণি / এইচএসসি)',
    descriptionEn: 'Higher Secondary College (Class 11–12 / HSC)',
    educationLevels: ['higher_secondary'],
    regulatoryAuthorityBn: 'মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর (DSHE)',
    regulatoryAuthorityEn: 'Directorate of Secondary and Higher Education (DSHE)',
    defaultBoard: GENERAL_EDUCATION_BOARDS[0].nameEn,
    applicableBoards: GENERAL_EDUCATION_BOARDS,
    headDesignation: { id: 'des_principal', nameEn: 'Principal', nameBn: 'অধ্যক্ষ' },
    identifiers: {
      eiin: {
        applicable: true,
        required: subtype !== 'private',
        labelBn: subtype === 'private' ? 'EIIN (ঐচ্ছিক)' : 'EIIN নম্বর',
        labelEn: subtype === 'private' ? 'EIIN (Optional)' : 'EIIN Number',
        placeholder: '123456'
      },
      schoolCode: NOT_APPLICABLE,
      collegeCode: { applicable: true, required: false, labelBn: 'কলেজ কোড', labelEn: 'College Code', placeholder: '1045' },
      mpoCode:
        subtype === 'mpo'
          ? { applicable: true, required: false, labelBn: 'এমপিও কোড', labelEn: 'MPO Code', placeholder: '2601043101' }
          : NOT_APPLICABLE,
      emisCode: NOT_APPLICABLE,
      madrasahCode: NOT_APPLICABLE
    },
    hasAcademicGroups: true,
    curriculumProfileId: 'curr_nctb_hsc',
    defaultClasses: COLLEGE_CLASSES,
    moduleCapabilities: {
      academicGroups: true,
      boardRegistration: true,
      mpoPayroll: subtype === 'mpo',
      hspStipend: true,
      practicalAssessment: true,
      continuousAssessment: false,
      publicExams: ['HSC']
    }
  })),

  // 5. MADRASAH (Ebtedayee, Dakhil, Alim — supports multi-level!)
  {
    id: makeProfileKey('madrasah', 'ebtedayee'),
    type: 'madrasah',
    subtype: 'ebtedayee',
    typeLabelBn: 'মাদ্রাসা',
    typeLabelEn: 'Madrasah',
    subtypeLabelBn: 'এবতেদায়ী',
    subtypeLabelEn: 'Ebtedayee',
    descriptionBn: 'স্বতন্ত্র এবতেদায়ী মাদ্রাসা (১ম থেকে ৫ম শ্রেণি)',
    descriptionEn: 'Ebtedayee Madrasah (Class 1–5)',
    educationLevels: ['ebtedayee'],
    regulatoryAuthorityBn: 'বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড / মাদ্রাসা শিক্ষা অধিদপ্তর',
    regulatoryAuthorityEn: 'Bangladesh Madrasah Education Board (BMEB) / DME',
    defaultBoard: MADRASAH_BOARDS[0].nameEn,
    applicableBoards: MADRASAH_BOARDS,
    headDesignation: { id: 'des_ebtedayee_head', nameEn: 'Ebtedayee Head', nameBn: 'এবতেদায়ী প্রধান' },
    identifiers: {
      eiin: { applicable: true, required: false, labelBn: 'EIIN (ঐচ্ছিক)', labelEn: 'EIIN (Optional)', placeholder: '130001' },
      schoolCode: NOT_APPLICABLE,
      collegeCode: NOT_APPLICABLE,
      mpoCode: { applicable: true, required: false, labelBn: 'এমপিও / অনুদান কোড (ঐচ্ছিক)', labelEn: 'MPO / Grant Code (Optional)', placeholder: '' },
      emisCode: NOT_APPLICABLE,
      madrasahCode: { applicable: true, required: false, labelBn: 'মাদ্রাসা কোড', labelEn: 'Madrasah Code', placeholder: '18501' }
    },
    hasAcademicGroups: false,
    curriculumProfileId: 'curr_bmeb_ebtedayee',
    defaultClasses: EBTEDAYEE_CLASSES,
    moduleCapabilities: {
      academicGroups: false,
      boardRegistration: false,
      mpoPayroll: false,
      hspStipend: true,
      practicalAssessment: false,
      continuousAssessment: true,
      publicExams: []
    }
  },
  {
    id: makeProfileKey('madrasah', 'dakhil'),
    type: 'madrasah',
    subtype: 'dakhil',
    typeLabelBn: 'মাদ্রাসা',
    typeLabelEn: 'Madrasah',
    subtypeLabelBn: 'দাখিল',
    subtypeLabelEn: 'Dakhil',
    descriptionBn: 'দাখিল মাদ্রাসা (এবতেদায়ী ১ম–৫ম ও দাখিল ৬ষ্ঠ–১০ম)',
    descriptionEn: 'Dakhil Madrasah (Ebtedayee 1–5 & Dakhil 6–10)',
    educationLevels: ['ebtedayee', 'dakhil'],
    regulatoryAuthorityBn: 'বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড (BMEB)',
    regulatoryAuthorityEn: 'Bangladesh Madrasah Education Board (BMEB)',
    defaultBoard: MADRASAH_BOARDS[0].nameEn,
    applicableBoards: MADRASAH_BOARDS,
    headDesignation: { id: 'des_superintendent', nameEn: 'Superintendent', nameBn: 'সুপারিনটেনডেন্ট' },
    identifiers: {
      eiin: { applicable: true, required: true, labelBn: 'EIIN নম্বর', labelEn: 'EIIN Number', placeholder: '130456' },
      schoolCode: NOT_APPLICABLE,
      collegeCode: NOT_APPLICABLE,
      mpoCode: { applicable: true, required: false, labelBn: 'এমপিও কোড (ঐচ্ছিক)', labelEn: 'MPO Code (Optional)', placeholder: '2601042101' },
      emisCode: NOT_APPLICABLE,
      madrasahCode: { applicable: true, required: false, labelBn: 'মাদ্রাসা কোড', labelEn: 'Madrasah Code', placeholder: '18502' }
    },
    hasAcademicGroups: true,
    curriculumProfileId: 'curr_bmeb_dakhil',
    defaultClasses: [...EBTEDAYEE_CLASSES, ...DAKHIL_CLASSES],
    moduleCapabilities: {
      academicGroups: true,
      boardRegistration: true,
      mpoPayroll: true,
      hspStipend: true,
      practicalAssessment: true,
      continuousAssessment: true,
      publicExams: ['Dakhil']
    }
  },
  {
    id: makeProfileKey('madrasah', 'alim'),
    type: 'madrasah',
    subtype: 'alim',
    typeLabelBn: 'মাদ্রাসা',
    typeLabelEn: 'Madrasah',
    subtypeLabelBn: 'আলিম',
    subtypeLabelEn: 'Alim',
    descriptionBn: 'আলিম মাদ্রাসা (এবতেদায়ী, দাখিল ও আলিম সমন্বিত স্তর)',
    descriptionEn: 'Alim Madrasah (Multi-level Ebtedayee, Dakhil & Alim)',
    educationLevels: ['ebtedayee', 'dakhil', 'alim'],
    regulatoryAuthorityBn: 'বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড (BMEB)',
    regulatoryAuthorityEn: 'Bangladesh Madrasah Education Board (BMEB)',
    defaultBoard: MADRASAH_BOARDS[0].nameEn,
    applicableBoards: MADRASAH_BOARDS,
    headDesignation: { id: 'des_principal', nameEn: 'Principal', nameBn: 'অধ্যক্ষ' },
    identifiers: {
      eiin: { applicable: true, required: true, labelBn: 'EIIN নম্বর', labelEn: 'EIIN Number', placeholder: '130789' },
      schoolCode: NOT_APPLICABLE,
      collegeCode: NOT_APPLICABLE,
      mpoCode: { applicable: true, required: false, labelBn: 'এমপিও কোড (ঐচ্ছিক)', labelEn: 'MPO Code (Optional)', placeholder: '2601042201' },
      emisCode: NOT_APPLICABLE,
      madrasahCode: { applicable: true, required: false, labelBn: 'মাদ্রাসা কোড', labelEn: 'Madrasah Code', placeholder: '18503' }
    },
    hasAcademicGroups: true,
    curriculumProfileId: 'curr_bmeb_alim',
    defaultClasses: [...EBTEDAYEE_CLASSES, ...DAKHIL_CLASSES, ...ALIM_CLASSES],
    moduleCapabilities: {
      academicGroups: true,
      boardRegistration: true,
      mpoPayroll: true,
      hspStipend: true,
      practicalAssessment: true,
      continuousAssessment: true,
      publicExams: ['Dakhil', 'Alim']
    }
  }
];

function enrichProfileWithRelationalMeta(p: InstitutionProfileDefinition): InstitutionProfileDefinition {
  const isGov = p.subtype === 'government';
  const ownershipType: OwnershipType = isGov ? 'government' : 'private';
  const managementType: ManagementType =
    p.subtype === 'government'
      ? 'government'
      : p.subtype === 'kindergarten'
      ? 'kindergarten'
      : p.subtype === 'ebtedayee'
      ? 'independent_ebtedayee'
      : p.subtype === 'mpo' || p.subtype === 'dakhil' || p.subtype === 'alim'
      ? 'mpo'
      : 'non_mpo';
  const mpoStatus: MpoStatus =
    p.type === 'primary' || isGov
      ? 'not_applicable'
      : p.subtype === 'mpo' || p.subtype === 'dakhil' || p.subtype === 'alim'
      ? 'mpo'
      : 'non_mpo';

  let defaultWings: AcademicWingId[] = ['secondary_wing'];
  let optionalWings: AcademicWingId[] = [];
  let namePlaceholderBn = 'আদর্শ উচ্চ বিদ্যালয়';
  let namePlaceholderEn = 'e.g. Adarsha High School';
  let policyIds: string[] = ['pol_dshe_mpo_2021', 'pol_nctb_curriculum_2025'];
  let headDesignation = p.headDesignation;
  let hasExamCenter = true;

  if (p.type === 'primary') {
    defaultWings = ['pre_primary_wing', 'primary_wing'];
    optionalWings = [];
    hasExamCenter = false;
    if (p.subtype === 'government') {
      namePlaceholderBn = 'আদর্শ সরকারি প্রাথমিক বিদ্যালয়';
      namePlaceholderEn = 'e.g. Adarsha Government Primary School';
      policyIds = ['pol_dpe_recruitment_2019', 'pol_nctb_curriculum_2025'];
      headDesignation = { id: 'des_pri_head_teacher', nameEn: 'Head Teacher (Primary)', nameBn: 'প্রধান শিক্ষক' };
    } else {
      namePlaceholderBn = 'আদর্শ কিন্ডারগার্টেন অ্যান্ড প্রাইমারি স্কুল';
      namePlaceholderEn = 'e.g. Adarsha Kindergarten & Primary School';
      policyIds = ['pol_priv_primary_reg_2023', 'pol_nctb_curriculum_2025'];
      headDesignation = { id: 'des_kg_principal', nameEn: 'Principal (Kindergarten)', nameBn: 'অধ্যক্ষ' };
    }
  } else if (p.type === 'secondary') {
    defaultWings = ['secondary_wing'];
    optionalWings = ['primary_wing', 'vocational_wing'];
    namePlaceholderBn = isGov ? 'আদর্শ সরকারি উচ্চ বিদ্যালয়' : 'আদর্শ উচ্চ বিদ্যালয়';
    namePlaceholderEn = isGov ? 'e.g. Adarsha Government High School' : 'e.g. Adarsha High School';
    policyIds = ['pol_dshe_mpo_2021', 'pol_nctb_curriculum_2025', 'pol_ntrca_eligibility'];
    headDesignation = { id: 'des_head_teacher', nameEn: 'Head Teacher', nameBn: 'প্রধান শিক্ষক' };
  } else if (p.type === 'school_and_college') {
    defaultWings = ['secondary_wing', 'higher_secondary_wing'];
    optionalWings = ['primary_wing', 'vocational_wing'];
    namePlaceholderBn = isGov ? 'আদর্শ সরকারি স্কুল অ্যান্ড কলেজ' : 'আদর্শ স্কুল অ্যান্ড কলেজ';
    namePlaceholderEn = isGov ? 'e.g. Adarsha Government School & College' : 'e.g. Adarsha School & College';
    policyIds = ['pol_dshe_mpo_2021', 'pol_nctb_curriculum_2025', 'pol_ntrca_eligibility'];
    headDesignation = { id: 'des_principal', nameEn: 'Principal', nameBn: 'অধ্যক্ষ' };
  } else if (p.type === 'college') {
    defaultWings = ['higher_secondary_wing'];
    optionalWings = ['degree_wing'];
    namePlaceholderBn = isGov ? 'আদর্শ সরকারি কলেজ' : 'আদর্শ কলেজ';
    namePlaceholderEn = isGov ? 'e.g. Adarsha Government College' : 'e.g. Adarsha College';
    policyIds = ['pol_dshe_mpo_2021', 'pol_nctb_curriculum_2025', 'pol_ntrca_eligibility'];
    headDesignation = { id: 'des_principal', nameEn: 'Principal', nameBn: 'অধ্যক্ষ' };
  } else if (p.type === 'madrasah') {
    if (p.subtype === 'ebtedayee') {
      defaultWings = ['ebtedayee_wing'];
      optionalWings = [];
      hasExamCenter = false;
      namePlaceholderBn = 'আদর্শ স্বতন্ত্র ইবতেদায়ী মাদ্রাসা';
      namePlaceholderEn = 'e.g. Adarsha Independent Ebtedayee Madrasah';
      policyIds = ['pol_ebtedayee_2018', 'pol_nctb_curriculum_2025'];
      headDesignation = { id: 'des_ebt_head', nameEn: 'Ebtedayee Head', nameBn: 'ইবতেদায়ী প্রধান' };
    } else if (p.subtype === 'dakhil') {
      defaultWings = ['ebtedayee_wing', 'dakhil_wing'];
      optionalWings = ['vocational_wing'];
      namePlaceholderBn = 'আদর্শ ইসলামি দাখিল মাদ্রাসা';
      namePlaceholderEn = 'e.g. Adarsha Islami Dakhil Madrasah';
      policyIds = ['pol_dme_mpo_2018_rev2020', 'pol_nctb_curriculum_2025', 'pol_ntrca_eligibility'];
      headDesignation = { id: 'des_superintendent', nameEn: 'Superintendent', nameBn: 'সুপারিনটেনডেন্ট' };
    } else {
      defaultWings = ['ebtedayee_wing', 'dakhil_wing', 'alim_wing'];
      optionalWings = ['vocational_wing'];
      namePlaceholderBn = 'আদর্শ ইসলামি আলিম মাদ্রাসা';
      namePlaceholderEn = 'e.g. Adarsha Islami Alim Madrasah';
      policyIds = ['pol_dme_mpo_2018_rev2020', 'pol_nctb_curriculum_2025', 'pol_ntrca_eligibility'];
      headDesignation = { id: 'des_madrasah_principal', nameEn: 'Principal (Madrasah)', nameBn: 'অধ্যক্ষ' };
    }
  }

  const subtypeLabelBn =
    p.subtype === 'private'
      ? 'নন-এমপিও'
      : p.subtype === 'ebtedayee'
      ? 'স্বতন্ত্র ইবতেদায়ী'
      : p.subtypeLabelBn;
  const subtypeLabelEn =
    p.subtype === 'private'
      ? 'Non-MPO'
      : p.subtype === 'ebtedayee'
      ? 'Independent Ebtedayee'
      : p.subtypeLabelEn;

  return {
    ...p,
    subtypeLabelBn,
    subtypeLabelEn,
    ownershipType,
    managementType,
    mpoStatus,
    defaultWings,
    optionalWings,
    namePlaceholderBn,
    namePlaceholderEn,
    hasExamCenter,
    policyIds,
    headDesignation,
  };
}

const ENRICHED_PROFILES_LIST: InstitutionProfileDefinition[] = PROFILES_LIST.map(enrichProfileWithRelationalMeta);

const PROFILE_MAP = new Map<string, InstitutionProfileDefinition>(
  ENRICHED_PROFILES_LIST.map((p) => [p.id, p])
);

export const ALL_INSTITUTION_PROFILES: readonly InstitutionProfileDefinition[] = ENRICHED_PROFILES_LIST;

export function getInstitutionProfile(
  type?: InstitutionType,
  subtype?: InstitutionSubtype
): InstitutionProfileDefinition {
  if (type && subtype) {
    const exact = PROFILE_MAP.get(makeProfileKey(type, subtype));
    if (exact) return exact;
  }
  if (type) {
    const firstOfType = ENRICHED_PROFILES_LIST.find((p) => p.type === type);
    if (firstOfType) return firstOfType;
  }
  return PROFILE_MAP.get(makeProfileKey('secondary', 'mpo'))!;
}

export function getSubtypesForInstitutionType(type: InstitutionType) {
  return INSTITUTION_TYPE_CATALOG.find((c) => c.type === type)?.subtypes || [];
}

/**
 * Validates institution identifier fields strictly according to the active Institution Profile.
 * Never enforces inapplicable fields (e.g., MPO code on Primary/Private/Kindergarten, or EIIN on Kindergarten).
 */
export function validateInstitutionIdentifiers(
  institution: Partial<Institution>,
  profile: InstitutionProfileDefinition,
  isBn: boolean
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (profile.identifiers.eiin.applicable && profile.identifiers.eiin.required) {
    const eiin = String(institution.eiin || '').trim();
    if (!eiin || eiin.length < 4) {
      errors.push(
        isBn
          ? 'অনুগ্রহ করে প্রতিষ্ঠানের সঠিক EIIN নম্বর প্রদান করুন।'
          : 'Please enter a valid institution EIIN number.'
      );
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Builds canonical AcademicClass records for a given Institution Profile.
 */
export function buildClassesForInstitutionProfile(
  profile: InstitutionProfileDefinition,
  wings?: AcademicWingId[]
): AcademicClass[] {
  const map = new Map<string, InstitutionProfileDefinition['defaultClasses'][number]>();
  for (const c of profile.defaultClasses) {
    map.set(c.id, c);
  }
  const effectiveWings = wings && wings.length > 0 ? wings : (profile.defaultWings || []);
  const addList = (list: InstitutionProfileDefinition['defaultClasses']) => {
    for (const c of list) {
      if (!map.has(c.id)) map.set(c.id, c);
    }
  };
  if (effectiveWings.includes('primary_wing')) addList(PRIMARY_CLASSES.filter(c => c.level === 'primary'));
  if (effectiveWings.includes('secondary_wing')) addList(SECONDARY_CLASSES);
  if (effectiveWings.includes('higher_secondary_wing')) addList(COLLEGE_CLASSES);
  if (effectiveWings.includes('ebtedayee_wing')) addList(EBTEDAYEE_CLASSES);
  if (effectiveWings.includes('dakhil_wing')) addList(DAKHIL_CLASSES);
  if (effectiveWings.includes('alim_wing')) addList(ALIM_CLASSES);

  return Array.from(map.values())
    .sort((a, b) => a.order - b.order)
    .map((c) => ({
      id: c.id,
      name: c.name,
      nameBn: c.nameBn,
      isDefault: true
    }));
}

export interface LegacyProfileInference {
  type: InstitutionType;
  subtype: InstitutionSubtype;
  confidence: 'high' | 'ambiguous';
  reason: string;
}

/**
 * Safely infers Institution Type & Subtype for legacy installations without overwriting user data.
 * If inference is ambiguous, returns `confidence: 'ambiguous'` so the UI can ask the user once.
 */
export function inferLegacyInstitutionProfile(
  institution?: Partial<Institution> | null
): LegacyProfileInference {
  const nameAll = `${institution?.name || ''} ${institution?.nameBn || ''} ${institution?.board || ''}`.toLowerCase();
  const hasMpo = Boolean(String(institution?.mpoCode || '').trim());

  if (nameAll.includes('madrasah') || nameAll.includes('madrasa') || nameAll.includes('মাদ্রাসা') || nameAll.includes('মাদরাসা')) {
    if (nameAll.includes('alim') || nameAll.includes('আলিম')) {
      return { type: 'madrasah', subtype: 'alim', confidence: 'high', reason: 'Matched Alim Madrasah' };
    }
    if (nameAll.includes('ebtedayee') || nameAll.includes('এবতেদায়ী') || nameAll.includes('ইবতেদায়ী')) {
      return { type: 'madrasah', subtype: 'ebtedayee', confidence: 'high', reason: 'Matched Ebtedayee Madrasah' };
    }
    return { type: 'madrasah', subtype: 'dakhil', confidence: 'high', reason: 'Matched Dakhil Madrasah' };
  }

  if (
    (nameAll.includes('school') && nameAll.includes('college')) ||
    (nameAll.includes('স্কুল') && nameAll.includes('কলেজ'))
  ) {
    const sub: InstitutionSubtype = nameAll.includes('govt') || nameAll.includes('government') || nameAll.includes('সরকারি')
      ? 'government'
      : hasMpo
      ? 'mpo'
      : 'private';
    return { type: 'school_and_college', subtype: sub, confidence: 'high', reason: 'Matched School & College' };
  }

  if (nameAll.includes('college') || nameAll.includes('কলেজ')) {
    const sub: InstitutionSubtype = nameAll.includes('govt') || nameAll.includes('government') || nameAll.includes('সরকারি')
      ? 'government'
      : hasMpo
      ? 'mpo'
      : 'private';
    return { type: 'college', subtype: sub, confidence: 'high', reason: 'Matched College' };
  }

  if (nameAll.includes('kindergarten') || nameAll.includes('কিন্ডারগার্টেন') || nameAll.includes(' kg ')) {
    return { type: 'primary', subtype: 'kindergarten', confidence: 'high', reason: 'Matched Kindergarten' };
  }

  if (nameAll.includes('primary') || nameAll.includes('প্রাথমিক')) {
    return { type: 'primary', subtype: 'government', confidence: 'high', reason: 'Matched Primary School' };
  }

  if (nameAll.includes('high school') || nameAll.includes('উচ্চ বিদ্যালয়') || nameAll.includes('মাধ্যমিক')) {
    const sub: InstitutionSubtype = nameAll.includes('govt') || nameAll.includes('government') || nameAll.includes('সরকারি')
      ? 'government'
      : hasMpo
      ? 'mpo'
      : 'private';
    return {
      type: 'secondary',
      subtype: sub,
      confidence: hasMpo || sub === 'government' ? 'high' : 'ambiguous',
      reason: 'Matched Secondary School'
    };
  }

  return {
    type: 'secondary',
    subtype: hasMpo ? 'mpo' : 'private',
    confidence: 'ambiguous',
    reason: 'Institution type could not be unambiguously inferred from legacy profile'
  };
}

/**
 * Returns true if an existing onboarded institution needs a one-time non-blocking confirmation
 * of its Institution Type & Subtype (never forces re-onboarding).
 */
export function needsInstitutionProfileConfirmation(
  institution?: Partial<Institution> | null
): boolean {
  if (!institution) return false;
  const hasExistingData = Boolean(
    String(institution.name || '').trim() || String(institution.nameBn || '').trim()
  );
  if (!hasExistingData) return false;
  if (institution.institutionProfileConfirmed && institution.institutionType && institution.institutionSubtype) {
    return false;
  }
  return !institution.institutionType || !institution.institutionSubtype;
}
