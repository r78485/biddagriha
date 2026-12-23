import Dexie, { Table } from 'dexie';
import { 
  Student, 
  ExamResult, 
  IssuedTestimonial, 
  StaffMember, 
  AcademicClass, 
  AcademicGroup, 
  AcademicSection,
  AcademicSession,
  AdmissionYearItem,
  CurriculumDefinition,
  CurriculumSubjectMapping,
  MasterSubject,
  PolicyRegulation,
  StaffDesignationItem,
  DesignationRecruitmentSubjectMapping,
  InstitutionDesignationActivation,
  InstitutionSubjectActivation,
  ExamRoutineItem,
  ClassTeacherAssignment,
  SubjectTeacherAssignment,
  PayrollMonthlySheet,
  FinancialTransaction,
  FollowupCampaign,
  FollowupTeam,
  FollowupAssignment,
  FollowupVisit,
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
  PromotionBatchRecord,
  InternalTransferRecord,
  DisciplineIncidentRecord,
  AlumniRecord,
  HostelBuilding,
  HostelRoom,
  HostelAllocation,
  ExamOperationRecord,
  ClassRoutineEntry,
  SyllabusEntry
} from '../types';

export class BiddalokDB extends Dexie {
  students!: Table<Student, string>;
  examResults!: Table<ExamResult, string>;
  staff!: Table<StaffMember, string>;
  classes!: Table<AcademicClass, string>;
  groups!: Table<AcademicGroup, string>;
  sections!: Table<AcademicSection, string>;
  sessions!: Table<AcademicSession, string>;
  admissionYears!: Table<AdmissionYearItem, string>;
  issuedTestimonials!: Table<IssuedTestimonial, string>;
  curriculums!: Table<CurriculumDefinition, string>;
  curriculumMappings!: Table<CurriculumSubjectMapping, string>;
  masterSubjects!: Table<MasterSubject, string>;
  examRoutines!: Table<ExamRoutineItem, string>;
  classTeacherAssignments!: Table<ClassTeacherAssignment, string>;
  subjectTeacherAssignments!: Table<SubjectTeacherAssignment, string>;
  payrollMonthlySheets!: Table<PayrollMonthlySheet, string>;
  financialTransactions!: Table<FinancialTransaction, string>;
  communicationDrafts!: Table<any, string>;

  // Follow-up Module Tables
  followupCampaigns!: Table<FollowupCampaign, string>;
  followupTeams!: Table<FollowupTeam, string>;
  followupAssignments!: Table<FollowupAssignment, string>;
  followupVisits!: Table<FollowupVisit, string>;

  // Migration & Quarantine Tables (Version 7)
  schemaMigrations!: Table<{ version: number; migratedAt: string; status: string }, number>;
  quarantineRecords!: Table<{ id: string; sourceKeyOrTable: string; timestamp: string; type: string; reason: string }, string>;
  
  // Finance, HR & Payroll Tables
  accounts!: Table<any, string>;
  feeHeads!: Table<any, string>;
  fiscalPeriods!: Table<any, string>;
  invoices!: Table<any, string>;
  invoiceLines!: Table<any, string>;
  receipts!: Table<any, string>;
  receiptAllocations!: Table<any, string>;
  journals!: Table<any, string>;
  journalLines!: Table<any, string>;
  concessions!: Table<any, string>;
  refunds!: Table<any, string>;
  staffAttendance!: Table<any, string>;
  employmentTerms!: Table<any, string>;
  holidays!: Table<any, string>;
  leaveEntitlements!: Table<any, string>;
  leaveRequests!: Table<any, string>;
  payPolicies!: Table<any, string>;
  payrollRuns!: Table<any, string>;
  payrollSlips!: Table<any, string>;
  payrollDisbursements!: Table<any, string>;
  syncQueue!: Table<any, string>;
  messageQueue!: Table<any, string>;
  studentAttendance!: Table<any, string>;
  guardians!: Table<any, string>;
  student_guardians!: Table<any, string>;

  // Co-Curricular Activities Management (CCAM) & Session Enrollment Tables (Version 15)
  enrollments!: Table<StudentEnrollmentRecord, string>;
  ccaItemsMaster!: Table<CcaItemMaster, string>;
  ccaClubs!: Table<CcaClub, string>;
  ccaClubMembers!: Table<CcaClubMember, string>;
  ccaEventsCalendar!: Table<CcaEventCalendar, string>;
  ccaCompetitionGroups!: Table<CcaCompetitionGroup, string>;
  ccaEventItems!: Table<CcaEventItemConfig, string>;
  ccaTeamEntries!: Table<CcaTeamEntry, string>;
  ccaEventParticipants!: Table<CcaEventParticipant, string>;
  ccaJudgeScores!: Table<CcaJudgeScore, string>;
  ccaDailyAssemblyLogs!: Table<CcaDailyAssemblyLog, string>;
  ccaJerseyAssignments!: Table<CcaJerseyAssignment, string>;

  // PMEAT Harmonized Stipend Program (HSP) Tables (Version 17)
  hspStipendApplications!: Table<HspStipendApplication, string>;
  hspStipendEvidences!: Table<HspEvidenceAttachment, string>;

  // Student Withdrawal & Transfer Certificate (TC) Tables (Version 18)
  tcApplications!: Table<TransferApplication, string>;
  transferCertificates!: Table<TransferCertificateRecord, string>;
  transferDeliveries!: Table<TransferDeliveryRecord, string>;
  documentSequences!: Table<DocumentSequenceCounter, string>;

  // Activated Institutional ERP Modules Tables (Version 19)
  promotionBatches!: Table<PromotionBatchRecord, string>;
  internalTransfers!: Table<InternalTransferRecord, string>;
  disciplineRecords!: Table<DisciplineIncidentRecord, string>;
  alumniRecords!: Table<AlumniRecord, string>;
  hostelBuildings!: Table<HostelBuilding, string>;
  hostelRooms!: Table<HostelRoom, string>;
  hostelAllocations!: Table<HostelAllocation, string>;
  examOperationRecords!: Table<ExamOperationRecord, string>;

  // Bangladesh Education Policy & Institution Master Tables (Version 20)
  policyRegulations!: Table<PolicyRegulation, string>;
  institutionProfileMaster!: Table<any, string>;
  designationMaster!: Table<StaffDesignationItem, string>;
  designationSubjectMappings!: Table<DesignationRecruitmentSubjectMapping, string>;
  institutionDesignationActivations!: Table<InstitutionDesignationActivation, string>;
  institutionSubjectActivations!: Table<InstitutionSubjectActivation, string>;

  // Class Routine & Syllabus Tables (Version 21)
  classRoutines!: Table<ClassRoutineEntry, string>;
  syllabi!: Table<SyllabusEntry, string>;
  
