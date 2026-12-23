import 'fake-indexeddb/auto';
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { db } from '../db/database';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import {
  AcademicClass,
  AcademicSection,
  ClassTeacherAssignment,
  Institution,
  ManagingCommitteeInfo,
  StaffMember,
  Student,
} from '../types';
import { Guardian, StudentGuardian } from '../store/useGuardianStore';
import {
  HspStipendService,
  isProtectedFinalizedHspApplication,
} from '../services/hspStipendService';
import {
  buildStudentParentsMap,
  matchesStudentSelectionQuery,
  normalizeStipendSearchText,
  resolveEligibleCommitteeRepresentatives,
  resolveHspApplicationFromSources,
  resolveInstitutionId,
} from '../pages/scholarships/hsp/hspDataResolver';
import { defaultManagingCommittee } from '../data/defaultStaffMaster';
import {
  HSP_REGISTER_PAGE_METRICS,
  paginateRegisterGroups,
  resolveRegisterCommitteeGroups,
} from '../pages/scholarships/hsp/hspRegisterPagination';
import { HspStipendRegisterDocument } from '../pages/scholarships/components/HspStipendRegisterDocument';
import { HspStipendApplication } from '../pages/scholarships/hsp/hspTypes';
import { toBengaliDigitsPreserveLeadingZeros } from '../pages/scholarships/hsp/hspValidation';

const MOCK_INSTITUTION: Institution = {
  id: 'inst_enhance_01',
  name: 'Biddalok Model High School',
  nameBn: 'বিদ্যালোক আদর্শ উচ্চ বিদ্যালয়',
  eiin: '108452',
  address: 'Mirpur, Dhaka',
  addressBn: 'মিরপুর, ঢাকা-১২১৬',
  mobile: '01711000001',
  email: 'info@biddalok.edu.bd',
  headmasterName: 'Md. Shamsul Haque',
  headmasterNameBn: 'মোঃ শামসুল হক',
  established: '1990',
};

const MOCK_CLASSES: AcademicClass[] = [
  { id: 'cls_6', name: 'Six', nameBn: 'ষষ্ঠ শ্রেণি', isDefault: false },
  { id: 'cls_8', name: 'Eight', nameBn: 'অষ্টম শ্রেণি', isDefault: false },
];

const MOCK_SECTIONS: AcademicSection[] = [
  { id: 'sec_a', name: 'A', nameBn: 'ক', classId: 'cls_6' },
  { id: 'sec_b', name: 'B', nameBn: 'খ', classId: 'cls_8' },
];

const MOCK_STAFF: StaffMember[] = [
  {
    id: 'staff_hm',
    name: 'Md. Shamsul Haque',
    nameBn: 'মোঃ শামসুল হক',
    designation: 'Head Teacher',
    designationBn: 'প্রধান শিক্ষক',
    designationId: 'des_head_teacher',
    status: 'active',
  } as StaffMember,
  {
    id: 'staff_ct_6',
    name: 'Abdul Karim',
    nameBn: 'জনাব আব্দুল করিম',
    designation: 'Assistant Teacher',
    designationBn: 'সহকারী শিক্ষক (বাংলা)',
    status: 'active',
  } as StaffMember,
  {
    id: 'staff_ct_8',
    name: 'Fatema Akter',
    nameBn: 'বেগম ফাতেমা আক্তার',
    designation: 'Senior Teacher',
    designationBn: 'সিনিয়র শিক্ষক (গণিত)',
    status: 'active',
  } as StaffMember,
];

const MOCK_TEACHER_ASSIGNMENTS: ClassTeacherAssignment[] = [
  {
    id: 'cta_6_a',
    classId: 'cls_6',
    className: 'Six',
    classNameBn: 'ষষ্ঠ শ্রেণি',
    sectionId: 'sec_a',
    sectionName: 'A',
    sectionNameBn: 'ক',
    teacherId: 'staff_ct_6',
    teacherName: 'Abdul Karim',
    academicYear: '2026',
    status: 'active',
  } as ClassTeacherAssignment,
  {
    id: 'cta_8_b',
    classId: 'cls_8',
    className: 'Eight',
    classNameBn: 'অষ্টম শ্রেণি',
    sectionId: 'sec_b',
    sectionName: 'B',
    sectionNameBn: 'খ',
    teacherId: 'staff_ct_8',
    teacherName: 'Fatema Akter',
    academicYear: '2026',
    status: 'active',
  } as ClassTeacherAssignment,
];

const MOCK_MANAGING_COMMITTEE: ManagingCommitteeInfo = {
  id: 'mc_2026',
  titleBn: 'ম্যানেজিং কমিটি ২০২৬',
  status: 'active',
  expiryDate: '2028-12-31',
  members: [
    {
      id: 'mem_guard_1',
      name: 'Rafiqul Islam',
      nameBn: 'জনাব রফিকুল ইসলাম',
      role: 'guardian_representative',
      roleTitleBn: 'অভিভাবক প্রতিনিধি',
      status: 'active',
    } as any,
    {
      id: 'mem_expired_1',
      name: 'Old Member',
      nameBn: 'প্রাক্তন সদস্য',
      role: 'guardian_representative',
      roleTitleBn: 'অভিভাবক প্রতিনিধি',
      status: 'resigned',
    } as any,
  ],
} as ManagingCommitteeInfo;

