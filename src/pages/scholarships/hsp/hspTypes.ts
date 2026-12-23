import {
  HspEvidenceType,
  HspMfsProviderValue,
  HspTemplateVersion,
} from './hspFormDefinition';
import { ParentNidStatus, ParentNidUnavailableReason } from '../../../types';

export type HspEntryMode = 'regular' | 'special';

export type HspAccountOwnerType = 'father' | 'mother' | 'student';

/**
 * Distinct payment service subtypes.
 * Note: 'general_banking' and 'school_banking' share the Page 2 box
 * "অনলাইন ব্যাংক একাউন্ট (জেনারেল ব্যাংকিং/স্কুল ব্যাংকিং)", while stored distinctly
 * so validation & ownership rules are enforced accurately.
 */
export type HspPaymentServiceType =
  | 'general_banking'
  | 'school_banking'
  | 'agent_banking'
  | 'mobile_banking';

export type HspGuardianSelectionType = 'father' | 'mother' | 'other';

export type HspOtherGuardianRelation =
  | 'brother'
  | 'sister'
  | 'paternal_grandfather'
  | 'paternal_grandmother'
  | 'maternal_grandfather'
  | 'maternal_grandmother';

export type HspWorkflowStatus = 'draft' | 'finalized';

export type HspCommitteeDecision = 'pending' | 'recommended' | 'not_recommended';

export type HspExternalPortalStatus =
  | 'not_submitted'
  | 'manually_marked_entered'
  | 'manually_marked_approved';

export interface HspPersonBlock {
  personId?: string; // Relational link to guardians.id when resolved from guardian table
  nameBn: string;
  nameEn: string;
  nid: string; // Preserves leading zeros; 10 or 17 digits
  nidStatus?: ParentNidStatus; // 'available' (default) | 'unavailable' (triggers HSP Special Entry)
  nidUnavailableReason?: ParentNidUnavailableReason | '';
  birthRegistrationNo?: string; // Optional 17-digit online birth registration when living/other parent lacks NID
  deathRegistrationNo?: string; // Optional online death registration number when parent is deceased
  dob: string; // YYYY-MM-DD
  mobile?: string; // Preserves leading zeros
  occupation?: string;
}

export interface HspAddressBlock {
  divisionId?: string;
  divisionBn: string;
  districtId?: string;
  districtBn: string;
  upazilaId?: string;
  upazilaBn: string;
  unionId?: string;
  unionOrPourashavaBn: string; // ইউনিয়ন/পৌরসভা/সিটি কর্পোরেশন
  wardNo: string;
  villageOrHouseBn: string; // গ্রাম/বাসার নম্বর
}

export interface HspPaymentDetails {
  accountOwner: HspAccountOwnerType | null;
  serviceType: HspPaymentServiceType | null;

  /**
   * Page 2 owner checkbox says "নিজ নামীয় স্কুল ব্যাংকিং হিসাব" whereas Page 5 Rule 3
   * permits student-owned Agent Banking. Keep owner & service separate and never put
   * an erroneous tick unless explicitly approved by institutional policy.
   */
  studentAgentOwnerTickPolicy?: 'leave_owner_box_blank' | 'tick_student_box';

  // Active online bank (general_banking / school_banking)
  bankId?: string;
  bankName: string;
  branchId?: string;
  branchName: string;
  routingNumber?: string; // 9 digits, leading zeros preserved
  accountHolderName: string;
  accountNumber: string; // 13–17 digits, leading zeros preserved

  // Active agent banking (agent_banking)
  agentBankId?: string;
  agentBankName: string;
  agentBranchName: string; // শাখার নাম (স্ব স্ব ব্যাংকের এজেন্ট ব্যাংকিং)
  agentAccountHolderName: string;
  agentAccountNumber: string; // 13–17 digits, leading zeros preserved

  // Active mobile banking (mobile_banking)
  mfsProvider: HspMfsProviderValue | '';
  mfsAccountNumber: string; // 11 digits, leading zeros preserved; NEVER auto-copied from contact mobile
  mfsAccountHolderName: string;
  simRegisteredWithGuardianNid: boolean;
  mfsOpenedWithGuardianNid: boolean;
  mfsOwnershipVerified: boolean; // Explicit confirmation; never auto-true from 11-digit length alone
  mfsOwnershipVerifiedAt?: string;
  mfsOwnershipVerifiedBy?: string;
}

export type HspYesNoAnswer = 'yes' | 'no' | null;

/**
 * All 30 family financial questions (Q1–Q30).
 * Empty (null / undefined) and 'no' are strictly distinct!
 */
