import { 
  Users, User, UserCircle, FileText, BookOpen, Settings, Clock, Calendar, Briefcase, Monitor,
  Mail, MessageSquare, Phone, Activity, BarChart, Shield, Download, Database,
  Layers, Clipboard, CreditCard, DollarSign, Wallet, TrendingUp, TrendingDown,
  Home, MapPin, Bell, Globe, Image, Target, UserPlus, UserCheck, CalendarCheck,
  CalendarOff, LogOut, AlertTriangle, Award, GraduationCap, Map, ClipboardList,
  PenTool, CheckCircle, ArrowUpCircle, Building, Coffee, AlertCircle, List,
  PieChart, Heart, Repeat, Landmark, BarChart3, Info, DoorOpen, Package, Archive,
  ShoppingCart, Library, FlaskConical, Bus, Dribbble, Music, Tent, HeartHandshake,
  Network, Trophy, Layout, Newspaper, MonitorPlay, FileInput, BellRing, Share2,
  LayoutDashboard, Settings2, UserCog, Key, ListChecks, DatabaseBackup, Webhook,
  ShieldCheck, Wrench, ArrowRightLeft, IdCard, FileSpreadsheet, FileCheck,
  LayoutGrid, School, Headphones
} from 'lucide-react';
import React from 'react';

export type FeatureStatus = 'implemented' | 'beta' | 'planned';
export type AppRole = 'super_admin' | 'admin' | 'teacher' | 'accountant' | 'staff';

export interface AppModule {
  id: string;
  categoryId: string;
  category?: string;
  titleEn: string;
  titleBn: string;
  descriptionEn?: string;
  descriptionBn?: string;
  icon: React.ElementType;
  path?: string;
  color?: string;
  status: FeatureStatus;
  releaseMilestone: string;
  offlineAutonomous: boolean;
}

export interface AppCategory {
  id: string;
  titleEn: string;
  titleBn: string;
  icon: React.ElementType;
  path: string;
  allowedRoles: AppRole[];
  modules: AppModule[];
}

