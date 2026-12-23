import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, clearAllDexieTables } from '../db/database';
import { ccaService } from '../services/ccaService';
import { useAuthStore } from '../store/useAuthStore';
import {
  generateSportParticipantListPdf,
  generateJerseyPrintingListPdf,
  generateJerseyDistributionRegisterPdf,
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
    id: 'stf-sports-1',
    customStaffId: 'T-002',
    name: 'Kamrul Hasan',
    nameBn: 'কামরুল হাসান',
    designation: 'Sports Teacher',
    designationBn: 'শারীরিক শিক্ষা শিক্ষক',
    staffType: 'teaching',
    department: 'Physical Education',
    joiningDate: '2018-03-01',
    mobile: '01711000002',
    email: 'kamrul@biddalok.edu.bd',
    gender: 'Male',
    religion: 'Islam',
    bloodGroup: 'B+',
    basicSalary: 35000,
    status: 'active',
  },
];

function decodePdfHeader(bytes: Uint8Array): string {
  return new TextDecoder('latin1').decode(bytes.slice(0, 10));
}

describe('Phase 4: Sport-Wise Participant Rosters & Sports Jersey Management', () => {
  beforeEach(async () => {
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

    await clearAllDexieTables();

    // Seed master sessions and staff
    await db.sessions.bulkPut([
      { id: 'session-2026', name: '2026', nameBn: '২০২৬', isDefault: true },
    ]);

    await db.staff.bulkPut(TEST_STAFF);

    await db.classes.bulkPut([
      { id: 'cls-8', name: 'Class 8', nameBn: 'অষ্টম শ্রেণি', isDefault: false, status: 'active' },
      { id: 'cls-9', name: 'Class 9', nameBn: 'নবম শ্রেণি', isDefault: false, status: 'active' },
    ]);

    await db.sections.bulkPut([
      { id: 'sec-a', classId: 'cls-8', name: 'Section A', nameBn: 'শাখা ক', isDefault: false },
      { id: 'sec-b', classId: 'cls-9', name: 'Section B', nameBn: 'শাখা খ', isDefault: false },
    ]);

    const nowIso = new Date().toISOString();
    const students: Student[] = [
      {
        id: 'stu-fb-1',
        studentId: 'STU-2026-001',
        name: 'Rahim Uddin',
        nameBn: 'রহিম উদ্দিন',
        roll: '01',
        class: 'Class 8',
        classId: 'cls-8',
        group: 'General',
        section: 'Section A',
        sectionId: 'sec-a',
        session: '2026',
        sessionId: 'session-2026',
        gender: 'Male',
        religion: 'Islam',
        dateOfBirth: '2011-05-10',
        fatherName: 'Karim Uddin',
        motherName: 'Rahima Begum',
        mobile: '01811000001',
        village: 'Dhaka',
        postOffice: 'Dhaka',
        upazila: 'Dhaka',
        district: 'Dhaka',
        passingYear: '2026',
        gpa: '5.00',
        registrationNo: 'REG-2026-01',
        board: 'Dhaka',
        status: 'active',
      },
      {
        id: 'stu-fb-2',
        studentId: 'STU-2026-002',
        name: 'Karim Mahmud',
        nameBn: 'করিম মাহমুদ',
        roll: '02',
        class: 'Class 8',
        classId: 'cls-8',
        group: 'General',
        section: 'Section A',
        sectionId: 'sec-a',
        session: '2026',
        sessionId: 'session-2026',
        gender: 'Male',
        religion: 'Islam',
        dateOfBirth: '2011-08-14',
        fatherName: 'Mahmud Ali',
        motherName: 'Kulsum Begum',
        mobile: '01811000002',
        village: 'Dhaka',
        postOffice: 'Dhaka',
        upazila: 'Dhaka',
        district: 'Dhaka',
        passingYear: '2026',
        gpa: '5.00',
        registrationNo: 'REG-2026-02',
        board: 'Dhaka',
        status: 'active',
      },
      {
        id: 'stu-fb-3',
        studentId: 'STU-2026-003',
        name: 'Tanvir Ahmed',
        nameBn: 'তানভীর আহমেদ',
        roll: '03',
        class: 'Class 8',
        classId: 'cls-8',
        group: 'General',
        section: 'Section A',
        sectionId: 'sec-a',
        session: '2026',
        sessionId: 'session-2026',
        gender: 'Male',
        religion: 'Islam',
        dateOfBirth: '2011-11-20',
        fatherName: 'Niaz Ahmed',
        motherName: 'Farida Begum',
        mobile: '01811000003',
        village: 'Dhaka',
        postOffice: 'Dhaka',
        upazila: 'Dhaka',
        district: 'Dhaka',
        passingYear: '2026',
        gpa: '5.00',
        registrationNo: 'REG-2026-03',
        board: 'Dhaka',
        status: 'active',
      },
    ];
    await db.students.bulkPut(students);

    const enrollments: StudentEnrollmentRecord[] = [
      {
        id: 'enr-2026-fb-1',
        studentId: 'stu-fb-1',
        sessionId: 'session-2026',
        classId: 'cls-8',
        sectionId: 'sec-a',
        roll: '01',
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'enr-2026-fb-2',
        studentId: 'stu-fb-2',
        sessionId: 'session-2026',
        classId: 'cls-8',
        sectionId: 'sec-a',
        roll: '02',
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'enr-2026-fb-3',
        studentId: 'stu-fb-3',
        sessionId: 'session-2026',
        classId: 'cls-8',
        sectionId: 'sec-a',
        roll: '03',
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ];
    await db.enrollments.bulkPut(enrollments);

    await ccaService.ensureInitialized('session-2026');
  });

  it('1. manages sport-wise participant rosters and generates official roster PDF', async () => {
    const footballItem = (await ccaService.getMasterItems()).find((i) => i.nameBn === 'ফুটবল');
    expect(footballItem).toBeDefined();

    const groups = await ccaService.getCompetitionGroups('session-2026');
    const groupKha = groups.find((g) => g.code === 'KHA') || groups[1];

    await ccaService.saveCompetitionGroup({
      ...groupKha,
      allowedClassIds: ['cls-8', 'cls-9'],
    });

    const event = await ccaService.saveEventCalendar({
      sessionId: 'session-2026',
      titleBn: 'বার্ষিক ক্রীড়া উৎসব ২০২৬',
      eventType: 'ANNUAL_SPORTS',
      startDate: '2026-03-01',
      endDate: '2026-03-03',
      venue: 'বিদ্যালয় খেলার মাঠ',
      convenerTeacherId: 'stf-sports-1',
      chestNoPrefix: 'FB26',
    });

    // Register individual/team participants
    const regResult = await ccaService.registerParticipantsBulk({
      eventId: event.id,
      itemId: footballItem!.id,
      competitionGroupId: groupKha.id,
      studentIds: ['stu-fb-1', 'stu-fb-2', 'stu-fb-3'],
      remarks: 'স্কুল ফুটবল একাদশ বাছাই',
    });
    expect(regResult.registered.length).toBe(3);

    // Retrieve hydrated participants (roster)
    const roster = await ccaService.getEventParticipantsHydrated(event.id, {
      itemId: footballItem!.id,
      competitionGroupId: groupKha.id,
    });
    expect(roster.length).toBe(3);
    expect(roster[0].studentNameBn).toBe('রহিম উদ্দিন');
    expect(roster[0].historicalClassNameBn).toBe('অষ্টম শ্রেণি');
    expect(roster[0].historicalRoll).toBe('01');

    // Generate Sport Participant List / Roster PDF
    const rosterPdf = generateSportParticipantListPdf({
      institution: TEST_INSTITUTION,
      sessionName: '2026',
      event,
      item: footballItem!,
      group: groupKha,
      participants: roster,
      staff: TEST_STAFF,
      options: { skipDownload: true },
    });

    expect(decodePdfHeader(rosterPdf.pdfBytes)).toContain('%PDF-');
    expect(rosterPdf.pageCount).toBeGreaterThanOrEqual(1);
    expect(rosterPdf.filename).toContain('Roster_');
  });

  it('2. enforces sports jersey preparation, uniqueness, sequential auto-assignment, and distribution tracking', async () => {
    const footballItem = (await ccaService.getMasterItems()).find((i) => i.nameBn === 'ফুটবল')!;
    const groups = await ccaService.getCompetitionGroups('session-2026');
    const groupKha = groups[1];

    await ccaService.saveCompetitionGroup({
      ...groupKha,
      allowedClassIds: ['cls-8', 'cls-9'],
    });

    const event = await ccaService.saveEventCalendar({
      sessionId: 'session-2026',
      titleBn: 'বার্ষিক ক্রীড়া প্রতিযোগিতা ২০২৬',
      eventType: 'ANNUAL_SPORTS',
      startDate: '2026-03-01',
      endDate: '2026-03-03',
      convenerTeacherId: 'stf-sports-1',
      chestNoPrefix: 'FB',
    });

    const reg = await ccaService.registerParticipantsBulk({
      eventId: event.id,
      itemId: footballItem.id,
      competitionGroupId: groupKha.id,
      studentIds: ['stu-fb-1', 'stu-fb-2', 'stu-fb-3'],
    });

    // 2.1 Auto-assign sequential jersey numbers (1, 2, 3...)
    const autoAssigned = await ccaService.autoAssignSequentialJerseyNumbers({
      eventId: event.id,
      itemId: footballItem.id,
      sessionId: 'session-2026',
      competitionGroupId: groupKha.id,
      startNo: 10,
      defaultSize: 'L',
    });
    expect(autoAssigned.length).toBe(3);
    expect(autoAssigned[0].jerseyNo).toBe('10');
    expect(autoAssigned[1].jerseyNo).toBe('11');
    expect(autoAssigned[2].jerseyNo).toBe('12');
    expect(autoAssigned[0].jerseyShortName).toBe('UDDIN'); // derived from Rahim Uddin
    expect(autoAssigned[0].preparationStatus).toBe('PREPARING');
    expect(autoAssigned[0].distributionStatus).toBe('PENDING');

    // 2.2 Retrieve hydrated jersey assignments
    const hydratedJerseys = await ccaService.getJerseyAssignments({
      eventId: event.id,
      itemId: footballItem.id,
      sessionId: 'session-2026',
    });
    expect(hydratedJerseys.length).toBe(3);
    expect(hydratedJerseys[0].studentNameBn).toBe('রহিম উদ্দিন');
    expect(hydratedJerseys[0].historicalClassNameBn).toBe('অষ্টম শ্রেণি');
    expect(hydratedJerseys[0].historicalRoll).toBe('01');

    // 2.3 Verify duplicate jersey number rejection
    await expect(
      ccaService.saveJerseyAssignmentsBulk({
        eventId: event.id,
        itemId: footballItem.id,
        sessionId: 'session-2026',
        assignments: [
          {
            participantId: reg.registered[0].id,
            studentId: 'stu-fb-1',
            jerseyNo: '7',
            jerseyShortName: 'RAHIM',
            jerseySize: 'L',
          },
          {
            participantId: reg.registered[1].id,
            studentId: 'stu-fb-2',
            jerseyNo: '7', // DUPLICATE jersey number
            jerseyShortName: 'KARIM',
            jerseySize: 'M',
          },
        ],
      })
    ).rejects.toThrow('ডুপ্লিকেট জার্সি নম্বর');

    // 2.4 Update distribution in bulk
    const updateDist = await ccaService.updateJerseyDistributionBulk({
      assignmentIds: [hydratedJerseys[0].id, hydratedJerseys[1].id],
      distributionStatus: 'DISTRIBUTED',
      distributedAt: '2026-03-01',
      receivedBy: 'রহিম উদ্দিন',
      distributedByStaffId: 'stf-sports-1',
    });
    expect(updateDist.updatedCount).toBe(2);

    const reHydrated = await ccaService.getJerseyAssignments({
      eventId: event.id,
      itemId: footballItem.id,
    });
    expect(reHydrated[0].distributionStatus).toBe('DISTRIBUTED');
    expect(reHydrated[0].distributedAt).toBe('2026-03-01');
    expect(reHydrated[0].receivedBy).toBe('রহিম উদ্দিন');
    expect(reHydrated[2].distributionStatus).toBe('PENDING');

    // 2.5 Generate Jersey Printing Specification Sheet PDF
    const printingPdf = generateJerseyPrintingListPdf({
      institution: TEST_INSTITUTION,
      sessionName: '2026',
      event,
      item: footballItem,
      assignments: reHydrated,
      staff: TEST_STAFF,
      options: { skipDownload: true },
    });
    expect(decodePdfHeader(printingPdf.pdfBytes)).toContain('%PDF-');
    expect(printingPdf.pageCount).toBeGreaterThanOrEqual(1);
    expect(printingPdf.filename).toContain('Jersey_Printing_');

    // 2.6 Generate Jersey Distribution Register PDF
    const distPdf = generateJerseyDistributionRegisterPdf({
      institution: TEST_INSTITUTION,
      sessionName: '2026',
      event,
      item: footballItem,
      assignments: reHydrated,
      staff: TEST_STAFF,
      options: { skipDownload: true },
    });
    expect(decodePdfHeader(distPdf.pdfBytes)).toContain('%PDF-');
    expect(distPdf.pageCount).toBeGreaterThanOrEqual(1);
    expect(distPdf.filename).toContain('Jersey_Distribution_');
  });
});
