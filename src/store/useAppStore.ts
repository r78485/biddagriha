import { generateId } from '../utils/generateId';

async function bridgeToDoubleEntry(tx) {
  try {
    const periodId = 'fp_' + new Date().getFullYear();
    if (tx.type === 'expense') {
      const jrnId = generateId('jrn_');
      await db.journals.add({
        id: jrnId,
        voucherNo: tx.voucherNo || `JV-EXP-${Date.now()}`,
        date: tx.date,
        periodId: periodId,
        description: tx.title,
        type: 'manual',
        referenceId: tx.id,
        status: 'posted'
      });
      await db.journalLines.bulkAdd([
        { id: generateId('jrnl_'), journalId: jrnId, accountId: 'acc_general_expense', debitMinor: tx.amount * 100, creditMinor: 0 },
        { id: generateId('jrnl_'), journalId: jrnId, accountId: 'acc_cash', debitMinor: 0, creditMinor: tx.amount * 100 }
      ]);
    } else if (tx.type === 'income') {
      if (tx.studentId) {
        // Create invoice and receipt
        const amountMinor = tx.amount * 100;
        const invId = generateId('inv_');
        await db.invoices.add({
          id: invId,
          invoiceNo: `INV-BRG-${Date.now()}`,
          studentId: tx.studentId,
          date: tx.date,
          dueDate: tx.date,
          periodId: periodId,
          totalAmountMinor: amountMinor,
          status: 'posted'
        });
        await db.invoiceLines.add({ id: generateId('invl_'), invoiceId: invId, feeHeadId: 'fh_tuition', amountMinor });
        
        const recId = generateId('rec_');
        await db.receipts.add({
          id: recId,
          receiptNo: `REC-BRG-${Date.now()}`,
          studentId: tx.studentId,
          date: tx.date,
          amountMinor,
          paymentMethod: tx.paymentMethod || 'cash',
          accountId: 'acc_cash',
          status: 'posted'
        });
        await db.receiptAllocations.add({ id: generateId('reca_'), receiptId: recId, invoiceId: invId, amountMinor });

        // Journals
        const invJrnId = generateId('jrn_');
        await db.journals.add({ id: invJrnId, voucherNo: `JV-INV-${invId}`, date: tx.date, periodId, description: 'Bridge Invoice', type: 'invoice', referenceId: invId, status: 'posted' });
        await db.journalLines.bulkAdd([
          { id: generateId('jrnl_'), journalId: invJrnId, accountId: 'acc_ar', debitMinor: amountMinor, creditMinor: 0 },
          { id: generateId('jrnl_'), journalId: invJrnId, accountId: 'acc_tuition', debitMinor: 0, creditMinor: amountMinor }
        ]);

        const recJrnId = generateId('jrn_');
        await db.journals.add({ id: recJrnId, voucherNo: `JV-REC-${recId}`, date: tx.date, periodId, description: 'Bridge Receipt', type: 'receipt', referenceId: recId, status: 'posted' });
        await db.journalLines.bulkAdd([
          { id: generateId('jrnl_'), journalId: recJrnId, accountId: 'acc_cash', debitMinor: amountMinor, creditMinor: 0 },
          { id: generateId('jrnl_'), journalId: recJrnId, accountId: 'acc_ar', debitMinor: 0, creditMinor: amountMinor }
        ]);
      } else {
        const jrnId = generateId('jrn_');
        await db.journals.add({
          id: jrnId,
          voucherNo: tx.voucherNo || `JV-INC-${Date.now()}`,
          date: tx.date,
          periodId: periodId,
          description: tx.title,
          type: 'manual',
          referenceId: tx.id,
          status: 'posted'
        });
        await db.journalLines.bulkAdd([
          { id: generateId('jrnl_'), journalId: jrnId, accountId: 'acc_cash', debitMinor: tx.amount * 100, creditMinor: 0 },
          { id: generateId('jrnl_'), journalId: jrnId, accountId: 'acc_tuition', debitMinor: 0, creditMinor: tx.amount * 100 }
        ]);
      }
    }
  } catch (e) {
    console.error('Failed to bridge transaction to double-entry ledger:', e);
  }
}

import { create } from 'zustand';
import { DatabaseProvider } from '../db/DatabaseProvider';
import { assertPermission, isSecurityBypassEnabled } from '../security/guard';
import { recordAuditEvent } from '../security/auditLog';
import { useAuthStore } from './useAuthStore';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Institution, Language, Student, AcademicSession, AdmissionYearItem, AcademicClass, AcademicGroup, AcademicSection, StaffMember, TestimonialSettings, AttestationSettings, IssuedTestimonial, ExamResult, WhiteLabelSettings, ExamTerm, SubjectItem, GradingRule, ExamRoutineItem, AdmitCardSettings, MarksheetStudioSettings, MasterLookupItem, ClassTeacherAssignment, SubjectTeacherAssignment, PayrollMonthlySheet, StaffDesignationItem, StaffSubjectItem, ManagingCommitteeInfo, ManagingCommitteeMember, SubCommittee, SubCommitteeMember, DesignationPermission, BankMasterItem, BankBranchItem, MasterSubject, Room, CurriculumDefinition, CurriculumSubjectMapping, PassLogicType, SubjectCategoryType, FinancialTransaction, StudentIdCardSettings, StaffIdCardSettings , FollowupCampaign, FollowupTeam, FollowupAssignment, FollowupVisit, SystemFontSettings, UiPreferences, ExamineeSelectionRecord, ExamDailyAttendanceRecord, AuthorityLogoItem, WebsiteConfig, PublicWebsiteBundle, WebsitePublicationSnapshot, MeritRankingPolicyConfig, ExamMarksDeletionSnapshot, ClassRoutineConfig, ClassRoutineEntry, SyllabusEntry, SmsGatewayConfig } from '../types';
import { DEFAULT_MERIT_RANKING_POLICY } from '../utils/examCalculations';
import {
  applyAssessmentReconciliationPlan,
  AssessmentReconciliationReport,
  ComponentMigrationMap,
  detectExamUnreconciledConflicts,
  ReconciliationStrategy
} from '../utils/assessmentReconciliation';
import { DEFAULT_AUTHORITY_LOGO_SLOTS, mergeAuthorityLogoSlots } from '../constants/authorityLogos';
import { createDefaultWebsiteConfig } from '../services/websitePublicProjector';
import { DEFAULT_DESIGNATION_PERMISSIONS, inferRoleFromDesignation } from '../data/accessControlDefaults';
import { defaultDivisions, defaultDistricts, defaultUpazilas, defaultUnions, LocationItem } from '../constants/bdLocations';
import {
 defaultMasterGenders,
 defaultMasterReligions,
 defaultMasterBloodGroups,
 defaultMasterNationalities,
 defaultMasterMaritalStatuses,
 defaultMasterDisabilities,
 defaultMasterProfessions,
 defaultMasterRelations,
 defaultMasterBoards,
 defaultMasterFacilities,
 defaultMasterInstitutions,
 defaultMasterPublicExams,
 defaultMasterCommitteeTypes,
 defaultMasterBankPayments,
 defaultMasterParas,
 defaultMasterHouseNames
} from '../constants/masterLookups';
import {
 addFacilityToStudent,
 buildStudentFacilitiesPatch,
 ensureSystemMasterFacilities,
 findOtherScholarshipFacilityItem,
 findRevenueScholarshipFacilityItem,
 findStipendFacilityItem,
 getStudentFacilityIds,
 isOtherScholarshipFacilityItem,
 isRevenueScholarshipFacilityItem,
 isStipendFacilityItem,
 removeFacilityFromStudent,
} from '../utils/specialFacilityUtils';
import { applyReciprocalSiblings, removeReciprocalSiblingsOnDelete } from '../utils/enrollmentHelpers';
import { initialSampleStudents } from '../data/sampleStudents';
import { initialSampleStaff, initialClassTeacherAssignments, initialSubjectTeacherAssignments, initialSamplePayroll } from '../data/sampleStaff';
import { INITIAL_FINANCE_TRANSACTIONS } from '../data/defaultFinanceData';
import { defaultStaffDesignations, defaultStaffSubjects, defaultManagingCommittee } from '../data/defaultStaffMaster';
import { STANDARD_COMMITTEE_PRESETS } from '../data/defaultCommitteeData';
import { defaultMasterBanks } from '../data/defaultBankMasterData';
import { defaultExamTerms, defaultSubjects, defaultGradingRules, defaultAdmitCardSettings, defaultMarksheetSettings } from '../data/defaultExamData';
import { defaultMasterSubjects, defaultCurriculums, defaultCurriculumMappings, defaultCurriculumId, ensureNctb2025CurriculumSeed, computeCanonicalCurriculumMappingKey, deduplicateCurriculumMappings } from '../data/defaultCurriculumData';
import { getInstitutionProfile, INSTITUTION_PROFILE_SCHEMA_VERSION, buildClassesForInstitutionProfile } from '../constants/institutionProfiles';
import { asyncNonBlockingStorage, storageQueueManager, StorageStatus, createSafeJsonStorage } from './asyncStorage';
import { 
 syncStudentToDexie, 
 syncStudentsToDexie, 
 deleteStudentFromDexie, 
 deleteStudentsFromDexie,
 syncExamResultsToDexie,
 deleteExamResultsFromDexie,
 syncStaffToDexie,
 syncStaffMemberToDexie,
 deleteStaffMemberFromDexie,
 deleteStaffFromDexie,
 syncClassesToDexie,
 syncClassToDexie,
 deleteClassFromDexie,
 syncGroupsToDexie,
 syncGroupToDexie,
 deleteGroupFromDexie,
 syncSectionsToDexie,
 syncSectionToDexie,
 deleteSectionFromDexie,
 syncSessionsToDexie,
 syncSessionToDexie,
 deleteSessionFromDexie,
 syncAdmissionYearsToDexie,
 syncAdmissionYearToDexie,
 deleteAdmissionYearFromDexie,
 syncTestimonialToDexie,
 syncTestimonialsToDexie,
 deleteTestimonialFromDexie,
 syncCurriculumsToDexie,
 syncCurriculumMappingsToDexie,
 deleteCurriculumMappingFromDexie,
 clearCurriculumMappingTombstones,
 readLocalCurriculumTombstonesSync,
 readLocalExamResultTombstonesSync,
 syncMasterSubjectsToDexie,
 syncExamRoutinesToDexie,
 syncClassRoutinesToDexie,
 syncSyllabiToDexie,
 syncClassTeacherAssignmentsToDexie,
 syncSubjectTeacherAssignmentsToDexie,
 syncPayrollSheetsToDexie,
 syncFinancialTransactionsToDexie,
 syncFinancialTransactionToDexie,
 deleteFinancialTransactionFromDexie,
 syncFollowupCampaignToDexie,
 syncFollowupCampaignsToDexie,
 deleteFollowupCampaignFromDexie,
 syncFollowupTeamToDexie,
 syncFollowupTeamsToDexie,
 deleteFollowupTeamFromDexie,
 syncFollowupAssignmentToDexie,
 syncFollowupAssignmentsToDexie,
 deleteFollowupAssignmentFromDexie,
 syncFollowupVisitToDexie,
 syncFollowupVisitsToDexie,
 deleteFollowupVisitFromDexie,
 db,
 clearAllDexieTables,
 syncEducationPolicyMasterToDexie,
 syncInstitutionActivationsToDexie
} from '../db/database';
import { safePersist } from '../db/persistenceLog';
import { APP_VERSION } from '../version';
import { ALL_INSTITUTION_PROFILES } from '../constants/institutionProfiles';
import {
 POLICY_REGULATIONS,
 GLOBAL_DESIGNATION_MASTER,
 GLOBAL_DESIGNATION_SUBJECT_MAPPINGS
} from '../data/educationPolicyMaster';
import {
 buildIdempotentProfileActivation,
 resolveEffectiveLevels
} from '../services/masterActivationService';
import {
 ALL_CURRICULUM_DEFINITIONS,
 COMPLETE_MASTER_SUBJECT_DIRECTORY
} from '../data/curriculumCatalogMaster';
import { buildAutomaticCurriculumActivation, resolveActiveCurriculumIdsForProfile, reconcileSingleActiveCaSelection, SingleCaSelectionOutcome } from '../services/curriculumActivationService';

import { 
 linkStudentIds, 
 linkSubjectIds, 
 linkExamRoutineIds, 
 linkExamResultIds,
 isClassMatch
} from '../utils/academicRelations';

import { encryptBackupData, decryptBackupData } from '../utils/security';

export type MasterLookupCategory = 
 | 'gender' 
 | 'religion' 
 | 'bloodGroup' 
 | 'nationality' 
 | 'maritalStatus' 
 | 'disability' 
 | 'profession' 
 | 'relation' 
 | 'institution'
 | 'board' 
 | 'facility'
 | 'publicExamType'
 | 'committeeType'
 | 'bankPayment'
 | 'para'
 | 'houseName';

export interface JunkScanReport {
 duplicateLookupsCount: number;
 duplicateLocationsCount: number;
 orphanedDropdownValuesCount: number;
 unlinkedStudentReferencesCount: number;
 orphanedExamResultsCount: number;
 totalIssuesCount: number;
 details: {
 category: string;
 categoryBn: string;
 description: string;
 descriptionBn: string;
 count: number;
 }[];
}

export interface JunkCleanStats {
 lookupsDeduplicated: number;
 locationsDeduplicated: number;
 dropdownsCleaned: number;
 studentReferencesRepaired: number;
 examResultsCleaned: number;
 totalCleaned: number;
}

export interface AppState {
  followupCampaigns: FollowupCampaign[];
  addFollowupCampaign: (campaign: FollowupCampaign) => void;
  updateFollowupCampaign: (id: string, campaign: Partial<FollowupCampaign>) => void;
  deleteFollowupCampaign: (id: string) => void;

  followupTeams: FollowupTeam[];
  addFollowupTeam: (team: FollowupTeam) => void;
  updateFollowupTeam: (id: string, team: Partial<FollowupTeam>) => void;
  deleteFollowupTeam: (id: string) => void;

  followupAssignments: FollowupAssignment[];
  addFollowupAssignment: (assignment: FollowupAssignment) => void;
  updateFollowupAssignment: (id: string, assignment: Partial<FollowupAssignment>) => void;
  deleteFollowupAssignment: (id: string) => void;
  bulkAddFollowupAssignments: (assignments: FollowupAssignment[]) => void;

  
  followupVisits: FollowupVisit[];
  addFollowupVisit: (visit: FollowupVisit) => void;
  updateFollowupVisit: (id: string, visit: Partial<FollowupVisit>) => void;
  deleteFollowupVisit: (id: string) => void;
  completeFollowupVisitAtomic: (visit: FollowupVisit, assignmentId: string) => void;

  
 language: Language;
 setLanguage: (lang: Language) => void;
 
 institution: Institution;
 updateInstitution: (data: Partial<Institution>) => void;
 applyInstitutionProfile: (
   type: import('../types').InstitutionType,
   subtype: import('../types').InstitutionSubtype,
   options?: {
     seedClassesIfEmpty?: boolean;
     markConfirmed?: boolean;
     wings?: import('../types').AcademicWingId[];
     activateMasterData?: boolean;
   }
 ) => void;

 learnedLocations: LocationItem[];
 learnLocation: (loc: LocationItem | Omit<LocationItem, 'id'>) => void;
 updateLocation: (id: string, data: Partial<LocationItem>) => void;
 cascadeUpdateLocationId: (oldId: string, newId: string, updatedData?: Partial<LocationItem>) => void;
 deleteLocation: (id: string) => void;
 bulkAddLocations: (locations: LocationItem[]) => void;
 cleanJunkLocations: () => { total: number; removedJunk: number; missingAdded: number };
 resetLocationsToDefaults: () => number;

 // Master Lookups (ID-based, bilingual, immutable IDs)
 masterGenders: MasterLookupItem[];
 masterReligions: MasterLookupItem[];
 masterBloodGroups: MasterLookupItem[];
 masterNationalities: MasterLookupItem[];
 masterMaritalStatuses: MasterLookupItem[];
 masterDisabilities: MasterLookupItem[];
 masterProfessions: MasterLookupItem[];
 masterRelations: MasterLookupItem[];
 masterInstitutions: MasterLookupItem[];
 masterBoards: MasterLookupItem[];
 masterFacilities: MasterLookupItem[];
 masterPublicExams: MasterLookupItem[];
 masterCommitteeTypes: MasterLookupItem[];
 masterBankPayments: MasterLookupItem[];
 masterParas: MasterLookupItem[];
 masterHouseNames: MasterLookupItem[];
  rooms: Room[];
  addRoom: (room: Room) => void;
  updateRoom: (id: string, room: Partial<Room>) => void;
  deleteRoom: (id: string) => void;

 addMasterLookupItem: (category: MasterLookupCategory, item: { id?: string; name: string; nameBn?: string; code?: string; description?: string }) => MasterLookupItem;
 updateMasterLookupItem: (category: MasterLookupCategory, id: string, data: Partial<MasterLookupItem>) => void;
 deleteMasterLookupItem: (category: MasterLookupCategory, id: string) => void;
 bulkAddMasterLookupItems: (category: MasterLookupCategory, items: MasterLookupItem[]) => void;
 resetMasterLookupCategory: (category: MasterLookupCategory) => void;

 // System Data Integrity & Junk Data Clean
 scanJunkData: () => JunkScanReport;
 cleanJunkData: () => JunkCleanStats;

 students: Student[];
 addStudent: (student: Student) => void;
 updateStudent: (id: string, student: Partial<Student>) => void;
 deleteStudent: (id: string) => void;
 bulkAddStudents: (newStudents: Student[]) => void;
 bulkUpdateStudents: (updatedStudents: Student[]) => void;

 scholarships: import('../types').ScholarshipRecord[];
  scholarshipSettings?: { pmeatLogo?: string; dsheLogo?: string };
  updateScholarshipSettings: (settings: Partial<{ pmeatLogo?: string; dsheLogo?: string }>) => void;
  authorityLogos: AuthorityLogoItem[];
  upsertAuthorityLogo: (item: AuthorityLogoItem) => void;
  updateAuthorityLogoImage: (idOrCode: string, logoDataUrl: string) => void;
  deleteAuthorityLogo: (id: string) => void;
  websiteConfig: WebsiteConfig;
  updateWebsiteConfig: (updater: Partial<WebsiteConfig> | ((prev: WebsiteConfig) => WebsiteConfig)) => void;
  publishWebsiteSnapshot: (bundle: PublicWebsiteBundle, publishedByName: string) => WebsitePublicationSnapshot;
  unpublishWebsite: () => void;
  rollbackWebsiteSnapshot: (snapshotId: string) => boolean;
 addScholarship: (record: import('../types').ScholarshipRecord) => void;
 updateScholarship: (id: string, record: Partial<import('../types').ScholarshipRecord>) => void;
 deleteScholarship: (id: string) => void;

  // PMEAT HSP উপবৃত্তি
  hspStipends: import('../types').HspStipendRecord[];
  addHspStipend: (record: import('../types').HspStipendRecord) => void;
  updateHspStipend: (id: string, record: Partial<import('../types').HspStipendRecord>) => void;
  deleteHspStipend: (id: string) => void;

  // অন্যান্য অভ্যন্তরীণ ও ট্রাস্টের বৃত্তি
  otherScholarships: import('../types').OtherScholarshipRecord[];
  addOtherScholarship: (record: import('../types').OtherScholarshipRecord) => void;
  updateOtherScholarship: (id: string, record: Partial<import('../types').OtherScholarshipRecord>) => void;
  deleteOtherScholarship: (id: string) => void;

 bulkDeleteStudents: (ids: string[]) => void;

 staff: StaffMember[];
 addStaffMember: (member: StaffMember) => void;
 updateStaffMember: (id: string, member: Partial<StaffMember>) => void;
 deleteStaffMember: (id: string) => void;
 bulkAddStaff: (members: StaffMember[]) => void;
 bulkUpdateStaff: (members: StaffMember[]) => void;
 updateStaffAttendanceStatus: (staffId: string, status: 'present' | 'absent' | 'leave', inTime?: string, reason?: string) => void;
 bulkUpdateStaffAttendance: (updates: { id: string; status: 'present' | 'absent' | 'leave'; inTime?: string; reason?: string }[]) => void;

 staffDesignations: StaffDesignationItem[];
 addStaffDesignation: (designation: StaffDesignationItem) => void;
 updateStaffDesignation: (id: string, designation: Partial<StaffDesignationItem>) => void;
 deleteStaffDesignation: (id: string) => void;
 resetStaffDesignations: () => void;

 // Access Control & Module Permissions
 designationPermissions: DesignationPermission[];
 updateDesignationPermission: (designationId: string, allowedModules: string[]) => void;
 bulkUpdateDesignationPermissions: (permissions: DesignationPermission[]) => void;
 resetDesignationPermissions: () => void;

 staffSubjects: StaffSubjectItem[];
 addStaffSubject: (subject: StaffSubjectItem) => void;
 updateStaffSubject: (id: string, subject: Partial<StaffSubjectItem>) => void;
 deleteStaffSubject: (id: string) => void;
 resetStaffSubjects: () => void;

 managingCommittee: ManagingCommitteeInfo;
 managingCommitteesList: ManagingCommitteeInfo[];
 updateManagingCommittee: (committee: Partial<ManagingCommitteeInfo>) => void;
 addCommitteeMember: (member: ManagingCommitteeMember) => void;
 updateCommitteeMember: (id: string, member: Partial<ManagingCommitteeMember>) => void;
 deleteCommitteeMember: (id: string) => void;
 saveManagingCommitteeRecord: (committee: ManagingCommitteeInfo) => void;
 deleteManagingCommitteeRecord: (id: string) => void;

 // Sub-Committees & Specialized Governance Hub
 subCommittees: SubCommittee[];
 addSubCommittee: (subComm: SubCommittee) => void;
 updateSubCommittee: (id: string, data: Partial<SubCommittee>) => void;
 deleteSubCommittee: (id: string) => void;
 addSubCommitteeMember: (subCommId: string, member: SubCommitteeMember) => void;
 updateSubCommitteeMember: (subCommId: string, memberId: string, data: Partial<SubCommitteeMember>) => void;
 deleteSubCommitteeMember: (subCommId: string, memberId: string) => void;
 activatePresetSubCommittees: (academicYear: string, presetKeys: string[]) => void;
 cloneCommitteesToNewSession: (targetSession: string, sourceSession: string) => void;

 // Master Banks & Routing Numbers
 masterBanks: BankMasterItem[];
 addMasterBank: (bank: Omit<BankMasterItem, 'id' | 'branches'> & { branches?: BankBranchItem[] }) => BankMasterItem;
 updateMasterBank: (id: string, bank: Partial<BankMasterItem>) => void;
 deleteMasterBank: (id: string) => void;
 addMasterBranch: (bankId: string, branch: Omit<BankBranchItem, 'id' | 'bankId'>) => BankBranchItem;
 updateMasterBranch: (bankId: string, branchId: string, branch: Partial<BankBranchItem>) => void;
 deleteMasterBranch: (bankId: string, branchId: string) => void;
 resetMasterBanks: () => void;

 classTeacherAssignments: ClassTeacherAssignment[];
 addClassTeacherAssignment: (assignment: ClassTeacherAssignment) => void;
 updateClassTeacherAssignment: (id: string, assignment: Partial<ClassTeacherAssignment>) => void;
 deleteClassTeacherAssignment: (id: string) => void;
 bulkAddClassTeacherAssignments: (assignments: ClassTeacherAssignment[]) => void;

 subjectTeacherAssignments: SubjectTeacherAssignment[];
 addSubjectTeacherAssignment: (assignment: SubjectTeacherAssignment) => void;
 updateSubjectTeacherAssignment: (id: string, assignment: Partial<SubjectTeacherAssignment>) => void;
 deleteSubjectTeacherAssignment: (id: string) => void;
 bulkAddSubjectTeacherAssignments: (assignments: SubjectTeacherAssignment[]) => void;

 payrollMonthlySheets: PayrollMonthlySheet[];
 addPayrollSheet: (sheet: PayrollMonthlySheet) => void;
 updatePayrollSheet: (id: string, sheet: Partial<PayrollMonthlySheet>) => void;
 deletePayrollSheet: (id: string) => void;

 financialTransactions: FinancialTransaction[];
 addFinancialTransaction: (tx: FinancialTransaction) => void;
 updateFinancialTransaction: (id: string, tx: Partial<FinancialTransaction>) => void;
 deleteFinancialTransaction: (id: string) => void;
 bulkAddFinancialTransactions: (txs: FinancialTransaction[]) => void;

 academicSessions: AcademicSession[];
 addAcademicSession: (session: AcademicSession) => void;
 updateAcademicSession: (id: string, session: Partial<AcademicSession>) => void;
 deleteAcademicSession: (id: string) => void;
 setDefaultSession: (id: string) => void;

 admissionYears: AdmissionYearItem[];
 addAdmissionYear: (item: AdmissionYearItem) => void;
 updateAdmissionYear: (id: string, item: Partial<AdmissionYearItem>) => void;
 deleteAdmissionYear: (id: string) => void;
 setDefaultAdmissionYear: (id: string) => void;

 academicClasses: AcademicClass[];
 addAcademicClass: (cls: AcademicClass) => void;
 updateAcademicClass: (id: string, cls: Partial<AcademicClass>) => void;
 deleteAcademicClass: (id: string) => void;
 setDefaultClass: (id: string) => void;

 academicGroups: AcademicGroup[];
 addAcademicGroup: (grp: AcademicGroup) => void;
 updateAcademicGroup: (id: string, grp: Partial<AcademicGroup>) => void;
 deleteAcademicGroup: (id: string) => void;
 setDefaultGroup: (id: string) => void;

 academicSections: AcademicSection[];
 addAcademicSection: (sec: AcademicSection) => void;
 updateAcademicSection: (id: string, sec: Partial<AcademicSection>) => void;
 deleteAcademicSection: (id: string) => void;
 setDefaultSection: (id: string) => void;

 testimonialSettings: TestimonialSettings;
 updateTestimonialSettings: (settings: Partial<TestimonialSettings>) => void;

 attestationSettings: AttestationSettings;
 updateAttestationSettings: (settings: Partial<AttestationSettings>) => void;

 studentIdCardSettings: StudentIdCardSettings;
 updateStudentIdCardSettings: (settings: Partial<StudentIdCardSettings>) => void;

 staffIdCardSettings: StaffIdCardSettings;
 updateStaffIdCardSettings: (settings: Partial<StaffIdCardSettings>) => void;

 systemFontSettings: SystemFontSettings;
 updateSystemFontSettings: (settings: Partial<SystemFontSettings>) => void;

 uiPreferences: UiPreferences;
 updateUiPreferences: (prefs: Partial<UiPreferences>) => void;

 examTerms: ExamTerm[];
 addExamTerm: (term: ExamTerm) => void;
 updateExamTerm: (id: string, term: Partial<ExamTerm>) => void;
  publishExamTerm: (id: string, policyVersion: string, publishedBy: string) => void;
 deleteExamTerm: (id: string) => void;
 setDefaultExamTerm: (id: string) => void;

 // Examinee Selection & Attendance (পরীক্ষার্থী নির্বাচন ও দৈনিক হাজিরা)
 examineeSelections: ExamineeSelectionRecord[];
 saveExamineeSelections: (records: ExamineeSelectionRecord[]) => void;
 updateExamineeSelection: (examId: string, studentId: string, status: 'present' | 'absent', reason?: string) => void;
 bulkSetExamineeSelectionStatus: (examId: string, studentIds: string[], status: 'present' | 'absent', reason?: string) => void;

 examDailyAttendances: ExamDailyAttendanceRecord[];
 saveExamDailyAttendances: (records: ExamDailyAttendanceRecord[]) => void;
 updateExamDailyAttendance: (examId: string, subjectId: string, studentId: string, date: string, status: 'present' | 'absent' | 'late', remarks?: string) => void;
 bulkSetExamDailyAttendanceStatus: (examId: string, subjectId: string, studentIds: string[], date: string, status: 'present' | 'absent' | 'late') => void;

 isStudentExaminee: (examId: string, studentId: string) => boolean;
 isStudentAbsentInExam: (examId: string, studentId: string, subjectId?: string) => boolean;

 subjects: SubjectItem[];
 addSubject: (subj: SubjectItem) => void;
 updateSubject: (id: string, subj: Partial<SubjectItem>) => void;
 deleteSubject: (id: string) => void;
 bulkAddSubjects: (subjs: SubjectItem[]) => void;

 // Master Subjects Directory (Code-based ID)
 masterSubjects: MasterSubject[];
 addMasterSubject: (subject: MasterSubject) => void;
 updateMasterSubject: (id: string, subject: Partial<MasterSubject>) => void;
 deleteMasterSubject: (id: string) => void;
 resetMasterSubjects: () => void;

 // Curriculums (Frameworks)
 curriculums: CurriculumDefinition[];
 addCurriculum: (curriculum: CurriculumDefinition) => void;
 updateCurriculum: (id: string, curriculum: Partial<CurriculumDefinition>) => void;
 deleteCurriculum: (id: string) => void;
 setDefaultCurriculum: (id: string) => void;

 // Class-wise Subject & Marks Distribution Mappings
 curriculumMappings: CurriculumSubjectMapping[];
 addCurriculumMapping: (mapping: CurriculumSubjectMapping) => void;
 updateCurriculumMapping: (id: string, mapping: Partial<CurriculumSubjectMapping>) => void;
 deleteCurriculumMapping: (id: string) => void;
 setClassActiveContinuousSubjects: (curriculumId: string, className: string, activeMappingIds: string[]) => void;
 selectSingleClassCaSubject: (params: {
   curriculumId: string;
   classId?: string;
   className: string;
   masterSubject: MasterSubject;
   confirmReplacement?: boolean;
 }) => SingleCaSelectionOutcome;
 bulkAddCurriculumMappings: (mappings: CurriculumSubjectMapping[]) => void;
 cloneCurriculumClassMappings: (sourceClassId: string, targetClassId: string, curriculumId: string) => void;
 resetCurriculumToDefault: () => void;
 syncCurriculumToExamSubjects: (curriculumId?: string) => void;

 gradingRules: GradingRule[];
 updateGradingRule: (id: string, rule: Partial<GradingRule>) => void;
 resetGradingRules: () => void;

 examRoutines: ExamRoutineItem[];
 addExamRoutine: (item: ExamRoutineItem) => void;
 updateExamRoutine: (id: string, item: Partial<ExamRoutineItem>) => void;
 deleteExamRoutine: (id: string) => void;
 bulkAddExamRoutines: (items: ExamRoutineItem[]) => void;

 // Class Routine, Syllabus & SMS Gateway
 classRoutineConfig: ClassRoutineConfig;
 updateClassRoutineConfig: (patch: Partial<ClassRoutineConfig>) => void;
 classRoutines: ClassRoutineEntry[];
 upsertClassRoutineEntry: (entry: ClassRoutineEntry) => void;
 deleteClassRoutineEntry: (id: string) => void;
 bulkSetClassRoutines: (entries: ClassRoutineEntry[]) => void;

 syllabi: SyllabusEntry[];
 addSyllabus: (entry: SyllabusEntry) => void;
 updateSyllabus: (id: string, patch: Partial<SyllabusEntry>) => void;
 deleteSyllabus: (id: string) => void;

 smsConfig: SmsGatewayConfig;
 updateSmsConfig: (patch: Partial<SmsGatewayConfig>) => void;

 admitCardSettings: AdmitCardSettings;
 updateAdmitCardSettings: (settings: Partial<AdmitCardSettings>) => void;

 marksheetSettings: MarksheetStudioSettings;
 updateMarksheetSettings: (settings: Partial<MarksheetStudioSettings>) => void;
 resetMarksheetSettings: () => void;

 examRankingPolicy: MeritRankingPolicyConfig;
 updateExamRankingPolicy: (patch: Partial<MeritRankingPolicyConfig>) => void;

 examMarksDeletionSnapshots: ExamMarksDeletionSnapshot[];
 bulkDeleteSubjectMarks: (params: {
  session: string;
  examId: string;
  examName: string;
  className: string;
  sectionName: string;
  subjectId: string;
  subjectCode?: string;
  subjectName: string;
  studentIds: string[];
  reason?: string;
 }) => {
  success: boolean;
  deletedCount: number;
  affectedStudentCount: number;
  snapshotId?: string;
  error?: string;
 };
 restoreDeletedSubjectMarks: (snapshotId: string) => {
  success: boolean;
  restoredCount: number;
  error?: string;
 };
 reconcileSubjectAssessmentMarks: (params: {
  report: AssessmentReconciliationReport;
  newMapping: CurriculumSubjectMapping;
  strategy: ReconciliationStrategy;
  componentMap?: ComponentMigrationMap;
  targetExamIds?: string[];
  includePublished?: boolean;
  reason?: string;
 }) => {
  success: boolean;
  updatedCount: number;
  deletedCount: number;
  clampedCount: number;
  skippedPublishedCount: number;
  snapshotId?: string;
  error?: string;
 };
 autoFixExamAssessmentConflicts: (params: {
  examId: string;
  subjects: (SubjectItem | CurriculumSubjectMapping)[];
  targetSubjectIds?: string[];
  reason?: string;
 }) => {
  success: boolean;
  fixedSubjectCount: number;
  updatedRecordCount: number;
  clampedCount: number;
  snapshotId?: string;
  error?: string;
 };

 examResults: ExamResult[];
 addExamResult: (result: ExamResult) => void;
 updateExamResult: (id: string, result: Partial<ExamResult>) => void;
 deleteExamResult: (id: string) => void;
 bulkAddExamResults: (results: ExamResult[]) => void;
 bulkUpdateExamResults: (results: ExamResult[]) => void;
 saveExamResults: (results: ExamResult[], deletedIds?: string[]) => void;
 bulkDeleteExamResults: (ids: string[]) => void;
 clearAllExamResults: () => void;

 whiteLabel: WhiteLabelSettings;
 updateWhiteLabel: (settings: Partial<WhiteLabelSettings>) => void;

 issuedTestimonials: IssuedTestimonial[];
 addIssuedTestimonial: (test: IssuedTestimonial) => void;
 updateIssuedTestimonial: (idOrTest: string | IssuedTestimonial, data?: Partial<IssuedTestimonial>) => void;
 deleteIssuedTestimonial: (id: string) => void;

 // Custom dynamically saved dropdown options
 savedProfessions: string[];
 addSavedProfession: (prof: string) => void;
 addProfession?: (prof: string) => void;
 updateSavedProfession: (oldProf: string, newProf: string) => void;
 deleteSavedProfession: (prof: string) => void;
 savedInstitutions: string[];
 addSavedInstitution: (inst: string) => void;
 addInstitution?: (inst: string) => void;
 updateSavedInstitution: (oldInst: string, newInst: string) => void;
 deleteSavedInstitution: (inst: string) => void;
 savedBoards: string[];
 addSavedBoard: (board: string) => void;
 addBoardOption?: (board: string) => void;
 updateSavedBoard: (oldBoard: string, newBoard: string) => void;
 deleteSavedBoard: (board: string) => void;
 savedClasses: string[];
 addSavedClass: (cls: string) => void;
 addClassOption?: (cls: string) => void;
 savedPassingYears: string[];
 addSavedPassingYear: (yr: string) => void;
 addPassingYear?: (yr: string) => void;
 savedGuardianRelations: string[];
 addSavedGuardianRelation: (rel: string) => void;
 addGuardianRelation?: (rel: string) => void;
 syncMasterDataFromStudents: () => void;

 // Database Management & Non-Blocking Persistence Queue
 exportBackupJSON: () => string;
 importBackupJSON: (jsonStr: string) => boolean;
 exportFullBackupAsync: (password?: string) => Promise<{ envelope: any; serialized: string; manifest: any }>;
 restoreBackupAsync: (options: any) => Promise<any>;
 resetToDefaults: () => void;
 flushStorageToDisk: () => Promise<void>;
 getStorageStatus: () => StorageStatus;
}

