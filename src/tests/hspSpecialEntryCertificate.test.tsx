import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Institution, StaffMember, Student } from '../types';
import {
  buildParentNidSyncPatch,
  buildStudentProfileSyncPatch,
  deriveHspSpecialEntryInfo,
  resolveHspApplicationFromSources,
} from '../pages/scholarships/hsp/hspDataResolver';
import {
  getRequiredEvidenceTypes,
  validateHspApplicationForFinalization,
} from '../pages/scholarships/hsp/hspValidation';
import {
  buildParentNidCertificateContent,
  HspParentNidCertificateDocument,
  resolveHeadOfInstitutionForCertificate,
} from '../pages/scholarships/components/HspParentNidCertificateDocument';
import { HspEvidenceAttachment, HspStipendApplication } from '../pages/scholarships/hsp/hspTypes';
import {
  buildHspFamilyContextPreset,
  HSP_SPECIAL_ENTRY_CIRCULAR,
} from '../pages/scholarships/hsp/hspFormDefinition';

const mockInstitution: Institution = {
  id: 'inst_test_123456',
  name: 'Adarsha High School',
  nameBn: 'আদর্শ উচ্চ বিদ্যালয়',
  address: 'Mirpur, Dhaka',
  addressBn: 'মিরপুর, ঢাকা-১২১৬',
  eiin: '123456',
  schoolCode: '1045',
  mpoCode: '2604051301',
  establishedYear: '1988',
  established: '1988',
  mobile: '01711000001',
  email: 'info@adarshahigh.edu.bd',
  upazilaBn: 'মিরপুর',
  districtBn: 'ঢাকা',
  divisionBn: 'ঢাকা',
  headmasterName: 'Dr. Rafiqul Islam',
  headmasterNameBn: 'ড. রফিকুল ইসলাম (ফলব্যাক)',
};

const mockStaff: StaffMember[] = [
  {
    id: 'staff_ht_1',
    name: 'Md. Abdul Hamid',
    nameBn: 'মোঃ আব্দুল হামিদ',
    designation: 'Head Teacher',
    designationId: 'des_head_teacher',
    designationBn: 'প্রধান শিক্ষক',
    status: 'active',
  } as StaffMember,
];

function makeBaseStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: 'stu_1',
    studentId: '2026001',
    name: 'Ayesha Akter',
    nameBn: 'আয়েশা আক্তার',
    passingYear: '',
    gpa: '',
    registrationNo: '',
    board: '',
    group: '',
    birthRegistrationNo: '20121234567890123',
    dateOfBirth: '2012-03-15',
    gender: 'Female',
    religion: 'ইসলাম',
    nationality: 'বাংলাদেশী',
    village: 'পল্লবী',
    villageBn: 'পল্লবী',
    postOffice: 'মিরপুর',
    upazila: 'মিরপুর',
    upazilaBn: 'মিরপুর',
    district: 'ঢাকা',
    districtBn: 'ঢাকা',
    division: 'ঢাকা',
    divisionBn: 'ঢাকা',
    union: 'ওয়ার্ড-০৫',
    unionBn: 'ওয়ার্ড-০৫',
    wardNo: '05',
    isAddressSame: true,
    fatherName: 'Md. Karim Uddin',
    fatherNameBn: 'মোঃ করিম উদ্দিন',
    fatherNid: '19801234567890123',
    fatherDob: '1980-01-10',
    fatherMobile: '01712345678',
    fatherProfession: 'ব্যবসা',
    motherName: 'Morium Begum',
    motherNameBn: 'মরিয়ম বেগম',
    motherNid: '19851234567890124',
    motherDob: '1985-05-20',
    motherMobile: '01812345678',
    motherProfession: 'গৃহিণী',
    session: '2026',
    year: '2026',
    admissionYear: '2026',
    class: '৬ষ্ঠ',
    section: 'ক',
    roll: '05',
    ...overrides,
  };
}

