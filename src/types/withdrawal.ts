/**
 * Normalized Domain Types for Student Withdrawal & Transfer Certificate (TC) Management.
 * Reuses authoritative Student, Enrollment, Guardian, Exam, Finance, HR, and Institution records.
 */

export type TransferApplicationSource = 'internal' | 'public_website';

export type TransferApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'correction_required'
  | 'approved'
  | 'rejected'
  | 'issued'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'revoked';

export type TransferApplicantRelation =
  | 'father'
  | 'mother'
  | 'guardian'
  | 'self'
  | 'authorized_representative';

export type TransferCopyType =
  | 'original'
  | 'office_copy'
  | 'reprint'
  | 'corrected'
  | 'revoked';

export type EffectiveWithdrawalPolicy = 'on_approval' | 'on_issuance' | 'on_delivery';

export type RegisterPaperSize = 'a4' | 'letter' | 'legal';

export interface WithdrawalReasonItem {
  id: string;
  labelBn: string;
  labelEn: string;
  narrativePhraseBn: string;
  showOnCertificateCheckbox: boolean;
  isSystem: boolean;
  isActive: boolean;
}

export interface WithdrawalModuleSettings {
  withdrawalReasons: WithdrawalReasonItem[];
  effectiveWithdrawalPolicy: EffectiveWithdrawalPolicy;
  allowApprovalWithOutstandingDues: boolean;
  tcNumberPrefix?: string;
  memoPrefix?: string;
  registerPaperSize: RegisterPaperSize;
  /** Optional public base URL for QR certificate verification; omitted when offline-only */
  publicVerificationBaseUrl?: string;
  /** Optional public submission endpoint URL when static site connects to a live backend */
  publicSubmissionEndpointUrl?: string;
  enablePublicOnlineApplication: boolean;
  /** Whether to include digital Headmaster signature image by default on TC if authorized */
  includeDigitalSignatureOnTc: boolean;
}

export type AcademicResolutionScenario =
  | 'promoted_with_merit'
  | 'promoted_without_merit'
  | 'mid_session_no_exam'
  | 'unsuccessful_exam'
  | 'incomplete_records'
  | 'terminal_class_passed';

export interface ResolvedAcademicAssessment {
  scenario: AcademicResolutionScenario;
  sessionId?: string;
  sessionName: string;
  classId?: string;
  classNameEn: string;
  classNameBn: string;
  sectionId?: string;
  sectionNameBn: string;
  groupId?: string;
  groupNameBn: string;
  classRoll: string;
  boardRegistrationNo: string;
  examTermId?: string;
  examNameBn?: string;
  examYear?: string;
  isResultFinalized: boolean;
  isPassed?: boolean;
  gpa?: string;
  letterGrade?: string;
  meritPosition?: number;
  promotedToClassId?: string;
  promotedToClassNameBn?: string;
  warningsBn: string[];
  narrativeBn: string;
  resolvedAt: string;
}

export type FinancialClearanceStatus =
  | 'verified_clear'
  | 'dues_outstanding'
  | 'incomplete_records'
  | 'manual_verified'
  | 'authorized_waiver';

export interface ResolvedFinancialClearance {
  status: FinancialClearanceStatus;
  hasLedgerEntries: boolean;
  hasLegacyTransactions: boolean;
  totalBilledMinor: number;
  totalPaidMinor: number;
  totalConcessionMinor: number;
  totalRefundedMinor: number;
  advanceMinor: number;
  netBalanceDueMinor: number;
  legacyIncomeTotalMinor: number;
  paidUpToDate?: string; // YYYY-MM-DD
  clearanceNote?: string;
  clearedByUserId?: string;
  clearedByName?: string;
  clearedAt?: string;
  resolvedAt: string;
}