export interface HspFamilyAnswers {
  q1_costBearer?: 'father' | 'mother' | 'other' | null;
  q2_parentsAlive?: 'both_alive' | 'only_mother' | 'only_father' | 'neither_alive' | null;
  q3_fatherEducation?: string | null;
  q4_motherEducation?: string | null;
  q5_studyingSiblings?: '1' | '2' | 'more_than_2' | 'none' | null;
  q6_otherStipend?: HspYesNoAnswer;
  q7_studentDisabilityCard?: HspYesNoAnswer;
  q8_studentChronicIllness?: HspYesNoAnswer;
  q9_guardianDisabilityCard?: HspYesNoAnswer;
  q10_guardianChronicIllness?: HspYesNoAnswer;
  q11_otherFamilyChronicIllness?: HspYesNoAnswer;
  q12_guardianOccupation?: 'job' | 'agriculture' | 'business' | 'other' | 'unemployed' | null;
  q13_guardianWorksAbroad?: HspYesNoAnswer;
  q14_incomeSourceLocation?: 'city' | 'village' | null;
  q15_annualIncome?: 'below_1_lac' | '1_to_2_lac' | '2_to_3_lac' | 'above_3_lac' | null;
  q16_earningMembers?: '1' | '2' | '3' | 'more_than_3' | null;
  q17_familyMembers?: '3' | '4' | '5' | '6' | null;
  q17_actualFamilyMembers?: number | null; // Stored faithfully when actual count is outside 3–6
  q18_institutionAreaType?: 'hilly' | 'haor' | 'char' | 'coastal' | 'plains' | null;
  q19_ethnicMinority?: HspYesNoAnswer;
  q19_ethnicGroupName?: string;
  q20_houseRooms?: '1' | '2' | '3' | 'more_than_3' | null;
  q21_houseType?: 'pucca' | 'semi_pucca' | 'tin' | 'kacha' | null;
  q22_toiletType?: 'pucca' | 'semi_pucca' | 'kacha' | null;
  q23_electronics?: string[] | null; // multi-select; 'none' is exclusive
  q24_drinkingWaterSource?: 'supply' | 'tubewell' | 'other' | null;
  q25_annualExpense?: 'below_1_lac' | '1_to_2_lac' | '2_to_3_lac' | 'above_3_lac' | null;
  q26_landAmount?: 'landless' | '1_to_5_decimal' | '6_to_10_decimal' | 'above_10_decimal' | null;
  q27_microLoan?: HspYesNoAnswer;
  q28_socialCards?: string[] | null; // multi-select; 'none' is exclusive
  q29_freedomFighterChild?: HspYesNoAnswer;
  q30_julyFighter?: HspYesNoAnswer;
  [key: string]: any;
}

export interface HspEvidenceAttachment {
  id: string;
  applicationId: string;
  institutionId: string;
  studentId: string;
  evidenceType: HspEvidenceType;
  labelBn: string;
  documentId: string; // Stored in DocumentService
  fileName: string;
  mimeType: string;
  byteSize: number;
  sha256?: string;
  uploadedAt: string;
  uploadedByUserId?: string;
}

export interface HspDecisionHistoryEntry {
  id: string;
  decision: HspCommitteeDecision;
  previousDecision: HspCommitteeDecision;
  remarks?: string;
  decidedByUserId: string;
  decidedByName: string;
  decidedByRole: string;
  decidedAt: string;
}

export interface HspCommitteeReview {
  decision: HspCommitteeDecision; // Starts 'pending' — both Page 4 boxes blank!
  presidentStaffId?: string;
  presidentNameBn: string;
  memberSourceType?: 'managing_committee' | 'sub_committee' | 'staff' | 'manual';
  memberCommitteeId?: string;
  memberRefId?: string;
  memberRoleLabelBn?: string;
  memberNameBn: string;
  memberSecretaryAssignmentId?: string;
  memberSecretaryStaffId?: string;
  memberSecretaryDesignationBn?: string;
  memberSecretaryNameBn: string;
  decidedAt?: string;
  decidedByUserId?: string;
  decidedByName?: string;
  remarks?: string;
  decisionHistory: HspDecisionHistoryEntry[];
}

export interface HspSourceConflict {
  id: string;
  fieldPath: string;
  fieldLabelBn: string;
  sourceALabelBn: string;
  sourceAValue: string;
  sourceBLabelBn: string;
  sourceBValue: string;
  resolvedChoice?: 'sourceA' | 'sourceB' | 'custom';
  resolvedValue?: string;
  shouldUpdateCanonicalSource?: boolean;
}