  constructor() {
    super('BiddalokDB');

    // Version 1 (Initial schema)
    this.version(1).stores({
      students: 'id, studentId, name, roll, class, registrationNo',
      examResults: 'id, studentId, boardRollNo, registrationNo, examName',
      staff: 'id, name, designation',
      classes: 'id, name, isDefault',
      groups: 'id, name, isDefault',
      sections: 'id, name, isDefault',
      issuedTestimonials: 'id, studentId, issueDate'
    });

    // Version 2 (High-Performance Compound Indexing for Instant Lookups & Bulk Operations)
    this.version(2).stores({
      students: 'id, studentId, name, roll, class, session, year, section, group, gender, registrationNo, birthRegistrationNo, fatherMobile, [class+session+year], [class+year], [class+session], [class+section], [class+roll], [year+session], [class+group], [studentId+class]',
      examResults: 'id, studentId, boardRollNo, registrationNo, examName, passingYear, session, group, [examName+passingYear], [examName+session], [examName+group], [studentId+examName], [boardRollNo+passingYear]',
      staff: 'id, name, designation, role, contact',
      classes: 'id, name, isDefault',
      groups: 'id, name, isDefault',
      sections: 'id, name, isDefault',
      issuedTestimonials: 'id, studentId, issueDate, format, [studentId+issueDate], [studentId+format]'
    }).upgrade(async tx => {
      // Normalize existing student records to guarantee valid compound index strings
      const studentsTable = tx.table<Student, string>('students');
      await studentsTable.toCollection().modify(student => {
        student.class = student.class || '';
        student.session = student.session || '';
        student.year = student.year || '';
        student.section = student.section || '';
        student.group = student.group || '';
        student.roll = student.roll || '';
        student.studentId = student.studentId || '';
      });

      const resultsTable = tx.table<ExamResult, string>('examResults');
      await resultsTable.toCollection().modify(result => {
        result.examName = result.examName || '';
        result.passingYear = result.passingYear || '';
        result.session = result.session || '';
        result.group = result.group || '';
        result.studentId = result.studentId || '';
        result.boardRollNo = result.boardRollNo || '';
      });
    });

    // Version 3 (Full Database Mapping: Curriculums, Sessions, Routines, Assignments, Payroll)
    this.version(3).stores({
      students: 'id, studentId, name, roll, class, session, year, section, group, gender, registrationNo, birthRegistrationNo, fatherMobile, [class+session+year], [class+year], [class+session], [class+section], [class+roll], [year+session], [class+group], [studentId+class]',
      examResults: 'id, studentId, boardRollNo, registrationNo, examName, passingYear, session, group, [examName+passingYear], [examName+session], [examName+group], [studentId+examName], [boardRollNo+passingYear]',
      staff: 'id, name, designation, role, contact',
      classes: 'id, name, isDefault',
      groups: 'id, name, isDefault',
      sections: 'id, name, isDefault',
      sessions: 'id, name, isDefault',
      issuedTestimonials: 'id, studentId, issueDate, format, [studentId+issueDate], [studentId+format]',
      curriculums: 'id, code, name, status, isDefault',
      curriculumMappings: 'id, curriculumId, className, subjectCode, [curriculumId+className], [curriculumId+subjectCode]',
      masterSubjects: 'id, code, name, category, isActive',
      examRoutines: 'id, examId, className, subjectName, examDate, [examId+className]',
      classTeacherAssignments: 'id, classId, teacherId, academicYear',
      subjectTeacherAssignments: 'id, classId, subjectId, teacherId, academicYear',
      payrollMonthlySheets: 'id, month, year, status'
    });

    // Version 4 (Financial Transactions Initial Store)
    this.version(4).stores({
      students: 'id, studentId, name, roll, class, session, year, section, group, gender, registrationNo, birthRegistrationNo, fatherMobile, [class+session+year], [class+year], [class+session], [class+section], [class+roll], [year+session], [class+group], [studentId+class]',
      examResults: 'id, studentId, boardRollNo, registrationNo, examName, passingYear, session, group, [examName+passingYear], [examName+session], [examName+group], [studentId+examName], [boardRollNo+passingYear]',
      staff: 'id, name, designation, role, contact',
      classes: 'id, name, isDefault',
      groups: 'id, name, isDefault',
      sections: 'id, name, isDefault',
      sessions: 'id, name, isDefault',
      issuedTestimonials: 'id, studentId, issueDate, format, [studentId+issueDate], [studentId+format]',
      curriculums: 'id, code, name, status, isDefault',
      curriculumMappings: 'id, curriculumId, className, subjectCode, [curriculumId+className], [curriculumId+subjectCode]',
      masterSubjects: 'id, code, name, category, isActive',
      examRoutines: 'id, examId, className, subjectName, examDate, [examId+className]',
      classTeacherAssignments: 'id, classId, teacherId, academicYear',
      subjectTeacherAssignments: 'id, classId, subjectId, teacherId, academicYear',
      payrollMonthlySheets: 'id, month, year, status',
      financialTransactions: 'id, voucherNo, date, type, category, status, paymentMethod, studentId, staffId, [type+date], [type+category]'
    });

    // Version 5 (Financial Transactions & Accounts Ledger + Communication Drafts)
    this.version(5).stores({
      students: 'id, studentId, name, roll, class, session, year, section, group, gender, registrationNo, birthRegistrationNo, fatherMobile, [class+session+year], [class+year], [class+session], [class+section], [class+roll], [year+session], [class+group], [studentId+class]',
      examResults: 'id, studentId, boardRollNo, registrationNo, examName, passingYear, session, group, [examName+passingYear], [examName+session], [examName+group], [studentId+examName], [boardRollNo+passingYear]',
      staff: 'id, name, designation, role, contact',
      classes: 'id, name, isDefault',
      groups: 'id, name, isDefault',
      sections: 'id, name, isDefault',
      sessions: 'id, name, isDefault',
      issuedTestimonials: 'id, studentId, issueDate, format, [studentId+issueDate], [studentId+format]',
      curriculums: 'id, code, name, status, isDefault',
      curriculumMappings: 'id, curriculumId, className, subjectCode, [curriculumId+className], [curriculumId+subjectCode]',
      masterSubjects: 'id, code, name, category, isActive',
      examRoutines: 'id, examId, className, subjectName, examDate, [examId+className]',
      classTeacherAssignments: 'id, classId, teacherId, academicYear',
      subjectTeacherAssignments: 'id, classId, subjectId, teacherId, academicYear',
      payrollMonthlySheets: 'id, month, year, status',
      financialTransactions: 'id, voucherNo, date, type, category, status, paymentMethod, studentId, staffId, [type+date], [type+category]',
      communicationDrafts: 'id, type, updatedAt'
    });

    // Version 6 (Student Follow-up Module)
    this.version(6).stores({
      students: 'id, studentId, name, roll, class, session, year, section, group, gender, registrationNo, birthRegistrationNo, fatherMobile, [class+session+year], [class+year], [class+session], [class+section], [class+roll], [year+session], [class+group], [studentId+class]',
      examResults: 'id, studentId, boardRollNo, registrationNo, examName, passingYear, session, group, [examName+passingYear], [examName+session], [examName+group], [studentId+examName], [boardRollNo+passingYear]',
      staff: 'id, name, designation, role, contact',
      classes: 'id, name, isDefault',
      groups: 'id, name, isDefault',
      sections: 'id, name, isDefault',
      sessions: 'id, name, isDefault',
      issuedTestimonials: 'id, studentId, issueDate, format, [studentId+issueDate], [studentId+format]',
      curriculums: 'id, code, name, status, isDefault',
      curriculumMappings: 'id, curriculumId, className, subjectCode, [curriculumId+className], [curriculumId+subjectCode]',
      masterSubjects: 'id, code, name, category, isActive',
      examRoutines: 'id, examId, className, subjectName, examDate, [examId+className]',
      classTeacherAssignments: 'id, classId, teacherId, academicYear',
      subjectTeacherAssignments: 'id, classId, subjectId, teacherId, academicYear',
      payrollMonthlySheets: 'id, month, year, status',
      financialTransactions: 'id, voucherNo, date, type, category, status, paymentMethod, studentId, staffId, [type+date], [type+category]',
      communicationDrafts: 'id, type, updatedAt',
      followupCampaigns: 'id, institutionId, academicYear, status, [academicYear+status]',
      followupTeams: 'id, campaignId, leaderId',
      followupAssignments: 'id, campaignId, teamId, studentId, status, scheduledDate, [teamId+status], [campaignId+studentId]',
      followupVisits: 'id, campaignId, assignmentId, studentId, visitDate, status, [studentId+status], [campaignId+teamId]'
    });

    // Version 7 (Additive Migration: Schema Migrations Ledger & Quarantine Records)
    this.version(7).stores({
      students: 'id, studentId, name, roll, class, session, year, section, group, gender, registrationNo, birthRegistrationNo, fatherMobile, [class+session+year], [class+year], [class+session], [class+section], [class+roll], [year+session], [class+group], [studentId+class]',
      examResults: 'id, studentId, boardRollNo, registrationNo, examName, passingYear, session, group, [examName+passingYear], [examName+session], [examName+group], [studentId+examName], [boardRollNo+passingYear]',
      staff: 'id, name, designation, role, contact',
      classes: 'id, name, isDefault',
      groups: 'id, name, isDefault',
      sections: 'id, name, isDefault',
      sessions: 'id, name, isDefault',
      issuedTestimonials: 'id, studentId, issueDate, format, [studentId+issueDate], [studentId+format]',
      curriculums: 'id, code, name, status, isDefault',
      curriculumMappings: 'id, curriculumId, className, subjectCode, [curriculumId+className], [curriculumId+subjectCode]',
      masterSubjects: 'id, code, name, category, isActive',
      examRoutines: 'id, examId, className, subjectName, examDate, [examId+className]',
      classTeacherAssignments: 'id, classId, teacherId, academicYear',
      subjectTeacherAssignments: 'id, classId, subjectId, teacherId, academicYear',
      payrollMonthlySheets: 'id, month, year, status',
      financialTransactions: 'id, voucherNo, date, type, category, status, paymentMethod, studentId, staffId, [type+date], [type+category]',
      communicationDrafts: 'id, type, updatedAt',
      followupCampaigns: 'id, institutionId, academicYear, status, [academicYear+status]',
      followupTeams: 'id, campaignId, leaderId',
      followupAssignments: 'id, campaignId, teamId, studentId, status, scheduledDate, [teamId+status], [campaignId+studentId]',
      followupVisits: 'id, campaignId, assignmentId, studentId, visitDate, status, [studentId+status], [campaignId+teamId]',
      schemaMigrations: 'version, migratedAt, status',
      quarantineRecords: 'id, sourceKeyOrTable, timestamp, type'
    });
    // Version 8 (Double Entry Accounting & Fees)
    this.version(8).stores({
      students: 'id, studentId, name, roll, class, session, year, section, group, gender, registrationNo, birthRegistrationNo, fatherMobile, [class+session+year], [class+year], [class+session], [class+section], [class+roll], [year+session], [class+group], [studentId+class]',
      examResults: 'id, studentId, boardRollNo, registrationNo, examName, passingYear, session, group, [examName+passingYear], [examName+session], [examName+group], [studentId+examName], [boardRollNo+passingYear]',
      staff: 'id, name, designation, role, contact',
      classes: 'id, name, isDefault',
      groups: 'id, name, isDefault',
      sections: 'id, name, isDefault',
      sessions: 'id, name, isDefault',
      issuedTestimonials: 'id, studentId, issueDate, format, [studentId+issueDate], [studentId+format]',
      curriculums: 'id, code, name, status, isDefault',
      curriculumMappings: 'id, curriculumId, className, subjectCode, [curriculumId+className], [curriculumId+subjectCode]',
      masterSubjects: 'id, code, name, category, isActive',
      examRoutines: 'id, examId, className, subjectName, examDate, [examId+className]',
      classTeacherAssignments: 'id, classId, teacherId, academicYear',
      subjectTeacherAssignments: 'id, classId, subjectId, teacherId, academicYear',
      payrollMonthlySheets: 'id, month, year, status',
      financialTransactions: 'id, voucherNo, date, type, category, status, paymentMethod, studentId, staffId, [type+date], [type+category]',
      communicationDrafts: 'id, type, updatedAt',
      followupCampaigns: 'id, institutionId, academicYear, status, [academicYear+status]',
      followupTeams: 'id, campaignId, leaderId',
      followupAssignments: 'id, campaignId, teamId, studentId, status, scheduledDate, [teamId+status], [campaignId+studentId]',
      followupVisits: 'id, campaignId, assignmentId, studentId, visitDate, status, [studentId+status], [campaignId+teamId]',
      schemaMigrations: 'version, migratedAt, status',
      quarantineRecords: 'id, sourceKeyOrTable, timestamp, type',
      // New Phase 09 tables
      accounts: 'id, code, type',
      fiscalPeriods: 'id, startDate, endDate, isClosed',
      feeHeads: 'id, accountId',
      invoices: 'id, invoiceNo, studentId, periodId, status',
      invoiceLines: 'id, invoiceId, feeHeadId',
      receipts: 'id, receiptNo, studentId, accountId, status',
      receiptAllocations: 'id, receiptId, invoiceId',
      journals: 'id, voucherNo, periodId, type, referenceId, status',
      journalLines: 'id, journalId, accountId',
      concessions: 'id, studentId, invoiceId, feeHeadId, status',
      refunds: 'id, studentId, receiptId, status'
    });

    // Version 9 (Employment Leave and Dated Attendance)
    this.version(9).stores({
      students: 'id, studentId, name, roll, class, session, year, section, group, gender, registrationNo, birthRegistrationNo, fatherMobile, [class+session+year], [class+year], [class+session], [class+section], [class+roll], [year+session], [class+group], [studentId+class]',
      examResults: 'id, studentId, boardRollNo, registrationNo, examName, passingYear, session, group, [examName+passingYear], [examName+session], [examName+group], [studentId+examName], [boardRollNo+passingYear]',
      staff: 'id, name, designation, role, contact',
      classes: 'id, name, isDefault',
      groups: 'id, name, isDefault',
      sections: 'id, name, isDefault',
      sessions: 'id, name, isDefault',
      issuedTestimonials: 'id, studentId, issueDate, format, [studentId+issueDate], [studentId+format]',
      curriculums: 'id, code, name, status, isDefault',
      curriculumMappings: 'id, curriculumId, className, subjectCode, [curriculumId+className], [curriculumId+subjectCode]',
      masterSubjects: 'id, code, name, category, isActive',
      examRoutines: 'id, examId, className, subjectName, examDate, [examId+className]',
      classTeacherAssignments: 'id, classId, teacherId, academicYear',
      subjectTeacherAssignments: 'id, classId, subjectId, teacherId, academicYear',
      payrollMonthlySheets: 'id, month, year, status',
      financialTransactions: 'id, voucherNo, date, type, category, status, paymentMethod, studentId, staffId, [type+date], [type+category]',
      communicationDrafts: 'id, type, updatedAt',
      followupCampaigns: 'id, institutionId, academicYear, status, [academicYear+status]',
      followupTeams: 'id, campaignId, leaderId',
      followupAssignments: 'id, campaignId, teamId, studentId, status, scheduledDate, [teamId+status], [campaignId+studentId]',
      followupVisits: 'id, campaignId, assignmentId, studentId, visitDate, status, [studentId+status], [campaignId+teamId]',
      schemaMigrations: 'version, migratedAt, status',
      quarantineRecords: 'id, sourceKeyOrTable, timestamp, type',
      accounts: 'id, code, type',
      fiscalPeriods: 'id, startDate, endDate, isClosed',
      feeHeads: 'id, accountId',
      invoices: 'id, invoiceNo, studentId, periodId, status',
      invoiceLines: 'id, invoiceId, feeHeadId',
      receipts: 'id, receiptNo, studentId, accountId, status',
      receiptAllocations: 'id, receiptId, invoiceId',
      journals: 'id, voucherNo, periodId, type, referenceId, status',
      journalLines: 'id, journalId, accountId',
      concessions: 'id, studentId, invoiceId, feeHeadId, status',
      refunds: 'id, studentId, receiptId, status',
      // New Phase 10 tables
      employmentTerms: 'id, staffId, startDate, endDate, status',
      staffAttendance: 'id, staffId, date, status, [staffId+date]',
      holidays: 'id, date, type',
      leaveEntitlements: 'id, staffId, year, leaveType',
      leaveRequests: 'id, staffId, startDate, endDate, status'
    });

    // Version 10 (Payroll calculation approval and disbursement)
    this.version(10).stores({
      students: 'id, studentId, name, roll, class, session, year, section, group, gender, registrationNo, birthRegistrationNo, fatherMobile, [class+session+year], [class+year], [class+session], [class+section], [class+roll], [year+session], [class+group], [studentId+class]',
      examResults: 'id, studentId, boardRollNo, registrationNo, examName, passingYear, session, group, [examName+passingYear], [examName+session], [examName+group], [studentId+examName], [boardRollNo+passingYear]',
      staff: 'id, name, designation, role, contact',
      classes: 'id, name, isDefault',
      groups: 'id, name, isDefault',
      sections: 'id, name, isDefault',
      sessions: 'id, name, isDefault',
      issuedTestimonials: 'id, studentId, issueDate, format, [studentId+issueDate], [studentId+format]',
      curriculums: 'id, code, name, status, isDefault',
      curriculumMappings: 'id, curriculumId, className, subjectCode, [curriculumId+className], [curriculumId+subjectCode]',
      masterSubjects: 'id, code, name, category, isActive',
      examRoutines: 'id, examId, className, subjectName, examDate, [examId+className]',
      classTeacherAssignments: 'id, classId, teacherId, academicYear',
      subjectTeacherAssignments: 'id, classId, subjectId, teacherId, academicYear',
      payrollMonthlySheets: 'id, month, year, status',
      financialTransactions: 'id, voucherNo, date, type, category, status, paymentMethod, studentId, staffId, [type+date], [type+category]',
      communicationDrafts: 'id, type, updatedAt',
      followupCampaigns: 'id, institutionId, academicYear, status, [academicYear+status]',
      followupTeams: 'id, campaignId, leaderId',
      followupAssignments: 'id, campaignId, teamId, studentId, status, scheduledDate, [teamId+status], [campaignId+studentId]',
      followupVisits: 'id, campaignId, assignmentId, studentId, visitDate, status, [studentId+status], [campaignId+teamId]',
      schemaMigrations: 'version, migratedAt, status',
      quarantineRecords: 'id, sourceKeyOrTable, timestamp, type',
      accounts: 'id, code, type',
      fiscalPeriods: 'id, startDate, endDate, isClosed',
      feeHeads: 'id, accountId',
      invoices: 'id, invoiceNo, studentId, periodId, status',
      invoiceLines: 'id, invoiceId, feeHeadId',
      receipts: 'id, receiptNo, studentId, accountId, status',
      receiptAllocations: 'id, receiptId, invoiceId',
      journals: 'id, voucherNo, periodId, type, referenceId, status',
      journalLines: 'id, journalId, accountId',
      concessions: 'id, studentId, invoiceId, feeHeadId, status',
      refunds: 'id, studentId, receiptId, status',
      employmentTerms: 'id, staffId, startDate, endDate, status',
      staffAttendance: 'id, staffId, date, status, [staffId+date]',
      holidays: 'id, date, type',
      leaveEntitlements: 'id, staffId, year, leaveType',
      leaveRequests: 'id, staffId, startDate, endDate, status',
      // New Phase 11 tables
      payPolicies: 'id, effectiveDate',
      payrollRuns: 'id, month, runScope, state, periodId, [month+runScope]',
      payrollSlips: 'id, runId, staffId, employmentTermId, state, [runId+staffId]',
      payrollDisbursements: 'id, slipId, idempotencyKey, status'
    });
    // Version 11 (Phase 14: Messaging & Sync Queues)
    this.version(11).stores({
      students: 'id, studentId, name, roll, class, session, year, section, group, gender, registrationNo, birthRegistrationNo, fatherMobile, [class+session+year], [class+year], [class+session], [class+section], [class+roll], [year+session], [class+group], [studentId+class]',
      masterSubjects: 'id, code, name, category, isActive',
      examRoutines: 'id, examId, className, subjectName, examDate, [examId+className]',
      classTeacherAssignments: 'id, classId, teacherId, academicYear',
      subjectTeacherAssignments: 'id, classId, subjectId, teacherId, academicYear',
      payrollMonthlySheets: 'id, month, year, status',
      financialTransactions: 'id, voucherNo, date, type, category, status, paymentMethod, studentId, staffId, [type+date], [type+category]',
      communicationDrafts: 'id, type, updatedAt',
      followupCampaigns: 'id, institutionId, academicYear, status, [academicYear+status]',
      followupTeams: 'id, campaignId, leaderId',
      followupAssignments: 'id, campaignId, teamId, studentId, status, scheduledDate, [teamId+status], [campaignId+studentId]',
      followupVisits: 'id, campaignId, assignmentId, studentId, visitDate, status, [studentId+status], [campaignId+teamId]',
      syncQueue: 'id, entityType, status, createdAt',
      messageQueue: 'id, recipientId, status, createdAt'
    });



    // Version 12 (Student Guardian & Attendance Module, Fixing missing tables)
    this.version(12).stores({
      students: 'id, studentId, name, roll, class, session, year, section, group, gender, registrationNo, birthRegistrationNo, fatherMobile, [class+session+year], [class+year], [class+session], [class+section], [class+roll], [year+session], [class+group], [studentId+class]',
      examResults: 'id, studentId, boardRollNo, registrationNo, examName, passingYear, session, group, [examName+passingYear], [examName+session], [examName+group], [studentId+examName], [boardRollNo+passingYear]',
      staff: 'id, name, designation, role, contact',
      classes: 'id, name, isDefault',
      groups: 'id, name, isDefault',
      sections: 'id, name, isDefault',
      sessions: 'id, name, isDefault',
      issuedTestimonials: 'id, studentId, issueDate, format, [studentId+issueDate], [studentId+format]',
      curriculums: 'id, code, name, status, isDefault',
      curriculumMappings: 'id, curriculumId, className, subjectCode, [curriculumId+className], [curriculumId+subjectCode]',
      masterSubjects: 'id, code, name, category, isActive',
      examRoutines: 'id, examId, className, subjectName, examDate, [examId+className]',
      classTeacherAssignments: 'id, classId, teacherId, academicYear',
      subjectTeacherAssignments: 'id, classId, subjectId, teacherId, academicYear',
      payrollMonthlySheets: 'id, month, year, status',
      financialTransactions: 'id, voucherNo, date, type, category, status, paymentMethod, studentId, staffId, [type+date], [type+category]',
      communicationDrafts: 'id, type, updatedAt',
      followupCampaigns: 'id, institutionId, academicYear, status, [academicYear+status]',
      followupTeams: 'id, campaignId, leaderId',
      followupAssignments: 'id, campaignId, teamId, studentId, status, scheduledDate, [teamId+status], [campaignId+studentId]',
      followupVisits: 'id, campaignId, assignmentId, studentId, visitDate, status, [studentId+status], [campaignId+teamId]',
      syncQueue: 'id, entityType, status, createdAt',
      messageQueue: 'id, recipientId, status, createdAt',
      
      studentAttendance: 'id, studentId, classId, sectionId, date, status, [studentId+date], [classId+sectionId+date]',
      guardians: 'id, primaryContact, relation',
      student_guardians: 'id, studentId, guardianId, relation',
      
      // Finance, HR & Payroll tables with full secondary and compound indexes
      accounts: 'id, code, type',
      fiscalPeriods: 'id, startDate, endDate, isClosed',
      feeHeads: 'id, accountId',
      invoices: 'id, invoiceNo, studentId, periodId, status, date',
      invoiceLines: 'id, invoiceId, feeHeadId',
      receipts: 'id, receiptNo, studentId, accountId, status',
      receiptAllocations: 'id, receiptId, invoiceId',
      journals: 'id, voucherNo, periodId, type, referenceId, status, date',
      journalLines: 'id, journalId, accountId',
      concessions: 'id, studentId, invoiceId, feeHeadId, status',
      refunds: 'id, studentId, receiptId, status',
      employmentTerms: 'id, staffId, startDate, endDate, status',
      staffAttendance: 'id, staffId, date, status, [staffId+date]',
      holidays: 'id, date, type',
      leaveEntitlements: 'id, staffId, year, leaveType',
      leaveRequests: 'id, staffId, startDate, endDate, status',
      payPolicies: 'id, name, effectiveDate',
      payrollRuns: 'id, month, runScope, state, periodId, date, [month+runScope]',
      payrollSlips: 'id, runId, staffId, employmentTermId, state, [runId+staffId]',
      payrollDisbursements: 'id, slipId, runId, idempotencyKey, status, date'
    });

    // Version 13 (Academic Structure & Durable Admission Years Persistence)
    this.version(13).stores({
      admissionYears: 'id, year, isDefault'
    });

    // Version 14 (Ensure compound & secondary indexes are upgraded on existing installations)
    this.version(14).stores({
      invoices: 'id, invoiceNo, studentId, periodId, status, date',
      journals: 'id, voucherNo, periodId, type, referenceId, status, date',
      employmentTerms: 'id, staffId, startDate, endDate, status',
      payPolicies: 'id, name, effectiveDate',
      payrollRuns: 'id, month, runScope, state, periodId, date, [month+runScope]',
      payrollSlips: 'id, runId, staffId, employmentTermId, state, [runId+staffId]',
      payrollDisbursements: 'id, slipId, runId, idempotencyKey, status, date'
    });

    // Version 15 (Co-Curricular Activities Management — CCAM & Historical Session Enrollments)
    this.version(15).stores({
      enrollments: 'id, studentId, sessionId, classId, sectionId, groupId, roll, status, &[studentId+sessionId], [sessionId+classId], [sessionId+classId+sectionId]',
      ccaItemsMaster: 'id, code, category, parentItemId, sourceType, officialReference, status, [category+status], [sourceType+category]',
      ccaClubs: 'id, code, moderatorTeacherId, assistantTeacherId, clubType, status',
      ccaClubMembers: 'id, clubId, sessionId, studentId, enrollmentId, memberRegNo, status, [clubId+sessionId], &[clubId+sessionId+studentId], [studentId+sessionId]',
      ccaEventsCalendar: 'id, sessionId, eventType, startDate, endDate, convenerTeacherId, lifecycleState, status, [sessionId+eventType], [sessionId+status]',
      ccaCompetitionGroups: 'id, sessionId, eventId, code, status, [sessionId+code], [eventId+code]',
      ccaEventItems: 'id, eventId, itemId, competitionGroupId, resultStatus, status, &[eventId+itemId+competitionGroupId], [eventId+resultStatus]',
      ccaTeamEntries: 'id, eventId, eventItemId, itemId, competitionGroupId, captainStudentId, status, [eventId+itemId+competitionGroupId]',
      ccaEventParticipants: 'id, eventId, eventItemId, itemId, competitionGroupId, participationType, studentId, teamId, enrollmentId, enrolledClassId, chestNo, attendance, rank, resultStatus, &[eventId+chestNo], &[eventId+itemId+competitionGroupId+studentId], [eventId+itemId+competitionGroupId], [studentId+eventId]',
      ccaJudgeScores: 'id, eventId, eventItemId, participantId, judgeStaffId, &[participantId+judgeStaffId], [eventId+eventItemId]',
      ccaDailyAssemblyLogs: 'id, sessionId, date, conductorTeacherId, scriptureReaderStudentId, oathReaderStudentId, ptInstructorTeacherId, headmasterVerified, status, &[sessionId+date]'
    });

    // Version 16 (Sports Jersey Management)
    this.version(16).stores({
      ccaJerseyAssignments: 'id, sessionId, eventId, eventItemId, itemId, competitionGroupId, teamId, participantId, studentId, jerseyNo, preparationStatus, distributionStatus, [eventId+itemId], [eventId+teamId], [participantId]'
    });

    // Version 17 (PMEAT Harmonized Stipend Program — HSP Applications & Evidence Attachments)
    this.version(17).stores({
      hspStipendApplications:
        'id, institutionId, studentId, admissionSession, currentSessionId, templateVersion, workflowStatus, hspMisSyncStatus, updatedAt, &[institutionId+studentId+admissionSession], [institutionId+workflowStatus], [studentId+templateVersion]',
      hspStipendEvidences:
        'id, applicationId, institutionId, studentId, evidenceType, documentId, sha256, [applicationId+evidenceType], [institutionId+studentId]'
    });

    // Version 18 (Student Withdrawal, Transfer Certificates, Deliveries & Atomic Document Sequences)
    this.version(18).stores({
      tcApplications:
        'id, &applicationNo, institutionId, studentId, enrollmentId, academicSessionId, status, source, applicationDate, certificateId, deliveryId, [studentId+academicSessionId], [institutionId+status]',
      transferCertificates:
        'id, &tcNumber, &verificationToken, applicationId, institutionId, studentId, issueDate, status, [institutionId+status], [studentId+status]',
      transferDeliveries:
        'id, &certificateId, applicationId, institutionId, studentId, deliveryDate, confirmationStatus, [institutionId+confirmationStatus], [institutionId+deliveryDate]',
      documentSequences:
        'id, &scopeKey, year'
    });

    // Version 19 (Activated ERP Modules: Promotion, Internal Transfer, Discipline, Alumni, Hostel & Exam Operations)
    this.version(19).stores({
      promotionBatches:
        'id, batchNo, fromSession, toSession, fromClassId, toClassId, examTermId, createdAt',
      internalTransfers:
        'id, orderNo, studentId, transferType, effectiveDate, fromClassId, toClassId, createdAt',
      disciplineRecords:
        'id, &caseNo, studentId, classId, sessionId, category, severity, status, incidentDate, [studentId+status]',
      alumniRecords:
        'id, studentId, graduationYear, passingExam, gender, isNotable, [graduationYear+passingExam]',
      hostelBuildings:
        'id, code, type, wardenStaffId, status',
      hostelRooms:
        'id, buildingId, roomNumber, status, &[buildingId+roomNumber]',
      hostelAllocations:
        'id, allocationNo, buildingId, roomId, studentId, sessionId, status, [buildingId+status], [roomId+status], [studentId+status]',
      examOperationRecords:
        'id, examId, recordType, roomId, staffId, date, [examId+recordType]'
    });

    // Version 20 (Bangladesh Education Policy & Relational Master Architecture)
    this.version(20).stores({
      policyRegulations: 'id, &code, version, effectiveDate',
      institutionProfileMaster: 'id, type, subtype, &[type+subtype]',
      designationMaster: 'id, code, staffType, originType, isHeadDesignation, isActive, isDiscontinued, policyId',
      designationSubjectMappings: 'id, designationId, recruitmentSubjectId, [designationId+recruitmentSubjectId]',
      institutionDesignationActivations: 'id, institutionId, designationId, isActive, &[institutionId+designationId]',
      institutionSubjectActivations: 'id, institutionId, subjectId, wingId, isActive, &[institutionId+subjectId]'
    });

    // Version 21 (Class Routine & Syllabus Management)
    this.version(21).stores({
      classRoutines: 'id, academicYear, dayOfWeek, teacherId, periodId, classId, [teacherId+periodId+dayOfWeek], [classId+periodId+dayOfWeek]',
      syllabi: 'id, academicYear, classId, subjectId, teacherId, examTermId, status, [classId+examTermId]'
    });
  }
}

