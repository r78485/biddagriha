import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../db/database';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import {
  getStudentStatusLabelBn,
  isActiveStudent,
  isWithdrawnOrTransferredStudent,
  normalizeStudentStatus,
} from '../utils/studentStatus';
import {
  formatRegisterPageBadgeBn,
  paginateDistributionRegister,
} from '../pages/students/withdrawal/utils/registerPagination';
import {
  composeFinancialClearanceStatementBn,
  resolveInstitutionHeadmaster,
  resolveStudentAcademicAssessment,
} from '../services/withdrawalResolvers';
import {
  buildPublicVerificationRecord,
  confirmCertificateDelivery,
  createTransferApplication,
  issueTransferCertificate,
  listDistributionRegisterEntries,
  nextAtomicSequence,
  reissueCorrectedCertificate,
  revokeTransferCertificate,
  transitionApplicationStatus,
  verifyTransferCertificatePublic,
} from '../services/withdrawalService';
import {
  AcademicClass,
  AcademicGroup,
  AcademicSection,
  AcademicSession,
  ExamResult,
  ExamTerm,
  GradingRule,
  Institution,
  StaffMember,
  Student,
  SubjectItem,
} from '../types';
import {
  ResolvedFinancialClearance,
  TransferDeliveryRecord,
} from '../types/withdrawal';

function makeTestStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: 'stu_test_1',
    studentId: 'STD-2026-001',
    name: 'Rahim Uddin',
    nameBn: 'রহিম উদ্দিন',
    fatherName: 'Karim Uddin',
    fatherNameBn: 'করিম উদ্দিন',
    motherName: 'Fatema Begum',
    motherNameBn: 'ফাতেমা বেগম',
    dateOfBirth: '2012-05-14',
    gender: 'Male',
    religion: 'Islam',
    class: 'Class 7',
    classId: 'cls_7',
    section: 'A',
    sectionId: 'sec_a',
    group: 'General',
    groupId: 'grp_gen',
    roll: '05',
    session: '2026',
    sessionId: 'ses_2026',
    year: '2026',
    guardianMobile: '01711000001',
    village: 'নান্দিয়াপাড়া',
    postOffice: 'চৌমুহনী',
    upazila: 'বেগমগঞ্জ',
    district: 'নোয়াখালী',
    status: 'active',
    ...overrides,
  } as Student;
}

function makeTestInstitution(): Institution {
  return {
    id: 'inst_test_1',
    name: 'Model High School',
    nameBn: 'আদর্শ উচ্চ বিদ্যালয়',
    eiin: '108456',
    schoolCode: '2345',
    mpoCode: '567890',
    address: 'Begumganj, Noakhali',
    addressBn: 'বেগমগঞ্জ, নোয়াখালী',
    postOfficeBn: 'চৌমুহনী',
    upazilaBn: 'বেগমগঞ্জ',
    districtBn: 'নোয়াখালী',
    board: 'Cumilla',
    established: '1985',
    mobile: '01811000000',
    headmasterName: 'Md. Nazrul Islam',
    headmasterNameBn: 'মোঃ নজরুল ইসলাম',
    headmasterTitle: 'Head Teacher',
    headmasterTitleBn: 'প্রধান শিক্ষক',
  };
}

