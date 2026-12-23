import {
  CurriculumDefinition,
  EducationLevel,
  MasterSubject,
  SubjectCategoryType,
} from '../types';
import {
  defaultCurriculums,
  defaultMasterSubjects,
} from './defaultCurriculumData';

/**
 * Institution-Specific, Database-Driven Bangladesh Curriculum & Subject Master Catalog
 *
 * Covers:
 *  A. Primary (NCTB Classes 1–5; Pre-Primary/Play/Nursery/KG separated as institution-defined)
 *  B. Secondary (NCTB 2012 rev. 2025 Classes 6–10: Common, Science, Humanities, Business, CA, 4th Subject, 4 Religion Variants)
 *  C. Higher Secondary / College (NCTB HSC Classes 11–12: Individual Paper 1 & Paper 2 records, Science, Humanities, Business, Electives, Gated Specialized Groups)
 *  D. School & College (Reuses Primary, Secondary, and Higher Secondary datasets without duplicating subject records)
 *  E. Ebtedayi Madrasah (BMEB Classes 1–5; Class 5 replaces single Arabic with Arabic 1st & 2nd Paper)
 *  F. Dakhil Madrasah (BMEB Classes 6–10: General, Science, Mujabbid, Hifzul Quran, CA, 4th Subject)
 *  G. Alim Madrasah (BMEB Classes 11–12: General, Science, Mujabbid Mahir, Electives)
 *
 * Stable Subject IDs (`msub_*`) are decoupled from mutable board subject codes.
 */

export const CURRICULUM_CATALOG_VERSION = 2;

export const ADDITIONAL_CURRICULUM_DEFINITIONS: CurriculumDefinition[] = [
  {
    id: 'curr_nctb_primary',
    code: 'NCTB-PRI-2025',
    name: 'NCTB Primary Curriculum (Class 1–5)',
    nameEn: 'NCTB Primary Curriculum (Class 1–5)',
    nameBn: 'জাতীয় প্রাথমিক শিক্ষাক্রম (১ম–৫ম শ্রেণি)',
    stream: 'general',
    effectiveYearFrom: '2025',
    effectiveYear: '2025',
    classesCovered: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'],
    description: 'Official NCTB Primary Curriculum for Classes 1–5. Pre-Primary/Play/Nursery/KG remain institution-defined.',
    descriptionEn: 'Official NCTB Primary Curriculum for Classes 1–5. Pre-Primary/Play/Nursery/KG remain institution-defined.',
    descriptionBn: 'প্রাথমিক ১ম থেকে ৫ম শ্রেণির এনসিটিবি শিক্ষাক্রম (প্রাক-প্রাথমিক/প্লে/নার্সারি/কেজি প্রতিষ্ঠান-নির্ধারিত)।',
    status: 'active',
    isActive: true,
    isDefault: false,
    version: '2025.1',
  },
  {
    id: 'curr_nctb_hsc',
    code: 'NCTB-HSC-2025',
    name: 'NCTB Higher Secondary Curriculum (Class 11–12)',
    nameEn: 'NCTB Higher Secondary Curriculum (Class 11–12)',
    nameBn: 'জাতীয় উচ্চমাধ্যমিক শিক্ষাক্রম (একাদশ–দ্বাদশ শ্রেণি)',
    stream: 'general',
    effectiveYearFrom: '2025',
    effectiveYear: '2025',
    classesCovered: ['Class 11 (HSC 1st Year)', 'Class 12 (HSC 2nd Year)'],
    description: 'Official NCTB Higher Secondary (HSC) Curriculum with individual Paper 1 & Paper 2 subject records.',
    descriptionEn: 'Official NCTB Higher Secondary (HSC) Curriculum with individual Paper 1 & Paper 2 subject records.',
    descriptionBn: 'উচ্চমাধ্যমিক (একাদশ–দ্বাদশ) শিক্ষাক্রম — প্রতিটি দ্বিপত্রীয় বিষয়ের জন্য পৃথক ১ম ও ২য় পত্র রেকর্ডসহ।',
    status: 'active',
    isActive: true,
    isDefault: false,
    version: '2025.1',
  },
  {
    id: 'curr_bmeb_ebtedayee',
    code: 'BMEB-EBT-2025',
    name: 'BMEB Ebtedayi Madrasah Curriculum (Class 1–5)',
    nameEn: 'BMEB Ebtedayi Madrasah Curriculum (Class 1–5)',
    nameBn: 'বিএমইবি ইবতেদায়ী মাদ্রাসা শিক্ষাক্রম (১ম–৫ম শ্রেণি)',
    stream: 'madrasah',
    effectiveYearFrom: '2025',
    effectiveYear: '2025',
    classesCovered: ['Ebtedayee 1', 'Ebtedayee 2', 'Ebtedayee 3', 'Ebtedayee 4', 'Ebtedayee 5'],
    description: 'Bangladesh Madrasah Education Board (BMEB) Ebtedayi Curriculum (Classes 1–5).',
    descriptionEn: 'Bangladesh Madrasah Education Board (BMEB) Ebtedayi Curriculum (Classes 1–5).',
    descriptionBn: 'বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড (বিএমইবি) ইবতেদায়ী ১ম–৫ম শ্রেণির শিক্ষাক্রম।',
    status: 'active',
    isActive: true,
    isDefault: false,
    version: '2025.1',
  },
  {
    id: 'curr_bmeb_alim',
    code: 'BMEB-ALIM-2025',
    name: 'BMEB Alim Madrasah Curriculum (Class 11–12)',
    nameEn: 'BMEB Alim Madrasah Curriculum (Class 11–12)',
    nameBn: 'বিএমইবি আলিম মাদ্রাসা শিক্ষাক্রম (আলিম ১ম–২য় বর্ষ)',
    stream: 'madrasah',
    effectiveYearFrom: '2025',
    effectiveYear: '2025',
    classesCovered: ['Alim 1st Year', 'Alim 2nd Year'],
    description: 'Bangladesh Madrasah Education Board (BMEB) Alim Curriculum (General, Science, Mujabbid Mahir).',
    descriptionEn: 'Bangladesh Madrasah Education Board (BMEB) Alim Curriculum (General, Science, Mujabbid Mahir).',
    descriptionBn: 'বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড (বিএমইবি) আলিম ১ম ও ২য় বর্ষের শিক্ষাক্রম (সাধারণ, বিজ্ঞান ও মুজাব্বিদ মাহির)।',
    status: 'active',
    isActive: true,
    isDefault: false,
    version: '2025.1',
  },
];

