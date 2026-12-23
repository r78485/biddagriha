import {
  Student,
  StaffMember,
  AcademicClass,
  AcademicSection,
  AcademicGroup,
  AcademicSession,
  AdmissionYearItem,
  ExamResult,
  IssuedTestimonial,
  FinancialTransaction,
  FollowupCampaign,
  FollowupTeam,
  FollowupAssignment,
  FollowupVisit,
  CurriculumDefinition,
  CurriculumSubjectMapping,
  MasterSubject,
  ExamRoutineItem,
  ClassTeacherAssignment,
  SubjectTeacherAssignment,
  PayrollMonthlySheet,
  StudentEnrollmentRecord,
  CcaItemMaster,
  CcaClub,
  CcaClubMember,
  CcaEventCalendar,
  CcaCompetitionGroup,
  CcaEventItemConfig,
  CcaTeamEntry,
  CcaEventParticipant,
  CcaJudgeScore,
  CcaDailyAssemblyLog,
  CcaJerseyAssignment,
  HspStipendApplication,
  HspEvidenceAttachment,
  TransferApplication,
  TransferCertificateRecord,
  TransferDeliveryRecord,
  DocumentSequenceCounter,
  User,
} from './index';
import { AuditLogEntry } from '../security/auditLog';

export type BackupMergePolicy = 'replace' | 'merge_keep_current' | 'merge_overwrite';

export interface BackupManifest {
  encryptionEnabled?: boolean;
  manifestVersion: number;
  appVersion: string;
  schemaVersion: number;
  createdAtUTC: string;
  sourceEngine?: 'DESKTOP_SQLITE_HYBRID' | 'BROWSER_INDEXEDDB';
  institutionIdentifier: string;
  institutionName: string;
  institutionNameEn?: string;
  tableCounts: Record<string, number>;
  mediaFileCount?: number;
  mediaTotalBytes?: number;
  totalRecords: number;
  checksumSha256: string;
  snapshotMarker: {
    snapshotId: string;
    timestampUTC: string;
    isConsistent: boolean;
  };
  encryptionMetadata: {
    algorithm: 'AES-256-GCM';
    kdf: 'PBKDF2-SHA-256';
    iterations: number;
    saltHex: string;
    ivHex: string;
    tagLengthBits: number;
  };
  featureFlags: {
    hasFinance: boolean;
    hasFollowup: boolean;
    hasTestimonials: boolean;
    hasAuthUsers: boolean;
    hasMedia?: boolean;
    hasCca?: boolean;
    hasStipends?: boolean;
    hasWithdrawals?: boolean;
  };
  verification: {
    isVerified: boolean;
    verifiedAtUTC: string;
    verifiedChecksumMatch: boolean;
  };
}

export interface BackupAuthUserRecord extends Omit<User, 'password' | 'passHash' | 'salt'> {
  passHash?: string;
  salt?: string;
  mustChangePassword?: boolean;
}

export interface BackupAuthData {
  isOnboarded: boolean;
  adminUser?: string;
  adminPassHash?: string;
  adminSalt?: string;
  recoveryPinHash?: string;
  recoveryPinSalt?: string;
  users: BackupAuthUserRecord[];
}

export interface BackupDocumentRecord {
  id: string;
  ownerType?: string;
  ownerId?: string;
  mimeType: string;
  byteSize: number;
  sha256?: string;
  storageKey: string;
  source?: string;
  createdAt?: string;
  version?: number;
  status?: string;
}

