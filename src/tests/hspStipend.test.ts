import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore } from '../store/useAppStore';
import { HspStipendRecord, Student } from '../types';

describe('HSP PMEAT Stipend Module Characterization & Business Rules Tests', () => {
  beforeEach(() => {
    useAppStore.setState({
      students: [],
      hspStipends: [],
      otherScholarships: [],
      scholarships: [],
      staff: [],
    });
  });

  it('pre-fills student data and auto-sets stipend eligibility on student profile', () => {
    const student = {
      id: 'stud_hsp_1',
      studentId: 'STD2026101',
      name: 'Nusrat Jahan',
      nameBn: 'নুসরাত জাহান',
      fatherName: 'Rafiqul Islam',
      fatherNameBn: 'রফিকুল ইসলাম',
      motherName: 'Salma Begum',
      motherNameBn: 'সালমা বেগম',
      birthRegistrationNo: '20091234567890123',
      dateOfBirth: '2009-04-12',
      gender: 'Female',
      religion: 'ইসলাম',
      class: 'Six',
      classId: 'cls_six',
      roll: '05',
      session: '2026',
      fatherMobile: '01711223344',
      fatherNid: '1980123456789',
      status: 'Active',
      village: 'Gram',
      postOffice: 'Dak',
      upazila: 'Thana',
      district: 'Zila',
    } as Student;

    useAppStore.setState({ students: [student] });

    const hspRecord: HspStipendRecord = {
      id: 'hsp_rec_1',
      studentId: 'stud_hsp_1',
      sessionYear: '2026',
      classId: 'cls_six',
      className: 'Six',
      roll: '05',
      birthRegistrationNo: '20091234567890123',
      nameBn: 'নুসরাত জাহান',
      nameEn: 'NUSRAT JAHAN',
      gender: 'Female',
      dateOfBirth: '2009-04-12',
      nationality: 'বাংলাদেশী',
      religion: 'ইসলাম',
      guardianType: 'Mother',
      guardianNameBn: 'সালমা বেগম',
      guardianNameEn: 'SALMA BEGUM',
      guardianNid: '1985987654321',
      guardianMobile: '01711223344',
      beneficiaryAccountType: 'Mother',
      paymentChannel: 'MobileBanking',
      mfsProvider: 'bKash',
      mfsMobileNumber: '01711223344',
      mfsAccountHolderName: 'SALMA BEGUM',
      isNidValidated: true,
      committeeRecommendation: 'recommended',
      hspMisStatus: 'LocallyVerified',
    };

    useAppStore.getState().addHspStipend(hspRecord);

    const storedRecords = useAppStore.getState().hspStipends;
    expect(storedRecords).toHaveLength(1);
    expect(storedRecords[0].nameBn).toBe('নুসরাত জাহান');
    expect(storedRecords[0].mfsProvider).toBe('bKash');
    expect(storedRecords[0].isNidValidated).toBe(true);

    // Verify student model was automatically updated
    const updatedStudent = useAppStore.getState().students.find(s => s.id === 'stud_hsp_1');
    expect(updatedStudent?.stipendEligible).toBe(true);
    expect(updatedStudent?.isStipend).toBe(true);
  });

  it('resets student stipend flags when all stipend records for student are deleted', () => {
    const student = {
      id: 'stud_hsp_2',
      studentId: 'STD2026102',
      name: 'Rahim Mia',
      nameBn: 'রহিম মিয়া',
      stipendEligible: true,
      isStipend: true,
      status: 'Active',
      dateOfBirth: '2009-02-10',
      gender: 'Male',
      village: 'Gram',
      postOffice: 'Dak',
      upazila: 'Thana',
      district: 'Zila',
    } as Student;

    const hspRecord: HspStipendRecord = {
      id: 'hsp_rec_2',
      studentId: 'stud_hsp_2',
      sessionYear: '2026',
      classId: 'cls_six',
      birthRegistrationNo: '20091234567890124',
      nameBn: 'রহিম মিয়া',
      nameEn: 'RAHIM MIA',
      gender: 'Male',
      dateOfBirth: '2009-02-10',
      nationality: 'বাংলাদেশী',
      religion: 'ইসলাম',
      guardianType: 'Father',
      guardianNameBn: 'করিম মিয়া',
      guardianNameEn: 'KARIM MIA',
      guardianNid: '1975123456789',
      guardianMobile: '01811223344',
      beneficiaryAccountType: 'Father',
      paymentChannel: 'MobileBanking',
      mfsProvider: 'Nagad',
      mfsMobileNumber: '01811223344',
      isNidValidated: true,
      committeeRecommendation: 'recommended',
      hspMisStatus: 'LocallyVerified',
    };

    useAppStore.setState({
      students: [student],
      hspStipends: [hspRecord],
    });

    expect(useAppStore.getState().hspStipends).toHaveLength(1);

    // Delete the record
    useAppStore.getState().deleteHspStipend('hsp_rec_2');

    expect(useAppStore.getState().hspStipends).toHaveLength(0);

    // Student stipend flags should reset to false
    const afterDeleteStudent = useAppStore.getState().students.find(s => s.id === 'stud_hsp_2');
    expect(afterDeleteStudent?.stipendEligible).toBe(false);
    expect(afterDeleteStudent?.isStipend).toBe(false);
  });

  it('supports other internal and trust scholarship additions and updates', () => {
    useAppStore.getState().addOtherScholarship({
      id: 'oth_1',
      studentId: 'stud_001',
      title: 'দরিদ্র তহবিল বৃত্তি',
      provider: 'Institution',
      amount: 1000,
      frequency: 'Monthly',
      year: '2026',
      status: 'Active',
    });

    const list = useAppStore.getState().otherScholarships;
    expect(list).toHaveLength(1);
    expect(list[0].title).toBe('দরিদ্র তহবিল বৃত্তি');
    expect(list[0].amount).toBe(1000);

    useAppStore.getState().updateOtherScholarship('oth_1', { amount: 1200 });
    expect(useAppStore.getState().otherScholarships[0].amount).toBe(1200);

    useAppStore.getState().deleteOtherScholarship('oth_1');
    expect(useAppStore.getState().otherScholarships).toHaveLength(0);
  });
});
