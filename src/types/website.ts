/**
 * Normalized Website Management & Public Publication Types for Biddalok.
 * Operational entities (Institution, Staff, Committee, Classes, Exams, CCA, Fees)
 * remain strictly in their authoritative ERP stores; only website-specific content,
 * presentation settings, publication metadata, and sanitized public projections live here.
 */

export type WebsitePageKey =
  | 'home'
  | 'about'
  | 'messages'
  | 'committee'
  | 'teachers'
  | 'academics'
  | 'routines'
  | 'notices'
  | 'results'
  | 'admission'
  | 'calendar'
  | 'activities'
  | 'gallery'
  | 'achievements'
  | 'contact'
  | 'privacy'
  | 'accessibility';

export type WebsiteHomeSectionKey =
  | 'notice_ticker'
  | 'hero'
  | 'stats'
  | 'messages'
  | 'notices_preview'
  | 'teachers_preview'
  | 'activities_preview'
  | 'achievements_preview'
  | 'gallery_preview'
  | 'contact_banner';

export type WebsitePublicationStatus = 'draft' | 'published' | 'unpublished';

export interface WebsiteNotice {
  id: string;
  titleBn: string;
  titleEn?: string;
  category: 'general' | 'exam' | 'admission' | 'holiday' | 'scholarship' | 'administrative';
  summaryBn?: string;
  bodyBn: string;
  publishDate: string; // YYYY-MM-DD
  expiryDate?: string; // YYYY-MM-DD
  pinned?: boolean;
  attachmentUrl?: string;
  attachmentName?: string;
  status: WebsitePublicationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface WebsiteGalleryItem {
  id: string;
  titleBn: string;
  category: 'campus' | 'academic' | 'sports' | 'cultural' | 'national_days';
  captionBn?: string;
  date: string;
  imageUrl: string;
  /** Explicit consent confirmation required before publishing any photo publicly */
  consentConfirmed: boolean;
  status: WebsitePublicationStatus;
  createdAt: string;
}

export interface WebsiteAchievementItem {
  id: string;
  titleBn: string;
  year: string;
  category: 'academic' | 'sports' | 'cultural' | 'institutional';
  descriptionBn: string;
  status: WebsitePublicationStatus;
  createdAt: string;
}

export interface WebsiteCustomPage {
  id: string;
  slug: string;
  titleBn: string;
  titleEn?: string;
  bodyBn: string;
  status: WebsitePublicationStatus;
  updatedAt: string;
}

export interface WebsiteHeroSlide {
  id: string;
  titleBn: string;
  subtitleBn?: string;
  imageUrl?: string;
  ctaLabelBn?: string;
  ctaPage?: WebsitePageKey;
}

export interface WebsiteNavigationItem {
  id: string;
  labelBn: string;
  labelEn: string;
  pageKey: WebsitePageKey;
  visible: boolean;
  order: number;
}

export interface WebsiteHomeSectionConfig {
  key: WebsiteHomeSectionKey;
  visible: boolean;
  order: number;
}

export interface WebsiteAppearanceConfig {
  primaryColor: string;
  accentColor: string;
  bengaliFont: 'Noto Serif Bengali' | 'Hind Siliguri' | 'Kalpurush' | 'SolaimanLipi';
  headerStyle: 'institutional' | 'compact';
  showEiinInHeader: boolean;
  showAddressInHeader: boolean;
  showNoticeTicker: boolean;
  footerNoteBn: string;
}

export interface WebsiteSeoConfig {
  siteUrl: string;
  metaTitleBn: string;
  metaDescriptionBn: string;
  ogImageUrl: string;
  robotsAllowIndex: boolean;
  languageCode: 'bn-BD';
}

export interface WebsiteNarrativesConfig {
  taglineBn: string;
  aboutSummaryBn: string;
  historyBn: string;
  missionBn: string;
  visionBn: string;
  headMessageBn: string;
  chairmanMessageBn: string;
  admissionCircularBn: string;
  admissionSeatInfoBn: string;
  contactHoursBn: string;
  mapEmbedUrl: string;
  socialFacebookUrl: string;
  socialFacebookGroupUrl?: string;
  socialYoutubeUrl: string;
  privacyPolicyBn: string;
  accessibilityStatementBn: string;
}

export interface WebsiteEntityVisibilityConfig {
  /** Staff IDs whose professional contact (mobile/email) is explicitly approved for public display */
  publishStaffContactIds: string[];
  /** Committee Member IDs whose contact is explicitly approved for public display */
  publishCommitteeContactIds: string[];
  showFormerTeachers: boolean;
  showFormerCommittees: boolean;
  showStudentStatistics: boolean;
  showPublishedExamResults: boolean;
  showCcaClubsAndEvents: boolean;
  showFeeStructure: boolean;
}

export interface WebsiteGithubDeployConfig {
  repoOwner: string;
  repoName: string;
  branch: string;
  customDomain: string;
  cloudflareProjectName: string;
  lastDeployedAt?: string;
  lastCommitSha?: string;
  lastCommitUrl?: string;
  lastDeployedHash?: string;
}

export interface WebsitePublicationSnapshot {
  id: string;
  version: number;
  publishedAt: string;
  publishedByName: string;
  contentHash: string;
  bundle: PublicWebsiteBundle;
}

export interface WebsiteConfig {
  publicationStatus: WebsitePublicationStatus;
  lastPublishedAt?: string;
  lastPublishedHash?: string;
  lastPublishedBy?: string;
  appearance: WebsiteAppearanceConfig;
  seo: WebsiteSeoConfig;
  enabledPages: Record<WebsitePageKey, boolean>;
  homeSections: WebsiteHomeSectionConfig[];
  navigation: WebsiteNavigationItem[];
  heroSlides: WebsiteHeroSlide[];
  narratives: WebsiteNarrativesConfig;
  entityVisibility: WebsiteEntityVisibilityConfig;
  notices: WebsiteNotice[];
  gallery: WebsiteGalleryItem[];
  achievements: WebsiteAchievementItem[];
  customPages: WebsiteCustomPage[];
  snapshots: WebsitePublicationSnapshot[];
  githubDeploy: WebsiteGithubDeployConfig;
  updatedAt: string;
}

/**
 * STRICT PUBLIC DATA BOUNDARY (DENY BY DEFAULT)
 * Only fields explicitly listed in PublicWebsiteBundle may ever enter
 * public pages, static builds, GitHub commits, or public APIs.
 */
export interface PublicInstitutionProfile {
  name: string;
  nameBn: string;
  eiin?: string;
  mpoCode?: string;
  schoolCode?: string;
  established?: string;
  board?: string;
  addressBn: string;
  addressEn: string;
  officialPhone?: string;
  officialEmail?: string;
  officialWebsite?: string;
  logoUrl?: string;
}

export interface PublicStaffMember {
  id: string;
  nameBn: string;
  nameEn: string;
  staffType: 'teaching' | 'non_teaching';
  designationBn: string;
  departmentOrSubject?: string;
  qualificationSummary?: string;
  joiningDate?: string;
  status: 'active' | 'former';
  photoUrl?: string;
  publicContactPhone?: string;
  publicContactEmail?: string;
}

export interface PublicCommitteeMember {
  id: string;
  nameBn: string;
  roleLabelBn: string;
  designation?: string;
  profession?: string;
  joiningDate?: string;
  photoUrl?: string;
  publicContactPhone?: string;
}

export interface PublicCommitteeTerm {
  id: string;
  titleBn: string;
  year?: string;
  startDate?: string;
  endDate?: string;
  status: 'active' | 'former';
  members: PublicCommitteeMember[];
}

export interface PublicClassInfo {
  id: string;
  nameBn: string;
  nameEn: string;
  sectionsBn: string[];
  subjectsBn: string[];
}

export interface PublicClassStat {
  classId: string;
  classNameBn: string;
  totalStudents: number;
  maleCount: number;
  femaleCount: number;
  otherCount: number;
}

export interface PublicExamRoutineEntry {
  id: string;
  examNameBn: string;
  classNameBn: string;
  subjectNameBn: string;
  examDate: string;
  startTime?: string;
  endTime?: string;
  roomName?: string;
}

export interface PublicClassRoutinePeriod {
  id: string;
  order: number;
  labelBn: string;
  startTime: string;
  endTime: string;
}

export interface PublicClassRoutineConfig {
  titleBn: string;
  academicYear: string;
  breakAfterPeriodOrder: number;
  breakLabelBn: string;
  breakTimeBn: string;
  periods: PublicClassRoutinePeriod[];
}

export interface PublicClassRoutineEntry {
  id: string;
  dayOfWeek: 'all' | 'saturday' | 'sunday' | 'monday' | 'tuesday' | 'wednesday' | 'thursday';
  teacherId: string;
  teacherNameBn: string;
  periodId: string;
  periodOrder: number;
  periodLabelBn: string;
  periodTimeBn: string;
  classId: string;
  classNameBn: string;
  sectionId?: string;
  sectionNameBn?: string;
  subjectNameBn: string;
  roomNo?: string;
}

export interface PublicPublishedResultSummary {
  examId: string;
  examNameBn: string;
  year: string;
  publishedAt?: string;
  totalExaminees: number;
  totalPassed: number;
  passRatePercent: number;
  gpa5Count: number;
}

export interface PublicCalendarEvent {
  id: string;
  date: string;
  endDate?: string;
  titleBn: string;
  category: 'holiday' | 'exam' | 'cca_event';
  venue?: string;
}

export interface PublicCcaClub {
  id: string;
  nameBn: string;
  motto?: string;
  descriptionBn?: string;
  moderatorNameBn?: string;
}

export interface PublicFeeHead {
  id: string;
  nameBn: string;
  amountBdt: number;
}

export interface PublicWebsiteBundle {
  schemaVersion: '1.0';
  generatedAt: string;
  contentHash: string;
  institution: PublicInstitutionProfile;
  appearance: WebsiteAppearanceConfig;
  seo: WebsiteSeoConfig;
  enabledPages: Record<WebsitePageKey, boolean>;
  homeSections: WebsiteHomeSectionConfig[];
  navigation: WebsiteNavigationItem[];
  heroSlides: WebsiteHeroSlide[];
  narratives: WebsiteNarrativesConfig;
  headOfInstitution?: {
    nameBn: string;
    designationBn: string;
    photoUrl?: string;
    messageBn?: string;
  };
  chairman?: {
    nameBn: string;
    roleLabelBn: string;
    photoUrl?: string;
    messageBn?: string;
  };
  teachers: PublicStaffMember[];
  formerTeachers: PublicStaffMember[];
  activeCommittee?: PublicCommitteeTerm;
  formerCommittees: PublicCommitteeTerm[];
  academics: {
    classes: PublicClassInfo[];
    gradingScale: Array<{ grade: string; gpa: number; minMarks: number; maxMarks: number }>;
  };
  examRoutines: PublicExamRoutineEntry[];
  classRoutine?: {
    config: PublicClassRoutineConfig;
    entries: PublicClassRoutineEntry[];
  };
  studentStats: {
    totalStudents: number;
    maleTotal: number;
    femaleTotal: number;
    byClass: PublicClassStat[];
  };
  publishedResults: PublicPublishedResultSummary[];
  calendar: PublicCalendarEvent[];
  coCurricular: {
    clubs: PublicCcaClub[];
    events: PublicCalendarEvent[];
  };
  notices: Array<{
    id: string;
    titleBn: string;
    category: WebsiteNotice['category'];
    summaryBn?: string;
    bodyBn: string;
    publishDate: string;
    pinned?: boolean;
    attachmentUrl?: string;
    attachmentName?: string;
  }>;
  gallery: Array<{
    id: string;
    titleBn: string;
    category: WebsiteGalleryItem['category'];
    captionBn?: string;
    date: string;
    imageUrl: string;
  }>;
  achievements: Array<{
    id: string;
    titleBn: string;
    year: string;
    category: WebsiteAchievementItem['category'];
    descriptionBn: string;
  }>;
  fees: PublicFeeHead[];
  customPages: Array<{
    id: string;
    slug: string;
    titleBn: string;
    bodyBn: string;
    updatedAt: string;
  }>;
}