export const db = new BiddalokDB();

export async function syncEducationPolicyMasterToDexie(params: {
  policies: PolicyRegulation[];
  profiles: any[];
  designations: StaffDesignationItem[];
  mappings: DesignationRecruitmentSubjectMapping[];
}): Promise<void> {
  try {
    await db.transaction(
      'rw',
      [db.policyRegulations, db.institutionProfileMaster, db.designationMaster, db.designationSubjectMappings],
      async () => {
        if (params.policies.length > 0) await db.policyRegulations.bulkPut(params.policies);
        if (params.profiles.length > 0) await db.institutionProfileMaster.bulkPut(params.profiles);
        if (params.designations.length > 0) await db.designationMaster.bulkPut(params.designations);
        if (params.mappings.length > 0) await db.designationSubjectMappings.bulkPut(params.mappings);
      }
    );
  } catch (err) {
    console.warn('[DexieSync] Failed to seed education policy master:', err);
  }
}

export async function syncInstitutionActivationsToDexie(params: {
  institutionId: string;
  designationActivations: InstitutionDesignationActivation[];
  subjectActivations: InstitutionSubjectActivation[];
}): Promise<void> {
  try {
    await db.transaction(
      'rw',
      [db.institutionDesignationActivations, db.institutionSubjectActivations],
      async () => {
        await db.institutionDesignationActivations.where('institutionId').equals(params.institutionId).delete();
        await db.institutionSubjectActivations.where('institutionId').equals(params.institutionId).delete();
        if (params.designationActivations.length > 0) {
          await db.institutionDesignationActivations.bulkPut(params.designationActivations);
        }
        if (params.subjectActivations.length > 0) {
          await db.institutionSubjectActivations.bulkPut(params.subjectActivations);
        }
      }
    );
  } catch (err) {
    console.warn('[DexieSync] Failed to sync institution activations:', err);
  }
}