function makeCompleteValidFamilyAnswers(
  guardianSelection: 'father' | 'mother' | 'other',
  parentsAlive: 'both_alive' | 'only_mother' | 'only_father' | 'neither_alive' = 'both_alive'
) {
  const base = buildHspFamilyContextPreset('rural', { guardianSelection });
  return {
    ...base,
    q2_parentsAlive: parentsAlive,
  };
}

function makeCertEvidence(app: HspStipendApplication): HspEvidenceAttachment {
  return {
    id: 'ev_cert_1',
    applicationId: app.id,
    institutionId: app.institutionId,
    studentId: app.studentId,
    evidenceType: 'parent_nid_unavailable_cert',
    labelBn: 'পিতা/মাতার এনআইডি না থাকার প্রাতিষ্ঠানিক প্রত্যয়নপত্র',
    documentId: 'doc_cert_1',
    fileName: 'HSP_NID_Certificate_Ayesha.pdf',
    mimeType: 'application/pdf',
    byteSize: 42000,
    uploadedAt: new Date().toISOString(),
  };
}

describe('PMEAT HSP Special Entry & Parent NID Unavailability Certificate', () => {
  it('hydrates father NID unavailability from Student Enrollment and auto-selects Mother (Rule 02a)', () => {
    const student = makeBaseStudent({
      fatherNidStatus: 'unavailable',
      fatherNidUnavailableReason: 'abroad',
      fatherNid: '',
    });

    const { draft } = resolveHspApplicationFromSources({
      institution: mockInstitution,
      student,
      staff: mockStaff,
      deviceId: 'dev_test',
    });

    expect(draft.entryMode).toBe('special');
    expect(draft.father.nidStatus).toBe('unavailable');
    expect(draft.father.nidUnavailableReason).toBe('abroad');
    expect(draft.father.nid).toBe('');
    expect(draft.guardianSelection).toBe('mother');
    expect(draft.selectedGuardian.nid).toBe('19851234567890124');

    const special = deriveHspSpecialEntryInfo(draft.father, draft.mother);
    expect(special.isSpecialEntry).toBe(true);
    expect(special.circularRuleCode).toBe('02a');
  });

  it('infers unavailable+deceased automatically for legacy deceased parent without NID', () => {
    const student = makeBaseStudent({
      parentsStatus: 'পিতা মৃত',
      fatherNid: '',
      fatherNidStatus: undefined,
    });

    const { draft } = resolveHspApplicationFromSources({
      institution: mockInstitution,
      student,
      staff: mockStaff,
      deviceId: 'dev_test',
    });

    expect(draft.entryMode).toBe('special');
    expect(draft.father.nidStatus).toBe('unavailable');
    expect(draft.father.nidUnavailableReason).toBe('deceased');
    expect(draft.guardianSelection).toBe('mother');
  });

  it('syncs parent NID status & reason bidirectionally back to Student record and clears stale NID', () => {
    const student = makeBaseStudent({
      fatherNid: '19801234567890123',
      fatherNidStatus: 'available',
    });
    const { draft } = resolveHspApplicationFromSources({
      institution: mockInstitution,
      student,
      staff: mockStaff,
      deviceId: 'dev_test',
    });

    draft.father.nidStatus = 'unavailable';
    draft.father.nidUnavailableReason = 'divorced';
    draft.father.nid = '';

    const nidPatch = buildParentNidSyncPatch(draft, student);
    expect(nidPatch).toEqual({
      fatherNidStatus: 'unavailable',
      fatherNidUnavailableReason: 'divorced',
      fatherNid: '',
    });

    const fullPatch = buildStudentProfileSyncPatch(draft, student);
    expect(fullPatch.fatherNidStatus).toBe('unavailable');
    expect(fullPatch.fatherNidUnavailableReason).toBe('divorced');
    expect(fullPatch.fatherNid).toBe('');
  });

  it('enforces Rule 02a validation: requires reason, blocks NID-less father as guardian, requires certificate', () => {
    const student = makeBaseStudent({
      fatherNidStatus: 'unavailable',
      fatherNidUnavailableReason: '',
      fatherNid: '',
    });
    const { draft } = resolveHspApplicationFromSources({
      institution: mockInstitution,
      student,
      staff: mockStaff,
      deviceId: 'dev_test',
    });

    // Deliberately choose invalid NID-less father as guardian and omit reason & certificate
    draft.guardianSelection = 'father';
    draft.familyAnswers = makeCompleteValidFamilyAnswers('father', 'both_alive');
    draft.payment = {
      ...draft.payment,
      serviceType: 'general_banking',
      accountOwner: 'mother',
      bankName: 'সোনালী ব্যাংক পিএলসি',
      branchName: 'মিরপুর শাখা',
      accountHolderName: 'মরিয়ম বেগম',
      accountNumber: '1234567890123',
    };

    const reqEvidence = getRequiredEvidenceTypes(draft);
    expect(reqEvidence.some((e) => e.evidenceType === 'parent_nid_unavailable_cert')).toBe(true);

    const invalidRes = validateHspApplicationForFinalization(draft, []);
    expect(invalidRes.isValid).toBe(false);
    expect(invalidRes.errors.some((e) => e.fieldId === 'field-fatherNidUnavailableReason')).toBe(true);
    expect(invalidRes.errors.some((e) => e.fieldId === 'field-guardianSelection')).toBe(true);
    expect(invalidRes.errors.some((e) => e.fieldId === 'evidence-parent_nid_unavailable_cert')).toBe(true);

    // Fix: set reason, switch guardian to mother (who has NID), attach certificate
    draft.father.nidUnavailableReason = 'abroad';
    draft.guardianSelection = 'mother';
    draft.selectedGuardian = { ...draft.mother };
    draft.familyAnswers = makeCompleteValidFamilyAnswers('mother', 'both_alive');

    const validRes = validateHspApplicationForFinalization(draft, [makeCertEvidence(draft)]);
    expect(validRes.isValid).toBe(true);
    expect(validRes.errors).toHaveLength(0);
  });

  it('enforces Rule 02b validation: when both parents lack NID (even alive), allows other guardian + student school banking + certificate', () => {
    const student = makeBaseStudent({
      fatherNidStatus: 'unavailable',
      fatherNidUnavailableReason: 'abroad',
      fatherNid: '',
      motherNidStatus: 'unavailable',
      motherNidUnavailableReason: 'no_nid',
      motherNid: '',
      guardianRelation: 'আপন ভাই',
      guardianName: 'মোঃ রাশেদ উদ্দিন',
      guardianNameEn: 'Md. Rashed Uddin',
      guardianNid: '19991234567890125',
      guardianDob: '1999-02-10',
      guardianMobile: '01912345678',
      guardianProfession: 'চাকরি',
    });

    const { draft } = resolveHspApplicationFromSources({
      institution: mockInstitution,
      student,
      staff: mockStaff,
      deviceId: 'dev_test',
    });

    expect(draft.entryMode).toBe('special');
    expect(draft.guardianSelection).toBe('other');
    expect(draft.otherGuardianRelation).toBe('brother');

    draft.familyAnswers = makeCompleteValidFamilyAnswers('other', 'both_alive');
    draft.payment = {
      ...draft.payment,
      serviceType: 'school_banking',
      accountOwner: 'student',
      bankName: 'সোনালী ব্যাংক পিএলসি',
      branchName: 'মিরপুর শাখা',
      accountHolderName: 'আয়েশা আক্তার',
      accountNumber: '001234567890123',
    };

    // Without certificate -> fails only on certificate
    const missingCert = validateHspApplicationForFinalization(draft, []);
    expect(missingCert.isValid).toBe(false);
    expect(missingCert.errors.map((e) => e.fieldId)).toEqual([
      'evidence-parent_nid_unavailable_cert',
    ]);

    // With certificate -> 100% valid!
    const valid = validateHspApplicationForFinalization(draft, [makeCertEvidence(draft)]);
    expect(valid.isValid).toBe(true);
    expect(valid.errors).toHaveLength(0);
  });

  it('hydrates and bidirectionally syncs parent birth registration number when NID is unavailable', () => {
    const student = makeBaseStudent({
      fatherNidStatus: 'unavailable',
      fatherNidUnavailableReason: 'no_nid',
      fatherNid: '',
      fatherBirthRegistrationNo: '19801234567890001',
    });

    const { draft } = resolveHspApplicationFromSources({
      institution: mockInstitution,
      student,
      staff: mockStaff,
      deviceId: 'dev_test',
    });

    expect(draft.father.birthRegistrationNo).toBe('19801234567890001');

    draft.father.birthRegistrationNo = '19801234567890099';
    const patch = buildParentNidSyncPatch(draft, student);
    expect(patch.fatherBirthRegistrationNo).toBe('19801234567890099');
  });

  it('renders concise, authentic official Institutional Pad Certificate with zero AI-slop filler boxes', () => {
    const signatory = resolveHeadOfInstitutionForCertificate(mockInstitution, mockStaff);
    expect(signatory.nameBn).toBe('মোঃ আব্দুল হামিদ');
    expect(signatory.designationBn).toBe('প্রধান শিক্ষক');

    // Case 1: Father abroad with Birth Registration No (Rule 02a)
    const st1 = makeBaseStudent({
      fatherNidStatus: 'unavailable',
      fatherNidUnavailableReason: 'abroad',
      fatherNid: '',
      fatherBirthRegistrationNo: '19801234567890001',
    });
    const { draft: app1 } = resolveHspApplicationFromSources({
      institution: mockInstitution,
      student: st1,
      staff: mockStaff,
      deviceId: 'dev_test',
    });

    const content1 = buildParentNidCertificateContent(app1);
    expect(content1.ruleCode).toBe('02a');
    expect(content1.reasonAndRecommendationParagraphBn).toContain('প্রবাসে অবস্থানরত');
    expect(content1.reasonAndRecommendationParagraphBn).toContain('১৯৮০১২৩৪৫৬৭৮৯০০০১');
    expect(content1.reasonAndRecommendationParagraphBn).toContain('মরিয়ম বেগম');
    expect(content1.reasonAndRecommendationParagraphBn).toContain(
      HSP_SPECIAL_ENTRY_CIRCULAR.menuNameBn
    );

    const html = renderToStaticMarkup(
      <HspParentNidCertificateDocument
        application={app1}
        institution={mockInstitution}
        staff={mockStaff}
        memoNo="প্রত্যয়ন/১২৩৪৫৬/২০২৬/০৫"
        issueDateIso="2026-12-08"
      />
    );

    expect(html).toContain('আদর্শ উচ্চ বিদ্যালয়');
    expect(html).toContain('১২৩৪৫৬');
    expect(html).toContain('প্রত্যয়নপত্র');
    expect(html).toContain('মোঃ আব্দুল হামিদ');
    expect(html).toContain('প্রধান শিক্ষক');
    expect(html).toContain('আয়েশা আক্তার');
    expect(html).toContain('প্রত্যয়ন/১২৩৪৫৬/২০২৬/০৫');
    expect(html).toContain('০৮/১২/২০২৬');
    // Verify AI-slop clutter boxes/tables are completely removed
    expect(html).not.toContain('<table');
    expect(html).not.toContain('অফিসিয়াল ব্যবহারের জন্য');

    // Case 2: Both deceased (Rule 02b)
    const st2 = makeBaseStudent({
      fatherNidStatus: 'unavailable',
      fatherNidUnavailableReason: 'deceased',
      fatherNid: '',
      motherNidStatus: 'unavailable',
      motherNidUnavailableReason: 'deceased',
      motherNid: '',
      guardianRelation: 'দাদা',
      guardianName: 'হাজী আব্দুল করিম',
      guardianNid: '19501234567890123',
    });
    const { draft: app2 } = resolveHspApplicationFromSources({
      institution: mockInstitution,
      student: st2,
      staff: mockStaff,
      deviceId: 'dev_test',
    });
    const content2 = buildParentNidCertificateContent(app2);
    expect(content2.ruleCode).toBe('02b');
    expect(content2.reasonAndRecommendationParagraphBn).toContain('উভয়ই মৃত');
    expect(content2.reasonAndRecommendationParagraphBn).toContain('নিজ নামীয় স্কুল ব্যাংকিং');
  });
});

