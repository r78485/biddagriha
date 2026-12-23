import { AppModuleDefinition, DesignationPermission, Role, StaffDesignationItem } from '../types';

export const SYSTEM_MODULES: AppModuleDefinition[] = [
  {
    id: 'dashboard',
    labelBn: 'ড্যাশবোর্ড',
    labelEn: 'Dashboard',
    descriptionBn: 'সার্বিক তথ্য, নোটিশ ও পরিসংখ্যান সারসংক্ষেপ',
    descriptionEn: 'Institutional overview, quick stats and notices',
    path: '/'
  },
  {
    id: 'students',
    labelBn: 'শিক্ষার্থী ব্যবস্থাপনা',
    labelEn: 'Students',
    descriptionBn: 'ভর্তি, শিক্ষার্থী তালিকা, রোল ও বিস্তারিত প্রোফাইল',
    descriptionEn: 'Admission, directory, rolls, and student profiles',
    path: '/students'
  },
  {
    id: 'academic',
    labelBn: 'একাডেমিক কার্যক্রম',
    labelEn: 'Academic',
    descriptionBn: 'শ্রেণি, শাখা, বিভাগ, বিষয় ও রুটিন ব্যবস্থাপনা',
    descriptionEn: 'Classes, sections, groups, subjects and routine',
    path: '/academic'
  },
  {
    id: 'hr',
    labelBn: 'শিক্ষক ও কর্মচারী (HR)',
    labelEn: 'Human Resources',
    descriptionBn: 'কর্মী প্রোফাইল, হাজিরা, ছুটি ও বেতন বিবরণী',
    descriptionEn: 'Staff directory, attendance, leaves and payroll',
    path: '/hr'
  },
  {
    id: 'examination',
    labelBn: 'পরীক্ষা ও ফলাফল',
    labelEn: 'Examination',
    descriptionBn: 'নম্বর এন্ট্রি, ফলাফল শিট, মার্কশিট ও প্রগ্রেস কার্ড',
    descriptionEn: 'Marks entry, tabulations, marksheets and progress cards',
    path: '/exam'
  },
  {
    id: 'testimonial',
    labelBn: 'প্রশংসাপত্র ও প্রত্যয়ন',
    labelEn: 'Testimonial & TC',
    descriptionBn: 'প্রশংসাপত্র, প্রত্যয়ন পত্র ও ছাড়পত্র প্রিন্ট',
    descriptionEn: 'Testimonials, certifications and transfer certificates',
    path: '/testimonial'
  },
  {
    id: 'communication',
    labelBn: 'যোগাযোগ ও দাপ্তরিক পত্র',
    labelEn: 'Communication',
    descriptionBn: 'আমন্ত্রণপত্র, নোটিশ বোর্ড, সার্কুলার ও অগ্রগামী পত্র',
    descriptionEn: 'Invitations, notices, circulars and forwarding letters',
    path: '/communication'
  },
  {
    id: 'activities',
    labelBn: 'সহ-পাঠক্রমিক কার্যক্রম',
    labelEn: 'Co-Curricular',
    descriptionBn: 'ক্রীড়া, সাংস্কৃতিক, ক্লাব, স্কাউট ও প্রাত্যহিক সমাবেশ',
    descriptionEn: 'Sports, cultural events, clubs, scouts and daily assembly',
    path: '/activities'
  },
  {
    id: 'committee',
    labelBn: 'পরিচালনা কমিটি',
    labelEn: 'Managing Committee',
    descriptionBn: 'পরিচালনা পর্ষদ, উপ-কমিটি, সভা ও রেজুলেশন ব্যবস্থাপনা',
    descriptionEn: 'Managing committee, sub-committees, meetings and resolutions',
    path: '/committee'
  },
  {
    id: 'finance',
    labelBn: 'অর্থ ও হিসাব ব্যবস্থাপনা',
    labelEn: 'Finance & Accounts',
    descriptionBn: 'ফি আদায়, দৈনিক আয়-ব্যয় ভাউচার, হিসাব খাত ও বকেয়া লেজার',
    descriptionEn: 'Fee collection, daily vouchers, chart of accounts and dues ledger',
    path: '/finance'
  },
  {
    id: 'reports',
    labelBn: 'রিপোর্ট ও বিশ্লেষণ',
    labelEn: 'Reports & Analytics',
    descriptionBn: 'এক্সিকিউটিভ কেপিআই সারসংক্ষেপ ও সমন্বিত প্রতিবেদন এক্সপোর্ট',
    descriptionEn: 'Executive KPI summary and unified institutional report exports',
    path: '/reports'
  },
  {
    id: 'institution',
    labelBn: 'প্রতিষ্ঠান ও আবাসন',
    labelEn: 'Institution & Hostel',
    descriptionBn: 'প্রতিষ্ঠানের তথ্য, ঠিকানা, মাস্টার ডাটা ও হোস্টেল ব্যবস্থাপনা',
    descriptionEn: 'Institution profile, address, master data and hostel management',
    path: '/institution'
  },
  {
    id: 'website',
    labelBn: 'ওয়েবসাইট ম্যানেজমেন্ট',
    labelEn: 'Website Management',
    descriptionBn: 'প্রাতিষ্ঠানিক ওয়েবসাইট কন্টেন্ট, প্রিভিউ, প্রকাশনা ও ডিপ্লয়মেন্ট',
    descriptionEn: 'Institutional public website CMS, preview, publishing and deployment',
    path: '/website'
  },
  {
    id: 'system',
    labelBn: 'সিস্টেম সেটিংস ও ডাটাবেজ',
    labelEn: 'System Settings',
    descriptionBn: 'ডাটাবেজ ব্যাকআপ, এক্সেস কন্ট্রোল ও ইউজার একাউন্ট',
    descriptionEn: 'Database backup, access control and admin tools',
    path: '/system'
  },
  {
    id: 'support',
    labelBn: 'সহায়তা ও সাপোর্ট',
    labelEn: 'Support Desk',
    descriptionBn: 'হেল্পডেস্ক, সহায়িকা নির্দেশিকা ও সাপোর্ট হটলাইন',
    descriptionEn: 'Technical assistance, help manual and hotline',
    path: '/support'
  }
];