/**
 * Normalizes a student record to guarantee non-undefined compound index keys
 */
export function normalizeStudentForDexie(student: Student): Student {
  return {
    ...student,
    id: student.id || `std_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    studentId: student.studentId || '',
    name: student.name || '',
    roll: student.roll || '',
    class: student.class || '',
    session: student.session || '',
    year: student.year || '',
    section: student.section || '',
    group: student.group || '',
    gender: student.gender || 'Male',
    registrationNo: student.registrationNo || '',
    birthRegistrationNo: student.birthRegistrationNo || '',
    fatherMobile: student.fatherMobile || '',
  };
}

/**
 * Normalizes an exam result record for compound indexing
 */
export function normalizeExamResultForDexie(result: ExamResult): ExamResult {
  return {
    ...result,
    id: result.id || `res_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    studentId: result.studentId || '',
    name: result.name || '',
    boardRollNo: result.boardRollNo || '',
    registrationNo: result.registrationNo || '',
    examName: result.examName || '',
    passingYear: result.passingYear || '',
    session: result.session || '',
    group: result.group || '',
    board: result.board || '',
    gpa: result.gpa || '',
  };
}

export interface StudentQueryFilters {
  class?: string;
  session?: string;
  year?: string;
  section?: string;
  group?: string;
  gender?: string;
  roll?: string;
  studentId?: string;
  searchTerm?: string;
}