describe('Auth Login Fixes & Verified Password Reset', () => {
  it('supports case-insensitive username, Institution EIIN login, and verified EIIN+Mobile password reset', async () => {
    const { useAppStore } = await import('../store/useAppStore');
    const { useAuthStore } = await import('../store/useAuthStore');

    useAppStore.setState({
      institution: mockInstitution,
      staff: mockStaff,
    });

    await useAuthStore.getState().setOnboarded('admin', 'InitialStrongPass#2026');
    useAuthStore.getState().resetAuth();

    // Case-insensitive username login
    expect(await useAuthStore.getState().login('Admin', 'InitialStrongPass#2026')).toBe(true);
    useAuthStore.getState().resetAuth();

    // Institution EIIN login alias
    expect(await useAuthStore.getState().login('123456', 'InitialStrongPass#2026')).toBe(true);
    useAuthStore.getState().resetAuth();

    // Password reset rejects wrong EIIN
    const badEiin = await useAuthStore.getState().resetPasswordWithVerification({
      username: 'admin',
      eiin: '999999',
      mobile: '01711000001',
      newPassword: 'ResetStrongPass#2026',
    });
    expect(badEiin.success).toBe(false);

    // Password reset rejects wrong mobile
    const badMobile = await useAuthStore.getState().resetPasswordWithVerification({
      username: 'admin',
      eiin: '123456',
      mobile: '01999999999',
      newPassword: 'ResetStrongPass#2026',
    });
    expect(badMobile.success).toBe(false);

    // Password reset succeeds with valid Bengali-digit EIIN & registered mobile
    const okReset = await useAuthStore.getState().resetPasswordWithVerification({
      username: '',
      eiin: '১২৩৪৫৬',
      mobile: '০১৭১১০০০০০১',
      newPassword: 'ResetStrongPass#2026',
    });
    expect(okReset.success).toBe(true);
    expect(okReset.username).toBe('admin');

    // Old password fails, new password succeeds immediately
    expect(await useAuthStore.getState().login('admin', 'InitialStrongPass#2026')).toBe(false);
    expect(await useAuthStore.getState().login('admin', 'ResetStrongPass#2026')).toBe(true);
  });
});