export interface ResolvedHeadmasterInfo {
  staffId?: string;
  nameBn: string;
  nameEn: string;
  designationBn: string;
  designationEn: string;
  isActing: boolean;
  institutionNameBn: string;
  institutionAddressShortBn: string;
  signatureImageUrl?: string;
  source: 'staff_hr' | 'institution_settings' | 'delegated_override';
}

export interface TransferAuditEntry {
  id: string;
  timestamp: string;
  action: string;
  fromStatus?: string;
  toStatus?: string;
  actorUserId?: string;
  actorName: string;
  actorRole?: string;
  note?: string;
}

export interface TransferApplication {
  id: string;
  applicationNo: string;
  institutionId: string;
  studentId: string;
  enrollmentId?: string;
  academicSessionId: string;
  classId?: string;
  sectionId?: string;
  groupId?: string;
  source: TransferApplicationSource;
  publicIntakeRef?: string;
  applicationDate: string; // YYYY-MM-DD
  applicantName: string;
  applicantRelation: TransferApplicantRelation;
  applicantGuardianId?: string;
  applicantMobile: string;
  reasonId: string;
  reasonCustomNote?: string;
  destinationInstitution?: string;
  supportingDocIds: string[];
  selectedExamTermId?: string;
  status: TransferApplicationStatus;
  academicAssessment?: ResolvedAcademicAssessment;
  financialClearance?: ResolvedFinancialClearance;
  reviewNotes?: string;
  reviewerUserId?: string;
  reviewerName?: string;
  reviewedAt?: string;
  approverUserId?: string;
  approverName?: string;
  approvedAt?: string;
  decisionReason?: string;
  certificateId?: string;
  deliveryId?: string;
  withdrawalEffectiveAt?: string;
  withdrawalEffectiveEvent?: EffectiveWithdrawalPolicy;
  withdrawalReversedAt?: string;
  withdrawalReversalReason?: string;
  previousStudentStatus?: string;
  auditTrail: TransferAuditEntry[];
  createdByUserId?: string;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransferCertificateSnapshot {
  templateVersion: string;
  institution: {
    id: string;
    nameBn: string;
    nameEn: string;
    addressBn: string;
    shortLocationBn: string;
    establishedYear: string;
    eiin: string;
    schoolCode: string;
    mpoCode: string;
    website: string;
    email: string;
    mobile: string;
    logoUrl?: string;
  };
  student: {
    id: string;
    studentId: string;
    nameBn: string;
    nameEn: string;
    fatherNameBn: string;
    fatherNameEn: string;
    motherNameBn: string;
    motherNameEn: string;
    gender: string;
    dateOfBirth: string;
    dateOfBirthBn: string;
    presentAddress: {
      village: string;
      postOffice: string;
      upazila: string;
      district: string;
      formattedBn: string;
    };
    admissionYear?: string;
    classNameBn: string;
    classNameEn: string;
    sectionNameBn: string;
    groupNameBn: string;
    sessionName: string;
    classRoll: string;
    boardRegistrationNo: string;
    guardianMobile: string;
  };
  academic: ResolvedAcademicAssessment;
  financial: {
    status: FinancialClearanceStatus;
    paidUpToDate?: string;
    paidUpToDateBn?: string;
    statementBn: string;
    clearanceNote?: string;
  };
  withdrawal: {
    applicationNo: string;
    applicationDate: string;
    reasonId: string;
    reasonLabelBn: string;
    reasonNarrativeBn: string;
    checkboxReasons: Array<{
      id: string;
      labelBn: string;
      checked: boolean;
    }>;
  };
  signatory: ResolvedHeadmasterInfo;
  includeDigitalSignature: boolean;
}

export interface OfficialLetterRecord {
  id: string;
  memoNo: string;
  issueDate: string; // YYYY-MM-DD
  recipientTitleBn: string;
  recipientNameBn?: string;
  recipientInstitutionBn?: string;
  recipientAddressBn?: string;
  subjectBn: string;
  bodyParagraphsBn: string[];
  enclosuresBn: string[];
  snapshotHash: string;
  generatedAt: string;
  generatedByUserId?: string;
  generatedByName: string;
}

export interface TransferReprintEvent {
  id: string;
  copyType: TransferCopyType;
  reason: string;
  printedAt: string;
  actorUserId?: string;
  actorName: string;
}

export interface TransferCertificateRecord {
  id: string;
  applicationId: string;
  institutionId: string;
  studentId: string;
  enrollmentId?: string;
  tcNumber: string;
  memoNo: string;
  issueDate: string; // YYYY-MM-DD
  status: 'issued' | 'delivered' | 'revoked' | 'superseded';
  copyType: TransferCopyType;
  version: number;
  replacesCertificateId?: string;
  verificationToken: string;
  verificationUrl?: string;
  snapshotHash: string;
  templateVersion: string;
  snapshot: TransferCertificateSnapshot;
  officialLetter?: OfficialLetterRecord;
  issuedByUserId?: string;
  issuedByName: string;
  issuedAt: string;
  reprintHistory: TransferReprintEvent[];
  revokedAt?: string;
  revokedByUserId?: string;
  revokedByName?: string;
  revocationReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DistributionRegisterRowSnapshot {
  studentNameBn: string;
  fatherNameBn: string;
  motherNameBn: string;
  classSectionGroupBn: string;
  rollBn: string;
  dobBn: string;
  villageBn: string;
  postOfficeBn: string;
  upazilaDistrictBn: string;
  applicationDateBn: string;
  boardRegistrationNo: string;
  tcNumber: string;
  deliveryDateBn: string;
  contactMobile: string;
  academicSessionId: string;
  classId?: string;
  sectionId?: string;
  applicationNo: string;
  applicationDateIso: string;
  issueDateIso: string;
  deliveryDateIso: string;
}

export interface TransferDeliveryRecord {
  id: string;
  certificateId: string;
  applicationId: string;
  institutionId: string;
  studentId: string;
  deliveryDate: string; // YYYY-MM-DD
  deliveryMethod: 'physical_in_person' | 'authorized_representative';
  recipientName: string;
  recipientRelation: string;
  recipientMobile: string;
  recipientIdNote?: string;
  deliveringOfficerUserId?: string;
  deliveringOfficerName: string;
  acknowledgementNo: string;
  acknowledgementGeneratedAt?: string;
  signedReceiptDocumentId?: string;
  confirmationStatus: 'confirmed' | 'voided';
  remarks?: string;
  registerSnapshot: DistributionRegisterRowSnapshot;
  confirmedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentSequenceCounter {
  id: string;
  scopeKey: string;
  prefix: string;
  year: string;
  currentValue: number;
  updatedAt: string;
}

/**
 * Minimal, privacy-preserving public verification payload for QR / token lookup.
 * Strictly excludes DOB, private address, parent mobile, financials, NID, signatures, or notes.
 */
export interface PublicTcVerificationRecord {
  verificationToken: string;
  tcNumber: string;
  status: 'valid' | 'revoked' | 'superseded';
  issueDate: string;
  institutionNameBn: string;
  institutionEiin: string;
  studentNameBn: string;
  classNameBn: string;
  sessionName: string;
  revokedAt?: string;
}

/**
 * Privacy-safe public intake record submitted through Channel A (Public Website) when connected
 * to an authorized backend. Never exposes internal student database records.
 */
export interface PublicTcIntakeSubmission {
  id: string;
  trackingRef: string;
  submittedAt: string;
  studentNameInput: string;
  studentIdInput?: string;
  classInput: string;
  rollInput?: string;
  applicantName: string;
  applicantRelation: TransferApplicantRelation;
  applicantMobile: string;
  reasonId: string;
  reasonNote?: string;
  status: 'pending_verification' | 'imported' | 'rejected';
  linkedApplicationId?: string;
  linkedApplicationNo?: string;
  publicStatusMessageBn: string;
  updatedAt: string;
}