export interface HspStudentInfoBlock {
  nameBn: string;
  nameEn: string;
  birthRegistrationNo: string; // 17 digits, leading zeros preserved
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other' | '';
  birthPlace: string;
  nationalityProfileValue: string; // Actual profile value for mismatch alert
  nationalityPrintedBn: string; // 'বাংলাদেশী'
  nationalityMismatchConfirmed?: boolean;
  religion: string;
  occupationProfileValue: string;
  occupationPrintedBn: string; // 'শিক্ষার্থী'
  photoRef?: string; // Photo data URL / media key
  boardRegistrationNo: string;
  admissionSession: string; // ভর্তির শিক্ষাবর্ষ/সেশন — separate from current session!
  currentSessionId?: string;
  currentSessionName: string;
  currentClassId?: string;
  currentClassNameBn: string;
  currentGroupId?: string;
  currentGroupNameBn: string;
  currentSectionId?: string;
  currentSectionNameBn: string;
  currentRoll: string; // Leading zeros preserved
  enrollmentId?: string;
}

export interface HspInstitutionInfoBlock {
  institutionId: string;
  nameBn: string;
  eiin: string; // Leading zeros preserved
  divisionBn: string;
  districtBn: string;
  upazilaBn: string;
}

/**
 * Frozen immutable snapshot captured at finalization so historical PDF reprints
 * stay 100% faithful even if student/family/institution profiles change later.
 */
export interface HspFinalizedSnapshot {
  templateVersion: HspTemplateVersion;
  entryMode?: HspEntryMode;
  capturedAt: string;
  capturedByUserId?: string;
  capturedByName?: string;
  studentInfo: HspStudentInfoBlock;
  father: HspPersonBlock;
  mother: HspPersonBlock;
  guardianSelection: HspGuardianSelectionType;
  otherGuardianRelation?: HspOtherGuardianRelation | '';
  selectedGuardian: HspPersonBlock;
  payment: HspPaymentDetails;
  permanentAddress: HspAddressBlock;
  presentAddressSameAsPermanent: boolean;
  presentAddress: HspAddressBlock;
  institutionInfo: HspInstitutionInfoBlock;
  familyAnswers: HspFamilyAnswers;
  evidenceRefs: Array<{
    id: string;
    evidenceType: HspEvidenceType;
    labelBn: string;
    documentId: string;
    fileName: string;
    sha256?: string;
  }>;
}

export interface HspStipendApplication {
  id: string;
  institutionId: string;
  studentId: string;
  programCode: 'HSP_PMEAT';
  admissionSession: string; // Part of unique key: [institutionId+studentId+admissionSession]
  currentSessionId?: string;
  templateVersion: HspTemplateVersion;
  /** 'special' whenever father or mother NID is unavailable (PMEAT Special Entry workflow) */
  entryMode?: HspEntryMode;

  // Structured form data (editable while draft; snapshot frozen upon finalize)
  studentInfo: HspStudentInfoBlock;
  father: HspPersonBlock;
  mother: HspPersonBlock;
  guardianSelection: HspGuardianSelectionType | '';
  otherGuardianRelation?: HspOtherGuardianRelation | '';
  selectedGuardian: HspPersonBlock;
  payment: HspPaymentDetails;
  permanentAddress: HspAddressBlock;
  presentAddressSameAsPermanent: boolean;
  presentAddress: HspAddressBlock;
  institutionInfo: HspInstitutionInfoBlock;
  familyAnswers: HspFamilyAnswers;

  // Source discrepancy & review metadata
  unresolvedConflicts: HspSourceConflict[];

  // Workflow & Committee
  workflowStatus: HspWorkflowStatus; // 'draft' | 'finalized'
  finalizedAt?: string;
  finalizedByUserId?: string;
  finalizedByName?: string;
  finalizedSnapshot?: HspFinalizedSnapshot;

  committeeReview: HspCommitteeReview;
  /** External HSP-MIS status — NEVER automatically marked entered/approved from local actions */
  hspMisSyncStatus: HspExternalPortalStatus;
  hspMisStatusUpdatedAt?: string;
  hspMisStatusUpdatedBy?: string;

  // Offline Sync & Optimistic Concurrency
  revision: number;
  deviceId: string;
  createdAt: string;
  updatedAt: string;
  createdByUserId?: string;
  updatedByUserId?: string;
  migratedFromLegacyId?: string;
}

export interface HspSyncConflictError {
  code: 'SYNC_CONFLICT';
  applicationId: string;
  expectedRevision: number;
  actualRevision: number;
  remoteRecord: HspStipendApplication;
  localAttempt: HspStipendApplication;
}