function makeDeliveryRow(index: number, longAddress = false): TransferDeliveryRecord {
  const padded = String(index + 1).padStart(4, '0');
  return {
    id: `del_${padded}`,
    certificateId: `cert_${padded}`,
    applicationId: `app_${padded}`,
    institutionId: 'inst_test_1',
    studentId: `stu_${padded}`,
    deliveryDate: '2026-06-15',
    deliveryMethod: 'physical_in_person',
    recipientName: `অভিভাবক ${padded}`,
    recipientRelation: 'পিতা',
    recipientMobile: `01711${padded}01`,
    deliveringOfficerName: 'Admin',
    acknowledgementNo: `TC-ACK-2026-${padded}`,
    confirmationStatus: 'confirmed',
    registerSnapshot: {
      studentNameBn: `শিক্ষার্থী নম্বর ${padded}${longAddress ? ' (অতিরিক্ত দীর্ঘ পূর্ণ নাম পরীক্ষার জন্য)' : ''}`,
      fatherNameBn: `পিতা ${padded}`,
      motherNameBn: `মাতা ${padded}`,
      classSectionGroupBn: 'সপ্তম (শাখা: ক)',
      rollBn: padded,
      dobBn: '১৪/০৫/২০১২ খ্রি:',
      villageBn: longAddress
        ? 'উত্তর পূর্ব দক্ষিণ পশ্চিম বিস্তৃত গ্রাম এলাকা ওয়ার্ড নং ০৭, বাড়ি নং ৪৫'
        : 'আদর্শ গ্রাম',
      postOfficeBn: 'চৌমুহনী',
      upazilaDistrictBn: 'বেগমগঞ্জ, নোয়াখালী',
      applicationDateBn: '১০/০৬/২০২৬ খ্রি:',
      boardRegistrationNo: `1910${padded}99`,
      tcNumber: `26${padded}`,
      deliveryDateBn: '১৫/০৬/২০২৬ খ্রি:',
      contactMobile: `01711${padded}01`,
      academicSessionId: 'ses_2026',
      classId: 'cls_7',
      sectionId: 'sec_a',
      applicationNo: `TC-APP-2026-${padded}`,
      applicationDateIso: '2026-06-10',
      issueDateIso: '2026-06-12',
      deliveryDateIso: '2026-06-15',
    },
    confirmedAt: `2026-06-15T10:00:${String(index % 60).padStart(2, '0')}.000Z`,
    createdAt: '2026-06-15T10:00:00.000Z',
    updatedAt: '2026-06-15T10:00:00.000Z',
  };
}