export const ALL_CURRICULUM_DEFINITIONS: CurriculumDefinition[] = [
  ...defaultCurriculums,
  ...ADDITIONAL_CURRICULUM_DEFINITIONS,
];

function mkSub(
  id: string,
  code: string,
  name: string,
  nameBn: string,
  shortName: string,
  shortNameBn: string,
  category: SubjectCategoryType,
  stream: 'general' | 'madrasah' | 'vocational',
  applicableLevels: EducationLevel[],
  extra: Partial<MasterSubject> = {}
): MasterSubject {
  return {
    id,
    code,
    name,
    nameEn: name,
    nameBn,
    shortName,
    shortNameBn,
    category,
    stream,
    defaultFullMarks: 100,
    isSystem: true,
    isActive: true,
    applicableLevels,
    policyId: 'pol_nctb_curriculum_2025',
    ...extra,
  };
}

/**
 * Verified additional Master Subjects complementing `defaultMasterSubjects` (`msub_101..msub_215`).
 * Every two-paper subject has distinct, stable Paper 1 and Paper 2 records.
 */
export const EXTENDED_CURRICULUM_MASTER_SUBJECTS: MasterSubject[] = [
  // ── A. PRIMARY (NCTB Classes 1–5) ─────────────────────────────────────────
  mkSub('msub_pri_bangla', 'PRI-101', 'Bangla (Primary)', 'বাংলা', 'BNG', 'বাংলা', 'compulsory', 'general', ['primary'], { displayOrder: 1 }),
  mkSub('msub_pri_english', 'PRI-102', 'English (Primary)', 'ইংরেজি', 'ENG', 'ইংরেজি', 'compulsory', 'general', ['primary'], { displayOrder: 2 }),
  mkSub('msub_pri_math', 'PRI-103', 'Mathematics (Primary)', 'গণিত', 'MATH', 'গণিত', 'compulsory', 'general', ['primary'], { displayOrder: 3 }),
  mkSub('msub_pri_soc_sci', 'PRI-104', 'Social Science & Science (Integrated)', 'সামাজিক বিজ্ঞান ও বিজ্ঞান (সমন্বিত)', 'SSCI', 'সামা-বিজ্ঞা', 'compulsory', 'general', ['primary'], { displayOrder: 4 }),
  mkSub('msub_pri_bgs', 'PRI-105', 'Bangladesh and Global Studies (Primary)', 'বাংলাদেশ ও বিশ্বপরিচয়', 'BGS', 'বিজিএস', 'compulsory', 'general', ['primary'], { displayOrder: 5 }),
  mkSub('msub_pri_science', 'PRI-106', 'Elementary Science', 'প্রাথমিক বিজ্ঞান', 'SCI', 'বিজ্ঞান', 'compulsory', 'general', ['primary'], { displayOrder: 6 }),
  mkSub('msub_pri_religion', 'PRI-107', 'Religious Education (Primary)', 'ধর্মশিক্ষা', 'REL', 'ধর্ম', 'religion', 'general', ['primary'], { displayOrder: 7 }),
  mkSub('msub_pri_art', 'PRI-108', 'Art & Craft (Primary)', 'শিল্পকলা', 'ART', 'শিল্পকলা', 'continuous_assessment', 'general', ['primary'], { isContinuousAssessmentOnly: true, displayOrder: 8 }),
  mkSub('msub_pri_health', 'PRI-109', 'Physical & Mental Health Education', 'শারীরিক ও মানসিক স্বাস্থ্য শিক্ষা', 'HLTH', 'স্বাস্থ্য', 'continuous_assessment', 'general', ['primary'], { isContinuousAssessmentOnly: true, displayOrder: 9 }),

  // ── B. SECONDARY (Missing 4th-subject catalog item: Basic Trade) ──────────
  mkSub('msub_158', '158', 'Basic Trade', 'বেসিক ট্রেড', 'BTRD', 'বেসিক ট্রেড', 'optional_4th', 'general', ['secondary'], { displayOrder: 58 }),

  // ── C. HIGHER SECONDARY / COLLEGE (NCTB HSC Classes 11–12 — Individual Papers)
  // Common Compulsory
  mkSub('msub_hsc_101', '101-H', 'Bangla 1st Paper (HSC)', 'বাংলা ১ম পত্র', 'BNG-1', 'বাং-১', 'compulsory', 'general', ['higher_secondary', 'alim'], { hasSecondPaper: true, pairedSubjectCode: '102-H', paperNumber: 1, defaultCqMarks: 70, defaultMcqMarks: 30 }),
  mkSub('msub_hsc_102', '102-H', 'Bangla 2nd Paper (HSC)', 'বাংলা ২য় পত্র', 'BNG-2', 'বাং-২', 'compulsory', 'general', ['higher_secondary', 'alim'], { pairedSubjectCode: '101-H', paperNumber: 2, defaultCqMarks: 100 }),
  mkSub('msub_hsc_107', '107-H', 'English 1st Paper (HSC)', 'ইংরেজি ১ম পত্র', 'ENG-1', 'ইং-১', 'compulsory', 'general', ['higher_secondary', 'alim'], { hasSecondPaper: true, pairedSubjectCode: '108-H', paperNumber: 1 }),
  mkSub('msub_hsc_108', '108-H', 'English 2nd Paper (HSC)', 'ইংরেজি ২য় পত্র', 'ENG-2', 'ইং-২', 'compulsory', 'general', ['higher_secondary', 'alim'], { pairedSubjectCode: '107-H', paperNumber: 2 }),
  mkSub('msub_hsc_275', '275', 'Information & Communication Technology (HSC)', 'তথ্য ও যোগাযোগ প্রযুক্তি', 'ICT', 'আইসিটি', 'compulsory', 'general', ['higher_secondary', 'alim'], { hasPractical: true, paperNumber: 'single', defaultCqMarks: 50, defaultMcqMarks: 25, defaultPracticalMarks: 25 }),

  // HSC Science Group (Individual Paper 1 & Paper 2)
  mkSub('msub_hsc_174', '174', 'Physics 1st Paper', 'পদার্থবিজ্ঞান ১ম পত্র', 'PHY-1', 'পদার্থ-১', 'group_compulsory', 'general', ['higher_secondary', 'alim'], { hasSecondPaper: true, pairedSubjectCode: '175', paperNumber: 1, hasPractical: true, defaultCqMarks: 50, defaultMcqMarks: 25, defaultPracticalMarks: 25 }),
  mkSub('msub_hsc_175', '175', 'Physics 2nd Paper', 'পদার্থবিজ্ঞান ২য় পত্র', 'PHY-2', 'পদার্থ-২', 'group_compulsory', 'general', ['higher_secondary', 'alim'], { pairedSubjectCode: '174', paperNumber: 2, hasPractical: true, defaultCqMarks: 50, defaultMcqMarks: 25, defaultPracticalMarks: 25 }),
  mkSub('msub_hsc_176', '176', 'Chemistry 1st Paper', 'রসায়ন ১ম পত্র', 'CHE-1', 'রসায়ন-১', 'group_compulsory', 'general', ['higher_secondary', 'alim'], { hasSecondPaper: true, pairedSubjectCode: '177', paperNumber: 1, hasPractical: true, defaultCqMarks: 50, defaultMcqMarks: 25, defaultPracticalMarks: 25 }),
  mkSub('msub_hsc_177', '177', 'Chemistry 2nd Paper', 'রসায়ন ২য় পত্র', 'CHE-2', 'রসায়ন-২', 'group_compulsory', 'general', ['higher_secondary', 'alim'], { pairedSubjectCode: '176', paperNumber: 2, hasPractical: true, defaultCqMarks: 50, defaultMcqMarks: 25, defaultPracticalMarks: 25 }),
  mkSub('msub_hsc_178', '178', 'Biology 1st Paper', 'জীববিজ্ঞান ১ম পত্র', 'BIO-1', 'জীব-১', 'group_compulsory', 'general', ['higher_secondary', 'alim'], { hasSecondPaper: true, pairedSubjectCode: '179', paperNumber: 1, hasPractical: true, defaultCqMarks: 50, defaultMcqMarks: 25, defaultPracticalMarks: 25 }),
  mkSub('msub_hsc_179', '179', 'Biology 2nd Paper', 'জীববিজ্ঞান ২য় পত্র', 'BIO-2', 'জীব-২', 'group_compulsory', 'general', ['higher_secondary', 'alim'], { pairedSubjectCode: '178', paperNumber: 2, hasPractical: true, defaultCqMarks: 50, defaultMcqMarks: 25, defaultPracticalMarks: 25 }),
  mkSub('msub_hsc_265', '265', 'Higher Mathematics 1st Paper', 'উচ্চতর গণিত ১ম পত্র', 'HM-1', 'উ:গণিত-১', 'group_compulsory', 'general', ['higher_secondary', 'alim'], { hasSecondPaper: true, pairedSubjectCode: '266', paperNumber: 1, hasPractical: true, defaultCqMarks: 50, defaultMcqMarks: 25, defaultPracticalMarks: 25 }),
  mkSub('msub_hsc_266', '266', 'Higher Mathematics 2nd Paper', 'উচ্চতর গণিত ২য় পত্র', 'HM-2', 'উ:গণিত-২', 'group_compulsory', 'general', ['higher_secondary', 'alim'], { pairedSubjectCode: '265', paperNumber: 2, hasPractical: true, defaultCqMarks: 50, defaultMcqMarks: 25, defaultPracticalMarks: 25 }),

  // HSC Humanities Directory (Individual Paper 1 & Paper 2)
  mkSub('msub_hsc_304', '304', 'History 1st Paper', 'ইতিহাস ১ম পত্র', 'HIS-1', 'ইতিহাস-১', 'humanities', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '305', paperNumber: 1 }),
  mkSub('msub_hsc_305', '305', 'History 2nd Paper', 'ইতিহাস ২য় পত্র', 'HIS-2', 'ইতিহাস-২', 'humanities', 'general', ['higher_secondary'], { pairedSubjectCode: '304', paperNumber: 2 }),
  mkSub('msub_hsc_267', '267', 'Islamic History & Culture 1st Paper', 'ইসলামের ইতিহাস ও সংস্কৃতি ১ম পত্র', 'IHC-1', 'ই:ইতি-১', 'humanities', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '268', paperNumber: 1 }),
  mkSub('msub_hsc_268', '268', 'Islamic History & Culture 2nd Paper', 'ইসলামের ইতিহাস ও সংস্কৃতি ২য় পত্র', 'IHC-2', 'ই:ইতি-২', 'humanities', 'general', ['higher_secondary'], { pairedSubjectCode: '267', paperNumber: 2 }),
  mkSub('msub_hsc_269', '269', 'Civics & Good Governance 1st Paper', 'পৌরনীতি ও সুশাসন ১ম পত্র', 'CIV-1', 'পৌর-১', 'humanities', 'general', ['higher_secondary', 'alim'], { hasSecondPaper: true, pairedSubjectCode: '270', paperNumber: 1 }),
  mkSub('msub_hsc_270', '270', 'Civics & Good Governance 2nd Paper', 'পৌরনীতি ও সুশাসন ২য় পত্র', 'CIV-2', 'পৌর-২', 'humanities', 'general', ['higher_secondary', 'alim'], { pairedSubjectCode: '269', paperNumber: 2 }),
  mkSub('msub_hsc_109', '109-H', 'Economics 1st Paper', 'অর্থনীতি ১ম পত্র', 'ECO-1', 'অর্থ-১', 'humanities', 'general', ['higher_secondary', 'alim'], { hasSecondPaper: true, pairedSubjectCode: '110-H', paperNumber: 1 }),
  mkSub('msub_hsc_110', '110-H', 'Economics 2nd Paper', 'অর্থনীতি ২য় পত্র', 'ECO-2', 'অর্থ-২', 'humanities', 'general', ['higher_secondary', 'alim'], { pairedSubjectCode: '109-H', paperNumber: 2 }),
  mkSub('msub_hsc_117', '117', 'Sociology 1st Paper', 'সমাজবিজ্ঞান ১ম পত্র', 'SOC-1', 'সমাজ-১', 'humanities', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '118', paperNumber: 1 }),
  mkSub('msub_hsc_118', '118', 'Sociology 2nd Paper', 'সমাজবিজ্ঞান ২য় পত্র', 'SOC-2', 'সমাজ-২', 'humanities', 'general', ['higher_secondary'], { pairedSubjectCode: '117', paperNumber: 2 }),
  mkSub('msub_hsc_271', '271', 'Social Work 1st Paper', 'সমাজকর্ম ১ম পত্র', 'SWK-1', 'স:কর্ম-১', 'humanities', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '272', paperNumber: 1 }),
  mkSub('msub_hsc_272', '272', 'Social Work 2nd Paper', 'সমাজকর্ম ২য় পত্র', 'SWK-2', 'স:কর্ম-২', 'humanities', 'general', ['higher_secondary'], { pairedSubjectCode: '271', paperNumber: 2 }),
  mkSub('msub_hsc_121', '121-H', 'Logic 1st Paper', 'যুক্তিবিদ্যা ১ম পত্র', 'LOG-1', 'যুক্তি-১', 'humanities', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '122-H', paperNumber: 1 }),
  mkSub('msub_hsc_122', '122-H', 'Logic 2nd Paper', 'যুক্তিবিদ্যা ২য় পত্র', 'LOG-2', 'যুক্তি-২', 'humanities', 'general', ['higher_secondary'], { pairedSubjectCode: '121-H', paperNumber: 2 }),
  mkSub('msub_hsc_125', '125', 'Geography 1st Paper', 'ভূগোল ১ম পত্র', 'GEO-1', 'ভূগোল-১', 'humanities', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '126-H', paperNumber: 1, hasPractical: true }),
  mkSub('msub_hsc_126', '126-H', 'Geography 2nd Paper', 'ভূগোল ২য় পত্র', 'GEO-2', 'ভূগোল-২', 'humanities', 'general', ['higher_secondary'], { pairedSubjectCode: '125', paperNumber: 2, hasPractical: true }),
  mkSub('msub_hsc_123', '123-H', 'Psychology 1st Paper', 'মনোবিজ্ঞান ১ম পত্র', 'PSY-1', 'মনো-১', 'humanities', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '124-H', paperNumber: 1, hasPractical: true }),
  mkSub('msub_hsc_124', '124-H', 'Psychology 2nd Paper', 'মনোবিজ্ঞান ২য় পত্র', 'PSY-2', 'মনো-২', 'humanities', 'general', ['higher_secondary'], { pairedSubjectCode: '123-H', paperNumber: 2, hasPractical: true }),
  mkSub('msub_hsc_249', '249', 'Islamic Studies 1st Paper', 'ইসলাম শিক্ষা ১ম পত্র', 'ISL-1', 'ইসলাম-১', 'humanities', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '250', paperNumber: 1 }),
  mkSub('msub_hsc_250', '250', 'Islamic Studies 2nd Paper', 'ইসলাম শিক্ষা ২য় পত্র', 'ISL-2', 'ইসলাম-২', 'humanities', 'general', ['higher_secondary'], { pairedSubjectCode: '249', paperNumber: 2 }),

  // HSC Business Studies Group (Individual Paper 1 & Paper 2)
  mkSub('msub_hsc_253', '253', 'Accounting 1st Paper', 'হিসাববিজ্ঞান ১ম পত্র', 'ACC-1', 'হিসাব-১', 'business', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '254', paperNumber: 1 }),
  mkSub('msub_hsc_254', '254', 'Accounting 2nd Paper', 'হিসাববিজ্ঞান ২য় পত্র', 'ACC-2', 'হিসাব-২', 'business', 'general', ['higher_secondary'], { pairedSubjectCode: '253', paperNumber: 2 }),
  mkSub('msub_hsc_277', '277', 'Business Organization & Management 1st Paper', 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা ১ম পত্র', 'BOM-1', 'ব্যবসায়-১', 'business', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '278', paperNumber: 1 }),
  mkSub('msub_hsc_278', '278', 'Business Organization & Management 2nd Paper', 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা ২য় পত্র', 'BOM-2', 'ব্যবসায়-২', 'business', 'general', ['higher_secondary'], { pairedSubjectCode: '277', paperNumber: 2 }),
  mkSub('msub_hsc_292', '292', 'Finance, Banking & Insurance 1st Paper', 'ফিন্যান্স, ব্যাংকিং ও বিমা ১ম পত্র', 'FBI-1', 'ফিন্যান্স-১', 'business', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '293', paperNumber: 1 }),
  mkSub('msub_hsc_293', '293', 'Finance, Banking & Insurance 2nd Paper', 'ফিন্যান্স, ব্যাংকিং ও বিমা ২য় পত্র', 'FBI-2', 'ফিন্যান্স-২', 'business', 'general', ['higher_secondary'], { pairedSubjectCode: '292', paperNumber: 2 }),
  mkSub('msub_hsc_286', '286', 'Production Management & Marketing 1st Paper', 'উৎপাদন ব্যবস্থাপনা ও বিপণন ১ম পত্র', 'PMM-1', 'বিপণন-১', 'business', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '287', paperNumber: 1 }),
  mkSub('msub_hsc_287', '287', 'Production Management & Marketing 2nd Paper', 'উৎপাদন ব্যবস্থাপনা ও বিপণন ২য় পত্র', 'PMM-2', 'বিপণন-২', 'business', 'general', ['higher_secondary'], { pairedSubjectCode: '286', paperNumber: 2 }),

  // HSC Additional Electives & Specialized Groups (Gated by institutional approval)
  mkSub('msub_hsc_239', '239', 'Agriculture Studies 1st Paper', 'কৃষিশিক্ষা ১ম পত্র', 'AGR-1', 'কৃষি-১', 'optional_4th', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '240', paperNumber: 1, hasPractical: true }),
  mkSub('msub_hsc_240', '240', 'Agriculture Studies 2nd Paper', 'কৃষিশিক্ষা ২য় পত্র', 'AGR-2', 'কৃষি-২', 'optional_4th', 'general', ['higher_secondary'], { pairedSubjectCode: '239', paperNumber: 2, hasPractical: true }),
  mkSub('msub_hsc_129', '129', 'Statistics 1st Paper', 'পরিসংখ্যান ১ম পত্র', 'STA-1', 'পরিসং-১', 'optional_4th', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '130', paperNumber: 1, hasPractical: true }),
  mkSub('msub_hsc_130', '130', 'Statistics 2nd Paper', 'পরিসংখ্যান ২য় পত্র', 'STA-2', 'পরিসং-২', 'optional_4th', 'general', ['higher_secondary'], { pairedSubjectCode: '129', paperNumber: 2, hasPractical: true }),
  mkSub('msub_hsc_273', '273', 'Home Science 1st Paper', 'গার্হস্থ্যবিজ্ঞান ১ম পত্র', 'HSC-1', 'গার্হ-১', 'optional_4th', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '274', paperNumber: 1, hasPractical: true }),
  mkSub('msub_hsc_274', '274', 'Home Science 2nd Paper', 'গার্হস্থ্যবিজ্ঞান ২য় পত্র', 'HSC-2', 'গার্হ-২', 'optional_4th', 'general', ['higher_secondary'], { pairedSubjectCode: '273', paperNumber: 2, hasPractical: true }),
  mkSub('msub_hsc_133', '133', 'Arabic 1st Paper (HSC)', 'আরবি ১ম পত্র (উচ্চমাধ্যমিক)', 'ARB-1', 'আরবি-১', 'optional_4th', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '134-H', paperNumber: 1 }),
  mkSub('msub_hsc_134', '134-H', 'Arabic 2nd Paper (HSC)', 'আরবি ২য় পত্র (উচ্চমাধ্যমিক)', 'ARB-2', 'আরবি-২', 'optional_4th', 'general', ['higher_secondary'], { pairedSubjectCode: '133', paperNumber: 2 }),
  mkSub('msub_hsc_298', '298', 'Child Development 1st & 2nd Paper', 'শিশুর বিকাশ', 'CHD', 'শিশুবিকাশ', 'optional_4th', 'general', ['higher_secondary'], { hasPractical: true }),
  mkSub('msub_hsc_279', '279', 'Food & Nutrition', 'খাদ্য ও পুষ্টি', 'FNT', 'খাদ্যপুষ্টি', 'optional_4th', 'general', ['higher_secondary'], { hasPractical: true }),
  mkSub('msub_hsc_282', '282', 'Home Management & Family Life', 'গৃহব্যবস্থাপনা ও পারিবারিক জীবন', 'HMF', 'গৃহব্যব', 'optional_4th', 'general', ['higher_secondary'], { hasPractical: true }),
  mkSub('msub_hsc_284', '284', 'Arts, Crafts & Clothing', 'শিল্পকলা ও বস্ত্র পরিচ্ছদ', 'ACC-T', 'বস্ত্র', 'optional_4th', 'general', ['higher_secondary'], { hasPractical: true }),
  mkSub('msub_hsc_216', '216', 'Music 1st Paper (HSC)', 'সংগীত ১ম পত্র', 'MUS-1', 'সংগীত-১', 'optional_4th', 'general', ['higher_secondary'], { hasSecondPaper: true, pairedSubjectCode: '217', paperNumber: 1, hasPractical: true }),
  mkSub('msub_hsc_217', '217', 'Music 2nd Paper (HSC)', 'সংগীত ২য় পত্র', 'MUS-2', 'সংগীত-২', 'optional_4th', 'general', ['higher_secondary'], { pairedSubjectCode: '216', paperNumber: 2, hasPractical: true }),

  // ── E. EBTEDAYI MADRASAH (BMEB Classes 1–5) ───────────────────────────────
  mkSub('msub_ebt_quran', 'EBT-101', 'Quran Majid & Tajvid (Ebtedayi)', 'কুরআন মাজিদ ও তাজবিদ', 'QUR', 'কুরআন', 'compulsory', 'madrasah', ['ebtedayee']),
  mkSub('msub_ebt_arabic', 'EBT-102', 'Arabic (Ebtedayi Class 1–4)', 'আরবি', 'ARB', 'আরবি', 'compulsory', 'madrasah', ['ebtedayee']),
  mkSub('msub_ebt_arabic_1', 'EBT-103', 'Arabic 1st Paper (Ebtedayi Class 5)', 'আরবি ১ম পত্র', 'ARB-1', 'আরবি-১', 'compulsory', 'madrasah', ['ebtedayee'], { hasSecondPaper: true, pairedSubjectCode: 'EBT-104', paperNumber: 1 }),
  mkSub('msub_ebt_arabic_2', 'EBT-104', 'Arabic 2nd Paper (Ebtedayi Class 5)', 'আরবি ২য় পত্র', 'ARB-2', 'আরবি-২', 'compulsory', 'madrasah', ['ebtedayee'], { pairedSubjectCode: 'EBT-103', paperNumber: 2 }),
  mkSub('msub_ebt_aqaid', 'EBT-105', 'Aqaid & Fiqh (Ebtedayi)', 'আকাইদ ও ফিকহ', 'AQD', 'আকাইদ', 'compulsory', 'madrasah', ['ebtedayee']),
  mkSub('msub_ebt_bangla', 'EBT-106', 'Bangla (Ebtedayi)', 'বাংলা', 'BNG', 'বাংলা', 'compulsory', 'madrasah', ['ebtedayee']),
  mkSub('msub_ebt_english', 'EBT-107', 'English (Ebtedayi)', 'ইংরেজি', 'ENG', 'ইংরেজি', 'compulsory', 'madrasah', ['ebtedayee']),
  mkSub('msub_ebt_math', 'EBT-108', 'Mathematics (Ebtedayi)', 'গণিত', 'MATH', 'গণিত', 'compulsory', 'madrasah', ['ebtedayee']),
  mkSub('msub_ebt_bgs', 'EBT-109', 'Bangladesh and Global Studies (Ebtedayi)', 'বাংলাদেশ ও বিশ্বপরিচয়', 'BGS', 'বিজিএস', 'compulsory', 'madrasah', ['ebtedayee']),
  mkSub('msub_ebt_science', 'EBT-110', 'Science (Ebtedayi)', 'বিজ্ঞান', 'SCI', 'বিজ্ঞান', 'compulsory', 'madrasah', ['ebtedayee']),

  // ── F. DAKHIL MADRASAH (Additional Mujabbid & Hifzul Quran Group Subjects) ─
  mkSub('msub_dak_qiraat', '213-D', 'Qiraat-e-Tartil & Hadr', 'কিরাআতে তারতীল ও হাদর', 'QRT', 'কিরাআত', 'group_compulsory', 'madrasah', ['dakhil']),
  mkSub('msub_dak_hifz', '218', 'Hifzul Quran (Daor)', 'হিফজুল কুরআন (দাওর)', 'HFZ', 'হিফজ', 'group_compulsory', 'madrasah', ['dakhil']),

  // ── G. ALIM MADRASAH (BMEB Classes 11–12 — Individual Papers) ─────────────
  mkSub('msub_alm_quran', 'ALM-201', 'Quran Majid (Alim)', 'কুরআন মাজিদ', 'QUR-A', 'কুরআন', 'compulsory', 'madrasah', ['alim']),
  mkSub('msub_alm_hadith', 'ALM-202', 'Hadith & Usulul Hadith (Alim)', 'হাদিস ও উসূলুল হাদিস', 'HAD-A', 'হাদিস', 'compulsory', 'madrasah', ['alim']),
  mkSub('msub_alm_fiqh_1', 'ALM-203', 'Al-Fiqh 1st Paper (Alim)', 'আল ফিকহ ১ম পত্র', 'FQH-1', 'ফিকহ-১', 'compulsory', 'madrasah', ['alim'], { hasSecondPaper: true, pairedSubjectCode: 'ALM-204', paperNumber: 1 }),
  mkSub('msub_alm_fiqh_2', 'ALM-204', 'Al-Fiqh 2nd Paper (Alim)', 'আল ফিকহ ২য় পত্র', 'FQH-2', 'ফিকহ-২', 'compulsory', 'madrasah', ['alim'], { pairedSubjectCode: 'ALM-203', paperNumber: 2 }),
  mkSub('msub_alm_arabic_1', 'ALM-205', 'Arabic 1st Paper (Alim)', 'আরবি ১ম পত্র', 'ARB-1A', 'আরবি-১', 'compulsory', 'madrasah', ['alim'], { hasSecondPaper: true, pairedSubjectCode: 'ALM-206', paperNumber: 1 }),
  mkSub('msub_alm_arabic_2', 'ALM-206', 'Arabic 2nd Paper (Alim)', 'আরবি ২য় পত্র', 'ARB-2A', 'আরবি-২', 'compulsory', 'madrasah', ['alim'], { pairedSubjectCode: 'ALM-205', paperNumber: 2 }),
  mkSub('msub_alm_arabic_single', 'ALM-207', 'Arabic (Alim Science/Mujabbid)', 'আরবি', 'ARB-A', 'আরবি', 'compulsory', 'madrasah', ['alim'], { paperNumber: 'single' }),
  mkSub('msub_alm_ihist', 'ALM-209', 'Islamic History (Alim)', 'ইসলামের ইতিহাস', 'IHT-A', 'ই:ইতি', 'group_compulsory', 'madrasah', ['alim']),
  mkSub('msub_alm_balagat', 'ALM-210', 'Balagat & Mantiq', 'বালাগাত ও মানতিক', 'BLM', 'বালাগাত', 'group_compulsory', 'madrasah', ['alim']),
  mkSub('msub_alm_tajvid_1', 'ALM-211', 'Tajvid 1st Paper (Alim)', 'তাজবিদ ১ম পত্র', 'TJV-1', 'তাজবিদ-১', 'group_compulsory', 'madrasah', ['alim'], { hasSecondPaper: true, pairedSubjectCode: 'ALM-212', paperNumber: 1 }),
  mkSub('msub_alm_tajvid_2', 'ALM-212', 'Tajvid 2nd Paper (Alim)', 'তাজবিদ ২য় পত্র', 'TJV-2', 'তাজবিদ-২', 'group_compulsory', 'madrasah', ['alim'], { pairedSubjectCode: 'ALM-211', paperNumber: 2 }),
  mkSub('msub_alm_tartil', 'ALM-213', 'Qiraat-e-Tartil (Alim)', 'কিরাআতে তারতীল', 'TRT', 'তারতীল', 'group_compulsory', 'madrasah', ['alim']),
  mkSub('msub_alm_hadr', 'ALM-214', 'Qiraat-e-Hadr (Alim)', 'কিরাআতে হাদর', 'HDR', 'হাদর', 'group_compulsory', 'madrasah', ['alim']),
  mkSub('msub_alm_urdu', 'ALM-215', 'Urdu (Alim Elective)', 'উর্দু', 'URD-A', 'উর্দু', 'optional_4th', 'madrasah', ['alim']),
  mkSub('msub_alm_persian', 'ALM-216', 'Persian (Alim Elective)', 'ফারসি', 'PER-A', 'ফারসি', 'optional_4th', 'madrasah', ['alim']),
];

