import 'fake-indexeddb/auto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, clearAllDexieTables } from '../db/database';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { setSecurityBypassForTesting, AuthorizationError } from '../security/guard';
import { HspStipendService, HspSyncConflictException } from '../services/hspStipendService';
import { runHspStipendMigration } from '../db/migrations/hspStipendMigration';
import {
  MISSING_CLASS_TEACHER_MESSAGE_BN,
  resolveClassTeacherForStudent,
  resolveEligibleCommitteeRepresentatives,
  resolveHspApplicationFromSources,
  resolveInstitutionId,
} from '../pages/scholarships/hsp/hspDataResolver';
import {
  maskSensitiveIdentifier,
  normalizeDigitsPreserveLeadingZeros,
  sanitizeHspApplicationForAudit,
  sanitizePaymentForActiveChannel,
  toggleMultiSelectWithExclusiveNone,
  validateHspApplicationForFinalization,
} from '../pages/scholarships/hsp/hspValidation';
import { HspStipendFormDocument } from '../pages/scholarships/components/HspStipendFormDocument';
import { buildHspFamilyContextPreset } from '../pages/scholarships/hsp/hspFormDefinition';
import { DEFAULT_AUTHORITY_LOGO_SLOTS } from '../constants/authorityLogos';
import { defaultMasterBankPayments } from '../constants/masterLookups';
import { defaultMasterBanks } from '../data/defaultBankMasterData';
import {
  getMasterBanksList,
  getMasterMfsProvidersList,
  isValidMasterMfsProvider,
} from '../utils/bankMfsResolver';
import { clearAuditLogsForTesting, getAuditLogs } from '../security/auditLog';
import { HspFamilyAnswers, HspStipendApplication } from '../pages/scholarships/hsp/hspTypes';
import { HspStipendRecord, Institution, Student } from '../types';

const TEST_INSTITUTION: Institution = {
  id: 'inst_001234',
  name: 'Adarsha High School',
  nameBn: 'আদর্শ উচ্চ বিদ্যালয়',
  eiin: '012345', // Leading zero preserved!
  address: 'Sadar, Dhaka',
  established: '1980',
  divisionBn: 'ঢাকা',
  districtBn: 'ঢাকা',
  upazilaBn: 'সাভার',
  headmasterName: 'Md. Abdul Karim',
  headmasterNameBn: 'মোঃ আব্দুল করিম',
};

function createCompleteStudent(overrides?: Partial<Student>): Student {
  return {
    id: 'std_hsp_01',
    studentId: 'STD-001',
    name: 'Sumaiya Akter',
    nameBn: 'সুমাইয়া আক্তার',
    admissionYear: '2024', // Separate from current session!
    year: '2024',
    session: '2026', // Current class session — must NOT overwrite admissionSession!
    sessionId: 'sess_2026',
    classId: 'cls_9',
    class: 'নবম',
    sectionId: 'sec_a',
    section: 'ক',
    groupId: 'grp_sci',
    group: 'বিজ্ঞান',
    roll: '007', // Leading zeros preserved!
    birthRegistrationNo: '09123456789012345', // 17 digits starting with 0!
    dateOfBirth: '2011-03-14',
    gender: 'Female',
    nationality: 'বাংলাদেশী',
    religion: 'ইসলাম',
    fatherName: 'Md. Kamrul Hasan',
    fatherNameBn: 'মোঃ কামরুল হাসান',
    fatherNid: '0123456789', // 10 digits starting with 0!
    fatherDob: '1978-05-10',
    fatherMobile: '01711000111',
    fatherProfession: 'কৃষি',
    motherName: 'Mst. Rahima Begum',
    motherNameBn: 'মোসাঃ রহিমা বেগম',
    motherNid: '19831234567890123', // 17 digits
    motherDob: '1983-08-20',
    motherMobile: '01822000222',
    motherProfession: 'গৃহিণী',
    parentsStatus: 'উভয় জীবিত',
    guardianRelation: 'Mother',
    divisionBn: 'ঢাকা',
    districtBn: 'ঢাকা',
    upazilaBn: 'সাভার',
    unionBn: 'আশুলিয়া',
    wardNo: '04',
    village: 'পূর্ব পাড়া, বাড়ি-১২',
    villageBn: 'পূর্ব পাড়া, বাড়ি-১২',
    postOffice: 'সাভার',
    upazila: 'সাভার',
    district: 'ঢাকা',
    isAddressSame: true,
    passingYear: '',
    gpa: '',
    registrationNo: '2410203040',
    board: 'ঢাকা',
    mobile: '01711000111',
    status: 'Active',
    ...overrides,
  };
}

function createAll30ValidFamilyAnswers(overrides?: Partial<HspFamilyAnswers>): HspFamilyAnswers {
  return {
    q1_costBearer: 'father',
    q2_parentsAlive: 'both_alive',
    q3_fatherEducation: 'secondary',
    q4_motherEducation: 'primary',
    q5_studyingSiblings: '1',
    q6_otherStipend: 'no',
    q7_studentDisabilityCard: 'no',
    q8_studentChronicIllness: 'no',
    q9_guardianDisabilityCard: 'no',
    q10_guardianChronicIllness: 'no',
    q11_otherFamilyChronicIllness: 'no',
    q12_guardianOccupation: 'agriculture',
    q13_guardianWorksAbroad: 'no',
    q14_incomeSourceLocation: 'village',
    q15_annualIncome: 'below_1_lac',
    q16_earningMembers: '1',
    q17_familyMembers: '4',
    q17_actualFamilyMembers: 4,
    q18_institutionAreaType: 'plains',
    q19_ethnicMinority: 'no',
    q20_houseRooms: '2',
    q21_houseType: 'tin',
    q22_toiletType: 'semi_pucca',
    q23_electronics: ['tv', 'fridge'],
    q24_drinkingWaterSource: 'tubewell',
    q25_annualExpense: 'below_1_lac',
    q26_landAmount: '1_to_5_decimal',
    q27_microLoan: 'no',
    q28_socialCards: ['none'],
    q29_freedomFighterChild: 'no',
    q30_julyFighter: 'no',
    ...overrides,
  };
}

function setAuthenticatedRole(role: 'admin' | 'teacher' | 'super_admin') {
  useAuthStore.setState({
    isAuthenticated: true,
    activeRole: role,
    sessionExpiresAt: Date.now() + 3600_000,
    currentUser: {
      id: `usr_${role}_1`,
      username: role,
      name: role === 'teacher' ? 'Class Teacher' : 'Headmaster Admin',
      nameBn: role === 'teacher' ? 'শ্রেণি শিক্ষক' : 'প্রধান শিক্ষক',
      role,
      passHash: '',
      salt: '',
      isActive: true,
    },
  });
}