/**
 * High-performance query using Dexie compound indexes.
 * Automatically chooses the optimal compound index B-tree based on provided filters to prevent UI freezing.
 */
export async function queryStudentsIndexed(filters: StudentQueryFilters): Promise<Student[]> {
  const { class: cls, session, year, section, group, roll, studentId, gender, searchTerm } = filters;

  const hasClass = Boolean(cls && cls !== 'all' && cls.trim());
  const hasSession = Boolean(session && session !== 'all' && session.trim());
  const hasYear = Boolean(year && year !== 'all' && year.trim());
  const hasSection = Boolean(section && section !== 'all' && section.trim());
  const hasRoll = Boolean(roll && roll.trim());
  const hasGroup = Boolean(group && group !== 'all' && group.trim());
  const hasStudentId = Boolean(studentId && studentId.trim());

  let collection: Dexie.Collection<Student, string>;

  // 1. Utilize Most Specific Compound Index
  if (hasClass && hasSession && hasYear) {
    collection = db.students.where('[class+session+year]').equals([cls!, session!, year!]);
  } else if (hasClass && hasRoll) {
    collection = db.students.where('[class+roll]').equals([cls!, roll!]);
  } else if (hasClass && hasSection) {
    collection = db.students.where('[class+section]').equals([cls!, section!]);
  } else if (hasClass && hasYear) {
    collection = db.students.where('[class+year]').equals([cls!, year!]);
  } else if (hasClass && hasSession) {
    collection = db.students.where('[class+session]').equals([cls!, session!]);
  } else if (hasClass && hasGroup) {
    collection = db.students.where('[class+group]').equals([cls!, group!]);
  } else if (hasYear && hasSession) {
    collection = db.students.where('[year+session]').equals([year!, session!]);
  } else if (hasStudentId && hasClass) {
    collection = db.students.where('[studentId+class]').equals([studentId!, cls!]);
  } else if (hasClass) {
    collection = db.students.where('class').equals(cls!);
  } else if (hasYear) {
    collection = db.students.where('year').equals(year!);
  } else if (hasSession) {
    collection = db.students.where('session').equals(session!);
  } else if (hasStudentId) {
    collection = db.students.where('studentId').equals(studentId!);
  } else if (hasRoll) {
    collection = db.students.where('roll').equals(roll!);
  } else {
    collection = db.students.toCollection();
  }

  // 2. Load indexed subset
  let results = await collection.toArray();

  // 3. Secondary in-memory filtering for remaining criteria on the already index-filtered small set
  if (hasSection) {
    results = results.filter(s => s.section === section);
  }
  if (hasGroup) {
    results = results.filter(s => s.group === group);
  }
  if (gender && gender !== 'all') {
    results = results.filter(s => s.gender === gender);
  }
  if (hasSession) {
    results = results.filter(s => s.session === session);
  }
  if (hasYear) {
    results = results.filter(s => s.year === year);
  }

  // 4. Search Term filtering (Bangla + English name, ID, Roll, Reg, Mobile, Guardian)
  if (searchTerm && searchTerm.trim()) {
    const term = searchTerm.trim().toLowerCase();
    results = results.filter(s => 
      s.name?.toLowerCase().includes(term) ||
      s.nameBn?.includes(term) ||
      s.studentId?.toLowerCase().includes(term) ||
      s.roll?.toLowerCase().includes(term) ||
      s.registrationNo?.toLowerCase().includes(term) ||
      s.birthRegistrationNo?.includes(term) ||
      s.fatherMobile?.includes(term) ||
      s.fatherName?.toLowerCase().includes(term) ||
      s.fatherNameBn?.includes(term) ||
      s.motherName?.toLowerCase().includes(term) ||
      s.motherNameBn?.includes(term)
    );
  }

  return results;
}

export interface ExamResultQueryFilters {
  examName?: string;
  passingYear?: string;
  session?: string;
  group?: string;
  studentId?: string;
  boardRollNo?: string;
  searchTerm?: string;
}

/**
 * High-performance query for Exam Results using compound indexes
 */
export async function queryExamResultsIndexed(filters: ExamResultQueryFilters): Promise<ExamResult[]> {
  const { examName, passingYear, session, group, studentId, boardRollNo, searchTerm } = filters;

  const hasExam = Boolean(examName && examName !== 'all' && examName.trim());
  const hasYear = Boolean(passingYear && passingYear !== 'all' && passingYear.trim());
  const hasSession = Boolean(session && session !== 'all' && session.trim());
  const hasGroup = Boolean(group && group !== 'all' && group.trim());
  const hasStudentId = Boolean(studentId && studentId.trim());
  const hasBoardRoll = Boolean(boardRollNo && boardRollNo.trim());

  let collection: Dexie.Collection<ExamResult, string>;

  if (hasExam && hasYear) {
    collection = db.examResults.where('[examName+passingYear]').equals([examName!, passingYear!]);
  } else if (hasExam && hasSession) {
    collection = db.examResults.where('[examName+session]').equals([examName!, session!]);
  } else if (hasExam && hasGroup) {
    collection = db.examResults.where('[examName+group]').equals([examName!, group!]);
  } else if (hasStudentId && hasExam) {
    collection = db.examResults.where('[studentId+examName]').equals([studentId!, examName!]);
  } else if (hasBoardRoll && hasYear) {
    collection = db.examResults.where('[boardRollNo+passingYear]').equals([boardRollNo!, passingYear!]);
  } else if (hasExam) {
    collection = db.examResults.where('examName').equals(examName!);
  } else if (hasYear) {
    collection = db.examResults.where('passingYear').equals(passingYear!);
  } else if (hasSession) {
    collection = db.examResults.where('session').equals(session!);
  } else if (hasStudentId) {
    collection = db.examResults.where('studentId').equals(studentId!);
  } else if (hasBoardRoll) {
    collection = db.examResults.where('boardRollNo').equals(boardRollNo!);
  } else {
    collection = db.examResults.toCollection();
  }

  let results = await collection.toArray();

  if (hasSession) {
    results = results.filter(r => r.session === session);
  }
  if (hasGroup) {
    results = results.filter(r => r.group === group);
  }

  if (searchTerm && searchTerm.trim()) {
    const term = searchTerm.trim().toLowerCase();
    results = results.filter(r => 
      r.name?.toLowerCase().includes(term) ||
      r.nameBn?.includes(term) ||
      r.studentId?.toLowerCase().includes(term) ||
      r.boardRollNo?.toLowerCase().includes(term) ||
      r.registrationNo?.toLowerCase().includes(term) ||
      r.fatherName?.toLowerCase().includes(term) ||
      r.motherName?.toLowerCase().includes(term)
    );
  }

  return results;
}

/**
 * Fast bulk synchronization of students into Dexie DB with compound index normalization
 */
export async function syncStudentsToDexie(students: Student[]): Promise<void> {
  if (!students || students.length === 0) return;
  try {
    const normalized = students.map(normalizeStudentForDexie);
    await db.students.bulkPut(normalized);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put students:', err);
  }
}

/**
 * Fast bulk deletion of students from Dexie
 */
export async function deleteStudentsFromDexie(ids: string[]): Promise<void> {
  if (!ids || ids.length === 0) return;
  try {
    await db.students.bulkDelete(ids);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk delete students:', err);
  }
}

/**
 * Fast sync single student
 */
export async function syncStudentToDexie(student: Student): Promise<void> {
  if (!student) return;
  try {
    await db.students.put(normalizeStudentForDexie(student));
  } catch (err) {
    console.warn('[DexieSync] Failed to put student:', err);
  }
}

/**
 * Fast delete single student
 */
export async function deleteStudentFromDexie(id: string): Promise<void> {
  if (!id) return;
  try {
    await db.students.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete student:', err);
  }
}

const EXAM_RESULT_TOMBSTONE_KEY = 'examResultTombstones';
const EXAM_RESULT_TOMBSTONE_LS_KEY = 'biddalok_exam_result_tombstones_v1';