/**
 * Deduplicated, stable-ID Master Subject Directory combining existing Secondary/Dakhil
 * subjects with Primary, Higher Secondary/College, Ebtedayi, Dakhil, and Alim subjects.
 */
export const COMPLETE_MASTER_SUBJECT_DIRECTORY: MasterSubject[] = (() => {
  const map = new Map<string, MasterSubject>();
  for (const s of defaultMasterSubjects) {
    // Annotate existing legacy subjects with applicableLevels without altering IDs or codes
    const levels: EducationLevel[] =
      s.stream === 'madrasah'
        ? ['dakhil']
        : s.stream === 'vocational'
        ? ['secondary', 'dakhil']
        : ['junior_secondary', 'secondary', 'dakhil'];
    map.set(s.id, { ...s, applicableLevels: s.applicableLevels || levels });
  }
  for (const ext of EXTENDED_CURRICULUM_MASTER_SUBJECTS) {
    if (!map.has(ext.id)) {
      map.set(ext.id, ext);
    }
  }
  return Array.from(map.values());
})();

export const RELIGION_VARIANT_SUBJECT_CODES = ['111', '112', '113', '114'] as const;

export const SECONDARY_CLASS_6_8_CA_CODES = [
  '134', '151', '147', '155', '148', '149', '121', '123', '124',
] as const;

