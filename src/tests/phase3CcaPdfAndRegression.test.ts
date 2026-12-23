import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, clearAllDexieTables } from '../db/database';
import { ccaService } from '../services/ccaService';
import { useAuthStore } from '../store/useAuthStore';
import {
  generateAnnualCcaPlanPdf,
  generateCertificatesPdf,
  generateClubMemberRegisterPdf,
  generateDailyAssemblyLogBookPdf,
  generateEventParticipantCallSheetPdf,
  generateFinalResultPrizeRegisterPdf,
  generateJudgeEvaluationSheetPdf,
  generateStudentCcaProfilePdf,
  sanitizePdfFilename,
  segmentBengaliGraphemes,
  shapeBengaliText,
} from '../utils/ccaPdfGenerator';
import { Institution, StaffMember, Student, StudentEnrollmentRecord } from '../types';

const TEST_INSTITUTION: Partial<Institution> = {
  name: 'Biddalok Model High School',
  nameBn: 'বিদ্যালোক মডেল উচ্চ বিদ্যালয়',
  eiin: '108245',
  mpoCode: '2604121301',
  address: 'Mirpur, Dhaka',
  addressBn: 'মিরপুর, ঢাকা-১২১৬',
  mobile: '01711000000',
  headmasterNameBn: 'ড. মুহাম্মদ শহীদুল্লাহ',
};

const TEST_STAFF: StaffMember[] = [
  {
    id: 'stf-hm-1',
    customStaffId: 'T-001',
    name: 'Dr. Muhammad Shahidullah',
    nameBn: 'ড. মুহাম্মদ শহীদুল্লাহ',
    designationId: 'des_head_teacher',
    designation: 'Head Teacher',
    designationBn: 'প্রধান শিক্ষক',
    staffType: 'teaching',
    department: 'Administration',
    joiningDate: '2015-01-01',
    mobile: '01711000001',
    email: 'hm@biddalok.edu.bd',
    gender: 'Male',
    religion: 'Islam',
    bloodGroup: 'A+',
    basicSalary: 50000,
    status: 'active',
  },
  {
    id: 'stf-conv-1',
    customStaffId: 'T-002',
    name: 'Kamrul Hasan',
    nameBn: 'কামরুল হাসান',
    designation: 'Senior Teacher',
    designationBn: 'সিনিয়র শিক্ষক (শারীরিক শিক্ষা)',
    staffType: 'teaching',
    department: 'Sports',
    joiningDate: '2018-03-01',
    mobile: '01711000002',
    email: 'kamrul@biddalok.edu.bd',
    gender: 'Male',
    religion: 'Islam',
    bloodGroup: 'B+',
    basicSalary: 35000,
    status: 'active',
  },
  {
    id: 'stf-judge-1',
    customStaffId: 'T-003',
    name: 'Farhana Yasmin',
    nameBn: 'ফারহানা ইয়াসমিন',
    designation: 'Assistant Teacher',
    designationBn: 'সহকারী শিক্ষক (বাংলা)',
    staffType: 'teaching',
    department: 'Bangla',
    joiningDate: '2019-06-01',
    mobile: '01711000003',
    email: 'farhana@biddalok.edu.bd',
    gender: 'Female',
    religion: 'Islam',
    bloodGroup: 'O+',
    basicSalary: 30000,
    status: 'active',
  },
];

function decodePdfHeader(bytes: Uint8Array): string {
  return new TextDecoder('latin1').decode(bytes.slice(0, 16));
}

function decodePdfAsciiSample(bytes: Uint8Array): string {
  return new TextDecoder('latin1').decode(bytes);
}

