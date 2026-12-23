global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} } as any;
import { describe, it, expect } from 'vitest';
import { 
  calculateExamOverviewStatistics, 
  isClassTen, 
  isAnnualExam, 
  getEffectiveExamIdForStudent 
} from '../utils/examOverviewCalculations';
import { Student, AcademicClass, AcademicGroup, AcademicSection, ExamTerm, GradingRule } from '../types';

describe('Internal Exam Overview Calculation Engine', () => {
  const mockClasses: AcademicClass[] = [
    { id: 'cls_6', name: 'Class 6', nameBn: '৬ষ্ঠ শ্রেণি', isDefault: false },
    { id: 'cls_9', name: 'Class 9', nameBn: '৯ম শ্রেণি', isDefault: false },
    { id: 'cls_10', name: 'Class 10', nameBn: '১০ম শ্রেণি', isDefault: false },
  ];

  const mockGroups: AcademicGroup[] = [
    { id: 'grp_gen', name: 'General', nameBn: 'সাধারণ' },
    { id: 'grp_sci', name: 'Science', nameBn: 'বিজ্ঞান' },
    { id: 'grp_hum', name: 'Humanities', nameBn: 'মানবিক' },
  ];

  const mockSections: AcademicSection[] = [
    { id: 'sec_a', name: 'A', nameBn: 'ক' },
  ];

  const mockExamTerms: ExamTerm[] = [
    { id: 'term_annual', name: 'Annual Examination', nameBn: 'বার্ষিক পরীক্ষা', year: '2026', status: 'ongoing' },
    { id: 'term_test', name: 'SSC Test Examination', nameBn: 'নির্বাচনী পরীক্ষা', year: '2026', status: 'completed' },
  ];

  const mockGradingRules: GradingRule[] = [
    { id: 'g_1', grade: 'A+', minMarks: 80, maxMarks: 100, gpa: 5.0, remarks: 'Outstanding' },
    { id: 'g_2', grade: 'A', minMarks: 70, maxMarks: 79.99, gpa: 4.0, remarks: 'Excellent' },
    { id: 'g_3', grade: 'A-', minMarks: 60, maxMarks: 69.99, gpa: 3.5, remarks: 'Very Good' },
    { id: 'g_4', grade: 'B', minMarks: 50, maxMarks: 59.99, gpa: 3.0, remarks: 'Good' },
    { id: 'g_5', grade: 'C', minMarks: 40, maxMarks: 49.99, gpa: 2.0, remarks: 'Satisfactory' },
    { id: 'g_6', grade: 'D', minMarks: 33, maxMarks: 39.99, gpa: 1.0, remarks: 'Pass' },
    { id: 'g_7', grade: 'F', minMarks: 0, maxMarks: 32.99, gpa: 0.0, remarks: 'Failed' },
  ];

  it('correctly identifies Class 10 and Annual Exam substitution rule', () => {
    expect(isClassTen('১০ম শ্রেণি')).toBe(true);
    expect(isClassTen('Class 10')).toBe(true);
    expect(isClassTen('৯ম শ্রেণি')).toBe(false);

    expect(isAnnualExam(mockExamTerms[0])).toBe(true);
    expect(isAnnualExam(mockExamTerms[1])).toBe(false);

    // If student is in Class 10 and exam is Annual Exam, effective exam resolves to SSC Test exam
    const effective = getEffectiveExamIdForStudent(
      '১০ম শ্রেণি',
      mockExamTerms[0],
      mockExamTerms,
      '2026'
    );
    expect(effective).toBe('term_test');
  });

  it('computes class and group breakdowns with female counts and totals', () => {
    const students: Student[] = [
      {
        id: 'st_1',
        studentId: 'ST-001',
        name: 'Rahim',
        gender: 'Male',
        class: 'Class 6',
        classId: 'cls_6',
        group: 'সাধারণ',
        groupId: 'grp_gen',
        session: '2026',
        roll: '1',
        dateOfBirth: '2012-01-01',
        fatherName: 'Karim',
        motherName: 'Rahima',
        village: 'Rampur',
        postOffice: 'Rampur',
        upazila: 'Sadar',
        district: 'Dhaka',
        passingYear: '2026',
        gpa: '5.00',
        registrationNo: '123456',
        board: 'Dhaka'
      },
      {
        id: 'st_2',
        studentId: 'ST-002',
        name: 'Fatima',
        gender: 'Female',
        class: 'Class 6',
        classId: 'cls_6',
        group: 'সাধারণ',
        groupId: 'grp_gen',
        session: '2026',
        roll: '2',
        dateOfBirth: '2012-02-02',
        fatherName: 'Karim',
        motherName: 'Rahima',
        village: 'Rampur',
        postOffice: 'Rampur',
        upazila: 'Sadar',
        district: 'Dhaka',
        passingYear: '2026',
        gpa: '5.00',
        registrationNo: '123457',
        board: 'Dhaka'
      }
    ];

    const result = calculateExamOverviewStatistics({
      selectedSession: '2026',
      selectedExamId: 'term_annual',
      students,
      academicClasses: mockClasses,
      academicGroups: mockGroups,
      academicSections: mockSections,
      examTerms: mockExamTerms,
      curriculumMappings: [],
      gradingRules: mockGradingRules,
      examResults: []
    });

    expect(result.grandTotal.totalStudents).toBe(2);
    expect(result.grandTotal.femaleStudents).toBe(1);
    expect(result.classes.length).toBeGreaterThan(0);

    const class6Stat = result.classes.find(r => r.classId === 'cls_6');
    expect(class6Stat).toBeDefined();
    expect(class6Stat?.groupRows[0]?.totalStudents).toBe(2);
    expect(class6Stat?.groupRows[0]?.femaleStudents).toBe(1);
  });

  it('correctly filters examinee count when student is marked absent in examineeSelections', () => {
    const students: Student[] = [
      {
        id: 'st_1',
        studentId: 'ST-001',
        name: 'Rahim',
        gender: 'Male',
        class: 'Class 6',
        classId: 'cls_6',
        group: 'সাধারণ',
        groupId: 'grp_gen',
        session: '2026',
        roll: '1',
        dateOfBirth: '2012-01-01',
        fatherName: 'Karim',
        motherName: 'Rahima',
        village: 'Rampur',
        postOffice: 'Rampur',
        upazila: 'Sadar',
        district: 'Dhaka',
        passingYear: '2026',
        gpa: '5.00',
        registrationNo: '123456',
        board: 'Dhaka'
      },
      {
        id: 'st_2',
        studentId: 'ST-002',
        name: 'Fatima',
        gender: 'Female',
        class: 'Class 6',
        classId: 'cls_6',
        group: 'সাধারণ',
        groupId: 'grp_gen',
        session: '2026',
        roll: '2',
        dateOfBirth: '2012-02-02',
        fatherName: 'Karim',
        motherName: 'Rahima',
        village: 'Rampur',
        postOffice: 'Rampur',
        upazila: 'Sadar',
        district: 'Dhaka',
        passingYear: '2026',
        gpa: '5.00',
        registrationNo: '123457',
        board: 'Dhaka'
      }
    ];

    const result = calculateExamOverviewStatistics({
      selectedSession: '2026',
      selectedExamId: 'term_annual',
      students,
      academicClasses: mockClasses,
      academicGroups: mockGroups,
      academicSections: mockSections,
      examTerms: mockExamTerms,
      curriculumMappings: [],
      gradingRules: mockGradingRules,
      examResults: [],
      examineeSelections: [
        {
          id: 'esr_term_annual_st_1',
          examId: 'term_annual',
          sessionId: '2026',
          classId: 'cls_6',
          studentId: 'st_1',
          studentRoll: '1',
          studentName: 'Rahim',
          status: 'present'
        },
        {
          id: 'esr_term_annual_st_2',
          examId: 'term_annual',
          sessionId: '2026',
          classId: 'cls_6',
          studentId: 'st_2',
          studentRoll: '2',
          studentName: 'Fatima',
          status: 'absent',
          reason: 'বকেয়া বেতন'
        }
      ]
    });

    // Both are enrolled
    expect(result.grandTotal.totalStudents).toBe(2);
    // Only Rahim (st_1) is examinee because Fatima (st_2) was marked absent
    expect(result.grandTotal.totalExaminees).toBe(1);
    expect(result.grandTotal.femaleExaminees).toBe(0);
  });
});