export const ALL_MODULE_IDS = SYSTEM_MODULES.map(m => m.id);

export const DEFAULT_DESIGNATION_PERMISSIONS: DesignationPermission[] = [
  {
    designationId: 'des_head_teacher',
    designationName: 'Head Teacher / Principal',
    designationNameBn: 'প্রধান শিক্ষক / অধ্যক্ষ',
    role: 'admin',
    allowedModules: ['dashboard', 'students', 'academic', 'activities', 'hr', 'committee', 'finance', 'examination', 'testimonial', 'communication', 'reports', 'institution', 'website', 'system', 'support']
  },
  {
    designationId: 'des_asst_head_teacher',
    designationName: 'Assistant Head Teacher',
    designationNameBn: 'সহকারী প্রধান শিক্ষক / উপাধ্যক্ষ',
    role: 'admin',
    allowedModules: ['dashboard', 'students', 'academic', 'activities', 'hr', 'committee', 'finance', 'examination', 'testimonial', 'communication', 'reports', 'institution', 'website', 'support']
  },
  {
    designationId: 'des_asst_teacher',
    designationName: 'Assistant Teacher',
    designationNameBn: 'সহকারী শিক্ষক',
    role: 'teacher',
    allowedModules: ['dashboard', 'students', 'academic', 'activities', 'finance', 'examination', 'testimonial', 'communication', 'reports', 'support']
  },
  {
    designationId: 'des_senior_teacher',
    designationName: 'Senior Teacher',
    designationNameBn: 'সিনিয়র শিক্ষক',
    role: 'teacher',
    allowedModules: ['dashboard', 'students', 'academic', 'activities', 'finance', 'examination', 'testimonial', 'communication', 'reports', 'support']
  },
  {
    designationId: 'des_trade_instructor',
    designationName: 'Trade Instructor',
    designationNameBn: 'ট্রেড ইনস্ট্রাক্টর',
    role: 'teacher',
    allowedModules: ['dashboard', 'students', 'academic', 'activities', 'finance', 'examination', 'communication', 'reports', 'support']
  },
  {
    designationId: 'des_computer_lab_operator',
    designationName: 'Computer Lab Operator',
    designationNameBn: 'কম্পিউটার ল্যাব অপারেটর',
    role: 'teacher',
    allowedModules: ['dashboard', 'students', 'examination', 'communication', 'website', 'reports', 'support']
  },
  {
    designationId: 'des_office_assistant_computer',
    designationName: 'Office Assistant cum Computer Operator',
    designationNameBn: 'অফিস সহকারী কাম কম্পিউটার অপারেটর',
    role: 'admin',
    allowedModules: ['dashboard', 'students', 'hr', 'committee', 'finance', 'testimonial', 'communication', 'reports', 'website', 'support']
  },
  {
    designationId: 'des_accountant',
    designationName: 'Accountant',
    designationNameBn: 'হিসাবরক্ষক',
    role: 'accountant',
    allowedModules: ['dashboard', 'students', 'finance', 'hr', 'reports', 'support']
  },
  {
    designationId: 'des_trade_assistant',
    designationName: 'Trade Assistant',
    designationNameBn: 'ট্রেড অ্যাসিস্ট্যান্ট',
    role: 'staff',
    allowedModules: ['dashboard', 'students', 'activities', 'support']
  },
  {
    designationId: 'des_security_guard',
    designationName: 'Security Guard',
    designationNameBn: 'নিরাপত্তা কর্মী',
    role: 'staff',
    allowedModules: ['dashboard', 'support']
  },
  {
    designationId: 'des_cleaner',
    designationName: 'Cleaner',
    designationNameBn: 'পরিচ্ছন্নতা কর্মী',
    role: 'staff',
    allowedModules: ['dashboard', 'support']
  },
  {
    designationId: 'des_night_guard',
    designationName: 'Night Guard',
    designationNameBn: 'নৈশ প্রহরী',
    role: 'staff',
    allowedModules: ['dashboard', 'support']
  }
];