describe('Student Withdrawal & Transfer Certificate System', () => {
  describe('1. Canonical Student Lifecycle Status Predicates', () => {
    it('classifies active vs withdrawn/transferred/inactive statuses reliably', () => {
      expect(isActiveStudent({ status: undefined })).toBe(true);
      expect(isActiveStudent({ status: '' })).toBe(true);
      expect(isActiveStudent({ status: 'Active' })).toBe(true);
      expect(isActiveStudent({ status: 'active' })).toBe(true);

      expect(isActiveStudent({ status: 'transferred' })).toBe(false);
      expect(isActiveStudent({ status: 'Transferred' })).toBe(false);
      expect(isActiveStudent({ status: 'withdrawn' })).toBe(false);
      expect(isActiveStudent({ status: 'TC' })).toBe(false);
      expect(isActiveStudent({ status: 'tc_issued' })).toBe(false);
      expect(isActiveStudent({ status: 'passed_out' })).toBe(false);
      expect(isActiveStudent({ status: 'dropped_out' })).toBe(false);
      expect(isActiveStudent({ status: 'archived' })).toBe(false);
      expect(isActiveStudent({ status: 'Inactive' })).toBe(false);

      expect(isWithdrawnOrTransferredStudent({ status: 'transferred' })).toBe(true);
      expect(isWithdrawnOrTransferredStudent({ status: 'withdrawn' })).toBe(true);
      expect(isWithdrawnOrTransferredStudent({ status: 'tc_issued' })).toBe(true);
      expect(isWithdrawnOrTransferredStudent({ status: 'active' })).toBe(false);
      expect(isWithdrawnOrTransferredStudent({ status: 'passed_out' })).toBe(false);

      expect(normalizeStudentStatus('TC_ISSUED')).toBe('transferred');
      expect(getStudentStatusLabelBn('transferred')).toContain('টিসি');
    });
  });

  describe('2. Dynamic Distribution Register Pagination (0, 1, 8, 25, 50, 100, 500 records)', () => {
    const counts = [0, 1, 8, 25, 50, 100, 500];

    for (const count of counts) {
      it(`paginates ${count} records without missing, duplicated, or misnumbered rows (A4 landscape)`, () => {
        const records = Array.from({ length: count }, (_, i) =>
          makeDeliveryRow(i, i % 7 === 0)
        );
        const pages = paginateDistributionRegister(records, { paperSize: 'a4' });

        if (count === 0) {
          expect(pages).toHaveLength(1);
          expect(pages[0].rows).toHaveLength(0);
          expect(pages[0].totalPages).toBe(1);
          return;
        }

        const flattened = pages.flatMap((p) => p.rows);
        expect(flattened).toHaveLength(count);

        const uniqueIds = new Set(flattened.map((e) => e.record.id));
        expect(uniqueIds.size).toBe(count);

        // Verify contiguous serial numbers 1..count
        flattened.forEach((entry, idx) => {
          expect(entry.serialNumber).toBe(idx + 1);
        });

        // Verify page metadata
        pages.forEach((page, idx) => {
          expect(page.pageNumber).toBe(idx + 1);
          expect(page.totalPages).toBe(pages.length);
          expect(page.rows.length).toBeGreaterThan(0);
        });
      });
    }

    it('adapts page capacity across A4, Letter, and Legal landscape and formats Bengali page badge', () => {
      const records = Array.from({ length: 40 }, (_, i) => makeDeliveryRow(i, true));
      const a4Pages = paginateDistributionRegister(records, { paperSize: 'a4' });
      const letterPages = paginateDistributionRegister(records, { paperSize: 'letter' });
      const legalPages = paginateDistributionRegister(records, { paperSize: 'legal' });

      expect(a4Pages.flatMap((p) => p.rows)).toHaveLength(40);
      expect(letterPages.flatMap((p) => p.rows)).toHaveLength(40);
      expect(legalPages.flatMap((p) => p.rows)).toHaveLength(40);
      expect(formatRegisterPageBadgeBn(1, 3)).toBe('পাতা: ০৩ এর ০১');
      expect(formatRegisterPageBadgeBn(12, 12)).toBe('পাতা: ১২ এর ১২');
    });
  });

  describe('3. Authoritative Academic Narrative Resolver (Zero Fabrication)', () => {
    const classes: AcademicClass[] = [
      { id: 'cls_7', name: 'Class 7', nameBn: 'সপ্তম', orderIndex: 7, isDefault: false },
      { id: 'cls_8', name: 'Class 8', nameBn: 'অষ্টম', orderIndex: 8, isDefault: false },
    ];
    const sections: AcademicSection[] = [{ id: 'sec_a', name: 'A', nameBn: 'ক', classId: 'cls_7' }];
    const groups: AcademicGroup[] = [{ id: 'grp_gen', name: 'General', nameBn: 'সাধারণ' }];
    const sessions: AcademicSession[] = [{ id: 'ses_2026', name: '2026', nameBn: '২০২৬' }];
    const subjects: SubjectItem[] = [
      {
        id: 'sub_bn',
        name: 'Bangla',
        nameBn: 'বাংলা',
        code: '101',
        classId: 'cls_7',
        className: 'Class 7',
        fullMarks: 100,
        passMarks: 33,
      },
      {
        id: 'sub_en',
        name: 'English',
        nameBn: 'ইংরেজি',
        code: '107',
        classId: 'cls_7',
        className: 'Class 7',
        fullMarks: 100,
        passMarks: 33,
      },
    ];
    const gradingRules: GradingRule[] = [
      { id: 'g1', grade: 'A+', gpa: 5.0, minMarks: 80, maxMarks: 100, remarks: 'Outstanding' },
      { id: 'g2', grade: 'A', gpa: 4.0, minMarks: 70, maxMarks: 79, remarks: 'Excellent' },
      { id: 'g3', grade: 'B', gpa: 3.0, minMarks: 50, maxMarks: 69, remarks: 'Good' },
      { id: 'g4', grade: 'D', gpa: 1.0, minMarks: 33, maxMarks: 49, remarks: 'Pass' },
      { id: 'g5', grade: 'F', gpa: 0.0, minMarks: 0, maxMarks: 32, remarks: 'Fail' },
    ];

    it('derives promoted_with_merit narrative from finalized exam results', () => {
      const s1 = makeTestStudent({ id: 'stu_1', roll: '01' });
      const s2 = makeTestStudent({ id: 'stu_2', roll: '02', nameBn: 'করিম' });
      const examTerms: ExamTerm[] = [
        {
          id: 'term_annual',
          name: 'Annual Exam',
          nameBn: 'বার্ষিক পরীক্ষা',
          year: '2026',
          status: 'published',
        } as ExamTerm,
      ];
      const examResults: ExamResult[] = [
        { id: 'r1', examId: 'term_annual', studentId: 'stu_1', subjectId: 'sub_bn', cq: 85, total: 85 } as ExamResult,
        { id: 'r2', examId: 'term_annual', studentId: 'stu_1', subjectId: 'sub_en', cq: 90, total: 90 } as ExamResult,
        { id: 'r3', examId: 'term_annual', studentId: 'stu_2', subjectId: 'sub_bn', cq: 60, total: 60 } as ExamResult,
        { id: 'r4', examId: 'term_annual', studentId: 'stu_2', subjectId: 'sub_en', cq: 65, total: 65 } as ExamResult,
      ];

      const res = resolveStudentAcademicAssessment({
        student: s1,
        allStudents: [s1, s2],
        examTerms,
        examResults,
        subjects,
        gradingRules,
        academicClasses: classes,
        academicSections: sections,
        academicGroups: groups,
        academicSessions: sessions,
      });

      expect(res.scenario).toBe('promoted_with_merit');
      expect(res.isPassed).toBe(true);
      expect(res.meritPosition).toBe(1);
      expect(res.promotedToClassNameBn).toBe('অষ্টম');
      expect(res.narrativeBn).toContain('বার্ষিক পরীক্ষা');
      expect(res.narrativeBn).toContain('অষ্টম');
    });

    it('never claims passed/promoted when student failed finalized exam', () => {
      const s1 = makeTestStudent({ id: 'stu_fail' });
      const examTerms: ExamTerm[] = [
        {
          id: 'term_annual',
          name: 'Annual Exam',
          nameBn: 'বার্ষিক পরীক্ষা',
          year: '2026',
          status: 'published',
        } as ExamTerm,
      ];
      const examResults: ExamResult[] = [
        { id: 'r1', examId: 'term_annual', studentId: 'stu_fail', subjectId: 'sub_bn', cq: 20, total: 20 } as ExamResult,
        { id: 'r2', examId: 'term_annual', studentId: 'stu_fail', subjectId: 'sub_en', cq: 55, total: 55 } as ExamResult,
      ];

      const res = resolveStudentAcademicAssessment({
        student: s1,
        allStudents: [s1],
        examTerms,
        examResults,
        subjects,
        gradingRules,
        academicClasses: classes,
        academicSections: sections,
        academicGroups: groups,
        academicSessions: sessions,
      });

      expect(res.scenario).toBe('unsuccessful_exam');
      expect(res.isPassed).toBe(false);
      expect(res.narrativeBn).not.toContain('কৃতিত্বের সাথে উত্তীর্ণ');
      expect(res.narrativeBn).not.toContain('মেধাক্রম');
    });

    it('uses mid_session_no_exam narrative when no exam records exist', () => {
      const s1 = makeTestStudent();
      const res = resolveStudentAcademicAssessment({
        student: s1,
        allStudents: [s1],
        examTerms: [],
        examResults: [],
        subjects,
        gradingRules,
        academicClasses: classes,
        academicSections: sections,
        academicGroups: groups,
        academicSessions: sessions,
      });

      expect(res.scenario).toBe('mid_session_no_exam');
      expect(res.narrativeBn).toContain('অধ্যয়নরত');
      expect(res.narrativeBn).not.toContain('উত্তীর্ণ হয়ে');
    });

    it('refuses to assert pass/merit for unpublished/draft exam terms', () => {
      const s1 = makeTestStudent({ id: 'stu_draft' });
      const examTerms: ExamTerm[] = [
        {
          id: 'term_draft',
          name: 'Annual Exam',
          nameBn: 'বার্ষিক পরীক্ষা',
          year: '2026',
          status: 'draft',
        } as unknown as ExamTerm,
      ];
      const examResults: ExamResult[] = [
        { id: 'r1', examId: 'term_draft', studentId: 'stu_draft', subjectId: 'sub_bn', cq: 90, total: 90 } as ExamResult,
      ];

      const res = resolveStudentAcademicAssessment({
        student: s1,
        allStudents: [s1],
        examTerms,
        examResults,
        subjects,
        gradingRules,
        academicClasses: classes,
        academicSections: sections,
        academicGroups: groups,
        academicSessions: sessions,
      });

      expect(res.scenario).toBe('incomplete_records');
      expect(res.isResultFinalized).toBe(false);
      expect(res.warningsBn.length).toBeGreaterThan(0);
    });
  });

  describe('4. Financial Clearance Statement Integrity & Headmaster Resolution', () => {
    it('suppresses dues-paid sentence when dues are outstanding or records incomplete, and renders truthful text for verified/waived', () => {
      const base: ResolvedFinancialClearance = {
        status: 'dues_outstanding',
        hasLedgerEntries: true,
        hasLegacyTransactions: false,
        totalBilledMinor: 200000,
        totalPaidMinor: 100000,
        totalConcessionMinor: 0,
        totalRefundedMinor: 0,
        advanceMinor: 0,
        netBalanceDueMinor: 100000,
        legacyIncomeTotalMinor: 0,
        resolvedAt: new Date().toISOString(),
      };
      expect(composeFinancialClearanceStatementBn(base)).toBe('');
      expect(
        composeFinancialClearanceStatementBn({ ...base, status: 'incomplete_records' })
      ).toBe('');

      const verifiedClear: ResolvedFinancialClearance = {
        ...base,
        status: 'verified_clear',
        totalPaidMinor: 200000,
        netBalanceDueMinor: 0,
        paidUpToDate: '2026-06-10',
      };
      expect(composeFinancialClearanceStatementBn(verifiedClear)).toContain('পরিশোধ');

      const waivedOverride: ResolvedFinancialClearance = {
        ...base,
        status: 'authorized_waiver',
      };
      expect(composeFinancialClearanceStatementBn(waivedOverride)).toContain('ছাড়পত্র');
    });

    it('never accidentally maps Assistant Head Teacher as Headmaster and supports delegated acting head', () => {
      const inst = makeTestInstitution();
      const staffList: StaffMember[] = [
        {
          id: 'stf_asst',
          name: 'Asst Head',
          nameBn: 'সহকারী প্রধান',
          designation: 'Assistant Head Teacher',
          designationBn: 'সহকারী প্রধান শিক্ষক',
          designationId: 'des_asst_head_teacher',
          status: 'Active',
        } as unknown as StaffMember,
        {
          id: 'stf_head',
          name: 'Real Head',
          nameBn: 'প্রকৃত প্রধান শিক্ষক',
          designation: 'Head Teacher',
          designationBn: 'প্রধান শিক্ষক',
          designationId: 'des_head_teacher',
          status: 'Active',
        } as unknown as StaffMember,
      ];

      const resolved = resolveInstitutionHeadmaster(inst, staffList);
      expect(resolved.staffId).toBe('stf_head');
      expect(resolved.nameBn).toBe('প্রকৃত প্রধান শিক্ষক');

      // When only Assistant Head exists in HR, falls back to Institution Settings rather than mislabeling Asst Head
      const fallbackResolved = resolveInstitutionHeadmaster(inst, [staffList[0]]);
      expect(fallbackResolved.source).toBe('institution_settings');
      expect(fallbackResolved.nameBn).toBe('মোঃ নজরুল ইসলাম');

      // Explicit delegation override works
      const delegated = resolveInstitutionHeadmaster(inst, staffList, 'stf_asst');
      expect(delegated.staffId).toBe('stf_asst');
      expect(delegated.source).toBe('delegated_override');
    });
  });

  describe('5. End-to-End Withdrawal Lifecycle, Atomic Sequences, Privacy & RBAC', () => {
    beforeEach(async () => {
      await db.tcApplications.clear();
      await db.transferCertificates.clear();
      await db.transferDeliveries.clear();
      await db.documentSequences.clear();
      await db.invoices.clear();
      await db.receipts.clear();

      const inst = makeTestInstitution();
      const student = makeTestStudent();
      useAppStore.setState({
        institution: inst,
        students: [student],
        staff: [
          {
            id: 'stf_head_1',
            name: 'Md. Nazrul Islam',
            nameBn: 'মোঃ নজরুল ইসলাম',
            designation: 'Head Teacher',
            designationBn: 'প্রধান শিক্ষক',
            designationId: 'des_head_teacher',
            status: 'Active',
          } as unknown as StaffMember,
        ],
        academicClasses: [
          { id: 'cls_7', name: 'Class 7', nameBn: 'সপ্তম', orderIndex: 7, isDefault: false },
          { id: 'cls_8', name: 'Class 8', nameBn: 'অষ্টম', orderIndex: 8, isDefault: false },
        ],
        academicSections: [{ id: 'sec_a', name: 'A', nameBn: 'ক', classId: 'cls_7' }],
        academicGroups: [{ id: 'grp_gen', name: 'General', nameBn: 'সাধারণ' }],
        academicSessions: [{ id: 'ses_2026', name: '2026', nameBn: '২০২৬' }],
        examTerms: [],
        examResults: [],
        subjects: [],
        gradingRules: [],
        financialTransactions: [],
      });

      useAuthStore.setState({
        isAuthenticated: true,
        activeRole: 'super_admin',
        currentUser: {
          id: 'usr_admin',
          username: 'admin',
          name: 'Principal Admin',
          role: 'super_admin',
        } as any,
      });
    });

    it('allocates strictly unique atomic sequence values under concurrent requests', async () => {
      const results = await Promise.all(
        Array.from({ length: 15 }, () => nextAtomicSequence('tc_number:2026', 'TC', '2026'))
      );
      const unique = new Set(results);
      expect(unique.size).toBe(15);
      expect(Math.min(...results)).toBe(1);
      expect(Math.max(...results)).toBe(15);
    });

    it('enforces full lifecycle: apply -> prevent duplicate -> review -> approve -> issue -> deliver -> verify -> revoke -> reissue', async () => {
      // 1. Create application
      const app = await createTransferApplication({
        studentId: 'stu_test_1',
        applicantName: 'করিম উদ্দিন',
        applicantRelation: 'father',
        applicantMobile: '01711000001',
        reasonId: 'reason_residence_change',
      });
      expect(app.status).toBe('submitted');
      expect(app.applicationNo).toMatch(/^TC-APP-\d{4}-\d{4}$/);

      // 2. Duplicate active application in same session must be rejected
      await expect(
        createTransferApplication({
          studentId: 'stu_test_1',
          applicantName: 'করিম উদ্দিন',
          applicantRelation: 'father',
          applicantMobile: '01711000001',
          reasonId: 'reason_guardian_wish',
        })
      ).rejects.toThrow();

      // 3. Invalid skip transition must be rejected
      await expect(transitionApplicationStatus(app.id, 'issued')).rejects.toThrow();

      // 4. Valid transitions to approved
      const underReview = await transitionApplicationStatus(app.id, 'under_review');
      expect(underReview.status).toBe('under_review');

      const approved = await transitionApplicationStatus(app.id, 'approved');
      expect(approved.status).toBe('approved');

      // 5. Teacher role cannot issue TC (RBAC check)
      useAuthStore.setState({ activeRole: 'teacher' });
      await expect(issueTransferCertificate(app.id)).rejects.toThrow();
      useAuthStore.setState({ activeRole: 'super_admin' });

      // 6. Issue Transfer Certificate (atomic, immutable snapshot, idempotent)
      const cert1 = await issueTransferCertificate(app.id, { issueDate: '2026-06-12' });
      expect(cert1.tcNumber).toBeTruthy();
      expect(cert1.snapshotHash).toMatch(/^[a-f0-9]{64}$/);
      expect(cert1.status).toBe('issued');

      // Idempotent retry returns same certificate without allocating a second TC number
      const certRetry = await issueTransferCertificate(app.id, { issueDate: '2026-06-12' });
      expect(certRetry.id).toBe(cert1.id);
      expect(certRetry.tcNumber).toBe(cert1.tcNumber);

      // Student lifecycle updated to 'transferred' and NEVER deleted!
      const updatedStudent = useAppStore.getState().students.find((s) => s.id === 'stu_test_1');
      expect(updatedStudent).toBeDefined();
      expect(updatedStudent?.status).toBe('transferred');
      expect(isActiveStudent(updatedStudent)).toBe(false);
      expect(updatedStudent?.issuedTcNo).toBe(cert1.tcNumber);

      // Distribution register must NOT include certificate before physical delivery confirmation
      const regBeforeDelivery = await listDistributionRegisterEntries();
      expect(regBeforeDelivery).toHaveLength(0);

      // 7. Confirm physical delivery (distinct from issuance)
      const delivery = await confirmCertificateDelivery(cert1.id, {
        deliveryDate: '2026-06-15',
        deliveryMethod: 'physical_in_person',
        recipientName: 'করিম উদ্দিন',
        recipientRelation: 'পিতা',
        recipientMobile: '01711000001',
      });
      expect(delivery.confirmationStatus).toBe('confirmed');
      expect(delivery.acknowledgementNo).toMatch(/^TC-ACK-\d{4}-\d{4}$/);

      const regAfterDelivery = await listDistributionRegisterEntries();
      expect(regAfterDelivery).toHaveLength(1);
      expect(regAfterDelivery[0].registerSnapshot.tcNumber).toBe(cert1.tcNumber);

      // 8. Public verification record contains ONLY minimal privacy-safe fields
      const publicRec = buildPublicVerificationRecord(cert1);
      expect(publicRec.status).toBe('valid');
      expect(publicRec.tcNumber).toBe(cert1.tcNumber);
      expect((publicRec as any).applicantMobile).toBeUndefined();
      expect((publicRec as any).dateOfBirth).toBeUndefined();
      expect((publicRec as any).village).toBeUndefined();

      const verifyRes = await verifyTransferCertificatePublic(cert1.verificationToken);
      expect(verifyRes.found).toBe(true);
      expect(verifyRes.record?.tcNumber).toBe(cert1.tcNumber);

      // 9. Corrected reissue supersedes old cert and allocates new TC number
      const reissued = await reissueCorrectedCertificate(cert1.id, 'জন্ম তারিখ সংশোধন');
      expect(reissued.id).not.toBe(cert1.id);
      expect(reissued.tcNumber).not.toBe(cert1.tcNumber);
      expect(reissued.replacesCertificateId).toBe(cert1.id);

      const oldCertAfterReissue = await db.transferCertificates.get(cert1.id);
      expect(oldCertAfterReissue?.status).toBe('superseded');

      // 10. Revocation marks certificate revoked and voids any confirmed delivery
      await revokeTransferCertificate(reissued.id, 'ভুল শিক্ষার্থী নির্বাচন', true);
      const revokedCert = await db.transferCertificates.get(reissued.id);
      expect(revokedCert?.status).toBe('revoked');

      const restoredStudent = useAppStore.getState().students.find((s) => s.id === 'stu_test_1');
      expect(restoredStudent?.status).toBe('active');
      expect(isActiveStudent(restoredStudent)).toBe(true);
    });
  });
});