export const DAKHIL_CLASS_6_8_CA_CODES = [
  '134', '151', '147', '155', '214', '215',
] as const;

export const SECONDARY_FOURTH_SUBJECT_CODES = [
  '138', '126', '134', '151', '110', '141', '140', '150', '148', '149', '121', '123', '124', '158', '142',
] as const;

export const DAKHIL_FOURTH_SUBJECT_CODES = [
  '134', '151', '214', '215', '211', '140', '150', '138', '126', '209',
] as const;

export type SpecializedHscGroupId = 'islamic_studies' | 'home_science' | 'music';

export const SPECIALIZED_HSC_GROUPS: Record<
  SpecializedHscGroupId,
  { nameBn: string; nameEn: string; subjectIds: string[] }
> = {
  islamic_studies: {
    nameBn: 'ইসলাম শিক্ষা (বিশেষায়িত)',
    nameEn: 'Islamic Studies (Specialized)',
    subjectIds: ['msub_hsc_249', 'msub_hsc_250', 'msub_hsc_267', 'msub_hsc_268', 'msub_hsc_133', 'msub_hsc_134'],
  },
  home_science: {
    nameBn: 'গার্হস্থ্যবিজ্ঞান (বিশেষায়িত)',
    nameEn: 'Home Science (Specialized)',
    subjectIds: ['msub_hsc_298', 'msub_hsc_279', 'msub_hsc_282', 'msub_hsc_284'],
  },
  music: {
    nameBn: 'সংগীত (বিশেষায়িত)',
    nameEn: 'Music (Specialized)',
    subjectIds: ['msub_hsc_216', 'msub_hsc_217'],
  },
};