// Fallback role mappings
export const DEFAULT_ROLE_PERMISSIONS: Record<Role, string[]> = {
  super_admin: ALL_MODULE_IDS,
  admin: ['dashboard', 'students', 'academic', 'activities', 'hr', 'committee', 'finance', 'examination', 'testimonial', 'communication', 'reports', 'institution', 'website', 'support'],
  teacher: ['dashboard', 'students', 'academic', 'activities', 'finance', 'examination', 'testimonial', 'communication', 'reports', 'support'],
  accountant: ['dashboard', 'students', 'finance', 'hr', 'reports', 'support'],
  staff: ['dashboard', 'students', 'hr', 'committee', 'support'],
  student: ['dashboard', 'students', 'examination', 'support']
};

/**
 * Automatically maps a designation title or category to the most sensible Role
 */
export function inferRoleFromDesignation(designationName?: string, isTeaching?: boolean): Role {
  if (!designationName) return isTeaching ? 'teacher' : 'staff';
  const name = designationName.toLowerCase();

  if (name.includes('প্রধান শিক্ষক') || name.includes('head') || name.includes('principal') || name.includes('অধ্যক্ষ')) {
    return 'admin';
  }
  if (name.includes('হিসাব') || name.includes('account') || name.includes('ক্যাশিয়ার') || name.includes('cashier')) {
    return 'accountant';
  }
  if (name.includes('অফিস সহকারী') || name.includes('অফিসার') || name.includes('office assistant') || name.includes('কম্পিউটার')) {
    return 'admin';
  }
  if (isTeaching || name.includes('শিক্ষক') || name.includes('teacher') || name.includes('ইনস্ট্রাক্টর') || name.includes('instructor')) {
    return 'teacher';
  }
  return 'staff';
}
