import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, clearAllDexieTables } from '../db/database';
import { ccaService } from '../services/ccaService';
import { useAuthStore } from '../store/useAuthStore';
import { Student, StaffMember, AcademicClass, AcademicSection, AcademicSession } from '../types';

describe('Phase 2: CCAM Service Layer, Score/Rank Engine, Club/Team Workflows & RBAC', () => {
  const session2026: AcademicSession = {
    id: 'session-2026',
    name: '2026',
    nameBn: '২০২৬',
    isDefault: true,
  };

  const class6: AcademicClass = {
    id: 'class-6',
    name: 'Class 6',
    nameBn: 'ষষ্ঠ শ্রেণি',
    isDefault: true,
  };

  const class10: AcademicClass = {
    id: 'class-10',
    name: 'Class 10',
    nameBn: 'দশম শ্রেণি',
    isDefault: false,
  };

  const sectionA: AcademicSection = {
    id: 'sec-6a',
    classId: 'class-6',
    name: 'Section A',
    nameBn: 'ক শাখা',
  };

  const makeStudent = (
    id: string,
    studentId: string,
    name: string,
    nameBn: string,
    classId: string,
    roll: string,
    sectionId?: string
  ): Student => ({
    id,
    studentId,
    name,
    nameBn,
    class: classId === 'class-6' ? 'Class 6' : 'Class 10',
    classId,
    group: 'General',
    section: 'Section A',
    sectionId,
    roll,
    session: '2026',
    sessionId: 'session-2026',
    fatherName: 'Father',
    motherName: 'Mother',
    mobile: '01700000000',
    gender: 'Male',
    religion: 'Islam',
    bloodGroup: 'O+',
    status: 'active',
    dateOfBirth: '2013-04-10',
    village: 'Natore',
    postOffice: 'Natore',
    upazila: 'Natore Sadar',
    district: 'Natore',
    passingYear: '2026',
    gpa: '5.00',
    registrationNo: `REG-${id}`,
    board: 'Rajshahi',
  });

  const makeStaff = (
    id: string,
    customStaffId: string,
    name: string,
    nameBn: string,
    designation: string,
    designationBn: string
  ): StaffMember => ({
    id,
    customStaffId,
    name,
    nameBn,
    designation,
    designationBn,
    staffType: 'teaching',
    department: 'Academic',
    mobile: '01711111111',
    email: `${id}@school.edu.bd`,
    joiningDate: '2019-01-01',
    gender: 'Male',
    religion: 'Islam',
    bloodGroup: 'A+',
    basicSalary: 30000,
    status: 'active',
  });

  beforeEach(async () => {
    await clearAllDexieTables();

    // Authenticate as admin with full CCA permissions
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

    await db.sessions.put(session2026);
    await db.classes.bulkPut([class6, class10]);
    await db.sections.put(sectionA);

    await db.students.bulkPut([
      makeStudent('st-1', '2026001', 'Arif', 'আরিফ হোসেন', 'class-6', '1', 'sec-6a'),
      makeStudent('st-2', '2026002', 'Babu', 'বাবু মিয়া', 'class-6', '2', 'sec-6a'),
      makeStudent('st-3', '2026003', 'Chanchal', 'চঞ্চল মাহমুদ', 'class-6', '3', 'sec-6a'),
      makeStudent('st-4', '2026004', 'Dipu', 'দিপু সরকার', 'class-6', '4', 'sec-6a'),
      makeStudent('st-10', '2026010', 'Rashed', 'রাশেদ খান', 'class-10', '1'),
    ]);

    await db.staff.bulkPut([
      makeStaff('staff-hm', 'T-001', 'Md. Shafiqul Islam', 'মোঃ শফিকুল ইসলাম', 'Head Teacher', 'প্রধান শিক্ষক'),
      makeStaff('staff-t1', 'T-002', 'Kamrul Hasan', 'কামরুল হাসান', 'Assistant Teacher', 'সহকারী শিক্ষক'),
      makeStaff('staff-t2', 'T-003', 'Nasrin Akter', 'নাসরিন আক্তার', 'Assistant Teacher', 'সহকারী শিক্ষক'),
    ]);

    await ccaService.ensureInitialized('session-2026');

    // Configure Group Ka (`cca_grp_ka`) for Class 6 in session-2026
    await ccaService.saveCompetitionGroup({
      id: 'cca_grp_ka',
      sessionId: 'session-2026',
      code: 'GROUP_KA',
      nameBn: 'ক বিভাগ (ষষ্ঠ শ্রেণি)',
      nameEn: 'Group A (Class 6)',
      allowedClassIds: ['class-6'],
    });
  });

  it('1. manages master activities, preserves official sourceType, and sets isCustomized when editing an official item', async () => {
    // Create custom institution activity
    const custom = await ccaService.saveMasterItem({
      category: 'CREATIVE_TALENT',
      nameBn: 'রোবোটিক্স ও উদ্ভাবনী প্রদর্শনী',
      nameEn: 'Robotics & Innovation Fair',
      isTeamEvent: true,
      isCompetitive: true,
    });
    expect(custom.sourceType).toBe('INSTITUTION');

    // Edit an official item (`cca_sp_03` = দাবা) and verify isCustomized becomes true while sourceType stays OFFICIAL
    const editedOfficial = await ccaService.saveMasterItem({
      id: 'cca_sp_03',
      category: 'SPORTS',
      nameBn: 'দাবা প্রতিযোগিতা (র‍্যাপিড)',
      nameEn: 'Chess (Rapid)',
      isTeamEvent: false,
      isCompetitive: true,
    });
    expect(editedOfficial.sourceType).toBe('OFFICIAL');
    expect(editedOfficial.isCustomized).toBe(true);

    // Verify official root counts remain exact (15 Sports, 13 Co-Curricular, 8 Cultural = 36)
    const counts = await ccaService.getOfficialSummaryCounts();
    expect(counts.sports).toBe(15);
    expect(counts.coCurricular).toBe(13);
    expect(counts.cultural).toBe(8);
    expect(counts.totalOfficial).toBe(36);
  });

  it('2. manages clubs from templates, bulk enrolls students, skips duplicates, and hydrates student & class details dynamically', async () => {
    const scouts = await ccaService.createSuggestedClubFromTemplate(
      'UNIT-SCOUTS',
      'staff-t1',
      'staff-t2'
    );
    expect(scouts.nameBn).toBe('বাংলাদেশ স্কাউটস');

    const bulkRes = await ccaService.enrollClubMembersBulk({
      clubId: scouts.id,
      sessionId: 'session-2026',
      studentIds: ['st-1', 'st-2', 'st-1'], // st-1 duplicated in input
      designation: 'Scout Member',
      designationBn: 'স্কাউট সদস্য',
      joinDate: '2026-01-15',
    });

    expect(bulkRes.enrolled.length).toBe(2);
    expect(bulkRes.skippedDuplicateStudentIds).toContain('st-1');

    // Update st-1 designation to Patrol Leader
    const updated = await ccaService.updateClubMember(bulkRes.enrolled[0].id, {
      designation: 'Patrol Leader',
      designationBn: 'পেট্রোল লিডার',
    });
    expect(updated.designationBn).toBe('পেট্রোল লিডার');

    const hydrated = await ccaService.getClubMembersHydrated(scouts.id, 'session-2026');
    expect(hydrated.length).toBe(2);
    expect(hydrated[0].studentNameBn).toBe('আরিফ হোসেন');
    expect(hydrated[0].historicalClassNameBn).toBe('ষষ্ঠ শ্রেণি');
    expect(hydrated[0].historicalRoll).toBe('1');
  });

  it('3. enforces division class eligibility and prevents overlapping students across teams in the same competition division', async () => {
    const event = await ccaService.saveEventCalendar({
      sessionId: 'session-2026',
      titleBn: 'বার্ষিক ক্রীড়া প্রতিযোগিতা ২০২৬',
      eventType: 'ANNUAL_SPORTS',
      startDate: '2026-02-15',
      endDate: '2026-02-16',
      convenerTeacherId: 'staff-t1',
    });

    // Attempt to register Class 10 student (st-10) in Group A (only Class 6 allowed)
    const regIneligible = await ccaService.registerParticipantsBulk({
      eventId: event.id,
      itemId: 'cca_sp_13_sub_100m',
      competitionGroupId: 'cca_grp_ka',
      studentIds: ['st-10'],
    });
    expect(regIneligible.registered.length).toBe(0);
    expect(regIneligible.errors[0].message).toContain('is not eligible for division');

    // Register Team 1 in Debate (`cca_cc_04`) with st-1 and st-2
    const team1 = await ccaService.registerTeamEntry({
      eventId: event.id,
      itemId: 'cca_cc_04',
      competitionGroupId: 'cca_grp_ka',
      teamNameBn: 'শাপলা বিতর্ক দল',
      captainStudentId: 'st-1',
      memberStudentIds: ['st-1', 'st-2'],
    });
    expect(team1.participant.chestNo).toBe('0001');

    // Attempt to register Team 2 in the same event/item/group with st-2 (already in Team 1)
    await expect(
      ccaService.registerTeamEntry({
        eventId: event.id,
        itemId: 'cca_cc_04',
        competitionGroupId: 'cca_grp_ka',
        teamNameBn: 'গোলাপ বিতর্ক দল',
        captainStudentId: 'st-3',
        memberStudentIds: ['st-2', 'st-3'],
      })
    ).rejects.toThrow(/ইতিমধ্যে .* দলে নিবন্ধিত রয়েছে/);
  });

  it('4. calculates TIME_ASC rankings accurately (lowest time wins) and excludes ABSENT/DISQUALIFIED participants from ranks', async () => {
    const event = await ccaService.saveEventCalendar({
      sessionId: 'session-2026',
      titleBn: 'বার্ষিক অ্যাথলেটিকস ২০২৬',
      eventType: 'ANNUAL_SPORTS',
      startDate: '2026-02-20',
      endDate: '2026-02-20',
      convenerTeacherId: 'staff-t1',
    });

    const bulk = await ccaService.registerParticipantsBulk({
      eventId: event.id,
      itemId: 'cca_sp_13_sub_100m',
      competitionGroupId: 'cca_grp_ka',
      studentIds: ['st-1', 'st-2', 'st-3', 'st-4'],
    });
    expect(bulk.registered.length).toBe(4);
    const [p1, p2, p3, p4] = bulk.registered;

    // p1 = 13.20s, p2 = 12.45s (1st), p3 = 12.80s (2nd), p4 = ABSENT
    const rankRes = await ccaService.saveScoresAndCalculateProvisionalRanks({
      eventId: event.id,
      itemId: 'cca_sp_13_sub_100m',
      competitionGroupId: 'cca_grp_ka',
      scoringMethod: 'TIME_ASC',
      allowTies: false,
      entries: [
        { participantId: p1.id, attendance: 'PRESENT', finalScore: 13.2, performanceMetric: '13.20s' },
        { participantId: p2.id, attendance: 'PRESENT', finalScore: 12.45, performanceMetric: '12.45s' },
        { participantId: p3.id, attendance: 'PRESENT', finalScore: 12.8, performanceMetric: '12.80s' },
        { participantId: p4.id, attendance: 'ABSENT', finalScore: null },
      ],
    });

    expect(rankRes.hasUnresolvedTies).toBe(false);
    const byId = new Map(rankRes.updatedParticipants.map((p) => [p.id, p]));
    expect(byId.get(p2.id)?.provisionalRank).toBe(1);
    expect(byId.get(p3.id)?.provisionalRank).toBe(2);
    expect(byId.get(p1.id)?.provisionalRank).toBe(3);
    expect(byId.get(p4.id)?.provisionalRank).toBeNull();
  });

  it('5. aggregates multi-judge scores (JUDGE_AVERAGE), detects ties, blocks verification when allowTies=false, and completes Verify -> Publish workflow', async () => {
    const event = await ccaService.saveEventCalendar({
      sessionId: 'session-2026',
      titleBn: 'বার্ষিক সাংস্কৃতিক প্রতিযোগিতা ২০২৬',
      eventType: 'CULTURAL_COMPETITION',
      startDate: '2026-03-10',
      endDate: '2026-03-10',
      convenerTeacherId: 'staff-t1',
    });

    const attachedConfig = await ccaService.attachActivityToEvent({
      eventId: event.id,
      itemId: 'cca_cu_02',
      competitionGroupId: 'cca_grp_ka',
      scoringMethod: 'JUDGE_AVERAGE',
      allowTies: false,
      maxScore: 100,
    });

    const bulk = await ccaService.registerParticipantsBulk({
      eventId: event.id,
      eventItemId: attachedConfig.id,
      itemId: 'cca_cu_02',
      competitionGroupId: 'cca_grp_ka',
      studentIds: ['st-1', 'st-2', 'st-3'],
    });
    const [p1, p2, p3] = bulk.registered;

    // Submit 2 judge scores for p1 (80 + 90 -> avg 85) and p2 (85 + 85 -> avg 85, TIE!) and p3 (72)
    await ccaService.submitJudgeScore({
      eventId: event.id,
      eventItemId: attachedConfig.id,
      participantId: p1.id,
      judgeStaffId: 'staff-t1',
      totalScore: 80,
    });
    await ccaService.submitJudgeScore({
      eventId: event.id,
      eventItemId: attachedConfig.id,
      participantId: p1.id,
      judgeStaffId: 'staff-t2',
      totalScore: 90,
    });

    await ccaService.submitJudgeScore({
      eventId: event.id,
      eventItemId: attachedConfig.id,
      participantId: p2.id,
      judgeStaffId: 'staff-t1',
      totalScore: 85,
    });
    await ccaService.submitJudgeScore({
      eventId: event.id,
      eventItemId: attachedConfig.id,
      participantId: p2.id,
      judgeStaffId: 'staff-t2',
      totalScore: 85,
    });

    await ccaService.submitJudgeScore({
      eventId: event.id,
      eventItemId: attachedConfig.id,
      participantId: p3.id,
      judgeStaffId: 'staff-t1',
      totalScore: 72,
    });

    // Calculate provisional ranks with allowTies = false
    const hydrated = await ccaService.getEventParticipantsHydrated(event.id, {
      itemId: 'cca_cu_02',
      competitionGroupId: 'cca_grp_ka',
    });

    const tieCheck = await ccaService.saveScoresAndCalculateProvisionalRanks({
      eventId: event.id,
      itemId: 'cca_cu_02',
      competitionGroupId: 'cca_grp_ka',
      scoringMethod: 'JUDGE_AVERAGE',
      allowTies: false,
      entries: hydrated.map((h) => ({
        participantId: h.id,
        attendance: h.attendance,
        finalScore: h.finalScore,
      })),
    });

    expect(tieCheck.hasUnresolvedTies).toBe(true);
    expect(tieCheck.tiePositions[0]).toBe(1);

    // Verification must fail while unresolved tie exists and allowTies === false
    await expect(
      ccaService.verifyEventDivisionResults({
        eventId: event.id,
        itemId: 'cca_cu_02',
        competitionGroupId: 'cca_grp_ka',
        verifiedByStaffId: 'staff-t1',
      })
    ).rejects.toThrow(/সমতা \(Tie\) রয়েছে/);

    // Break tie: Judge 2 updates p1 score to 94 (avg becomes 87 > 85)
    await ccaService.submitJudgeScore({
      eventId: event.id,
      eventItemId: attachedConfig.id,
      participantId: p1.id,
      judgeStaffId: 'staff-t2',
      totalScore: 94,
    });

    const hydratedAfterBreak = await ccaService.getEventParticipantsHydrated(event.id, {
      itemId: 'cca_cu_02',
      competitionGroupId: 'cca_grp_ka',
    });

    const resolvedCheck = await ccaService.saveScoresAndCalculateProvisionalRanks({
      eventId: event.id,
      itemId: 'cca_cu_02',
      competitionGroupId: 'cca_grp_ka',
      scoringMethod: 'JUDGE_AVERAGE',
      allowTies: false,
      entries: hydratedAfterBreak.map((h) => ({
        participantId: h.id,
        attendance: h.attendance,
        finalScore: h.finalScore,
      })),
    });
    expect(resolvedCheck.hasUnresolvedTies).toBe(false);

    // Verify -> Approve & Publish
    await ccaService.verifyEventDivisionResults({
      eventId: event.id,
      itemId: 'cca_cu_02',
      competitionGroupId: 'cca_grp_ka',
      verifiedByStaffId: 'staff-t1',
    });

    const publishedItemConfig = await ccaService.approveAndPublishDivisionResults({
      eventId: event.id,
      itemId: 'cca_cu_02',
      competitionGroupId: 'cca_grp_ka',
      approvedByStaffId: 'staff-hm',
      publishImmediately: true,
    });
    expect(publishedItemConfig.resultStatus).toBe('PUBLISHED');

    const finalParticipants = await ccaService.getEventParticipantsHydrated(event.id, {
      itemId: 'cca_cu_02',
      competitionGroupId: 'cca_grp_ka',
    });
    const pubMap = new Map(finalParticipants.map((p) => [p.id, p]));
    expect(pubMap.get(p1.id)?.rank).toBe(1);
    expect(pubMap.get(p1.id)?.resultStatus).toBe('PUBLISHED');
    expect(pubMap.get(p1.id)?.prizeStatus).toBe('ELIGIBLE');
    expect(pubMap.get(p2.id)?.rank).toBe(2);
    expect(pubMap.get(p3.id)?.rank).toBe(3);

    // Ensure published results are locked against further score edits
    await expect(
      ccaService.submitJudgeScore({
        eventId: event.id,
        eventItemId: attachedConfig.id,
        participantId: p1.id,
        judgeStaffId: 'staff-t1',
        totalScore: 50,
      })
    ).rejects.toThrow(/চূড়ান্ত অনুমোদিত বা প্রকাশিত ফলাফলের নম্বর পরিবর্তন করা যাবে না/);
  });

  it('6. records daily assembly logs, hydrates teacher/student names, and locks records after Headmaster verification', async () => {
    const saved = await ccaService.saveDailyAssemblyLog({
      sessionId: 'session-2026',
      date: '2026-04-12',
      conductorTeacherId: 'staff-t1',
      scriptureReaderStudentId: 'st-1',
      oathReaderStudentId: 'st-2',
      ptInstructorTeacherId: 'staff-t2',
      totalPresentStudents: 410,
      specialAnnouncement: 'পহেলা বৈশাখ উদযাপন প্রস্তুতি সভা',
    });

    const hydratedList = await ccaService.getDailyAssemblyLogsHydrated('session-2026');
    expect(hydratedList.length).toBe(1);
    expect(hydratedList[0].conductorTeacherNameBn).toBe('কামরুল হাসান');
    expect(hydratedList[0].scriptureReaderStudentNameBn).toContain('আরিফ হোসেন');
    expect(hydratedList[0].oathReaderStudentNameBn).toContain('বাবু মিয়া');

    // Verify by Headmaster
    const verified = await ccaService.verifyDailyAssemblyLog(saved.id, 'staff-hm');
    expect(verified.headmasterVerified).toBe(true);
    expect(verified.verifiedByStaffId).toBe('staff-hm');

    // Attempt to overwrite a Headmaster-verified assembly log must fail
    await expect(
      ccaService.saveDailyAssemblyLog({
        id: saved.id,
        sessionId: 'session-2026',
        date: '2026-04-12',
        conductorTeacherId: 'staff-t1',
        scriptureReaderStudentId: 'st-1',
        oathReaderStudentId: 'st-2',
        ptInstructorTeacherId: 'staff-t2',
        totalPresentStudents: 100,
      })
    ).rejects.toThrow(/প্রধান শিক্ষক কর্তৃক প্রত্যয়িত সমাবেশ লগ পরিবর্তন করা যাবে না/);
  });

  it('7. enforces RBAC permissions when an unauthorized role attempts to mutate CCA records', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      activeRole: 'student',
      currentUser: {
        id: 'user-student-1',
        username: 'st1',
        name: 'Student User',
        role: 'student',
        passHash: 'hash',
        salt: 'salt',
        isActive: true,
      },
    });

    await expect(
      ccaService.saveEventCalendar({
        sessionId: 'session-2026',
        titleBn: 'অননুমোদিত ইভেন্ট',
        eventType: 'OTHER',
        startDate: '2026-05-01',
        endDate: '2026-05-01',
        convenerTeacherId: 'staff-t1',
      })
    ).rejects.toThrow(/Access denied: Your role \(student\) does not have permission/);
  });
});