const defaultInstitution: Institution = {
 name: '',
 nameBn: '',
 eiin: '',
 mpoCode: '',
 schoolCode: '',
 address: '',
 addressBn: '',
 established: '',
 headmasterName: '',
 headmasterNameBn: '',
 headmasterTitle: 'Headmaster',
 headmasterTitleBn: 'প্রধান শিক্ষক',
 mobile: '',
 email: '',
 website: '',
 examCenter: '',
 defaultDivision: '',
 defaultDistrict: '',
 defaultUpazila: '',
 defaultUnion: '',
 defaultPostOffice: '',
 defaultVillage: '',
 district: '',
 upazila: '',
 union: '',
 postOffice: '',
 houseNo: '',
 para: '',
 village: '',
 headmasterPdsId: '',
 headmasterStaffId: '',
 headmasterDesignationId: 'des_head_teacher',
 logoUrl: '',
 logo: '',
 defaultYear: '2026',
 defaultSession: '2026',
};

export const defaultSessions: AcademicSession[] = [
  { id: 'sess-2026-s', name: '2026', nameBn: '২০২৬', isDefault: true },
  { id: 'sess-2024', name: '2024-2025', nameBn: '২০২৪-২০২৫', isDefault: false },
  { id: 'sess-2025', name: '2025-2026', nameBn: '২০২৫-২০২৬', isDefault: false },
  { id: 'sess-2026', name: '2026-2027', nameBn: '২০২৬-২০২৭', isDefault: false },
  { id: 'sess-2027', name: '2027-2028', nameBn: '২০২৭-২০২৮', isDefault: false },
];

export const defaultAdmissionYears: AdmissionYearItem[] = [
  { id: 'yr-2023', year: '2023', yearBn: '২০২৩', isDefault: false },
  { id: 'yr-2024', year: '2024', yearBn: '২০২৪', isDefault: false },
  { id: 'yr-2025', year: '2025', yearBn: '২০২৫', isDefault: false },
  { id: 'yr-2026', year: '2026', yearBn: '২০২৬', isDefault: true },
  { id: 'yr-2027', year: '2027', yearBn: '২০২৭', isDefault: false },
  { id: 'yr-2028', year: '2028', yearBn: '২০২৮', isDefault: false },
];

export const defaultClasses: AcademicClass[] = [
  { id: 'cls_six', name: 'Six', nameEn: 'Six', nameBn: 'ষষ্ঠ', code: '6', status: 'active', isDefault: true, orderIndex: 1 },
  { id: 'cls_seven', name: 'Seven', nameEn: 'Seven', nameBn: 'সপ্তম', code: '7', status: 'active', isDefault: false, orderIndex: 2 },
  { id: 'cls_eight', name: 'Eight', nameEn: 'Eight', nameBn: 'অষ্টম', code: '8', status: 'active', isDefault: false, orderIndex: 3 },
  { id: 'cls_nine', name: 'Nine', nameEn: 'Nine', nameBn: 'নবম', code: '9', status: 'active', isDefault: false, orderIndex: 4 },
  { id: 'cls_ten', name: 'Ten', nameEn: 'Ten', nameBn: 'দশম', code: '10', status: 'active', isDefault: false, orderIndex: 5 },
];

export const defaultGroups: AcademicGroup[] = [
  { id: 'grp_general', name: 'General', nameBn: 'সাধারণ', isDefault: true },
  { id: 'grp_science', name: 'Science', nameBn: 'বিজ্ঞান', isDefault: false },
  { id: 'grp_humanities', name: 'Humanities', nameBn: 'মানবিক', isDefault: false },
  { id: 'grp_business', name: 'Business Studies', nameBn: 'ব্যবসায় শিক্ষা', isDefault: false },
];

export const defaultSections: AcademicSection[] = [
  { id: 'sec_general', name: 'General', nameBn: 'সাধারণ', isDefault: true },
  { id: 'sec_kaa', name: 'Kaa', nameBn: 'ক', isDefault: false },
  { id: 'sec_kha', name: 'Kha', nameBn: 'খ', isDefault: false },
  { id: 'sec_gha', name: 'Gha', nameBn: 'গ', isDefault: false },
];

export const defaultProfessions = [
 'কৃষক', 'শিক্ষক', 'ব্যবসায়ী', 'চাকুরিজীবী', 'সরকারি চাকরি', 'বেসরকারি চাকরি',
 'দিনমজুর', 'প্রবাসী', 'ডাক্তার', 'প্রকৌশলী', 'আইনজীবী', 'ড্রাইভার', 'গৃহিণী',
 'ক্ষুদ্র ব্যবসায়ী', 'অবসরপ্রাপ্ত', 'অন্যান্য'
];

export const defaultPreviousInstitutions: string[] = [];

export const defaultBoards = [
 'কুমিল্লা', 'ঢাকা', 'চট্টগ্রাম', 'রাজশাহী', 'যশোর', 'বরিশাল', 'সিলেট',
 'দিনাজপুর', 'ময়মনসিংহ', 'মাদ্রাসা শিক্ষা বোর্ড', 'কারিগরি শিক্ষা বোর্ড',
 'প্রাথমিক শিক্ষা অধিদপ্তর (DPE)', 'বাংলাদেশ উন্মুক্ত বিশ্ববিদ্যালয় (BOU)',
 'ক্যাডেট কলেজ', 'অন্যান্য'
];

export const defaultPreviousClasses = [
 'শিশু শ্রেণি', '১ম শ্রেণি', '২য় শ্রেণি', '৩য় শ্রেণি', '৪র্থ শ্রেণি',
 '৫ম শ্রেণি', '৬ষ্ঠ শ্রেণি', '৭ম শ্রেণি', '৮ম শ্রেণি', '৯ম শ্রেণি',
 '১০ম শ্রেণি', 'একাদশ শ্রেণি'
];

export const defaultGuardianRelations = [
 'পিতা', 'মাতা', 'বড় ভাই', 'বড় বোন', 'চাচা / কাকা', 'মামা', 'দাদা', 'নানা', 'ফুফা', 'খালু', 'খালা', 'ফুফু', 'অন্যান্য'
];

const defaultTestimonialSettings: TestimonialSettings = {
 format: 'bn_portrait',
 layoutFormat: 'portrait',
 language: 'bn',
 studentDataFont: 'Tiro Bangla',
 signatoryName: '',
 signatoryTitle: 'প্রধান শিক্ষক',
 signatoryStaffId: '',
 preparerName: '',
 preparerTitle: 'প্রস্তুতকারী',
 preparerStaffId: '',
 verifierName: '',
 verifierTitle: 'যাচাইকারী',
 verifierStaffId: '',
 customText: '',
 showLogo: true,
 showQrCode: true,
 includeSignature: true,
 certificateDesign: 'classic_blue',
 examYear: new Date().getFullYear().toString(),
 instNameFontSize: 28,
 bodyFontSize: 16,
 bodyLineHeight: 1.6,
 titleFontSize: 30,
 titleTopSpace: 16,
 titleBottomSpace: 16,
 paragraphSpacing: 6,
 closingTopSpace: 10,
 closingFontSize: 16.5,
 pageMargin: 0.35,
 pageMarginTop: 0.35,
 pageMarginBottom: 0.35,
 pageMarginLeft: 0.35,
 pageMarginRight: 0.35,
};

const defaultAttestationSettings: AttestationSettings = {
 studentType: 'currently_studying',
 memoNo: '',
 issueDate: '',
 title: '‘প্রত্যয়নপত্র’',
 subtitle: 'যাহার জন্য প্রযোজ্য',
 frameStyle: 'none',
 showInstituteLogo: true,
 includePhoto: false,
 rightLogoType: 'none',
 showQrCode: true,
 showSignature: true,
 headmasterName: '',
 headmasterTitle: 'প্রধান শিক্ষক',
 instNameFontSize: 25,
 titleFontSize: 28,
 bodyFontSize: 16,
 bodyLineHeight: 2.25,
 titleTopSpace: 28,
 titleBottomSpace: 28,
 paragraphSpacing: 14,
 closingTopSpace: 8,
 closingFontSize: 18,
 pageMargin: 0.4,
 pageMarginTop: 0.4,
 pageMarginBottom: 0.4,
 pageMarginLeft: 0.4,
 pageMarginRight: 0.4,
};

export const defaultStaffIdCardSettings: StaffIdCardSettings = {
 templateKey: "emerald_authority_v1",
 fieldSeparator: ":",
 content: {
 schoolNamePath: "institution.name",
 employeeNamePath: "employee.name",
 designationPath: "employee.designation"
 },
 media: {
 logoPath: "institution.logoUrl",
 photoPath: "employee.photoUrl",
 qrPath: "verification.qrImageUrl",
 signaturePath: "authorization.signatureUrl"
 },
 labels: {
 cardType: "শিক্ষক-কর্মচারী পরিচয়পত্র",
 logoAlt: "বিদ্যালয়ের লোগো",
 logoFallback: "লোগো",
 photoAltTemplate: "{name}-এর পরিচয়পত্রের ছবি",
 photoFallback: "ছবি",
 qrAlt: "পরিচয় যাচাইয়ের QR কোড",
 qrFallback: "QR",
 verificationTitle: "পরিচয় যাচাই",
 verificationHelp: "QR স্ক্যান করে কার্ডের বর্তমান অবস্থা যাচাই করুন।",
 nonTransferableNotice: "এই পরিচয়পত্র হস্তান্তরযোগ্য নয়।",
 signatureAlt: "প্রধান শিক্ষকের স্বাক্ষর",
 signatureLabel: "প্রধান শিক্ষক",
 frontAriaLabel: "পরিচয়পত্রের সামনের দিক",
 backAriaLabel: "পরিচয়পত্রের পেছনের দিক",
 fields: {
 indexNumber: "ইনডেক্স নম্বর",
 subject: "বিষয়",
 joiningDate: "যোগদানের তারিখ",
 validUntil: "মেয়াদ",
 bloodGroup: "রক্তের গ্রুপ",
 mobile: "মোবাইল",
 emergencyContact: "জরুরি যোগাযোগ",
 address: "ঠিকানা"
 }
 },
 visibility: {
 logo: true,
 backLogo: true,
 header: true,
 photo: true,
 identity: true,
 fields: true,
 mark: true,
 verification: true,
 notice: true,
 signature: true
 },
 layout: {
 front: {
 sections: ["header", "photo", "identity", "fields"],
 fields: [
 {
 id: "index-number",
 labelKey: "indexNumber",
 valuePath: "employee.indexNumber",
 visible: true
 },
 {
 id: "subject",
 labelKey: "subject",
 valuePath: "employee.subject",
 visible: true
 },
 {
 id: "joining-date",
 labelKey: "joiningDate",
 valuePath: "employee.joiningDate",
 visible: true
 },
 {
 id: "valid-until",
 labelKey: "validUntil",
 valuePath: "employee.validUntil",
 visible: true
 },
 {
 id: "blood-group",
 labelKey: "bloodGroup",
 valuePath: "employee.bloodGroup",
 variant: "blood",
 visible: true
 }
 ]
 },
 back: {
 sections: ["mark", "fields", "verification", "notice", "signature"],
 fields: [
 {
 id: "mobile",
 labelKey: "mobile",
 valuePath: "employee.mobile",
 visible: true
 },
 {
 id: "emergency-contact",
 labelKey: "emergencyContact",
 valuePath: "employee.emergencyContact",
 visible: true
 },
 {
 id: "address",
 labelKey: "address",
 valuePath: "employee.addressDisplay",
 visible: true
 }
 ]
 }
 },
 theme: {
 cardWidth: "54mm",
 cardHeight: "86mm",
 cardRadius: "3.2mm",
 cardPaddingX: "3.2mm",
 cardPaddingTop: "3mm",
 cardPaddingBottom: "3mm",
 primaryColor: "#075b45",
 primaryDarkColor: "#043d2f",
 accentColor: "#caa84a",
 surfaceColor: "#ffffff",
 mutedSurfaceColor: "#f2f7f5",
 textColor: "#14231e",
 mutedTextColor: "#53635e",
 dangerColor: "#cf2437",
 borderColor: "#d9e2de",
 fontFamily: "var(--font-bengali, 'Noto Serif Bengali'), 'Noto Sans Bengali', sans-serif",
 baseFontSize: "2mm",
 lineHeight: "1.22",
 schoolNameSize: "2em",
 employeeNameSize: "1.75em",
 designationSize: "1.05em",
 labelSize: "0.92em",
 valueSize: "0.96em",
 smallTextSize: "0.78em",
 photoWidth: "24mm",
 photoHeight: "26.8mm",
 photoRadius: "3mm",
 logoSize: "8.5mm",
 backLogoSize: "8mm",
 qrSize: "18mm",
 labelWidth: "17.2mm",
 separatorWidth: "2.4mm",
 itemPaddingTop: "0.18mm",
 itemPaddingBottom: "0.18mm",
 sectionGap: "1.5mm",
 headerPaddingTop: "0mm",
 headerPaddingBottom: "0.6mm",
 photoPaddingTop: "0.3mm",
 photoPaddingBottom: "0.6mm",
 identityPaddingTop: "0mm",
 identityPaddingBottom: "0.5mm",
 fieldsPaddingTop: "0.4mm",
 fieldsPaddingBottom: "0.4mm",
 qrPaddingTop: "0.6mm",
 qrPaddingBottom: "0.6mm",
 previewZoom: "1.72",
 pairGap: "7mm"
 }
};

export const defaultStudentIdCardSettings: StudentIdCardSettings = {
 formatId: 'format_1',
 arabicHeader: 'مَدْرَسَةُ تَزْكِيَةِ الْعَامَّةِ أَوْنْلَايْن',
 headerTopText: 'مَدْرَسَةُ تَزْكِيَةِ الْعَامَّةِ أَوْنْلَايْن',
 idCardLabelBn: 'শিক্ষার্থী পরিচয়পত্র',
 idCardLabelEn: 'STUDENT IDENTITY CARD',
 fontFamily: 'default',
 fontSizeScale: 'normal',
 safetyMargin: 2.5,
 headerTopTextSize: 7.5,
 instNameSize: 11,
 instAddressSize: 7.5,
 idCardLabelSize: 7.5,
 studentNameSize: 13,
 studentIdSize: 9.5,
 detailsTextSize: 8.5,
 parentsNameSize: 8.5,
 addressTextSize: 7,
 academicInfoSize: 7.5,
 bloodGroupSize: 8,
 photoOffsetY: 0,
 photoOffsetX: 0,
 photoSize: 20,
 photoShape: 'rounded',
 photoFrameStyle: 'simple',
 studentIdBoxMarginTop: 1,
 studentIdBoxMarginBottom: 2,
 idCardLabelPaddingTop: 3,
 idCardLabelMarginTop: 3,
 idCardLabelMarginBottom: 3,
 headerTopPadding: 0,
 lineSpacing: 'normal',
 itemSpacing: 'normal',
 lineHeightMultiplier: 1.25,
 itemSpacingValue: 2,
 paragraphSpacing: 3,
 contentTopMargin: 1,
 studentPersonalDetailsSize: 8.5,
 dobTextSize: 8.5,
 mobileTextSize: 8.5,
 backLogoSize: 10,
 backHeaderSpacing: 2,
 backHeaderLineHeight: 1.2,
 backCodesFontSize: 6,
 backDividerStyle: 'solid',
 backDividerOffset: 0,
 emergencyContactNumber: '',
 qrInstructionFontSize: 6,
 topHeaderGraphicTheme: 'classic_clean',
 signatureTextColorMode: 'auto',
 signatureBoxBackground: 'white',
 cardGraphicTheme: 'classic_waves',
 customGraphicUrl: '',
 graphicOpacity: 100,
 showWatermarkLogo: true,
 showFrontLogo: true,
 showBackgroundGraphics: true,
 showBackCustomShape: true,
 backCustomShapeTextBn: 'জরুরি প্রয়োজনে যোগাযোগ: প্রতিষ্ঠানের অফিস',
 backCustomShapeTextEn: 'Emergency Contact: Institution Office',
 validityPeriod: '২০২৬ – ২০৩০',
 showRenewalTable: true,
 orientation: 'portrait',
 cardSide: 'both',
 paperSize: 'a4',
 showCutMarks: true,
 theme: 'emerald_elite',
 primaryColor: '#0a5c53',
 accentColor: '#e59a1b',
 language: 'bn',
 institutionNameDisplay: 'both',
 showLogo: true,
 showEiin: true,
 showInstituteAddress: true,
 headerSubTextBn: 'শিক্ষার্থী পরিচয়পত্র',
 headerSubTextEn: 'STUDENT IDENTITY CARD',
 showPhoto: true,
 showStudentId: true,
 showRollNo: false,
 showClass: false,
 showSection: false,
 showGroup: false,
 showSession: false,
 showBloodGroup: true,
 showDob: true,
 showFatherName: true,
 showMotherName: true,
 showGuardianMobile: true,
 showEmergencyContact: true,
 showAddress: true,
 showQrCode: true,
 qrCodeContent: 'full',
 backTitleBn: 'শর্তাবলী ও নির্দেশনাবলী',
 backTitleEn: 'Terms & Instructions',
 frontPrimaryInfoMode: 'parents',
 signatureSide: 'front',
 termsTextBn: '১. এই পরিচয়পত্র প্রতিষ্ঠানের সম্পত্তি এবং সম্পূর্ণ হস্তান্তরঅযোগ্য।\n২. প্রতিষ্ঠান প্রাঙ্গণে ও পরীক্ষায় সর্বদা কার্ডটি দৃশ্যমান রাখতে হবে।\n৩. কার্ডটি হারিয়ে গেলে অবিলম্বে কর্তৃপক্ষকে অবহিত করতে হবে।\n৪. কার্ড প্রাপ্তির পর যথাযথ রক্ষণাবেক্ষণ শিক্ষার্থীর দায়িত্ব।',
 termsTextEn: '1. This identity card is institutional property and non-transferable.\n2. Must be visibly worn within campus premises and examination halls.\n3. In case of loss, report immediately to the administration.',
 returnNoticeBn: 'কার্ডটি কোথাও পাওয়া গেলে নিকটস্থ ডাকবাক্সে অথবা প্রতিষ্ঠানে জমা দেওয়ার অনুরোধ করা হলো।',
 returnNoticeEn: 'If found, please drop in the nearest mailbox or return to the institution.',
 showValidTill: true,
 validTillDate: '৩১ ডিসেম্বর ২০২৬',
 showPrincipalSignature: true,
 principalTitleBn: 'অধ্যক্ষ / প্রধান শিক্ষক',
 principalTitleEn: 'Principal / Headmaster',
 showStudentSignature: true,
 studentSignatureTitleBn: 'শিক্ষার্থীর স্বাক্ষর',
 studentSignatureTitleEn: 'Student Signature',
 useSavedPrincipalSignature: true,
};

export const defaultSystemFontSettings: SystemFontSettings = {
 defaultBengaliFont: 'Noto Serif Bengali',
 defaultEnglishFont: 'Inter',
 enableFontSmooth: true,
};

export const defaultUiPreferences: UiPreferences = {
 theme: 'light',
 density: 'comfortable',
 sidebarCollapsed: false,
};

export const defaultClassRoutineConfig: ClassRoutineConfig = {
  id: 'default_class_routine_config',
  titleBn: 'ক্লাস রুটিন — জানুয়ারী- ২০২৬খ্রিঃ',
  titleEn: 'Class Routine — January 2026',
  academicYear: '2026',
  breakAfterPeriodOrder: 5,
  breakLabelBn: 'বিরতি',
  breakTimeBn: '১২:৫০-১:২০',
  periods: [
    { id: 'p1', order: 1, labelBn: '১ম', labelEn: '1st', startTime: '১০:০০', endTime: '১০:৪০' },
    { id: 'p2', order: 2, labelBn: '২য়', labelEn: '2nd', startTime: '১০:৪০', endTime: '১১:১৫' },
    { id: 'p3', order: 3, labelBn: '৩য়', labelEn: '3rd', startTime: '১১:১৫', endTime: '১১:৫০' },
    { id: 'p4', order: 4, labelBn: '৪র্থ', labelEn: '4th', startTime: '১১:৫০', endTime: '১২:২০' },
    { id: 'p5', order: 5, labelBn: '৫ম', labelEn: '5th', startTime: '১২:২০', endTime: '১২:৫০' },
    { id: 'p6', order: 6, labelBn: '৬ষ্ঠ', labelEn: '6th', startTime: '১:২০', endTime: '২:১৫' },
    { id: 'p7', order: 7, labelBn: '৭ম', labelEn: '7th', startTime: '২:১৫', endTime: '২:৪০' },
    { id: 'p8', order: 8, labelBn: '৮ম', labelEn: '8th', startTime: '২:৪০', endTime: '৩:০০' },
  ],
  updatedAt: new Date().toISOString(),
};

export const defaultSmsConfig: SmsGatewayConfig = {
  enabled: false,
  providerName: 'Custom HTTP SMS Gateway',
  apiUrl: '',
  httpMethod: 'POST',
  apiKey: '',
  senderId: '',
  toParam: 'to',
  messageParam: 'message',
  apiKeyParam: 'api_key',
  senderIdParam: 'senderid',
  extraParamsJson: '',
};

function mapCurriculumMappingsToSubjects(
  mappings: CurriculumSubjectMapping[],
  classes?: AcademicClass[],
  groups?: AcademicGroup[]
): SubjectItem[] {
  return mappings
    .filter(m => m.isActive !== false)
    .map(m =>
    linkSubjectIds(
      {
        id: m.id,
        code: m.subjectCode,
        name: m.name,
        nameBn: m.nameBn,
        shortName: m.shortName,
        shortNameBn: m.shortNameBn,
        classId: m.classId,
        className: m.className,
        groupId: m.groupId,
        fullMarks: m.fullMarks,
        passMarks: m.passMarks,
        cqMarks: m.cqMarks,
        cqPassMarks: m.cqPassMarks,
        mcqMarks: m.mcqMarks,
        mcqPassMarks: m.mcqPassMarks,
        practicalMarks: m.practicalMarks,
        practicalPassMarks: m.practicalPassMarks,
        continuousMarks: m.continuousMarks,
        weeklyPeriods: m.weeklyPeriods,
        subjectType: m.subjectType,
        electiveGroupId: m.electiveGroupId,
        isOptional: m.isOptional || m.subjectType === 'optional_4th',
        isActive: m.isActive !== false,
        groupName: m.groupName,
        passLogic: m.passLogic || 'individual_separator',
        cqMcqPassType: m.cqMcqPassType ?? (m.passLogic === 'individual_separator' || m.passLogic === 'component_33' ? 'separate' : 'combined'),
        paperPassType: m.paperPassType ?? ((m.combinedWithSubjectCode || m.combinedWithCode) ? 'combined' : undefined),
        combinedWithSubjectCode: m.combinedWithSubjectCode || m.combinedWithCode,
        combinedWithCode: m.combinedWithCode || m.combinedWithSubjectCode,
        combinedTotalMarks: m.combinedTotalMarks,
        combinedPassMarks: m.combinedPassMarks,
        combinedCqTotal: m.combinedCqTotal,
        combinedCqPass: m.combinedCqPass,
        grossPassNoteBn: m.grossPassNoteBn
      },
      { classes, groups }
    )
  );
}

/**
 * Bi-directionally synchronizes 2nd paper pairing within the same curriculum, class, and group
 * so that assigning or editing a paired paper automatically updates the partner paper and prevents conflicts.
 */
function reconcilePairedPapersInMappings(
  list: CurriculumSubjectMapping[],
  targetItem: CurriculumSubjectMapping,
  previousPartnerCode?: string
): CurriculumSubjectMapping[] {
  const normalizeGrp = (g?: string) => (!g || g === 'General' || g === 'Common') ? 'General' : g;
  const isSameScope = (m: CurriculumSubjectMapping) =>
    m.curriculumId === targetItem.curriculumId &&
    ((m.classId && targetItem.classId && m.classId === targetItem.classId) ||
     m.className === targetItem.className) &&
    normalizeGrp(m.groupName) === normalizeGrp(targetItem.groupName);

  const clearPairing = (m: CurriculumSubjectMapping): CurriculumSubjectMapping => ({
    ...m,
    combinedWithSubjectCode: undefined,
    combinedWithCode: undefined,
    paperPassType: undefined,
    combinedTotalMarks: undefined,
    combinedPassMarks: undefined,
    combinedCqTotal: undefined,
    combinedCqPass: undefined,
    passLogic: m.subjectType === 'continuous_assessment'
      ? 'continuous_non_gpa'
      : (m.cqMcqPassType === 'separate' ? 'individual_separator' : 'overall_simple')
  });

  const partnerCode = (targetItem.combinedWithSubjectCode || targetItem.combinedWithCode || '').trim();
  let updatedList = [...list];

  // 1. If targetItem had a previous partner that changed or was removed, unpair the old partner
  if (previousPartnerCode && previousPartnerCode !== partnerCode) {
    updatedList = updatedList.map(m =>
      isSameScope(m) && m.subjectCode === previousPartnerCode && m.id !== targetItem.id
        ? clearPairing(m)
        : m
    );
  }

  // 2. If targetItem has NO partner now, also unpair any subject in the same scope that was pointing to targetItem
  if (!partnerCode) {
    const cleanedTarget = clearPairing(targetItem);
    return updatedList.map(m => {
      if (m.id === targetItem.id) return cleanedTarget;
      const mPartner = (m.combinedWithSubjectCode || m.combinedWithCode || '').trim();
      if (isSameScope(m) && mPartner === targetItem.subjectCode) {
        return clearPairing(m);
      }
      return m;
    });
  }

  // 3. Partner code is specified: find the partner subject in the same class & group scope
  const partner = updatedList.find(m => isSameScope(m) && m.subjectCode === partnerCode && m.id !== targetItem.id);
  if (!partner) {
    return updatedList.map(m => (m.id === targetItem.id ? targetItem : m));
  }

  // If partner was previously paired with a third subject, unpair that third subject
  const partnerOldLink = (partner.combinedWithSubjectCode || partner.combinedWithCode || '').trim();
  if (partnerOldLink && partnerOldLink !== targetItem.subjectCode) {
    updatedList = updatedList.map(m =>
      isSameScope(m) && m.subjectCode === partnerOldLink && m.id !== partner.id && m.id !== targetItem.id
        ? clearPairing(m)
        : m
    );
  }

  const combTotal = (Number(targetItem.fullMarks) || 0) + (Number(partner.fullMarks) || 0);
  const combPass =
    (Number(targetItem.passMarks) || Math.ceil((Number(targetItem.fullMarks) || 0) * 0.33)) +
    (Number(partner.passMarks) || Math.ceil((Number(partner.fullMarks) || 0) * 0.33));
  const combCqTotal = (Number(targetItem.cqMarks) || 0) + (Number(partner.cqMarks) || 0);
  const combCqPass =
    (Number(targetItem.cqPassMarks) || Math.ceil((Number(targetItem.cqMarks) || 0) * 0.33)) +
    (Number(partner.cqPassMarks) || Math.ceil((Number(partner.cqMarks) || 0) * 0.33));
  const pPassType = targetItem.paperPassType || 'combined';

  const syncedTarget: CurriculumSubjectMapping = {
    ...targetItem,
    combinedWithSubjectCode: partner.subjectCode,
    combinedWithCode: partner.subjectCode,
    paperPassType: pPassType,
    passLogic: pPassType === 'combined'
      ? 'gross_combined'
      : (targetItem.cqMcqPassType === 'separate' ? 'individual_separator' : 'overall_simple'),
    combinedTotalMarks: combTotal,
    combinedPassMarks: combPass,
    combinedCqTotal: combCqTotal,
    combinedCqPass: combCqPass
  };

  const syncedPartner: CurriculumSubjectMapping = {
    ...partner,
    combinedWithSubjectCode: targetItem.subjectCode,
    combinedWithCode: targetItem.subjectCode,
    paperPassType: pPassType,
    passLogic: pPassType === 'combined'
      ? 'gross_combined'
      : (partner.cqMcqPassType === 'separate' ? 'individual_separator' : 'overall_simple'),
    combinedTotalMarks: combTotal,
    combinedPassMarks: combPass,
    combinedCqTotal: combCqTotal,
    combinedCqPass: combCqPass
  };

  return updatedList.map(m => {
    if (m.id === syncedTarget.id) return syncedTarget;
    if (m.id === syncedPartner.id) return syncedPartner;
    return m;
  });
}