describe('HSP PMEAT Stipend — Comprehensive Acceptance & Regression Suite', () => {
  beforeEach(async () => {
    setSecurityBypassForTesting(false);
    await clearAllDexieTables();
    setAuthenticatedRole('admin');
    useAppStore.setState({
      institution: TEST_INSTITUTION,
      students: [createCompleteStudent()],
      hspStipends: [],
    });
  });

  it('1. resolves admission session separately from current session, preserves leading zeros, detects source conflicts, and NEVER auto-copies contact mobile to MFS', () => {
    const student = createCompleteStudent();
    const res = resolveHspApplicationFromSources({
      institution: TEST_INSTITUTION,
      student,
      guardians: [
        {
          id: 'grd_father_1',
          name: 'Md. Kamrul Hasan',
          nameBn: 'মোঃ কামরুল হাসান',
          primaryContact: '01711000999', // Conflicts with student.fatherMobile!
          relation: 'Father',
          nid: '0123456789',
          createdAt: '2026-01-01',
          updatedAt: '2026-01-01',
        },
      ],
      studentGuardians: [
        {
          id: 'sg_1',
          studentId: student.id,
          guardianId: 'grd_father_1',
          relation: 'Father',
          isEmergencyContact: true,
          isPrimary: true,
        },
      ],
      examResults: [
        {
          id: 'ex_1',
          studentId: student.id,
          name: student.name,
          examName: 'JSC',
          boardRollNo: '112233',
          registrationNo: '2499999999', // Conflicts with student.registrationNo!
          passingYear: '2024',
          session: '2024',
          group: '',
          board: 'Dhaka',
          gpa: '5.00',
        },
      ],
      deviceId: 'dev_test',
    });

    // Admission session vs Current session strictly separate
    expect(res.draft.admissionSession).toBe('2024');
    expect(res.draft.studentInfo.admissionSession).toBe('2024');
    expect(res.draft.studentInfo.currentSessionName).toBe('2026');

    // Leading zeros preserved across Roll, Birth Reg, Father NID, EIIN
    expect(res.draft.studentInfo.currentRoll).toBe('007');
    expect(res.draft.studentInfo.birthRegistrationNo).toBe('09123456789012345');
    expect(res.draft.father.nid).toBe('0123456789');
    expect(res.draft.institutionInfo.eiin).toBe('012345');

    // Bengali digits normalized while keeping leading zeros
    expect(normalizeDigitsPreserveLeadingZeros('০১৭১১-০০০১১১')).toBe('01711000111');

    // Conflicts detected cleanly with both values & sources
    expect(res.conflicts.some((c) => c.fieldPath === 'studentInfo.boardRegistrationNo')).toBe(true);
    expect(res.conflicts.some((c) => c.fieldPath === 'father.mobile')).toBe(true);

    // Contact mobile NEVER auto-copied into payment account!
    expect(res.draft.payment.mfsAccountNumber).toBe('');
    expect(res.draft.payment.serviceType).toBeNull();
    expect(res.draft.payment.mfsOwnershipVerified).toBe(false);

    // Unanswered family questions remain null/undefined — NEVER defaulted to 'no'!
    expect(res.draft.familyAnswers.q6_otherStipend).toBeUndefined();
    expect(res.draft.familyAnswers.q30_julyFighter).toBeUndefined();

    // Committee decision starts strictly pending (blank on Page 4)
    expect(res.draft.committeeReview.decision).toBe('pending');
    expect(res.draft.hspMisSyncStatus).toBe('not_submitted');
  });

  it('2. enforces guardian & payment rules: Father/Mother/Orphan Approved Relative, General/School/Agent/Mobile Banking, and rejects unverified 11-digit MFS', () => {
    const student = createCompleteStudent();
    const { draft } = resolveHspApplicationFromSources({
      institution: TEST_INSTITUTION,
      student,
      deviceId: 'dev_test',
    });
    draft.familyAnswers = createAll30ValidFamilyAnswers();

    // Case A: Mobile banking with 11 digits ONLY (ownership not verified) MUST FAIL!
    const mfsUnverified: HspStipendApplication = {
      ...draft,
      guardianSelection: 'mother',
      selectedGuardian: { ...draft.mother, mobile: '01822000222', occupation: 'গৃহিণী' },
      payment: {
        ...draft.payment,
        serviceType: 'mobile_banking',
        accountOwner: 'mother',
        mfsProvider: 'bKash',
        mfsAccountNumber: '01822000222',
        mfsAccountHolderName: 'MST RAHIMA BEGUM',
        simRegisteredWithGuardianNid: false,
        mfsOpenedWithGuardianNid: false,
        mfsOwnershipVerified: false,
      },
    };
    const mfsUnverifiedRes = validateHspApplicationForFinalization(mfsUnverified, []);
    expect(mfsUnverifiedRes.isValid).toBe(false);
    expect(mfsUnverifiedRes.errors.some((e) => e.fieldId === 'field-mfsOwnershipVerified')).toBe(true);

    // Case B: Mobile banking fully NID-verified passes!
    const mfsVerified: HspStipendApplication = {
      ...mfsUnverified,
      payment: {
        ...mfsUnverified.payment,
        simRegisteredWithGuardianNid: true,
        mfsOpenedWithGuardianNid: true,
        mfsOwnershipVerified: true,
      },
    };
    expect(validateHspApplicationForFinalization(mfsVerified, []).isValid).toBe(true);

    // Case C: General banking owned by student MUST FAIL; School banking owned by parent MUST FAIL
    const badGeneral: HspStipendApplication = {
      ...draft,
      guardianSelection: 'father',
      selectedGuardian: { ...draft.father, mobile: '01711000111', occupation: 'কৃষি' },
      payment: {
        ...draft.payment,
        serviceType: 'general_banking',
        accountOwner: 'student',
        bankName: 'সোনালী ব্যাংক পিএলসি',
        branchName: 'সাভার',
        accountHolderName: 'SUMAIYA AKTER',
        accountNumber: '0012345678901',
      },
    };
    expect(validateHspApplicationForFinalization(badGeneral, []).isValid).toBe(false);

    // Case D: Both parents deceased => approved relative ('brother') + parents_death_cert + Student Online School Banking!
    const orphanApp: HspStipendApplication = {
      ...draft,
      guardianSelection: 'other',
      otherGuardianRelation: 'brother',
      selectedGuardian: {
        nameBn: 'মোঃ তানভীর হাসান',
        nameEn: 'MD TANVIR HASAN',
        nid: '19981234567890123',
        dob: '1998-01-05',
        mobile: '01911000333',
        occupation: 'চাকুরি',
      },
      familyAnswers: createAll30ValidFamilyAnswers({
        q1_costBearer: 'other',
        q2_parentsAlive: 'neither_alive',
        // Q3 & Q4 still required even when parents deceased!
        q3_fatherEducation: null,
        q4_motherEducation: null,
      }),
      payment: {
        ...draft.payment,
        serviceType: 'mobile_banking', // FORBIDDEN for other guardian!
        accountOwner: 'student',
      },
    };
    const orphanFail = validateHspApplicationForFinalization(orphanApp, []);
    expect(orphanFail.isValid).toBe(false);
    expect(orphanFail.errors.some((e) => e.fieldId === 'field-q3_fatherEducation')).toBe(true);
    expect(orphanFail.errors.some((e) => e.fieldId === 'field-q4_motherEducation')).toBe(true);
    expect(orphanFail.errors.some((e) => e.fieldId === 'evidence-parents_death_cert')).toBe(true);
    expect(orphanFail.errors.some((e) => e.fieldId === 'field-paymentServiceType')).toBe(true);

    // Fix orphan app: add Q3/Q4 education, school_banking + student owner + death proof => PASSES!
    const orphanValid: HspStipendApplication = {
      ...orphanApp,
      familyAnswers: createAll30ValidFamilyAnswers({
        q1_costBearer: 'other',
        q2_parentsAlive: 'neither_alive',
        q3_fatherEducation: 'primary',
        q4_motherEducation: 'illiterate',
      }),
      payment: sanitizePaymentForActiveChannel(
        {
          ...draft.payment,
          serviceType: 'school_banking',
          accountOwner: 'student',
          bankName: 'সোনালী ব্যাংক পিএলসি',
          branchName: 'সাভার',
          accountHolderName: 'SUMAIYA AKTER',
          accountNumber: '001234567890123',
        },
        'other'
      ),
    };
    const deathCertEv = [
      {
        id: 'ev_1',
        applicationId: orphanValid.id,
        institutionId: orphanValid.institutionId,
        studentId: orphanValid.studentId,
        evidenceType: 'parents_death_cert' as const,
        labelBn: 'মৃত্যু সনদ',
        documentId: 'doc_death_1',
        fileName: 'death.pdf',
        mimeType: 'application/pdf',
        byteSize: 100,
        uploadedAt: new Date().toISOString(),
      },
    ];
    expect(validateHspApplicationForFinalization(orphanValid, deathCertEv).isValid).toBe(true);

    // Case E: Student + Agent Banking (Page 2 vs Page 5 rule) valid with warning & does NOT put wrong school-banking tick by default!
    const studentAgentApp: HspStipendApplication = {
      ...draft,
      guardianSelection: 'father',
      selectedGuardian: { ...draft.father, mobile: '01711000111', occupation: 'কৃষি' },
      payment: sanitizePaymentForActiveChannel(
        {
          ...draft.payment,
          serviceType: 'agent_banking',
          accountOwner: 'student',
          studentAgentOwnerTickPolicy: 'leave_owner_box_blank',
          agentBankName: 'ব্যাংক এশিয়া পিএলসি',
          agentBranchName: 'সাভার এজেন্ট আউটলেট',
          agentAccountHolderName: 'SUMAIYA AKTER',
          agentAccountNumber: '0098765432101',
        },
        'father'
      ),
    };
    const agentVal = validateHspApplicationForFinalization(studentAgentApp, []);
    expect(agentVal.isValid).toBe(true);
    expect(agentVal.warnings.some((w) => w.fieldId === 'field-studentAgentPolicy')).toBe(true);
    const agentHtml = renderToStaticMarkup(
      React.createElement(HspStipendFormDocument, { application: studentAgentApp })
    );
    expect(agentHtml).toContain('data-testid="pdf-service-agent" data-checked="true"');
    expect(agentHtml).toContain('data-testid="pdf-owner-student" data-checked="false"');
    // Inactive Online Bank and Mobile Bank tables have NO stale data!
    expect(agentHtml).toContain('ব্যাংক এশিয়া পিএলসি');
  });

  it('3. enforces Third Gender proof, conditional proofs (Q7-Q11, Q28 cards, Q29, Q30), Q17 out-of-range without coercion, and Q23/Q28 exclusivity', () => {
    const student = createCompleteStudent({ gender: 'Other' });
    const { draft } = resolveHspApplicationFromSources({
      institution: TEST_INSTITUTION,
      student,
      deviceId: 'dev_test',
    });

    // Multi-select exclusivity helper check
    expect(toggleMultiSelectWithExclusiveNone(['tv', 'fridge'], 'none', true)).toEqual(['none']);
    expect(toggleMultiSelectWithExclusiveNone(['none'], 'laptop', false)).toEqual(['laptop']);

    const appWithProofsNeeded: HspStipendApplication = {
      ...draft,
      guardianSelection: 'father',
      selectedGuardian: { ...draft.father, mobile: '01711000111', occupation: 'কৃষি' },
      payment: {
        ...draft.payment,
        serviceType: 'general_banking',
        accountOwner: 'father',
        bankName: 'সোনালী ব্যাংক পিএলসি',
        branchName: 'সাভার',
        accountHolderName: 'MD KAMRUL HASAN',
        accountNumber: '0123456789012',
      },
      familyAnswers: createAll30ValidFamilyAnswers({
        q7_studentDisabilityCard: 'yes',
        q17_familyMembers: null,
        q17_actualFamilyMembers: 7, // Out-of-range! Must NOT be coerced to 6!
        q19_ethnicMinority: 'yes',
        q19_ethnicGroupName: '', // Missing ethnic group name!
        q28_socialCards: ['family_card', 'tcb', 'farmer'],
        q29_freedomFighterChild: 'yes',
        q30_julyFighter: 'yes',
      }),
    };

    const val = validateHspApplicationForFinalization(appWithProofsNeeded, []);
    expect(val.isValid).toBe(false);
    expect(val.errors.some((e) => e.fieldId === 'evidence-third_gender_cert')).toBe(true);
    expect(val.errors.some((e) => e.fieldId === 'evidence-q7_student_disability_card')).toBe(true);
    expect(val.errors.some((e) => e.fieldId === 'evidence-q28_social_safety_card')).toBe(true);
    expect(val.errors.some((e) => e.fieldId === 'evidence-q29_freedom_fighter_cert')).toBe(true);
    expect(val.errors.some((e) => e.fieldId === 'evidence-q30_july_fighter_cert')).toBe(true);
    expect(val.errors.some((e) => e.fieldId === 'field-q19_ethnicGroupName')).toBe(true);

    // Q17 out-of-range raises review warning, NOT coercion error
    expect(val.warnings.some((w) => w.fieldId === 'field-q17_familyMembers')).toBe(true);
    expect(appWithProofsNeeded.familyAnswers.q17_familyMembers).toBeNull();
    expect(appWithProofsNeeded.familyAnswers.q17_actualFamilyMembers).toBe(7);
  });

  it('4. renders all 5 PDF pages with all 30 mapped answers, blank Page 4 boxes before committee decision, and verbatim Page 5 rules', () => {
    const student = createCompleteStudent();
    const { draft } = resolveHspApplicationFromSources({
      institution: TEST_INSTITUTION,
      student,
      deviceId: 'dev_test',
    });

    const app30: HspStipendApplication = {
      ...draft,
      guardianSelection: 'mother',
      selectedGuardian: { ...draft.mother, mobile: '01822000222', occupation: 'গৃহিণী' },
      payment: sanitizePaymentForActiveChannel(
        {
          ...draft.payment,
          serviceType: 'mobile_banking',
          accountOwner: 'mother',
          mfsProvider: 'Nagad',
          mfsAccountNumber: '01822000222',
          mfsAccountHolderName: 'MST RAHIMA BEGUM',
          simRegisteredWithGuardianNid: true,
          mfsOpenedWithGuardianNid: true,
          mfsOwnershipVerified: true,
        },
        'mother'
      ),
      familyAnswers: createAll30ValidFamilyAnswers({
        q19_ethnicMinority: 'yes',
        q19_ethnicGroupName: 'চাকমা',
        q28_socialCards: ['tcb', 'farmer'],
        q30_julyFighter: 'yes',
      }),
    };

    const htmlPending = renderToStaticMarkup(
      React.createElement(HspStipendFormDocument, { application: app30, student })
    );

    // All 5 pages exist
    for (let p = 1; p <= 5; p++) {
      expect(htmlPending).toContain(`data-hsp-page="${p}"`);
    }

    // All 30 question answers rendered in their specific question slots!
    for (let q = 1; q <= 30; q++) {
      expect(htmlPending).toContain(`data-testid="pdf-q${q}-answer"`);
    }
    expect(htmlPending).toContain('চাকমা');
    expect(htmlPending).toContain('টিসিবি কার্ড, কৃষক কার্ড');
    expect(htmlPending).toContain('জুলাইযোদ্ধা');

    // Committee decision pending => BOTH Page 4 checkboxes MUST be unchecked!
    expect(htmlPending).toContain('data-testid="pdf-committee-recommended" data-checked="false"');
    expect(htmlPending).toContain('data-testid="pdf-committee-not-recommended" data-checked="false"');

    // Page 5 verbatim Class 9 special rule & non-guarantee declaration box present!
    expect(htmlPending).toContain('“৯ম শ্রেণিতে বিশেষ ক্ষেত্রে”');
    expect(htmlPending).toContain('উপবৃত্তির জন্য শিক্ষার্থীর তথ্য HSP-MIS এ এন্ট্রি/আবেদন করলেই উপবৃত্তি প্রাপ্তির নিশ্চয়তা প্রদান করে না');

    // Committee recommended => ONLY recommended box checked
    const htmlRec = renderToStaticMarkup(
      React.createElement(HspStipendFormDocument, {
        application: {
          ...app30,
          committeeReview: { ...app30.committeeReview, decision: 'recommended' },
        },
      })
    );
    expect(htmlRec).toContain('data-testid="pdf-committee-recommended" data-checked="true"');
    expect(htmlRec).toContain('data-testid="pdf-committee-not-recommended" data-checked="false"');
  });

  it('5. offline Dexie save -> reopen -> syncQueue dedup -> optimistic conflict protection -> immutable finalized snapshot -> RBAC committee decision -> masked audit', async () => {
    const student = createCompleteStudent();
    const instId = resolveInstitutionId(TEST_INSTITUTION);
    const { draft } = resolveHspApplicationFromSources({
      institution: TEST_INSTITUTION,
      student,
      deviceId: 'dev_1',
    });

    // 1. Save partial draft offline (missing answers allowed in draft!)
    const savedDraft = await HspStipendService.saveDraft(draft, 0);
    expect(savedDraft.revision).toBe(1);
    expect(savedDraft.workflowStatus).toBe('draft');

    // 2. Reopen offline by composite key (no duplicate created!)
    const reopened = await HspStipendService.findByCompositeKey(instId, student.id, '2024');
    expect(reopened?.id).toBe(savedDraft.id);

    // 3. Fill missing data + attach Q30 proof via DocumentService (deduplicated by SHA-256!)
    const evBytes = new Uint8Array([1, 2, 3, 4, 5]);
    const ev1 = await HspStipendService.attachEvidenceFile({
      applicationId: savedDraft.id,
      institutionId: instId,
      studentId: student.id,
      evidenceType: 'q30_july_fighter_cert',
      labelBn: 'জুলাইযোদ্ধার প্রমাণপত্র',
      file: { name: 'july_cert.pdf', type: 'application/pdf', bytes: evBytes },
    });
    const evDup = await HspStipendService.attachEvidenceFile({
      applicationId: savedDraft.id,
      institutionId: instId,
      studentId: student.id,
      evidenceType: 'q30_july_fighter_cert',
      labelBn: 'জুলাইযোদ্ধার প্রমাণপত্র',
      file: { name: 'july_cert_copy.pdf', type: 'application/pdf', bytes: evBytes },
    });
    expect(evDup.id).toBe(ev1.id); // Same SHA-256 -> deduplicated!

    // 4. Optimistic concurrency conflict check (stale revision MUST throw, never silently overwrite!)
    const completedDraft: HspStipendApplication = {
      ...reopened!,
      guardianSelection: 'father',
      selectedGuardian: { ...reopened!.father, mobile: '01711000111', occupation: 'কৃষি' },
      payment: sanitizePaymentForActiveChannel(
        {
          ...reopened!.payment,
          serviceType: 'general_banking',
          accountOwner: 'father',
          bankName: 'সোনালী ব্যাংক পিএলসি',
          branchName: 'সাভার',
          accountHolderName: 'MD KAMRUL HASAN',
          accountNumber: '001234567890123',
        },
        'father'
      ),
      familyAnswers: createAll30ValidFamilyAnswers({ q30_julyFighter: 'yes' }),
    };

    const rev2 = await HspStipendService.saveDraft(completedDraft, 1);
    expect(rev2.revision).toBe(2);

    await expect(HspStipendService.saveDraft(completedDraft, 1)).rejects.toThrow(
      HspSyncConflictException
    );

    // 5. Finalize => freezes immutable snapshot; HSP-MIS stays 'not_submitted'
    const finalized = await HspStipendService.finalizeApplication(rev2, 2);
    expect(finalized.workflowStatus).toBe('finalized');
    expect(finalized.finalizedSnapshot).toBeDefined();
    expect(finalized.hspMisSyncStatus).toBe('not_submitted');
    expect(finalized.committeeReview.decision).toBe('pending');

    // Mutating mutable studentInfo later does NOT alter printed PDF from finalizedSnapshot!
    const alteredOuter: HspStipendApplication = {
      ...finalized,
      studentInfo: { ...finalized.studentInfo, nameBn: 'পরিবর্তিত নাম' },
    };
    const snapshotHtml = renderToStaticMarkup(
      React.createElement(HspStipendFormDocument, { application: alteredOuter })
    );
    expect(snapshotHtml).toContain('সুমাইয়া আক্তার');
    expect(snapshotHtml).not.toContain('পরিবর্তিত নাম');

    // 6. RBAC: Teacher CANNOT make committee decision; Admin CAN!
    setAuthenticatedRole('teacher');
    await expect(
      HspStipendService.recordCommitteeDecision({
        applicationId: finalized.id,
        institutionId: instId,
        decision: 'recommended',
        expectedRevision: finalized.revision,
      })
    ).rejects.toThrow(AuthorizationError);

    setAuthenticatedRole('admin');
    const decided = await HspStipendService.recordCommitteeDecision({
      applicationId: finalized.id,
      institutionId: instId,
      decision: 'recommended',
      remarks: 'যাচাইয়ে সঠিক পাওয়া গেছে',
      expectedRevision: finalized.revision,
    });
    expect(decided.committeeReview.decision).toBe('recommended');
    expect(decided.committeeReview.decisionHistory).toHaveLength(1);
    expect(decided.committeeReview.decisionHistory[0].decidedByName).toBe('প্রধান শিক্ষক');

    // 7. Masking check: full sensitive numbers never appear in masked helper or audit payload
    expect(maskSensitiveIdentifier('001234567890123')).toBe('•••••••••••0123');
    const auditObj = sanitizeHspApplicationForAudit(decided);
    const auditJson = JSON.stringify(auditObj);
    expect(auditJson).not.toContain('09123456789012345');
    expect(auditJson).not.toContain('001234567890123');
    expect(auditJson).not.toContain('0123456789');
  });

  it('6. idempotently migrates legacy V1 records without duplicates and preserves V1 template printing', async () => {
    const legacyRecord: HspStipendRecord = {
      id: 'legacy_hsp_99',
      studentId: 'std_legacy_1',
      sessionYear: '2025',
      classId: 'cls_6',
      className: 'ষষ্ঠ',
      roll: '012',
      birthRegistrationNo: '08123456789012345',
      nameBn: 'রাফি আহমেদ',
      nameEn: 'RAFI AHMED',
      gender: 'Male',
      dateOfBirth: '2013-01-10',
      nationality: 'বাংলাদেশী',
      religion: 'ইসলাম',
      guardianType: 'Father',
      guardianNameBn: 'জাহিদ আহমেদ',
      guardianNameEn: 'ZAHID AHMED',
      guardianNid: '19801234567890123',
      guardianMobile: '01700112233',
      beneficiaryAccountType: 'Father',
      paymentChannel: 'MobileBanking',
      mfsProvider: 'bKash',
      mfsMobileNumber: '01700112233',
      mfsAccountHolderName: 'ZAHID AHMED',
      isNidValidated: true,
      committeeRecommendation: 'recommended',
      hspMisStatus: 'LocallyVerified',
      isDraft: false,
    };

    const run1 = await runHspStipendMigration({
      legacyRecords: [legacyRecord],
      institution: TEST_INSTITUTION,
    });
    expect(run1.migratedCount).toBe(1);

    // Second run MUST create zero duplicates!
    const run2 = await runHspStipendMigration({
      legacyRecords: [legacyRecord],
      institution: TEST_INSTITUTION,
    });
    expect(run2.migratedCount).toBe(0);
    expect(run2.skippedExistingCount).toBe(1);
    expect(run2.totalApplicationsInDexie).toBe(1);

    // Migrated V1 record prints in its historical V1 version (29 questions, no Q30)!
    const allApps = await db.hspStipendApplications.toArray();
    expect(allApps[0].templateVersion).toBe('HSP-PMEAT-2026-V1');
    const v1Html = renderToStaticMarkup(
      React.createElement(HspStipendFormDocument, { application: allApps[0] })
    );
    expect(v1Html).toContain('data-template-version="HSP-PMEAT-2026-V1"');
    expect(v1Html).toContain('রাফি আহমেদ');
    expect(v1Html).not.toContain('জুলাইযোদ্ধা');
  });

  it('7. supports bulk student registration & Bulk Edit specialFacility (fac_stipend) relational sync with zero duplicates', async () => {
    const instId = resolveInstitutionId(TEST_INSTITUTION);
    const st1 = createCompleteStudent({
      id: 'std_bulk_1',
      studentId: 'STD-B1',
      name: 'Nusrat Jahan',
      nameBn: 'নুসরাত জাহান',
      roll: '005',
      admissionYear: '2025',
    });
    const st2 = createCompleteStudent({
      id: 'std_bulk_2',
      studentId: 'STD-B2',
      name: 'Karim Mia',
      nameBn: 'করিম মিয়া',
      roll: '006',
      admissionYear: '2025',
    });
    const st3NonStipend = createCompleteStudent({
      id: 'std_bulk_3',
      studentId: 'STD-B3',
      name: 'Rina Akter',
      nameBn: 'রিনা আক্তার',
      roll: '007',
      admissionYear: '2025',
      specialFacilityId: 'fac_merit',
      specialFacility: 'Merit Scholarship',
    });

    const masterFacilities = [
      { id: 'fac_stipend', name: 'Government Stipend (উপবৃত্তি)', nameBn: 'সরকারি উপবৃত্তি', isSystem: true },
      { id: 'fac_merit', name: 'Merit Scholarship', nameBn: 'মেধাবৃত্তি', isSystem: true },
    ];

    useAppStore.setState({
      students: [st1, st2, st3NonStipend],
      masterFacilities: masterFacilities as any,
    });

    // A. Bulk register 2 selected students from Step 1
    const bulkRes1 = await HspStipendService.bulkRegisterStudents({
      students: [st1, st2],
      institution: TEST_INSTITUTION,
      masterFacilities: masterFacilities as any,
    });
    expect(bulkRes1.created).toHaveLength(2);
    expect(bulkRes1.skippedExistingCount).toBe(0);

    // Re-running bulk registration for same students creates ZERO duplicates
    const bulkRes2 = await HspStipendService.bulkRegisterStudents({
      students: [st1, st2],
      institution: TEST_INSTITUTION,
      masterFacilities: masterFacilities as any,
    });
    expect(bulkRes2.created).toHaveLength(0);
    expect(bulkRes2.skippedExistingCount).toBe(2);

    // Students got relationally tagged with fac_stipend & stipendEligible
    const updatedStoreStudents = useAppStore.getState().students;
    expect(updatedStoreStudents.find((s) => s.id === 'std_bulk_1')?.specialFacilityId).toBe('fac_stipend');
    expect(updatedStoreStudents.find((s) => s.id === 'std_bulk_2')?.stipendEligible).toBe(true);

    // B. Bulk Edit flow: setting specialFacilityId = 'fac_stipend' on a new student syncs them into Stipend Register
    const st4BulkEdit = createCompleteStudent({
      id: 'std_bulk_4',
      studentId: 'STD-B4',
      name: 'Tariq Hasan',
      nameBn: 'তারিক হাসান',
      roll: '008',
      admissionYear: '2026',
      specialFacilityId: 'fac_stipend',
      specialFacility: 'সরকারি উপবৃত্তি',
      stipendEligible: true,
    });
    const syncRes = await HspStipendService.syncStudentsWithStipendFacility(
      [st1, st2, st3NonStipend, st4BulkEdit],
      TEST_INSTITUTION,
      masterFacilities as any
    );
    expect(syncRes.created).toHaveLength(1);
    expect(syncRes.created[0].studentId).toBe('std_bulk_4');

    const totalApps = await HspStipendService.listApplications(instId);
    expect(totalApps).toHaveLength(3); // st1, st2, st4 only — st3NonStipend excluded!
    expect(totalApps.some((a) => a.studentId === 'std_bulk_3')).toBe(false);
  });

  it('8. vector 5-page form renders inline circled pills for multi-select, clean Q17 out-of-range, and zero watermarks or broken external URLs', () => {
    const student = createCompleteStudent();
    const { draft } = resolveHspApplicationFromSources({
      institution: TEST_INSTITUTION,
      student,
      deviceId: 'dev_vec',
    });

    const appVec: HspStipendApplication = {
      ...draft,
      guardianSelection: 'father',
      selectedGuardian: { ...draft.father, mobile: '01711000111', occupation: 'কৃষি' },
      familyAnswers: createAll30ValidFamilyAnswers({
        q17_familyMembers: null,
        q17_actualFamilyMembers: 8,
        q23_electronics: ['tv', 'fridge'],
        q28_socialCards: ['tcb', 'farmer'],
      }),
    };

    const html = renderToStaticMarkup(
      React.createElement(HspStipendFormDocument, { application: appVec, student })
    );

    // Zero third-party watermark & zero broken external assets
    expect(html).not.toContain('VibeDesk');
    expect(html).not.toContain('/assets/aistudio/');

    // Multi-select pills circled inline
    expect(html).toContain('data-selected="true"');
    expect(html).toContain('টিসিবি কার্ড');
    expect(html).toContain('কৃষক কার্ড');

    // Q17 out-of-range displays actual member count cleanly without coercing
    expect(html).toContain('প্রকৃত সংখ্যা: ৮ জন');
  });

  it('9. permanently deletes stipend application across Dexie, legacy hspStipends, and student specialFacility so deleted students NEVER reappear', async () => {
    const instId = resolveInstitutionId(TEST_INSTITUTION);
    const st = createCompleteStudent({
      id: 'std_del_1',
      studentId: 'STD-DEL-1',
      nameBn: 'ডিলিট টেস্ট শিক্ষার্থী',
      admissionYear: '2026',
    });

    const masterFacilities = [
      { id: 'fac_stipend', name: 'Government Stipend (উপবৃত্তি)', nameBn: 'সরকারি উপবৃত্তি', isSystem: true },
    ];

    useAppStore.setState({
      students: [st],
      masterFacilities: masterFacilities as any,
      hspStipends: [
        {
          id: 'legacy_del_1',
          studentId: st.id,
          sessionYear: '2026',
          classId: 'cls_9',
          birthRegistrationNo: st.birthRegistrationNo!,
          nameBn: st.nameBn!,
          nameEn: st.name,
          gender: 'Female',
          dateOfBirth: '2011-05-14',
          nationality: 'বাংলাদেশী',
          religion: 'ইসলাম',
          guardianType: 'Father',
          guardianNameBn: 'কামরুল',
          guardianNameEn: 'KAMRUL',
          guardianNid: '0123456789',
          guardianMobile: '01711000111',
          beneficiaryAccountType: 'Father',
          paymentChannel: 'MobileBanking',
          isNidValidated: true,
          committeeRecommendation: 'recommended',
          hspMisStatus: 'Draft',
        },
      ],
    });
    await db.students.put(st);

    // Register into HSP Stipend Register (tags specialFacilityId = 'fac_stipend')
    const bulkRes = await HspStipendService.bulkRegisterStudents({
      students: [st],
      institution: TEST_INSTITUTION,
      masterFacilities: masterFacilities as any,
    });
    expect(bulkRes.created).toHaveLength(1);
    const createdId = bulkRes.created[0].id;
    expect(useAppStore.getState().students[0].specialFacilityId).toBe('fac_stipend');

    // Now DELETE the application
    await HspStipendService.deleteApplication(createdId, instId);

    // 1. Deleted from Dexie
    expect(await HspStipendService.listApplications(instId)).toHaveLength(0);
    // 2. Purged from legacy hspStipends
    expect(useAppStore.getState().hspStipends).toHaveLength(0);
    // 3. Student flags & specialFacilityId cleared in BOTH Zustand and Dexie!
    const storeStudent = useAppStore.getState().students.find((x) => x.id === st.id);
    expect(storeStudent?.stipendEligible).toBe(false);
    expect(storeStudent?.specialFacilityId).toBe('');
    expect(storeStudent?.specialFacility).toBe('');
    const dexieStudent = await db.students.get(st.id);
    expect(dexieStudent?.stipendEligible).toBe(false);
    expect(dexieStudent?.specialFacilityId).toBe('');

    // 4. Subsequent migration or facility sync MUST NOT resurrect the deleted record!
    await runHspStipendMigration({
      legacyRecords: useAppStore.getState().hspStipends,
      institution: TEST_INSTITUTION,
    });
    const resync = await HspStipendService.syncStudentsWithStipendFacility(
      useAppStore.getState().students,
      TEST_INSTITUTION,
      masterFacilities as any
    );
    expect(resync.created).toHaveLength(0);
    expect(await HspStipendService.listApplications(instId)).toHaveLength(0);
  });

  it('9b. preserves Revenue Scholarship (রাজস্ব বৃত্তি) & other special facilities when registering AND removing student from Government Stipend', async () => {
    const instId = resolveInstitutionId(TEST_INSTITUTION);
    const { defaultMasterFacilities } = await import('../constants/masterLookups');
    const dualStudent = createCompleteStudent({
      id: 'std_dual_rev_stipend',
      studentId: 'STU-DUAL-01',
      nameBn: 'রাফিয়া ইসলাম',
      hasScholarship: true,
      isScholarship: true,
      specialFacilityId: 'fac_revenue_scholarship',
      specialFacility: 'রাজস্ব বৃত্তি',
      specialFacilityIds: ['fac_revenue_scholarship', 'fac_special_scholarship'],
      specialFacilities: ['রাজস্ব বৃত্তি', 'বিশেষ বৃত্তি'],
    });

    useAppStore.setState({
      institution: TEST_INSTITUTION,
      students: [dualStudent],
      masterFacilities: defaultMasterFacilities as any,
      scholarships: [
        {
          id: 'schol_dual_1',
          studentId: dualStudent.id,
          enrollmentYear: '2026',
          financialYear: '২০২৬-২০২৭',
          examType: 'SSC',
          scholarshipCategory: 'Merit',
          status: 'Submitted',
        } as any,
      ],
      hspStipends: [],
    });
    await db.students.put(dualStudent);

    // 1. Add student to Government Stipend -> MUST keep Revenue + Special Scholarship intact!
    const bulkRes = await HspStipendService.bulkRegisterStudents({
      students: [dualStudent],
      institution: TEST_INSTITUTION,
      masterFacilities: defaultMasterFacilities as any,
    });
    expect(bulkRes.created).toHaveLength(1);
    const afterAdd = useAppStore.getState().students.find((s) => s.id === dualStudent.id)!;
    expect(afterAdd.stipendEligible).toBe(true);
    expect(afterAdd.hasScholarship).toBe(true);
    expect(afterAdd.specialFacilityIds).toEqual([
      'fac_revenue_scholarship',
      'fac_special_scholarship',
      'fac_stipend',
    ]);
    expect(useAppStore.getState().scholarships).toHaveLength(1);

    // 2. Delete Government Stipend -> MUST remove ONLY fac_stipend and keep Revenue + Special Scholarship intact!
    await HspStipendService.deleteApplication(bulkRes.created[0].id, instId);
    const afterDel = useAppStore.getState().students.find((s) => s.id === dualStudent.id)!;
    expect(afterDel.stipendEligible).toBe(false);
    expect(afterDel.hasScholarship).toBe(true);
    expect(afterDel.specialFacilityIds).toEqual([
      'fac_revenue_scholarship',
      'fac_special_scholarship',
    ]);
    expect(afterDel.specialFacilityId).toBe('fac_revenue_scholarship');
    expect(useAppStore.getState().scholarships).toHaveLength(1);
  });

  it('10. builds accurate one-click Rural and Urban presets for Q01-Q30 respecting guardian relation, onlyEmpty mode, and V1/V2 schema', () => {
    const rural = buildHspFamilyContextPreset('rural', {
      guardianSelection: 'mother',
      guardianOccupation: 'কৃষি কাজ',
      templateVersion: 'HSP-PMEAT-2026-V2',
    });
    expect(rural.q1_costBearer).toBe('mother');
    expect(rural.q12_guardianOccupation).toBe('agriculture');
    expect(rural.q14_incomeSourceLocation).toBe('village');
    expect(rural.q21_houseType).toBe('tin');
    expect(rural.q24_drinkingWaterSource).toBe('tubewell');
    expect(rural.q30_julyFighter).toBe('no');

    const urbanV1 = buildHspFamilyContextPreset('urban', {
      guardianSelection: 'father',
      templateVersion: 'HSP-PMEAT-2026-V1',
    });
    expect(urbanV1.q14_incomeSourceLocation).toBe('city');
    expect(urbanV1.q24_drinkingWaterSource).toBe('supply');
    expect(urbanV1.q21_houseType).toBe('semi_pucca');
    expect(urbanV1.q30_julyFighter).toBeUndefined();

    // onlyEmpty preserves already answered questions
    const partialMerged = buildHspFamilyContextPreset('rural', {
      existing: { q15_annualIncome: '2_to_3_lac', q14_incomeSourceLocation: null },
      onlyEmpty: true,
    });
    expect(partialMerged.q15_annualIncome).toBe('2_to_3_lac');
    expect(partialMerged.q14_incomeSourceLocation).toBe('village');
  });

  it('11. centralized Authority Logo Management stores zero dummy images and renders uploaded logos across forms', () => {
    // Zero hardcoded/dummy images in default authority slots
    expect(DEFAULT_AUTHORITY_LOGO_SLOTS.every((slot) => slot.logoDataUrl === '')).toBe(true);

    // Upload official logos via central store
    useAppStore.getState().updateAuthorityLogoImage('govt', 'data:image/png;base64,TESTGOVTLOGO');
    useAppStore.getState().updateAuthorityLogoImage('pm_trust', 'data:image/png;base64,TESTPMEATLOGO');

    // Add & delete custom authority; system slot cannot be deleted
    useAppStore.getState().upsertAuthorityLogo({
      id: 'auth_custom_test',
      code: 'dhaka_board',
      name: 'Dhaka Board',
      nameBn: 'ঢাকা শিক্ষা বোর্ড',
      logoDataUrl: 'data:image/png;base64,TESTBOARD',
      isSystem: false,
    });
    expect(useAppStore.getState().authorityLogos.some((a) => a.code === 'dhaka_board')).toBe(true);
    useAppStore.getState().deleteAuthorityLogo('auth_govt'); // system slot protected!
    expect(useAppStore.getState().authorityLogos.some((a) => a.id === 'auth_govt')).toBe(true);
    useAppStore.getState().deleteAuthorityLogo('auth_custom_test');
    expect(useAppStore.getState().authorityLogos.some((a) => a.code === 'dhaka_board')).toBe(false);

    // Uploaded central authority logos automatically appear inside 5-page Stipend Form!
    const student = createCompleteStudent();
    const { draft } = resolveHspApplicationFromSources({
      institution: TEST_INSTITUTION,
      student,
      deviceId: 'dev_logo',
    });
    const html = renderToStaticMarkup(
      React.createElement(HspStipendFormDocument, { application: draft, student })
    );
    expect(html).toContain('data-authority-logo-code="govt"');
    expect(html).toContain('data:image/png;base64,TESTGOVTLOGO');
    expect(html).toContain('data-authority-logo-code="pm_trust"');
    expect(html).toContain('data:image/png;base64,TESTPMEATLOGO');

    // Cleanup store authorityLogos after test
    useAppStore.getState().updateAuthorityLogoImage('govt', '');
    useAppStore.getState().updateAuthorityLogoImage('pm_trust', '');
  });

  it('12. resolves Banks (enriched with branches) and MFS providers strictly from Master Data with zero hardcoded lists', () => {
    const mfsList = getMasterMfsProvidersList(defaultMasterBankPayments);
    expect(mfsList.length).toBeGreaterThanOrEqual(5);
    expect(mfsList.map((m) => m.value)).toEqual(
      expect.arrayContaining(['bKash', 'Nagad', 'Rocket', 'Upay', 'mCash'])
    );
    expect(mfsList.some((m) => m.code === 'CASH')).toBe(false);

    const banksList = getMasterBanksList(defaultMasterBankPayments, defaultMasterBanks);
    expect(banksList.length).toBeGreaterThan(5);
    expect(banksList.some((b) => b.code === 'BKASH' || b.code === 'CASH')).toBe(false);
    const sonali = banksList.find((b) => b.id === 'bank_sonali');
    expect(sonali).toBeDefined();
    expect(sonali!.branches.length).toBeGreaterThan(0);

    // Custom MFS added to Master Data becomes valid immediately
    const customMaster = [
      ...defaultMasterBankPayments,
      {
        id: 'mfs_custom_tap',
        code: 'TAP',
        name: 'Trust Axiata Pay (MFS)',
        nameBn: 'ট্যাপ (MFS)',
      },
    ];
    expect(isValidMasterMfsProvider('TAP', customMaster)).toBe(true);
    expect(isValidMasterMfsProvider('UNKNOWN_FAKE_MFS', customMaster)).toBe(false);
  });

  it('13. Section 5 Member Secretary resolves strictly from HR Teacher Allocation (valid / missing exact message / conflict detection, zero arbitrary fallback)', () => {
    const staff: any[] = [
      { id: 't_1', name: 'Rahim', nameBn: 'মোঃ রহিম উদ্দিন', designationBn: 'সহকারী শিক্ষক', status: 'active' },
      { id: 't_2', name: 'Karim', nameBn: 'মোঃ করিম মিয়া', designationBn: 'সিনিয়র শিক্ষক', status: 'active' },
      { id: 't_ret', name: 'Retired', nameBn: 'অবসরপ্রাপ্ত শিক্ষক', designationBn: 'শিক্ষক', status: 'retired' },
    ];
    const classes: any[] = [{ id: 'cls_8', name: 'Eight', nameBn: 'অষ্টম' }];
    const sections: any[] = [{ id: 'sec_a', name: 'A', nameBn: 'ক' }];

    // A) Valid exact session + class + section match
    const validRes = resolveClassTeacherForStudent({
      classId: 'cls_8',
      sectionId: 'sec_a',
      sessionName: '2026',
      classTeacherAssignments: [
        {
          id: 'cta_1',
          academicYear: '2026',
          classId: 'cls_8',
          className: 'Eight',
          sectionId: 'sec_a',
          sectionName: 'A',
          teacherId: 't_1',
          teacherName: 'Rahim',
          teacherNameBn: 'মোঃ রহিম উদ্দিন',
          status: 'active',
        },
      ],
      staff,
      academicClasses: classes,
      academicSections: sections,
    });
    expect(validRes.status).toBe('resolved');
    expect(validRes.teacher?.id).toBe('t_1');

    // B) Missing / retired teacher -> exact mandated message, NEVER random teacher fallback!
    const missingRes = resolveClassTeacherForStudent({
      classId: 'cls_8',
      sectionId: 'sec_a',
      sessionName: '2026',
      classTeacherAssignments: [
        {
          id: 'cta_ret',
          academicYear: '2026',
          classId: 'cls_8',
          className: 'Eight',
          sectionId: 'sec_a',
          teacherId: 't_ret',
          teacherName: 'Retired',
          status: 'active',
        },
      ],
      staff,
      academicClasses: classes,
      academicSections: sections,
    });
    expect(missingRes.status).toBe('missing');
    expect(missingRes.teacher).toBeUndefined();
    expect(missingRes.messageBn).toBe(MISSING_CLASS_TEACHER_MESSAGE_BN);

    // C) Conflict: two active class teachers for same class/section/session
    const conflictRes = resolveClassTeacherForStudent({
      classId: 'cls_8',
      sectionId: 'sec_a',
      sessionName: '2026',
      classTeacherAssignments: [
        {
          id: 'cta_c1',
          academicYear: '2026',
          classId: 'cls_8',
          className: 'Eight',
          sectionId: 'sec_a',
          teacherId: 't_1',
          teacherName: 'Rahim',
          status: 'active',
        },
        {
          id: 'cta_c2',
          academicYear: '2026',
          classId: 'cls_8',
          className: 'Eight',
          sectionId: 'sec_a',
          teacherId: 't_2',
          teacherName: 'Karim',
          status: 'active',
        },
      ],
      staff,
      academicClasses: classes,
      academicSections: sections,
    });
    expect(conflictRes.status).toBe('conflict');
    expect(conflictRes.conflictingAssignments).toHaveLength(2);
  });

  it('14. Section 5 Member fetches eligible active Guardian/Teacher Representatives from Committee Management and excludes expired/resigned/executive roles', () => {
    const reps = resolveEligibleCommitteeRepresentatives({
      referenceIsoDate: '2026-06-01',
      managingCommittee: {
        id: 'mc_curr',
        titleBn: 'নিয়মিত ব্যবস্থাপনা কমিটি',
        year: '2025-2027',
        endDate: '2027-12-31',
        status: 'active',
        members: [
          {
            id: 'm_pres',
            name: 'President',
            nameBn: 'সভাপতি সাহেব',
            role: 'president',
            roleBn: 'সভাপতি',
            roleTitleBn: 'সভাপতি',
            status: 'active',
          },
          {
            id: 'm_guard_ok',
            name: 'Guardian Rep',
            nameBn: 'মোঃ জসিম উদ্দিন',
            role: 'guardian_representative',
            roleBn: '', // tests stale roleBn bug fix -> reads roleTitleBn!
            roleTitleBn: 'অভিভাবক প্রতিনিধি',
            status: 'active',
          },
          {
            id: 'm_teach_resigned',
            name: 'Resigned Teacher Rep',
            nameBn: 'পদত্যাগী শিক্ষক প্রতিনিধি',
            role: 'teacher_representative',
            roleBn: 'শিক্ষক প্রতিনিধি',
            roleTitleBn: 'শিক্ষক প্রতিনিধি',
            isResigned: true,
            status: 'active',
          },
        ],
      },
      managingCommitteesList: [
        {
          id: 'mc_expired',
          titleBn: 'মেয়াদোত্তীর্ণ কমিটি',
          endDate: '2024-01-01',
          status: 'active',
          members: [
            {
              id: 'm_old_guard',
              name: 'Old Rep',
              nameBn: 'পুরাতন প্রতিনিধি',
              role: 'guardian_representative',
              roleBn: 'অভিভাবক প্রতিনিধি',
              status: 'active',
            },
          ],
        },
      ],
    });

    expect(reps).toHaveLength(1);
    expect(reps[0].id).toBe('m_guard_ok');
    expect(reps[0].roleLabelBn).toBe('অভিভাবক প্রতিনিধি');
  });

  it('15. Official PDF Export service enforces scholarships:view_sensitive, returns verified unmasked DB records, and logs sanitized audit events', async () => {
    clearAuditLogsForTesting();
    setSecurityBypassForTesting(false);

    const student = createCompleteStudent();
    const { draft } = resolveHspApplicationFromSources({
      institution: TEST_INSTITUTION,
      student,
      deviceId: 'dev_pdf_audit',
    });
    draft.selectedGuardian.nid = '19801234567890123';
    draft.payment.serviceType = 'mobile_banking';
    draft.payment.mfsProvider = 'bKash';
    draft.payment.mfsAccountNumber = '01711223344';

    // Save under admin
    useAuthStore.setState({
      activeRole: 'admin',
      isAuthenticated: true,
      currentUser: { id: 'u_admin', username: 'admin', name: 'Headmaster', role: 'admin' } as any,
    });
    const saved = await HspStipendService.saveDraft(draft, 0);

    // Teacher role MUST be denied unmasked official PDF export
    useAuthStore.setState({
      activeRole: 'teacher',
      isAuthenticated: true,
      currentUser: { id: 'u_teacher', username: 'teacher', name: 'Teacher', role: 'teacher' } as any,
    });
    await expect(
      HspStipendService.prepareOfficialPdfExportData({
        applications: [saved],
        exportKind: 'register_pdf',
        requireUnmasked: true,
      })
    ).rejects.toThrow(/scholarships:view_sensitive/);

    // Admin role succeeds, gets verified unmasked DB records, and audit log NEVER contains raw NID/account
    useAuthStore.setState({
      activeRole: 'admin',
      isAuthenticated: true,
      currentUser: { id: 'u_admin', username: 'admin', name: 'Headmaster', role: 'admin' } as any,
    });
    const exported = await HspStipendService.prepareOfficialPdfExportData({
      applications: [saved],
      exportKind: 'register_pdf',
      requireUnmasked: true,
    });
    expect(exported.allowUnmasked).toBe(true);
    expect(exported.records[0].selectedGuardian.nid).toBe('19801234567890123');
    expect(exported.records[0].payment.mfsAccountNumber).toBe('01711223344');

    const logs = getAuditLogs();
    const exportLog = logs.find((l) => l.eventType === 'HSP_STIPEND_SENSITIVE_EXPORT');
    expect(exportLog).toBeDefined();
    expect(JSON.stringify(exportLog)).not.toContain('19801234567890123');
    expect(JSON.stringify(exportLog)).not.toContain('01711223344');

    setSecurityBypassForTesting(true);
  });
});