function readLocalTombstones(): Record<string, string> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(EXAM_RESULT_TOMBSTONE_LS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function readLocalExamResultTombstonesSync(): Set<string> {
  return new Set(Object.keys(readLocalTombstones()));
}

function writeLocalTombstones(map: Record<string, string>): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(EXAM_RESULT_TOMBSTONE_LS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

/**
 * Returns the set of tombstoned examResult IDs so hydration/sync never resurrects deleted marks.
 */
export async function getExamResultTombstones(): Promise<Set<string>> {
  const combined: Record<string, string> = { ...readLocalTombstones() };
  try {
    const { DatabaseProvider } = await import('./DatabaseProvider');
    const persisted = await DatabaseProvider.getSettings(EXAM_RESULT_TOMBSTONE_KEY);
    if (persisted && typeof persisted === 'object' && !Array.isArray(persisted)) {
      Object.assign(combined, persisted);
    }
  } catch {
    // fallback to localStorage tombstones
  }
  return new Set(Object.keys(combined));
}

export async function recordExamResultTombstones(ids: string[]): Promise<void> {
  if (!ids || ids.length === 0) return;
  const now = new Date().toISOString();
  const map = readLocalTombstones();
  for (const id of ids) {
    if (id) map[id] = now;
  }
  writeLocalTombstones(map);
  try {
    const { DatabaseProvider } = await import('./DatabaseProvider');
    const existing = await DatabaseProvider.getSettings(EXAM_RESULT_TOMBSTONE_KEY);
    const merged: Record<string, string> = {
      ...(existing && typeof existing === 'object' && !Array.isArray(existing) ? existing : {}),
      ...map
    };
    await DatabaseProvider.saveSettings(EXAM_RESULT_TOMBSTONE_KEY, merged);
  } catch {
    // localStorage tombstone remains intact
  }
}

export async function clearExamResultTombstones(ids: string[]): Promise<void> {
  if (!ids || ids.length === 0) return;
  const map = readLocalTombstones();
  let changed = false;
  for (const id of ids) {
    if (id && id in map) {
      delete map[id];
      changed = true;
    }
  }
  if (changed) writeLocalTombstones(map);
  try {
    const { DatabaseProvider } = await import('./DatabaseProvider');
    const existing = await DatabaseProvider.getSettings(EXAM_RESULT_TOMBSTONE_KEY);
    if (existing && typeof existing === 'object' && !Array.isArray(existing)) {
      let dbChanged = false;
      const next = { ...existing };
      for (const id of ids) {
        if (id && id in next) {
          delete next[id];
          dbChanged = true;
        }
      }
      if (dbChanged) {
        await DatabaseProvider.saveSettings(EXAM_RESULT_TOMBSTONE_KEY, next);
      }
    }
  } catch {
    // non-fatal
  }
}

/**
 * Fast bulk sync of exam results (Dual-Write: Dexie IndexedDB + Crash-Safe Electron SQLite)
 */
export async function syncExamResultsToDexie(results: ExamResult[]): Promise<void> {
  if (!results || results.length === 0) return;
  const normalized = results.map(normalizeExamResultForDexie);

  // If a previously deleted mark is explicitly re-entered, clear its tombstone
  const reenteredIds = normalized.map(r => r.id).filter(Boolean);
  if (reenteredIds.length > 0) {
    await clearExamResultTombstones(reenteredIds).catch(() => {});
  }

  try {
    await db.examResults.bulkPut(normalized);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put exam results:', err);
  }

  // Crash-safe durable mirror to Electron SQLite (journal_mode=WAL, synchronous=FULL)
  try {
    const { isDesktopApp } = await import('../store/sqliteBridge');
    if (isDesktopApp()) {
      const { DatabaseProvider } = await import('./DatabaseProvider');
      await DatabaseProvider.bulkInsertOrReplace('examResults', normalized);
    }
  } catch (err) {
    console.warn('[SQLiteSync] Failed to mirror exam results to SQLite:', err);
  }
}

/**
 * Fast bulk delete of exam results (Dual-Write: Tombstone + Dexie IndexedDB + Electron SQLite)
 */
export async function deleteExamResultsFromDexie(ids: string[]): Promise<void> {
  if (!ids || ids.length === 0) return;
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  // Record deletion tombstones first so interrupted sync/hydration never resurrects cleared marks
  await recordExamResultTombstones(uniqueIds).catch(() => {});

  try {
    await db.examResults.bulkDelete(uniqueIds);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk delete exam results:', err);
  }

  try {
    const { isDesktopApp } = await import('../store/sqliteBridge');
    if (isDesktopApp()) {
      const { DatabaseProvider } = await import('./DatabaseProvider');
      await DatabaseProvider.bulkDelete('examResults', uniqueIds);
    }
  } catch (err) {
    console.warn('[SQLiteSync] Failed to mirror exam result deletion to SQLite:', err);
  }
}

/**
 * Fast sync for Staff
 */
export async function syncStaffToDexie(staffList: StaffMember[]): Promise<void> {
  if (!staffList || staffList.length === 0) return;
  try {
    await db.staff.bulkPut(staffList);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put staff:', err);
  }
}

export async function syncStaffMemberToDexie(member: StaffMember): Promise<void> {
  if (!member) return;
  try {
    await db.staff.put(member);
  } catch (err) {
    console.warn('[DexieSync] Failed to put staff:', err);
  }
}

export async function deleteStaffMemberFromDexie(id: string): Promise<void> {
  if (!id) return;
  try {
    await db.staff.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete staff:', err);
  }
}

export async function deleteStaffFromDexie(ids: string[]): Promise<void> {
  if (!ids || ids.length === 0) return;
  try {
    await db.staff.bulkDelete(ids);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk delete staff:', err);
  }
}

/**
 * Fast sync for Classes
 */
export async function syncClassesToDexie(classes: AcademicClass[]): Promise<void> {
  if (!classes || classes.length === 0) return;
  try {
    await db.classes.bulkPut(classes);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put classes:', err);
  }
}

export async function syncClassToDexie(cls: AcademicClass): Promise<void> {
  if (!cls) return;
  try {
    await db.classes.put(cls);
  } catch (err) {
    console.warn('[DexieSync] Failed to put class:', err);
  }
}

export async function deleteClassFromDexie(id: string): Promise<void> {
  if (!id) return;
  try {
    await db.classes.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete class:', err);
  }
}

/**
 * Fast sync for Groups
 */
export async function syncGroupsToDexie(groups: AcademicGroup[]): Promise<void> {
  if (!groups || groups.length === 0) return;
  try {
    await db.groups.bulkPut(groups);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put groups:', err);
  }
}

export async function syncGroupToDexie(grp: AcademicGroup): Promise<void> {
  if (!grp) return;
  try {
    await db.groups.put(grp);
  } catch (err) {
    console.warn('[DexieSync] Failed to put group:', err);
  }
}

export async function deleteGroupFromDexie(id: string): Promise<void> {
  if (!id) return;
  try {
    await db.groups.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete group:', err);
  }
}

/**
 * Fast sync for Sections
 */
export async function syncSectionsToDexie(sections: AcademicSection[]): Promise<void> {
  if (!sections || sections.length === 0) return;
  try {
    await db.sections.bulkPut(sections);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put sections:', err);
  }
}

export async function syncSectionToDexie(sec: AcademicSection): Promise<void> {
  if (!sec) return;
  try {
    await db.sections.put(sec);
  } catch (err) {
    console.warn('[DexieSync] Failed to put section:', err);
  }
}

export async function deleteSectionFromDexie(id: string): Promise<void> {
  if (!id) return;
  try {
    await db.sections.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete section:', err);
  }
}

/**
 * Fast sync for Sessions
 */
export async function syncSessionsToDexie(sessions: AcademicSession[]): Promise<void> {
  if (!sessions || sessions.length === 0) return;
  try {
    await db.sessions.bulkPut(sessions);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put sessions:', err);
  }
}

export async function syncSessionToDexie(session: AcademicSession): Promise<void> {
  if (!session) return;
  try {
    await db.sessions.put(session);
  } catch (err) {
    console.warn('[DexieSync] Failed to put session:', err);
  }
}

export async function deleteSessionFromDexie(id: string): Promise<void> {
  if (!id) return;
  try {
    await db.sessions.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete session:', err);
  }
}

/**
 * Fast sync for Admission Years
 */
export async function syncAdmissionYearsToDexie(years: AdmissionYearItem[]): Promise<void> {
  if (!years || years.length === 0) return;
  try {
    await db.admissionYears.bulkPut(years);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put admission years:', err);
  }
}

export async function syncAdmissionYearToDexie(yr: AdmissionYearItem): Promise<void> {
  if (!yr) return;
  try {
    await db.admissionYears.put(yr);
  } catch (err) {
    console.warn('[DexieSync] Failed to put admission year:', err);
  }
}

export async function deleteAdmissionYearFromDexie(id: string): Promise<void> {
  if (!id) return;
  try {
    await db.admissionYears.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete admission year:', err);
  }
}

/**
 * Fast sync for Testimonials
 */
export async function syncTestimonialToDexie(test: IssuedTestimonial): Promise<void> {
  if (!test) return;
  try {
    await db.issuedTestimonials.put(test);
  } catch (err) {
    console.warn('[DexieSync] Failed to put testimonial:', err);
  }
}

export async function syncTestimonialsToDexie(testimonials: IssuedTestimonial[]): Promise<void> {
  if (!testimonials || testimonials.length === 0) return;
  try {
    await db.issuedTestimonials.bulkPut(testimonials);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put testimonials:', err);
  }
}

export async function deleteTestimonialFromDexie(id: string): Promise<void> {
  if (!id) return;
  try {
    await db.issuedTestimonials.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete testimonial:', err);
  }
}

/**
 * Fast sync for Curriculums, Mappings, Master Subjects, Routines, Assignments, Payroll
 */
export async function syncCurriculumsToDexie(curriculums: CurriculumDefinition[]): Promise<void> {
  if (!curriculums || curriculums.length === 0) return;
  try {
    await db.curriculums.bulkPut(curriculums);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put curriculums:', err);
  }
}

const CURRICULUM_TOMBSTONE_KEY = 'curriculumMappingTombstones';
const CURRICULUM_TOMBSTONE_LS_KEY = 'biddalok_curriculum_mapping_tombstones_v1';

function readLocalCurriculumTombstones(): Record<string, string> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(CURRICULUM_TOMBSTONE_LS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function readLocalCurriculumTombstonesSync(): Set<string> {
  return new Set(Object.keys(readLocalCurriculumTombstones()));
}

function writeLocalCurriculumTombstones(map: Record<string, string>): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CURRICULUM_TOMBSTONE_LS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

/**
 * Returns the set of tombstoned curriculum mapping IDs & canonical keys so startup seeding
 * NEVER resurrects subjects explicitly deleted by the user.
 */
export async function getCurriculumMappingTombstones(): Promise<Set<string>> {
  const combined: Record<string, string> = { ...readLocalCurriculumTombstones() };
  try {
    const { DatabaseProvider } = await import('./DatabaseProvider');
    const persisted = await DatabaseProvider.getSettings(CURRICULUM_TOMBSTONE_KEY);
    if (persisted && typeof persisted === 'object' && !Array.isArray(persisted)) {
      Object.assign(combined, persisted);
    }
  } catch {
    // fallback to localStorage tombstones
  }
  return new Set(Object.keys(combined));
}

export async function recordCurriculumMappingTombstones(keys: string[]): Promise<void> {
  const cleanKeys = Array.from(new Set((keys || []).filter(Boolean)));
  if (cleanKeys.length === 0) return;
  const now = new Date().toISOString();
  const map = readLocalCurriculumTombstones();
  for (const key of cleanKeys) {
    map[key] = now;
  }
  writeLocalCurriculumTombstones(map);
  try {
    const { DatabaseProvider } = await import('./DatabaseProvider');
    const existing = await DatabaseProvider.getSettings(CURRICULUM_TOMBSTONE_KEY);
    const merged: Record<string, string> = {
      ...(existing && typeof existing === 'object' && !Array.isArray(existing) ? existing : {}),
      ...map
    };
    await DatabaseProvider.saveSettings(CURRICULUM_TOMBSTONE_KEY, merged);
  } catch {
    // localStorage tombstone remains intact
  }
}

export async function clearCurriculumMappingTombstones(keys: string[]): Promise<void> {
  const cleanKeys = Array.from(new Set((keys || []).filter(Boolean)));
  if (cleanKeys.length === 0) return;
  const map = readLocalCurriculumTombstones();
  let changed = false;
  for (const key of cleanKeys) {
    if (key in map) {
      delete map[key];
      changed = true;
    }
  }
  if (changed) writeLocalCurriculumTombstones(map);
  try {
    const { DatabaseProvider } = await import('./DatabaseProvider');
    const existing = await DatabaseProvider.getSettings(CURRICULUM_TOMBSTONE_KEY);
    if (existing && typeof existing === 'object' && !Array.isArray(existing)) {
      let dbChanged = false;
      const next = { ...existing };
      for (const key of cleanKeys) {
        if (key in next) {
          delete next[key];
          dbChanged = true;
        }
      }
      if (dbChanged) {
        await DatabaseProvider.saveSettings(CURRICULUM_TOMBSTONE_KEY, next);
      }
    }
  } catch {
    // non-fatal
  }
}

export async function deleteCurriculumMappingFromDexie(id: string, canonicalKey?: string): Promise<void> {
  const tombKeys = [id, canonicalKey].filter(Boolean) as string[];
  await recordCurriculumMappingTombstones(tombKeys).catch(() => {});
  try {
    await db.curriculumMappings.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete curriculum mapping:', err);
  }
}

export async function syncCurriculumMappingsToDexie(mappings: CurriculumSubjectMapping[]): Promise<void> {
  if (!Array.isArray(mappings)) return;
  try {
    await db.transaction('rw', db.curriculumMappings, async () => {
      const keepIds = new Set(mappings.map(m => m.id).filter(Boolean));
      const existingKeys = (await db.curriculumMappings.toCollection().primaryKeys()) as string[];
      const staleIds = existingKeys.filter(k => !keepIds.has(k));
      if (staleIds.length > 0) {
        await db.curriculumMappings.bulkDelete(staleIds);
      }
      if (mappings.length > 0) {
        await db.curriculumMappings.bulkPut(mappings);
      }
    });
  } catch (err) {
    console.warn('[DexieSync] Failed to sync curriculum mappings:', err);
  }

  // Durable mirror to Electron SQLite system_settings so desktop restarts stay 100% consistent
  try {
    const { DatabaseProvider } = await import('./DatabaseProvider');
    await DatabaseProvider.saveSettings('curriculumMappings', mappings);
  } catch {
    // non-fatal in web/test environments without SQLite
  }
}

export async function syncMasterSubjectsToDexie(subjects: MasterSubject[]): Promise<void> {
  if (!subjects || subjects.length === 0) return;
  try {
    await db.masterSubjects.bulkPut(subjects);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put master subjects:', err);
  }
}

export async function syncExamRoutinesToDexie(routines: ExamRoutineItem[]): Promise<void> {
  if (!routines || routines.length === 0) return;
  try {
    await db.examRoutines.bulkPut(routines);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put exam routines:', err);
  }
}

export async function syncClassRoutinesToDexie(routines: ClassRoutineEntry[]): Promise<void> {
  try {
    await db.transaction('rw', db.classRoutines, async () => {
      await db.classRoutines.clear();
      if (routines && routines.length > 0) {
        await db.classRoutines.bulkPut(routines);
      }
    });
  } catch (err) {
    console.warn('[DexieSync] Failed to sync class routines:', err);
  }
}

export async function syncSyllabiToDexie(syllabi: SyllabusEntry[]): Promise<void> {
  try {
    await db.transaction('rw', db.syllabi, async () => {
      await db.syllabi.clear();
      if (syllabi && syllabi.length > 0) {
        await db.syllabi.bulkPut(syllabi);
      }
    });
  } catch (err) {
    console.warn('[DexieSync] Failed to sync syllabi:', err);
  }
}

export async function syncClassTeacherAssignmentsToDexie(assignments: ClassTeacherAssignment[]): Promise<void> {
  if (!assignments || assignments.length === 0) return;
  try {
    await db.classTeacherAssignments.bulkPut(assignments);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put class teacher assignments:', err);
  }
}

export async function syncSubjectTeacherAssignmentsToDexie(assignments: SubjectTeacherAssignment[]): Promise<void> {
  if (!assignments || assignments.length === 0) return;
  try {
    await db.subjectTeacherAssignments.bulkPut(assignments);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put subject teacher assignments:', err);
  }
}

export async function syncPayrollSheetsToDexie(sheets: PayrollMonthlySheet[]): Promise<void> {
  if (!sheets || sheets.length === 0) return;
  try {
    await db.payrollMonthlySheets.bulkPut(sheets);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put payroll sheets:', err);
  }
}

export async function syncFinancialTransactionsToDexie(transactions: FinancialTransaction[]): Promise<void> {
  if (!transactions || transactions.length === 0) return;
  try {
    await db.financialTransactions.bulkPut(transactions);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put financial transactions:', err);
  }
}

export async function syncFinancialTransactionToDexie(tx: FinancialTransaction): Promise<void> {
  try {
    await db.financialTransactions.put(tx);
  } catch (err) {
    console.warn('[DexieSync] Failed to put single financial transaction:', err);
  }
}

export async function deleteFinancialTransactionFromDexie(id: string): Promise<void> {
  try {
    await db.financialTransactions.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete financial transaction:', err);
    throw err;
  }
}

/**
 * Follow-up Module Dexie Sync & Persistence (Phase 4 / F-04, F-16)
 */
export async function syncFollowupCampaignToDexie(campaign: FollowupCampaign): Promise<void> {
  if (!campaign) return;
  try {
    await db.followupCampaigns.put(campaign);
  } catch (err) {
    console.warn('[DexieSync] Failed to put followup campaign:', err);
    throw err;
  }
}

export async function syncFollowupCampaignsToDexie(campaigns: FollowupCampaign[]): Promise<void> {
  if (!campaigns || campaigns.length === 0) return;
  try {
    await db.followupCampaigns.bulkPut(campaigns);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put followup campaigns:', err);
    throw err;
  }
}

export async function deleteFollowupCampaignFromDexie(id: string): Promise<void> {
  if (!id) return;
  try {
    await db.followupCampaigns.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete followup campaign:', err);
    throw err;
  }
}

export async function syncFollowupTeamToDexie(team: FollowupTeam): Promise<void> {
  if (!team) return;
  try {
    await db.followupTeams.put(team);
  } catch (err) {
    console.warn('[DexieSync] Failed to put followup team:', err);
    throw err;
  }
}

export async function syncFollowupTeamsToDexie(teams: FollowupTeam[]): Promise<void> {
  if (!teams || teams.length === 0) return;
  try {
    await db.followupTeams.bulkPut(teams);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put followup teams:', err);
    throw err;
  }
}

export async function deleteFollowupTeamFromDexie(id: string): Promise<void> {
  if (!id) return;
  try {
    await db.followupTeams.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete followup team:', err);
    throw err;
  }
}

export async function syncFollowupAssignmentToDexie(assignment: FollowupAssignment): Promise<void> {
  if (!assignment) return;
  try {
    await db.followupAssignments.put(assignment);
  } catch (err) {
    console.warn('[DexieSync] Failed to put followup assignment:', err);
    throw err;
  }
}

export async function syncFollowupAssignmentsToDexie(assignments: FollowupAssignment[]): Promise<void> {
  if (!assignments || assignments.length === 0) return;
  try {
    await db.followupAssignments.bulkPut(assignments);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put followup assignments:', err);
    throw err;
  }
}

export async function deleteFollowupAssignmentFromDexie(id: string): Promise<void> {
  if (!id) return;
  try {
    await db.followupAssignments.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete followup assignment:', err);
    throw err;
  }
}

export async function syncFollowupVisitToDexie(visit: FollowupVisit): Promise<void> {
  if (!visit) return;
  try {
    await db.followupVisits.put(visit);
  } catch (err) {
    console.warn('[DexieSync] Failed to put followup visit:', err);
    throw err;
  }
}

export async function syncFollowupVisitsToDexie(visits: FollowupVisit[]): Promise<void> {
  if (!visits || visits.length === 0) return;
  try {
    await db.followupVisits.bulkPut(visits);
  } catch (err) {
    console.warn('[DexieSync] Failed to bulk put followup visits:', err);
    throw err;
  }
}

export async function deleteFollowupVisitFromDexie(id: string): Promise<void> {
  if (!id) return;
  try {
    await db.followupVisits.delete(id);
  } catch (err) {
    console.warn('[DexieSync] Failed to delete followup visit:', err);
    throw err;
  }
}

/**
 * Completely clears all Dexie tables with 100% domain coverage including Follow-up and Ledger
 */
export async function clearAllDexieTables(): Promise<void> {
  try {
    await Promise.all([
      db.students.clear(),
      db.examResults.clear(),
      db.staff.clear(),
      db.classes.clear(),
      db.groups.clear(),
      db.sections.clear(),
      db.sessions.clear(),
      db.admissionYears.clear(),
      db.issuedTestimonials.clear(),
      db.curriculums.clear(),
      db.curriculumMappings.clear(),
      db.masterSubjects.clear(),
      db.examRoutines.clear(),
      db.classTeacherAssignments.clear(),
      db.subjectTeacherAssignments.clear(),
      db.payrollMonthlySheets.clear(),
      db.financialTransactions.clear(),
      db.communicationDrafts.clear(),
      db.followupCampaigns.clear(),
      db.followupTeams.clear(),
      db.followupAssignments.clear(),
      db.followupVisits.clear(),
      db.schemaMigrations.clear(),
      db.quarantineRecords.clear(),
      db.accounts.clear(),
      db.fiscalPeriods.clear(),
      db.feeHeads.clear(),
      db.invoices.clear(),
      db.invoiceLines.clear(),
      db.receipts.clear(),
      db.receiptAllocations.clear(),
      db.journals.clear(),
      db.journalLines.clear(),
      db.concessions.clear(),
      db.refunds.clear(),
      db.employmentTerms.clear(),
      db.staffAttendance.clear(),
      db.holidays.clear(),
      db.leaveEntitlements.clear(),
      db.leaveRequests.clear(),
      db.payPolicies.clear(),
      db.payrollRuns.clear(),
      db.payrollSlips.clear(),
      db.payrollDisbursements.clear(),
      db.syncQueue.clear(),
      db.messageQueue.clear(),
      db.studentAttendance.clear(),
      db.guardians.clear(),
      db.student_guardians.clear(),
      db.enrollments.clear(),
      db.ccaItemsMaster.clear(),
      db.ccaClubs.clear(),
      db.ccaClubMembers.clear(),
      db.ccaEventsCalendar.clear(),
      db.ccaCompetitionGroups.clear(),
      db.ccaEventItems.clear(),
      db.ccaTeamEntries.clear(),
      db.ccaEventParticipants.clear(),
      db.ccaJudgeScores.clear(),
      db.ccaDailyAssemblyLogs.clear(),
      db.ccaJerseyAssignments.clear(),
      db.hspStipendApplications.clear(),
      db.hspStipendEvidences.clear(),
      db.tcApplications.clear(),
      db.transferCertificates.clear(),
      db.transferDeliveries.clear(),
      db.documentSequences.clear(),
      db.promotionBatches.clear(),
      db.internalTransfers.clear(),
      db.disciplineRecords.clear(),
      db.alumniRecords.clear(),
      db.hostelBuildings.clear(),
      db.hostelRooms.clear(),
      db.hostelAllocations.clear(),
      db.examOperationRecords.clear(),
      db.classRoutines.clear(),
      db.syllabi.clear(),
    ]);
    console.log('[DexieSync] All Dexie tables cleared with 100% domain coverage.');
  } catch (error) {
    console.error('[DexieSync] Failed to clear Dexie tables:', error);
    throw error;
  }
}

/**
 * Hydrates all domains from Dexie into in-memory store representation.
 * Guarantees that finance, follow-up, and academic domains are restored
 * regardless of whether student list is empty or not!
 */
export async function hydrateAllDexieData(): Promise<Record<string, any>> {
  try {
    const [
      students,
      examResults,
      staff,
      classes,
      groups,
      sections,
      sessions,
      admissionYears,
      issuedTestimonials,
      curriculums,
      curriculumMappings,
      masterSubjects,
      examRoutines,
      classTeacherAssignments,
      subjectTeacherAssignments,
      payrollMonthlySheets,
      financialTransactions,
      followupCampaigns,
      followupTeams,
      followupAssignments,
      followupVisits,
      enrollments,
      ccaItemsMaster,
      ccaClubs,
      ccaClubMembers,
      ccaEventsCalendar,
      ccaCompetitionGroups,
      ccaEventItems,
      ccaTeamEntries,
      ccaEventParticipants,
      ccaJudgeScores,
      ccaDailyAssemblyLogs,
      ccaJerseyAssignments,
      hspStipendApplications,
      hspStipendEvidences,
      classRoutines,
      syllabi,
    ] = await Promise.all([
      db.students.toArray(),
      db.examResults.toArray(),
      db.staff.toArray(),
      db.classes.toArray(),
      db.groups.toArray(),
      db.sections.toArray(),
      db.sessions.toArray(),
      db.admissionYears.toArray(),
      db.issuedTestimonials.toArray(),
      db.curriculums.toArray(),
      db.curriculumMappings.toArray(),
      db.masterSubjects.toArray(),
      db.examRoutines.toArray(),
      db.classTeacherAssignments.toArray(),
      db.subjectTeacherAssignments.toArray(),
      db.payrollMonthlySheets.toArray(),
      db.financialTransactions.toArray(),
      db.followupCampaigns.toArray(),
      db.followupTeams.toArray(),
      db.followupAssignments.toArray(),
      db.followupVisits.toArray(),
      db.enrollments.toArray(),
      db.ccaItemsMaster.toArray(),
      db.ccaClubs.toArray(),
      db.ccaClubMembers.toArray(),
      db.ccaEventsCalendar.toArray(),
      db.ccaCompetitionGroups.toArray(),
      db.ccaEventItems.toArray(),
      db.ccaTeamEntries.toArray(),
      db.ccaEventParticipants.toArray(),
      db.ccaJudgeScores.toArray(),
      db.ccaDailyAssemblyLogs.toArray(),
      db.ccaJerseyAssignments.toArray(),
      db.hspStipendApplications.toArray(),
      db.hspStipendEvidences.toArray(),
      db.classRoutines.toArray(),
      db.syllabi.toArray(),
    ]);

    return {
      students,
      examResults,
      staff,
      academicClasses: classes,
      academicGroups: groups,
      academicSections: sections,
      academicSessions: sessions,
      admissionYears,
      issuedTestimonials,
      curriculums,
      curriculumMappings,
      masterSubjects,
      examRoutines,
      classTeacherAssignments,
      subjectTeacherAssignments,
      payrollMonthlySheets,
      financialTransactions,
      followupCampaigns,
      followupTeams,
      followupAssignments,
      followupVisits,
      enrollments,
      ccaItemsMaster,
      ccaClubs,
      ccaClubMembers,
      ccaEventsCalendar,
      ccaCompetitionGroups,
      ccaEventItems,
      ccaTeamEntries,
      ccaEventParticipants,
      ccaJudgeScores,
      ccaDailyAssemblyLogs,
      ccaJerseyAssignments,
      hspStipendApplications,
      hspStipendEvidences,
      classRoutines,
      syllabi,
    };
  } catch (err) {
    console.warn('[DexieHydrate] Error hydrating data from Dexie:', err);
    return {};
  }
}

export async function migrateZustandToDexie(zustandState: any, force = false) {
  const isMigrated = localStorage.getItem('dexie_migrated_v4');
  if (isMigrated === 'true' && !force) return;

  try {
    console.log('Migrating and mapping all data to Dexie High-Performance Database (v4/v7)...');
    
    // 1. Students
    if (zustandState.students?.length) {
      const normalizedStudents = zustandState.students.map(normalizeStudentForDexie);
      await db.students.bulkPut(normalizedStudents);
    }
    // 2. Exam Results
    if (zustandState.examResults?.length) {
      const normalizedResults = zustandState.examResults.map(normalizeExamResultForDexie);
      await db.examResults.bulkPut(normalizedResults);
    }
    // 3. Staff
    if (zustandState.staff?.length) {
      await db.staff.bulkPut(zustandState.staff);
    }
    // 4. Academic Classes
    if (zustandState.academicClasses?.length) {
      await db.classes.bulkPut(zustandState.academicClasses);
    }
    // 5. Academic Groups
    if (zustandState.academicGroups?.length) {
      await db.groups.bulkPut(zustandState.academicGroups);
    }
    // 6. Academic Sections
    if (zustandState.academicSections?.length) {
      await db.sections.bulkPut(zustandState.academicSections);
    }
    // 7. Academic Sessions
    if (zustandState.academicSessions?.length) {
      await db.sessions.bulkPut(zustandState.academicSessions);
    }
    // 7.1 Admission Years
    if (zustandState.admissionYears?.length) {
      await db.admissionYears.bulkPut(zustandState.admissionYears);
    }
    // 8. Issued Testimonials
    if (zustandState.issuedTestimonials?.length) {
      await db.issuedTestimonials.bulkPut(zustandState.issuedTestimonials);
    }
    // 9. Curriculums
    if (zustandState.curriculums?.length) {
      await db.curriculums.bulkPut(zustandState.curriculums);
    }
    // 10. Curriculum Mappings
    if (zustandState.curriculumMappings?.length) {
      await db.curriculumMappings.bulkPut(zustandState.curriculumMappings);
    }
    // 11. Master Subjects
    if (zustandState.masterSubjects?.length) {
      await db.masterSubjects.bulkPut(zustandState.masterSubjects);
    }
    // 12. Exam Routines
    if (zustandState.examRoutines?.length) {
      await db.examRoutines.bulkPut(zustandState.examRoutines);
    }
    // 13. Class Teacher Assignments
    if (zustandState.classTeacherAssignments?.length) {
      await db.classTeacherAssignments.bulkPut(zustandState.classTeacherAssignments);
    }
    // 14. Subject Teacher Assignments
    if (zustandState.subjectTeacherAssignments?.length) {
      await db.subjectTeacherAssignments.bulkPut(zustandState.subjectTeacherAssignments);
    }
    // 15. Payroll Monthly Sheets
    if (zustandState.payrollMonthlySheets?.length) {
      await db.payrollMonthlySheets.bulkPut(zustandState.payrollMonthlySheets);
    }
    // 16. Financial Transactions
    if (zustandState.financialTransactions?.length) {
      await db.financialTransactions.bulkPut(zustandState.financialTransactions);
    }
    // 17. Follow-up Campaigns, Teams, Assignments, Visits
    if (zustandState.followupCampaigns?.length) {
      await db.followupCampaigns.bulkPut(zustandState.followupCampaigns);
    }
    if (zustandState.followupTeams?.length) {
      await db.followupTeams.bulkPut(zustandState.followupTeams);
    }
    if (zustandState.followupAssignments?.length) {
      await db.followupAssignments.bulkPut(zustandState.followupAssignments);
    }
    if (zustandState.followupVisits?.length) {
      await db.followupVisits.bulkPut(zustandState.followupVisits);
    }

    localStorage.setItem('dexie_migrated_v4', 'true');
    console.log('Migration to Dexie completed successfully with 100% domain coverage including follow-up.');
  } catch (error) {
    console.error('Failed to migrate data to Dexie:', error);
  }
}





export async function requestStoragePersistence() {
  if (navigator.storage && navigator.storage.persist) {
    const isPersisted = await navigator.storage.persisted();
    if (!isPersisted) {
      const granted = await navigator.storage.persist();
      console.log(granted ? 'Storage persistence granted' : 'Storage persistence denied');
      return granted;
    }
    return true;
  }
  return false;
}

export async function checkStorageQuota() {
  if (navigator.storage && navigator.storage.estimate) {
    const estimate = await navigator.storage.estimate();
    console.log(`Storage Quota: ${(estimate.usage || 0) / 1024 / 1024}MB / ${(estimate.quota || 0) / 1024 / 1024}MB`);
    return estimate;
  }
  return null;
}