describe('Parent Death Registration vs Birth Registration & Multiple Special Facilities', () => {
  it('hydrates, syncs, and renders Death Registration No for deceased parent and Birth Registration No for living/other parent', () => {
    const deceasedFatherStudent = makeBaseStudent({
      fatherNidStatus: 'unavailable',
      fatherNidUnavailableReason: 'deceased',
      fatherDeathRegistrationNo: '20219876543210123',
      fatherBirthRegistrationNo: '19801234567890123', // must NOT be shown when deceased
      motherNidStatus: 'unavailable',
      motherNidUnavailableReason: 'abroad',
      motherBirthRegistrationNo: '19851234567890124',
      motherDeathRegistrationNo: '20201111111111111', // must NOT be shown when living/abroad
    });

    const resolved = resolveHspApplicationFromSources({
      student: deceasedFatherStudent,
      institution: mockInstitution,
      deviceId: 'test_dev',
    });

    // Deceased father hydrates deathRegistrationNo only
    expect(resolved.draft.father.deathRegistrationNo).toBe('20219876543210123');
    expect(resolved.draft.father.birthRegistrationNo).toBe('');
    // Living (abroad) mother hydrates birthRegistrationNo only
    expect(resolved.draft.mother.birthRegistrationNo).toBe('19851234567890124');
    expect(resolved.draft.mother.deathRegistrationNo).toBe('');

    // Certificate cites মৃত্যু নিবন্ধন নং for deceased father and জন্ম নিবন্ধন নং for living mother
    const certContent = buildParentNidCertificateContent(resolved.draft);
    expect(certContent.reasonAndRecommendationParagraphBn).toContain('মৃত্যু নিবন্ধন নং: ২০২১৯৮৭৬৫৪৩২১০১২৩');
    expect(certContent.reasonAndRecommendationParagraphBn).not.toContain('১৯৮০১২৩৪৫৬৭৮৯০১২৩');
    expect(certContent.reasonAndRecommendationParagraphBn).toContain('জন্ম নিবন্ধন নং: ১৯৮৫১২৩৪৫৬৭৮৯০১২৪');
    expect(certContent.reasonAndRecommendationParagraphBn).not.toContain('২০২০১১১১১১১১১১১১১');

    // Sync patch back to student keeps death reg for deceased father & birth reg for abroad mother
    const syncPatch = buildParentNidSyncPatch(resolved.draft, makeBaseStudent());
    expect(syncPatch.fatherDeathRegistrationNo).toBe('20219876543210123');
    expect(syncPatch.fatherBirthRegistrationNo).toBeUndefined();
    expect(syncPatch.motherBirthRegistrationNo).toBe('19851234567890124');
    expect(syncPatch.motherDeathRegistrationNo).toBeUndefined();
  });

  it('supports multiple special facilities simultaneously and NEVER removes Revenue Scholarship when adding or deleting Government Stipend', async () => {
    const { useAppStore } = await import('../store/useAppStore');
    const { defaultMasterFacilities } = await import('../constants/masterLookups');
    const {
      addFacilityToStudent,
      getStudentFacilityIds,
      removeFacilityFromStudent,
      studentHasRevenueScholarshipFacility,
      studentHasStipendFacility,
    } = await import('../utils/specialFacilityUtils');
    const { linkStudentIds } = await import('../utils/academicRelations');

    const baseStu = makeBaseStudent({
      id: 'stu_multi_fac_1',
      studentId: '2026999',
      specialFacilityId: '',
      specialFacility: '',
      specialFacilityIds: [],
      specialFacilities: [],
    });

    useAppStore.setState({
      institution: mockInstitution,
      masterFacilities: defaultMasterFacilities,
      students: [baseStu],
      scholarships: [],
      hspStipends: [],
      otherScholarships: [],
    });

    // 1. Add Revenue Scholarship (রাজস্ব বৃত্তি)
    useAppStore.getState().addScholarship({
      id: 'schol_rev_1',
      studentId: baseStu.id,
      enrollmentYear: '2026',
      financialYear: '২০২৬-২০২৭',
      examType: 'SSC',
      scholarshipCategory: 'Merit',
      status: 'Submitted',
    } as any);

    let st = useAppStore.getState().students.find((s) => s.id === baseStu.id)!;
    expect(st.hasScholarship).toBe(true);
    expect(getStudentFacilityIds(st, defaultMasterFacilities)).toEqual(['fac_revenue_scholarship']);

    // 2. Add Government Stipend (সরকারি উপবৃত্তি) -> MUST NOT wipe Revenue Scholarship!
    useAppStore.getState().addHspStipend({
      id: 'hsp_leg_1',
      studentId: baseStu.id,
      status: 'Active',
    } as any);

    st = useAppStore.getState().students.find((s) => s.id === baseStu.id)!;
    expect(st.hasScholarship).toBe(true);
    expect(st.stipendEligible).toBe(true);
    expect(useAppStore.getState().scholarships).toHaveLength(1);
    expect(getStudentFacilityIds(st, defaultMasterFacilities)).toEqual([
      'fac_revenue_scholarship',
      'fac_stipend',
    ]);
    expect(studentHasRevenueScholarshipFacility(st, defaultMasterFacilities)).toBe(true);
    expect(studentHasStipendFacility(st, defaultMasterFacilities)).toBe(true);

    // 3. Also add Special Scholarship + Other Scholarship (4 simultaneous facilities!)
    const withSpecial = {
      ...st,
      ...addFacilityToStudent(st, 'fac_special_scholarship', defaultMasterFacilities, true),
    };
    const linked = linkStudentIds(withSpecial, {
      facilities: defaultMasterFacilities,
    });
    expect(linked.specialFacilityIds).toEqual([
      'fac_revenue_scholarship',
      'fac_stipend',
      'fac_special_scholarship',
    ]);

    useAppStore.setState({ students: [linked] });
    useAppStore.getState().addOtherScholarship({
      id: 'oth_1',
      studentId: baseStu.id,
      title: 'ট্রাস্ট মেধা বৃত্তি',
      provider: 'Trust',
      amount: 1000,
      frequency: 'Monthly',
      year: '2026',
      status: 'Active',
    });

    st = useAppStore.getState().students.find((s) => s.id === baseStu.id)!;
    expect(getStudentFacilityIds(st, defaultMasterFacilities)).toEqual([
      'fac_revenue_scholarship',
      'fac_stipend',
      'fac_special_scholarship',
      'fac_other_scholarship',
    ]);

    // 4. Remove Government Stipend -> Revenue, Special & Other Scholarships MUST stay intact!
    useAppStore.getState().deleteHspStipend('hsp_leg_1');
    st = useAppStore.getState().students.find((s) => s.id === baseStu.id)!;
    expect(st.stipendEligible).toBe(false);
    expect(st.hasScholarship).toBe(true);
    expect(useAppStore.getState().scholarships).toHaveLength(1);
    expect(getStudentFacilityIds(st, defaultMasterFacilities)).toEqual([
      'fac_revenue_scholarship',
      'fac_special_scholarship',
      'fac_other_scholarship',
    ]);

    // 5. Removing a single facility via helper leaves remaining facilities intact
    const afterRemoveSpecial = {
      ...st,
      ...removeFacilityFromStudent(st, 'fac_special_scholarship', defaultMasterFacilities, true),
    };
    expect(getStudentFacilityIds(afterRemoveSpecial, defaultMasterFacilities)).toEqual([
      'fac_revenue_scholarship',
      'fac_other_scholarship',
    ]);
  });

  it('recovers hashed credentials from IndexedDB auth vault even if localStorage is completely cleared after a computer restart', async () => {
    await import('fake-indexeddb/auto');
    const { useAppStore } = await import('../store/useAppStore');
    const { useAuthStore, getRememberedLoginUsername } = await import('../store/useAuthStore');

    // Provide in-memory localStorage mock to simulate browser localStorage wipe on reboot
    const storageMap = new Map<string, string>();
    const prevLocalStorage = (globalThis as any).localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        getItem: (k: string) => (storageMap.has(k) ? storageMap.get(k)! : null),
        setItem: (k: string, v: string) => storageMap.set(k, String(v)),
        removeItem: (k: string) => storageMap.delete(k),
        clear: () => storageMap.clear(),
        key: (i: number) => Array.from(storageMap.keys())[i] ?? null,
        get length() {
          return storageMap.size;
        },
      },
    });

    try {
      useAppStore.setState({
        institution: mockInstitution,
        staff: mockStaff,
      });

      const resetRes = await useAuthStore.getState().resetPasswordWithVerification({
        username: 'headmaster',
        eiin: '123456',
        mobile: '01711000001',
        newPassword: 'Vault-Reboot-Safe-2026!',
      });
      expect(resetRes.success).toBe(true);

      // Simulate computer reboot wiping localStorage and in-memory Zustand auth state
      storageMap.clear();
      useAuthStore.setState({
        isAuthenticated: false,
        sessionToken: null,
        currentUser: null,
        activeRole: null,
        users: [],
      });

      expect(globalThis.localStorage.getItem('localAdminAuth')).toBeNull();

      // Login MUST recover automatically from IndexedDB auth vault without needing another reset!
      const loginOk = await useAuthStore.getState().login('headmaster', 'Vault-Reboot-Safe-2026!', '123456');
      expect(loginOk).toBe(true);
      expect(getRememberedLoginUsername()).toBe('headmaster');

      // EIIN alias login also succeeds after localStorage wipe
      useAuthStore.setState({ isAuthenticated: false, currentUser: null, activeRole: null });
      const eiinOk = await useAuthStore.getState().login('123456', 'Vault-Reboot-Safe-2026!', '123456');
      expect(eiinOk).toBe(true);
    } finally {
      if (prevLocalStorage === undefined) {
        delete (globalThis as any).localStorage;
      } else {
        Object.defineProperty(globalThis, 'localStorage', {
          configurable: true,
          writable: true,
          value: prevLocalStorage,
        });
      }
    }
  });
});
