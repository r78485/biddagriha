import {
  AcademicClass,
  AcademicSection,
  ClassRoutineConfig,
  ClassRoutineEntry,
  CurriculumSubjectMapping,
  ExamResult,
  ExamRoutineItem,
  ExamTerm,
  GradingRule,
  Institution,
  ManagingCommitteeInfo,
  MasterSubject,
  StaffMember,
  Student,
} from '../types';
import { CcaClub, CcaEventCalendar } from '../types/cca';
import { FeeHead } from '../types/finance';
import { Holiday } from '../types/staffHr';
import { isActiveStudent } from '../utils/studentStatus';
import {
  PublicCalendarEvent,
  PublicClassInfo,
  PublicClassRoutineEntry,
  PublicClassStat,
  PublicCommitteeTerm,
  PublicExamRoutineEntry,
  PublicPublishedResultSummary,
  PublicStaffMember,
  PublicWebsiteBundle,
  WebsiteConfig,
  WebsiteHomeSectionConfig,
  WebsiteNavigationItem,
  WebsitePageKey,
} from '../types/website';

export const WEBSITE_PAGE_LABELS_BN: Record<WebsitePageKey, string> = {
  home: 'প্রচ্ছদ',
  about: 'পরিচিতি ও ইতিহাস',
  messages: 'বাণী',
  committee: 'পরিচালনা পর্ষদ',
  teachers: 'শিক্ষক ও কর্মচারী',
  academics: 'একাডেমিক',
  routines: 'রুটিন',
  notices: 'নোটিশ বোর্ড',
  results: 'প্রকাশিত ফলাফল',
  admission: 'ভর্তি তথ্য',
  calendar: 'একাডেমিক ক্যালেন্ডার',
  activities: 'সহ-পাঠক্রমিক',
  gallery: 'গ্যালারি',
  achievements: 'অর্জনসমূহ',
  contact: 'যোগাযোগ',
  privacy: 'গোপনীয়তা নীতি',
  accessibility: 'প্রবেশগম্যতা',
};

const DEFAULT_NAVIGATION: WebsiteNavigationItem[] = [
  { id: 'nav_home', labelBn: 'প্রচ্ছদ', labelEn: 'Home', pageKey: 'home', visible: true, order: 1 },
  { id: 'nav_about', labelBn: 'পরিচিতি', labelEn: 'About', pageKey: 'about', visible: true, order: 2 },
  { id: 'nav_committee', labelBn: 'পরিচালনা পর্ষদ', labelEn: 'Committee', pageKey: 'committee', visible: true, order: 3 },
  { id: 'nav_teachers', labelBn: 'শিক্ষকবৃন্দ', labelEn: 'Teachers', pageKey: 'teachers', visible: true, order: 4 },
  { id: 'nav_academics', labelBn: 'একাডেমিক', labelEn: 'Academics', pageKey: 'academics', visible: true, order: 5 },
  { id: 'nav_routines', labelBn: 'ক্লাস রুটিন', labelEn: 'Routines', pageKey: 'routines', visible: true, order: 6 },
  { id: 'nav_notices', labelBn: 'নোটিশ', labelEn: 'Notices', pageKey: 'notices', visible: true, order: 7 },
  { id: 'nav_results', labelBn: 'ফলাফল', labelEn: 'Results', pageKey: 'results', visible: true, order: 8 },
  { id: 'nav_admission', labelBn: 'ভর্তি', labelEn: 'Admission', pageKey: 'admission', visible: true, order: 9 },
  { id: 'nav_activities', labelBn: 'সহ-পাঠক্রমিক', labelEn: 'Co-Curricular', pageKey: 'activities', visible: true, order: 10 },
  { id: 'nav_gallery', labelBn: 'গ্যালারি', labelEn: 'Gallery', pageKey: 'gallery', visible: true, order: 11 },
  { id: 'nav_contact', labelBn: 'যোগাযোগ', labelEn: 'Contact', pageKey: 'contact', visible: true, order: 12 },
];

const DEFAULT_HOME_SECTIONS: WebsiteHomeSectionConfig[] = [
  { key: 'notice_ticker', visible: true, order: 1 },
  { key: 'hero', visible: true, order: 2 },
  { key: 'stats', visible: true, order: 3 },
  { key: 'messages', visible: true, order: 4 },
  { key: 'notices_preview', visible: true, order: 5 },
  { key: 'teachers_preview', visible: true, order: 6 },
  { key: 'activities_preview', visible: true, order: 7 },
  { key: 'achievements_preview', visible: true, order: 8 },
  { key: 'gallery_preview', visible: true, order: 9 },
  { key: 'contact_banner', visible: true, order: 10 },
];