function makeStudent(idx: number, overrides: Partial<Student> = {}): Student {
  const isClass8 = idx % 2 === 0;
  return {
    id: `stu_enh_${idx}`,
    studentId: `BID-2026-${String(idx).padStart(4, '0')}`,
    name: `Student Name ${idx}`,
    nameBn: `শিক্ষার্থী নাম ${toBengaliDigitsPreserveLeadingZeros(idx)}`,
    class: isClass8 ? 'Eight' : 'Six',
    classId: isClass8 ? 'cls_8' : 'cls_6',
    section: isClass8 ? 'B' : 'A',
    sectionId: isClass8 ? 'sec_b' : 'sec_a',
    roll: String(100 + idx),
    gender: idx % 2 === 0 ? 'Female' : 'Male',
    dob: '2013-05-12',
    birthRegistrationNo: `2013269123400${String(idx).padStart(4, '0')}`,
    fatherName: `Father ${idx}`,
    fatherNameBn: `পিতার নাম ${toBengaliDigitsPreserveLeadingZeros(idx)}`,
    fatherNid: `1982269123400${String(idx).padStart(4, '0')}`,
    motherName: `Mother ${idx}`,
    motherNameBn: `মাতার নাম ${toBengaliDigitsPreserveLeadingZeros(idx)}`,
    motherNid: `1987269123400${String(idx).padStart(4, '0')}`,
    guardianRelation: 'Father',
    guardianName: `পিতার নাম ${toBengaliDigitsPreserveLeadingZeros(idx)}`,
    guardianMobile: `0171200${String(idx).padStart(4, '0')}`,
    mobile: `0171200${String(idx).padStart(4, '0')}`,
    admissionYear: '2026',
    stipendEligible: true,
    isStipend: true,
    stipend: true,
    specialFacilityId: 'fac_stipend',
    specialFacility: 'সরকারি উপবৃত্তি',
    ...overrides,
  } as Student;
}

function makeApplication(
  idx: number,
  overrides: Partial<HspStipendApplication> = {},
  studentOverrides: Partial<Student> = {}
): HspStipendApplication {
  const student = makeStudent(idx, studentOverrides);
  const { draft } = resolveHspApplicationFromSources({
    institution: MOCK_INSTITUTION,
    student,
    academicClasses: MOCK_CLASSES,
    academicSections: MOCK_SECTIONS,
    staff: MOCK_STAFF,
    classTeacherAssignments: MOCK_TEACHER_ASSIGNMENTS,
    managingCommittee: MOCK_MANAGING_COMMITTEE,
    explicitAdmissionSession: '2026',
    deviceId: 'test_device',
  });

  return {
    ...draft,
    id: `hsp_enh_${idx}`,
    payment: {
      ...draft.payment,
      serviceType: 'mobile_banking',
      mfsProvider: 'bkash',
      mfsAccountNumber: `0179900${String(idx).padStart(4, '0')}`,
    },
    ...overrides,
  };
}

function setActiveRole(role: 'admin' | 'teacher' | 'accountant') {
  useAuthStore.setState({
    isAuthenticated: true,
    activeRole: role,
    currentUser: {
      id: `user_${role}`,
      username: role,
      name: `Test ${role}`,
      role,
      allowedModules: undefined,
    } as any,
  });
}