export const CAPABILITY_REGISTRY: AppCategory[] = [
  {
    id: 'dashboard',
    titleEn: 'Dashboard',
    titleBn: 'ড্যাশবোর্ড',
    icon: LayoutDashboard,
    path: '/',
    allowedRoles: ['super_admin', 'admin', 'teacher', 'accountant', 'staff'],
    modules: []
  },
  {
    id: 'students',
    titleEn: 'Students',
    titleBn: 'শিক্ষার্থী',
    icon: Users,
    path: '/students',
    allowedRoles: ['super_admin', 'admin', 'teacher', 'accountant', 'staff'],
    modules: [
      { id: 'admission', categoryId: 'students', category: 'students', titleEn: 'Admission & Enrollment', titleBn: 'ভর্তি ও নিবন্ধন', icon: UserPlus, path: '/students/admission', color: 'bg-indigo-50 text-indigo-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'profile', categoryId: 'students', category: 'students', titleEn: 'Student Profile & List', titleBn: 'শিক্ষার্থী প্রোফাইল ও তালিকা', icon: User, path: '/students/list', color: 'bg-emerald-50 text-emerald-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'guardian', categoryId: 'students', category: 'students', titleEn: 'Guardian & Family', titleBn: 'অভিভাবক ও পরিবার', icon: Users, path: '/students/guardian', color: 'bg-sky-50 text-sky-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'attendance', categoryId: 'students', category: 'students', titleEn: 'Student Attendance', titleBn: 'শিক্ষার্থী উপস্থিতি', icon: CalendarCheck, path: '/students/attendance', color: 'bg-teal-50 text-teal-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'id-card', categoryId: 'students', category: 'students', titleEn: 'Student ID', titleBn: 'শিক্ষার্থী আইডি', icon: IdCard, path: '/students/id-card', color: 'bg-indigo-50 text-indigo-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'promotion', categoryId: 'students', category: 'students', titleEn: 'Student Promotion', titleBn: 'শিক্ষার্থী প্রমোশন', descriptionEn: 'Merit-based session promotion, roll assignment & batch rollback', descriptionBn: 'মেধাক্রম ভিত্তিক শ্রেণি উন্নীতকরণ, রোল নির্ধারণ ও ব্যাচ রোলব্যাক', icon: TrendingUp, path: '/students/promotion', color: 'bg-emerald-50 text-emerald-700', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
      { id: 'transfer', categoryId: 'students', category: 'students', titleEn: 'Student Transfer', titleBn: 'শিক্ষার্থী বদলি', descriptionEn: 'Internal section, shift & group transfer with order PDF', descriptionBn: 'অভ্যন্তরীণ শাখা, শিফট ও বিভাগ বদলি এবং অফিস আদেশ পিডিএফ', icon: ArrowRightLeft, path: '/students/transfer', color: 'bg-violet-50 text-violet-700', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
      { id: 'withdrawal', categoryId: 'students', category: 'students', titleEn: 'Student Withdrawal', titleBn: 'শিক্ষার্থী প্রত্যাহার', icon: LogOut, path: '/students/withdrawal', color: 'bg-rose-50 text-rose-700', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
      { id: 'discipline', categoryId: 'students', category: 'students', titleEn: 'Student Discipline', titleBn: 'শিক্ষার্থী শৃঙ্খলা', descriptionEn: 'Behavioral incident log, guardian notice & show-cause PDF', descriptionBn: 'আচরণগত ঘটনা নিবন্ধন, অভিভাবক নোটিশ ও কারণ দর্শানো চিঠি', icon: AlertTriangle, path: '/students/discipline', color: 'bg-amber-50 text-amber-700', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
      { id: 'followup', categoryId: 'students', category: 'students', titleEn: 'Student Follow-up', titleBn: 'শিক্ষার্থী ফলোআপ', icon: UserCheck, path: '/students/followup', color: 'bg-rose-50 text-rose-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'scholarship', categoryId: 'students', category: 'students', titleEn: 'Scholarship & Stipend', titleBn: 'বৃত্তি ও উপবৃত্তি', icon: Award, path: '/students/scholarships', color: 'bg-amber-50 text-amber-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'alumni', categoryId: 'students', category: 'students', titleEn: 'Alumni', titleBn: 'অ্যালামনাই', descriptionEn: 'Graduated student directory, career tracking & ERP auto-sync', descriptionBn: 'প্রাক্তন শিক্ষার্থী ডিরেক্টরি, উচ্চশিক্ষা ও পেশাগত তথ্য সংরক্ষণ', icon: GraduationCap, path: '/students/alumni', color: 'bg-cyan-50 text-cyan-700', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'academic',
    titleEn: 'Academic',
    titleBn: 'একাডেমিক',
    icon: BookOpen,
    path: '/academic',
    allowedRoles: ['super_admin', 'admin', 'teacher'],
    modules: [
      { id: 'class-section', categoryId: 'academic', category: 'academic', titleEn: 'Class & Section', titleBn: 'ক্লাস ও সেকশন', icon: Layers, color: 'bg-emerald-50 text-emerald-600', path: '/academic/class-section', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'curriculum', categoryId: 'academic', category: 'academic', titleEn: 'Curriculum & Syllabus', titleBn: 'শিক্ষাক্রম ও সিলেবাস', icon: Map, color: 'bg-teal-50 text-teal-600', path: '/academic/curriculum', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'class-routine', categoryId: 'academic', category: 'academic', titleEn: 'Class Routine', titleBn: 'ক্লাস রুটিন', descriptionEn: 'Teacher-period master routine, student view & official PDF', descriptionBn: 'শিক্ষক-পিরিয়ড মাস্টার ক্লাস রুটিন, শিক্ষার্থী ভিউ ও PDF প্রিন্ট', icon: Calendar, color: 'bg-indigo-50 text-indigo-600', path: '/academic/class-routine', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'hr',
    titleEn: 'Human Resources',
    titleBn: 'মানবসম্পদ',
    icon: UserCircle,
    path: '/hr',
    allowedRoles: ['super_admin', 'admin', 'teacher', 'accountant', 'staff'],
    modules: [
      { id: 'profile', categoryId: 'hr', category: 'hr', titleEn: 'Profile', titleBn: 'প্রোফাইল', icon: User, path: '/hr', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'staff', categoryId: 'hr', category: 'hr', titleEn: 'Staff', titleBn: 'স্টাফ', icon: Users, path: '/hr', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'committee',
    titleEn: 'Committee',
    titleBn: 'কমিটি',
    icon: ShieldCheck,
    path: '/committee',
    allowedRoles: ['super_admin', 'admin', 'teacher', 'staff'],
    modules: [
      { id: 'managing-committee', categoryId: 'committee', category: 'admin', titleEn: 'Managing Committee', titleBn: 'পরিচালনা পর্ষদ', icon: ShieldCheck, path: '/committee', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'examination',
    titleEn: 'Examination',
    titleBn: 'পরীক্ষা',
    icon: FileCheck,
    path: '/exam',
    allowedRoles: ['super_admin', 'admin', 'teacher'],
    modules: [
      { id: 'exam-settings', categoryId: 'examination', category: 'exam', titleEn: 'Exam Settings', titleBn: 'পরীক্ষা সেটিংস', icon: Settings2, color: 'bg-indigo-50 text-indigo-600', path: '/exam/settings', descriptionEn: 'Exam terms, sessions & grading policy', descriptionBn: 'পরীক্ষার টার্ম ও সেশন, গ্রেডিং পলিসি', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'exam-routine', categoryId: 'examination', category: 'exam', titleEn: 'Exam Routine', titleBn: 'পরীক্ষার রুটিন', icon: Calendar, color: 'bg-blue-50 text-blue-600', path: '/exam/routine', descriptionEn: 'Exam dates, times & printable routine sheet', descriptionBn: 'পরীক্ষার সময়সূচী তারিখ ও সময়, প্রিন্টেবল রুটিন শিট', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'finance',
    titleEn: 'Finance',
    titleBn: 'অর্থ ও হিসাব',
    icon: DollarSign,
    path: '/finance',
    allowedRoles: ['super_admin', 'admin', 'accountant', 'teacher'],
    modules: [
      { id: 'chart', categoryId: 'finance', category: 'finance', titleEn: 'Accounts', titleBn: 'হিসাব খাত (Chart of Accounts)', icon: List, path: '/finance?tab=accounts', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'fees', categoryId: 'finance', category: 'finance', titleEn: 'Fees', titleBn: 'ফি আদায়', icon: CreditCard, path: '/finance?tab=fees', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'testimonial',
    titleEn: 'Testimonial',
    titleBn: 'প্রশংসাপত্র',
    icon: Award,
    path: '/testimonial',
    allowedRoles: ['super_admin', 'admin', 'teacher'],
    modules: [
      { id: 'testimonial-issue', categoryId: 'testimonial', category: 'testimonial', titleEn: 'Testimonial & Verification', titleBn: 'প্রশংসাপত্র ও যাচাইকরণ', icon: Award, path: '/testimonial', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'reports',
    titleEn: 'Reports',
    titleBn: 'রিপোর্ট',
    icon: BarChart3,
    path: '/reports',
    allowedRoles: ['super_admin', 'admin', 'accountant', 'teacher'],
    modules: [
      { id: 'dashboard', categoryId: 'reports', category: 'reports', titleEn: 'Executive Dashboard', titleBn: 'এক্সিকিউটিভ ড্যাশবোর্ড', icon: LayoutDashboard, path: '/reports?tab=executive', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'student-rep', categoryId: 'reports', category: 'reports', titleEn: 'Student Reports', titleBn: 'শিক্ষার্থী রিপোর্ট', icon: Users, path: '/reports?tab=generator', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'communication',
    titleEn: 'Communication',
    titleBn: 'যোগাযোগ',
    icon: MessageSquare,
    path: '/communication',
    allowedRoles: ['super_admin', 'admin', 'teacher'],
    modules: [
      { id: 'messaging', categoryId: 'communication', category: 'communication', titleEn: 'Messaging, Notices & Circulars', titleBn: 'বার্তা, নোটিশ ও পরিপত্র', icon: MessageSquare, path: '/communication', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'activities',
    titleEn: 'Co-Curricular',
    titleBn: 'সহ-পাঠক্রমিক',
    icon: Trophy,
    path: '/activities',
    allowedRoles: ['super_admin', 'admin', 'teacher', 'staff'],
    modules: [
      { id: 'cca-plan', categoryId: 'activities', category: 'activities', titleEn: 'Annual Plan & Events', titleBn: 'কর্মপরিকল্পনা ও কার্যক্রম', icon: Trophy, path: '/activities', color: 'bg-teal-50 text-teal-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'cca-clubs', categoryId: 'activities', category: 'activities', titleEn: 'Clubs & Scouts', titleBn: 'ক্লাব ও স্কাউট', icon: Shield, path: '/activities', color: 'bg-indigo-50 text-indigo-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'cca-competitions', categoryId: 'activities', category: 'activities', titleEn: 'Competitions & Results', titleBn: 'প্রতিযোগিতা ও ফলাফল', icon: Award, path: '/activities', color: 'bg-amber-50 text-amber-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'cca-assembly', categoryId: 'activities', category: 'activities', titleEn: 'Daily Assembly', titleBn: 'প্রাত্যহিক সমাবেশ', icon: FileCheck, path: '/activities', color: 'bg-blue-50 text-blue-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'institution',
    titleEn: 'Institution',
    titleBn: 'প্রতিষ্ঠান',
    icon: School,
    path: '/institution',
    allowedRoles: ['super_admin', 'admin'],
    modules: [
      { id: 'info', categoryId: 'institution', category: 'institution', titleEn: 'Institute Information', titleBn: 'প্রতিষ্ঠানের তথ্য', icon: Info, path: '/institution/settings', color: 'bg-blue-50 text-blue-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'address', categoryId: 'institution', category: 'institution', titleEn: 'Address & Location Data', titleBn: 'ঠিকানা ও লোকেশন ডাটা', icon: MapPin, path: '/institution/address', color: 'bg-emerald-50 text-emerald-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'master-data', categoryId: 'institution', category: 'institution', titleEn: 'Master Data Settings', titleBn: 'মাস্টার ডেটা সেটিংস', icon: Layers, path: '/institution/master-data', color: 'bg-amber-50 text-amber-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'hostel', categoryId: 'institution', category: 'institution', titleEn: 'Hostel & Dormitory Management', titleBn: 'হোস্টেল ও আবাসন ব্যবস্থাপনা', descriptionEn: 'Buildings, rooms, seat allocation & monthly fee billing', descriptionBn: 'হোস্টেল ভবন, কক্ষ, সিট বরাদ্দ ও মাসিক আবাসন ফি বিলিং', icon: Home, path: '/institution/hostel', color: 'bg-indigo-50 text-indigo-600', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'website',
    titleEn: 'Website Management',
    titleBn: 'ওয়েবসাইট ম্যানেজমেন্ট',
    icon: Globe,
    path: '/website',
    allowedRoles: ['super_admin', 'admin'],
    modules: [
      { id: 'website-overview', categoryId: 'website', category: 'website', titleEn: 'Overview & Publishing', titleBn: 'সারসংক্ষেপ ও প্রকাশনা', icon: Globe, path: '/website', color: 'bg-emerald-50 text-emerald-700', status: 'implemented', releaseMilestone: 'v1.1 (Live)', offlineAutonomous: true },
      { id: 'website-content', categoryId: 'website', category: 'website', titleEn: 'Pages, Notices & Gallery', titleBn: 'পেজ, নোটিশ ও গ্যালারি', icon: Newspaper, path: '/website', color: 'bg-sky-50 text-sky-700', status: 'implemented', releaseMilestone: 'v1.1 (Live)', offlineAutonomous: true },
      { id: 'website-deploy', categoryId: 'website', category: 'website', titleEn: 'Static & Hosting Deployment', titleBn: 'ডিপ্লয়মেন্ট ও হোস্টিং', icon: Share2, path: '/website', color: 'bg-indigo-50 text-indigo-700', status: 'implemented', releaseMilestone: 'v1.1 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'system',
    titleEn: 'System',
    titleBn: 'সিস্টেম',
    icon: Settings,
    path: '/system',
    allowedRoles: ['super_admin'],
    modules: [
      { id: 'notices', categoryId: 'system', category: 'system', titleEn: 'Notices (SMS & Website)', titleBn: 'নোটিশ (SMS ও ওয়েবসাইট)', icon: Bell, path: '/system?tab=notices', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
      { id: 'users', categoryId: 'system', category: 'system', titleEn: 'User Accounts', titleBn: 'ব্যবহারকারী অ্যাকাউন্ট', icon: Users, path: '/system', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'roles', categoryId: 'system', category: 'system', titleEn: 'Roles & Permissions', titleBn: 'রোল ও পারমিশন', icon: UserCog, path: '/system', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'support',
    titleEn: 'Support',
    titleBn: 'সাপোর্ট',
    icon: Headphones,
    path: '/support',
    allowedRoles: ['super_admin', 'admin', 'teacher', 'accountant', 'staff'],
    modules: []
  }
];

export function getSidebarNavigation(role: AppRole): AppCategory[] {
  return CAPABILITY_REGISTRY.filter(cat => cat.allowedRoles.includes(role));
}

export function getModulesByCategory(categoryId: string): AppModule[] {
  const aliasMap: Record<string, string> = {
    exam: 'examination',
    admin: 'committee',
    activity: 'activities',
  };
  const resolvedId = aliasMap[categoryId] || categoryId;
  const category = CAPABILITY_REGISTRY.find(c => c.id === categoryId || c.id === resolvedId);
  if (category && category.modules.length > 0) {
    return category.modules;
  }
  return CAPABILITY_REGISTRY.flatMap(c => c.modules).filter(
    m => m.categoryId === categoryId || m.category === categoryId
  );
}

export function getModuleById(moduleId: string): AppModule | undefined {
  for (const cat of CAPABILITY_REGISTRY) {
    const mod = cat.modules.find(m => m.id === moduleId || m.id.endsWith(`-${moduleId}`));
    if (mod) return mod;
  }
  return undefined;
}

export function getModuleStats() {
  let total = 0, implemented = 0, beta = 0, planned = 0;
  CAPABILITY_REGISTRY.forEach(cat => {
    cat.modules.forEach(m => {
      total++;
      if (m.status === 'implemented') implemented++;
      if (m.status === 'beta') beta++;
      if (m.status === 'planned') planned++;
    });
  });
  return { total, implemented, beta, planned };
}