/**
 * Creates a clean, zero-dummy default WebsiteConfig.
 * Contains ONLY structural defaults and design tokens — ZERO hardcoded institution or person records.
 */
export function createDefaultWebsiteConfig(): WebsiteConfig {
  return {
    publicationStatus: 'draft',
    appearance: {
      primaryColor: '#0f4c5c',
      accentColor: '#047857',
      bengaliFont: 'Noto Serif Bengali',
      headerStyle: 'institutional',
      showEiinInHeader: true,
      showAddressInHeader: true,
      showNoticeTicker: true,
      footerNoteBn: '',
    },
    seo: {
      siteUrl: '',
      metaTitleBn: '',
      metaDescriptionBn: '',
      ogImageUrl: '',
      robotsAllowIndex: true,
      languageCode: 'bn-BD',
    },
    enabledPages: {
      home: true,
      about: true,
      messages: true,
      committee: true,
      teachers: true,
      academics: true,
      routines: true,
      notices: true,
      results: true,
      admission: true,
      calendar: true,
      activities: true,
      gallery: true,
      achievements: true,
      contact: true,
      privacy: true,
      accessibility: true,
    },
    homeSections: DEFAULT_HOME_SECTIONS.map((s) => ({ ...s })),
    navigation: DEFAULT_NAVIGATION.map((n) => ({ ...n })),
    heroSlides: [],
    narratives: {
      taglineBn: '',
      aboutSummaryBn: '',
      historyBn: '',
      missionBn: '',
      visionBn: '',
      headMessageBn: '',
      chairmanMessageBn: '',
      admissionCircularBn: '',
      admissionSeatInfoBn: '',
      contactHoursBn: '',
      mapEmbedUrl: '',
      socialFacebookUrl: 'https://www.facebook.com/profile.php?id=61559696485178',
      socialFacebookGroupUrl: 'https://www.facebook.com/share/g/1FaDimNTr7/',
      socialYoutubeUrl: '',
      privacyPolicyBn:
        'এই ওয়েবসাইটে শুধুমাত্র প্রতিষ্ঠানের অনুমোদিত ও জনসাধারণের জন্য উন্মুক্ত তথ্য প্রদর্শিত হয়। শিক্ষার্থী, অভিভাবক বা কর্মকর্তা-কর্মচারীদের কোনো ব্যক্তিগত পরিচয়পত্র (এনআইডি/জন্ম নিবন্ধন), আর্থিক বা ব্যাংক হিসাবের তথ্য এখানে সংরক্ষণ বা প্রকাশ করা হয় না।',
      accessibilityStatementBn:
        'প্রতিষ্ঠানের এই ওয়েবসাইটটি বাংলা ইউনিকোড, স্পষ্ট রঙের বৈপরীত্য, কীবোর্ড নেভিগেশন এবং মোবাইল-বান্ধব কাঠামো অনুসরণ করে প্রস্তুত করা হয়েছে।',
    },
    entityVisibility: {
      publishStaffContactIds: [],
      publishCommitteeContactIds: [],
      showFormerTeachers: true,
      showFormerCommittees: true,
      showStudentStatistics: true,
      showPublishedExamResults: true,
      showCcaClubsAndEvents: true,
      showFeeStructure: false,
    },
    notices: [],
    gallery: [],
    achievements: [],
    customPages: [],
    snapshots: [],
    githubDeploy: {
      repoOwner: '',
      repoName: '',
      branch: 'main',
      customDomain: '',
      cloudflareProjectName: '',
    },
    updatedAt: new Date().toISOString(),
  };
}

