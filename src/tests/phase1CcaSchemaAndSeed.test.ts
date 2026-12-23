import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, clearAllDexieTables } from '../db/database';
import {
  OFFICIAL_SPORTS_ITEMS,
  OFFICIAL_CO_CURRICULAR_ITEMS,
  OFFICIAL_CULTURAL_ITEMS,
  OFFICIAL_CCA_ROOT_ITEMS,
  OFFICIAL_CCA_SUBTYPE_ITEMS,
  OFFICIAL_DSHE_CCA_REFERENCE,
  getOfficialCcaCategoryCounts,
  seedOfficialCcaItemsIdempotent,
} from '../data/defaultCcaData';
import {
  runCcaPhase1MigrationAndSeed,
  rollbackCcaPhase1Migration,
  registerCcaClubMemberTransactional,
  registerCcaEventParticipantTransactional,
  recordCcaDailyAssemblyLogTransactional,
  resolveParticipantHistoricalAcademicContext,
  CCA_SCHEMA_MIGRATION_VERSION,
} from '../db/migrations/ccaSchemaMigration';
import { CcaItemMaster } from '../types/cca';

describe('Phase 1: CCAM Schema, Relational Constraints & DSHE 36-Item Seeder', () => {
  beforeEach(async () => {
    await clearAllDexieTables();

    // Seed baseline relational academic entities (sessions, classes, sections, staff, students)
    await db.sessions.bulkPut([
      { id: 'sess-2026-s', name: '2026', nameBn: '২০২৬', isDefault: true },
      { id: 'sess-2027-s', name: '2027', nameBn: '২০২৭', isDefault: false },
    ]);

    await db.classes.bulkPut([
      { id: 'cls_six', name: 'Class 6', nameBn: 'ষষ্ঠ শ্রেণি', code: '6', isDefault: true, status: 'active', orderIndex: 1 },
      { id: 'cls_seven', name: 'Class 7', nameBn: 'সপ্তম শ্রেণি', code: '7', isDefault: true, status: 'active', orderIndex: 2 },
      { id: 'cls_eight', name: 'Class 8', nameBn: 'অষ্টম শ্রেণি', code: '8', isDefault: true, status: 'active', orderIndex: 3 },
      { id: 'cls_nine', name: 'Class 9', nameBn: 'নবম শ্রেণি', code: '9', isDefault: true, status: 'active', orderIndex: 4 },
    ]);

    await db.sections.bulkPut([
      { id: 'sec_kaa', name: 'Section A', nameBn: 'ক শাখা', isDefault: true },
    ]);

    await db.staff.bulkPut([
      {
        id: 'stf_teacher_01',
        customStaffId: 'T-001',
        name: 'Md. Rafiqul Islam',
        nameBn: 'মোঃ রফিকুল ইসলাম',
        designation: 'Assistant Teacher',
        designationBn: 'সহকারী শিক্ষক',
        designationId: 'des_assistant_teacher',
        role: 'Teacher',
        contact: '01700000001',
        joiningDate: '2020-01-01',
        status: 'active',
        staffType: 'teaching',
      },
      {
        id: 'stf_pt_01',
        customStaffId: 'T-002',
        name: 'Kamrul Hasan',
        nameBn: 'কামরুল হাসান',
        designation: 'Physical Education Teacher',
        designationBn: 'শারীরিক শিক্ষা শিক্ষক',
        designationId: 'des_assistant_teacher',
        role: 'Teacher',
        contact: '01700000002',
        joiningDate: '2021-01-01',
        status: 'active',
        staffType: 'teaching',
      },
    ]);

    await db.students.bulkPut([
      {
        id: 'std_001',
        studentId: '2026001',
        name: 'Tanvir Ahmed',
        nameBn: 'তানভীর আহমেদ',
        dateOfBirth: '2014-05-10',
        roll: '05',
        class: 'ষষ্ঠ শ্রেণি',
        classId: 'cls_six',
        section: 'ক শাখা',
        sectionId: 'sec_kaa',
        session: '2026',
        sessionId: 'sess-2026-s',
        year: '2026',
        group: 'সাধারণ',
        groupId: 'grp_general',
        gender: 'Male',
        fatherName: 'Abdul Karim',
        motherName: 'Rahima Begum',
        fatherMobile: '01800000001',
        village: 'Mirpur',
        postOffice: 'Mirpur',
        upazila: 'Mirpur',
        district: 'Dhaka',
        passingYear: '',
        gpa: '',
        registrationNo: '',
        board: 'Dhaka',
      },
      {
        id: 'std_002',
        studentId: '2026002',
        name: 'Nusrat Jahan',
        nameBn: 'নুসরাত জাহান',
        dateOfBirth: '2014-08-12',
        roll: '02',
        class: 'ষষ্ঠ শ্রেণি',
        classId: 'cls_six',
        section: 'ক শাখা',
        sectionId: 'sec_kaa',
        session: '2026',
        sessionId: 'sess-2026-s',
        year: '2026',
        group: 'সাধারণ',
        groupId: 'grp_general',
        gender: 'Female',
        fatherName: 'Habibur Rahman',
        motherName: 'Salma Begum',
        fatherMobile: '01800000002',
        village: 'Uttara',
        postOffice: 'Uttara',
        upazila: 'Uttara',
        district: 'Dhaka',
        passingYear: '',
        gpa: '',
        registrationNo: '',
        board: 'Dhaka',
      },
    ]);
  });

  it('1. verifies exact DSHE (10 September 2026) official root activity counts: 15 Sports, 13 Co-Curricular, 8 Cultural = 36 total', () => {
    expect(OFFICIAL_SPORTS_ITEMS).toHaveLength(15);
    expect(OFFICIAL_CO_CURRICULAR_ITEMS).toHaveLength(13);
    expect(OFFICIAL_CULTURAL_ITEMS).toHaveLength(8);
    expect(OFFICIAL_CCA_ROOT_ITEMS).toHaveLength(36);

    const summary = getOfficialCcaCategoryCounts([
      ...OFFICIAL_CCA_ROOT_ITEMS,
      ...OFFICIAL_CCA_SUBTYPE_ITEMS,
    ]);

    expect(summary.totalOfficialRootItems).toBe(36);
    expect(summary.countsByCategory.SPORTS).toBe(15);
    expect(summary.countsByCategory.CO_CURRICULAR).toBe(13);
    expect(summary.countsByCategory.CULTURAL).toBe(8);
    expect(summary.subtypeChildItemsCount).toBe(OFFICIAL_CCA_SUBTYPE_ITEMS.length);

    // Ensure non-competitive co-curricular programs are not forced into competitive scoring
    const bookReading = OFFICIAL_CO_CURRICULAR_ITEMS.find((i) => i.id === 'cca_cc_06');
    const newspaperReading = OFFICIAL_CO_CURRICULAR_ITEMS.find((i) => i.id === 'cca_cc_07');
    const oneChildOneTree = OFFICIAL_CO_CURRICULAR_ITEMS.find((i) => i.id === 'cca_cc_13');
    expect(bookReading?.isCompetitive).toBe(false);
    expect(newspaperReading?.isCompetitive).toBe(false);
    expect(oneChildOneTree?.isCompetitive).toBe(false);
  });

  it('2. executes idempotent, version-aware seeding without duplicates and preserves institution-customized records', async () => {
    // First run
    const firstReport = await runCcaPhase1MigrationAndSeed({
      defaultSessionId: 'sess-2026-s',
      includeSubtypes: true,
    });

    expect(firstReport.status).toBe('completed');
    expect(firstReport.seedSummary.totalOfficialRootItems).toBe(36);
    expect(firstReport.seedSummary.countsByCategory.SPORTS).toBe(15);
    expect(firstReport.seedSummary.countsByCategory.CO_CURRICULAR).toBe(13);
    expect(firstReport.seedSummary.countsByCategory.CULTURAL).toBe(8);

    const totalAfterFirstRun = await db.ccaItemsMaster.count();
    expect(totalAfterFirstRun).toBe(36 + OFFICIAL_CCA_SUBTYPE_ITEMS.length);

    // Customize an official item and insert an institution-defined item
    await db.ccaItemsMaster.update('cca_sp_01', {
      nameBn: 'আন্তঃহাউস ফুটবল প্রতিযোগিতা',
      isCustomized: true,
    });

    const customInstituteItem: CcaItemMaster = {
      id: 'cca_inst_robotics_01',
      code: 'INST-01',
      category: 'CREATIVE_TALENT',
      parentItemId: null,
      nameBn: 'রোবোটিক্স প্রদর্শনী',
      nameEn: 'Robotics Exhibition',
      isTeamEvent: true,
      isCompetitive: true,
      defaultScoringMethod: 'JUDGE_AVERAGE',
      sourceType: 'INSTITUTION',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await db.ccaItemsMaster.put(customInstituteItem);

    // Second run — must NOT duplicate items and must NOT overwrite customized or institution items
    const secondReport = await runCcaPhase1MigrationAndSeed({
      defaultSessionId: 'sess-2026-s',
      includeSubtypes: true,
    });

    expect(secondReport.seedSummary.insertedCount).toBe(0);
    expect(secondReport.seedSummary.preservedCustomCount).toBe(1);

    const totalAfterSecondRun = await db.ccaItemsMaster.count();
    expect(totalAfterSecondRun).toBe(totalAfterFirstRun + 1);

    const preservedFootball = await db.ccaItemsMaster.get('cca_sp_01');
    expect(preservedFootball?.nameBn).toBe('আন্তঃহাউস ফুটবল প্রতিযোগিতা');

    const preservedRobotics = await db.ccaItemsMaster.get('cca_inst_robotics_01');
    expect(preservedRobotics?.nameBn).toBe('রোবোটিক্স প্রদর্শনী');
  });

  it('3. enforces normalized club membership without duplicating student attributes or allowing duplicate active membership', async () => {
    await runCcaPhase1MigrationAndSeed({ defaultSessionId: 'sess-2026-s' });

    await db.ccaClubs.put({
      id: 'club_science_01',
      code: 'CLUB-SCI',
      nameBn: 'বিজ্ঞান ক্লাব',
      nameEn: 'Science Club',
      clubType: 'CLUB',
      moderatorTeacherId: 'stf_teacher_01',
      establishedDate: '2026-01-15',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const member = await registerCcaClubMemberTransactional({
      clubId: 'club_science_01',
      sessionId: 'sess-2026-s',
      studentId: 'std_001',
      designation: 'president',
      designationBn: 'সভাপতি',
      memberRegNo: 'SCI-2026-001',
      joinDate: '2026-02-01',
    });

    expect(member.studentId).toBe('std_001');
    expect(member.enrollmentId).toBe('enr_sess-2026-s_std_001');
    // Verify no redundant student fields are copied into CcaClubMember
    expect((member as any).studentName).toBeUndefined();
    expect((member as any).roll).toBeUndefined();
    expect((member as any).className).toBeUndefined();
    expect((member as any).sectionName).toBeUndefined();

    // Attempting duplicate active membership in same club & session must fail
    await expect(
      registerCcaClubMemberTransactional({
        clubId: 'club_science_01',
        sessionId: 'sess-2026-s',
        studentId: 'std_001',
        designation: 'member',
        memberRegNo: 'SCI-2026-002',
        joinDate: '2026-02-05',
      })
    ).rejects.toThrow(/Duplicate active club membership/);
  });

  it('4. enforces division eligibility, duplicate participant prevention, transactional Chest Numbers, and historical enrollment integrity', async () => {
    await runCcaPhase1MigrationAndSeed({ defaultSessionId: 'sess-2026-s' });

    await db.ccaEventsCalendar.put({
      id: 'evt_sports_2026',
      sessionId: 'sess-2026-s',
      titleBn: 'বার্ষিক ক্রীড়া প্রতিযোগিতা ২০২৬',
      titleEn: 'Annual Sports Competition 2026',
      eventType: 'ANNUAL_SPORTS',
      startDate: '2026-03-10',
      endDate: '2026-03-12',
      venue: 'বিদ্যালয় মাঠ',
      convenerTeacherId: 'stf_pt_01',
      chestNoPrefix: 'SP-',
      nextChestSequence: 1,
      lifecycleState: 'REGISTRATION_OPEN',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Register student 1 (Class 6) in Group Ka (Class 6-7 eligible)
    const p1 = await registerCcaEventParticipantTransactional({
      eventId: 'evt_sports_2026',
      itemId: 'cca_sp_13_sub_100m',
      competitionGroupId: 'cca_grp_ka_sess-2026-s',
      studentId: 'std_001',
    });

    // Register student 2 (Class 6) in Group Ka
    const p2 = await registerCcaEventParticipantTransactional({
      eventId: 'evt_sports_2026',
      itemId: 'cca_sp_13_sub_100m',
      competitionGroupId: 'cca_grp_ka_sess-2026-s',
      studentId: 'std_002',
    });

    expect(p1.chestNo).toBe('SP-0001');
    expect(p2.chestNo).toBe('SP-0002');
    expect(p1.enrolledClassId).toBe('cls_six');
    expect(p1.enrolledRoll).toBe('05');

    // Duplicate registration in the same division & activity must be rejected
    await expect(
      registerCcaEventParticipantTransactional({
        eventId: 'evt_sports_2026',
        itemId: 'cca_sp_13_sub_100m',
        competitionGroupId: 'cca_grp_ka_sess-2026-s',
        studentId: 'std_001',
      })
    ).rejects.toThrow(/already registered/);

    // Registering a Class 6 student in Group Ga (Class 9-10 only) must be rejected
    await expect(
      registerCcaEventParticipantTransactional({
        eventId: 'evt_sports_2026',
        itemId: 'cca_sp_13_sub_100m',
        competitionGroupId: 'cca_grp_ga_sess-2026-s',
        studentId: 'std_001',
      })
    ).rejects.toThrow(/not eligible for division/);

    // Simulate promoting std_001 to Class 7, Roll 01 in Session 2027
    await db.students.update('std_001', {
      class: 'সপ্তম শ্রেণি',
      classId: 'cls_seven',
      roll: '01',
      session: '2027',
      sessionId: 'sess-2027-s',
      year: '2027',
    });

    // Historical 2026 event participant context must still report Class 6 (cls_six) and Roll 05!
    const historicalContext = await resolveParticipantHistoricalAcademicContext(p1);
    expect(historicalContext.historicalClassId).toBe('cls_six');
    expect(historicalContext.historicalRoll).toBe('05');
  });

  it('5. enforces daily assembly relational validation and prevents duplicate entries per session and date', async () => {
    const log = await recordCcaDailyAssemblyLogTransactional({
      sessionId: 'sess-2026-s',
      date: '2026-09-10',
      conductorTeacherId: 'stf_teacher_01',
      scriptureReaderStudentId: 'std_001',
      oathReaderStudentId: 'std_002',
      ptInstructorTeacherId: 'stf_pt_01',
      totalPresentStudents: 420,
      specialAnnouncement: 'বার্ষিক সাংস্কৃতিক সপ্তাহের প্রস্তুতি',
    });

    expect(log.id).toBe('cca_asm_sess-2026-s_2026-09-10');
    expect(log.headmasterVerified).toBe(false);

    // Duplicate date in the same session must be rejected
    await expect(
      recordCcaDailyAssemblyLogTransactional({
        sessionId: 'sess-2026-s',
        date: '2026-09-10',
        conductorTeacherId: 'stf_teacher_01',
        scriptureReaderStudentId: 'std_001',
        oathReaderStudentId: 'std_002',
        ptInstructorTeacherId: 'stf_pt_01',
        totalPresentStudents: 415,
      })
    ).rejects.toThrow(/already exists/);
  });

  it('6. supports clean, reversible migration rollback without affecting pre-existing ERP tables', async () => {
    await runCcaPhase1MigrationAndSeed({ defaultSessionId: 'sess-2026-s' });

    // Add a custom institution activity
    await db.ccaItemsMaster.put({
      id: 'cca_inst_custom_99',
      category: 'CULTURAL',
      parentItemId: null,
      nameBn: 'আঞ্চলিক লোকসংগীত সন্ধ্যা',
      nameEn: 'Regional Folk Music Evening',
      isTeamEvent: true,
      isCompetitive: false,
      sourceType: 'INSTITUTION',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const rollbackResult = await rollbackCcaPhase1Migration({
      preserveInstitutionItems: true,
      clearAllCcaOperationalTables: true,
    });

    expect(rollbackResult.status).toBe('rolled_back');
    expect(rollbackResult.preservedItemsCount).toBe(1);

    const remainingItems = await db.ccaItemsMaster.toArray();
    expect(remainingItems).toHaveLength(1);
    expect(remainingItems[0].id).toBe('cca_inst_custom_99');

    // Verify existing students, staff, classes, sessions are 100% untouched
    expect(await db.students.count()).toBe(2);
    expect(await db.staff.count()).toBe(2);
    expect(await db.classes.count()).toBe(4);
    expect(await db.sessions.count()).toBe(2);

    const migrationRecord = await db.schemaMigrations.get(CCA_SCHEMA_MIGRATION_VERSION);
    expect(migrationRecord?.status).toBe('rolled_back');
  });
});