export interface BackupPayload {
  students: Student[];
  staff: StaffMember[];
  academicClasses: AcademicClass[];
  academicSections: AcademicSection[];
  academicGroups: AcademicGroup[];
  academicSessions: AcademicSession[];
  admissionYears?: AdmissionYearItem[];
  enrollments?: StudentEnrollmentRecord[];
  examResults: ExamResult[];
  issuedTestimonials: IssuedTestimonial[];
  financialTransactions: FinancialTransaction[];
  accounts?: any[];
  fiscalPeriods?: any[];
  feeHeads?: any[];
  invoices?: any[];
  invoiceLines?: any[];
  receipts?: any[];
  receiptAllocations?: any[];
  journals?: any[];
  journalLines?: any[];
  concessions?: any[];
  refunds?: any[];
  followupCampaigns: FollowupCampaign[];
  followupTeams: FollowupTeam[];
  followupAssignments: FollowupAssignment[];
  followupVisits: FollowupVisit[];
  studentAttendance?: any[];
  guardians?: any[];
  student_guardians?: any[];
  staffAttendance?: any[];
  employmentTerms?: any[];
  holidays?: any[];
  leaveEntitlements?: any[];
  leaveRequests?: any[];
  payPolicies?: any[];
  payrollRuns?: any[];
  payrollSlips?: any[];
  payrollDisbursements?: any[];
  curriculums: CurriculumDefinition[];
  curriculumMappings: CurriculumSubjectMapping[];
  masterSubjects: MasterSubject[];
  examRoutines: ExamRoutineItem[];
  classTeacherAssignments: ClassTeacherAssignment[];
  subjectTeacherAssignments: SubjectTeacherAssignment[];
  payrollMonthlySheets: PayrollMonthlySheet[];
  ccaItemsMaster?: CcaItemMaster[];
  ccaClubs?: CcaClub[];
  ccaClubMembers?: CcaClubMember[];
  ccaEventsCalendar?: CcaEventCalendar[];
  ccaCompetitionGroups?: CcaCompetitionGroup[];
  ccaEventItems?: CcaEventItemConfig[];
  ccaTeamEntries?: CcaTeamEntry[];
  ccaEventParticipants?: CcaEventParticipant[];
  ccaJudgeScores?: CcaJudgeScore[];
  ccaDailyAssemblyLogs?: CcaDailyAssemblyLog[];
  ccaJerseyAssignments?: CcaJerseyAssignment[];
  hspStipendApplications?: HspStipendApplication[];
  hspStipendEvidences?: HspEvidenceAttachment[];
  tcApplications?: TransferApplication[];
  transferCertificates?: TransferCertificateRecord[];
  transferDeliveries?: TransferDeliveryRecord[];
  documentSequences?: DocumentSequenceCounter[];
  promotionBatches?: any[];
  internalTransfers?: any[];
  disciplineRecords?: any[];
  alumniRecords?: any[];
  hostelBuildings?: any[];
  hostelRooms?: any[];
  hostelAllocations?: any[];
  examOperationRecords?: any[];
  documents?: BackupDocumentRecord[];
  mediaFiles?: Record<string, string>;
  communicationDrafts: any[];
  quarantineRecords: any[];
  settings: Record<string, any>;
  moduleLocalSettings?: {
    scholarshipFormSettings?: any;
    withdrawalSettings?: any;
    publicWebsiteSnapshot?: any;
    testimonialExams?: any;
  };
  authData: BackupAuthData;
  auditEvents: AuditLogEntry[];
  [domain: string]: any;
}

export interface EncryptedBackupEnvelope {
  magic: 'BIDDALOK_ENCRYPTED_BACKUP_V5';
  manifest: BackupManifest;
  encryptedData: string; // base64 of AES-256-GCM ciphertext + tag
}

export interface BackupEnvelopeInspection {
  format: 'v5_encrypted' | 'legacy_xor' | 'legacy_json' | 'invalid';
  requiresPassword: boolean;
  isValidEnvelope: boolean;
  manifest?: BackupManifest;
  error?: string;
}

export interface DomainConflictDetail {
  incoming: number;
  existing: number;
  overlappingIds: number;
  newRecords: number;
}

export interface ConflictSummary {
  overwriteCount: number;
  skipCount: number;
  mergeCount: number;
  newRecordCount?: number;
  incomingTotalRecords?: number;
  existingTotalRecords?: number;
  domainBreakdown?: Record<string, DomainConflictDetail>;
}

export interface DryRunValidationResult {
  isValid: boolean;
  isCompatible?: boolean;
  isLegacy?: boolean;
  requiresPassword?: boolean;
  errors?: string[];
  manifest?: BackupManifest;
  conflictSummary?: ConflictSummary;
  parsedPayload?: BackupPayload;
}

export interface RestoreOptions {
  mergePolicy: BackupMergePolicy;
  createEmergencyBackupFirst?: boolean;
  emergencyBackupPassword?: string;
  restoreAuthCredentials?: boolean;
  freshInstallAdminCredentials?: {
    username: string;
    password: string;
  };
}

export interface RestoreResult {
  success: boolean;
  error?: string;
  mode?: BackupMergePolicy;
  restoredCount?: number;
  insertedCount?: number;
  updatedCount?: number;
  skippedCount?: number;
  mediaRestoredCount?: number;
  restoredCounts?: Record<string, number>;
  safetySnapshotId?: string;
  restoredAdminUsername?: string;
}

export interface SafetySnapshotMeta {
  id: string;
  reason: 'PRE_RESTORE' | 'PRE_RESET' | 'MANUAL_CHECKPOINT';
  createdAtUTC: string;
  institutionName: string;
  institutionIdentifier: string;
  totalRecords: number;
  mediaCount: number;
  appVersion: string;
}

export interface BackupHistoryEntry {
  id: string;
  createdAtUTC: string;
  fileName: string;
  institutionName: string;
  institutionIdentifier: string;
  totalRecords: number;
  mediaFileCount: number;
  checksumPrefix: string;
  byteSize: number;
}