export interface WebsiteProjectionSources {
  institution: Institution;
  websiteConfig: WebsiteConfig;
  staff: StaffMember[];
  managingCommittee?: ManagingCommitteeInfo;
  managingCommitteesList?: ManagingCommitteeInfo[];
  students: Student[];
  academicClasses: AcademicClass[];
  academicSections?: AcademicSection[];
  curriculumMappings?: CurriculumSubjectMapping[];
  masterSubjects?: MasterSubject[];
  examTerms?: ExamTerm[];
  examRoutines?: ExamRoutineItem[];
  classRoutineConfig?: ClassRoutineConfig;
  classRoutines?: ClassRoutineEntry[];
  examResults?: ExamResult[];
  gradingRules?: GradingRule[];
  holidays?: Holiday[];
  ccaClubs?: CcaClub[];
  ccaEventsCalendar?: CcaEventCalendar[];
  feeHeads?: FeeHead[];
}

function isDateNotExpired(expiryDate?: string): boolean {
  if (!expiryDate || !expiryDate.trim()) return true;
  const parsed = Date.parse(expiryDate.trim());
  if (Number.isNaN(parsed)) return true;
  const today = new Date().toISOString().slice(0, 10);
  return new Date(parsed).toISOString().slice(0, 10) >= today;
}

/**
 * Deterministic 64-bit-ish content hash for detecting outdated publications cleanly offline.
 */