describe('Phase 3: Direct Native Bengali PDF Engine & End-to-End CCAM Regression', () => {
  beforeEach(async () => {
    await clearAllDexieTables();

    useAuthStore.setState({
      isAuthenticated: true,
      activeRole: 'admin',
      currentUser: {
        id: 'user-admin-1',
        username: 'admin',
        name: 'System Admin',
        role: 'admin',
        passHash: 'hash',
        salt: 'salt',
        isActive: true,
      },
    });

    await db.sessions.bulkPut([
      { id: 'session-2026', name: '2026', nameBn: '২০২৬', isDefault: true },
      { id: 'session-2027', name: '2027', nameBn: '২০২৭', isDefault: false },
    ]);

    await db.classes.bulkPut([
      { id: 'cls-7', name: 'Class 7', nameBn: 'সপ্তম শ্রেণি', isDefault: true },
      { id: 'cls-8', name: 'Class 8', nameBn: 'অষ্টম শ্রেণি', isDefault: false },
    ]);

    await db.sections.bulkPut([
      { id: 'sec-a', classId: 'cls-7', name: 'A', nameBn: 'ক শাখা' },
      { id: 'sec-b', classId: 'cls-8', name: 'B', nameBn: 'খ শাখা' },
    ]);

    await db.staff.bulkPut(TEST_STAFF);

    const students: Student[] = [
      {
        id: 'stu-1',
        studentId: '2026001',
        name: 'Nusrat Jahan',
        nameBn: 'নুসরাত জাহান তৃষ্ণা',
        roll: '01',
        class: 'Class 7',
        classId: 'cls-7',
        group: 'General',
        section: 'A',
        sectionId: 'sec-a',
        session: '2026',
        sessionId: 'session-2026',
        gender: 'Female',
        religion: 'Islam',
        dateOfBirth: '2013-04-12',
        bloodGroup: 'B+',
        fatherName: 'Abdul Karim',
        motherName: 'Rahima Begum',
        mobile: '01811111111',
        village: 'Mirpur',
        postOffice: 'Mirpur',
        upazila: 'Mirpur',
        district: 'Dhaka',
        passingYear: '2026',
        gpa: '5.00',
        registrationNo: 'REG-2026001',
        board: 'Dhaka',
        status: 'active',
      },
      {
        id: 'stu-2',
        studentId: '2026002',
        name: 'Tanvir Ahmed',
        nameBn: 'তানভীর আহমেদ শ্রাবণ',
        roll: '02',
        class: 'Class 7',
        classId: 'cls-7',
        group: 'General',
        section: 'A',
        sectionId: 'sec-a',
        session: '2026',
        sessionId: 'session-2026',
        gender: 'Male',
        religion: 'Islam',
        dateOfBirth: '2013-08-19',
        bloodGroup: 'O+',
        fatherName: 'Rafiqul Islam',
        motherName: 'Salma Khatun',
        mobile: '01822222222',
        village: 'Mirpur',
        postOffice: 'Mirpur',
        upazila: 'Mirpur',
        district: 'Dhaka',
        passingYear: '2026',
        gpa: '5.00',
        registrationNo: 'REG-2026002',
        board: 'Dhaka',
        status: 'active',
      },
    ];

    await db.students.bulkPut(students);

    const nowIso = new Date().toISOString();
    const enrollments: StudentEnrollmentRecord[] = [
      {
        id: 'enr-2026-stu-1',
        studentId: 'stu-1',
        sessionId: 'session-2026',
        classId: 'cls-7',
        sectionId: 'sec-a',
        roll: '01',
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'enr-2026-stu-2',
        studentId: 'stu-2',
        sessionId: 'session-2026',
        classId: 'cls-7',
        sectionId: 'sec-a',
        roll: '02',
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ];
    await db.enrollments.bulkPut(enrollments);

    await ccaService.ensureInitialized('session-2026');
  });

  it('1. shapes Bengali complex conjuncts (যুক্তবর্ণ), two-part vowel signs, nukta letters (য়/ড়/ঢ়), and grapheme clusters intact', () => {
    // Decomposed two-part vowel signs \u09C7\u09BE (ো) and \u09C7\u09D7 (ৌ) + nukta য়
    const decomposed = 'সহ-পাঠক্রমিক ক\u09C7\u09BEষ ও গ\u09C7\u09D7রবময় বিজ্ঞান চর্চা';
    const shaped = shapeBengaliText(decomposed);
    expect(shaped).toContain('কোষ');
    expect(shaped).toContain('গৌরবময়');

    // Complex conjuncts segmentation (ক্ষ, তৃ, শ্র)
    const clusters = segmentBengaliGraphemes('তৃষ্ণা');
    expect(clusters.length).toBeGreaterThanOrEqual(2);
    expect(clusters.join('')).toBe('তৃষ্ণা');

    // Filename sanitization
    expect(sanitizePdfFilename('বার্ষিক কর্মপরিকল্পনা: ২০২৬/২৭*')).toBe(
      'বার্ষিক_কর্মপরিকল্পনা_২০২৬_২৭.pdf'
    );
  });

  it('2. generates all 7 required native Bengali PDF documents with embedded font and relational accuracy', async () => {
    // 1. Create a Club from suggested template and enroll members
    const scienceClub = await ccaService.createSuggestedClubFromTemplate(
      'CLUB-SCI',
      'stf-conv-1',
      'stf-judge-1'
    );

    await ccaService.enrollClubMembersBulk({
      clubId: scienceClub.id,
      sessionId: 'session-2026',
      studentIds: ['stu-1', 'stu-2'],
      designation: 'president',
      designationBn: 'সভাপতি',
      joinDate: '2026-01-15',
    });

    const groups = await ccaService.getCompetitionGroups('session-2026');
    const groupKa = groups[0];

    // Configure groupKa to allow cls-7
    await ccaService.saveCompetitionGroup({
      ...groupKa,
      allowedClassIds: ['cls-7'],
    });

    const event = await ccaService.saveEventCalendar({
      sessionId: 'session-2026',
      titleBn: 'বার্ষিক ক্রীড়া ও সাংস্কৃতিক প্রতিযোগিতা ২০২৬',
      eventType: 'ANNUAL_SPORTS',
      startDate: '2026-02-10',
      endDate: '2026-02-12',
      venue: 'বিদ্যালয় কেন্দ্রীয় মাঠ',
      convenerTeacherId: 'stf-conv-1',
      chestNoPrefix: '26',
      lifecycleState: 'REGISTRATION_OPEN',
    });

    const masterItems = await ccaService.getMasterItems();
    const recitationItem =
      masterItems.find((i) => i.id === 'cca_cu_02') || masterItems[0];

    const eventItemCfg = await ccaService.attachActivityToEvent({
      eventId: event.id,
      itemId: recitationItem.id,
      competitionGroupId: groupKa.id,
      scoringMethod: 'JUDGE_AVERAGE',
      maxScore: 100,
      allowTies: false,
    });

    // Register individual participants
    const bulkResult = await ccaService.registerParticipantsBulk({
      eventId: event.id,
      eventItemId: eventItemCfg.id,
      itemId: recitationItem.id,
      competitionGroupId: groupKa.id,
      studentIds: ['stu-1', 'stu-2'],
    });
    const registered = bulkResult.registered;
    expect(registered).toHaveLength(2);

    // Record Daily Assembly Log
    const assemblyLog = await ccaService.saveDailyAssemblyLog({
      sessionId: 'session-2026',
      date: '2026-02-10',
      conductorTeacherId: 'stf-conv-1',
      ptInstructorTeacherId: 'stf-conv-1',
      scriptureReaderStudentId: 'stu-1',
      oathReaderStudentId: 'stu-2',
      totalPresentStudents: 420,
      specialAnnouncement: 'বার্ষিক ক্রীড়া সপ্তাহের উদ্বোধনী ঘোষণা',
    });
    await ccaService.verifyDailyAssemblyLog(assemblyLog.id, 'stf-hm-1');

    // Simulate student promotion in session 2027 (to Class 8, Roll 99)
    // Historical 2026 PDFs MUST still resolve Class 7 (সপ্তম শ্রেণি) and Roll 01!
    await db.students.update('stu-1', {
      classId: 'cls-8',
      class: 'Class 8',
      sectionId: 'sec-b',
      section: 'B',
      roll: '99',
      sessionId: 'session-2027',
      session: '2027',
    });

    const hydratedParticipantsBeforePublish =
      await ccaService.getEventParticipantsHydrated(event.id, {
        itemId: recitationItem.id,
        competitionGroupId: groupKa.id,
      });

    // --- PDF 1: বার্ষিক সহ-পাঠক্রমিক কর্মপরিকল্পনা ---
    const planPdf = generateAnnualCcaPlanPdf({
      institution: TEST_INSTITUTION,
      sessionName: '2026',
      events: [event],
      masterItems,
      competitionGroups: [groupKa],
      eventItemsByEventId: { [event.id]: [eventItemCfg] },
      staff: TEST_STAFF,
      options: { skipDownload: true },
    });
    expect(decodePdfHeader(planPdf.pdfBytes)).toContain('%PDF-');
    expect(planPdf.pageCount).toBeGreaterThanOrEqual(1);
    expect(decodePdfAsciiSample(planPdf.pdfBytes)).toContain('Identity-H');

    // --- PDF 2: ক্লাব ও স্কাউট সদস্য রেজিস্টার ---
    const hydratedMembers = await ccaService.getClubMembersHydrated(
      scienceClub.id,
      'session-2026'
    );
    expect(hydratedMembers[0].historicalClassNameBn).toBe('সপ্তম শ্রেণি');
    expect(hydratedMembers[0].historicalRoll).toBe('01');

    const clubPdf = generateClubMemberRegisterPdf({
      institution: TEST_INSTITUTION,
      sessionName: '2026',
      club: scienceClub,
      members: hydratedMembers,
      staff: TEST_STAFF,
      options: { skipDownload: true },
    });
    expect(decodePdfHeader(clubPdf.pdfBytes)).toContain('%PDF-');
    expect(clubPdf.pageCount).toBeGreaterThanOrEqual(1);

    // --- PDF 3: ইভেন্টভিত্তিক অংশগ্রহণকারী ও কল শিট ---
    const callSheetPdf = generateEventParticipantCallSheetPdf({
      institution: TEST_INSTITUTION,
      sessionName: '2026',
      event,
      item: recitationItem,
      group: groupKa,
      participants: hydratedParticipantsBeforePublish,
      staff: TEST_STAFF,
      options: { skipDownload: true },
    });
    expect(decodePdfHeader(callSheetPdf.pdfBytes)).toContain('%PDF-');
    expect(callSheetPdf.pageCount).toBeGreaterThanOrEqual(1);

    // --- PDF 4: বিচারকদের মূল্যায়ন ফরম (Blank Writing Columns + Dynamic Participants) ---
    const judgeSheetPdf = generateJudgeEvaluationSheetPdf({
      institution: TEST_INSTITUTION,
      sessionName: '2026',
      event,
      item: recitationItem,
      group: groupKa,
      scoringMethod: 'JUDGE_AVERAGE',
      maxScore: 100,
      participants: hydratedParticipantsBeforePublish,
      staff: TEST_STAFF,
      options: { skipDownload: true },
    });
    expect(decodePdfHeader(judgeSheetPdf.pdfBytes)).toContain('%PDF-');
    expect(judgeSheetPdf.pageCount).toBeGreaterThanOrEqual(1);

    // --- Guard Check: PDF 5 & PDF 7B must reject unfinalized/unverified results ---
    expect(() =>
      generateFinalResultPrizeRegisterPdf({
        institution: TEST_INSTITUTION,
        sessionName: '2026',
        event,
        item: recitationItem,
        group: groupKa,
        participants: hydratedParticipantsBeforePublish,
        staff: TEST_STAFF,
        options: { skipDownload: true },
      })
    ).toThrow(/চূড়ান্ত অনুমোদন/);

    expect(() =>
      generateCertificatesPdf({
        institution: TEST_INSTITUTION,
        sessionName: '2026',
        event,
        item: recitationItem,
        group: groupKa,
        participants: hydratedParticipantsBeforePublish,
        staff: TEST_STAFF,
        options: { skipDownload: true },
      })
    ).toThrow(/যাচাইকৃত/);

    // Now submit judge scores, calculate provisional ranks, verify, and approve/publish
    await ccaService.submitJudgeScore({
      eventId: event.id,
      eventItemId: eventItemCfg.id,
      participantId: registered[0].id,
      judgeStaffId: 'stf-judge-1',
      totalScore: 92.5,
      remarks: 'অত্যন্ত চমৎকার আবৃত্তি',
    });
    await ccaService.submitJudgeScore({
      eventId: event.id,
      eventItemId: eventItemCfg.id,
      participantId: registered[1].id,
      judgeStaffId: 'stf-judge-1',
      totalScore: 86.0,
      remarks: 'সুন্দর উপস্থাপনা',
    });

    await ccaService.saveScoresAndCalculateProvisionalRanks({
      eventId: event.id,
      itemId: recitationItem.id,
      competitionGroupId: groupKa.id,
      scoringMethod: 'JUDGE_AVERAGE',
      allowTies: false,
      entries: [
        {
          participantId: registered[0].id,
          attendance: 'PRESENT',
          finalScore: 92.5,
        },
        {
          participantId: registered[1].id,
          attendance: 'PRESENT',
          finalScore: 86.0,
        },
      ],
    });

    await ccaService.verifyEventDivisionResults({
      eventId: event.id,
      itemId: recitationItem.id,
      competitionGroupId: groupKa.id,
      verifiedByStaffId: 'stf-conv-1',
    });

    await ccaService.approveAndPublishDivisionResults({
      eventId: event.id,
      itemId: recitationItem.id,
      competitionGroupId: groupKa.id,
      approvedByStaffId: 'stf-hm-1',
      publishImmediately: true,
    });

    const finalizedParticipants = await ccaService.getEventParticipantsHydrated(
      event.id,
      {
        itemId: recitationItem.id,
        competitionGroupId: groupKa.id,
      }
    );

    // --- PDF 5: চূড়ান্ত ফলাফল ও পুরস্কার বিতরণী রেজিস্টার ---
    const finalRegisterPdf = generateFinalResultPrizeRegisterPdf({
      institution: TEST_INSTITUTION,
      sessionName: '2026',
      event,
      item: recitationItem,
      group: groupKa,
      participants: finalizedParticipants,
      staff: TEST_STAFF,
      options: { skipDownload: true },
    });
    expect(decodePdfHeader(finalRegisterPdf.pdfBytes)).toContain('%PDF-');
    expect(finalRegisterPdf.pageCount).toBeGreaterThanOrEqual(1);

    // --- PDF 6: প্রাত্যহিক সমাবেশ লগ বুক ---
    const assemblyLogs = await ccaService.getDailyAssemblyLogsHydrated('session-2026');
    const assemblyPdf = generateDailyAssemblyLogBookPdf({
      institution: TEST_INSTITUTION,
      sessionName: '2026',
      logs: assemblyLogs,
      staff: TEST_STAFF,
      options: { skipDownload: true },
    });
    expect(decodePdfHeader(assemblyPdf.pdfBytes)).toContain('%PDF-');
    expect(assemblyPdf.pageCount).toBeGreaterThanOrEqual(1);

    // --- PDF 7A: শিক্ষার্থীর সহ-পাঠক্রমিক প্রোফাইল (Historical Session Accuracy) ---
    const studentProfileData = await ccaService.getStudentCcaProfileHydrated(
      'stu-1',
      'session-2026'
    );
    expect(studentProfileData.historicalClassNameBn).toBe('সপ্তম শ্রেণি');
    expect(studentProfileData.historicalRoll).toBe('01');
    expect(studentProfileData.clubMemberships).toHaveLength(1);
    expect(studentProfileData.participations).toHaveLength(1);
    expect(studentProfileData.participations[0].rank).toBe(1);
    expect(studentProfileData.assemblyRoles).toHaveLength(1);

    const profilePdf = generateStudentCcaProfilePdf({
      institution: TEST_INSTITUTION,
      sessionName: '2026',
      ...studentProfileData,
      staff: TEST_STAFF,
      options: { skipDownload: true },
    });
    expect(decodePdfHeader(profilePdf.pdfBytes)).toContain('%PDF-');
    expect(profilePdf.pageCount).toBeGreaterThanOrEqual(1);

    // --- PDF 7B: মেধা ও অংশগ্রহণমূলক সনদপত্র (Single & Bulk A4 Landscape) ---
    const bulkCertPdf = generateCertificatesPdf({
      institution: TEST_INSTITUTION,
      sessionName: '2026',
      event,
      item: recitationItem,
      group: groupKa,
      participants: finalizedParticipants,
      staff: TEST_STAFF,
      options: { skipDownload: true },
    });
    expect(decodePdfHeader(bulkCertPdf.pdfBytes)).toContain('%PDF-');
    expect(bulkCertPdf.pageCount).toBe(2); // 2 eligible verified participants -> 2 landscape certificate pages
  });
});