describe('HSP Stipend Module Enhancements — Bulk Delete, Dynamic Multi-Page PDF & Intelligent Student Search', () => {
  const institutionId = resolveInstitutionId(MOCK_INSTITUTION);

  beforeEach(async () => {
    await db.hspStipendApplications.clear();
    await db.hspStipendEvidences.clear();
    await db.syncQueue.clear();
    await db.students.clear();

    setActiveRole('admin');
    useAppStore.setState({
      institution: MOCK_INSTITUTION,
      academicClasses: MOCK_CLASSES,
      academicSections: MOCK_SECTIONS,
      staff: MOCK_STAFF,
      classTeacherAssignments: MOCK_TEACHER_ASSIGNMENTS,
      managingCommittee: MOCK_MANAGING_COMMITTEE,
      managingCommitteesList: [MOCK_MANAGING_COMMITTEE],
      subCommittees: [],
      students: [],
      scholarships: [
        {
          id: 'sch_merit_1',
          studentId: 'stu_enh_1',
          type: 'Merit',
          amount: 5000,
          year: '2026',
        } as any,
      ],
      hspStipends: [],
      masterFacilities: [
        { id: 'fac_stipend', name: 'Stipend', nameBn: 'সরকারি উপবৃত্তি', isActive: true } as any,
      ],
    });
  });

  // =========================================================================
  // 1. BULK DELETE & SAFETY TESTS
  // =========================================================================
  describe('1. Bulk Delete in Stipend List', () => {
    it('deletes multiple selected draft applications transactionally while preserving student master records and unrelated scholarships', async () => {
      const students = [1, 2, 3, 4].map((i) => makeStudent(i));
      useAppStore.setState({ students });
      await db.students.bulkPut(students);

      const apps = [1, 2, 3, 4].map((i) => makeApplication(i));
      await db.hspStipendApplications.bulkPut(apps);
      await db.hspStipendEvidences.put({
        id: 'ev_1',
        applicationId: 'hsp_enh_1',
        institutionId,
        studentId: 'stu_enh_1',
        evidenceType: 'q7_student_disability_card',
        labelBn: 'প্রতিবন্ধী কার্ড',
        documentId: 'doc_1',
        fileName: 'birth.pdf',
        mimeType: 'application/pdf',
        byteSize: 1024,
        uploadedAt: new Date().toISOString(),
      });

      const res = await HspStipendService.bulkDeleteApplications({
        applicationIds: ['hsp_enh_1', 'hsp_enh_2', 'hsp_enh_3'],
        institutionId,
      });

      expect(res.deletedIds).toEqual(['hsp_enh_1', 'hsp_enh_2', 'hsp_enh_3']);
      expect(res.skippedFinalizedIds).toHaveLength(0);
      expect(res.failedItems).toHaveLength(0);
      expect(res.resetStudentIds).toEqual(['stu_enh_1', 'stu_enh_2', 'stu_enh_3']);

      // Remaining stipend list contains only untouched record #4
      const remainingApps = await HspStipendService.listApplications(institutionId);
      expect(remainingApps.map((a) => a.id)).toEqual(['hsp_enh_4']);

      // Linked evidence for deleted app is cleaned up
      const evCount = await db.hspStipendEvidences.where('applicationId').equals('hsp_enh_1').count();
      expect(evCount).toBe(0);

      // Sync delete ops enqueued
      const syncOps = await db.syncQueue.toArray();
      expect(syncOps.filter((op) => op.action === 'delete')).toHaveLength(3);

      // Student master records MUST remain intact (only stipend flags cleared!)
      const storeAfter = useAppStore.getState();
      expect(storeAfter.students).toHaveLength(4);
      const stu1 = storeAfter.students.find((s) => s.id === 'stu_enh_1')!;
      expect(stu1.nameBn).toBe('শিক্ষার্থী নাম ১');
      expect(stu1.fatherNameBn).toBe('পিতার নাম ১');
      expect(stu1.motherNameBn).toBe('মাতার নাম ১');
      expect(stu1.stipendEligible).toBe(false);
      expect(stu1.specialFacilityId).toBe('');

      // Unrelated merit scholarship for stu_enh_1 MUST remain untouched
      expect(storeAfter.scholarships).toHaveLength(1);
      expect(storeAfter.scholarships[0].id).toBe('sch_merit_1');

      // Student #4 still keeps stipendEligible = true
      const stu4 = storeAfter.students.find((s) => s.id === 'stu_enh_4')!;
      expect(stu4.stipendEligible).toBe(true);
    });

    it('protects finalized & recommended records by default, and enforces committee_decide permission for explicit override', async () => {
      const draftApp = makeApplication(1, { workflowStatus: 'draft' });
      const finalizedApp = makeApplication(2, {
        workflowStatus: 'finalized',
        committeeReview: {
          ...makeApplication(2).committeeReview,
          decision: 'recommended',
        },
      });
      await db.hspStipendApplications.bulkPut([draftApp, finalizedApp]);

      expect(isProtectedFinalizedHspApplication(draftApp)).toBe(false);
      expect(isProtectedFinalizedHspApplication(finalizedApp)).toBe(true);

      // Default bulk delete skips finalized record cleanly while deleting draft
      const res = await HspStipendService.bulkDeleteApplications({
        applicationIds: [draftApp.id, finalizedApp.id],
        institutionId,
      });
      expect(res.deletedIds).toEqual([draftApp.id]);
      expect(res.skippedFinalizedIds).toEqual([finalizedApp.id]);

      const stillThere = await db.hspStipendApplications.get(finalizedApp.id);
      expect(stillThere).toBeDefined();

      // Single delete without allowFinalizedDeletion throws clear error
      await expect(
        HspStipendService.deleteApplication(finalizedApp.id, institutionId)
      ).rejects.toThrow(/চূড়ান্ত/);

      // Teacher lacks scholarships:committee_decide -> explicit finalized override denied
      setActiveRole('teacher');
      await expect(
        HspStipendService.bulkDeleteApplications({
          applicationIds: [finalizedApp.id],
          institutionId,
          allowFinalizedDeletion: true,
        })
      ).rejects.toThrow();

      // Admin with committee_decide + explicit flag can delete finalized record
      setActiveRole('admin');
      const overrideRes = await HspStipendService.bulkDeleteApplications({
        applicationIds: [finalizedApp.id],
        institutionId,
        allowFinalizedDeletion: true,
      });
      expect(overrideRes.deletedIds).toEqual([finalizedApp.id]);
      expect(await db.hspStipendApplications.get(finalizedApp.id)).toBeUndefined();
    });

    it('enforces permission, institution, and session boundaries cleanly and reports notFound/unauthorized IDs', async () => {
      const ownApp = makeApplication(1, { institutionId, admissionSession: '2026' });
      const otherInstApp = makeApplication(2, { institutionId: 'inst_other_999', admissionSession: '2026' });
      const otherSessionApp = makeApplication(3, { institutionId, admissionSession: '2025' });
      await db.hspStipendApplications.bulkPut([ownApp, otherInstApp, otherSessionApp]);

      // Accountant without scholarships:manage is completely blocked
      setActiveRole('accountant');
      await expect(
        HspStipendService.bulkDeleteApplications({
          applicationIds: [ownApp.id],
          institutionId,
        })
      ).rejects.toThrow();

      // Authorized admin scoping to institutionId + session '2026'
      setActiveRole('admin');
      const res = await HspStipendService.bulkDeleteApplications({
        applicationIds: [ownApp.id, otherInstApp.id, otherSessionApp.id, 'non_existent_id'],
        institutionId,
        admissionSession: '2026',
      });

      expect(res.deletedIds).toEqual([ownApp.id]);
      expect(res.unauthorizedIds).toEqual([otherInstApp.id, otherSessionApp.id]);
      expect(res.notFoundIds).toEqual(['non_existent_id']);

      // Cross-institution and other-session records MUST remain intact
      expect(await db.hspStipendApplications.get(otherInstApp.id)).toBeDefined();
      expect(await db.hspStipendApplications.get(otherSessionApp.id)).toBeDefined();
    });
  });

  // =========================================================================
  // 2. DYNAMIC MULTI-PAGE STIPEND REGISTER PDF PAGINATION & SIGNATURES TESTS
  // =========================================================================
  describe('2. Dynamic Multi-Page Stipend Register Pagination & Committee Signatures', () => {
    it.each([1, 10, 25, 50, 100, 520])(
      'paginates %i students cleanly without overflow, missing rows, duplicate rows, or serial gaps',
      (count) => {
        // Put all students in Class 6 (single applicable committee) to test continuous volume scaling
        const apps = Array.from({ length: count }, (_, i) =>
          makeApplication(i + 1, {}, { classId: 'cls_6', class: 'Six', sectionId: 'sec_a', section: 'A' })
        );

        const { groups, warnings } = resolveRegisterCommitteeGroups(apps, {
          institution: MOCK_INSTITUTION,
          staff: MOCK_STAFF,
          classTeacherAssignments: MOCK_TEACHER_ASSIGNMENTS,
          managingCommittee: MOCK_MANAGING_COMMITTEE,
          academicClasses: MOCK_CLASSES,
          academicSections: MOCK_SECTIONS,
        });

        expect(warnings).toHaveLength(0);
        expect(groups).toHaveLength(1);

        const pages = paginateRegisterGroups(groups, { showUnmaskedNumbers: true });
        expect(pages.length).toBe(Math.ceil(count / 5));

        const seenIds = new Set<string>();
        let expectedSerial = 1;

        pages.forEach((page, idx) => {
          expect(page.pageNumber).toBe(idx + 1);
          expect(page.totalPages).toBe(pages.length);
          const totalPad = toBengaliDigitsPreserveLeadingZeros(String(pages.length).padStart(2, '0'));
          const pagePad = toBengaliDigitsPreserveLeadingZeros(String(idx + 1).padStart(2, '0'));
          expect(page.pageNumberLabelBn).toBe(`পাতা: ${totalPad} এর ${pagePad}`);
          expect(page.rows.length).toBeGreaterThanOrEqual(1);
          expect(page.rows.length).toBeLessThanOrEqual(5);
          if (idx < pages.length - 1) {
            expect(page.rows.length).toBe(5);
          }
          expect(page.estimatedBodyHeightPx).toBeLessThanOrEqual(page.availableBodyHeightPx);

          // Committee signatories present on EVERY page
          expect(page.committee.classTeacher.nameBn).toBe('জনাব আব্দুল করিম');
          expect(page.committee.committeeMember.nameBn).toBe('জনাব রফিকুল ইসলাম');
          expect(page.committee.president.nameBn).toBe('মোঃ শামসুল হক');

          page.rows.forEach((row) => {
            expect(row.serialNumber).toBe(expectedSerial);
            expectedSerial += 1;
            expect(seenIds.has(row.application.id)).toBe(false);
            seenIds.add(row.application.id);
          });
        });

        expect(seenIds.size).toBe(count);
        expect(expectedSerial).toBe(count + 1);
      }
    );

    it('packs strictly 5 students per page continuously across multiple classes without premature page breaks and resolves exact per-page committee signatories', () => {
      const class6Apps = [1, 3, 5].map((i) =>
        makeApplication(i, {}, { classId: 'cls_6', class: 'Six', sectionId: 'sec_a', section: 'A' })
      );
      const class8Apps = [2, 4, 6].map((i) =>
        makeApplication(i, {}, { classId: 'cls_8', class: 'Eight', sectionId: 'sec_b', section: 'B' })
      );

      // Case A: 4 students across 2 classes (3 + 1) MUST stay on 1 single page (never break before 5!)
      const fourMixed = resolveRegisterCommitteeGroups([...class6Apps, class8Apps[0]], {
        institution: MOCK_INSTITUTION,
        staff: MOCK_STAFF,
        classTeacherAssignments: MOCK_TEACHER_ASSIGNMENTS,
        managingCommittee: MOCK_MANAGING_COMMITTEE,
        academicClasses: MOCK_CLASSES,
        academicSections: MOCK_SECTIONS,
      });
      const pages4 = paginateRegisterGroups(fourMixed.groups, { showUnmaskedNumbers: true });
      expect(pages4).toHaveLength(1);
      expect(pages4[0].rows).toHaveLength(4);
      expect(pages4[0].pageNumberLabelBn).toBe('পাতা: ০১ এর ০১');

      // Case B: 6 students across 2 classes (3 + 3) MUST produce strictly 2 pages: [5, 1]
      const { groups, warnings } = resolveRegisterCommitteeGroups([...class6Apps, ...class8Apps], {
        institution: MOCK_INSTITUTION,
        staff: MOCK_STAFF,
        classTeacherAssignments: MOCK_TEACHER_ASSIGNMENTS,
        managingCommittee: MOCK_MANAGING_COMMITTEE,
        academicClasses: MOCK_CLASSES,
        academicSections: MOCK_SECTIONS,
      });

      expect(warnings).toHaveLength(0);
      expect(groups).toHaveLength(2);

      const pages = paginateRegisterGroups(groups, { showUnmaskedNumbers: true });
      expect(pages).toHaveLength(2);
      expect(pages.map((p) => p.rows.length)).toEqual([5, 1]);

      // Page 1 has 5 rows (3 Class 6 + 2 Class 8) with both applicable teachers cleanly resolved
      expect(pages[0].rows.map((r) => r.serialNumber)).toEqual([1, 2, 3, 4, 5]);
      expect(pages[0].committee.classTeacher.nameBn).toBe('জনাব আব্দুল করিম / বেগম ফাতেমা আক্তার');
      expect(pages[0].committee.scopeLabelBn).toBe('ষষ্ঠ শ্রেণি (ক), অষ্টম শ্রেণি (খ)');

      // Page 2 has the 6th student (Class 8 only) with Class 8 teacher ONLY
      expect(pages[1].rows.map((r) => r.serialNumber)).toEqual([6]);
      expect(pages[1].committee.classTeacher.nameBn).toBe('বেগম ফাতেমা আক্তার');
      expect(pages[1].committee.scopeLabelBn).toBe('অষ্টম শ্রেণি (খ)');
    });

    it('packs strictly 5 records per page even for long names without breaking at 3 records and reports missing committees cleanly', () => {
      const longApps = Array.from({ length: 12 }, (_, i) =>
        makeApplication(
          i + 1,
          {},
          {
            classId: 'cls_9',
            class: 'Nine',
            sectionId: undefined,
            section: undefined,
            nameBn: `মোহাম্মদ আবদুর রহমান আল-মামুন চৌধুরী সিদ্দিকী ${toBengaliDigitsPreserveLeadingZeros(i + 1)}`,
            name: `MOHAMMAD ABDUR RAHMAN AL MAMUN CHOWDHURY SIDDIQUI ${i + 1}`,
            fatherNameBn: `আলহাজ্ব মোহাম্মদ খলিলুর রহমান তালুকদার পাটোয়ারী ${toBengaliDigitsPreserveLeadingZeros(i + 1)}`,
          }
        )
      );

      const { groups, warnings } = resolveRegisterCommitteeGroups(longApps, {
        institution: MOCK_INSTITUTION,
        staff: MOCK_STAFF,
        classTeacherAssignments: MOCK_TEACHER_ASSIGNMENTS, // No assignment for cls_9!
        managingCommittee: MOCK_MANAGING_COMMITTEE,
        academicClasses: [...MOCK_CLASSES, { id: 'cls_9', name: 'Nine', nameBn: 'নবম শ্রেণি', isDefault: false }],
        academicSections: MOCK_SECTIONS,
      });

      // Missing class teacher for Class 9 MUST be explicitly flagged, NEVER fabricated!
      expect(warnings).toHaveLength(1);
      expect(warnings[0].missingRolesBn).toContain('সদস্য সচিব (শ্রেণি শিক্ষক)');
      expect(groups[0].committee.classTeacher.nameBn).toBe('');

      const pages = paginateRegisterGroups(groups, { showUnmaskedNumbers: true });
      // 12 records -> strictly 3 pages (5, 5, 2)
      expect(pages.length).toBe(3);
      expect(pages.map((p) => p.rows.length)).toEqual([5, 5, 2]);
      pages.forEach((p) => {
        expect(p.estimatedBodyHeightPx).toBeLessThanOrEqual(p.availableBodyHeightPx);
      });
    });

    it('renders HspStipendRegisterDocument with 5 rows/page, System Admin pm_trust authority logo, institution logo, top-right page pill, all 8 columns, and signatures on every page', () => {
      const apps = Array.from({ length: 18 }, (_, i) =>
        makeApplication(i + 1, {}, { classId: 'cls_6', class: 'Six', sectionId: 'sec_a', section: 'A' })
      );

      const html = renderToStaticMarkup(
        React.createElement(HspStipendRegisterDocument, {
          applications: apps,
          institution: {
            ...MOCK_INSTITUTION,
            logo: 'data:image/png;base64,INST_LOGO_DATA',
          },
          showUnmaskedNumbers: true,
          storeOverrides: {
            staff: MOCK_STAFF,
            classTeacherAssignments: MOCK_TEACHER_ASSIGNMENTS,
            managingCommittee: MOCK_MANAGING_COMMITTEE,
            managingCommitteesList: [MOCK_MANAGING_COMMITTEE],
            academicClasses: MOCK_CLASSES,
            academicSections: MOCK_SECTIONS,
            authorityLogos: [
              {
                id: 'auth_pm_trust',
                code: 'pm_trust',
                name: 'PMEAT',
                nameBn: 'প্রধানমন্ত্রীর শিক্ষা সহায়তা ট্রাস্ট',
                shortLabelBn: 'শিক্ষা সহায়তা ট্রাস্ট',
                usageModulesBn: 'উপবৃত্তি রেজিস্টার',
                logoDataUrl: 'data:image/png;base64,PMEAT_AUTHORITY_LOGO',
                isSystem: true,
              },
            ],
          },
          printDateIso: '2026-12-03',
        })
      );

      const pageMatches = html.match(/data-hsp-register-page="/g) || [];
      const headerMatches = html.match(/data-hsp-register-header="true"/g) || [];
      const sigMatches = html.match(/data-hsp-register-signatures="true"/g) || [];
      const pageCount = pageMatches.length;

      // 18 students -> strictly 4 pages (5, 5, 5, 3)
      expect(pageCount).toBe(4);
      expect(headerMatches.length).toBe(4);
      expect(sigMatches.length).toBe(4);

      // Exact A4 Landscape canvas width & height
      expect(html).toContain(`width:${HSP_REGISTER_PAGE_METRICS.pageWidthPx}px`);
      expect(html).toContain(`height:${HSP_REGISTER_PAGE_METRICS.pageHeightPx}px`);

      // Institution logo & System Admin pm_trust authority logo both rendered from DB state
      expect(html).toContain('data-register-institution-logo="true"');
      expect(html).toContain('data:image/png;base64,INST_LOGO_DATA');
      expect(html).toContain('data-authority-logo-code="pm_trust"');
      expect(html).toContain('data:image/png;base64,PMEAT_AUTHORITY_LOGO');

      // Top-right Bengali page pill format ("পাতা: ০৪ এর ০১" .. "পাতা: ০৪ এর ০৪")
      expect(html).toContain('পাতা: ০৪ এর ০১');
      expect(html).toContain('পাতা: ০৪ এর ০৪');

      // Exact 8 column headings & English DOB/ID formatting
      expect(html).toContain('পিতার নাম ও এনআইডি');
      expect(html).toContain('অভিভাবকের নাম (ইংরেজি)');
      expect(html).toContain('পেমেন্ট মাধ্যম, শাখা');
      expect(html).toContain('স্ট্যাটাস');
      expect(html).toContain('12 May 2013');

      // Committee signatures present with authoritative names (never expired member!)
      expect(html).toContain('জনাব আব্দুল করিম');
      expect(html).toContain('জনাব রফিকুল ইসলাম');
      expect(html).toContain('মোঃ শামসুল হক');
      expect(html).not.toContain('প্রাক্তন সদস্য');

      // Full unmasked NID & account numbers in English digits matching official register
      expect(html).toContain('01799000001');
      expect(html).toContain('19822691234000001');
    });
  });

  // =========================================================================
  // 3. STUDENT SELECTION & INTELLIGENT SEARCH TESTS
  // =========================================================================
  describe('3. Student Selection — Relational Father/Mother Display & Intelligent Search', () => {
    const stuSameNameA = makeStudent(1, {
      id: 'stu_dup_1',
      studentId: 'STD-1001',
      nameBn: 'আয়েশা আক্তার',
      name: 'Ayesha Akter',
      roll: '101',
      fatherNameBn: 'মোঃ করিম উদ্দিন',
      fatherName: 'Md. Karim Uddin',
      motherNameBn: 'মোসাঃ সালমা বেগম',
      motherName: 'Mst. Salma Begum',
    });

    const stuSameNameB = makeStudent(2, {
      id: 'stu_dup_2',
      studentId: 'STD-1002',
      nameBn: 'আয়েশা আক্তার',
      name: 'Ayesha Akter',
      roll: '102',
      fatherNameBn: '',
      fatherName: '',
      motherNameBn: '',
      motherName: '',
    });

    const stuMissingParents = makeStudent(3, {
      id: 'stu_missing_3',
      studentId: 'STD-1003',
      nameBn: 'তানভীর আহমেদ',
      name: 'Tanvir Ahmed',
      roll: '103',
      fatherNameBn: '',
      fatherName: '',
      motherNameBn: '',
      motherName: '',
    });

    const guardians: Guardian[] = [
      {
        id: 'g_father_2',
        name: 'Md. Rahim Mia',
        nameBn: 'মোঃ রহিম মিয়া',
        relation: 'Father',
        primaryContact: '01711112222',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'g_mother_2',
        name: 'Rehana Begum',
        nameBn: 'রেহানা বেগম',
        relation: 'Mother',
        primaryContact: '01711113333',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    const studentGuardians: StudentGuardian[] = [
      {
        id: 'sg_1',
        studentId: 'stu_dup_2',
        guardianId: 'g_father_2',
        relation: 'Father',
        isEmergencyContact: true,
        isPrimary: true,
      },
      {
        id: 'sg_2',
        studentId: 'stu_dup_2',
        guardianId: 'g_mother_2',
        relation: 'Mother',
        isEmergencyContact: false,
        isPrimary: false,
      },
    ];

    it('resolves Father and Mother names relationally in a single O(1) batch from Student and Guardian tables without placeholders', () => {
      const parentsMap = buildStudentParentsMap(
        [stuSameNameA, stuSameNameB, stuMissingParents],
        studentGuardians,
        guardians
      );

      // Direct from student master
      const p1 = parentsMap.get('stu_dup_1')!;
      expect(p1.fatherDisplay).toBe('মোঃ করিম উদ্দিন');
      expect(p1.motherDisplay).toBe('মোসাঃ সালমা বেগম');
      expect(p1.isFatherMissing).toBe(false);
      expect(p1.isMotherMissing).toBe(false);

      // Resolved relationally via student_guardians -> guardians
      const p2 = parentsMap.get('stu_dup_2')!;
      expect(p2.fatherDisplay).toBe('মোঃ রহিম মিয়া');
      expect(p2.motherDisplay).toBe('রেহানা বেগম');
      expect(p2.isFatherMissing).toBe(false);
      expect(p2.isMotherMissing).toBe(false);

      // Missing parents stay cleanly empty (ZERO placeholder strings like "Unknown" or "N/A")
      const p3 = parentsMap.get('stu_missing_3')!;
      expect(p3.fatherDisplay).toBe('');
      expect(p3.motherDisplay).toBe('');
      expect(p3.isFatherMissing).toBe(true);
      expect(p3.isMotherMissing).toBe(true);
    });

    it('distinguishes identical student names via father/mother search and supports BN/EN digits for roll & student ID', () => {
      const students = [stuSameNameA, stuSameNameB, stuMissingParents];
      const parentsMap = buildStudentParentsMap(students, studentGuardians, guardians);

      const search = (q: string) =>
        students
          .filter((s) => matchesStudentSelectionQuery(s, parentsMap.get(s.id), q))
          .map((s) => s.id);

      // Both students match shared name
      expect(search('আয়েশা')).toEqual(['stu_dup_1', 'stu_dup_2']);

      // Father's name disambiguates exact student
      expect(search('করিম উদ্দিন')).toEqual(['stu_dup_1']);
      expect(search('রহিম মিয়া')).toEqual(['stu_dup_2']);

      // Mother's name disambiguates exact student
      expect(search('সালমা')).toEqual(['stu_dup_1']);
      expect(search('রেহানা')).toEqual(['stu_dup_2']);

      // Combined student + father token query
      expect(search('আয়েশা রহিম')).toEqual(['stu_dup_2']);

      // Bengali and English roll normalization
      expect(normalizeStipendSearchText('১০২')).toBe('102');
      expect(search('১০২')).toEqual(['stu_dup_2']);
      expect(search('101')).toEqual(['stu_dup_1']);

      // Student ID search
      expect(search('STD-1003')).toEqual(['stu_missing_3']);
    });
  });

  // =========================================================================
  // 4. COMMITTEE MANAGEMENT TEACHER REPRESENTATIVE -> STIPEND INTEGRATION
  // =========================================================================
  describe('4. Committee Management Teacher Representative Resolution in Stipend', () => {
    it('promotes defaultManagingCommittee (status: none) to active when adding a Teacher Representative and resolves them immediately in Stipend', () => {
      // Simulate fresh institution state where defaultManagingCommittee has status: 'none' and id: ''
      useAppStore.setState({
        managingCommittee: { ...defaultManagingCommittee, members: [] },
        managingCommitteesList: [],
        subCommittees: [],
      });

      useAppStore.getState().addCommitteeMember({
        id: 'mcm_tr_01',
        name: 'MD. JAHANGIR ALAM',
        nameBn: 'মোঃ জাহাঙ্গীর আলম',
        role: 'teacher_representative',
        roleBn: 'শিক্ষক প্রতিনিধি',
        roleTitleBn: 'শিক্ষক প্রতিনিধি',
        roleTitleEn: 'Teacher Representative',
        gender: 'Male',
        status: 'active',
      });

      const stateAfter = useAppStore.getState();
      expect(stateAfter.managingCommittee.status).toBe('active');
      expect(stateAfter.managingCommittee.hasCommittee).toBe(true);
      expect(stateAfter.managingCommittee.id).toBeTruthy();

      const reps = resolveEligibleCommitteeRepresentatives({
        managingCommittee: stateAfter.managingCommittee,
        managingCommitteesList: stateAfter.managingCommitteesList,
        subCommittees: stateAfter.subCommittees,
      });

      expect(reps).toHaveLength(1);
      expect(reps[0].id).toBe('mcm_tr_01');
      expect(reps[0].nameBn).toBe('মোঃ জাহাঙ্গীর আলম');
      expect(reps[0].roleKey).toBe('teacher_representative');
    });

    it('resolves Teacher Representatives from legacy committees stuck in status: none while still excluding expired, dissolved, resigned, or executive members', () => {
      const reps = resolveEligibleCommitteeRepresentatives({
        referenceIsoDate: '2026-12-03',
        managingCommittee: {
          ...defaultManagingCommittee,
          status: 'none',
          members: [
            {
              id: 'tr_legacy_1',
              name: 'ANWAR HOSSAIN',
              nameBn: 'আনোয়ার হোসেন',
              role: 'teacher_representative',
              roleTitleBn: 'শিক্ষক প্রতিনিধি',
              // legacy record without explicit status
            } as any,
            {
              id: 'tr_female_2',
              name: 'NASRIN AKTER',
              nameBn: 'নাসরিন আক্তার',
              role: 'teacher_representative_female',
              roleTitleBn: 'শিক্ষক প্রতিনিধি (সংরক্ষিত মহিলা)',
              status: 'active',
            },
            {
              id: 'tr_resigned_3',
              name: 'RESIGNED TEACHER',
              nameBn: 'পদত্যাগী শিক্ষক',
              role: 'teacher_representative',
              roleTitleBn: 'শিক্ষক প্রতিনিধি',
              isResigned: true,
              status: 'resigned',
            },
            {
              id: 'pres_exec_4',
              name: 'PRESIDENT',
              nameBn: 'সভাপতি সাহেব',
              role: 'president',
              roleTitleBn: 'সভাপতি',
              status: 'active',
            },
          ],
        },
        managingCommitteesList: [
          {
            id: 'mc_dissolved',
            titleBn: 'বিলুপ্ত কমিটি',
            status: 'dissolved',
            members: [
              {
                id: 'tr_dissolved_5',
                name: 'OLD TEACHER',
                nameBn: 'পূর্বের শিক্ষক প্রতিনিধি',
                role: 'teacher_representative',
                roleTitleBn: 'শিক্ষক প্রতিনিধি',
                status: 'active',
              },
            ],
          } as any,
          {
            id: 'mc_expired_date',
            titleBn: 'মেয়াদোত্তীর্ণ কমিটি',
            status: 'active',
            endDate: '2025-12-31',
            members: [
              {
                id: 'tr_expired_6',
                name: 'EXPIRED TEACHER',
                nameBn: 'মেয়াদোত্তীর্ণ শিক্ষক প্রতিনিধি',
                role: 'teacher_representative',
                roleTitleBn: 'শিক্ষক প্রতিনিধি',
                status: 'active',
              },
            ],
          } as any,
        ],
      });

      expect(reps.map((r) => r.id)).toEqual(['tr_legacy_1', 'tr_female_2']);
      expect(reps.map((r) => r.nameBn)).toEqual(['আনোয়ার হোসেন', 'নাসরিন আক্তার']);
    });

    it('renders guardian mobile number from database in English format as the last row of Student Name column without altering other columns', () => {
      const appWithBnGuardianMobile = makeApplication(1, {
        studentId: 'stu_mob_1',
        selectedGuardian: {
          nameBn: 'মোঃ করিম উদ্দিন',
          nameEn: 'MD. KARIM UDDIN',
          nid: '19801234567890123',
          dob: '1980-01-01',
          mobile: '০১৭১২-৩৪৫৬৭৮',
        },
      });
      const appWithFallbackStudentMobile = makeApplication(2, {
        studentId: 'stu_mob_2',
        guardianSelection: 'mother',
        father: {
          nameBn: 'আব্দুর রহমান',
          nameEn: 'ABDUR RAHMAN',
          nid: '19801234567890124',
          dob: '1980-01-02',
          mobile: '',
        },
        mother: {
          nameBn: 'রহিমা বেগম',
          nameEn: 'RAHIMA BEGUM',
          nid: '19851234567890125',
          dob: '1985-05-05',
          mobile: '',
        },
        selectedGuardian: {
          nameBn: 'রহিমা বেগম',
          nameEn: 'RAHIMA BEGUM',
          nid: '19851234567890125',
          dob: '1985-05-05',
          mobile: '',
        },
      });

      const dbStudents: Student[] = [
        makeStudent(1, {
          id: 'stu_mob_1',
          guardianMobile: '01900000001',
        }),
        makeStudent(2, {
          id: 'stu_mob_2',
          motherMobile: '০১৮১১-৯৯৮৮৭৭',
          guardianMobile: '01811998877',
        }),
      ];

      const { groups } = resolveRegisterCommitteeGroups(
        [appWithBnGuardianMobile, appWithFallbackStudentMobile],
        {
          institution: MOCK_INSTITUTION,
          staff: MOCK_STAFF,
          classTeacherAssignments: MOCK_TEACHER_ASSIGNMENTS,
          managingCommittee: MOCK_MANAGING_COMMITTEE,
          academicClasses: MOCK_CLASSES,
          academicSections: MOCK_SECTIONS,
        }
      );

      const pages = paginateRegisterGroups(groups, {
        showUnmaskedNumbers: true,
        students: dbStudents,
      });

      expect(pages).toHaveLength(1);
      expect(pages[0].rows[0].guardianMobileEn).toBe('01712345678');
      expect(pages[0].rows[1].guardianMobileEn).toBe('01811998877');

      const html = renderToStaticMarkup(
        React.createElement(HspStipendRegisterDocument, {
          applications: [appWithBnGuardianMobile, appWithFallbackStudentMobile],
          institution: MOCK_INSTITUTION,
          showUnmaskedNumbers: true,
          precomputedPages: pages,
          storeOverrides: {
            students: dbStudents,
            staff: MOCK_STAFF,
            classTeacherAssignments: MOCK_TEACHER_ASSIGNMENTS,
            managingCommittee: MOCK_MANAGING_COMMITTEE,
            academicClasses: MOCK_CLASSES,
            academicSections: MOCK_SECTIONS,
          },
        })
      );

      // English digits present inside Student Name column, NOT Bengali digits for mobile
      expect(html).toContain('01712345678');
      expect(html).toContain('01811998877');
      expect(html).not.toContain('০১৭১২');
      expect(html).toContain('data-hsp-register-guardian-mobile="true"');
    });
  });
});