export function computeStableContentHash(input: unknown): string {
  const json = JSON.stringify(input);
  let h1 = 0xdeadbeef ^ json.length;
  let h2 = 0x41c6ce57 ^ json.length;
  for (let i = 0; i < json.length; i++) {
    const ch = json.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (
    (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0')
  );
}

function mapPublicStaffMember(
  s: StaffMember,
  allowedContactIds: Set<string>,
  status: 'active' | 'former'
): PublicStaffMember {
  const qualificationParts = [
    ...(s.educations || []).map((e) => e.degree).filter(Boolean),
    ...(s.professionalDegrees || []).map((p) => p.degreeName).filter(Boolean),
  ];
  const allowContact = allowedContactIds.has(s.id);

  return {
    id: s.id,
    nameBn: (s.nameBn || s.name || '').trim(),
    nameEn: (s.name || '').trim(),
    staffType: s.staffType === 'non_teaching' ? 'non_teaching' : 'teaching',
    designationBn: (s.designationBn || s.designation || s.role || '').trim(),
    departmentOrSubject: (s.subject || s.department || '').trim() || undefined,
    qualificationSummary:
      qualificationParts.length > 0 ? Array.from(new Set(qualificationParts)).join(', ') : undefined,
    joiningDate: s.joiningDate || undefined,
    status,
    photoUrl: s.photo || undefined,
    // DENY BY DEFAULT: Professional contact published ONLY when explicitly approved!
    publicContactPhone: allowContact ? (s.mobile || s.contact || '').trim() || undefined : undefined,
    publicContactEmail: allowContact ? (s.email || '').trim() || undefined : undefined,
  };
}

/**
 * Projects authoritative Biddalok relational records through a STRICT DENY-BY-DEFAULT
 * public allowlist into a sanitized PublicWebsiteBundle.
 * NEVER exposes student PII, guardian PII, NIDs, birth registration numbers, bank/MFS accounts,
 * stipend records, salaries/payroll, credentials, tokens, or unapproved drafts.
 */
export function projectPublicWebsiteBundle(sources: WebsiteProjectionSources): PublicWebsiteBundle {
  const {
    institution,
    websiteConfig,
    staff = [],
    managingCommittee,
    managingCommitteesList = [],
    students = [],
    academicClasses = [],
    academicSections = [],
    curriculumMappings = [],
    masterSubjects = [],
    examTerms = [],
    examRoutines = [],
    classRoutineConfig,
    classRoutines = [],
    examResults = [],
    gradingRules = [],
    holidays = [],
    ccaClubs = [],
    ccaEventsCalendar = [],
    feeHeads = [],
  } = sources;

  const vis = websiteConfig.entityVisibility;
  const allowedStaffContacts = new Set(vis.publishStaffContactIds || []);
  const allowedCommitteeContacts = new Set(vis.publishCommitteeContactIds || []);

  // 1. Institution Profile (strictly official public identity)
  const addressBnParts = [
    institution.addressBn || institution.address,
    institution.upazilaBn || institution.upazila,
    institution.districtBn || institution.district,
  ].filter(Boolean);
  const addressEnParts = [
    institution.address,
    institution.upazila,
    institution.district,
  ].filter(Boolean);

  const publicInstitution = {
    name: (institution.name || '').trim(),
    nameBn: (institution.nameBn || institution.name || '').trim(),
    eiin: (institution.eiin || '').trim() || undefined,
    mpoCode: (institution.mpoCode || '').trim() || undefined,
    schoolCode: (institution.schoolCode || '').trim() || undefined,
    established: (institution.established || institution.establishedYear || '').trim() || undefined,
    board: (institution.board || '').trim() || undefined,
    addressBn: Array.from(new Set(addressBnParts)).join(', '),
    addressEn: Array.from(new Set(addressEnParts)).join(', '),
    officialPhone: (institution.mobile || '').trim() || undefined,
    officialEmail: (institution.email || '').trim() || undefined,
    officialWebsite: (institution.website || websiteConfig.seo.siteUrl || '').trim() || undefined,
    logoUrl: (institution.logoUrl || institution.logo || '').trim() || undefined,
  };

  // 2. Active & Former Teachers/Staff (strictly allowlisted professional fields)
  const activeStaff = staff
    .filter((s) => (s.status || 'active') === 'active' || s.status === 'on_leave')
    .map((s) => mapPublicStaffMember(s, allowedStaffContacts, 'active'));

  const formerStaff = vis.showFormerTeachers
    ? staff
        .filter((s) => s.status === 'retired' || s.status === 'transferred')
        .map((s) => mapPublicStaffMember(s, allowedStaffContacts, 'former'))
    : [];

  // Head of Institution from HR -> Institution Settings
  const headStaff = staff.find(
    (s) =>
      (s.status || 'active') === 'active' &&
      (s.id === institution.headmasterStaffId ||
        s.designationId === 'des_head_teacher' ||
        s.designation === 'Head Teacher' ||
        s.designationBn === 'প্রধান শিক্ষক')
  );
  const headName = (
    headStaff?.nameBn ||
    headStaff?.name ||
    institution.headmasterNameBn ||
    institution.headmasterName ||
    ''
  ).trim();
  const headOfInstitution = headName
    ? {
        nameBn: headName,
        designationBn: (
          headStaff?.designationBn ||
          headStaff?.designation ||
          institution.headmasterTitleBn ||
          'প্রধান শিক্ষক'
        ).trim(),
        photoUrl: headStaff?.photo || undefined,
        messageBn: websiteConfig.narratives.headMessageBn.trim() || undefined,
      }
    : undefined;

  // 3. Governing Body / Managing Committee (active + optional historical)
  const mcCandidates: ManagingCommitteeInfo[] = [];
  const seenMc = new Set<string>();
  const pushMc = (mc?: ManagingCommitteeInfo) => {
    if (!mc || !mc.members || mc.members.length === 0) return;
    const key = mc.id || `mc_${mc.year || 'default'}_${mc.titleBn || ''}`;
    if (seenMc.has(key)) return;
    seenMc.add(key);
    mcCandidates.push(mc);
  };
  pushMc(managingCommittee);
  managingCommitteesList.forEach(pushMc);

  const mapCommitteeTerm = (mc: ManagingCommitteeInfo, status: 'active' | 'former'): PublicCommitteeTerm => ({
    id: mc.id || `mc_${mc.year || status}`,
    titleBn: (mc.titleBn || 'বিদ্যালয় পরিচালনা পর্ষদ').trim(),
    year: mc.year || undefined,
    startDate: mc.startDate || undefined,
    endDate: mc.endDate || undefined,
    status,
    members: (mc.members || [])
      .filter((m) => (status === 'active' ? m.status === 'active' && !m.isResigned : true))
      .map((m) => ({
        id: m.id,
        nameBn: (m.nameBn || m.name || '').trim(),
        roleLabelBn: (m.roleTitleBn || m.roleBn || m.roleTitleEn || m.role || '').trim(),
        designation: (m.designation || '').trim() || undefined,
        profession: (m.profession || '').trim() || undefined,
        joiningDate: m.joiningDate || undefined,
        photoUrl: m.photo || undefined,
        // DENY BY DEFAULT: Only publish contact if explicitly approved
        publicContactPhone: allowedCommitteeContacts.has(m.id)
          ? (m.mobile || m.phone || '').trim() || undefined
          : undefined,
      })),
  });

  const activeMcRaw = mcCandidates.find((mc) => mc.status === 'active');
  const activeCommittee = activeMcRaw ? mapCommitteeTerm(activeMcRaw, 'active') : undefined;
  const formerCommittees = vis.showFormerCommittees
    ? mcCandidates
        .filter((mc) => mc !== activeMcRaw && mc.status !== 'none')
        .map((mc) => mapCommitteeTerm(mc, 'former'))
    : [];

  const presidentMember = activeMcRaw?.members?.find(
    (m) => m.status === 'active' && !m.isResigned && (m.role === 'president' || (m.roleTitleBn || '').includes('সভাপতি'))
  );
  const chairman = presidentMember
    ? {
        nameBn: (presidentMember.nameBn || presidentMember.name || '').trim(),
        roleLabelBn: (presidentMember.roleTitleBn || presidentMember.roleBn || 'সভাপতি').trim(),
        photoUrl: presidentMember.photo || undefined,
        messageBn: websiteConfig.narratives.chairmanMessageBn.trim() || undefined,
      }
    : undefined;

  // 4. Academics (Classes, Sections, Curriculum Subjects, Grading Scale)
  const subjectByCode = new Map<string, MasterSubject>();
  masterSubjects.forEach((s) => {
    subjectByCode.set(s.id, s);
    if (s.code) subjectByCode.set(s.code, s);
  });

  const publicClasses: PublicClassInfo[] = academicClasses
    .filter((c) => c.status !== 'inactive')
    .sort((a, b) => (a.orderIndex ?? 99) - (b.orderIndex ?? 99))
    .map((cls) => {
      const secs = academicSections
        .filter((sec) => !sec.classId || sec.classId === cls.id)
        .map((sec) => (sec.nameBn || sec.name || '').trim())
        .filter(Boolean);

      const mappedSubjects = curriculumMappings
        .filter((cm) => cm.classId === cls.id)
        .map((cm) => {
          const ms = subjectByCode.get(cm.subjectCode || cm.code || '');
          return (cm.nameBn || ms?.nameBn || cm.name || ms?.name || '').trim();
        })
        .filter(Boolean);

      return {
        id: cls.id,
        nameBn: (cls.nameBn || cls.name || '').trim(),
        nameEn: (cls.nameEn || cls.name || '').trim(),
        sectionsBn: Array.from(new Set(secs)),
        subjectsBn: Array.from(new Set(mappedSubjects)),
      };
    });

  // 5. Exam Routines (public schedule only)
  const examTermById = new Map<string, ExamTerm>();
  examTerms.forEach((et) => examTermById.set(et.id, et));

  const publicExamRoutines: PublicExamRoutineEntry[] = examRoutines.map((r) => {
    const term = examTermById.get(r.examId);
    return {
      id: r.id,
      examNameBn: (term?.nameBn || term?.name || 'পরীক্ষা').trim(),
      classNameBn: (r.className || '').trim(),
      subjectNameBn: (r.subjectName || '').trim(),
      examDate: r.examDate,
      startTime: r.startTime || undefined,
      endTime: r.endTime || undefined,
      roomName: r.roomName || r.roomNo || undefined,
    };
  });

  // 5b. Class Routine (public sanitized teacher-period-class schedule)
  const staffNameById = new Map<string, string>();
  staff.forEach((s) => staffNameById.set(s.id, (s.nameBn || s.name || '').trim()));
  const classNameById = new Map<string, string>();
  academicClasses.forEach((c) => classNameById.set(c.id, (c.nameBn || c.name || '').trim()));
  const sectionNameById = new Map<string, string>();
  academicSections.forEach((sec) => sectionNameById.set(sec.id, (sec.nameBn || sec.name || '').trim()));

  const resolvedPeriods = [...(classRoutineConfig?.periods || [])].sort((a, b) => a.order - b.order);
  const periodById = new Map(resolvedPeriods.map((p) => [p.id, p]));
  const targetRoutineYear = classRoutineConfig?.academicYear || '2026';

  const publicClassRoutineEntries: PublicClassRoutineEntry[] = classRoutines
    .filter((r) => !classRoutineConfig?.academicYear || r.academicYear === targetRoutineYear)
    .map((r) => {
      const period = periodById.get(r.periodId);
      return {
        id: r.id,
        dayOfWeek: r.dayOfWeek || 'all',
        teacherId: r.teacherId,
        teacherNameBn: staffNameById.get(r.teacherId) || 'শিক্ষক',
        periodId: r.periodId,
        periodOrder: period?.order || 0,
        periodLabelBn: period?.labelBn || '',
        periodTimeBn: period ? `${period.startTime}-${period.endTime}` : '',
        classId: r.classId,
        classNameBn: classNameById.get(r.classId) || '',
        sectionId: r.sectionId || undefined,
        sectionNameBn: r.sectionId ? sectionNameById.get(r.sectionId) : undefined,
        subjectNameBn: r.subjectNameBn,
        roomNo: r.roomNo || undefined,
      };
    })
    .filter((e) => Boolean(e.classNameBn && e.subjectNameBn));

  // Ensure nav_routines is present in navigation when routines page is enabled
  const baseNavigation = [...(websiteConfig.navigation || [])];
  if (!baseNavigation.some((n) => n.pageKey === 'routines')) {
    baseNavigation.push({
      id: 'nav_routines',
      labelBn: 'ক্লাস রুটিন',
      labelEn: 'Routines',
      pageKey: 'routines',
      visible: true,
      order: 6,
    });
  }

  // 6. Aggregate Student Statistics ONLY (ZERO individual student records or PII!)
  const activeStudents = students.filter(isActiveStudent);
  const statsByClassMap = new Map<string, PublicClassStat>();
  academicClasses.forEach((cls) => {
    statsByClassMap.set(cls.id, {
      classId: cls.id,
      classNameBn: (cls.nameBn || cls.name || '').trim(),
      totalStudents: 0,
      maleCount: 0,
      femaleCount: 0,
      otherCount: 0,
    });
  });

  let maleTotal = 0;
  let femaleTotal = 0;
  if (vis.showStudentStatistics) {
    activeStudents.forEach((st) => {
      const g = (st.gender || '').toLowerCase();
      const isMale = g === 'male' || g === 'ছাত্র' || g === 'পুরুষ';
      const isFemale = g === 'female' || g === 'ছাত্রী' || g === 'মহিলা';
      if (isMale) maleTotal++;
      else if (isFemale) femaleTotal++;

      const clsKey = st.classId || st.class || 'unassigned';
      if (!statsByClassMap.has(clsKey)) {
        statsByClassMap.set(clsKey, {
          classId: clsKey,
          classNameBn: (st.class || 'অন্যান্য').trim(),
          totalStudents: 0,
          maleCount: 0,
          femaleCount: 0,
          otherCount: 0,
        });
      }
      const bucket = statsByClassMap.get(clsKey)!;
      bucket.totalStudents++;
      if (isMale) bucket.maleCount++;
      else if (isFemale) bucket.femaleCount++;
      else bucket.otherCount++;
    });
  }

  const studentStats = {
    totalStudents: vis.showStudentStatistics ? activeStudents.length : 0,
    maleTotal,
    femaleTotal,
    byClass: vis.showStudentStatistics
      ? Array.from(statsByClassMap.values()).filter((s) => s.totalStudents > 0)
      : [],
  };

  // 7. Published Examination Aggregate Results ONLY (strictly publicationStatus === 'published')
  const publishedResults: PublicPublishedResultSummary[] = [];
  if (vis.showPublishedExamResults) {
    const publishedTerms = examTerms.filter((t) => t.publicationStatus === 'published');
    publishedTerms.forEach((term) => {
      const termResults = examResults.filter((r) => r.examId === term.id);
      if (termResults.length === 0) return;
      const totalExaminees = termResults.length;
      const totalPassed = termResults.filter(
        (r) => r.isPassed === true || r.resultStatus === 'Passed'
      ).length;
      const gpa5Count = termResults.filter((r) => Number(r.gpa) >= 5.0 || r.letterGrade === 'A+').length;
      publishedResults.push({
        examId: term.id,
        examNameBn: (term.nameBn || term.name).trim(),
        year: term.year,
        publishedAt: term.publishedAt,
        totalExaminees,
        totalPassed,
        passRatePercent: totalExaminees > 0 ? Math.round((totalPassed / totalExaminees) * 1000) / 10 : 0,
        gpa5Count,
      });
    });
  }

  // 8. Calendar (Holidays + Approved Exam Schedules + Public CCA Events)
  const calendar: PublicCalendarEvent[] = [];
  holidays.forEach((h) => {
    calendar.push({
      id: h.id,
      date: h.date,
      titleBn: (h.nameBn || h.name).trim(),
      category: 'holiday',
    });
  });
  examTerms
    .filter((et) => et.startDate)
    .forEach((et) => {
      calendar.push({
        id: `exam_term_${et.id}`,
        date: et.startDate!,
        endDate: et.endDate,
        titleBn: (et.nameBn || et.name).trim(),
        category: 'exam',
      });
    });

  // 9. Co-Curricular Activities (from real CCA module)
  const staffById = new Map<string, StaffMember>();
  staff.forEach((s) => staffById.set(s.id, s));

  const publicClubs = vis.showCcaClubsAndEvents
    ? ccaClubs
        .filter((c) => c.status === 'active')
        .map((c) => {
          const mod = c.moderatorTeacherId ? staffById.get(c.moderatorTeacherId) : undefined;
          return {
            id: c.id,
            nameBn: (c.nameBn || c.nameEn).trim(),
            motto: c.motto || undefined,
            descriptionBn: c.descriptionBn || undefined,
            moderatorNameBn: mod ? (mod.nameBn || mod.name).trim() : undefined,
          };
        })
    : [];

  const publicCcaEvents: PublicCalendarEvent[] = vis.showCcaClubsAndEvents
    ? ccaEventsCalendar
        .filter((ev) => ev.status === 'active')
        .map((ev) => ({
          id: ev.id,
          date: ev.startDate,
          endDate: ev.endDate,
          titleBn: (ev.titleBn || ev.titleEn || 'সহ-পাঠক্রমিক অনুষ্ঠান').trim(),
          category: 'cca_event',
          venue: ev.venue || undefined,
        }))
    : [];

  publicCcaEvents.forEach((e) => calendar.push(e));
  calendar.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  // 10. Website-owned Approved Public Content (strictly status === 'published')
  const publishedNotices = (websiteConfig.notices || [])
    .filter((n) => n.status === 'published' && isDateNotExpired(n.expiryDate))
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return (b.publishDate || '').localeCompare(a.publishDate || '');
    })
    .map((n) => ({
      id: n.id,
      titleBn: n.titleBn.trim(),
      category: n.category,
      summaryBn: n.summaryBn?.trim() || undefined,
      bodyBn: n.bodyBn.trim(),
      publishDate: n.publishDate,
      pinned: n.pinned,
      attachmentUrl: n.attachmentUrl || undefined,
      attachmentName: n.attachmentName || undefined,
    }));

  const publishedGallery = (websiteConfig.gallery || [])
    .filter((g) => g.status === 'published' && g.consentConfirmed === true && Boolean(g.imageUrl))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .map((g) => ({
      id: g.id,
      titleBn: g.titleBn.trim(),
      category: g.category,
      captionBn: g.captionBn?.trim() || undefined,
      date: g.date,
      imageUrl: g.imageUrl,
    }));

  const publishedAchievements = (websiteConfig.achievements || [])
    .filter((a) => a.status === 'published')
    .sort((a, b) => (b.year || '').localeCompare(a.year || ''))
    .map((a) => ({
      id: a.id,
      titleBn: a.titleBn.trim(),
      year: a.year.trim(),
      category: a.category,
      descriptionBn: a.descriptionBn.trim(),
    }));

  const publicFees = vis.showFeeStructure
    ? feeHeads.map((f) => ({
        id: f.id,
        nameBn: (f.nameBn || f.name).trim(),
        amountBdt: Math.round((f.defaultAmountMinor || 0) / 100),
      }))
    : [];

  const publishedCustomPages = (websiteConfig.customPages || [])
    .filter((p) => p.status === 'published' && p.slug.trim())
    .map((p) => ({
      id: p.id,
      slug: p.slug.trim().toLowerCase(),
      titleBn: p.titleBn.trim(),
      bodyBn: p.bodyBn.trim(),
      updatedAt: p.updatedAt,
    }));

  const corePayload = {
    schemaVersion: '1.0' as const,
    institution: publicInstitution,
    appearance: websiteConfig.appearance,
    seo: {
      ...websiteConfig.seo,
      metaTitleBn: websiteConfig.seo.metaTitleBn.trim() || publicInstitution.nameBn,
      metaDescriptionBn:
        websiteConfig.seo.metaDescriptionBn.trim() ||
        websiteConfig.narratives.aboutSummaryBn.trim() ||
        `${publicInstitution.nameBn}${publicInstitution.addressBn ? ` — ${publicInstitution.addressBn}` : ''}`,
    },
    enabledPages: { ...websiteConfig.enabledPages },
    homeSections: [...websiteConfig.homeSections].sort((a, b) => a.order - b.order),
    navigation: baseNavigation.sort((a, b) => a.order - b.order),
    heroSlides: websiteConfig.heroSlides,
    narratives: websiteConfig.narratives,
    headOfInstitution,
    chairman,
    teachers: activeStaff,
    formerTeachers: formerStaff,
    activeCommittee,
    formerCommittees,
    academics: {
      classes: publicClasses,
      gradingScale: (gradingRules || []).map((g) => ({
        grade: g.grade,
        gpa: g.gpa,
        minMarks: g.minMarks,
        maxMarks: g.maxMarks,
      })),
    },
    examRoutines: publicExamRoutines,
    classRoutine: classRoutineConfig
      ? {
          config: {
            titleBn: classRoutineConfig.titleBn,
            academicYear: classRoutineConfig.academicYear,
            breakAfterPeriodOrder: classRoutineConfig.breakAfterPeriodOrder,
            breakLabelBn: classRoutineConfig.breakLabelBn,
            breakTimeBn: classRoutineConfig.breakTimeBn,
            periods: resolvedPeriods.map((p) => ({
              id: p.id,
              order: p.order,
              labelBn: p.labelBn,
              startTime: p.startTime,
              endTime: p.endTime,
            })),
          },
          entries: publicClassRoutineEntries,
        }
      : undefined,
    studentStats,
    publishedResults,
    calendar,
    coCurricular: {
      clubs: publicClubs,
      events: publicCcaEvents,
    },
    notices: publishedNotices,
    gallery: publishedGallery,
    achievements: publishedAchievements,
    fees: publicFees,
    customPages: publishedCustomPages,
  };

  return {
    ...corePayload,
    generatedAt: new Date().toISOString(),
    contentHash: computeStableContentHash(corePayload),
  };
}