export const useAppStore = create<AppState>()(
 persist(
 (set, get) => ({
 language: 'bn',
 setLanguage: (lang) => set({ language: lang }),

  followupCampaigns: [],
  addFollowupCampaign: (campaign) => {
    safePersist('followup', 'addFollowupCampaign', syncFollowupCampaignToDexie(campaign));
    set((state) => ({ followupCampaigns: [...(state.followupCampaigns || []), campaign] }));
  },
  updateFollowupCampaign: (id, campaign) => {
    set((state) => {
      const updated = (state.followupCampaigns || []).map((c) => (c.id === id ? { ...c, ...campaign } : c));
      const target = updated.find((c) => c.id === id);
      if (target) safePersist('followup', 'updateFollowupCampaign', syncFollowupCampaignToDexie(target));
      return { followupCampaigns: updated };
    });
  },
  deleteFollowupCampaign: (id) => {
    safePersist('followup', 'deleteFollowupCampaign', deleteFollowupCampaignFromDexie(id));
    set((state) => ({ followupCampaigns: (state.followupCampaigns || []).filter((c) => c.id !== id) }));
  },

  followupTeams: [],
  addFollowupTeam: (team) => {
    safePersist('followup', 'addFollowupTeam', syncFollowupTeamToDexie(team));
    set((state) => ({ followupTeams: [...(state.followupTeams || []), team] }));
  },
  updateFollowupTeam: (id, team) => {
    set((state) => {
      const updated = (state.followupTeams || []).map((t) => (t.id === id ? { ...t, ...team } : t));
      const target = updated.find((t) => t.id === id);
      if (target) safePersist('followup', 'updateFollowupTeam', syncFollowupTeamToDexie(target));
      return { followupTeams: updated };
    });
  },
  deleteFollowupTeam: (id) => {
    safePersist('followup', 'deleteFollowupTeam', deleteFollowupTeamFromDexie(id));
    set((state) => ({ followupTeams: (state.followupTeams || []).filter((t) => t.id !== id) }));
  },

  followupAssignments: [],
  addFollowupAssignment: (assignment) => {
    safePersist('followup', 'addFollowupAssignment', syncFollowupAssignmentToDexie(assignment));
    set((state) => ({ followupAssignments: [...(state.followupAssignments || []), assignment] }));
  },
  updateFollowupAssignment: (id, assignment) => {
    set((state) => {
      const updated = (state.followupAssignments || []).map((a) => (a.id === id ? { ...a, ...assignment } : a));
      const target = updated.find((a) => a.id === id);
      if (target) safePersist('followup', 'updateFollowupAssignment', syncFollowupAssignmentToDexie(target));
      return { followupAssignments: updated };
    });
  },
  deleteFollowupAssignment: (id) => {
    safePersist('followup', 'deleteFollowupAssignment', deleteFollowupAssignmentFromDexie(id));
    set((state) => ({ followupAssignments: (state.followupAssignments || []).filter((a) => a.id !== id) }));
  },
  bulkAddFollowupAssignments: (assignments) => {
    safePersist('followup', 'bulkAddFollowupAssignments', syncFollowupAssignmentsToDexie(assignments));
    set((state) => ({ followupAssignments: [...(state.followupAssignments || []), ...assignments] }));
  },

  
  followupVisits: [],
  addFollowupVisit: (visit) => {
    safePersist('followup', 'addFollowupVisit', syncFollowupVisitToDexie(visit));
    set((state) => ({ followupVisits: [...(state.followupVisits || []), visit] }));
  },
  completeFollowupVisitAtomic: (visit, assignmentId) => {
    set((state) => {
      // 1. Update assignment
      const updatedAssignments = (state.followupAssignments || []).map(a => 
        a.id === assignmentId ? { ...a, status: 'visited' as const, updatedAt: new Date().toISOString() } : a
      );
      
      // 2. Add visit
      const newVisits = [...(state.followupVisits || []), visit];

      // 3. Queue the Outbox item
      const outboxItem = {
        id: `sync_${Date.now()}_${Math.random().toString(36).substr(2,9)}`,
        entityType: 'FollowupVisit',
        entityId: visit.id,
        operation: 'create',
        payload: { visit, assignmentId },
        status: 'pending',
        retryCount: 0,
        createdAt: new Date().toISOString()
      };
      
      // We asynchronously write to Dexie for the queue
      syncFollowupVisitToDexie(visit).catch(() => {});
      
      const targetAssignment = updatedAssignments.find(a => a.id === assignmentId);
      if (targetAssignment) {
        syncFollowupAssignmentToDexie(targetAssignment).catch(() => {});
      }

      return {
        followupAssignments: updatedAssignments,
        followupVisits: newVisits
      };
    });
  },

  updateFollowupVisit: (id, visit) => {
    set((state) => {
      const updated = (state.followupVisits || []).map((v) => (v.id === id ? { ...v, ...visit } : v));
      const target = updated.find((v) => v.id === id);
      if (target) safePersist('followup', 'updateFollowupVisit', syncFollowupVisitToDexie(target));
      return { followupVisits: updated };
    });
  },
  deleteFollowupVisit: (id) => {
    safePersist('followup', 'deleteFollowupVisit', deleteFollowupVisitFromDexie(id));
    set((state) => ({ followupVisits: (state.followupVisits || []).filter((v) => v.id !== id) }));
  },


 institution: defaultInstitution,
 updateInstitution: (data) =>
  set((state) => {
    const next = { ...(state.institution || defaultInstitution), ...data };
    DatabaseProvider.saveSettings('institution', next).catch(e => console.warn('Desktop institution sync error:', e));
    return { institution: next };
  }),
 applyInstitutionProfile: (type, subtype, options = {}) =>
  set((state) => {
    const profile = getInstitutionProfile(type, subtype);
    const curInst = state.institution || defaultInstitution;
    const activeWings =
      options.wings && options.wings.length > 0
        ? options.wings
        : profile.defaultWings || [];
    const effectiveLevels = resolveEffectiveLevels(profile, activeWings);
    const nextInst: Institution = {
      ...curInst,
      institutionType: profile.type,
      institutionSubtype: profile.subtype,
      ownershipType: profile.ownershipType,
      managementType: profile.managementType,
      mpoStatus: profile.mpoStatus,
      educationLevels: effectiveLevels,
      academicWings: activeWings,
      curriculumProfileId: profile.curriculumProfileId,
      regulatoryAuthority: profile.regulatoryAuthorityEn,
      board: curInst.board || profile.defaultBoard,
      headmasterTitle: curInst.headmasterTitle || profile.headDesignation.nameEn,
      headmasterTitleBn: curInst.headmasterTitleBn || profile.headDesignation.nameBn,
      headmasterDesignationId: curInst.headmasterDesignationId || profile.headDesignation.id,
      institutionProfileVersion: INSTITUTION_PROFILE_SCHEMA_VERSION,
      institutionProfileConfirmed: options.markConfirmed ?? true,
      institutionProfileConfirmedAt: new Date().toISOString()
    };
    DatabaseProvider.saveSettings('institution', nextInst).catch(e => console.warn('Desktop institution profile sync error:', e));

    const patch: Partial<AppState> = { institution: nextInst };

    if (options.seedClassesIfEmpty) {
      const hasExistingStudents = (state.students || []).length > 0;
      if (!hasExistingStudents) {
        const profileClasses = buildClassesForInstitutionProfile(profile, activeWings);
        patch.academicClasses = profileClasses;
        syncClassesToDexie(profileClasses).catch(() => {});
        DatabaseProvider.saveSettings('academicClasses', profileClasses).catch(() => {});
      }
    }

    const effectiveClasses = patch.academicClasses || state.academicClasses || [];

    // Profile-driven idempotent master activation (designations, recruitment subjects, curriculum & subjects)
    if (options.activateMasterData !== false) {
      const institutionId = nextInst.id || nextInst.eiin || 'inst_local';
      const activated = buildIdempotentProfileActivation({
        institutionId,
        profile,
        wings: activeWings,
        existingDesignations: state.staffDesignations || [],
        existingStaff: state.staff || [],
        existingMasterSubjects: state.masterSubjects || COMPLETE_MASTER_SUBJECT_DIRECTORY,
        existingRecruitmentSubjects: state.staffSubjects || defaultStaffSubjects,
      });

      const curriculumActivated = buildAutomaticCurriculumActivation({
        profile,
        wings: activeWings,
        approvedSpecializedGroups: nextInst.approvedSpecializedGroups,
        academicClasses: effectiveClasses,
        academicGroups: state.academicGroups || [],
        existingCurriculums: state.curriculums || ALL_CURRICULUM_DEFINITIONS,
        existingMasterSubjects: activated.masterSubjects,
        existingMappings: state.curriculumMappings || defaultCurriculumMappings,
      });

      patch.staffDesignations = activated.staffDesignations;
      patch.staffSubjects = activated.staffSubjects;
      patch.curriculums = curriculumActivated.curriculums;
      patch.masterSubjects = curriculumActivated.masterSubjects;
      patch.curriculumMappings = curriculumActivated.curriculumMappings;
      patch.subjects = curriculumActivated.subjects;

      syncCurriculumsToDexie(curriculumActivated.curriculums).catch(() => {});
      syncMasterSubjectsToDexie(curriculumActivated.masterSubjects).catch(() => {});
      syncCurriculumMappingsToDexie(curriculumActivated.curriculumMappings).catch(() => {});
      syncEducationPolicyMasterToDexie({
        policies: POLICY_REGULATIONS,
        profiles: [...ALL_INSTITUTION_PROFILES],
        designations: GLOBAL_DESIGNATION_MASTER,
        mappings: GLOBAL_DESIGNATION_SUBJECT_MAPPINGS,
      }).catch(() => {});
      syncInstitutionActivationsToDexie({
        institutionId,
        designationActivations: activated.designationActivations,
        subjectActivations: activated.subjectActivations,
      }).catch(() => {});
    }

    return patch;
  }),
 learnedLocations: [...defaultDivisions, ...defaultDistricts, ...defaultUpazilas, ...defaultUnions],
 learnLocation: (loc) => set((state) => {
   const normalize = (s?: string) => (s || '').trim().toLowerCase();
   const locName = (loc.name || loc.nameBn || '').trim();
   const locNameBn = (loc.nameBn || loc.name || '').trim();
   if (!locName && !locNameBn) return state;

   const current = state.learnedLocations || [];
   const existingIndex = current.findIndex(l => {
     if ('id' in loc && loc.id && l.id === loc.id) return true;
     if (l.parentId === loc.parentId) {
       const sameEn = normalize(l.name) && normalize(locName) && normalize(l.name) === normalize(locName);
       const sameBn = normalize(l.nameBn) && normalize(locNameBn) && normalize(l.nameBn) === normalize(locNameBn);
       return sameEn || sameBn;
     }
     return false;
   });

   let nextLocations: LocationItem[];
   if (existingIndex >= 0) {
     nextLocations = current.map((l, idx) => idx === existingIndex ? { ...l, ...loc, name: locName || l.name, nameBn: locNameBn || l.nameBn } : l);
   } else {
     const newId = 'id' in loc && loc.id ? loc.id : `loc_${Date.now()}`;
     nextLocations = [...current, { ...loc, id: newId, name: locName, nameBn: locNameBn }];
   }

   DatabaseProvider.saveSettings('learnedLocations', nextLocations).catch(e => console.warn('Location save error:', e));
   return { learnedLocations: nextLocations };
 }),
 updateLocation: (id, data) => set((state) => {
   const nextLocations = (state.learnedLocations || []).map((l) => (l.id === id ? { ...l, ...data } : l));
   DatabaseProvider.saveSettings('learnedLocations', nextLocations).catch(e => console.warn('Location update error:', e));
   return { learnedLocations: nextLocations };
 }),
 cascadeUpdateLocationId: (oldId, newId, updatedData) => set((state) => {
   const cleanNewId = (newId || '').trim();
   if (!cleanNewId || oldId === cleanNewId) {
     if (updatedData) {
       const nextLocations = (state.learnedLocations || []).map((l) => (l.id === oldId ? { ...l, ...updatedData } : l));
       DatabaseProvider.saveSettings('learnedLocations', nextLocations).catch(e => console.warn('Cascade location error:', e));
       return { learnedLocations: nextLocations };
     }
     return state;
   }

 // 1. Update target location and children's parentId
 const newLearnedLocations = (state.learnedLocations || []).map((l) => {
 if (l.id === oldId) {
 return { ...l, ...(updatedData || {}), id: cleanNewId };
 }
 if (l.parentId === oldId) {
 return { ...l, parentId: cleanNewId };
 }
 return l;
 });

 // 2. Cascade to institution defaults
 const inst = state.institution || ({} as Institution);
 let instUpdated = false;
 const newInst = { ...inst };
 if (newInst.defaultDivision === oldId) { newInst.defaultDivision = cleanNewId; instUpdated = true; }
 if (newInst.defaultDistrict === oldId) { newInst.defaultDistrict = cleanNewId; instUpdated = true; }
 if (newInst.defaultUpazila === oldId) { newInst.defaultUpazila = cleanNewId; instUpdated = true; }
 if (newInst.defaultUnion === oldId) { newInst.defaultUnion = cleanNewId; instUpdated = true; }
 if (newInst.defaultPostOffice === oldId) { newInst.defaultPostOffice = cleanNewId; instUpdated = true; }
 if (newInst.defaultVillage === oldId) { newInst.defaultVillage = cleanNewId; instUpdated = true; }

 // 3. Cascade to students records
 const newStudents = (state.students || []).map((s) => {
 let modified = false;
 const upd: any = { ...s };

 if (s.divisionId === oldId) { 
 upd.divisionId = cleanNewId; 
 if (updatedData?.name) upd.division = updatedData.name;
 if (updatedData?.nameBn) upd.divisionBn = updatedData.nameBn;
 modified = true; 
 }
 if (s.districtId === oldId) { 
 upd.districtId = cleanNewId; 
 if (updatedData?.name) upd.district = updatedData.name;
 if (updatedData?.nameBn) upd.districtBn = updatedData.nameBn;
 modified = true; 
 }
 if (s.upazilaId === oldId) { 
 upd.upazilaId = cleanNewId; 
 if (updatedData?.name) upd.upazila = updatedData.name;
 if (updatedData?.nameBn) upd.upazilaBn = updatedData.nameBn;
 modified = true; 
 }
 if (s.unionId === oldId) { 
 upd.unionId = cleanNewId; 
 if (updatedData?.name) upd.union = updatedData.name;
 if (updatedData?.nameBn) upd.unionBn = updatedData.nameBn;
 modified = true; 
 }
 if (s.postOfficeId === oldId) { 
 upd.postOfficeId = cleanNewId; 
 if (updatedData?.name) upd.postOffice = updatedData.name;
 if (updatedData?.nameBn) upd.postOfficeBn = updatedData.nameBn;
 modified = true; 
 }
 if (s.villageId === oldId) { 
 upd.villageId = cleanNewId; 
 if (updatedData?.name) upd.village = updatedData.name;
 if (updatedData?.nameBn) upd.villageBn = updatedData.nameBn;
 modified = true; 
 }

 if (s.district === oldId) { upd.district = updatedData?.name || cleanNewId; modified = true; }
 if (s.upazila === oldId) { upd.upazila = updatedData?.name || cleanNewId; modified = true; }
 if (s.union === oldId) { upd.union = updatedData?.name || cleanNewId; modified = true; }
 if (s.postOffice === oldId) { upd.postOffice = updatedData?.name || cleanNewId; modified = true; }
 if (s.village === oldId) { upd.village = updatedData?.name || cleanNewId; modified = true; }

 if (s.presentDivisionId === oldId) { 
 upd.presentDivisionId = cleanNewId; 
 if (updatedData?.name) upd.presentDivision = updatedData.name;
 modified = true; 
 }
 if (s.presentDistrictId === oldId) { 
 upd.presentDistrictId = cleanNewId; 
 if (updatedData?.name) upd.presentDistrict = updatedData.name;
 modified = true; 
 }
 if (s.presentUpazilaId === oldId) { 
 upd.presentUpazilaId = cleanNewId; 
 if (updatedData?.name) upd.presentUpazila = updatedData.name;
 modified = true; 
 }
 if (s.presentUnionId === oldId) { 
 upd.presentUnionId = cleanNewId; 
 if (updatedData?.name) upd.presentUnion = updatedData.name;
 modified = true; 
 }
 if (s.presentPostOfficeId === oldId) { 
 upd.presentPostOfficeId = cleanNewId; 
 if (updatedData?.name) upd.presentPostOffice = updatedData.name;
 modified = true; 
 }
 if (s.presentVillageId === oldId) { 
 upd.presentVillageId = cleanNewId; 
 if (updatedData?.name) upd.presentVillage = updatedData.name;
 modified = true; 
 }

 if (s.presentDistrict === oldId) { upd.presentDistrict = updatedData?.name || cleanNewId; modified = true; }
 if (s.presentUpazila === oldId) { upd.presentUpazila = updatedData?.name || cleanNewId; modified = true; }
 if (s.presentUnion === oldId) { upd.presentUnion = updatedData?.name || cleanNewId; modified = true; }
 if (s.presentPostOffice === oldId) { upd.presentPostOffice = updatedData?.name || cleanNewId; modified = true; }
 if (s.presentVillage === oldId) { upd.presentVillage = updatedData?.name || cleanNewId; modified = true; }

 return modified ? upd : s;
 });

    DatabaseProvider.saveSettings('learnedLocations', newLearnedLocations).catch(e => console.warn('Cascade location error:', e));

    return {
      learnedLocations: newLearnedLocations,
      ...(instUpdated ? { institution: newInst } : {}),
      students: newStudents,
    };
  }),
  deleteLocation: (id) => set((state) => {
    const nextLocations = (state.learnedLocations || []).filter((l) => l.id !== id && l.parentId !== id);
    DatabaseProvider.saveSettings('learnedLocations', nextLocations).catch(e => console.warn('Location delete error:', e));
    return { learnedLocations: nextLocations };
  }),
  bulkAddLocations: (newLocs) => set((state) => {
    const normalize = (s?: string) => (s || '').trim().toLowerCase();
    const current = state.learnedLocations || [];
    const toAdd = newLocs.filter(n => !current.some(c => c.id === n.id || (normalize(c.name) === normalize(n.name) && c.parentId === n.parentId)));
    const nextLocations = [...current, ...toAdd];
    DatabaseProvider.saveSettings('learnedLocations', nextLocations).catch(e => console.warn('Bulk add location error:', e));
    return { learnedLocations: nextLocations };
  }),
  cleanJunkLocations: () => {
    const state = get();
    const defaults = [...defaultDivisions, ...defaultDistricts, ...defaultUpazilas, ...defaultUnions];
    const current = state.learnedLocations || [];
    
    const defaultsMap = new Map<string, LocationItem>();
    defaults.forEach(d => defaultsMap.set(d.id, d));
    
    let removedJunkCount = 0;
    let missingAddedCount = 0;
    
    const seenIds = new Set<string>();
    const seenParentNameKey = new Set<string>();
    const validItems: LocationItem[] = [];
    
    // 1. Seed all authentic standard national locations
    defaults.forEach(d => {
      seenIds.add(d.id);
      const key = `${d.parentId || 'root'}___${(d.name || '').trim().toLowerCase()}`;
      seenParentNameKey.add(key);
      validItems.push(d);
    });

    // Count how many defaults were missing from current
    const currentIdSet = new Set(current.map(c => c.id));
    defaults.forEach(d => {
      if (!currentIdSet.has(d.id)) {
        missingAddedCount++;
      }
    });
    
    // 2. Scan and preserve user custom post offices, villages, and custom entries
    current.forEach(item => {
      if (!item || !item.id || typeof item.id !== 'string') {
        removedJunkCount++;
        return;
      }
      
      const cleanId = item.id.trim();
      if (!cleanId) {
        removedJunkCount++;
        return;
      }
      
      // If it's a default item, check if user customized the display name
      if (defaultsMap.has(cleanId)) {
        const idx = validItems.findIndex(v => v.id === cleanId);
        if (idx >= 0 && (item.name || item.nameBn)) {
          validItems[idx] = { ...validItems[idx], ...item };
        }
        return;
      }
      
      const name = (item.name || '').trim();
      const nameBn = (item.nameBn || '').trim();
      if (!name && !nameBn) {
        removedJunkCount++;
        return;
      }
      
      // Reject duplicate IDs
      if (seenIds.has(cleanId)) {
        removedJunkCount++;
        return;
      }
      
      // Reject duplicate names under same parent
      const key = `${item.parentId || 'root'}___${name.toLowerCase()}`;
      if (name && seenParentNameKey.has(key)) {
        removedJunkCount++;
        return;
      }
      
      seenIds.add(cleanId);
      if (name) seenParentNameKey.add(key);
      validItems.push({
        ...item,
        id: cleanId,
        name: name || nameBn,
        nameBn: nameBn || name
      });
    });
    
    set({ learnedLocations: validItems });
    DatabaseProvider.saveSettings('learnedLocations', validItems).catch(() => {});
    return { total: validItems.length, removedJunk: removedJunkCount, missingAdded: missingAddedCount };
  },
  resetLocationsToDefaults: () => {
    const defaults = [...defaultDivisions, ...defaultDistricts, ...defaultUpazilas, ...defaultUnions];
    set({ learnedLocations: defaults });
    DatabaseProvider.saveSettings('learnedLocations', defaults).catch(() => {});
    return defaults.length;
  },

 // Master Lookups (ID-based, bilingual, immutable IDs)
 masterGenders: defaultMasterGenders,
 masterReligions: defaultMasterReligions,
 masterBloodGroups: defaultMasterBloodGroups,
 masterNationalities: defaultMasterNationalities,
 masterMaritalStatuses: defaultMasterMaritalStatuses,
 masterDisabilities: defaultMasterDisabilities,
 masterProfessions: defaultMasterProfessions,
 masterRelations: defaultMasterRelations,
 masterInstitutions: defaultMasterInstitutions,
 masterBoards: defaultMasterBoards,
 masterFacilities: defaultMasterFacilities,
 masterPublicExams: defaultMasterPublicExams,
 masterCommitteeTypes: defaultMasterCommitteeTypes,
 masterBankPayments: defaultMasterBankPayments,
 masterParas: defaultMasterParas,
 masterHouseNames: defaultMasterHouseNames,

 addMasterLookupItem: (category, item) => {
 const prefixMap: Record<MasterLookupCategory, string> = {
 gender: 'gen_',
 religion: 'rel_',
 bloodGroup: 'bg_',
 nationality: 'nat_',
 maritalStatus: 'ms_',
 disability: 'dis_',
 profession: 'prof_',
 relation: 'rel_',
 institution: 'inst_',
 board: 'board_',
 facility: 'fac_',
 publicExamType: 'pexam_',
 committeeType: 'comm_type_',
 bankPayment: 'bank_',
 para: 'para_',
 houseName: 'house_',
 };
 const prefix = prefixMap[category] || 'mst_';
 const cleanSlug = item.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'item';
 const customId = item.id ? item.id.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_') : '';
 const generatedId = customId || `${prefix}${cleanSlug}_${Date.now().toString(36)}`;
 
 const newItem: MasterLookupItem = {
 id: generatedId,
 name: item.name.trim(),
 nameBn: (item.nameBn || item.name).trim(),
 code: item.code ? item.code.trim().toUpperCase() : undefined,
 description: item.description?.trim(),
 isSystem: false,
 };

 const keyMap: Record<MasterLookupCategory, keyof AppState> = {
 gender: 'masterGenders',
 religion: 'masterReligions',
 bloodGroup: 'masterBloodGroups',
 nationality: 'masterNationalities',
 maritalStatus: 'masterMaritalStatuses',
 disability: 'masterDisabilities',
 profession: 'masterProfessions',
 relation: 'masterRelations',
 institution: 'masterInstitutions',
 board: 'masterBoards',
 facility: 'masterFacilities',
 publicExamType: 'masterPublicExams',
 committeeType: 'masterCommitteeTypes',
 bankPayment: 'masterBankPayments',
 para: 'masterParas',
 houseName: 'masterHouseNames',
 };

 const stateKey = keyMap[category];
 set((state) => {
 const list = (state[stateKey] as MasterLookupItem[]) || [];
 const existingIdx = list.findIndex(i =>
 i.id === newItem.id ||
 i.name.trim().toLowerCase() === newItem.name.toLowerCase() ||
 (i.nameBn && i.nameBn.trim().toLowerCase() === newItem.nameBn.toLowerCase())
 );
 let nextList: MasterLookupItem[];
 if (existingIdx >= 0) {
 nextList = [...list];
 nextList[existingIdx] = { ...nextList[existingIdx], ...newItem, id: nextList[existingIdx].id };
 } else {
 nextList = [...list, newItem];
 }
 DatabaseProvider.saveSettings(String(stateKey), nextList).catch(() => {});
 return { [stateKey]: nextList } as any;
 });

 return newItem;
 },

 updateMasterLookupItem: (category, id, data) => {
 const keyMap: Record<MasterLookupCategory, keyof AppState> = {
 gender: 'masterGenders',
 religion: 'masterReligions',
 bloodGroup: 'masterBloodGroups',
 nationality: 'masterNationalities',
 maritalStatus: 'masterMaritalStatuses',
 disability: 'masterDisabilities',
 profession: 'masterProfessions',
 relation: 'masterRelations',
 institution: 'masterInstitutions',
 board: 'masterBoards',
 facility: 'masterFacilities',
 publicExamType: 'masterPublicExams',
 committeeType: 'masterCommitteeTypes',
 bankPayment: 'masterBankPayments',
 para: 'masterParas',
 houseName: 'masterHouseNames',
 };
 const stateKey = keyMap[category];

 set((state) => {
 const currentList = (state[stateKey] as MasterLookupItem[]) || [];
 const oldItem = currentList.find(i => i.id === id);
 if (!oldItem) return state;

 // Immutable ID: keep original id
 const updatedList = currentList.map(item => 
 item.id === id ? { ...item, ...data, id } : item
 );

 const newName = data.name || oldItem.name;
 const newNameBn = data.nameBn || oldItem.nameBn;

 // Cascade to students if needed
 let updatedStudents = state.students || [];
 let studentsChanged = false;

 if (category === 'gender') {
 updatedStudents = updatedStudents.map(s => {
 if (s.genderId === id) {
 studentsChanged = true;
 return { ...s, gender: (newName === 'Female' ? 'Female' : newName === 'Other' ? 'Other' : 'Male') as any };
 }
 return s;
 });
 } else if (category === 'religion') {
 updatedStudents = updatedStudents.map(s => {
 if (s.religionId === id) {
 studentsChanged = true;
 return { ...s, religion: newName };
 }
 return s;
 });
 } else if (category === 'bloodGroup') {
 updatedStudents = updatedStudents.map(s => {
 if (s.bloodGroupId === id) {
 studentsChanged = true;
 return { ...s, bloodGroup: newName };
 }
 return s;
 });
 } else if (category === 'profession') {
 updatedStudents = updatedStudents.map(s => {
 let m = false;
 const n = { ...s };
 if (s.fatherProfessionId === id) { n.fatherProfession = newName; m = true; }
 if (s.motherProfessionId === id) { n.motherProfession = newName; m = true; }
 if (s.guardianProfessionId === id) { n.guardianProfession = newName; m = true; }
 if (m) { studentsChanged = true; return n; }
 return s;
 });
 } else if (category === 'relation') {
 updatedStudents = updatedStudents.map(s => {
 if (s.guardianRelationId === id) {
 studentsChanged = true;
 return { ...s, guardianRelation: newName };
 }
 return s;
 });
 } else if (category === 'institution') {
 updatedStudents = updatedStudents.map(s => {
 if (s.prevSchoolId === id) {
 studentsChanged = true;
 return { ...s, prevSchoolName: newName };
 }
 return s;
 });
 } else if (category === 'board') {
 updatedStudents = updatedStudents.map(s => {
 if (s.prevBoardId === id) {
 studentsChanged = true;
 return { ...s, prevBoard: newName };
 }
 return s;
 });
 } else if (category === 'facility') {
 updatedStudents = updatedStudents.map(s => {
 const facIds = getStudentFacilityIds(s, updatedList);
 if (s.specialFacilityId === id || facIds.includes(id)) {
 studentsChanged = true;
 return {
 ...s,
 ...buildStudentFacilitiesPatch(facIds.length > 0 ? facIds : [id], updatedList, true),
 };
 }
 return s;
 });
 } else if (category === 'para') {
 updatedStudents = updatedStudents.map(s => {
 let m = false;
 const n = { ...s };
 if (s.paraId === id) { n.para = newNameBn || newName; m = true; }
 if (s.presentParaId === id) { n.presentPara = newNameBn || newName; m = true; }
 if (m) { studentsChanged = true; return n; }
 return s;
 });
 } else if (category === 'houseName') {
 updatedStudents = updatedStudents.map(s => {
 let m = false;
 const n = { ...s };
 if (s.houseNameId === id) { n.houseNo = newNameBn || newName; m = true; }
 if (s.presentHouseNameId === id) { n.presentHouseNo = newNameBn || newName; m = true; }
 if (m) { studentsChanged = true; return n; }
 return s;
 });
 }

 DatabaseProvider.saveSettings(String(stateKey), updatedList).catch(() => {});
 if (studentsChanged) {
 safePersist('students', 'sync', syncStudentsToDexie(updatedStudents));
 DatabaseProvider.bulkInsertOrReplace('students', updatedStudents).catch(() => {});
 }

 return {
 [stateKey]: updatedList,
 ...(studentsChanged ? { students: updatedStudents } : {})
 } as any;
 });
 },

 deleteMasterLookupItem: (category, id) => {
 const keyMap: Record<MasterLookupCategory, keyof AppState> = {
 gender: 'masterGenders',
 religion: 'masterReligions',
 bloodGroup: 'masterBloodGroups',
 nationality: 'masterNationalities',
 maritalStatus: 'masterMaritalStatuses',
 disability: 'masterDisabilities',
 profession: 'masterProfessions',
 relation: 'masterRelations',
 institution: 'masterInstitutions',
 board: 'masterBoards',
 facility: 'masterFacilities',
 publicExamType: 'masterPublicExams',
 committeeType: 'masterCommitteeTypes',
 bankPayment: 'masterBankPayments',
 para: 'masterParas',
 houseName: 'masterHouseNames',
 };
 const stateKey = keyMap[category];

 set((state) => {
 const currentList = (state[stateKey] as MasterLookupItem[]) || [];
 const nextList = currentList.filter(item => item.id !== id);
 DatabaseProvider.saveSettings(String(stateKey), nextList).catch(() => {});
 return {
 [stateKey]: nextList
 } as any;
 });
 },

 bulkAddMasterLookupItems: (category, items) => {
 const keyMap: Record<MasterLookupCategory, keyof AppState> = {
 gender: 'masterGenders',
 religion: 'masterReligions',
 bloodGroup: 'masterBloodGroups',
 nationality: 'masterNationalities',
 maritalStatus: 'masterMaritalStatuses',
 disability: 'masterDisabilities',
 profession: 'masterProfessions',
 relation: 'masterRelations',
 institution: 'masterInstitutions',
 board: 'masterBoards',
 facility: 'masterFacilities',
 publicExamType: 'masterPublicExams',
 committeeType: 'masterCommitteeTypes',
 bankPayment: 'masterBankPayments',
 para: 'masterParas',
 houseName: 'masterHouseNames',
 };
 const stateKey = keyMap[category];

 set((state) => {
 const currentList = (state[stateKey] as MasterLookupItem[]) || [];
 const currentIds = new Set(currentList.map(i => i.id));
 const toAdd = items.filter(i => i.id && !currentIds.has(i.id));
 const nextList = [...currentList, ...toAdd];
 DatabaseProvider.saveSettings(String(stateKey), nextList).catch(() => {});
 return {
 [stateKey]: nextList
 } as any;
 });
 },

 resetMasterLookupCategory: (category) => {
 const defaultsMap: Record<MasterLookupCategory, { key: keyof AppState; defaults: MasterLookupItem[] }> = {
 gender: { key: 'masterGenders', defaults: defaultMasterGenders },
 religion: { key: 'masterReligions', defaults: defaultMasterReligions },
 bloodGroup: { key: 'masterBloodGroups', defaults: defaultMasterBloodGroups },
 nationality: { key: 'masterNationalities', defaults: defaultMasterNationalities },
 maritalStatus: { key: 'masterMaritalStatuses', defaults: defaultMasterMaritalStatuses },
 disability: { key: 'masterDisabilities', defaults: defaultMasterDisabilities },
 profession: { key: 'masterProfessions', defaults: defaultMasterProfessions },
 relation: { key: 'masterRelations', defaults: defaultMasterRelations },
 institution: { key: 'masterInstitutions', defaults: defaultMasterInstitutions },
 board: { key: 'masterBoards', defaults: defaultMasterBoards },
 facility: { key: 'masterFacilities', defaults: defaultMasterFacilities },
 publicExamType: { key: 'masterPublicExams', defaults: defaultMasterPublicExams },
 committeeType: { key: 'masterCommitteeTypes', defaults: defaultMasterCommitteeTypes },
 bankPayment: { key: 'masterBankPayments', defaults: defaultMasterBankPayments },
 para: { key: 'masterParas', defaults: defaultMasterParas },
 houseName: { key: 'masterHouseNames', defaults: defaultMasterHouseNames },
 };

 const target = defaultsMap[category];
 if (target) {
 DatabaseProvider.saveSettings(String(target.key), target.defaults).catch(() => {});
 set({ [target.key]: target.defaults } as any);
 }
 },

 scanJunkData: () => {
 const state = get();
 let duplicateLookupsCount = 0;
 let duplicateLocationsCount = 0;
 let orphanedDropdownValuesCount = 0;
 let unlinkedStudentReferencesCount = 0;
 let orphanedExamResultsCount = 0;
 const details: JunkScanReport['details'] = [];

 // 1. Master Lookups duplicates
 const categories: { key: MasterLookupCategory; nameBn: string; nameEn: string; list: MasterLookupItem[] }[] = [
 { key: 'religion', nameBn: 'ধর্ম', nameEn: 'Religion', list: state.masterReligions || [] },
 { key: 'bloodGroup', nameBn: 'রক্তের গ্রুপ', nameEn: 'Blood Group', list: state.masterBloodGroups || [] },
 { key: 'nationality', nameBn: 'জাতীয়তা', nameEn: 'Nationality', list: state.masterNationalities || [] },
 { key: 'gender', nameBn: 'লিঙ্গ', nameEn: 'Gender', list: state.masterGenders || [] },
 { key: 'maritalStatus', nameBn: 'বৈবাহিক অবস্থা', nameEn: 'Marital Status', list: state.masterMaritalStatuses || [] },
 { key: 'disability', nameBn: 'প্রতিবন্ধিতা', nameEn: 'Disability', list: state.masterDisabilities || [] },
 { key: 'profession', nameBn: 'পেশা', nameEn: 'Profession', list: state.masterProfessions || [] },
 { key: 'relation', nameBn: 'অভিভাবকের সম্পর্ক', nameEn: 'Relation', list: state.masterRelations || [] },
 { key: 'institution', nameBn: 'পূর্ববর্তী শিক্ষা প্রতিষ্ঠান', nameEn: 'Previous Institution', list: state.masterInstitutions || [] },
 { key: 'board', nameBn: 'শিক্ষা বোর্ড', nameEn: 'Board', list: state.masterBoards || [] },
 { key: 'facility', nameBn: 'বিশেষ সুবিধা', nameEn: 'Special Facility', list: state.masterFacilities || [] },
 { key: 'publicExamType', nameBn: 'পাবলিক পরীক্ষার তথ্য', nameEn: 'Public Exam Info', list: state.masterPublicExams || [] },
 { key: 'committeeType', nameBn: 'কমিটির ধরণ', nameEn: 'Committee Types', list: state.masterCommitteeTypes || [] },
 { key: 'bankPayment', nameBn: 'ব্যাংক ও পেমেন্ট', nameEn: 'Bank & Payment', list: state.masterBankPayments || [] },
 { key: 'para', nameBn: 'পাড়া / মহল্লা', nameEn: 'Para / Mahalla', list: state.masterParas || [] },
 { key: 'houseName', nameBn: 'বাড়ীর নাম', nameEn: 'House Name', list: state.masterHouseNames || [] },
 ];

 categories.forEach(cat => {
 const seen = new Set<string>();
 let catDups = 0;
 cat.list.forEach(item => {
 const keyName = item.name.trim().toLowerCase();
 const keyBn = item.nameBn?.trim();
 const comboKey = `${keyName}:::${keyBn}`;
 if (seen.has(comboKey) || (keyName && seen.has(keyName))) {
 catDups++;
 } else {
 seen.add(comboKey);
 if (keyName) seen.add(keyName);
 }
 });
 if (catDups > 0) {
 duplicateLookupsCount += catDups;
 details.push({
 category: cat.key,
 categoryBn: cat.nameBn,
 description: `Duplicate items found in ${cat.nameEn} master data`,
 descriptionBn: `${cat.nameBn} মাস্টার ডাটায় ${catDups} টি ডুপ্লিকেট তথ্য পাওয়া গেছে`,
 count: catDups
 });
 }
 });

 // 2. Duplicate locations
 const locMap = new Set<string>();
 (state.learnedLocations || []).forEach(loc => {
 const key = `${loc.parentId || 'root'}___${loc.name.trim().toLowerCase()}`;
 if (locMap.has(key)) {
 duplicateLocationsCount++;
 } else {
 locMap.add(key);
 }
 });
 if (duplicateLocationsCount > 0) {
 details.push({
 category: 'location',
 categoryBn: 'ঠিকানা ডাটাবেজ',
 description: `Duplicate learned location records`,
 descriptionBn: `ঠিকানা ডাটাবেজে ${duplicateLocationsCount} টি পুনরাবৃত্ত বা ডুপ্লিকেট ঠিকানা পাওয়া গেছে`,
 count: duplicateLocationsCount
 });
 }

 // 3. Orphaned / redundant saved strings
 const checkArr = (arr: string[] | undefined, name: string, nameBn: string) => {
 if (!arr) return;
 const seen = new Set<string>();
 let dups = 0;
 arr.forEach(s => {
 const t = s.trim();
 if (!t || seen.has(t.toLowerCase())) dups++;
 else seen.add(t.toLowerCase());
 });
 if (dups > 0) {
 orphanedDropdownValuesCount += dups;
 details.push({
 category: name,
 categoryBn: nameBn,
 description: `Redundant or blank entries in ${name}`,
 descriptionBn: `${nameBn} তালিকায় ${dups} টি অকার্যকর বা ফাঁকা এন্ট্রি`,
 count: dups
 });
 }
 };
 checkArr(state.savedProfessions, 'savedProfessions', 'সংরক্ষিত পেশা');
 checkArr(state.savedInstitutions, 'savedInstitutions', 'সংরক্ষিত প্রতিষ্ঠান');
 checkArr(state.savedBoards, 'savedBoards', 'সংরক্ষিত বোর্ড');
 checkArr(state.savedGuardianRelations, 'savedGuardianRelations', 'সংরক্ষিত সম্পর্ক');
 checkArr(state.savedClasses, 'savedClasses', 'সংরক্ষিত শ্রেণি');
 checkArr(state.savedPassingYears, 'savedPassingYears', 'সংরক্ষিত শিক্ষাবর্ষ');

 // 4. Student relational links
 (state.students || []).forEach(s => {
 let unlinked = false;
 if (s.class && !s.classId) unlinked = true;
 if (s.section && !s.sectionId) unlinked = true;
 if (s.group && !s.groupId) unlinked = true;
 if (s.session && !s.sessionId) unlinked = true;
 if (s.gender && !s.genderId) unlinked = true;
 if (s.religion && !s.religionId) unlinked = true;
 if (s.bloodGroup && !s.bloodGroupId) unlinked = true;
 if (s.prevSchoolName && !s.prevSchoolId) unlinked = true;
 if (s.prevBoard && !s.prevBoardId) unlinked = true;
 if (unlinked) unlinkedStudentReferencesCount++;
 });
 if (unlinkedStudentReferencesCount > 0) {
 details.push({
 category: 'studentRelations',
 categoryBn: 'শিক্ষার্থী আইডি রিলেশন',
 description: `Students with missing or unlinked master entity IDs`,
 descriptionBn: `${unlinkedStudentReferencesCount} জন শিক্ষার্থীর প্রোফাইলে মাস্টার আইডি সংযোগ প্রয়োজন`,
 count: unlinkedStudentReferencesCount
 });
 }

 // 5. Corrupted exam results
 const studentIdSet = new Set((state.students || []).map(s => s.id));
 const studentCustomIdSet = new Set((state.students || []).map(s => s.studentId));
 (state.examResults || []).forEach(er => {
 if (!er.studentId || (!studentIdSet.has(er.studentId) && !studentCustomIdSet.has(er.studentId))) {
 orphanedExamResultsCount++;
 }
 });
 if (orphanedExamResultsCount > 0) {
 details.push({
 category: 'examResults',
 categoryBn: 'পরীক্ষার ফলাফল',
 description: `Orphaned exam results without matching student`,
 descriptionBn: `${orphanedExamResultsCount} টি অভিভাবকহীন বা অসঙ্গতিপূর্ণ পরীক্ষার ফলাফল পাওয়া গেছে`,
 count: orphanedExamResultsCount
 });
 }

 const totalIssuesCount = duplicateLookupsCount + duplicateLocationsCount + orphanedDropdownValuesCount + unlinkedStudentReferencesCount + orphanedExamResultsCount;

 return {
 duplicateLookupsCount,
 duplicateLocationsCount,
 orphanedDropdownValuesCount,
 unlinkedStudentReferencesCount,
 orphanedExamResultsCount,
 totalIssuesCount,
 details
 };
 },

 cleanJunkData: () => {
 let lookupsDeduplicated = 0;
 let locationsDeduplicated = 0;
 let dropdownsCleaned = 0;
 let studentReferencesRepaired = 0;
 let examResultsCleaned = 0;

 set(state => {
 // 1. Deduplicate Master Lookups
 const cleanLookupList = (list: MasterLookupItem[] = []) => {
 const seen = new Map<string, MasterLookupItem>();
 const unique: MasterLookupItem[] = [];
 list.forEach(item => {
 const normEn = item.name?.trim().toLowerCase();
 const normBn = item.nameBn?.trim();
 const key = `${normEn}:::${normBn}`;
 if (!seen.has(key) && !seen.has(normEn)) {
 seen.set(key, item);
 if (normEn) seen.set(normEn, item);
 unique.push(item);
 } else {
 lookupsDeduplicated++;
 }
 });
 return unique;
 };

 const newGenders = cleanLookupList(state.masterGenders || defaultMasterGenders);
 const newReligions = cleanLookupList(state.masterReligions || defaultMasterReligions);
 const newBloodGroups = cleanLookupList(state.masterBloodGroups || defaultMasterBloodGroups);
 const newNationalities = cleanLookupList(state.masterNationalities || defaultMasterNationalities);
 const newMaritalStatuses = cleanLookupList(state.masterMaritalStatuses || defaultMasterMaritalStatuses);
 const newDisabilities = cleanLookupList(state.masterDisabilities || defaultMasterDisabilities);
 const newProfessions = cleanLookupList(state.masterProfessions || defaultMasterProfessions);
 const newRelations = cleanLookupList(state.masterRelations || defaultMasterRelations);
 const newInstitutions = cleanLookupList(state.masterInstitutions || defaultMasterInstitutions);
 const newBoards = cleanLookupList(state.masterBoards || defaultMasterBoards);
 const newFacilities = cleanLookupList(state.masterFacilities || defaultMasterFacilities);
 const newPublicExams = cleanLookupList(state.masterPublicExams || defaultMasterPublicExams);
 const newCommitteeTypes = cleanLookupList(state.masterCommitteeTypes || defaultMasterCommitteeTypes);
 const newBankPayments = cleanLookupList(state.masterBankPayments || defaultMasterBankPayments);
 const newParas = cleanLookupList(state.masterParas || defaultMasterParas);
 const newHouseNames = cleanLookupList(state.masterHouseNames || defaultMasterHouseNames);

  // 2. Deduplicate Locations & Reconcile National Defaults
  const defaults = [...defaultDivisions, ...defaultDistricts, ...defaultUpazilas, ...defaultUnions];
  const defaultsMap = new Map<string, LocationItem>();
  defaults.forEach(d => defaultsMap.set(d.id, d));

  const locSeen = new Set<string>();
  const idSeen = new Set<string>();
  const newLocations: LocationItem[] = [];

  // Seed authentic national locations first
  defaults.forEach(d => {
    idSeen.add(d.id);
    const key = `${d.parentId || 'root'}___${(d.name || '').trim().toLowerCase()}`;
    locSeen.add(key);
    newLocations.push(d);
  });

  // Preserve user custom additions
  (state.learnedLocations || []).forEach(loc => {
    if (!loc || !loc.id) {
      locationsDeduplicated++;
      return;
    }
    if (defaultsMap.has(loc.id)) {
      return;
    }
    const normName = (loc.name || loc.nameBn || '').trim().toLowerCase();
    const key = `${loc.parentId || 'root'}___${normName}`;
    if (!idSeen.has(loc.id) && (!normName || !locSeen.has(key))) {
      idSeen.add(loc.id);
      if (normName) locSeen.add(key);
      newLocations.push(loc);
    } else {
      locationsDeduplicated++;
    }
  });

  DatabaseProvider.saveSettings('learnedLocations', newLocations).catch(() => {});

 // 3. Clean string lists
 const cleanStrings = (arr: string[] = []) => {
 const seen = new Set<string>();
 const cleaned: string[] = [];
 arr.forEach(s => {
 const t = s?.trim();
 if (t && !seen.has(t.toLowerCase())) {
 seen.add(t.toLowerCase());
 cleaned.push(t);
 } else {
 dropdownsCleaned++;
 }
 });
 return cleaned;
 };

 const newSavedProfessions = cleanStrings(state.savedProfessions || defaultProfessions);
 const newSavedInstitutions = cleanStrings(state.savedInstitutions || defaultPreviousInstitutions);
 const newSavedBoards = cleanStrings(state.savedBoards || defaultBoards);
 const newSavedRelations = cleanStrings(state.savedGuardianRelations || defaultGuardianRelations);
 const newSavedClasses = cleanStrings(state.savedClasses || defaultPreviousClasses);
 const newSavedPassingYears = cleanStrings(state.savedPassingYears || ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018']);

 // 4. Re-link and repair all students
 const repairedStudents = (state.students || []).map(student => {
 const linked = linkStudentIds(student, {
 classes: state.academicClasses,
 sections: state.academicSections,
 groups: state.academicGroups,
 sessions: state.academicSessions,
 genders: newGenders,
 religions: newReligions,
 bloodGroups: newBloodGroups,
 nationalities: newNationalities,
 maritalStatuses: newMaritalStatuses,
 disabilities: newDisabilities,
 professions: newProfessions,
 relations: newRelations,
 institutions: newInstitutions,
 boards: newBoards,
 facilities: newFacilities,
 paras: newParas,
 houseNames: newHouseNames,
 locations: newLocations,
 });
 studentReferencesRepaired++;
 return linked;
 });

 // 5. Clean Exam Results
 const studentIdSet = new Set(repairedStudents.map(s => s.id));
 const studentCustomIdSet = new Set(repairedStudents.map(s => s.studentId));
 const validExamResults = (state.examResults || []).filter(er => {
 const isValid = er.studentId && (studentIdSet.has(er.studentId) || studentCustomIdSet.has(er.studentId));
 if (!isValid) examResultsCleaned++;
 return isValid;
 });

 // Async sync to Dexie
 safePersist('students', 'sync', syncStudentsToDexie(repairedStudents));
 safePersist('examResults', 'sync', syncExamResultsToDexie(validExamResults));

 return {
 masterGenders: newGenders,
 masterReligions: newReligions,
 masterBloodGroups: newBloodGroups,
 masterNationalities: newNationalities,
 masterMaritalStatuses: newMaritalStatuses,
 masterDisabilities: newDisabilities,
 masterProfessions: newProfessions,
 masterRelations: newRelations,
 masterInstitutions: newInstitutions,
 masterBoards: newBoards,
 masterFacilities: newFacilities,
 masterPublicExams: newPublicExams,
 masterCommitteeTypes: newCommitteeTypes,
 masterBankPayments: newBankPayments,
 masterParas: newParas,
 masterHouseNames: newHouseNames,
 learnedLocations: newLocations,
 savedProfessions: newSavedProfessions,
 savedInstitutions: newSavedInstitutions,
 savedBoards: newSavedBoards,
 savedGuardianRelations: newSavedRelations,
 savedClasses: newSavedClasses,
 savedPassingYears: newSavedPassingYears,
 students: repairedStudents,
 examResults: validExamResults,
 } as any;
 });

 const totalCleaned = lookupsDeduplicated + locationsDeduplicated + dropdownsCleaned + studentReferencesRepaired + examResultsCleaned;

 return {
 lookupsDeduplicated,
 locationsDeduplicated,
 dropdownsCleaned,
 studentReferencesRepaired,
 examResultsCleaned,
 totalCleaned
 };
 },

 students: [],
 addStudent: (student) => {
 set((state) => {
 const mergeMasterEntries = (
 existing: MasterLookupItem[],
 values: Array<string | undefined>,
 prefix: string
 ): { list: MasterLookupItem[]; changed: boolean } => {
 let list = existing;
 let changed = false;
 for (const raw of values) {
 const trimmed = (raw || '').trim();
 if (!trimmed) continue;
 const lower = trimmed.toLowerCase();
 const already = list.some(
 i => i.name.trim().toLowerCase() === lower || (i.nameBn && i.nameBn.trim().toLowerCase() === lower)
 );
 if (!already) {
 if (!changed) list = [...list];
 const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || Date.now().toString(36);
 list.push({
 id: `${prefix}${slug}_${Math.random().toString(36).slice(2, 6)}`,
 name: trimmed,
 nameBn: trimmed,
 isSystem: false,
 });
 changed = true;
 }
 }
 return { list, changed };
 };

 const paraSync = mergeMasterEntries(
 state.masterParas || defaultMasterParas,
 [student.para, student.presentPara],
 'para_'
 );
 const houseSync = mergeMasterEntries(
 state.masterHouseNames || defaultMasterHouseNames,
 [student.houseNo, student.presentHouseNo],
 'house_'
 );
 if (paraSync.changed) {
 DatabaseProvider.saveSettings('masterParas', paraSync.list).catch(() => {});
 }
 if (houseSync.changed) {
 DatabaseProvider.saveSettings('masterHouseNames', houseSync.list).catch(() => {});
 }

 const linked = linkStudentIds(student, {
 classes: state.academicClasses,
 sections: state.academicSections,
 groups: state.academicGroups,
 sessions: state.academicSessions,
 genders: state.masterGenders,
 religions: state.masterReligions,
 bloodGroups: state.masterBloodGroups,
 nationalities: state.masterNationalities,
 maritalStatuses: state.masterMaritalStatuses,
 disabilities: state.masterDisabilities,
 professions: state.masterProfessions,
 relations: state.masterRelations,
 institutions: state.masterInstitutions,
 boards: state.masterBoards,
 facilities: state.masterFacilities,
 paras: paraSync.list,
 houseNames: houseSync.list,
 locations: state.learnedLocations,
 });
 safePersist('students', 'sync', syncStudentToDexie(linked));
 DatabaseProvider.insertOrReplace('students', linked).catch(e => console.warn('Desktop student sync error:', e));

 const isBnLang = state.language !== 'en';
 const reciprocal = applyReciprocalSiblings(
 [linked, ...(state.students || [])],
 linked,
 undefined,
 isBnLang
 );
 reciprocal.touchedSiblings.forEach((sib) => {
 safePersist('students', 'sync', syncStudentToDexie(sib));
 DatabaseProvider.insertOrReplace('students', sib).catch(e => console.warn('Desktop reciprocal sibling sync error:', e));
 });

 return {
 students: reciprocal.students,
 ...(paraSync.changed ? { masterParas: paraSync.list } : {}),
 ...(houseSync.changed ? { masterHouseNames: houseSync.list } : {}),
 };
 });
 },
 updateStudent: (id, data) => {
 set((state) => {
 let nextParas = state.masterParas || defaultMasterParas;
 let parasChanged = false;
 let nextHouseNames = state.masterHouseNames || defaultMasterHouseNames;
 let housesChanged = false;

 const ensureMaster = (
 list: MasterLookupItem[],
 val: string | undefined,
 prefix: string
 ): { list: MasterLookupItem[]; changed: boolean } => {
 const trimmed = (val || '').trim();
 if (!trimmed) return { list, changed: false };
 const lower = trimmed.toLowerCase();
 if (list.some(i => i.name.trim().toLowerCase() === lower || (i.nameBn && i.nameBn.trim().toLowerCase() === lower))) {
 return { list, changed: false };
 }
 const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || Date.now().toString(36);
 return {
 list: [
 ...list,
 {
 id: `${prefix}${slug}_${Math.random().toString(36).slice(2, 6)}`,
 name: trimmed,
 nameBn: trimmed,
 isSystem: false,
 },
 ],
 changed: true,
 };
 };

 for (const pVal of [data.para, data.presentPara]) {
 const r = ensureMaster(nextParas, pVal, 'para_');
 if (r.changed) { nextParas = r.list; parasChanged = true; }
 }
 for (const hVal of [data.houseNo, data.presentHouseNo]) {
 const r = ensureMaster(nextHouseNames, hVal, 'house_');
 if (r.changed) { nextHouseNames = r.list; housesChanged = true; }
 }
 if (parasChanged) DatabaseProvider.saveSettings('masterParas', nextParas).catch(() => {});
 if (housesChanged) DatabaseProvider.saveSettings('masterHouseNames', nextHouseNames).catch(() => {});

 let previousTarget: Student | undefined;
 let updatedTarget: Student | undefined;
 const updatedStudents = (state.students || []).map((s) => {
 if (s.id === id) {
 previousTarget = s;
 const merged = { ...s, ...data };
 const linked = linkStudentIds(merged, {
 classes: state.academicClasses,
 sections: state.academicSections,
 groups: state.academicGroups,
 sessions: state.academicSessions,
 genders: state.masterGenders,
 religions: state.masterReligions,
 bloodGroups: state.masterBloodGroups,
 nationalities: state.masterNationalities,
 maritalStatuses: state.masterMaritalStatuses,
 disabilities: state.masterDisabilities,
 professions: state.masterProfessions,
 relations: state.masterRelations,
 institutions: state.masterInstitutions,
 boards: state.masterBoards,
 facilities: state.masterFacilities,
 paras: nextParas,
 houseNames: nextHouseNames,
 locations: state.learnedLocations,
 });
 updatedTarget = linked;
 safePersist('students', 'sync', syncStudentToDexie(linked));
 DatabaseProvider.insertOrReplace('students', linked).catch(e => console.warn('Desktop student sync error:', e));
 return linked;
 }
 return s;
 });

 let finalStudents = updatedStudents;
 if (updatedTarget) {
 const isBnLang = state.language !== 'en';
 const reciprocal = applyReciprocalSiblings(updatedStudents, updatedTarget, previousTarget, isBnLang);
 finalStudents = reciprocal.students;
 reciprocal.touchedSiblings.forEach((sib) => {
 safePersist('students', 'sync', syncStudentToDexie(sib));
 DatabaseProvider.insertOrReplace('students', sib).catch(e => console.warn('Desktop reciprocal sibling sync error:', e));
 });
 }

 return {
 students: finalStudents,
 ...(parasChanged ? { masterParas: nextParas } : {}),
 ...(housesChanged ? { masterHouseNames: nextHouseNames } : {}),
 };
 });
 },
 deleteStudent: (id) => {
 assertPermission('students:delete', 'Delete Student');
 safePersist('students', 'delete', deleteStudentFromDexie(id));
 DatabaseProvider.delete('students', id).catch(e => console.warn('Desktop student delete error:', e));
 set((state) => {
 const nextScholarships = (state.scholarships || []).filter((r) => r.studentId !== id);
 const nextExamResults = (state.examResults || []).filter((r) => r.studentId !== id);
 const nextFollowupAssignments = (state.followupAssignments || []).filter((a) => a.studentId !== id);
 const nextFollowupVisits = (state.followupVisits || []).filter((v) => v.studentId !== id);
 DatabaseProvider.saveSettings('scholarships', nextScholarships).catch(() => {});

 const isBnLang = state.language !== 'en';
 const cleaned = removeReciprocalSiblingsOnDelete(state.students || [], id, isBnLang);
 cleaned.touchedSiblings.forEach((sib) => {
 safePersist('students', 'sync', syncStudentToDexie(sib));
 DatabaseProvider.insertOrReplace('students', sib).catch(e => console.warn('Desktop reciprocal sibling cleanup error:', e));
 });

 return {
 students: cleaned.students,
 scholarships: nextScholarships,
 examResults: nextExamResults,
 followupAssignments: nextFollowupAssignments,
 followupVisits: nextFollowupVisits,
 };
 });
 },
 bulkAddStudents: (newStudents) => {
 set((state) => {
 const linked = newStudents.map(s => linkStudentIds(s, {
 classes: state.academicClasses,
 sections: state.academicSections,
 groups: state.academicGroups,
 sessions: state.academicSessions,
 genders: state.masterGenders,
 religions: state.masterReligions,
 bloodGroups: state.masterBloodGroups,
 nationalities: state.masterNationalities,
 maritalStatuses: state.masterMaritalStatuses,
 disabilities: state.masterDisabilities,
 professions: state.masterProfessions,
 relations: state.masterRelations,
 institutions: state.masterInstitutions,
 boards: state.masterBoards,
 facilities: state.masterFacilities,
 paras: state.masterParas,
 houseNames: state.masterHouseNames,
 locations: state.learnedLocations,
 }));
 safePersist('students', 'sync', syncStudentsToDexie(linked));
 DatabaseProvider.bulkInsertOrReplace('students', linked).catch(e => console.warn('Desktop bulk student sync error:', e));
 return { students: [...linked, ...(state.students || [])] };
 });
 },
 bulkUpdateStudents: (updatedStudents) => {
 set((state) => {
 const updatedMap = new Map((updatedStudents || []).map(s => [s.id, s]));
 const newStudents = (state.students || []).map(s => {
 const updated = updatedMap.get(s.id);
 if (updated) {
 const merged = { ...s, ...updated };
 return linkStudentIds(merged, {
 classes: state.academicClasses,
 sections: state.academicSections,
 groups: state.academicGroups,
 sessions: state.academicSessions,
 genders: state.masterGenders,
 religions: state.masterReligions,
 bloodGroups: state.masterBloodGroups,
 nationalities: state.masterNationalities,
 maritalStatuses: state.masterMaritalStatuses,
 disabilities: state.masterDisabilities,
 professions: state.masterProfessions,
 relations: state.masterRelations,
 institutions: state.masterInstitutions,
 boards: state.masterBoards,
 facilities: state.masterFacilities,
 paras: state.masterParas,
 houseNames: state.masterHouseNames,
 locations: state.learnedLocations,
 });
 }
 return s;
 });
 safePersist('students', 'sync', syncStudentsToDexie(newStudents));
 DatabaseProvider.bulkInsertOrReplace('students', newStudents).catch(e => console.warn('Desktop bulk student update error:', e));
 return { students: newStudents };
 });
 },
 
 scholarships: [],
      scholarshipSettings: {},
      updateScholarshipSettings: (settings) => set((state) => {
        const next = { ...(state.scholarshipSettings || {}), ...settings };
        DatabaseProvider.saveSettings('scholarshipSettings', next).catch(e => console.warn('Desktop scholarship settings sync error:', e));
        return { scholarshipSettings: next };
      }),
      authorityLogos: DEFAULT_AUTHORITY_LOGO_SLOTS,
      upsertAuthorityLogo: (item) => set((state) => {
        const current = mergeAuthorityLogoSlots(state.authorityLogos);
        const now = new Date().toISOString();
        const existsIdx = current.findIndex((x) => x.id === item.id || x.code === item.code);
        const normalized: AuthorityLogoItem = {
          ...item,
          id: item.id || `auth_${item.code || Date.now()}`,
          code: (item.code || item.id).trim(),
          logoDataUrl: item.logoDataUrl || '',
          updatedAt: now,
        };
        const next =
          existsIdx >= 0
            ? current.map((x, idx) => (idx === existsIdx ? { ...x, ...normalized } : x))
            : [...current, normalized];
        DatabaseProvider.saveSettings('authorityLogos', next).catch(e => console.warn('Desktop authorityLogos sync error:', e));
        return { authorityLogos: next };
      }),
      updateAuthorityLogoImage: (idOrCode, logoDataUrl) => set((state) => {
        const current = mergeAuthorityLogoSlots(state.authorityLogos);
        const now = new Date().toISOString();
        const next = current.map((x) =>
          x.id === idOrCode || x.code === idOrCode
            ? { ...x, logoDataUrl: logoDataUrl || '', updatedAt: now }
            : x
        );
        DatabaseProvider.saveSettings('authorityLogos', next).catch(e => console.warn('Desktop authorityLogos image sync error:', e));
        return { authorityLogos: next };
      }),
      deleteAuthorityLogo: (id) => set((state) => {
        const current = mergeAuthorityLogoSlots(state.authorityLogos);
        const target = current.find((x) => x.id === id);
        if (!target || target.isSystem) return { authorityLogos: current };
        const next = current.filter((x) => x.id !== id);
        DatabaseProvider.saveSettings('authorityLogos', next).catch(e => console.warn('Desktop authorityLogos delete sync error:', e));
        return { authorityLogos: next };
      }),
      websiteConfig: createDefaultWebsiteConfig(),
      updateWebsiteConfig: (updater) => set((state) => {
        const current = state.websiteConfig || createDefaultWebsiteConfig();
        const rawNext = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
        const next: WebsiteConfig = {
          ...rawNext,
          updatedAt: new Date().toISOString(),
        };
        DatabaseProvider.saveSettings('websiteConfig', next).catch((e) =>
          console.warn('Website config persistence sync error:', e)
        );
        return { websiteConfig: next };
      }),
      publishWebsiteSnapshot: (bundle, publishedByName) => {
        const current = get().websiteConfig || createDefaultWebsiteConfig();
        const prevMaxVersion = (current.snapshots || []).reduce(
          (max, snap) => Math.max(max, snap.version || 0),
          0
        );
        const now = new Date().toISOString();
        const snapshot: WebsitePublicationSnapshot = {
          id: `web_snap_${Date.now()}`,
          version: prevMaxVersion + 1,
          publishedAt: now,
          publishedByName: publishedByName || 'Administrator',
          contentHash: bundle.contentHash,
          bundle,
        };
        const next: WebsiteConfig = {
          ...current,
          publicationStatus: 'published',
          lastPublishedAt: now,
          lastPublishedHash: bundle.contentHash,
          lastPublishedBy: snapshot.publishedByName,
          snapshots: [snapshot, ...(current.snapshots || [])].slice(0, 5),
          updatedAt: now,
        };
        set({ websiteConfig: next });
        DatabaseProvider.saveSettings('websiteConfig', next).catch((e) =>
          console.warn('Website publish persistence sync error:', e)
        );
        try {
          localStorage.setItem('biddalok_public_website_snapshot', JSON.stringify(bundle));
        } catch {
          // ignore storage quota errors
        }
        return snapshot;
      },
      unpublishWebsite: () => set((state) => {
        const current = state.websiteConfig || createDefaultWebsiteConfig();
        const next: WebsiteConfig = {
          ...current,
          publicationStatus: 'unpublished',
          updatedAt: new Date().toISOString(),
        };
        DatabaseProvider.saveSettings('websiteConfig', next).catch((e) =>
          console.warn('Website unpublish persistence sync error:', e)
        );
        try {
          localStorage.removeItem('biddalok_public_website_snapshot');
        } catch {
          // ignore
        }
        return { websiteConfig: next };
      }),
      rollbackWebsiteSnapshot: (snapshotId) => {
        const current = get().websiteConfig || createDefaultWebsiteConfig();
        const target = (current.snapshots || []).find((s) => s.id === snapshotId);
        if (!target) return false;
        const now = new Date().toISOString();
        const next: WebsiteConfig = {
          ...current,
          publicationStatus: 'published',
          lastPublishedAt: now,
          lastPublishedHash: target.contentHash,
          lastPublishedBy: `${target.publishedByName} (Rollback v${target.version})`,
          snapshots: [target, ...(current.snapshots || []).filter((s) => s.id !== snapshotId)].slice(0, 5),
          updatedAt: now,
        };
        set({ websiteConfig: next });
        DatabaseProvider.saveSettings('websiteConfig', next).catch((e) =>
          console.warn('Website rollback persistence sync error:', e)
        );
        try {
          localStorage.setItem('biddalok_public_website_snapshot', JSON.stringify(target.bundle));
        } catch {
          // ignore
        }
        return true;
      },
 addScholarship: (record) => set((state) => {
   const getAwardKey = (type: string) => {
     if (type === 'PEC' || type === 'Ebtedaee') return 'primary';
     if (type === 'JSC' || type === 'JDC') return 'junior';
     if (type === 'SSC' || type === 'Dakhil') return 'secondary';
     if (type === 'HSC' || type === 'Alim') return 'higher_secondary';
     return type || 'other';
   };
   const recordAward = getAwardKey(record.examType);
   const existingIndex = (state.scholarships || []).findIndex(
     (s) => s.studentId === record.studentId && 
            getAwardKey(s.examType) === recordAward &&
            s.status !== 'Inactive' &&
            s.id !== record.id
   );

   let next: import('../types').ScholarshipRecord[];
   if (existingIndex !== -1) {
     const existing = state.scholarships[existingIndex];
     next = (state.scholarships || []).map((s, idx) => 
       idx === existingIndex 
         ? { ...existing, ...record, id: existing.id, updatedAt: new Date().toISOString() } 
         : s
     );
   } else {
     next = [record, ...(state.scholarships || [])];
   }
   const facilitiesList = ensureSystemMasterFacilities(state.masterFacilities);
   const revFac = findRevenueScholarshipFacilityItem(facilitiesList);
   const updatedStudents = (state.students || []).map(st =>
     st.id === record.studentId
       ? {
           ...st,
           hasScholarship: true,
           isScholarship: true,
           scholarship: true,
           ...addFacilityToStudent(st, revFac.id, facilitiesList, true),
         }
       : st
   );
   DatabaseProvider.saveSettings('scholarships', next).catch(e => console.warn('Desktop scholarship sync error:', e));
   return { scholarships: next, students: updatedStudents };
 }),
 updateScholarship: (id, record) => set((state) => {
   const next = (state.scholarships || []).map(r => r.id === id ? { ...r, ...record } : r);
   DatabaseProvider.saveSettings('scholarships', next).catch(e => console.warn('Desktop scholarship sync error:', e));
   return { scholarships: next };
 }),
  deleteScholarship: (id) => set((state) => {
    const target = (state.scholarships || []).find(r => r.id === id);
    const next = (state.scholarships || []).filter(r => r.id !== id);
    DatabaseProvider.saveSettings('scholarships', next).catch(e => console.warn('Desktop scholarship sync error:', e));
    let nextStudents = state.students;
    if (target) {
      const remainingForStudent = next.some(r => r.studentId === target.studentId);
      if (!remainingForStudent) {
        const facilitiesList = ensureSystemMasterFacilities(state.masterFacilities);
        nextStudents = (state.students || []).map(st =>
          st.id === target.studentId
            ? {
                ...st,
                hasScholarship: false,
                isScholarship: false,
                scholarship: false,
                ...removeFacilityFromStudent(
                  st,
                  (facId, item) =>
                    facId === 'fac_revenue_scholarship' ||
                    Boolean(item && isRevenueScholarshipFacilityItem(item)),
                  facilitiesList,
                  true
                ),
              }
            : st
        );
      }
    }
    return { scholarships: next, students: nextStudents };
  }),

  // PMEAT HSP উপবৃত্তি
  hspStipends: [],
  addHspStipend: (record) => set((state) => {
    const existingIndex = (state.hspStipends || []).findIndex(
      (s) => s.studentId === record.studentId && s.id !== record.id
    );
    let next;
    if (existingIndex !== -1) {
      const existing = state.hspStipends[existingIndex];
      next = (state.hspStipends || []).map((s, idx) =>
        idx === existingIndex ? { ...existing, ...record, id: existing.id, updatedAt: new Date().toISOString() } : s
      );
    } else {
      next = [record, ...(state.hspStipends || [])];
    }
    const facilitiesList = ensureSystemMasterFacilities(state.masterFacilities);
    const stipendFac = findStipendFacilityItem(facilitiesList);
    const updatedStudents = (state.students || []).map(st =>
      st.id === record.studentId
        ? {
            ...st,
            stipendEligible: true,
            isStipend: true,
            stipend: true,
            ...addFacilityToStudent(st, stipendFac.id, facilitiesList, true),
          }
        : st
    );
    DatabaseProvider.saveSettings('hspStipends', next).catch(e => console.warn('Desktop hspStipends sync error:', e));
    return { hspStipends: next, students: updatedStudents };
  }),
  updateHspStipend: (id, record) => set((state) => {
    const next = (state.hspStipends || []).map(r => r.id === id ? { ...r, ...record, updatedAt: new Date().toISOString() } : r);
    DatabaseProvider.saveSettings('hspStipends', next).catch(e => console.warn('Desktop hspStipends sync error:', e));
    return { hspStipends: next };
  }),
  deleteHspStipend: (id) => set((state) => {
    const target = (state.hspStipends || []).find(r => r.id === id);
    const next = (state.hspStipends || []).filter(r => r.id !== id);
    DatabaseProvider.saveSettings('hspStipends', next).catch(e => console.warn('Desktop hspStipends sync error:', e));
    let nextStudents = state.students;
    if (target) {
      const remainingForStudent = next.some(r => r.studentId === target.studentId);
      if (!remainingForStudent) {
        const facilitiesList = ensureSystemMasterFacilities(state.masterFacilities);
        nextStudents = (state.students || []).map(st =>
          st.id === target.studentId
            ? {
                ...st,
                stipendEligible: false,
                isStipend: false,
                stipend: false,
                ...removeFacilityFromStudent(
                  st,
                  (facId, item) =>
                    facId === 'fac_stipend' || Boolean(item && isStipendFacilityItem(item)),
                  facilitiesList,
                  true
                ),
              }
            : st
        );
      }
    }
    return { hspStipends: next, students: nextStudents };
  }),

  // অন্যান্য অভ্যন্তরীণ ও ট্রাস্টের বৃত্তি
  otherScholarships: [],
  addOtherScholarship: (record) => set((state) => {
    const next = [record, ...(state.otherScholarships || [])];
    const facilitiesList = ensureSystemMasterFacilities(state.masterFacilities);
    const otherFac = findOtherScholarshipFacilityItem(facilitiesList);
    const updatedStudents = (state.students || []).map(st =>
      st.id === record.studentId
        ? {
            ...st,
            ...addFacilityToStudent(st, otherFac.id, facilitiesList, true),
          }
        : st
    );
    DatabaseProvider.saveSettings('otherScholarships', next).catch(e => console.warn('Desktop otherScholarships sync error:', e));
    return { otherScholarships: next, students: updatedStudents };
  }),
  updateOtherScholarship: (id, record) => set((state) => {
    const next = (state.otherScholarships || []).map(r => r.id === id ? { ...r, ...record, updatedAt: new Date().toISOString() } : r);
    DatabaseProvider.saveSettings('otherScholarships', next).catch(e => console.warn('Desktop otherScholarships sync error:', e));
    return { otherScholarships: next };
  }),
  deleteOtherScholarship: (id) => set((state) => {
    const target = (state.otherScholarships || []).find(r => r.id === id);
    const next = (state.otherScholarships || []).filter(r => r.id !== id);
    DatabaseProvider.saveSettings('otherScholarships', next).catch(e => console.warn('Desktop otherScholarships sync error:', e));
    let nextStudents = state.students;
    if (target) {
      const remainingForStudent = next.some(r => r.studentId === target.studentId);
      if (!remainingForStudent) {
        const facilitiesList = ensureSystemMasterFacilities(state.masterFacilities);
        nextStudents = (state.students || []).map(st =>
          st.id === target.studentId
            ? {
                ...st,
                ...removeFacilityFromStudent(
                  st,
                  (facId, item) =>
                    facId === 'fac_other_scholarship' ||
                    Boolean(item && isOtherScholarshipFacilityItem(item)),
                  facilitiesList,
                  true
                ),
              }
            : st
        );
      }
    }
    return { otherScholarships: next, students: nextStudents };
  }),

 bulkDeleteStudents: (ids: string[]) => {
 safePersist('students', 'delete', deleteStudentsFromDexie(ids));
 DatabaseProvider.bulkDelete('students', ids).catch(e => console.warn('Desktop bulk student delete error:', e));
 set((state) => {
 const idSet = new Set(ids);
 const nextScholarships = (state.scholarships || []).filter((r) => !idSet.has(r.studentId));
 const nextExamResults = (state.examResults || []).filter((r) => !idSet.has(r.studentId));
 const nextFollowupAssignments = (state.followupAssignments || []).filter((a) => !idSet.has(a.studentId));
 const nextFollowupVisits = (state.followupVisits || []).filter((v) => !idSet.has(v.studentId));
 DatabaseProvider.saveSettings('scholarships', nextScholarships).catch(() => {});
 return {
 students: (state.students || []).filter((s) => !idSet.has(s.id)),
 scholarships: nextScholarships,
 examResults: nextExamResults,
 followupAssignments: nextFollowupAssignments,
 followupVisits: nextFollowupVisits,
 };
 });
 },

 staff: initialSampleStaff,
 addStaffMember: (member) => {
 safePersist('staff', 'sync', syncStaffMemberToDexie(member));
 DatabaseProvider.insertOrReplace('staff', member).catch(e => console.warn('Desktop staff sync error:', e));
 set((state) => ({ staff: [member, ...(state.staff || [])] }));
 },
 updateStaffMember: (id, data) => {
 set((state) => {
 const updated = (state.staff || []).map((m) => (m.id === id ? { ...m, ...data } : m));
 const target = updated.find(m => m.id === id);
 if (target) {
   safePersist('staff', 'sync', syncStaffMemberToDexie(target));
   DatabaseProvider.insertOrReplace('staff', target).catch(e => console.warn('Desktop staff sync error:', e));
 }
 return { staff: updated };
 });
 },
 deleteStaffMember: (id) => {
 safePersist('staff', 'delete', deleteStaffMemberFromDexie(id));
 DatabaseProvider.delete('staff', id).catch(e => console.warn('Desktop staff delete error:', e));
 set((state) => ({
 staff: (state.staff || []).filter((m) => m.id !== id),
 }));
 },
 bulkAddStaff: (newMembers) => {
 safePersist('staff', 'sync', syncStaffToDexie(newMembers));
 DatabaseProvider.bulkInsertOrReplace('staff', newMembers).catch(e => console.warn('Desktop bulk staff sync error:', e));
 set((state) => ({
 staff: [...newMembers, ...(state.staff || [])],
 }));
 },
 bulkUpdateStaff: (updatedMembers) => {
 safePersist('staff', 'sync', syncStaffToDexie(updatedMembers));
 DatabaseProvider.bulkInsertOrReplace('staff', updatedMembers).catch(e => console.warn('Desktop bulk staff update error:', e));
 set((state) => {
 const updatedMap = new Map((updatedMembers || []).map(m => [m.id, m]));
 return {
 staff: (state.staff || []).map(m => {
 const updated = updatedMap.get(m.id);
 return updated ? { ...m, ...updated } : m;
 })
 };
 });
 },
 updateStaffAttendanceStatus: (staffId, status, inTime, reason) =>
 set((state) => ({
 staff: (state.staff || []).map((m) =>
 m.id === staffId ? { ...m, todayAttendanceStatus: status, inTime, leaveReason: reason } : m
 )
 })),
 bulkUpdateStaffAttendance: (updates) =>
 set((state) => {
 const updateMap = new Map(updates.map(u => [u.id, u]));
 return {
 staff: (state.staff || []).map(m => {
 const u = updateMap.get(m.id);
 return u ? { ...m, todayAttendanceStatus: u.status, inTime: u.inTime, leaveReason: u.reason } : m;
 })
 };
 }),

 staffDesignations: defaultStaffDesignations,
 addStaffDesignation: (designation) =>
 set((state) => ({
 staffDesignations: [...(state.staffDesignations || defaultStaffDesignations), designation]
 })),
 updateStaffDesignation: (id, data) =>
 set((state) => ({
 staffDesignations: (state.staffDesignations || defaultStaffDesignations).map(d =>
 d.id === id ? { ...d, ...data } : d
 )
 })),
 deleteStaffDesignation: (id) =>
 set((state) => {
   const isReferenced = (state.staff || []).some((s) => s.designationId === id);
   if (isReferenced) {
     // Never delete referenced master records: deactivate for new assignments while preserving historical integrity
     return {
       staffDesignations: (state.staffDesignations || defaultStaffDesignations).map((d) =>
         d.id === id ? { ...d, isActive: false, isDiscontinued: true } : d
       ),
     };
   }
   return {
     staffDesignations: (state.staffDesignations || defaultStaffDesignations).filter((d) => d.id !== id),
   };
 }),
 resetStaffDesignations: () =>
 set((state) => {
   const inst = state.institution || defaultInstitution;
   const profile = getInstitutionProfile(inst.institutionType, inst.institutionSubtype);
   const activated = buildIdempotentProfileActivation({
     institutionId: inst.id || inst.eiin || 'inst_local',
     profile,
     wings: inst.academicWings,
     existingDesignations: [],
     existingStaff: state.staff || [],
     existingMasterSubjects: state.masterSubjects || defaultMasterSubjects,
     existingRecruitmentSubjects: state.staffSubjects || defaultStaffSubjects,
   });
   return { staffDesignations: activated.staffDesignations };
 }),

 // Designation Permissions for Role & Module Access Control
 designationPermissions: DEFAULT_DESIGNATION_PERMISSIONS,
 updateDesignationPermission: (designationId, allowedModules) =>
 set((state) => {
 const current = state.designationPermissions || DEFAULT_DESIGNATION_PERMISSIONS;
 const exists = current.some(p => p.designationId === designationId);
 if (exists) {
 return {
 designationPermissions: current.map(p =>
 p.designationId === designationId ? { ...p, allowedModules } : p
 )
 };
 }
 const desig = (state.staffDesignations || defaultStaffDesignations).find(d => d.id === designationId);
 const newPerm: DesignationPermission = {
 designationId,
 designationName: desig?.name || designationId,
 designationNameBn: desig?.nameBn || designationId,
 role: inferRoleFromDesignation(desig?.name, desig?.staffType === 'teaching'),
 allowedModules
 };
 return { designationPermissions: [...current, newPerm] };
 }),
 bulkUpdateDesignationPermissions: (permissions) =>
 set(() => ({ designationPermissions: permissions })),
 resetDesignationPermissions: () =>
 set(() => ({ designationPermissions: DEFAULT_DESIGNATION_PERMISSIONS })),

 staffSubjects: defaultStaffSubjects,
 addStaffSubject: (subject) =>
 set((state) => ({
 staffSubjects: [...(state.staffSubjects || defaultStaffSubjects), subject]
 })),
 updateStaffSubject: (id, data) =>
 set((state) => ({
 staffSubjects: (state.staffSubjects || defaultStaffSubjects).map(s =>
 s.id === id ? { ...s, ...data } : s
 )
 })),
 deleteStaffSubject: (id) =>
 set((state) => ({
 staffSubjects: (state.staffSubjects || defaultStaffSubjects).filter(s => s.id !== id)
 })),
 resetStaffSubjects: () =>
 set(() => ({ staffSubjects: defaultStaffSubjects })),

 managingCommittee: defaultManagingCommittee,
 managingCommitteesList: [],
  updateManagingCommittee: (committee) =>
    set((state) => {
      const base = state.managingCommittee || defaultManagingCommittee;
      const mergedMembers = committee.members ?? base.members ?? [];
      const rawStatus = committee.status ?? base.status;
      const resolvedHasCommittee =
        committee.hasCommittee ?? (base.hasCommittee || mergedMembers.length > 0 || Boolean(committee.titleBn || committee.title || committee.nameBn || committee.name));
      const resolvedStatus =
        rawStatus && rawStatus !== 'none'
          ? rawStatus
          : resolvedHasCommittee
          ? 'active'
          : 'none';
      const resolvedYear = committee.year || base.year || String(new Date().getFullYear());
      const resolvedId =
        committee.id || base.id || `comm_${resolvedYear.replace(/[^\w]+/g, '_')}_${Date.now().toString().slice(-4)}`;

      const updated: ManagingCommitteeInfo = {
        ...base,
        ...committee,
        id: resolvedId,
        year: resolvedYear,
        hasCommittee: resolvedHasCommittee,
        status: resolvedStatus,
        members: mergedMembers,
      };

      const existingList = (state.managingCommitteesList || []).filter((c) => Boolean(c && (c.id || (c.members && c.members.length > 0))));
      const foundIdx = existingList.findIndex(
        (c) => (c.id && c.id === updated.id) || (c.year && updated.year && c.year === updated.year)
      );
      let newList: ManagingCommitteeInfo[];
      if (foundIdx >= 0) {
        newList = [...existingList];
        newList[foundIdx] = updated;
      } else {
        newList = [...existingList, updated];
      }
      DatabaseProvider.bulkInsertOrReplace('managingCommitteesList', newList).catch(() => {});
      return {
        managingCommittee: updated,
        managingCommitteesList: newList,
      };
    }),
  addCommitteeMember: (member) =>
    set((state) => {
      const currentComm = state.managingCommittee || defaultManagingCommittee;
      const resolvedYear = currentComm.year || String(new Date().getFullYear());
      const resolvedId =
        currentComm.id || `comm_${resolvedYear.replace(/[^\w]+/g, '_')}_${Date.now().toString().slice(-4)}`;
      const normalizedStatus =
        !currentComm.status || currentComm.status === 'none' ? 'active' : currentComm.status;
      const normalizedMember: ManagingCommitteeMember = {
        ...member,
        status: member.isResigned ? 'resigned' : member.status || 'active',
      };
      const members = [...(currentComm.members || []), normalizedMember];
      const updated: ManagingCommitteeInfo = {
        ...currentComm,
        id: resolvedId,
        year: resolvedYear,
        hasCommittee: true,
        status: normalizedStatus,
        members,
      };
      const existingList = (state.managingCommitteesList || []).filter((c) => Boolean(c && (c.id || (c.members && c.members.length > 0))));
      const foundIdx = existingList.findIndex(
        (c) => (c.id && c.id === updated.id) || (c.year && updated.year && c.year === updated.year)
      );
      let newList: ManagingCommitteeInfo[];
      if (foundIdx >= 0) {
        newList = [...existingList];
        newList[foundIdx] = updated;
      } else {
        newList = [...existingList, updated];
      }
      DatabaseProvider.bulkInsertOrReplace('managingCommitteesList', newList).catch(() => {});
      return {
        managingCommittee: updated,
        managingCommitteesList: newList,
      };
    }),
  updateCommitteeMember: (id, data) =>
    set((state) => {
      const currentComm = state.managingCommittee || defaultManagingCommittee;
      const resolvedYear = currentComm.year || String(new Date().getFullYear());
      const resolvedId =
        currentComm.id || `comm_${resolvedYear.replace(/[^\w]+/g, '_')}_${Date.now().toString().slice(-4)}`;
      const normalizedStatus =
        !currentComm.status || currentComm.status === 'none' ? 'active' : currentComm.status;
      const members = (currentComm.members || []).map((m) =>
        m.id === id ? { ...m, ...data } : m
      );
      const updated: ManagingCommitteeInfo = {
        ...currentComm,
        id: resolvedId,
        year: resolvedYear,
        hasCommittee: true,
        status: normalizedStatus,
        members,
      };
      const existingList = (state.managingCommitteesList || []).filter((c) => Boolean(c && (c.id || (c.members && c.members.length > 0))));
      const foundIdx = existingList.findIndex(
        (c) => (c.id && c.id === updated.id) || (c.year && updated.year && c.year === updated.year)
      );
      let newList: ManagingCommitteeInfo[];
      if (foundIdx >= 0) {
        newList = [...existingList];
        newList[foundIdx] = updated;
      } else {
        newList = [...existingList, updated];
      }
      DatabaseProvider.bulkInsertOrReplace('managingCommitteesList', newList).catch(() => {});
      return {
        managingCommittee: updated,
        managingCommitteesList: newList,
      };
    }),
  deleteCommitteeMember: (id) =>
    set((state) => {
      const currentComm = state.managingCommittee || defaultManagingCommittee;
      const members = (currentComm.members || []).filter((m) => m.id !== id);
      const updated = { ...currentComm, members };
      const existingList = (state.managingCommitteesList || []).filter((c) => Boolean(c && (c.id || (c.members && c.members.length > 0))));
      const foundIdx = existingList.findIndex(
        (c) => (c.id && c.id === updated.id) || (c.year && updated.year && c.year === updated.year)
      );
      let newList: ManagingCommitteeInfo[];
      if (foundIdx >= 0) {
        newList = [...existingList];
        newList[foundIdx] = updated;
      } else {
        newList = [...existingList, updated];
      }
      DatabaseProvider.bulkInsertOrReplace('managingCommitteesList', newList).catch(() => {});
      return {
        managingCommittee: updated,
        managingCommitteesList: newList,
      };
    }),
  saveManagingCommitteeRecord: (committeeRecord) =>
    set((state) => {
      // PHASE 13: Enforce activation rules
      if (committeeRecord.status === 'active') {
        if (!committeeRecord.approvalResolutionNo || !committeeRecord.approvalDate) {
          throw new Error('Cannot activate committee without explicit approval resolution and date (Phase 13)');
        }
        // If it's a regular election, check evidence
        if (committeeRecord.committeeType === 'regular' && committeeRecord.electionState) {
          if (!committeeRecord.electionState.approvalAttachmentUrl) {
            throw new Error('Activation without required approval file/evidence is rejected (Phase 13)');
          }
        }
      }

      const existingList = state.managingCommitteesList || [state.managingCommittee || defaultManagingCommittee];
      const foundIdx = existingList.findIndex((c) => c.id === committeeRecord.id);
      let newList: ManagingCommitteeInfo[];
      if (foundIdx >= 0) {
        newList = [...existingList];
        newList[foundIdx] = committeeRecord;
      } else {
        newList = [...existingList, committeeRecord];
      }
      DatabaseProvider.bulkInsertOrReplace('managingCommitteesList', newList).catch(() => {});
      return {
        managingCommittee: committeeRecord,
        managingCommitteesList: newList,
      };
    }),
 deleteManagingCommitteeRecord: (id) =>
 set((state) => {
 const existingList = state.managingCommitteesList || [];
 const newList = existingList.filter(c => c.id !== id);
 
 let updatedCurrent = state.managingCommittee;
 if (updatedCurrent?.id === id) {
 updatedCurrent = newList.length > 0 ? newList[0] : defaultManagingCommittee;
 }
 
 return {
 managingCommittee: updatedCurrent,
 managingCommitteesList: newList,
 };
 }),

  subCommittees: [],
  addSubCommittee: (subComm) =>
    set((state) => {
      const existing = state.subCommittees || [];
      const updated = [...existing, subComm];
      DatabaseProvider.bulkInsertOrReplace('subCommittees', updated).catch(() => {});
      return { subCommittees: updated };
    }),
  updateSubCommittee: (id, data) =>
    set((state) => {
      const existing = state.subCommittees || [];
      const updated = existing.map((c) => (c.id === id ? { ...c, ...data, updatedAt: new Date().toISOString() } : c));
      DatabaseProvider.bulkInsertOrReplace('subCommittees', updated).catch(() => {});
      return { subCommittees: updated };
    }),
  deleteSubCommittee: (id) =>
    set((state) => {
      const existing = state.subCommittees || [];
      const updated = existing.filter((c) => c.id !== id);
      DatabaseProvider.bulkInsertOrReplace('subCommittees', updated).catch(() => {});
      return { subCommittees: updated };
    }),
  addSubCommitteeMember: (subCommId, member) =>
    set((state) => {
      const existing = state.subCommittees || [];
      const updated = existing.map((c) => {
        if (c.id !== subCommId) return c;
        const members = [...(c.members || []), member];
        return { ...c, members, updatedAt: new Date().toISOString() };
      });
      DatabaseProvider.bulkInsertOrReplace('subCommittees', updated).catch(() => {});
      return { subCommittees: updated };
    }),
  updateSubCommitteeMember: (subCommId, memberId, data) =>
    set((state) => {
      const existing = state.subCommittees || [];
      const updated = existing.map((c) => {
        if (c.id !== subCommId) return c;
        const members = (c.members || []).map((m) => (m.id === memberId ? { ...m, ...data } : m));
        return { ...c, members, updatedAt: new Date().toISOString() };
      });
      DatabaseProvider.bulkInsertOrReplace('subCommittees', updated).catch(() => {});
      return { subCommittees: updated };
    }),
  deleteSubCommitteeMember: (subCommId, memberId) =>
    set((state) => {
      const existing = state.subCommittees || [];
      const updated = existing.map((c) => {
        if (c.id !== subCommId) return c;
        const members = (c.members || []).filter((m) => m.id !== memberId);
        return { ...c, members, updatedAt: new Date().toISOString() };
      });
      DatabaseProvider.bulkInsertOrReplace('subCommittees', updated).catch(() => {});
      return { subCommittees: updated };
    }),
  activatePresetSubCommittees: (academicYear, presetKeys) =>
    set((state) => {
      const existing = state.subCommittees || [];
      const nowStr = new Date().toISOString().split('T')[0];
      const newItems: SubCommittee[] = [];

      for (const key of presetKeys) {
        const alreadyExists = existing.some(
          (c) => (c.presetKey === key || c.code === key) && c.academicYear === academicYear
        );
        if (!alreadyExists) {
          const preset = STANDARD_COMMITTEE_PRESETS.find((p) => p.presetKey === key);
          if (preset) {
            newItems.push({
              id: `sub_${preset.presetKey}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              presetKey: preset.presetKey,
              code: preset.presetKey,
              category: preset.category,
              name: preset.name,
              nameBn: preset.nameBn,
              descriptionBn: preset.descriptionBn,
              formationDate: nowStr,
              orderNo: `বিউবি/${academicYear}/উপ-কমিটি`,
              formationBasis: preset.formationBasis,
              formationBasisBn: preset.formationBasisBn,
              status: 'active',
              isMandatoryProtection: preset.isMandatoryProtection,
              academicYear: academicYear,
              members: [],
              remarks: preset.termsOfReference.join('\n')
            });
          }
        }
      }

      if (newItems.length === 0) return {};
      const updated = [...existing, ...newItems];
      DatabaseProvider.bulkInsertOrReplace('subCommittees', updated).catch(() => {});
      return { subCommittees: updated };
    }),
  cloneCommitteesToNewSession: (targetSession, sourceSession) =>
    set((state) => {
      const existingSub = state.subCommittees || [];
      const sourceSub = existingSub.filter((c) => c.academicYear === sourceSession);
      const nowStr = new Date().toISOString().split('T')[0];

      const clonedSub: SubCommittee[] = sourceSub.map((c) => ({
        ...c,
        id: `sub_${c.presetKey || 'custom'}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        academicYear: targetSession,
        formationDate: nowStr,
        status: 'active',
        members: (c.members || []).map((m) => ({
          ...m,
          id: `scm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          status: 'active'
        })),
        meetings: [],
        decisions: []
      }));

      const updatedSub = [...existingSub, ...clonedSub];
      DatabaseProvider.bulkInsertOrReplace('subCommittees', updatedSub).catch(() => {});

      let updatedMcList = state.managingCommitteesList || [];
      const sourceMc = updatedMcList.find((m) => m.year === sourceSession || (m as any).session === sourceSession) || state.managingCommittee;
      let newCurrentMc = state.managingCommittee;

      if (sourceMc && !updatedMcList.some((m) => m.year === targetSession || (m as any).session === targetSession)) {
        const clonedMc: any = {
          ...sourceMc,
          id: `comm_${Date.now()}`,
          year: targetSession,
          session: targetSession,
          startDate: nowStr,
          status: 'active',
          meetings: [],
          decisions: [],
          members: (sourceMc.members || []).map((m) => ({
            ...m,
            id: `mcm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            status: 'active'
          }))
        };
        updatedMcList = [...updatedMcList, clonedMc];
        newCurrentMc = clonedMc;
        DatabaseProvider.bulkInsertOrReplace('managingCommitteesList', updatedMcList).catch(() => {});
      }

      return {
        subCommittees: updatedSub,
        managingCommitteesList: updatedMcList,
        managingCommittee: newCurrentMc
      };
    }),

  masterBanks: defaultMasterBanks,
  addMasterBank: (bank) => {
    const newBank: BankMasterItem = {
      ...bank,
      id: 'bank_custom_' + Date.now(),
      branches: bank.branches || [],
      isCustom: true,
    };
    set((state) => ({
      masterBanks: [...(state.masterBanks || defaultMasterBanks), newBank],
    }));
    return newBank;
  },
  updateMasterBank: (id, bankData) =>
    set((state) => ({
      masterBanks: (state.masterBanks || defaultMasterBanks).map((b) =>
        b.id === id ? { ...b, ...bankData } : b
      ),
    })),
  deleteMasterBank: (id) =>
    set((state) => ({
      masterBanks: (state.masterBanks || defaultMasterBanks).filter((b) => b.id !== id),
    })),
  addMasterBranch: (bankId, branchData) => {
    const newBranch: BankBranchItem = {
      ...branchData,
      id: 'br_custom_' + Date.now(),
      bankId,
      isCustom: true,
    };
    set((state) => ({
      masterBanks: (state.masterBanks || defaultMasterBanks).map((b) =>
        b.id === bankId
          ? { ...b, branches: [...(b.branches || []), newBranch] }
          : b
      ),
    }));
    return newBranch;
  },
  updateMasterBranch: (bankId, branchId, branchData) =>
    set((state) => ({
      masterBanks: (state.masterBanks || defaultMasterBanks).map((b) =>
        b.id === bankId
          ? {
              ...b,
              branches: (b.branches || []).map((br) =>
                br.id === branchId ? { ...br, ...branchData } : br
              ),
            }
          : b
      ),
    })),
  deleteMasterBranch: (bankId, branchId) =>
    set((state) => ({
      masterBanks: (state.masterBanks || defaultMasterBanks).map((b) =>
        b.id === bankId
          ? {
              ...b,
              branches: (b.branches || []).filter((br) => br.id !== branchId),
            }
          : b
      ),
    })),
  resetMasterBanks: () =>
    set(() => ({
      masterBanks: defaultMasterBanks,
    })),

 classTeacherAssignments: initialClassTeacherAssignments,
 addClassTeacherAssignment: (assignment) =>
 set((state) => {
 const next = [assignment, ...(state.classTeacherAssignments || [])];
 safePersist('classTeacherAssignments', 'sync', syncClassTeacherAssignmentsToDexie(next));
 return { classTeacherAssignments: next };
 }),
 updateClassTeacherAssignment: (id, data) =>
 set((state) => {
 const next = (state.classTeacherAssignments || []).map(a =>
 a.id === id ? { ...a, ...data } : a
 );
 safePersist('classTeacherAssignments', 'sync', syncClassTeacherAssignmentsToDexie(next));
 return { classTeacherAssignments: next };
 }),
 deleteClassTeacherAssignment: (id) =>
 set((state) => {
 const next = (state.classTeacherAssignments || []).filter(a => a.id !== id);
 safePersist('general', 'delete', db.classTeacherAssignments.delete(id));
 return { classTeacherAssignments: next };
 }),
 bulkAddClassTeacherAssignments: (assignments) =>
 set((state) => {
 const next = [...assignments, ...(state.classTeacherAssignments || [])];
 safePersist('classTeacherAssignments', 'sync', syncClassTeacherAssignmentsToDexie(next));
 return { classTeacherAssignments: next };
 }),

 subjectTeacherAssignments: initialSubjectTeacherAssignments,
 addSubjectTeacherAssignment: (assignment) =>
 set((state) => {
 const next = [assignment, ...(state.subjectTeacherAssignments || [])];
 safePersist('subjectTeacherAssignments', 'sync', syncSubjectTeacherAssignmentsToDexie(next));
 return { subjectTeacherAssignments: next };
 }),
 updateSubjectTeacherAssignment: (id, data) =>
 set((state) => {
 const next = (state.subjectTeacherAssignments || []).map(a =>
 a.id === id ? { ...a, ...data } : a
 );
 safePersist('subjectTeacherAssignments', 'sync', syncSubjectTeacherAssignmentsToDexie(next));
 return { subjectTeacherAssignments: next };
 }),
 deleteSubjectTeacherAssignment: (id) =>
 set((state) => {
 const next = (state.subjectTeacherAssignments || []).filter(a => a.id !== id);
 safePersist('general', 'delete', db.subjectTeacherAssignments.delete(id));
 return { subjectTeacherAssignments: next };
 }),
 bulkAddSubjectTeacherAssignments: (assignments) =>
 set((state) => {
 const next = [...assignments, ...(state.subjectTeacherAssignments || [])];
 safePersist('subjectTeacherAssignments', 'sync', syncSubjectTeacherAssignmentsToDexie(next));
 return { subjectTeacherAssignments: next };
 }),

 payrollMonthlySheets: initialSamplePayroll,
 addPayrollSheet: (sheet) =>
 set((state) => {
 const next = [sheet, ...(state.payrollMonthlySheets || [])];
 safePersist('payroll', 'sync', syncPayrollSheetsToDexie(next));
 return { payrollMonthlySheets: next };
 }),
 updatePayrollSheet: (id, data) =>
 set((state) => {
 const next = (state.payrollMonthlySheets || []).map(p =>
 p.id === id ? { ...p, ...data } : p
 );
 safePersist('payroll', 'sync', syncPayrollSheetsToDexie(next));
 return { payrollMonthlySheets: next };
 }),
 deletePayrollSheet: (id) =>
 set((state) => {
 const next = (state.payrollMonthlySheets || []).filter(p => p.id !== id);
 safePersist('general', 'delete', db.payrollMonthlySheets.delete(id));
 return { payrollMonthlySheets: next };
 }),

 financialTransactions: (typeof process !== 'undefined' && process.env?.NODE_ENV === 'test') || import.meta.env?.DEV ? INITIAL_FINANCE_TRANSACTIONS : [],
 addFinancialTransaction: (tx) => {
 assertPermission('finance:create', 'Create Financial Transaction');
 set((state) => {
 const next = [tx, ...(state.financialTransactions || [])];
 safePersist('finance', 'sync', syncFinancialTransactionToDexie(tx));
 return { financialTransactions: next };
 });
 },
 updateFinancialTransaction: (id, data) =>
 set((state) => {
 const next = (state.financialTransactions || []).map(t =>
 t.id === id ? { ...t, ...data } : t
 );
 const updated = next.find(t => t.id === id);
 if (updated) safePersist('finance', 'sync', syncFinancialTransactionToDexie(updated));
 return { financialTransactions: next };
 }),
 deleteFinancialTransaction: (id) => {
 assertPermission('finance:delete', 'Delete Financial Transaction');
 set((state) => {
 const next = (state.financialTransactions || []).filter(t => t.id !== id);
 safePersist('finance', 'delete', deleteFinancialTransactionFromDexie(id));
 return { financialTransactions: next };
 });
 },
 bulkAddFinancialTransactions: (txs) =>
 set((state) => {
 const next = [...txs, ...(state.financialTransactions || [])];
 safePersist('finance', 'sync', syncFinancialTransactionsToDexie(txs));
 return { financialTransactions: next };
 }),

 academicSessions: defaultSessions,
 addAcademicSession: (sess) => {
 safePersist('academicSessions', 'sync', syncSessionToDexie(sess));
 set((state) => {
   const next = [...(state.academicSessions || defaultSessions), sess];
   DatabaseProvider.saveSettings('academicSessions', next).catch(e => console.warn('Desktop session sync error:', e));
   return { academicSessions: next };
 });
 },
 updateAcademicSession: (id, data) =>
 set((state) => {
 const currentSessions = state.academicSessions || defaultSessions;
 const oldSess = currentSessions.find(s => s.id === id);
 const newSessions = currentSessions.map((s) => (s.id === id ? { ...s, ...data } : s));
 const primaryName = data.name || (oldSess ? oldSess.name : '');

 // Cascade session update to students
 const updatedStudents = (state.students || []).map(s => {
 const isTarget = s.sessionId === id || (oldSess && (s.session === oldSess.name || s.session === oldSess.nameBn));
 if (isTarget) {
 return {
 ...s,
 sessionId: id,
 session: primaryName || s.session
 };
 }
 return s;
 });

 // Cascade session update to exam results
 const updatedResults = (state.examResults || []).map(res => {
 const isTarget = res.sessionId === id || (oldSess && (res.session === oldSess.name || res.session === oldSess.nameBn));
 if (isTarget) {
 return {
 ...res,
 sessionId: id,
 session: primaryName || res.session
 };
 }
 return res;
 });

 safePersist('academicSessions', 'sync', syncSessionsToDexie(newSessions));
 safePersist('students', 'sync', syncStudentsToDexie(updatedStudents));
 safePersist('examResults', 'sync', syncExamResultsToDexie(updatedResults));
 DatabaseProvider.saveSettings('academicSessions', newSessions).catch(e => console.warn('Desktop session sync error:', e));

 return {
 academicSessions: newSessions,
 students: updatedStudents,
 examResults: updatedResults
 };
 }),
 deleteAcademicSession: (id) => {
 safePersist('academicSessions', 'delete', deleteSessionFromDexie(id));
 set((state) => {
   const next = (state.academicSessions || defaultSessions).filter((s) => s.id !== id);
   DatabaseProvider.saveSettings('academicSessions', next).catch(e => console.warn('Desktop session sync error:', e));
   return { academicSessions: next };
 });
 },
 setDefaultSession: (id) =>
 set((state) => {
 const next = (state.academicSessions || defaultSessions).map((s) => ({ ...s, isDefault: s.id === id }));
 safePersist('academicSessions', 'sync', syncSessionsToDexie(next));
 DatabaseProvider.saveSettings('academicSessions', next).catch(e => console.warn('Desktop session sync error:', e));
 return { academicSessions: next };
 }),

 admissionYears: defaultAdmissionYears,
 addAdmissionYear: (yr) => {
 safePersist('admissionYears', 'sync', syncAdmissionYearToDexie(yr));
 set((state) => {
   const next = [...(state.admissionYears || defaultAdmissionYears), yr];
   DatabaseProvider.saveSettings('admissionYears', next).catch(e => console.warn('Desktop year sync error:', e));
   return { admissionYears: next };
 });
 },
 updateAdmissionYear: (id, data) =>
 set((state) => {
 const currentYears = state.admissionYears || defaultAdmissionYears;
 const oldYr = currentYears.find((y) => y.id === id);
 const newYears = currentYears.map((y) => (y.id === id ? { ...y, ...data } : y));
 const primaryYear = data.year || (oldYr ? oldYr.year : '');

 const updatedStudents = (state.students || []).map((s) => {
 if (oldYr && (s.year === oldYr.year || s.year === oldYr.yearBn)) {
 return {
 ...s,
 year: primaryYear || s.year,
 };
 }
 return s;
 });

 safePersist('admissionYears', 'sync', syncAdmissionYearsToDexie(newYears));
 safePersist('students', 'sync', syncStudentsToDexie(updatedStudents));
 DatabaseProvider.saveSettings('admissionYears', newYears).catch(e => console.warn('Desktop year sync error:', e));

 return {
 admissionYears: newYears,
 students: updatedStudents,
 };
 }),
 deleteAdmissionYear: (id) => {
 safePersist('admissionYears', 'delete', deleteAdmissionYearFromDexie(id));
 set((state) => {
   const next = (state.admissionYears || defaultAdmissionYears).filter((y) => y.id !== id);
   DatabaseProvider.saveSettings('admissionYears', next).catch(e => console.warn('Desktop year sync error:', e));
   return { admissionYears: next };
 });
 },
 setDefaultAdmissionYear: (id) =>
 set((state) => {
 const next = (state.admissionYears || defaultAdmissionYears).map((y) => ({ ...y, isDefault: y.id === id }));
 safePersist('admissionYears', 'sync', syncAdmissionYearsToDexie(next));
 DatabaseProvider.saveSettings('admissionYears', next).catch(e => console.warn('Desktop year sync error:', e));
 return { admissionYears: next };
 }),

 academicClasses: defaultClasses,
 addAcademicClass: (cls) => {
 safePersist('academicClasses', 'sync', syncClassToDexie(cls));
 set((state) => {
   const next = [...(state.academicClasses || defaultClasses), cls];
   DatabaseProvider.saveSettings('academicClasses', next).catch(e => console.warn('Desktop classes sync error:', e));
   return { academicClasses: next };
 });
 },
 updateAcademicClass: (id, data) => 
 set((state) => {
 const currentClasses = state.academicClasses || defaultClasses;
 const oldCls = currentClasses.find(c => c.id === id);
 const newClasses = currentClasses.map((c) => (c.id === id ? { ...c, ...data } : c));
 const newName = data.name || (oldCls ? oldCls.name : '');
 const newNameBn = data.nameBn || (oldCls ? oldCls.nameBn : '');
 const primaryName = newName || newNameBn;

 // Cascade update to students
 const updatedStudents = (state.students || []).map(s => {
 const isTarget = s.classId === id || (oldCls && (s.class === oldCls.name || s.class === oldCls.nameBn));
 if (isTarget) {
 return {
 ...s,
 classId: id,
 class: primaryName || s.class
 };
 }
 return s;
 });

 // Cascade update to subjects
 const updatedSubjects = (state.subjects || []).map(sub => {
 const isTarget = sub.classId === id || (oldCls && (sub.className === oldCls.name || sub.className === oldCls.nameBn));
 if (isTarget) {
 return {
 ...sub,
 classId: id,
 className: primaryName || sub.className
 };
 }
 return sub;
 });

 // Cascade update to exam routines
 const updatedRoutines = (state.examRoutines || []).map(rt => {
 const isTarget = rt.classId === id || (oldCls && (rt.className === oldCls.name || rt.className === oldCls.nameBn));
 if (isTarget) {
 return {
 ...rt,
 classId: id,
 className: primaryName || rt.className
 };
 }
 return rt;
 });

 // Cascade update to exam results
 const updatedResults = (state.examResults || []).map(res => {
 const isTarget = res.classId === id || (oldCls && (res.className === oldCls.name || res.className === oldCls.nameBn));
 if (isTarget) {
 return {
 ...res,
 classId: id,
 className: primaryName || res.className
 };
 }
 return res;
 });

 safePersist('academicClasses', 'sync', syncClassesToDexie(newClasses));
 safePersist('students', 'sync', syncStudentsToDexie(updatedStudents));
 safePersist('examResults', 'sync', syncExamResultsToDexie(updatedResults));
 DatabaseProvider.saveSettings('academicClasses', newClasses).catch(e => console.warn('Desktop classes sync error:', e));
 DatabaseProvider.bulkInsertOrReplace('students', updatedStudents).catch(e => console.warn('Desktop students class sync error:', e));

 return {
 academicClasses: newClasses,
 students: updatedStudents,
 subjects: updatedSubjects,
 examRoutines: updatedRoutines,
 examResults: updatedResults
 };
 }),
 deleteAcademicClass: (id) => {
 safePersist('academicClasses', 'delete', deleteClassFromDexie(id));
 set((state) => {
   const next = (state.academicClasses || defaultClasses).filter((c) => c.id !== id);
   DatabaseProvider.saveSettings('academicClasses', next).catch(e => console.warn('Desktop classes sync error:', e));
   return { academicClasses: next };
 });
 },
 setDefaultClass: (id) =>
 set((state) => {
 const next = (state.academicClasses || defaultClasses).map((c) => ({ ...c, isDefault: c.id === id }));
 safePersist('academicClasses', 'sync', syncClassesToDexie(next));
 DatabaseProvider.saveSettings('academicClasses', next).catch(e => console.warn('Desktop classes sync error:', e));
 return { academicClasses: next };
 }),

 academicGroups: defaultGroups,
 addAcademicGroup: (grp) => {
 safePersist('academicGroups', 'sync', syncGroupToDexie(grp));
 set((state) => {
   const next = [...(state.academicGroups || defaultGroups), grp];
   DatabaseProvider.saveSettings('academicGroups', next).catch(e => console.warn('Desktop group sync error:', e));
   return { academicGroups: next };
 });
 },
 updateAcademicGroup: (id, data) =>
 set((state) => {
 const currentGroups = state.academicGroups || defaultGroups;
 const oldGrp = currentGroups.find(g => g.id === id);
 const newGroups = currentGroups.map((g) => (g.id === id ? { ...g, ...data } : g));
 const primaryName = data.name || (oldGrp ? oldGrp.name : '');

 // Cascade update to students
 const updatedStudents = (state.students || []).map(s => {
 const isTarget = s.groupId === id || (oldGrp && (s.group === oldGrp.name || s.group === oldGrp.nameBn));
 if (isTarget) {
 return {
 ...s,
 groupId: id,
 group: primaryName || s.group
 };
 }
 return s;
 });

 // Cascade update to subjects
 const updatedSubjects = (state.subjects || []).map(sub => {
 const isTarget = sub.groupId === id || (oldGrp && (sub.groupName === oldGrp.name || sub.groupName === oldGrp.nameBn));
 if (isTarget) {
 return {
 ...sub,
 groupId: id,
 groupName: primaryName || sub.groupName
 };
 }
 return sub;
 });

 // Cascade update to exam results
 const updatedResults = (state.examResults || []).map(res => {
 const isTarget = res.groupId === id || (oldGrp && (res.group === oldGrp.name || res.group === oldGrp.nameBn));
 if (isTarget) {
 return {
 ...res,
 groupId: id,
 group: primaryName || res.group
 };
 }
 return res;
 });

 safePersist('academicGroups', 'sync', syncGroupsToDexie(newGroups));
 safePersist('students', 'sync', syncStudentsToDexie(updatedStudents));
 safePersist('examResults', 'sync', syncExamResultsToDexie(updatedResults));
 DatabaseProvider.saveSettings('academicGroups', newGroups).catch(e => console.warn('Desktop group sync error:', e));
 if (updatedStudents.length > 0) {
   DatabaseProvider.bulkInsertOrReplace('students', updatedStudents).catch(e => console.warn('Desktop students group cascade sync error:', e));
 }

 return {
 academicGroups: newGroups,
 students: updatedStudents,
 subjects: updatedSubjects,
 examResults: updatedResults
 };
 }),
 deleteAcademicGroup: (id) => {
 safePersist('academicGroups', 'delete', deleteGroupFromDexie(id));
 set((state) => {
   const next = (state.academicGroups || defaultGroups).filter((g) => g.id !== id);
   DatabaseProvider.saveSettings('academicGroups', next).catch(e => console.warn('Desktop group sync error:', e));
   return { academicGroups: next };
 });
 },
 setDefaultGroup: (id) =>
 set((state) => {
 const next = (state.academicGroups || defaultGroups).map((g) => ({ ...g, isDefault: g.id === id }));
 safePersist('academicGroups', 'sync', syncGroupsToDexie(next));
 DatabaseProvider.saveSettings('academicGroups', next).catch(e => console.warn('Desktop group sync error:', e));
 return { academicGroups: next };
 }),

 academicSections: defaultSections,
 addAcademicSection: (sec) => {
 safePersist('academicSections', 'sync', syncSectionToDexie(sec));
 set((state) => {
   const next = [...(state.academicSections || defaultSections), sec];
   DatabaseProvider.saveSettings('academicSections', next).catch(e => console.warn('Desktop section sync error:', e));
   return { academicSections: next };
 });
 },
 updateAcademicSection: (id, data) =>
 set((state) => {
 const currentSections = state.academicSections || defaultSections;
 const oldSec = currentSections.find(s => s.id === id);
 const newSections = currentSections.map((s) => (s.id === id ? { ...s, ...data } : s));
 const primaryName = data.name || (oldSec ? oldSec.name : '');

 // Cascade update to students
 const updatedStudents = (state.students || []).map(s => {
 const isTarget = s.sectionId === id || (oldSec && (s.section === oldSec.name || s.section === oldSec.nameBn));
 if (isTarget) {
 return {
 ...s,
 sectionId: id,
 section: primaryName || s.section
 };
 }
 return s;
 });

 safePersist('academicSections', 'sync', syncSectionsToDexie(newSections));
 safePersist('students', 'sync', syncStudentsToDexie(updatedStudents));
 DatabaseProvider.saveSettings('academicSections', newSections).catch(e => console.warn('Desktop section sync error:', e));
 if (updatedStudents.length > 0) {
   DatabaseProvider.bulkInsertOrReplace('students', updatedStudents).catch(e => console.warn('Desktop students section cascade sync error:', e));
 }

 return {
 academicSections: newSections,
 students: updatedStudents
 };
 }),
 deleteAcademicSection: (id) => {
 safePersist('academicSections', 'delete', deleteSectionFromDexie(id));
 set((state) => {
   const next = (state.academicSections || defaultSections).filter((s) => s.id !== id);
   DatabaseProvider.saveSettings('academicSections', next).catch(e => console.warn('Desktop section sync error:', e));
   return { academicSections: next };
 });
 },
 setDefaultSection: (id) =>
 set((state) => {
 const next = (state.academicSections || defaultSections).map((s) => ({ ...s, isDefault: s.id === id }));
 safePersist('academicSections', 'sync', syncSectionsToDexie(next));
 DatabaseProvider.saveSettings('academicSections', next).catch(e => console.warn('Desktop section sync error:', e));
 return { academicSections: next };
 }),

 testimonialSettings: defaultTestimonialSettings,
 updateTestimonialSettings: (settings) =>
 set((state) => ({
 testimonialSettings: { ...(state.testimonialSettings || defaultTestimonialSettings), ...settings }
 })),

 attestationSettings: defaultAttestationSettings,
 updateAttestationSettings: (settings) =>
 set((state) => ({
 attestationSettings: { ...(state.attestationSettings || defaultAttestationSettings), ...settings }
 })),

 staffIdCardSettings: defaultStaffIdCardSettings,
 updateStaffIdCardSettings: (settings) =>
 set((state) => ({
 staffIdCardSettings: { ...(state.staffIdCardSettings || defaultStaffIdCardSettings), ...settings }
 })),

 studentIdCardSettings: defaultStudentIdCardSettings,
 updateStudentIdCardSettings: (settings) =>
 set((state) => ({
 studentIdCardSettings: { ...(state.studentIdCardSettings || defaultStudentIdCardSettings), ...settings }
 })),

 systemFontSettings: defaultSystemFontSettings,
 updateSystemFontSettings: (settings) =>
 set((state) => ({
 systemFontSettings: { ...(state.systemFontSettings || defaultSystemFontSettings), ...settings }
 })),

 uiPreferences: defaultUiPreferences,
 updateUiPreferences: (prefs) =>
 set((state) => {
 const next = { ...(state.uiPreferences || defaultUiPreferences), ...prefs };
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('uiPreferences', next));
 return { uiPreferences: next };
 }),

 examTerms: defaultExamTerms,
 addExamTerm: (term) =>
 set((state) => {
 const next = [...(state.examTerms || defaultExamTerms), term];
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('examTerms', next));
 return { examTerms: next };
 }),
 updateExamTerm: (id, data) =>
 set((state) => {
 const next = (state.examTerms || defaultExamTerms).map((t) => (t.id === id ? { ...t, ...data } : t));
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('examTerms', next));
 return { examTerms: next };
 }),
 deleteExamTerm: (id) =>
 set((state) => {
 const next = (state.examTerms || defaultExamTerms).filter((t) => t.id !== id);
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('examTerms', next));
 return { examTerms: next };
 }),
 setDefaultExamTerm: (id) =>
 set((state) => {
 const next = (state.examTerms || defaultExamTerms).map((t) => ({ ...t, isDefault: t.id === id }));
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('examTerms', next));
 return { examTerms: next };
 }),
 publishExamTerm: (id, policyVersion, publishedBy) =>
 set((state) => {
 const next = (state.examTerms || defaultExamTerms).map((t) =>
   t.id === id
     ? {
         ...t,
         status: 'published' as const,
         publicationStatus: 'published' as const,
         isPublished: true,
         publishedAt: new Date().toISOString(),
         policyVersion,
         publishedBy
       }
     : t
 );
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('examTerms', next));
 return { examTerms: next };
 }),

 examineeSelections: [],
 saveExamineeSelections: (records) =>
   set((state) => {
     const currentMap = new Map((state.examineeSelections || []).map(r => [`${r.examId}_${r.studentId}`, r]));
     records.forEach(r => currentMap.set(`${r.examId}_${r.studentId}`, r));
     const next = Array.from(currentMap.values());
     safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('examineeSelections', next));
     return { examineeSelections: next };
   }),
 updateExamineeSelection: (examId, studentId, status, reason) =>
   set((state) => {
     const existing = (state.examineeSelections || []).find(r => r.examId === examId && r.studentId === studentId);
     const student = (state.students || []).find(s => s.id === studentId);
     const updated: ExamineeSelectionRecord = existing
       ? { ...existing, status, reason, updatedAt: new Date().toISOString() }
       : {
           id: `esr_${examId}_${studentId}`,
           examId,
           sessionId: student?.session || student?.academicYear || '2026',
           classId: student?.classId || '',
           className: student?.class || '',
           sectionId: student?.sectionId,
           groupId: student?.groupId,
           studentId,
           studentRoll: student?.roll || '',
           studentName: student?.name || '',
           studentNameBn: student?.nameBn,
           status,
           reason,
           updatedAt: new Date().toISOString()
         };
     const filtered = (state.examineeSelections || []).filter(r => !(r.examId === examId && r.studentId === studentId));
     const next = [...filtered, updated];
     safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('examineeSelections', next));
     return { examineeSelections: next };
   }),
 bulkSetExamineeSelectionStatus: (examId, studentIds, status, reason) =>
   set((state) => {
     const studentIdSet = new Set(studentIds);
     const currentList = state.examineeSelections || [];
     const updatedRecords: ExamineeSelectionRecord[] = studentIds.map(stId => {
       const existing = currentList.find(r => r.examId === examId && r.studentId === stId);
       const student = (state.students || []).find(s => s.id === stId);
       if (existing) {
         return { ...existing, status, reason, updatedAt: new Date().toISOString() };
       }
       return {
         id: `esr_${examId}_${stId}`,
         examId,
         sessionId: student?.session || student?.academicYear || '2026',
         classId: student?.classId || '',
         className: student?.class || '',
         sectionId: student?.sectionId,
         groupId: student?.groupId,
         studentId: stId,
         studentRoll: student?.roll || '',
         studentName: student?.name || '',
         studentNameBn: student?.nameBn,
         status,
         reason,
         updatedAt: new Date().toISOString()
       };
     });
     const kept = currentList.filter(r => !(r.examId === examId && studentIdSet.has(r.studentId)));
     const next = [...kept, ...updatedRecords];
     safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('examineeSelections', next));
     return { examineeSelections: next };
   }),

 examDailyAttendances: [],
 saveExamDailyAttendances: (records) =>
   set((state) => {
     const currentMap = new Map((state.examDailyAttendances || []).map(r => [`${r.examId}_${r.subjectId}_${r.studentId}_${r.date}`, r]));
     records.forEach(r => currentMap.set(`${r.examId}_${r.subjectId}_${r.studentId}_${r.date}`, r));
     const next = Array.from(currentMap.values());
     safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('examDailyAttendances', next));
     return { examDailyAttendances: next };
   }),
 updateExamDailyAttendance: (examId, subjectId, studentId, date, status, remarks) =>
   set((state) => {
     const existing = (state.examDailyAttendances || []).find(r => r.examId === examId && r.subjectId === subjectId && r.studentId === studentId && r.date === date);
     const student = (state.students || []).find(s => s.id === studentId);
     const updated: ExamDailyAttendanceRecord = existing
       ? { ...existing, status, remarks, updatedAt: new Date().toISOString() }
       : {
           id: `eda_${examId}_${subjectId}_${studentId}_${date}`,
           examId,
           subjectId,
           classId: student?.classId || '',
           sectionId: student?.sectionId,
           groupId: student?.groupId,
           studentId,
           date,
           status,
           remarks,
           updatedAt: new Date().toISOString()
         };
     const filtered = (state.examDailyAttendances || []).filter(r => !(r.examId === examId && r.subjectId === subjectId && r.studentId === studentId && r.date === date));
     const next = [...filtered, updated];
     safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('examDailyAttendances', next));
     return { examDailyAttendances: next };
   }),
 bulkSetExamDailyAttendanceStatus: (examId, subjectId, studentIds, date, status) =>
   set((state) => {
     const studentIdSet = new Set(studentIds);
     const currentList = state.examDailyAttendances || [];
     const updatedRecords: ExamDailyAttendanceRecord[] = studentIds.map(stId => {
       const existing = currentList.find(r => r.examId === examId && r.subjectId === subjectId && r.studentId === stId && r.date === date);
       const student = (state.students || []).find(s => s.id === stId);
       if (existing) {
         return { ...existing, status, updatedAt: new Date().toISOString() };
       }
       return {
         id: `eda_${examId}_${subjectId}_${stId}_${date}`,
         examId,
         subjectId,
         classId: student?.classId || '',
         sectionId: student?.sectionId,
         groupId: student?.groupId,
         studentId: stId,
         date,
         status,
         updatedAt: new Date().toISOString()
       };
     });
     const kept = currentList.filter(r => !(r.examId === examId && r.subjectId === subjectId && studentIdSet.has(r.studentId) && r.date === date));
     const next = [...kept, ...updatedRecords];
     safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('examDailyAttendances', next));
     return { examDailyAttendances: next };
   }),

 isStudentExaminee: (examId, studentId) => {
   const list = get().examineeSelections || [];
   const match = list.find(r => r.examId === examId && r.studentId === studentId);
   if (!match) return true;
   return match.status === 'present';
 },

 isStudentAbsentInExam: (examId, studentId, subjectId) => {
   const examineeList = get().examineeSelections || [];
   const examineeMatch = examineeList.find(r => r.examId === examId && r.studentId === studentId);
   if (examineeMatch && examineeMatch.status === 'absent') {
     return true;
   }
   if (subjectId) {
     const dailyList = get().examDailyAttendances || [];
     const dailyMatch = dailyList.find(r => r.examId === examId && r.subjectId === subjectId && r.studentId === studentId);
     if (dailyMatch && dailyMatch.status === 'absent') {
       return true;
     }
   }
   return false;
 },

 rooms: [],
 addRoom: (room) =>
 set((state) => {
 const next = [...(state.rooms || []), room];
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('rooms', next));
 return { rooms: next };
 }),
 updateRoom: (id, room) =>
 set((state) => {
 const next = (state.rooms || []).map((r) => (r.id === id ? { ...r, ...room } : r));
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('rooms', next));
 return { rooms: next };
 }),
 deleteRoom: (id) =>
 set((state) => {
 const next = (state.rooms || []).filter((r) => r.id !== id);
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('rooms', next));
 return { rooms: next };
 }),

 subjects: defaultSubjects,
 addSubject: (subj) =>
 set((state) => {
 const linked = linkSubjectIds(subj, { classes: state.academicClasses, groups: state.academicGroups });
 return { subjects: [...(state.subjects || defaultSubjects), linked] };
 }),
 updateSubject: (id, data) =>
 set((state) => ({
 subjects: (state.subjects || defaultSubjects).map((s) => {
 if (s.id === id) {
 return linkSubjectIds({ ...s, ...data }, { classes: state.academicClasses, groups: state.academicGroups });
 }
 return s;
 })
 })),
 deleteSubject: (id) =>
 set((state) => ({
 subjects: (state.subjects || defaultSubjects).filter((s) => s.id !== id)
 })),
 bulkAddSubjects: (subjs) =>
 set((state) => {
 const linked = subjs.map(s => linkSubjectIds(s, { classes: state.academicClasses, groups: state.academicGroups }));
 return { subjects: [...(state.subjects || defaultSubjects), ...linked] };
 }),

 // Master Subjects Directory (Stable Subject IDs + Board Subject Codes)
 masterSubjects: COMPLETE_MASTER_SUBJECT_DIRECTORY,
 addMasterSubject: (subject) =>
 set((state) => {
 const list = state.masterSubjects || COMPLETE_MASTER_SUBJECT_DIRECTORY;
 const exists = list.some(s => s.id === subject.id || s.code === subject.code);
 const next = exists 
 ? list.map(s => (s.id === subject.id || s.code === subject.code) ? { ...s, ...subject } : s)
 : [...list, subject];
 safePersist('masterSubjects', 'sync', syncMasterSubjectsToDexie(next));
 return { masterSubjects: next };
 }),
 updateMasterSubject: (id, data) =>
 set((state) => {
 const currentSubject = (state.masterSubjects || COMPLETE_MASTER_SUBJECT_DIRECTORY).find((s) => s.id === id);
 const targetCode = currentSubject?.code || data.code || id;
 const next = (state.masterSubjects || COMPLETE_MASTER_SUBJECT_DIRECTORY).map((s) =>
 s.id === id ? { ...s, ...data } : s
 );
 safePersist('masterSubjects', 'sync', syncMasterSubjectsToDexie(next));

 // Also update matching curriculumMappings so short names and names immediately take effect in exam views
 const updatedMappings = (state.curriculumMappings || []).map((m) => {
 if (m.subjectCode === targetCode || m.subjectCode === id || m.id === id || (m as any).code === targetCode) {
 return {
 ...m,
 shortName: data.shortName !== undefined ? data.shortName : m.shortName,
 shortNameBn: data.shortNameBn !== undefined ? data.shortNameBn : m.shortNameBn,
 name: data.nameEn !== undefined ? data.nameEn : (data.name !== undefined ? data.name : m.name),
 nameBn: data.nameBn !== undefined ? data.nameBn : m.nameBn,
 };
 }
 return m;
 });

 const activeCurr = (state.curriculums || ALL_CURRICULUM_DEFINITIONS).find((c) => c.isDefault)?.id || defaultCurriculumId;
 const relevantMappings = updatedMappings.filter((m) => m.curriculumId === activeCurr);
 const syncedSubjects = mapCurriculumMappingsToSubjects(relevantMappings, state.academicClasses, state.academicGroups);

 safePersist('curriculums', 'sync', syncCurriculumMappingsToDexie(updatedMappings));

 return { 
 masterSubjects: next,
 curriculumMappings: updatedMappings,
 subjects: syncedSubjects
 };
 }),
 deleteMasterSubject: (id) =>
 set((state) => {
 const next = (state.masterSubjects || COMPLETE_MASTER_SUBJECT_DIRECTORY).filter((s) => s.id !== id);
 safePersist('general', 'delete', db.masterSubjects.delete(id));
 return { masterSubjects: next };
 }),
 resetMasterSubjects: () =>
 set((state) => {
 const customSubjects = (state.masterSubjects || []).filter((s) => s.isCustom);
 const masterIds = new Set(COMPLETE_MASTER_SUBJECT_DIRECTORY.map((s) => s.id));
 const merged = [
 ...COMPLETE_MASTER_SUBJECT_DIRECTORY,
 ...customSubjects.filter((s) => !masterIds.has(s.id)),
 ];
 safePersist('masterSubjects', 'sync', syncMasterSubjectsToDexie(merged));
 return { masterSubjects: merged };
 }),

 // Curriculums (Frameworks)
 curriculums: ALL_CURRICULUM_DEFINITIONS,
 addCurriculum: (curriculum) =>
 set((state) => {
 const next = [...(state.curriculums || defaultCurriculums), curriculum];
 safePersist('curriculums', 'sync', syncCurriculumsToDexie(next));
 return { curriculums: next };
 }),
 updateCurriculum: (id, data) =>
 set((state) => {
 const next = (state.curriculums || defaultCurriculums).map((c) =>
 c.id === id ? { ...c, ...data, updatedAt: new Date().toISOString() } : c
 );
 safePersist('curriculums', 'sync', syncCurriculumsToDexie(next));
 return { curriculums: next };
 }),
 deleteCurriculum: (id) =>
 set((state) => {
 const next = (state.curriculums || defaultCurriculums).filter((c) => c.id !== id);
 safePersist('general', 'delete', db.curriculums.delete(id));
 return { curriculums: next };
 }),
 setDefaultCurriculum: (id) =>
 set((state) => {
 const next = (state.curriculums || defaultCurriculums).map((c) => ({
 ...c,
 isDefault: c.id === id
 }));
 safePersist('curriculums', 'sync', syncCurriculumsToDexie(next));
 const relevantMappings = (state.curriculumMappings || []).filter((m) => m.curriculumId === id);
 const syncedSubjects = mapCurriculumMappingsToSubjects(relevantMappings, state.academicClasses, state.academicGroups);
 return { curriculums: next, subjects: syncedSubjects };
 }),

 // Curriculum Subject Mappings (Class-wise)
 curriculumMappings: defaultCurriculumMappings,
 addCurriculumMapping: (mapping) =>
 set((state) => {
 const list = state.curriculumMappings || defaultCurriculumMappings;
 const incomingKey = computeCanonicalCurriculumMappingKey(mapping);
 safePersist('curriculums', 'clearTombstone', clearCurriculumMappingTombstones([mapping.id, incomingKey]));
 const existingItem = list.find(
   m => m.id === mapping.id || computeCanonicalCurriculumMappingKey(m) === incomingKey
 );
 const effectiveId = existingItem ? existingItem.id : mapping.id;
 const normalizedIncoming = { ...mapping, id: effectiveId, isActive: mapping.isActive ?? true };
 const oldPartnerCode = existingItem ? (existingItem.combinedWithSubjectCode || existingItem.combinedWithCode) : undefined;
 const rawNext = existingItem
   ? list.map(m => m.id === effectiveId ? { ...m, ...normalizedIncoming } : m)
   : [...list, normalizedIncoming];
 const mergedTarget = rawNext.find(m => m.id === effectiveId) || normalizedIncoming;
 const reconciled = reconcilePairedPapersInMappings(rawNext, mergedTarget, oldPartnerCode);
 const { deduplicated: next } = deduplicateCurriculumMappings(reconciled);
 safePersist('curriculums', 'sync', syncCurriculumMappingsToDexie(next));
 
 // Keep subjects in sync with curriculum
 const activeCurr = (state.curriculums || defaultCurriculums).find(c => c.isDefault)?.id || defaultCurriculumId;
 const relevantMappings = next.filter(m => m.curriculumId === activeCurr);
 const syncedSubjects = mapCurriculumMappingsToSubjects(relevantMappings, state.academicClasses, state.academicGroups);

 return { curriculumMappings: next, subjects: syncedSubjects };
 }),
 updateCurriculumMapping: (id, data) =>
 set((state) => {
 const list = state.curriculumMappings || defaultCurriculumMappings;
 const existingItem = list.find(m => m.id === id);
 const oldPartnerCode = existingItem ? (existingItem.combinedWithSubjectCode || existingItem.combinedWithCode) : undefined;
 const rawNext = list.map((m) => (m.id === id ? { ...m, ...data } : m));
 const mergedTarget = rawNext.find(m => m.id === id);
 const reconciled = mergedTarget
   ? reconcilePairedPapersInMappings(rawNext, mergedTarget, oldPartnerCode)
   : rawNext;
 const { deduplicated: next } = deduplicateCurriculumMappings(reconciled);
 safePersist('curriculums', 'sync', syncCurriculumMappingsToDexie(next));
 
 const activeCurr = (state.curriculums || defaultCurriculums).find(c => c.isDefault)?.id || defaultCurriculumId;
 const relevantMappings = next.filter(m => m.curriculumId === activeCurr);
 const syncedSubjects = mapCurriculumMappingsToSubjects(relevantMappings, state.academicClasses, state.academicGroups);

 return { curriculumMappings: next, subjects: syncedSubjects };
 }),
 deleteCurriculumMapping: (id) =>
 set((state) => {
 const list = state.curriculumMappings || defaultCurriculumMappings;
 const deletedItem = list.find(m => m.id === id);
 const deletedCanonicalKey = deletedItem ? computeCanonicalCurriculumMappingKey(deletedItem) : undefined;
 let next = list.filter((m) => m.id !== id);
 if (deletedItem) {
   const partnerCode = (deletedItem.combinedWithSubjectCode || deletedItem.combinedWithCode || '').trim();
   if (partnerCode) {
     const normalizeGrp = (g?: string) => (!g || g === 'General' || g === 'Common') ? 'General' : g;
     next = next.map(m => {
       const isSameScope =
         m.curriculumId === deletedItem.curriculumId &&
         ((m.classId && deletedItem.classId && m.classId === deletedItem.classId) ||
          m.className === deletedItem.className) &&
         normalizeGrp(m.groupName) === normalizeGrp(deletedItem.groupName);
       if (isSameScope && m.subjectCode === partnerCode) {
         return {
           ...m,
           combinedWithSubjectCode: undefined,
           combinedWithCode: undefined,
           paperPassType: undefined,
           combinedTotalMarks: undefined,
           combinedPassMarks: undefined,
           combinedCqTotal: undefined,
           combinedCqPass: undefined,
           passLogic: m.cqMcqPassType === 'separate' ? 'individual_separator' : 'overall_simple'
         };
       }
       return m;
     });
   }
 }
 // Persist durable deletion tombstone (id + canonical key) so deleted subject NEVER resurrects on restart
 safePersist('curriculums', 'delete', deleteCurriculumMappingFromDexie(id, deletedCanonicalKey));
 safePersist('curriculums', 'sync', syncCurriculumMappingsToDexie(next));
 
 const activeCurr = (state.curriculums || defaultCurriculums).find(c => c.isDefault)?.id || defaultCurriculumId;
 const relevantMappings = next.filter(m => m.curriculumId === activeCurr);
 const syncedSubjects = mapCurriculumMappingsToSubjects(relevantMappings, state.academicClasses, state.academicGroups);

 return { curriculumMappings: next, subjects: syncedSubjects };
 }),
 setClassActiveContinuousSubjects: (curriculumId, className, activeMappingIds) =>
 set((state) => {
 const list = state.curriculumMappings || defaultCurriculumMappings;
 // Enforce Single-Active-CA invariant: at most 1 active CA subject per class
 const singleActiveId = activeMappingIds.length > 0 ? activeMappingIds[0] : null;
 const isCaMapping = (m: CurriculumSubjectMapping) =>
   m.subjectType === 'continuous_assessment' ||
   m.passLogic === 'continuous_non_gpa' ||
   m.category === 'continuous_assessment' ||
   m.electiveGroupId === 'continuous_elective_6_8';

 const next = list.map(m => {
   if (m.curriculumId !== curriculumId) return m;
   const sameClass = isClassMatch({ class: m.className, classId: m.classId }, className, state.academicClasses);
   if (!sameClass || !isCaMapping(m)) return m;
   return {
     ...m,
     isActive: singleActiveId !== null && m.id === singleActiveId
   };
 });

 safePersist('curriculums', 'sync', syncCurriculumMappingsToDexie(next));

 const activeCurr = (state.curriculums || defaultCurriculums).find(c => c.isDefault)?.id || defaultCurriculumId;
 const relevantMappings = next.filter(m => m.curriculumId === activeCurr);
 const syncedSubjects = mapCurriculumMappingsToSubjects(relevantMappings, state.academicClasses, state.academicGroups);

 return { curriculumMappings: next, subjects: syncedSubjects };
 }),
 selectSingleClassCaSubject: (params) => {
   const state = get();
   const outcome = reconcileSingleActiveCaSelection({
     curriculumId: params.curriculumId,
     classId: params.classId,
     className: params.className,
     masterSubject: params.masterSubject,
     existingMappings: state.curriculumMappings || defaultCurriculumMappings,
     academicClasses: state.academicClasses || [],
     examResults: state.examResults || [],
     examTerms: state.examTerms || [],
     confirmReplacement: params.confirmReplacement,
   });

   if (!outcome.applied || !outcome.nextMappings) {
     return outcome;
   }

   const { deduplicated: next } = deduplicateCurriculumMappings(outcome.nextMappings);
   if (outcome.activatedMapping) {
     const activatedKey = computeCanonicalCurriculumMappingKey(outcome.activatedMapping);
     safePersist('curriculums', 'clearTombstone', clearCurriculumMappingTombstones([outcome.activatedMapping.id, activatedKey]));
   }
   safePersist('curriculums', 'sync', syncCurriculumMappingsToDexie(next));

   const activeCurr = (state.curriculums || defaultCurriculums).find(c => c.isDefault)?.id || defaultCurriculumId;
   const relevantMappings = next.filter(m => m.curriculumId === activeCurr);
   const syncedSubjects = mapCurriculumMappingsToSubjects(relevantMappings, state.academicClasses, state.academicGroups);

   set({ curriculumMappings: next, subjects: syncedSubjects });
   return { ...outcome, nextMappings: next };
 },
 bulkAddCurriculumMappings: (mappings) =>
 set((state) => {
 const clearKeys = mappings.flatMap(m => [m.id, computeCanonicalCurriculumMappingKey(m)]).filter(Boolean);
 if (clearKeys.length > 0) {
   safePersist('curriculums', 'clearTombstone', clearCurriculumMappingTombstones(clearKeys));
 }
 const current = state.curriculumMappings || defaultCurriculumMappings;
 const combined = [...current, ...mappings];
 const { deduplicated: next } = deduplicateCurriculumMappings(combined);
 safePersist('curriculums', 'sync', syncCurriculumMappingsToDexie(next));
 
 const activeCurr = (state.curriculums || defaultCurriculums).find(c => c.isDefault)?.id || defaultCurriculumId;
 const relevantMappings = next.filter(m => m.curriculumId === activeCurr);
 const syncedSubjects = mapCurriculumMappingsToSubjects(relevantMappings, state.academicClasses, state.academicGroups);

 return { curriculumMappings: next, subjects: syncedSubjects };
 }),
 cloneCurriculumClassMappings: (sourceClassId, targetClassId, curriculumId) =>
  set((state) => {
    const current = state.curriculumMappings || [];
    const targetClass = (state.academicClasses || []).find(c => c.id === targetClassId);
    const sourceItems = current.filter(m => m.classId === sourceClassId && (!curriculumId || m.curriculumId === curriculumId));
    if (sourceItems.length === 0 || !targetClass) return state;
    
    const cleanTarget = targetClass.id.replace(/[^0-9a-zA-Z]/g, '');
    const newItems = sourceItems.map(item => ({
      ...item,
      id: `csm_${item.curriculumId}_${cleanTarget}_${item.groupName && item.groupName !== 'General' ? item.groupName.toLowerCase().slice(0, 3) + '_' : ''}${item.subjectCode}`,
      classId: targetClass.id,
      className: targetClass.name
    }));
    
    const existingNonTarget = current.filter(m => !(m.classId === targetClassId && (!curriculumId || m.curriculumId === curriculumId)));
    const { deduplicated: next } = deduplicateCurriculumMappings([...existingNonTarget, ...newItems]);
    safePersist('curriculums', 'sync', syncCurriculumMappingsToDexie(next));
 
 const activeCurr = curriculumId || (state.curriculums || defaultCurriculums).find(c => c.isDefault)?.id || defaultCurriculumId;
 const relevantMappings = next.filter(m => m.curriculumId === activeCurr);
 const syncedSubjects = mapCurriculumMappingsToSubjects(relevantMappings, state.academicClasses, state.academicGroups);

 return { curriculumMappings: next, subjects: syncedSubjects };
 }),
 resetCurriculumToDefault: () =>
 set((state) => {
 safePersist('curriculums', 'sync', syncCurriculumsToDexie(defaultCurriculums));
 safePersist('masterSubjects', 'sync', syncMasterSubjectsToDexie(defaultMasterSubjects));
 safePersist('curriculums', 'sync', syncCurriculumMappingsToDexie(defaultCurriculumMappings));
 
 const relevantMappings = defaultCurriculumMappings.filter(m => m.curriculumId === defaultCurriculumId);
 const syncedSubjects = mapCurriculumMappingsToSubjects(relevantMappings, state.academicClasses, state.academicGroups);

 return {
 curriculums: defaultCurriculums,
 masterSubjects: defaultMasterSubjects,
 curriculumMappings: defaultCurriculumMappings,
 subjects: syncedSubjects
 };
 }),
 syncCurriculumToExamSubjects: (curriculumId) =>
 set((state) => {
 let activeIds: string[];
 if (curriculumId) {
   activeIds = [curriculumId];
 } else if (state.institution?.institutionType && state.institution?.institutionSubtype) {
   const prof = getInstitutionProfile(state.institution.institutionType, state.institution.institutionSubtype);
   activeIds = resolveActiveCurriculumIdsForProfile(prof, state.institution.academicWings);
 } else {
   const defaultId = (state.curriculums || ALL_CURRICULUM_DEFINITIONS).find(c => c.isDefault)?.id || defaultCurriculumId;
   activeIds = [defaultId];
 }
 const { deduplicated } = deduplicateCurriculumMappings(
   (state.curriculumMappings || []).filter(m => activeIds.includes(m.curriculumId))
 );

 const linked = mapCurriculumMappingsToSubjects(deduplicated, state.academicClasses, state.academicGroups);
 return { subjects: linked };
 }),

 gradingRules: defaultGradingRules,
 updateGradingRule: (id, data) =>
 set((state) => {
 const next = (state.gradingRules || defaultGradingRules).map((g) => (g.id === id ? { ...g, ...data } : g));
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('gradingRules', next));
 return { gradingRules: next };
 }),
 resetGradingRules: () =>
 set(() => {
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('gradingRules', defaultGradingRules));
 return { gradingRules: defaultGradingRules };
 }),

 examRoutines: [],
  addExamRoutine: (item) =>
 set((state) => {
 const linked = linkExamRoutineIds(item, { classes: state.academicClasses, subjects: state.subjects });
 const next = [...(state.examRoutines || []), linked];
 safePersist('examRoutines', 'sync', syncExamRoutinesToDexie(next));
 return { examRoutines: next };
 }),
 updateExamRoutine: (id, data) =>
 set((state) => {
 const next = (state.examRoutines || []).map((r) => {
 if (r.id === id) {
 return linkExamRoutineIds({ ...r, ...data }, { classes: state.academicClasses, subjects: state.subjects });
 }
 return r;
 });
 safePersist('examRoutines', 'sync', syncExamRoutinesToDexie(next));
 return { examRoutines: next };
 }),
 deleteExamRoutine: (id) =>
 set((state) => {
 const next = (state.examRoutines || []).filter((r) => r.id !== id);
 safePersist('general', 'delete', db.examRoutines.delete(id));
 return { examRoutines: next };
 }),
 bulkAddExamRoutines: (items) =>
 set((state) => {
 const linked = items.map(r => linkExamRoutineIds(r, { classes: state.academicClasses, subjects: state.subjects }));
 const next = [...(state.examRoutines || []), ...linked];
 safePersist('examRoutines', 'sync', syncExamRoutinesToDexie(next));
 return { examRoutines: next };
 }),

 classRoutineConfig: defaultClassRoutineConfig,
 updateClassRoutineConfig: (patch) =>
 set((state) => {
   const next = {
     ...(state.classRoutineConfig || defaultClassRoutineConfig),
     ...patch,
     updatedAt: new Date().toISOString(),
   };
   safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('classRoutineConfig', next));
   return { classRoutineConfig: next };
 }),

 classRoutines: [],
 upsertClassRoutineEntry: (entry) =>
 set((state) => {
   const existing = state.classRoutines || [];
   const idx = existing.findIndex(
     (r) =>
       r.id === entry.id ||
       (r.teacherId === entry.teacherId &&
         r.periodId === entry.periodId &&
         r.dayOfWeek === entry.dayOfWeek &&
         r.academicYear === entry.academicYear)
   );
   const next =
     idx >= 0
       ? existing.map((r, i) => (i === idx ? { ...entry, id: existing[idx].id } : r))
       : [...existing, entry];
   safePersist('general', 'sync', syncClassRoutinesToDexie(next));
   return { classRoutines: next };
 }),
 deleteClassRoutineEntry: (id) =>
 set((state) => {
   const next = (state.classRoutines || []).filter((r) => r.id !== id);
   safePersist('general', 'sync', syncClassRoutinesToDexie(next));
   return { classRoutines: next };
 }),
 bulkSetClassRoutines: (entries) =>
 set(() => {
   safePersist('general', 'sync', syncClassRoutinesToDexie(entries));
   return { classRoutines: entries };
 }),

 syllabi: [],
 addSyllabus: (entry) =>
 set((state) => {
   const next = [entry, ...(state.syllabi || [])];
   safePersist('general', 'sync', syncSyllabiToDexie(next));
   return { syllabi: next };
 }),
 updateSyllabus: (id, patch) =>
 set((state) => {
   const next = (state.syllabi || []).map((s) =>
     s.id === id ? { ...s, ...patch, updatedAt: new Date().toISOString() } : s
   );
   safePersist('general', 'sync', syncSyllabiToDexie(next));
   return { syllabi: next };
 }),
 deleteSyllabus: (id) =>
 set((state) => {
   const next = (state.syllabi || []).filter((s) => s.id !== id);
   safePersist('general', 'sync', syncSyllabiToDexie(next));
   return { syllabi: next };
 }),

 smsConfig: defaultSmsConfig,
 updateSmsConfig: (patch) =>
 set((state) => {
   const next = {
     ...(state.smsConfig || defaultSmsConfig),
     ...patch,
     updatedAt: new Date().toISOString(),
   };
   safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('smsConfig', next));
   return { smsConfig: next };
 }),

 admitCardSettings: defaultAdmitCardSettings,
 updateAdmitCardSettings: (settings) =>
 set((state) => {
 const next = { ...(state.admitCardSettings || defaultAdmitCardSettings), ...settings };
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('admitCardSettings', next));
 return { admitCardSettings: next };
 }),

 marksheetSettings: defaultMarksheetSettings,
 updateMarksheetSettings: (settings) =>
 set((state) => {
 const next = { ...(state.marksheetSettings || defaultMarksheetSettings), ...settings };
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('marksheetSettings', next));
 return { marksheetSettings: next };
 }),
 resetMarksheetSettings: () =>
 set(() => {
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('marksheetSettings', defaultMarksheetSettings));
 return { marksheetSettings: defaultMarksheetSettings };
 }),
 
 examResults: [],
 addExamResult: (result) => {
 set((state) => {
 const linked = linkExamResultIds(result, { classes: state.academicClasses, groups: state.academicGroups, sessions: state.academicSessions });
 safePersist('examResults', 'sync', syncExamResultsToDexie([linked]));
 return { examResults: [linked, ...(state.examResults || [])] };
 });
 },
 updateExamResult: (id, data) => {
 set((state) => {
 const updatedResults = (state.examResults || []).map((r) => {
 if (r.id === id) {
 const updated = linkExamResultIds({ ...r, ...data }, { classes: state.academicClasses, groups: state.academicGroups, sessions: state.academicSessions });
 safePersist('examResults', 'sync', syncExamResultsToDexie([updated]));
 return updated;
 }
 return r;
 });
 return { examResults: updatedResults };
 });
 },
 deleteExamResult: (id) => {
 safePersist('examResults', 'delete', deleteExamResultsFromDexie([id]));
 set((state) => ({
 examResults: (state.examResults || []).filter((r) => r.id !== id),
 }));
 },
 bulkAddExamResults: (results) => {
 set((state) => {
 const linked = results.map(r => linkExamResultIds(r, { classes: state.academicClasses, groups: state.academicGroups, sessions: state.academicSessions }));
 safePersist('examResults', 'sync', syncExamResultsToDexie(linked));
 return { examResults: [...linked, ...(state.examResults || [])] };
 });
 },
 bulkUpdateExamResults: (results) => {
 set((state) => {
 const updatedMap = new Map((results || []).map(r => [r.id, r]));
 const updatedResults = (state.examResults || []).map(r => {
 const updated = updatedMap.get(r.id);
 if (updated) {
 return linkExamResultIds({ ...r, ...updated }, { classes: state.academicClasses, groups: state.academicGroups, sessions: state.academicSessions });
 }
 return r;
 });
 safePersist('examResults', 'sync', syncExamResultsToDexie(updatedResults));
 return { examResults: updatedResults };
 });
 },
 saveExamResults: (results, deletedIds = []) => {
 const uniqueDeletedIds = Array.from(new Set((deletedIds || []).filter(Boolean)));
 if (uniqueDeletedIds.length > 0) {
   safePersist('examResults', 'delete', deleteExamResultsFromDexie(uniqueDeletedIds));
 }
 set((state) => {
   const deleteSet = new Set(uniqueDeletedIds);
   const linked = results.map(r => linkExamResultIds(r, { classes: state.academicClasses, groups: state.academicGroups, sessions: state.academicSessions }));
   const current = (state.examResults || []).filter(r => !deleteSet.has(r.id));
   linked.forEach(res => {
     const idx = current.findIndex(r => r.id === res.id || (r.examId === res.examId && r.subjectId === res.subjectId && r.studentId === res.studentId));
     if (idx >= 0) {
       current[idx] = { ...current[idx], ...res };
     } else {
       current.unshift(res);
     }
   });
   if (linked.length > 0) {
     safePersist('examResults', 'sync', syncExamResultsToDexie(linked));
   }
   return { examResults: current };
 });
 },
 bulkDeleteExamResults: (ids) => {
 safePersist('examResults', 'delete', deleteExamResultsFromDexie(ids));
 set((state) => {
 const idSet = new Set(ids);
 return {
 examResults: (state.examResults || []).filter((r) => !idSet.has(r.id)),
 };
 });
 },
 clearAllExamResults: () => {
 safePersist('general', 'clear', db.examResults.clear());
 set(() => ({
 examResults: [],
 }));
 },

 examRankingPolicy: DEFAULT_MERIT_RANKING_POLICY,
 updateExamRankingPolicy: (patch) => {
 assertPermission('examination:marks_entry', 'Update Merit Ranking Policy', { patch });
 set((state) => {
 const next: MeritRankingPolicyConfig = {
   ...(state.examRankingPolicy || DEFAULT_MERIT_RANKING_POLICY),
   ...patch,
   requireAllCompulsoryPassFirst: true
 };
 safePersist('general', 'saveSettings', DatabaseProvider.saveSettings('examRankingPolicy', next));
 const auth = useAuthStore.getState();
 recordAuditEvent({
   eventType: 'PRIVILEGED_ACTION_SETTINGS',
   userId: auth.currentUser?.id,
   username: auth.currentUser?.username,
   role: auth.activeRole || 'system',
   action: 'UPDATE_EXAM_RANKING_POLICY',
   status: 'SUCCESS',
   details: { basis: next.basis, tieBreakerOrder: next.tieBreakerOrder }
 });
 return { examRankingPolicy: next };
 });
 },

 examMarksDeletionSnapshots: [],

 bulkDeleteSubjectMarks: (params) => {
 try {
   assertPermission('examination:marks_entry', 'Bulk Delete Subject Marks', {
     examId: params.examId,
     subjectId: params.subjectId,
     className: params.className,
     sectionName: params.sectionName
   });
 } catch (err: any) {
   return {
     success: false,
     deletedCount: 0,
     affectedStudentCount: 0,
     error: err?.message || 'Permission denied.'
   };
 }

 const state = get();
 const auth = useAuthStore.getState();
 const targetExam = (state.examTerms || []).find((e) => e.id === params.examId);
 const isPublished = targetExam?.status === 'published' || targetExam?.isPolicyApproved === true;
 if (isPublished && auth.activeRole !== 'super_admin' && !isSecurityBypassEnabled()) {
   recordAuditEvent({
     eventType: 'PERMISSION_DENIED_MUTATION',
     userId: auth.currentUser?.id,
     username: auth.currentUser?.username,
     role: auth.activeRole || 'unknown',
     action: 'BULK_DELETE_PUBLISHED_EXAM_MARKS_BLOCKED',
     status: 'DENIED',
     details: { examId: params.examId, subjectId: params.subjectId }
   });
   return {
     success: false,
     deletedCount: 0,
     affectedStudentCount: 0,
     error: 'Published/approved exam marks can only be bulk-deleted by a Super Admin.'
   };
 }

 const studentIdSet = new Set(params.studentIds);
 const normCode = String(params.subjectCode || '').trim();
 const matchesSubject = (r: ExamResult) =>
   r.subjectId === params.subjectId ||
   (normCode !== '' &&
     (r.subjectId === normCode ||
       r.subjectCode === normCode ||
       String(r.subjectId || '').endsWith(`_${normCode}`)));

 const toDelete = (state.examResults || []).filter(
   (r) => r.examId === params.examId && studentIdSet.has(r.studentId) && matchesSubject(r)
 );

 if (toDelete.length === 0) {
   return { success: true, deletedCount: 0, affectedStudentCount: 0 };
 }

 const deletedIds = toDelete.map((r) => r.id);
 const deletedIdSet = new Set(deletedIds);
 const affectedStudents = new Set(toDelete.map((r) => r.studentId));
 const snapshotId = generateId('emds_');
 const nowIso = new Date().toISOString();

 const snapshot: ExamMarksDeletionSnapshot = {
   id: snapshotId,
   createdAt: nowIso,
   deletedBy: auth.currentUser?.username || auth.activeRole || 'system',
   reason: params.reason,
   scope: {
     sessionId: params.session,
     examId: params.examId,
     examName: params.examName,
     className: params.className,
     sectionName: params.sectionName,
     subjectId: params.subjectId,
     subjectCode: params.subjectCode,
     subjectName: params.subjectName
   },
   affectedStudentCount: affectedStudents.size,
   deletedEntries: toDelete.map((r) => ({ ...r }))
 };

 safePersist('examResults', 'delete', deleteExamResultsFromDexie(deletedIds));
 set((s) => ({
   examResults: (s.examResults || []).filter((r) => !deletedIdSet.has(r.id)),
   examMarksDeletionSnapshots: [snapshot, ...(s.examMarksDeletionSnapshots || [])].slice(0, 20)
 }));

 recordAuditEvent({
   eventType: 'EXAM_MARKS_BULK_DELETED',
   userId: auth.currentUser?.id,
   username: auth.currentUser?.username,
   role: auth.activeRole || 'system',
   action: 'BULK_DELETE_SUBJECT_MARKS',
   status: 'SUCCESS',
   details: {
     snapshotId,
     examId: params.examId,
     className: params.className,
     sectionName: params.sectionName,
     subjectId: params.subjectId,
     subjectCode: params.subjectCode,
     deletedCount: toDelete.length,
     affectedStudentCount: affectedStudents.size,
     reason: params.reason
   }
 });

 return {
   success: true,
   deletedCount: toDelete.length,
   affectedStudentCount: affectedStudents.size,
   snapshotId
 };
 },

 restoreDeletedSubjectMarks: (snapshotId) => {
 try {
   assertPermission('examination:marks_entry', 'Restore Deleted Subject Marks', { snapshotId });
 } catch (err: any) {
   return { success: false, restoredCount: 0, error: err?.message || 'Permission denied.' };
 }

 const state = get();
 const snapshot = (state.examMarksDeletionSnapshots || []).find((s) => s.id === snapshotId);
 if (!snapshot) {
   return { success: false, restoredCount: 0, error: 'Recovery snapshot not found.' };
 }
 if (snapshot.restoredAt) {
   return { success: false, restoredCount: 0, error: 'This snapshot has already been restored.' };
 }

 const existingIds = new Set((state.examResults || []).map((r) => r.id));
 const toRestore = snapshot.deletedEntries.filter((r) => !existingIds.has(r.id));
 const nextResults = [...toRestore, ...(state.examResults || [])];
 const nowIso = new Date().toISOString();

 safePersist('examResults', 'sync', syncExamResultsToDexie(nextResults));
 set((s) => ({
   examResults: nextResults,
   examMarksDeletionSnapshots: (s.examMarksDeletionSnapshots || []).map((snap) =>
     snap.id === snapshotId ? { ...snap, restoredAt: nowIso } : snap
   )
 }));

 const auth = useAuthStore.getState();
 recordAuditEvent({
   eventType: 'EXAM_MARKS_RESTORED',
   userId: auth.currentUser?.id,
   username: auth.currentUser?.username,
   role: auth.activeRole || 'system',
   action: 'RESTORE_DELETED_SUBJECT_MARKS',
   status: 'SUCCESS',
   details: {
     snapshotId,
     restoredCount: toRestore.length,
     scope: snapshot.scope
   }
 });

 return { success: true, restoredCount: toRestore.length };
 },

 reconcileSubjectAssessmentMarks: (params) => {
 try {
   assertPermission('academic:manage', 'Reconcile Subject Assessment Marks', {
     strategy: params.strategy
   });
 } catch (err: any) {
   return {
     success: false,
     updatedCount: 0,
     deletedCount: 0,
     clampedCount: 0,
     skippedPublishedCount: 0,
     error: err?.message || 'Permission denied.'
   };
 }

 const state = get();
 const auth = useAuthStore.getState();
 const canTouchPublished =
   Boolean(params.includePublished) &&
   (auth.activeRole === 'super_admin' || isSecurityBypassEnabled());

 const allowedExamFilter = params.targetExamIds ? new Set(params.targetExamIds) : null;
 let skippedPublishedCount = 0;
 const targetResultIds: string[] = [];

 params.report.affectedExams.forEach((ex) => {
   if (allowedExamFilter && !allowedExamFilter.has(ex.examId)) return;
   if (ex.isPublished && !canTouchPublished) {
     skippedPublishedCount += ex.affectedResultIds.length;
     return;
   }
   targetResultIds.push(...ex.affectedResultIds);
 });

 const actor = auth.currentUser?.username || auth.activeRole || 'system';
 const outcome = applyAssessmentReconciliationPlan({
   examResults: state.examResults || [],
   newMapping: params.newMapping,
   targetResultIds,
   strategy: params.strategy,
   componentMap: params.componentMap,
   reconciledBy: actor
 });

 const updatedCount = params.strategy === 'reset_for_reentry' ? 0 : outcome.reconciledCount;
 const deletedCount = outcome.deletedResultIds.length;

 let snapshotId: string | undefined;
 if (params.strategy !== 'keep_untouched' && (updatedCount > 0 || deletedCount > 0)) {
   const affectedSet = new Set(targetResultIds);
   const previousEntries = (state.examResults || [])
     .filter((r) => affectedSet.has(r.id))
     .map((r) => ({ ...r }));
   const affectedStudents = new Set(previousEntries.map((r) => r.studentId));
   snapshotId = generateId('emds_');
   const snap: ExamMarksDeletionSnapshot = {
     id: snapshotId,
     createdAt: new Date().toISOString(),
     deletedBy: actor,
     reason: params.reason || `Assessment Reconciliation (${params.strategy})`,
     scope: {
       sessionId: '',
       examId: params.targetExamIds?.join(',') || 'multi_exam',
       examName: 'Assessment Reconciliation',
       className: params.newMapping.className || '',
       sectionName: 'All',
       subjectId: params.newMapping.id,
       subjectCode: params.newMapping.subjectCode,
       subjectName: params.newMapping.name
     },
     affectedStudentCount: affectedStudents.size,
     deletedEntries: previousEntries
   };

   if (outcome.deletedResultIds.length > 0) {
     safePersist('examResults', 'delete', deleteExamResultsFromDexie(outcome.deletedResultIds));
   }
   safePersist('examResults', 'sync', syncExamResultsToDexie(outcome.updatedResults));
   set((s) => ({
     examResults: outcome.updatedResults,
     examMarksDeletionSnapshots: [snap, ...(s.examMarksDeletionSnapshots || [])].slice(0, 20)
   }));
 }

 recordAuditEvent({
   eventType: 'EXAM_ASSESSMENT_RECONCILED',
   userId: auth.currentUser?.id,
   username: auth.currentUser?.username,
   role: auth.activeRole || 'system',
   action: 'RECONCILE_ASSESSMENT_MARKS',
   status: 'SUCCESS',
   details: {
     strategy: params.strategy,
     oldSignature: params.report.oldSchema.signature,
     newSignature: params.report.newSchema.signature,
     updatedCount,
     deletedCount,
     clampedCount: outcome.clampedCount,
     skippedPublishedCount,
     snapshotId
   }
 });

 return {
   success: true,
   updatedCount,
   deletedCount,
   clampedCount: outcome.clampedCount,
   skippedPublishedCount,
   snapshotId
 };
 },

 autoFixExamAssessmentConflicts: (params) => {
 try {
   assertPermission('examination:marks_entry', 'Auto-Fix Exam Assessment Conflicts', {
     examId: params.examId,
     targetSubjectIds: params.targetSubjectIds
   });
 } catch (err: any) {
   return {
     success: false,
     fixedSubjectCount: 0,
     updatedRecordCount: 0,
     clampedCount: 0,
     error: err?.message || 'Permission denied.'
   };
 }

 const state = get();
 const auth = useAuthStore.getState();
 const targetExam = (state.examTerms || []).find((e) => e.id === params.examId);
 const isPublished = targetExam?.status === 'published' || targetExam?.isPolicyApproved === true;
 if (isPublished && auth.activeRole !== 'super_admin' && !isSecurityBypassEnabled()) {
   return {
     success: false,
     fixedSubjectCount: 0,
     updatedRecordCount: 0,
     clampedCount: 0,
     error: 'Published/approved exams can only be auto-fixed by a Super Admin.'
   };
 }

 const allConflicts = detectExamUnreconciledConflicts({
   examId: params.examId,
   subjects: params.subjects,
   examResults: state.examResults || [],
   masterSubjects: state.masterSubjects || []
 });
 const targetSet = params.targetSubjectIds ? new Set(params.targetSubjectIds) : null;
 const selectedConflicts = targetSet
   ? allConflicts.filter((c) => targetSet.has(c.subjectId))
   : allConflicts;

 if (selectedConflicts.length === 0) {
   return {
     success: true,
     fixedSubjectCount: 0,
     updatedRecordCount: 0,
     clampedCount: 0
   };
 }

 const allAffectedIds = new Set(selectedConflicts.flatMap((c) => c.affectedResultIds));
 const previousEntries = (state.examResults || [])
   .filter((r) => allAffectedIds.has(r.id))
   .map((r) => ({ ...r }));
 const affectedStudents = new Set(previousEntries.map((r) => r.studentId));
 const actor = auth.currentUser?.username || auth.activeRole || 'system';
 const snapshotId = generateId('emds_');

 let workingResults = state.examResults || [];
 let totalReconciled = 0;
 let totalClamped = 0;

 selectedConflicts.forEach((conflict) => {
   const outcome = applyAssessmentReconciliationPlan({
     examResults: workingResults,
     newMapping: conflict.subject as CurriculumSubjectMapping,
     targetResultIds: conflict.affectedResultIds,
     strategy: 'clear_obsolete',
     reconciledBy: actor
   });
   workingResults = outcome.updatedResults;
   totalReconciled += outcome.reconciledCount;
   totalClamped += outcome.clampedCount;
 });

 const snap: ExamMarksDeletionSnapshot = {
   id: snapshotId,
   createdAt: new Date().toISOString(),
   deletedBy: actor,
   reason: params.reason || `Auto-Fix Assessment Conflicts (${selectedConflicts.length} subjects)`,
   scope: {
     sessionId: targetExam?.year || '',
     examId: params.examId,
     examName: targetExam?.name || params.examId,
     className: (selectedConflicts[0]?.subject as CurriculumSubjectMapping)?.className || '',
     sectionName: 'All',
     subjectId: selectedConflicts.map((c) => c.subjectId).join(','),
     subjectName: selectedConflicts.map((c) => c.subjectName).join(', ')
   },
   affectedStudentCount: affectedStudents.size,
   deletedEntries: previousEntries
 };

 safePersist('examResults', 'sync', syncExamResultsToDexie(workingResults));
 set((s) => ({
   examResults: workingResults,
   examMarksDeletionSnapshots: [snap, ...(s.examMarksDeletionSnapshots || [])].slice(0, 20)
 }));

 recordAuditEvent({
   eventType: 'EXAM_ASSESSMENT_RECONCILED',
   userId: auth.currentUser?.id,
   username: auth.currentUser?.username,
   role: auth.activeRole || 'system',
   action: 'AUTO_FIX_EXAM_ASSESSMENT_CONFLICTS',
   status: 'SUCCESS',
   details: {
     examId: params.examId,
     fixedSubjectCount: selectedConflicts.length,
     subjects: selectedConflicts.map((c) => ({
       subjectCode: c.subjectCode,
       obsolete: c.obsoleteComponents,
       overflows: c.overflowCount
     })),
     updatedRecordCount: totalReconciled,
     clampedCount: totalClamped,
     snapshotId
   }
 });

 return {
   success: true,
   fixedSubjectCount: selectedConflicts.length,
   updatedRecordCount: totalReconciled,
   clampedCount: totalClamped,
   snapshotId
 };
 },

 whiteLabel: { appName: '', appIcon: '', enabled: false },
 updateWhiteLabel: (data) => set((state) => ({ whiteLabel: { ...(state.whiteLabel || { appName: '', appIcon: '', enabled: false }), ...data } })),

 issuedTestimonials: [],
 addIssuedTestimonial: (test) => {
 assertPermission('testimonial:issue', 'Issue Testimonial');
 set((state) => {
 safePersist('testimonials', 'sync', syncTestimonialToDexie(test));
 return { issuedTestimonials: [test, ...(state.issuedTestimonials || [])] };
 });
 },
 updateIssuedTestimonial: (idOrTest, data) =>
 set((state) => {
 const id = typeof idOrTest === 'string' ? idOrTest : idOrTest.id;
 const updates = typeof idOrTest === 'string' ? (data || {}) : idOrTest;
 const updatedList = (state.issuedTestimonials || []).map((t) => {
 if (t.id === id) {
 const updated = { ...t, ...updates };
 safePersist('testimonials', 'sync', syncTestimonialToDexie(updated));
 return updated;
 }
 return t;
 });
 return { issuedTestimonials: updatedList };
 }),
 deleteIssuedTestimonial: (id) => {
 assertPermission('testimonial:delete', 'Delete Testimonial');
 set((state) => {
 safePersist('testimonials', 'delete', deleteTestimonialFromDexie(id));
 return {
 issuedTestimonials: (state.issuedTestimonials || []).filter((t) => t.id !== id)
 };
 });
 },

 savedProfessions: defaultProfessions,
 addSavedProfession: (prof) => set((state) => {
 const trimmed = prof.trim();
 if (!trimmed || (state.savedProfessions || defaultProfessions).includes(trimmed)) return state;
 return { savedProfessions: [...(state.savedProfessions || defaultProfessions), trimmed] };
 }),
 addProfession: (prof) => set((state) => {
 const trimmed = prof.trim();
 if (!trimmed || (state.savedProfessions || defaultProfessions).includes(trimmed)) return state;
 return { savedProfessions: [...(state.savedProfessions || defaultProfessions), trimmed] };
 }),
 updateSavedProfession: (oldProf, newProf) => set((state) => {
 const trimmed = newProf.trim();
 if (!trimmed) return state;
 return {
 savedProfessions: (state.savedProfessions || defaultProfessions).map(p => p === oldProf ? trimmed : p)
 };
 }),
 deleteSavedProfession: (prof) => set((state) => ({
 savedProfessions: (state.savedProfessions || defaultProfessions).filter(p => p !== prof)
 })),

 savedInstitutions: defaultPreviousInstitutions,
 addSavedInstitution: (inst) => set((state) => {
 const trimmed = inst.trim();
 if (!trimmed || (state.savedInstitutions || defaultPreviousInstitutions).includes(trimmed)) return state;
 return { savedInstitutions: [...(state.savedInstitutions || defaultPreviousInstitutions), trimmed] };
 }),
 addInstitution: (inst) => set((state) => {
 const trimmed = inst.trim();
 if (!trimmed || (state.savedInstitutions || defaultPreviousInstitutions).includes(trimmed)) return state;
 return { savedInstitutions: [...(state.savedInstitutions || defaultPreviousInstitutions), trimmed] };
 }),
 updateSavedInstitution: (oldInst, newInst) => set((state) => {
 const trimmed = newInst.trim();
 if (!trimmed) return state;
 return {
 savedInstitutions: (state.savedInstitutions || defaultPreviousInstitutions).map(i => i === oldInst ? trimmed : i)
 };
 }),
 deleteSavedInstitution: (inst) => set((state) => ({
 savedInstitutions: (state.savedInstitutions || defaultPreviousInstitutions).filter(i => i !== inst)
 })),

 savedBoards: defaultBoards,
 addSavedBoard: (board) => set((state) => {
 const trimmed = board.trim();
 if (!trimmed || (state.savedBoards || defaultBoards).includes(trimmed)) return state;
 return { savedBoards: [...(state.savedBoards || defaultBoards), trimmed] };
 }),
 addBoardOption: (board) => set((state) => {
 const trimmed = board.trim();
 if (!trimmed || (state.savedBoards || defaultBoards).includes(trimmed)) return state;
 return { savedBoards: [...(state.savedBoards || defaultBoards), trimmed] };
 }),
 updateSavedBoard: (oldBoard, newBoard) => set((state) => {
 const trimmed = newBoard.trim();
 if (!trimmed) return state;
 return {
 savedBoards: (state.savedBoards || defaultBoards).map(b => b === oldBoard ? trimmed : b)
 };
 }),
 deleteSavedBoard: (board) => set((state) => ({
 savedBoards: (state.savedBoards || defaultBoards).filter(b => b !== board)
 })),

 savedClasses: defaultPreviousClasses,
 addSavedClass: (cls) => set((state) => {
 const trimmed = cls.trim();
 if (!trimmed || (state.savedClasses || defaultPreviousClasses).includes(trimmed)) return state;
 return { savedClasses: [...(state.savedClasses || defaultPreviousClasses), trimmed] };
 }),
 addClassOption: (cls) => set((state) => {
 const trimmed = cls.trim();
 if (!trimmed || (state.savedClasses || defaultPreviousClasses).includes(trimmed)) return state;
 return { savedClasses: [...(state.savedClasses || defaultPreviousClasses), trimmed] };
 }),

 savedPassingYears: ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018'],
 addSavedPassingYear: (yr) => set((state) => {
 const trimmed = yr.trim();
 const years = state.savedPassingYears || ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018'];
 if (!trimmed || years.includes(trimmed)) return state;
 return { savedPassingYears: [trimmed, ...years] };
 }),
 addPassingYear: (yr) => set((state) => {
 const trimmed = yr.trim();
 const years = state.savedPassingYears || ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018'];
 if (!trimmed || years.includes(trimmed)) return state;
 return { savedPassingYears: [trimmed, ...years] };
 }),

 savedGuardianRelations: defaultGuardianRelations,
 addSavedGuardianRelation: (rel) => set((state) => {
 const trimmed = rel.trim();
 if (!trimmed || (state.savedGuardianRelations || defaultGuardianRelations).includes(trimmed)) return state;
 return { savedGuardianRelations: [...(state.savedGuardianRelations || defaultGuardianRelations), trimmed] };
 }),
 addGuardianRelation: (rel) => set((state) => {
 const trimmed = rel.trim();
 if (!trimmed || (state.savedGuardianRelations || defaultGuardianRelations).includes(trimmed)) return state;
 return { savedGuardianRelations: [...(state.savedGuardianRelations || defaultGuardianRelations), trimmed] };
 }),

 syncMasterDataFromStudents: () => set((state) => {
 const students = state.students || [];
 const currentLocs = [...(state.learnedLocations || [])];
 const currentProfessions = new Set(state.savedProfessions || defaultProfessions);
 const currentInstitutions = new Set(state.savedInstitutions || defaultPreviousInstitutions);
 const currentBoards = new Set(state.savedBoards || defaultBoards);

 students.forEach((s) => {
 if (s.fatherProfession && s.fatherProfession.trim()) currentProfessions.add(s.fatherProfession.trim());
 if (s.motherProfession && s.motherProfession.trim()) currentProfessions.add(s.motherProfession.trim());
 if (s.guardianProfession && s.guardianProfession.trim()) currentProfessions.add(s.guardianProfession.trim());
 if (s.prevSchoolName && s.prevSchoolName.trim()) currentInstitutions.add(s.prevSchoolName.trim());
 if (s.prevBoard && s.prevBoard.trim()) currentBoards.add(s.prevBoard.trim());
 if (s.board && s.board.trim()) currentBoards.add(s.board.trim());
 });

 // Ensure masterInstitutions also syncs with student previous schools
 const currentMasterInsts = [...(state.masterInstitutions || defaultMasterInstitutions)];
 const existingNames = new Set(
 currentMasterInsts.flatMap(i => [
 i.id.toLowerCase().trim(),
 i.name.toLowerCase().trim(),
 (i.nameBn || '').toLowerCase().trim()
 ])
 );

 students.forEach((s) => {
 if (s.prevSchoolName && s.prevSchoolName.trim()) {
 const cleanName = s.prevSchoolName.trim();
 if (!existingNames.has(cleanName.toLowerCase())) {
 existingNames.add(cleanName.toLowerCase());
 const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || Date.now().toString(36);
 currentMasterInsts.push({
 id: s.prevSchoolId || `inst_${slug}`,
 name: cleanName,
 nameBn: cleanName,
 });
 }
 }
 });

 // Ensure masterParas & masterHouseNames sync with student para / houseNo
 const currentMasterParas = [...(state.masterParas || defaultMasterParas)];
 const existingParaNames = new Set(
 currentMasterParas.flatMap(i => [
 i.id.toLowerCase().trim(),
 i.name.toLowerCase().trim(),
 (i.nameBn || '').toLowerCase().trim()
 ])
 );
 const currentMasterHouseNames = [...(state.masterHouseNames || defaultMasterHouseNames)];
 const existingHouseNames = new Set(
 currentMasterHouseNames.flatMap(i => [
 i.id.toLowerCase().trim(),
 i.name.toLowerCase().trim(),
 (i.nameBn || '').toLowerCase().trim()
 ])
 );

 students.forEach((s) => {
 for (const pRaw of [s.para, s.presentPara]) {
 const clean = (pRaw || '').trim();
 if (clean && !existingParaNames.has(clean.toLowerCase())) {
 existingParaNames.add(clean.toLowerCase());
 const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || Date.now().toString(36);
 currentMasterParas.push({
 id: `para_${slug}_${Math.random().toString(36).slice(2, 6)}`,
 name: clean,
 nameBn: clean,
 isSystem: false,
 });
 }
 }
 for (const hRaw of [s.houseNo, s.presentHouseNo]) {
 const clean = (hRaw || '').trim();
 if (clean && !existingHouseNames.has(clean.toLowerCase())) {
 existingHouseNames.add(clean.toLowerCase());
 const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || Date.now().toString(36);
 currentMasterHouseNames.push({
 id: `house_${slug}_${Math.random().toString(36).slice(2, 6)}`,
 name: clean,
 nameBn: clean,
 isSystem: false,
 });
 }
 }
 });

 DatabaseProvider.saveSettings('masterParas', currentMasterParas).catch(() => {});
 DatabaseProvider.saveSettings('masterHouseNames', currentMasterHouseNames).catch(() => {});

 return {
 learnedLocations: currentLocs,
 savedProfessions: Array.from(currentProfessions),
 savedInstitutions: Array.from(currentInstitutions),
 savedBoards: Array.from(currentBoards),
 masterInstitutions: currentMasterInsts,
 masterParas: currentMasterParas,
 masterHouseNames: currentMasterHouseNames,
 };
 }),

 exportBackupJSON: () => {
 assertPermission('backup:export', 'Export System Backup');
 const state = get();
 const exportData = {
      version: APP_VERSION,
      appName: 'Biddalok ERP',
 exportDate: new Date().toISOString(),
 institution: state.institution || defaultInstitution,
 students: state.students || [],
 staff: state.staff || [],
 scholarships: state.scholarships || [],
  scholarshipSettings: state.scholarshipSettings || { pmeatLogo: '', dsheLogo: '' },
  authorityLogos: mergeAuthorityLogoSlots(state.authorityLogos),
  websiteConfig: state.websiteConfig || createDefaultWebsiteConfig(),
  hspStipends: state.hspStipends || [],
  otherScholarships: state.otherScholarships || [],
 academicSessions: state.academicSessions || defaultSessions,
 admissionYears: state.admissionYears || defaultAdmissionYears,
 academicClasses: state.academicClasses || defaultClasses,
 academicGroups: state.academicGroups || defaultGroups,
 academicSections: state.academicSections || defaultSections,
 examResults: state.examResults || [],
 testimonialSettings: state.testimonialSettings || defaultTestimonialSettings,
 attestationSettings: state.attestationSettings || defaultAttestationSettings,
 examTerms: state.examTerms || defaultExamTerms,
 subjects: state.subjects || defaultSubjects,
 masterSubjects: state.masterSubjects || defaultMasterSubjects,
 curriculums: state.curriculums || defaultCurriculums,
 curriculumMappings: state.curriculumMappings || defaultCurriculumMappings,
 gradingRules: state.gradingRules || defaultGradingRules,
 examRoutines: state.examRoutines || [],
 classRoutineConfig: state.classRoutineConfig || defaultClassRoutineConfig,
 classRoutines: state.classRoutines || [],
 syllabi: state.syllabi || [],
 smsConfig: state.smsConfig || defaultSmsConfig,
 admitCardSettings: state.admitCardSettings || defaultAdmitCardSettings,
 marksheetSettings: state.marksheetSettings || defaultMarksheetSettings,
 staffIdCardSettings: state.staffIdCardSettings || defaultStaffIdCardSettings,
 studentIdCardSettings: state.studentIdCardSettings || defaultStudentIdCardSettings,
 systemFontSettings: state.systemFontSettings,
 uiPreferences: state.uiPreferences || defaultUiPreferences,
 examineeSelections: state.examineeSelections || [],
 examDailyAttendances: state.examDailyAttendances || [],
 issuedTestimonials: state.issuedTestimonials || [],
 learnedLocations: state.learnedLocations || [],
 savedProfessions: state.savedProfessions || [],
 savedInstitutions: state.savedInstitutions || [],
 savedBoards: state.savedBoards || [],
 savedClasses: state.savedClasses || [],
 savedPassingYears: state.savedPassingYears || [],
 savedGuardianRelations: state.savedGuardianRelations || [],
 masterGenders: state.masterGenders || [],
 masterReligions: state.masterReligions || [],
 masterBloodGroups: state.masterBloodGroups || [],
 masterNationalities: state.masterNationalities || [],
 masterMaritalStatuses: state.masterMaritalStatuses || [],
 masterDisabilities: state.masterDisabilities || [],
 masterProfessions: state.masterProfessions || [],
 masterRelations: state.masterRelations || [],
 masterInstitutions: state.masterInstitutions || [],
 masterBoards: state.masterBoards || [],
 masterPublicExams: state.masterPublicExams || [],
 masterFacilities: state.masterFacilities || [],
 masterCommitteeTypes: state.masterCommitteeTypes || [],
 masterBankPayments: state.masterBankPayments || defaultMasterBankPayments,
 masterParas: state.masterParas || defaultMasterParas,
 masterHouseNames: state.masterHouseNames || defaultMasterHouseNames,
      rooms: state.rooms || [],
 staffDesignations: state.staffDesignations || [],
 staffSubjects: state.staffSubjects || [],
 designationPermissions: state.designationPermissions || DEFAULT_DESIGNATION_PERMISSIONS,
 managingCommittee: state.managingCommittee || defaultManagingCommittee,
 managingCommitteesList: state.managingCommitteesList || [defaultManagingCommittee],
 subCommittees: state.subCommittees || [],
      masterBanks: state.masterBanks || defaultMasterBanks,
 classTeacherAssignments: state.classTeacherAssignments || [],
 subjectTeacherAssignments: state.subjectTeacherAssignments || [],
 payrollMonthlySheets: state.payrollMonthlySheets || [],
 financialTransactions: state.financialTransactions || [],
 followupCampaigns: state.followupCampaigns || [],
 followupTeams: state.followupTeams || [],
 followupAssignments: state.followupAssignments || [],
 followupVisits: state.followupVisits || [],
 whiteLabel: state.whiteLabel,
 };
 const rawJson = JSON.stringify(exportData);
 return encryptBackupData(rawJson);
 },

 exportFullBackupAsync: async (password?: string) => {
   assertPermission('backup:export', 'Export System Backup');
   const { createFullInstitutionBackup } = await import('../services/backupService');
   return createFullInstitutionBackup(password || '');
 },

 restoreBackupAsync: async (options: any) => {
   if (options && options.payload) {
     if (!options.internalSync) {
       assertPermission('backup:import', 'Import System Backup');
     }
     const incoming = options.payload;
     const mode: 'replace' | 'merge_keep_current' | 'merge_overwrite' =
       options.mode === 'merge_keep_current' || options.mode === 'merge_overwrite' || options.mode === 'replace'
         ? options.mode
         : 'replace';
     const currentState = get() as any;
     const nextPatch: Record<string, any> = {};

     // Build unified source map where settings entries take priority over empty SQLite placeholder arrays
     const combinedEntries = new Map<string, any>();
     for (const [k, v] of Object.entries(incoming)) {
       if (k === 'settings' || k === 'authData' || k === 'auditEvents' || k === 'mediaFiles' || k === 'moduleLocalSettings') {
         continue;
       }
       combinedEntries.set(k, v);
     }
     if (incoming.settings && typeof incoming.settings === 'object' && !Array.isArray(incoming.settings)) {
       for (const [sk, sv] of Object.entries(incoming.settings)) {
         const existingTop = combinedEntries.get(sk);
         const topIsEmptyArray = Array.isArray(existingTop) && existingTop.length === 0;
         const topTypeMismatch =
           sk in currentState &&
           !Array.isArray(currentState[sk]) &&
           Array.isArray(existingTop);
         if (existingTop === undefined || topIsEmptyArray || topTypeMismatch || !Array.isArray(sv)) {
           combinedEntries.set(sk, sv);
         } else if (Array.isArray(sv) && sv.length > (Array.isArray(existingTop) ? existingTop.length : 0)) {
           combinedEntries.set(sk, sv);
         }
       }
     }

     // Legacy alias support
     if (!combinedEntries.has('academicClasses') && Array.isArray(incoming.classes)) {
       combinedEntries.set('academicClasses', incoming.classes);
     }
     if (!combinedEntries.has('academicSections') && Array.isArray(incoming.sections)) {
       combinedEntries.set('academicSections', incoming.sections);
     }
     if (!combinedEntries.has('academicGroups') && Array.isArray(incoming.groups)) {
       combinedEntries.set('academicGroups', incoming.groups);
     }
     if (!combinedEntries.has('academicSessions') && Array.isArray(incoming.sessions)) {
       combinedEntries.set('academicSessions', incoming.sessions);
     }

     const mergeArrayByMode = (curArr: any[], incArr: any[]) => {
       if (mode === 'replace') return incArr;
       const isPrimitiveList =
         incArr.some((x) => typeof x === 'string' || typeof x === 'number') ||
         curArr.some((x) => typeof x === 'string' || typeof x === 'number');
       if (isPrimitiveList) {
         return Array.from(new Set([...curArr, ...incArr]));
       }
       const map = new Map<string, any>();
       if (mode === 'merge_keep_current') {
         incArr.forEach((r: any) => {
           if (r && typeof r === 'object' && r.id) map.set(String(r.id), r);
         });
         curArr.forEach((r: any) => {
           if (r && typeof r === 'object' && r.id) map.set(String(r.id), r);
         });
       } else {
         curArr.forEach((r: any) => {
           if (r && typeof r === 'object' && r.id) map.set(String(r.id), r);
         });
         incArr.forEach((r: any) => {
           if (r && typeof r === 'object' && r.id) map.set(String(r.id), r);
         });
       }
       return Array.from(map.values());
     };

     for (const [key, val] of combinedEntries.entries()) {
       if (!(key in currentState)) continue;
       const currentVal = currentState[key];
       if (typeof currentVal === 'function') continue;

       if (Array.isArray(currentVal)) {
         if (!Array.isArray(val)) continue;
         nextPatch[key] = mergeArrayByMode(currentVal, val);
       } else if (currentVal && typeof currentVal === 'object') {
         // Never overwrite an object state slice (e.g. studentIdCardSettings, institution) with an array
         if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
         if (mode === 'merge_keep_current') {
           const filled = { ...val };
           for (const [fk, fv] of Object.entries(currentVal)) {
             if (fv !== '' && fv !== null && fv !== undefined) {
               filled[fk] = fv;
             }
           }
           nextPatch[key] = filled;
         } else {
           nextPatch[key] = { ...currentVal, ...val };
         }
       } else if (val !== undefined && typeof val === typeof currentVal) {
         if (mode !== 'merge_keep_current' || !currentVal) {
           nextPatch[key] = val;
         }
       }
     }

     // Guarantee mandatory structural arrays are never left completely empty after replace
     if (Array.isArray(nextPatch.academicClasses) && nextPatch.academicClasses.length === 0) {
       nextPatch.academicClasses = currentState.academicClasses?.length ? currentState.academicClasses : defaultClasses;
     }
     if (Array.isArray(nextPatch.academicSections) && nextPatch.academicSections.length === 0) {
       nextPatch.academicSections = currentState.academicSections?.length ? currentState.academicSections : defaultSections;
     }
     if (Array.isArray(nextPatch.academicGroups) && nextPatch.academicGroups.length === 0) {
       nextPatch.academicGroups = currentState.academicGroups?.length ? currentState.academicGroups : defaultGroups;
     }
     if (Array.isArray(nextPatch.academicSessions) && nextPatch.academicSessions.length === 0) {
       nextPatch.academicSessions = currentState.academicSessions?.length ? currentState.academicSessions : defaultSessions;
     }
     if (Array.isArray(nextPatch.admissionYears) && nextPatch.admissionYears.length === 0) {
       nextPatch.admissionYears = currentState.admissionYears?.length ? currentState.admissionYears : defaultAdmissionYears;
     }
     if (Array.isArray(nextPatch.authorityLogos)) {
       nextPatch.authorityLogos = mergeAuthorityLogoSlots(nextPatch.authorityLogos);
     }
     if (Array.isArray(nextPatch.learnedLocations)) {
       const defaults = [...defaultDivisions, ...defaultDistricts, ...defaultUpazilas, ...defaultUnions];
       const seenIds = new Set(nextPatch.learnedLocations.map((l: any) => l?.id));
       const missing = defaults.filter((d) => !seenIds.has(d.id));
       if (missing.length > 0) {
         nextPatch.learnedLocations = [...nextPatch.learnedLocations, ...missing];
       }
     }

     set(nextPatch as any);
     try {
       get().syncCurriculumToExamSubjects();
     } catch {
       // non-fatal
     }
     return { success: true };
   }
   assertPermission('backup:import', 'Import System Backup');
   const { restoreInstitutionFromBackup } = await import('../services/backupService');
   return restoreInstitutionFromBackup(options?.validationResult || {}, options);
 },

 importBackupJSON: (jsonStr: string) => {
   assertPermission('backup:import', 'Import System Backup');
 try {
 if (!jsonStr || typeof jsonStr !== 'string') return false;
 
 let parsed;
 try {
 // First try to decrypt
 const decrypted = decryptBackupData(jsonStr);
 if (!decrypted) return false;
 parsed = JSON.parse(decrypted);
 } catch (decryptErr) {
 // Fallback for older plain JSON backups if needed (optional)
 try {
 parsed = JSON.parse(jsonStr);
 } catch {
 return false;
 }
 }

 if (!parsed || typeof parsed !== 'object') return false;

 // Validate that the structure contains legitimate data
 const hasValidPayload = 
 parsed.institution || 
 Array.isArray(parsed.students) || 
 Array.isArray(parsed.staff) || 
 Array.isArray(parsed.academicClasses);

 if (!hasValidPayload) {
 console.error('Backup JSON missing core payload structures.');
 return false;
 }

 // Sanitize students array
 const cleanStudents = Array.isArray(parsed.students) 
 ? parsed.students.filter((s: any) => s && typeof s === 'object' && (s.id || s.name || s.nameBn))
 : [];

 // Sanitize staff array
 const cleanStaff = Array.isArray(parsed.staff)
 ? parsed.staff.filter((m: any) => m && typeof m === 'object' && (m.id || m.name || m.nameBn))
 : [];

 // Sanitize classes
 const cleanSessions = Array.isArray(parsed.academicSessions) && parsed.academicSessions.length > 0
 ? parsed.academicSessions.filter((s: any) => s && typeof s === 'object' && s.name)
 : defaultSessions;

 const cleanAdmissionYears = Array.isArray(parsed.admissionYears) && parsed.admissionYears.length > 0
 ? parsed.admissionYears.filter((y: any) => y && typeof y === 'object' && (y.year || y.name))
 : (get().admissionYears || defaultAdmissionYears);

 const cleanClasses = Array.isArray(parsed.academicClasses) && parsed.academicClasses.length > 0
 ? parsed.academicClasses.filter((c: any) => c && typeof c === 'object' && c.name)
 : defaultClasses;

 // Sanitize groups
 const cleanGroups = Array.isArray(parsed.academicGroups) && parsed.academicGroups.length > 0
 ? parsed.academicGroups.filter((g: any) => g && typeof g === 'object' && g.name)
 : defaultGroups;

 // Sanitize sections
 const cleanSections = Array.isArray(parsed.academicSections) && parsed.academicSections.length > 0
 ? parsed.academicSections.filter((s: any) => s && typeof s === 'object' && s.name)
 : defaultSections;

 // Sanitize exam results
 const cleanExamResults = Array.isArray(parsed.examResults)
 ? parsed.examResults.filter((r: any) => r && typeof r === 'object' && r.id)
 : [];

 const cleanScholarships = Array.isArray(parsed.scholarships)
 ? parsed.scholarships.filter((s: any) => s && typeof s === 'object' && s.id)
 : (get().scholarships || []);

 if (cleanStudents.length > 0) {
 safePersist('students', 'sync', syncStudentsToDexie(cleanStudents));
 }
 if (cleanExamResults.length > 0) {
 safePersist('examResults', 'sync', syncExamResultsToDexie(cleanExamResults));
 }
 if (cleanStaff.length > 0) {
 safePersist('staff', 'sync', syncStaffToDexie(cleanStaff));
 }
 if (cleanClasses.length > 0) {
 safePersist('academicClasses', 'sync', syncClassesToDexie(cleanClasses));
 }
 if (cleanSessions.length > 0) {
 safePersist('academicSessions', 'sync', syncSessionsToDexie(cleanSessions));
 }
 if (cleanAdmissionYears.length > 0) {
 safePersist('admissionYears', 'sync', syncAdmissionYearsToDexie(cleanAdmissionYears));
 }
 if (cleanGroups.length > 0) {
 safePersist('academicGroups', 'sync', syncGroupsToDexie(cleanGroups));
 }
 if (cleanSections.length > 0) {
 safePersist('academicSections', 'sync', syncSectionsToDexie(cleanSections));
 }

 const cleanCurriculums = Array.isArray(parsed.curriculums) && parsed.curriculums.length > 0
 ? parsed.curriculums
 : (get().curriculums || defaultCurriculums);

 const cleanCurriculumMappings = Array.isArray(parsed.curriculumMappings) && parsed.curriculumMappings.length > 0
 ? parsed.curriculumMappings
 : (get().curriculumMappings || defaultCurriculumMappings);

 const cleanMasterSubjects = Array.isArray(parsed.masterSubjects) && parsed.masterSubjects.length > 0
 ? parsed.masterSubjects
 : (get().masterSubjects || defaultMasterSubjects);

 const cleanExamRoutines = Array.isArray(parsed.examRoutines)
 ? parsed.examRoutines
 : (get().examRoutines || []);

 const cleanIssuedTestimonials = Array.isArray(parsed.issuedTestimonials)
 ? parsed.issuedTestimonials
 : [];

 const cleanClassTeacherAssignments = Array.isArray(parsed.classTeacherAssignments)
 ? parsed.classTeacherAssignments
 : (get().classTeacherAssignments || []);

 const cleanSubjectTeacherAssignments = Array.isArray(parsed.subjectTeacherAssignments)
 ? parsed.subjectTeacherAssignments
 : (get().subjectTeacherAssignments || []);

 const cleanPayrollMonthlySheets = Array.isArray(parsed.payrollMonthlySheets)
 ? parsed.payrollMonthlySheets
 : (get().payrollMonthlySheets || []);

 const cleanStaffDesignations = Array.isArray(parsed.staffDesignations) && parsed.staffDesignations.length > 0
 ? parsed.staffDesignations
 : (get().staffDesignations || defaultStaffDesignations);

 const cleanStaffSubjects = Array.isArray(parsed.staffSubjects) && parsed.staffSubjects.length > 0
 ? parsed.staffSubjects
 : (get().staffSubjects || defaultStaffSubjects);

 const cleanDesignationPermissions = Array.isArray(parsed.designationPermissions) && parsed.designationPermissions.length > 0
 ? parsed.designationPermissions
 : (get().designationPermissions || DEFAULT_DESIGNATION_PERMISSIONS);

 const cleanManagingCommittee = parsed.managingCommittee && typeof parsed.managingCommittee === 'object'
 ? parsed.managingCommittee
 : (get().managingCommittee || defaultManagingCommittee);

 const cleanManagingCommitteesList = Array.isArray(parsed.managingCommitteesList) && parsed.managingCommitteesList.length > 0
 ? parsed.managingCommitteesList
 : (get().managingCommitteesList || [defaultManagingCommittee]);

 const cleanSubCommittees = Array.isArray(parsed.subCommittees)
 ? parsed.subCommittees.filter((c: any) => c && typeof c === 'object' && c.id)
 : (get().subCommittees || []);

 if (cleanCurriculums.length > 0) safePersist('curriculums', 'sync', syncCurriculumsToDexie(cleanCurriculums));
 if (cleanCurriculumMappings.length > 0) safePersist('curriculums', 'sync', syncCurriculumMappingsToDexie(cleanCurriculumMappings));
 if (cleanMasterSubjects.length > 0) safePersist('masterSubjects', 'sync', syncMasterSubjectsToDexie(cleanMasterSubjects));
 if (cleanExamRoutines.length > 0) safePersist('examRoutines', 'sync', syncExamRoutinesToDexie(cleanExamRoutines));
 if (cleanIssuedTestimonials.length > 0) safePersist('testimonials', 'sync', syncTestimonialsToDexie(cleanIssuedTestimonials));
 if (cleanClassTeacherAssignments.length > 0) safePersist('classTeacherAssignments', 'sync', syncClassTeacherAssignmentsToDexie(cleanClassTeacherAssignments));
 if (cleanSubjectTeacherAssignments.length > 0) safePersist('subjectTeacherAssignments', 'sync', syncSubjectTeacherAssignmentsToDexie(cleanSubjectTeacherAssignments));
 if (cleanPayrollMonthlySheets.length > 0) safePersist('payroll', 'sync', syncPayrollSheetsToDexie(cleanPayrollMonthlySheets));

 const cleanFinancialTransactions = Array.isArray(parsed.financialTransactions)
 ? parsed.financialTransactions.filter((t: any) => t && typeof t === 'object' && t.id)
 : [];

 const cleanFollowupCampaigns = Array.isArray(parsed.followupCampaigns)
 ? parsed.followupCampaigns.filter((c: any) => c && typeof c === 'object' && c.id)
 : [];

 const cleanFollowupTeams = Array.isArray(parsed.followupTeams)
 ? parsed.followupTeams.filter((t: any) => t && typeof t === 'object' && t.id)
 : [];

 const cleanFollowupAssignments = Array.isArray(parsed.followupAssignments)
 ? parsed.followupAssignments.filter((a: any) => a && typeof a === 'object' && a.id)
 : [];

 const cleanFollowupVisits = Array.isArray(parsed.followupVisits)
 ? parsed.followupVisits.filter((v: any) => v && typeof v === 'object' && v.id)
 : [];

 if (cleanFinancialTransactions.length > 0) {
   db.financialTransactions.bulkPut(cleanFinancialTransactions).catch(() => {});
 }
 if (cleanFollowupCampaigns.length > 0) {
   db.followupCampaigns.bulkPut(cleanFollowupCampaigns).catch(() => {});
 }
 if (cleanFollowupTeams.length > 0) {
   db.followupTeams.bulkPut(cleanFollowupTeams).catch(() => {});
 }
 if (cleanFollowupAssignments.length > 0) {
   db.followupAssignments.bulkPut(cleanFollowupAssignments).catch(() => {});
 }
 if (cleanFollowupVisits.length > 0) {
   db.followupVisits.bulkPut(cleanFollowupVisits).catch(() => {});
 }

  const importedOtherScholarships = Array.isArray(parsed.otherScholarships)
    ? parsed.otherScholarships.filter((s: any) => s && typeof s === 'object' && s.id)
    : (get().otherScholarships || []);

  if (cleanScholarships.length > 0) {
    DatabaseProvider.saveSettings('scholarships', cleanScholarships).catch(() => {});
  }
  if (importedOtherScholarships.length > 0) {
    DatabaseProvider.saveSettings('otherScholarships', importedOtherScholarships).catch(() => {});
  }

  set({
  institution: parsed.institution && typeof parsed.institution === 'object' 
  ? { ...defaultInstitution, ...parsed.institution } 
  : defaultInstitution,
  students: Array.isArray(parsed.students) ? cleanStudents : (get().students || []),
  staff: Array.isArray(parsed.staff) ? cleanStaff : (get().staff || []),
  scholarships: cleanScholarships,
   hspStipends: Array.isArray(parsed.hspStipends) ? parsed.hspStipends : (get().hspStipends || []),
   otherScholarships: importedOtherScholarships,
 scholarshipSettings: parsed.scholarshipSettings && typeof parsed.scholarshipSettings === 'object'
 ? { ...get().scholarshipSettings, ...parsed.scholarshipSettings }
 : get().scholarshipSettings,
 authorityLogos: Array.isArray(parsed.authorityLogos)
 ? mergeAuthorityLogoSlots(parsed.authorityLogos)
 : mergeAuthorityLogoSlots(get().authorityLogos),
 websiteConfig: parsed.websiteConfig && typeof parsed.websiteConfig === 'object'
 ? { ...createDefaultWebsiteConfig(), ...parsed.websiteConfig }
 : (get().websiteConfig || createDefaultWebsiteConfig()),
 financialTransactions: Array.isArray(parsed.financialTransactions) ? cleanFinancialTransactions : (get().financialTransactions || []),
 followupCampaigns: Array.isArray(parsed.followupCampaigns) ? cleanFollowupCampaigns : (get().followupCampaigns || []),
 followupTeams: Array.isArray(parsed.followupTeams) ? cleanFollowupTeams : (get().followupTeams || []),
 followupAssignments: Array.isArray(parsed.followupAssignments) ? cleanFollowupAssignments : (get().followupAssignments || []),
 followupVisits: Array.isArray(parsed.followupVisits) ? cleanFollowupVisits : (get().followupVisits || []),
 academicSessions: cleanSessions,
 admissionYears: cleanAdmissionYears,
 academicClasses: cleanClasses,
 academicGroups: cleanGroups,
 academicSections: cleanSections,
 examResults: cleanExamResults,
 testimonialSettings: parsed.testimonialSettings && typeof parsed.testimonialSettings === 'object' 
 ? { ...defaultTestimonialSettings, ...parsed.testimonialSettings } 
 : defaultTestimonialSettings,
 attestationSettings: parsed.attestationSettings && typeof parsed.attestationSettings === 'object' 
 ? { ...defaultAttestationSettings, ...parsed.attestationSettings } 
 : defaultAttestationSettings,
 examTerms: Array.isArray(parsed.examTerms) && parsed.examTerms.length > 0
 ? parsed.examTerms
 : get().examTerms || defaultExamTerms,
 subjects: Array.isArray(parsed.subjects) && parsed.subjects.length > 0
 ? parsed.subjects
 : get().subjects || defaultSubjects,
 masterSubjects: cleanMasterSubjects,
 curriculums: cleanCurriculums,
 curriculumMappings: cleanCurriculumMappings,
 gradingRules: Array.isArray(parsed.gradingRules) && parsed.gradingRules.length > 0
 ? parsed.gradingRules
 : get().gradingRules || defaultGradingRules,
 examRoutines: cleanExamRoutines,
 classRoutineConfig: parsed.classRoutineConfig && typeof parsed.classRoutineConfig === 'object'
   ? { ...defaultClassRoutineConfig, ...parsed.classRoutineConfig }
   : (get().classRoutineConfig || defaultClassRoutineConfig),
 classRoutines: Array.isArray(parsed.classRoutines) ? parsed.classRoutines : (get().classRoutines || []),
 syllabi: Array.isArray(parsed.syllabi) ? parsed.syllabi : (get().syllabi || []),
 smsConfig: parsed.smsConfig && typeof parsed.smsConfig === 'object'
   ? { ...defaultSmsConfig, ...parsed.smsConfig }
   : (get().smsConfig || defaultSmsConfig),
 admitCardSettings: parsed.admitCardSettings && typeof parsed.admitCardSettings === 'object'
 ? { ...defaultAdmitCardSettings, ...parsed.admitCardSettings }
 : defaultAdmitCardSettings,
 marksheetSettings: parsed.marksheetSettings && typeof parsed.marksheetSettings === 'object'
 ? { ...defaultMarksheetSettings, ...parsed.marksheetSettings }
 : defaultMarksheetSettings,
 staffIdCardSettings: parsed.staffIdCardSettings && typeof parsed.staffIdCardSettings === 'object'
 ? { ...defaultStaffIdCardSettings, ...parsed.staffIdCardSettings }
 : defaultStaffIdCardSettings,
 studentIdCardSettings: parsed.studentIdCardSettings && typeof parsed.studentIdCardSettings === 'object'
 ? { ...defaultStudentIdCardSettings, ...parsed.studentIdCardSettings }
 : defaultStudentIdCardSettings,
 examineeSelections: Array.isArray(parsed.examineeSelections) ? parsed.examineeSelections : (get().examineeSelections || []),
 examDailyAttendances: Array.isArray(parsed.examDailyAttendances) ? parsed.examDailyAttendances : (get().examDailyAttendances || []),
 issuedTestimonials: cleanIssuedTestimonials,
 staffDesignations: cleanStaffDesignations,
 staffSubjects: cleanStaffSubjects,
 designationPermissions: cleanDesignationPermissions,
 managingCommittee: cleanManagingCommittee,
 managingCommitteesList: cleanManagingCommitteesList,
 subCommittees: cleanSubCommittees,
 rooms: Array.isArray(parsed.rooms) ? parsed.rooms : (get().rooms || []),
 masterBanks: Array.isArray(parsed.masterBanks) && parsed.masterBanks.length > 0 ? parsed.masterBanks : (get().masterBanks || defaultMasterBanks),
 masterBankPayments: Array.isArray(parsed.masterBankPayments) && parsed.masterBankPayments.length > 0 ? parsed.masterBankPayments : (get().masterBankPayments || defaultMasterBankPayments),
 masterParas: Array.isArray(parsed.masterParas) && parsed.masterParas.length > 0 ? parsed.masterParas : (get().masterParas || defaultMasterParas),
 masterHouseNames: Array.isArray(parsed.masterHouseNames) ? parsed.masterHouseNames : (get().masterHouseNames || defaultMasterHouseNames),
 classTeacherAssignments: cleanClassTeacherAssignments,
 subjectTeacherAssignments: cleanSubjectTeacherAssignments,
 payrollMonthlySheets: cleanPayrollMonthlySheets,
 learnedLocations: (() => {
 const current = Array.isArray(parsed.learnedLocations) ? parsed.learnedLocations : [];
 const existingIdSet = new Set(current.map((l: any) => l.id));
 const defaults = [...defaultDivisions, ...defaultDistricts, ...defaultUpazilas, ...defaultUnions];
 const missingDefaults = defaults.filter(d => !existingIdSet.has(d.id));
 return missingDefaults.length > 0 ? [...current, ...missingDefaults] : (current.length > 0 ? current : defaults);
 })(),
 savedProfessions: Array.isArray(parsed.savedProfessions) && parsed.savedProfessions.length > 0
 ? parsed.savedProfessions
 : get().savedProfessions,
 savedInstitutions: Array.isArray(parsed.savedInstitutions) && parsed.savedInstitutions.length > 0
 ? parsed.savedInstitutions
 : get().savedInstitutions,
 savedBoards: Array.isArray(parsed.savedBoards) && parsed.savedBoards.length > 0
 ? parsed.savedBoards
 : get().savedBoards,
 savedClasses: Array.isArray(parsed.savedClasses) && parsed.savedClasses.length > 0
 ? parsed.savedClasses
 : get().savedClasses,
 savedPassingYears: Array.isArray(parsed.savedPassingYears) && parsed.savedPassingYears.length > 0
 ? parsed.savedPassingYears
 : get().savedPassingYears,
 savedGuardianRelations: Array.isArray(parsed.savedGuardianRelations) && parsed.savedGuardianRelations.length > 0
 ? parsed.savedGuardianRelations
 : get().savedGuardianRelations,
 masterGenders: Array.isArray(parsed.masterGenders) && parsed.masterGenders.length > 0
 ? parsed.masterGenders
 : get().masterGenders,
 masterReligions: Array.isArray(parsed.masterReligions) && parsed.masterReligions.length > 0
 ? parsed.masterReligions
 : get().masterReligions,
 masterBloodGroups: Array.isArray(parsed.masterBloodGroups) && parsed.masterBloodGroups.length > 0
 ? parsed.masterBloodGroups
 : get().masterBloodGroups,
 masterNationalities: Array.isArray(parsed.masterNationalities) && parsed.masterNationalities.length > 0
 ? parsed.masterNationalities
 : get().masterNationalities,
 masterMaritalStatuses: Array.isArray(parsed.masterMaritalStatuses) && parsed.masterMaritalStatuses.length > 0
 ? parsed.masterMaritalStatuses
 : get().masterMaritalStatuses,
 masterDisabilities: Array.isArray(parsed.masterDisabilities) && parsed.masterDisabilities.length > 0
 ? parsed.masterDisabilities
 : get().masterDisabilities,
 masterProfessions: Array.isArray(parsed.masterProfessions) && parsed.masterProfessions.length > 0
 ? parsed.masterProfessions
 : get().masterProfessions,
 masterRelations: Array.isArray(parsed.masterRelations) && parsed.masterRelations.length > 0
 ? parsed.masterRelations
 : get().masterRelations,
 masterInstitutions: Array.isArray(parsed.masterInstitutions) && parsed.masterInstitutions.length > 0
 ? parsed.masterInstitutions
 : get().masterInstitutions,
 masterBoards: Array.isArray(parsed.masterBoards) && parsed.masterBoards.length > 0
 ? parsed.masterBoards
 : get().masterBoards,
 masterPublicExams: Array.isArray(parsed.masterPublicExams) && parsed.masterPublicExams.length > 0
 ? parsed.masterPublicExams
 : get().masterPublicExams,
 masterFacilities: ensureSystemMasterFacilities(
 Array.isArray(parsed.masterFacilities) && parsed.masterFacilities.length > 0
 ? parsed.masterFacilities
 : get().masterFacilities
 ),
 masterCommitteeTypes: Array.isArray(parsed.masterCommitteeTypes) && parsed.masterCommitteeTypes.length > 0
 ? parsed.masterCommitteeTypes
 : get().masterCommitteeTypes,
 systemFontSettings: parsed.systemFontSettings && typeof parsed.systemFontSettings === 'object' ? parsed.systemFontSettings : get().systemFontSettings,
 whiteLabel: parsed.whiteLabel && typeof parsed.whiteLabel === 'object'
 ? parsed.whiteLabel
 : get().whiteLabel,
 });
 return true;
 } catch (e) {
 console.error('Failed to parse and validate backup JSON:', e);
 return false;
 }
 },

 resetToDefaults: () => {
   assertPermission('database:reset', 'Reset Database');
   clearAllDexieTables();
 set({
 institution: defaultInstitution,
 students: [],
 staff: initialSampleStaff,
 scholarships: [],
  scholarshipSettings: { pmeatLogo: '', dsheLogo: '' },
  authorityLogos: DEFAULT_AUTHORITY_LOGO_SLOTS,
  hspStipends: [],
  otherScholarships: [],
 academicSessions: defaultSessions,
 admissionYears: defaultAdmissionYears,
 academicClasses: defaultClasses,
 academicGroups: defaultGroups,
 academicSections: defaultSections,
 testimonialSettings: defaultTestimonialSettings,
 attestationSettings: defaultAttestationSettings,
 examTerms: defaultExamTerms,
 subjects: defaultSubjects,
 masterSubjects: defaultMasterSubjects,
 curriculums: defaultCurriculums,
 curriculumMappings: defaultCurriculumMappings,
 gradingRules: defaultGradingRules,
  examRoutines: [],
 classRoutineConfig: defaultClassRoutineConfig,
 classRoutines: [],
 syllabi: [],
 smsConfig: defaultSmsConfig,
 admitCardSettings: defaultAdmitCardSettings,
 marksheetSettings: defaultMarksheetSettings,
 staffIdCardSettings: defaultStaffIdCardSettings,
 studentIdCardSettings: defaultStudentIdCardSettings,
 examResults: [],
 issuedTestimonials: [],
 classTeacherAssignments: initialClassTeacherAssignments,
 subjectTeacherAssignments: initialSubjectTeacherAssignments,
 payrollMonthlySheets: initialSamplePayroll,
 financialTransactions: [],
 followupCampaigns: [],
 followupTeams: [],
 followupAssignments: [],
 followupVisits: [],
 managingCommittee: defaultManagingCommittee,
 managingCommitteesList: [defaultManagingCommittee],
 subCommittees: [],
 staffDesignations: defaultStaffDesignations,
 staffSubjects: defaultStaffSubjects,
 designationPermissions: DEFAULT_DESIGNATION_PERMISSIONS,
 });
 },

 flushStorageToDisk: async () => {
 await storageQueueManager.flushPendingWrites('biddalok-database-v1');
 },

 getStorageStatus: () => {
 return storageQueueManager.getStatus();
 }
 }),
 {
 name: 'biddalok-database-v1', // unique storage key
 storage: createSafeJsonStorage(() => asyncNonBlockingStorage),
 partialize: (state) => ({
 language: state.language,
 institution: state.institution,
 
 scholarships: state.scholarships,
  scholarshipSettings: state.scholarshipSettings,
  authorityLogos: state.authorityLogos,
  websiteConfig: state.websiteConfig,
  hspStipends: state.hspStipends,
  otherScholarships: state.otherScholarships,
 
 academicSessions: state.academicSessions,
 admissionYears: state.admissionYears,
 academicClasses: state.academicClasses,
 academicGroups: state.academicGroups,
 academicSections: state.academicSections,
 testimonialSettings: state.testimonialSettings,
 attestationSettings: state.attestationSettings,
 examTerms: state.examTerms,
 subjects: state.subjects,
 masterSubjects: state.masterSubjects,
 curriculums: state.curriculums,
 curriculumMappings: state.curriculumMappings,
 gradingRules: state.gradingRules,
  examRoutines: state.examRoutines,
 classRoutineConfig: state.classRoutineConfig,
 classRoutines: state.classRoutines,
 syllabi: state.syllabi,
 smsConfig: state.smsConfig,
 admitCardSettings: state.admitCardSettings,
 marksheetSettings: state.marksheetSettings,
 examRankingPolicy: state.examRankingPolicy,
 examMarksDeletionSnapshots: state.examMarksDeletionSnapshots,
 staffIdCardSettings: state.staffIdCardSettings,
 studentIdCardSettings: state.studentIdCardSettings,
 systemFontSettings: state.systemFontSettings,
 uiPreferences: state.uiPreferences || defaultUiPreferences,
 examineeSelections: state.examineeSelections,
 examDailyAttendances: state.examDailyAttendances,
 
 whiteLabel: state.whiteLabel,
 issuedTestimonials: state.issuedTestimonials,
 learnedLocations: state.learnedLocations,
 savedProfessions: state.savedProfessions,
 savedInstitutions: state.savedInstitutions,
 savedBoards: state.savedBoards,
 savedClasses: state.savedClasses,
 savedPassingYears: state.savedPassingYears,
 savedGuardianRelations: state.savedGuardianRelations,
 masterGenders: state.masterGenders,
 masterReligions: state.masterReligions,
 masterBloodGroups: state.masterBloodGroups,
 masterNationalities: state.masterNationalities,
 masterMaritalStatuses: state.masterMaritalStatuses,
 masterDisabilities: state.masterDisabilities,
 masterProfessions: state.masterProfessions,
 masterRelations: state.masterRelations,
 masterInstitutions: state.masterInstitutions,
 masterBoards: state.masterBoards,
 masterPublicExams: state.masterPublicExams,
 masterFacilities: state.masterFacilities,
 masterCommitteeTypes: state.masterCommitteeTypes,
 masterBankPayments: state.masterBankPayments,
 masterParas: state.masterParas,
 masterHouseNames: state.masterHouseNames,
 rooms: state.rooms,
 staffDesignations: state.staffDesignations,
 staffSubjects: state.staffSubjects,
 designationPermissions: state.designationPermissions,
 managingCommittee: state.managingCommittee,
 managingCommitteesList: state.managingCommitteesList,
 subCommittees: state.subCommittees,
 masterBanks: state.masterBanks,
 classTeacherAssignments: state.classTeacherAssignments,
 subjectTeacherAssignments: state.subjectTeacherAssignments,
 payrollMonthlySheets: state.payrollMonthlySheets,
 }),
 onRehydrateStorage: () => (state) => {
 if (state) {
 if (!state.academicSessions || state.academicSessions.length === 0) {
 state.academicSessions = defaultSessions;
 }
 if (!state.admissionYears || state.admissionYears.length === 0) {
 state.admissionYears = defaultAdmissionYears;
 }
 if (!state.academicClasses || state.academicClasses.length === 0) {
 state.academicClasses = defaultClasses;
 }
 if (!state.academicGroups || state.academicGroups.length === 0) {
 state.academicGroups = defaultGroups;
 }
 if (!state.academicSections || state.academicSections.length === 0) {
 state.academicSections = defaultSections;
 }
 // Ensure 5 default paras are always present
 if (!Array.isArray(state.masterParas) || state.masterParas.length === 0) {
 state.masterParas = defaultMasterParas;
 } else {
 const existingParaIds = new Set(state.masterParas.map(p => p.id));
 const missingParas = defaultMasterParas.filter(p => !existingParaIds.has(p.id));
 if (missingParas.length > 0) {
 state.masterParas = [...state.masterParas, ...missingParas];
 }
 }
 if (!Array.isArray(state.masterHouseNames)) {
 state.masterHouseNames = defaultMasterHouseNames;
 }
 state.authorityLogos = mergeAuthorityLogoSlots(state.authorityLogos);
 const defWeb = createDefaultWebsiteConfig();
 state.websiteConfig = state.websiteConfig
   ? {
       ...defWeb,
       ...state.websiteConfig,
       appearance: { ...defWeb.appearance, ...(state.websiteConfig.appearance || {}) },
       seo: { ...defWeb.seo, ...(state.websiteConfig.seo || {}) },
       enabledPages: { ...defWeb.enabledPages, ...(state.websiteConfig.enabledPages || {}) },
       narratives: { ...defWeb.narratives, ...(state.websiteConfig.narratives || {}) },
       entityVisibility: { ...defWeb.entityVisibility, ...(state.websiteConfig.entityVisibility || {}) },
       githubDeploy: { ...defWeb.githubDeploy, ...(state.websiteConfig.githubDeploy || {}) },
     }
   : defWeb;

 // Auto-heal relational IDs for any legacy students, subjects, routines, and exam results
 const classes = state.academicClasses || defaultClasses;
 const sections = state.academicSections || defaultSections;
 const groups = state.academicGroups || defaultGroups;
 const sessions = state.academicSessions || defaultSessions;
 const genders = state.masterGenders || defaultMasterGenders;
 const religions = state.masterReligions || defaultMasterReligions;
 const bloodGroups = state.masterBloodGroups || defaultMasterBloodGroups;
 const nationalities = state.masterNationalities || defaultMasterNationalities;
 const maritalStatuses = state.masterMaritalStatuses || defaultMasterMaritalStatuses;
 const disabilities = state.masterDisabilities || defaultMasterDisabilities;
 const rawProfessions = state.masterProfessions || defaultMasterProfessions;
 const professions = rawProfessions.some((p) => p.id === 'prof_na')
   ? rawProfessions
   : [...rawProfessions, ...defaultMasterProfessions.filter((p) => p.id === 'prof_na')];
 state.masterProfessions = professions;
 const relations = state.masterRelations || defaultMasterRelations;
 const institutions = state.masterInstitutions || defaultMasterInstitutions;
 const boards = state.masterBoards || defaultMasterBoards;
 const facilities = state.masterFacilities || defaultMasterFacilities;
 const paras = state.masterParas || defaultMasterParas;
 const houseNames = state.masterHouseNames || defaultMasterHouseNames;
 const locations = state.learnedLocations || [];

 if (state.students && state.students.length > 0) {
 let changed = false;
 const healedStudents = state.students.map((s) => {
 const linked = linkStudentIds(s, { 
 classes, 
 sections, 
 groups, 
 sessions,
 genders,
 religions,
 bloodGroups,
 nationalities,
 maritalStatuses,
 disabilities,
 professions,
 relations,
 institutions,
 boards,
 facilities,
 paras,
 houseNames,
 locations
 });
 if (
 linked.classId !== s.classId ||
 linked.sectionId !== s.sectionId ||
 linked.groupId !== s.groupId ||
 linked.sessionId !== s.sessionId ||
 linked.genderId !== s.genderId ||
 linked.religionId !== s.religionId ||
 linked.bloodGroupId !== s.bloodGroupId ||
 linked.nationalityId !== s.nationalityId ||
 linked.maritalStatusId !== s.maritalStatusId ||
 linked.disabilityId !== s.disabilityId ||
 linked.fatherProfessionId !== s.fatherProfessionId ||
 linked.motherProfessionId !== s.motherProfessionId ||
 linked.guardianProfessionId !== s.guardianProfessionId ||
 linked.guardianRelationId !== s.guardianRelationId ||
 linked.prevSchoolId !== s.prevSchoolId ||
 linked.prevBoardId !== s.prevBoardId ||
 linked.specialFacilityId !== s.specialFacilityId ||
 linked.paraId !== s.paraId ||
 linked.houseNameId !== s.houseNameId
 ) {
 changed = true;
 return linked;
 }
 return s;
 });
 if (changed) {
 state.students = healedStudents;
 safePersist('students', 'sync', syncStudentsToDexie(healedStudents));
 }
 }

 if (!state.curriculums || state.curriculums.length === 0) {
 state.curriculums = defaultCurriculums;
 }
 const activeCurrId = (state.curriculums || defaultCurriculums).find((c) => c.isDefault)?.id || defaultCurriculumId;
 const localCurrTombstones = readLocalCurriculumTombstonesSync();
 const currCheck = ensureNctb2025CurriculumSeed(state.curriculumMappings, state.masterSubjects, localCurrTombstones);
 state.masterSubjects = currCheck.masterSubjects;
 state.curriculumMappings = currCheck.curriculumMappings;
 if (currCheck.didUpgrade) {
 safePersist('masterSubjects', 'sync', syncMasterSubjectsToDexie(currCheck.masterSubjects));
 safePersist('curriculums', 'sync', syncCurriculumMappingsToDexie(currCheck.curriculumMappings));
 }

 if (!state.gradingRules || state.gradingRules.length === 0) {
 state.gradingRules = defaultGradingRules;
 }

 if (!state.examTerms || state.examTerms.length === 0) {
 state.examTerms = defaultExamTerms;
 }

 // Always project subjects[] strictly from active curriculumMappings (isActive !== false)
 // so stale legacy subjects from older persisted Zustand blobs never survive an upgrade.
 const activeMappingsForProjection = (state.curriculumMappings || defaultCurriculumMappings).filter(
   (m) => m.curriculumId === activeCurrId && m.isActive !== false
 );
 state.subjects = mapCurriculumMappingsToSubjects(activeMappingsForProjection, classes, groups);

 if (!state.admitCardSettings || !state.admitCardSettings.instructions || state.admitCardSettings.instructions.length === 0) {
 state.admitCardSettings = defaultAdmitCardSettings;
 }

 state.marksheetSettings = state.marksheetSettings && typeof state.marksheetSettings === 'object'
 ? { ...defaultMarksheetSettings, ...state.marksheetSettings }
 : defaultMarksheetSettings;

 state.uiPreferences = state.uiPreferences && typeof state.uiPreferences === 'object'
 ? { ...defaultUiPreferences, ...state.uiPreferences }
 : defaultUiPreferences;

 if (state.examRoutines && state.examRoutines.length > 0) {
 state.examRoutines = state.examRoutines.map((rt) => linkExamRoutineIds(rt, { classes, subjects: state.subjects }));
 } else if (!state.examRoutines || state.examRoutines.length === 0) {
 state.examRoutines = [];
 }

 if (state.examResults && state.examResults.length > 0) {
 const localResTombstones = readLocalExamResultTombstonesSync();
 state.examResults = state.examResults
   .filter((res) => !(res?.id && localResTombstones.has(res.id)))
   .map((res) => linkExamResultIds(res, { classes, groups, sessions }));
 }

    if (!state.financialTransactions) {
      state.financialTransactions = [];
    }

    // Auto-heal and reconcile national geographic locations
    const defaults = [...defaultDivisions, ...defaultDistricts, ...defaultUpazilas, ...defaultUnions];
    const currentLocs = Array.isArray(state.learnedLocations) ? state.learnedLocations : [];
    const existingIdSet = new Set(currentLocs.map((l: any) => l.id));
    const missingDefaults = defaults.filter(d => !existingIdSet.has(d.id));

    if (missingDefaults.length > 0 || currentLocs.length < defaults.length) {
      const mergedMap = new Map<string, LocationItem>();
      defaults.forEach(d => mergedMap.set(d.id, d));
      currentLocs.forEach((l: any) => {
        if (l && l.id) {
          if (!mergedMap.has(l.id)) {
            mergedMap.set(l.id, l);
          } else {
            const def = mergedMap.get(l.id)!;
            mergedMap.set(l.id, { ...def, ...l });
          }
        }
      });
      const healedLocations = Array.from(mergedMap.values());
      state.learnedLocations = healedLocations;
      DatabaseProvider.saveSettings('learnedLocations', healedLocations).catch(() => {});
    }
  }
},
 }
 )
);