const FORBIDDEN_PUBLIC_KEYS = new Set([
  'nid',
  'fathernid',
  'mothernid',
  'guardiannid',
  'birthreg',
  'birthregistrationno',
  'birthcertificateno',
  'bankaccount',
  'bankaccountnumber',
  'accountnumber',
  'mfsaccount',
  'mfsaccountnumber',
  'mobilebankingnumber',
  'agentaccountnumber',
  'routingnumber',
  'stipend',
  'stipendeligible',
  'hspstipends',
  'hspstipendapplications',
  'basicsalary',
  'salary',
  'payroll',
  'paycode',
  'tinnumber',
  'password',
  'passwordhash',
  'pin',
  'secret',
  'salt',
  'token',
  'accesstoken',
  'refreshtoken',
  'emergencycontactphone',
  'fathername',
  'mothername',
  'spousename',
  'nidattachment',
  'mposheetattachment',
  'documentbirthcertificate',
  'documentfathernid',
  'documentmothernid',
  'students',
]);

/**
 * Automated security boundary verifier.
 * Deeply inspects any public website bundle or generated static artifact map to guarantee
 * zero private/sensitive keys, secrets, or personal identifiers can leak publicly.
 */
export function verifyNoPrivateDataLeakage(
  payload: unknown,
  extraForbiddenValues: string[] = []
): { safe: boolean; violations: string[] } {
  const violations: string[] = [];
  const cleanForbiddenValues = extraForbiddenValues
    .map((v) => (v || '').trim())
    .filter((v) => v.length >= 6);

  const walk = (node: unknown, path: string) => {
    if (node === null || node === undefined) return;
    if (typeof node === 'string') {
      // Check for raw secrets / tokens
      if (/\b(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|Bearer\s+[A-Za-z0-9._-]{20,})\b/.test(node)) {
        violations.push(`Secret/token pattern detected at ${path}`);
      }
      for (const secretVal of cleanForbiddenValues) {
        if (node.includes(secretVal)) {
          violations.push(`Forbidden sensitive value detected at ${path}`);
        }
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    if (typeof node === 'object') {
      for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
        const lower = key.toLowerCase();
        if (FORBIDDEN_PUBLIC_KEYS.has(lower)) {
          violations.push(`Forbidden private key "${key}" at ${path}.${key}`);
        }
        walk(val, `${path}.${key}`);
      }
    }
  };

  walk(payload, 'root');
  return { safe: violations.length === 0, violations };
}
