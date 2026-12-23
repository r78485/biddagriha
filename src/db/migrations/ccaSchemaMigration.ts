import { db } from '../database';
import { recordMigration } from '../migrationLedger';
import {
  seedOfficialCcaItemsIdempotent,
  buildDefaultCompetitionGroupsForSession,
  OFFICIAL_DSHE_CCA_REFERENCE,
  CCA_MASTER_SEED_VERSION,
} from '../../data/defaultCcaData';
import {
  CcaClubMember,
  CcaDailyAssemblyLog,
  CcaEventParticipant,
  CcaItemMaster,
  CcaMasterSeedResult,
  StudentEnrollmentRecord,
} from '../../types/cca';

export const CCA_SCHEMA_MIGRATION_VERSION = 1501;

export interface CcaPhase1MigrationReport {
  migrationVersion: number;
  dexieVersion: number;
  status: 'completed' | 'rolled_back';
  seedSummary: CcaMasterSeedResult;
  seededCompetitionGroupsCount: number;
  backfilledEnrollmentsCount: number;
  verifiedTables: string[];
  timestamp: string;
}

/**
 * Runs the additive, idempotent Phase 1 CCA schema verification, master activity seeding,
 * default competition division seeding, and historical session enrollment backfill.
 */
export async function runCcaPhase1MigrationAndSeed(options?: {
  institutionId?: string;
  defaultSessionId?: string;
  includeSubtypes?: boolean;
}): Promise<CcaPhase1MigrationReport> {
  const verifiedTables = [
    'enrollments',
    'ccaItemsMaster',
    'ccaClubs',
    'ccaClubMembers',
    'ccaEventsCalendar',
    'ccaCompetitionGroups',
    'ccaEventItems',
    'ccaTeamEntries',
    'ccaEventParticipants',
    'ccaJudgeScores',
    'ccaDailyAssemblyLogs',
  ];

  for (const tableName of verifiedTables) {
    const tableRef = (db as any)[tableName];
    if (!tableRef) {
      throw new Error(`[CCAM Migration] Required Dexie table '${tableName}' is missing.`);
    }
  }

  let seedSummary!: CcaMasterSeedResult;
  let seededCompetitionGroupsCount = 0;
  let backfilledEnrollmentsCount = 0;

  await db.transaction(
    'rw',
    [
      db.ccaItemsMaster,
      db.ccaCompetitionGroups,
      db.enrollments,
      db.students,
      db.sessions,
      db.classes,
    ],
    async () => {
      // 1. Idempotent, version-aware seeding of DSHE 10 September 2026 official master items
      const existingItems = await db.ccaItemsMaster.toArray();
      seedSummary = seedOfficialCcaItemsIdempotent(existingItems, {
        includeSubtypes: options?.includeSubtypes ?? true,
        institutionId: options?.institutionId,
      });
      await db.ccaItemsMaster.bulkPut(seedSummary.items);

      // 2. Seed default competition groups for active/default session if none exist for that session
      const sessions = await db.sessions.toArray();
      const targetSessionId =
        options?.defaultSessionId ||
        sessions.find((s) => s.isDefault)?.id ||
        sessions[0]?.id ||
        'sess-2026-s';

      const existingGroups = await db.ccaCompetitionGroups
        .where('sessionId')
        .equals(targetSessionId)
        .toArray();

      if (existingGroups.length === 0) {
        const defaultGroups = buildDefaultCompetitionGroupsForSession(
          targetSessionId,
          options?.institutionId
        );
        await db.ccaCompetitionGroups.bulkPut(defaultGroups);
        seededCompetitionGroupsCount = defaultGroups.length;
      }

      // 3. Backfill session-wise historical enrollment records for existing students without touching students table
      const allStudents = await db.students.toArray();
      const allClasses = await db.classes.toArray();
      const nowIso = new Date().toISOString();

      for (const student of allStudents) {
        const resolvedSessionId = student.sessionId || targetSessionId;
        const resolvedClassId =
          student.classId ||
          allClasses.find(
            (c) =>
              c.name === student.class ||
              c.nameBn === student.class ||
              c.code === student.class
          )?.id ||
          student.class;

        if (!student.id || !resolvedSessionId || !resolvedClassId) continue;

        const existingEnrollment = await db.enrollments
          .where('[studentId+sessionId]')
          .equals([student.id, resolvedSessionId])
          .first();

        if (!existingEnrollment) {
          const enrollmentRecord: StudentEnrollmentRecord = {
            id: `enr_${ resolvedSessionId }_${ student.id }`,
            institutionId: options?.institutionId,
            studentId: student.id,
            sessionId: resolvedSessionId,
            classId: resolvedClassId,
            sectionId: student.sectionId || undefined,
            groupId: student.groupId || undefined,
            roll: student.roll || '',
            status: 'active',
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          await db.enrollments.put(enrollmentRecord);
          backfilledEnrollmentsCount++;
        }
      }
    }
  );

  const migratedAt = new Date().toISOString();
  await db.schemaMigrations.put({
    version: CCA_SCHEMA_MIGRATION_VERSION,
    migratedAt,
    status: 'completed',
  });
  await recordMigration({
    version: CCA_SCHEMA_MIGRATION_VERSION,
    migratedAt,
    status: 'SUCCESS',
    description: 'Phase 1 CCAM schema and DSHE 36-activity master seed',
  });

  return {
    migrationVersion: CCA_SCHEMA_MIGRATION_VERSION,
    dexieVersion: db.verno,
    status: 'completed',
    seedSummary,
    seededCompetitionGroupsCount,
    backfilledEnrollmentsCount,
    verifiedTables,
    timestamp: migratedAt,
  };
}

/**
 * Reversible Rollback Procedure for Phase 1 CCA Schema Migration.
 * Removes official seeded master items (while optionally preserving institution-created items)
 * and marks migration 1501 as 'rolled_back' without touching any pre-existing ERP tables.
 */
export async function rollbackCcaPhase1Migration(options?: {
  preserveInstitutionItems?: boolean;
  clearAllCcaOperationalTables?: boolean;
}): Promise<{ status: 'rolled_back'; preservedItemsCount: number }> {
  const preserveInstitutionItems = options?.preserveInstitutionItems ?? true;
  const clearOperational = options?.clearAllCcaOperationalTables ?? false;

  let preservedItemsCount = 0;

  await db.transaction(
    'rw',
    [
      db.ccaItemsMaster,
      db.ccaClubs,
      db.ccaClubMembers,
      db.ccaEventsCalendar,
      db.ccaCompetitionGroups,
      db.ccaEventItems,
      db.ccaTeamEntries,
      db.ccaEventParticipants,
      db.ccaJudgeScores,
      db.ccaDailyAssemblyLogs,
    ],
    async () => {
      if (preserveInstitutionItems) {
        const allItems = await db.ccaItemsMaster.toArray();
        const toDeleteIds = allItems
          .filter(
            (item) =>
              item.sourceType === 'OFFICIAL' &&
              item.officialReference === OFFICIAL_DSHE_CCA_REFERENCE &&
              !item.isCustomized
          )
          .map((item) => item.id);
        preservedItemsCount = allItems.length - toDeleteIds.length;
        if (toDeleteIds.length > 0) {
          await db.ccaItemsMaster.bulkDelete(toDeleteIds);
        }
      } else {
        await db.ccaItemsMaster.clear();
      }

      if (clearOperational) {
        await Promise.all([
          db.ccaClubs.clear(),
          db.ccaClubMembers.clear(),
          db.ccaEventsCalendar.clear(),
          db.ccaCompetitionGroups.clear(),
          db.ccaEventItems.clear(),
          db.ccaTeamEntries.clear(),
          db.ccaEventParticipants.clear(),
          db.ccaJudgeScores.clear(),
          db.ccaDailyAssemblyLogs.clear(),
        ]);
      }
    }
  );

  const rolledBackAt = new Date().toISOString();
  await db.schemaMigrations.put({
    version: CCA_SCHEMA_MIGRATION_VERSION,
    migratedAt: rolledBackAt,
    status: 'rolled_back',
  });
  await recordMigration({
    version: CCA_SCHEMA_MIGRATION_VERSION,
    migratedAt: rolledBackAt,
    status: 'ROLLED_BACK',
    description: 'Phase 1 CCAM schema and DSHE master seed rolled back',
  });

  return {
    status: 'rolled_back',
    preservedItemsCount,
  };
}

/**
 * Ensures an immutable session-wise enrollment snapshot exists for `(studentId, sessionId)`.
 * Used by CCA club memberships and event participations so historical academic context
 * (classId, sectionId, groupId, roll) is preserved even if the student is promoted in later sessions.
 */
export async function ensureStudentSessionEnrollment(
  studentId: string,
  sessionId: string,
  institutionId?: string
): Promise<StudentEnrollmentRecord> {
  const existing = await db.enrollments
    .where('[studentId+sessionId]')
    .equals([studentId, sessionId])
    .first();

  if (existing) {
    return existing;
  }

  const student = await db.students.get(studentId);
  if (!student) {
    throw new Error(`[CCAM Relational Guard] Student not found for ID '${studentId}'.`);
  }

  const classes = await db.classes.toArray();
  const resolvedClassId =
    student.classId ||
    classes.find(
      (c) =>
        c.name === student.class || c.nameBn === student.class || c.code === student.class
    )?.id ||
    student.class;

  if (!resolvedClassId) {
    throw new Error(
      `[CCAM Relational Guard] Student '${studentId}' has no valid class reference.`
    );
  }

  const nowIso = new Date().toISOString();
  const record: StudentEnrollmentRecord = {
    id: `enr_${sessionId}_${studentId}`,
    institutionId,
    studentId,
    sessionId,
    classId: resolvedClassId,
    sectionId: student.sectionId || undefined,
    groupId: student.groupId || undefined,
    roll: student.roll || '',
    status: 'active',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await db.enrollments.put(record);
  return record;
}

/**
 * Transactional Club Member Registration (`cca_club_members`).
 * - Validates `clubId`, `sessionId`, and `studentId` foreign keys.
 * - Prevents duplicate membership in the same `(clubId, sessionId, studentId)`.
 * - Strictly forbids storing redundant student names, roll numbers, class names, or section names.
 */
export async function registerCcaClubMemberTransactional(input: {
  id?: string;
  institutionId?: string;
  clubId: string;
  sessionId: string;
  studentId: string;
  designation: string;
  designationBn?: string;
  memberRegNo: string;
  joinDate: string;
}): Promise<CcaClubMember> {
  return db.transaction(
    'rw',
    [db.ccaClubs, db.ccaClubMembers, db.students, db.sessions, db.classes, db.enrollments],
    async () => {
      const [club, session, student] = await Promise.all([
        db.ccaClubs.get(input.clubId),
        db.sessions.get(input.sessionId),
        db.students.get(input.studentId),
      ]);

      if (!club) {
        throw new Error(`[CCAM Club Guard] Club '${input.clubId}' does not exist.`);
      }
      if (!session) {
        throw new Error(`[CCAM Club Guard] Academic session '${input.sessionId}' does not exist.`);
      }
      if (!student) {
        throw new Error(`[CCAM Club Guard] Student '${input.studentId}' does not exist.`);
      }

      const duplicate = await db.ccaClubMembers
        .where('[clubId+sessionId+studentId]')
        .equals([input.clubId, input.sessionId, input.studentId])
        .first();

      if (duplicate && duplicate.status === 'active') {
        throw new Error(
          `[CCAM Club Guard] Duplicate active club membership is not allowed for student '${input.studentId}' in club '${input.clubId}' for session '${input.sessionId}'.`
        );
      }

      const enrollment = await ensureStudentSessionEnrollment(
        input.studentId,
        input.sessionId,
        input.institutionId
      );

      const nowIso = new Date().toISOString();
      // Strictly construct normalized record without copying student name, roll, class name, or section name
      const memberRecord: CcaClubMember = {
        id: input.id || `ccamem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        institutionId: input.institutionId,
        clubId: input.clubId,
        sessionId: input.sessionId,
        studentId: input.studentId,
        enrollmentId: enrollment.id,
        designation: input.designation,
        designationBn: input.designationBn,
        memberRegNo: input.memberRegNo,
        joinDate: input.joinDate,
        status: 'active',
        createdAt: duplicate?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await db.ccaClubMembers.put(memberRecord);
      return memberRecord;
    }
  );
}

/**
 * Transactional Event Participant Registration & Atomic Chest Number Generator (`cca_event_participants`).
 * - Enforces event, activity, student, and competition division (`allowedClassIds`, `allowedGenders`) eligibility.
 * - Prevents duplicate registration for the same student in the same `(eventId, itemId, competitionGroupId)`.
 * - Generates Chest Numbers uniquely and transactionally within `eventId` (never by counting frontend rows).
 * - Preserves historical enrollment references (`enrollmentId`, `enrolledClassId`, `enrolledSectionId`, `enrolledRoll`).
 */
export async function registerCcaEventParticipantTransactional(input: {
  id?: string;
  institutionId?: string;
  eventId: string;
  eventItemId?: string;
  itemId: string;
  competitionGroupId: string;
  participationType?: 'INDIVIDUAL' | 'TEAM';
  studentId: string;
  teamId?: string;
  remarks?: string;
}): Promise<CcaEventParticipant> {
  return db.transaction(
    'rw',
    [
      db.ccaEventsCalendar,
      db.ccaItemsMaster,
      db.ccaCompetitionGroups,
      db.ccaEventItems,
      db.ccaEventParticipants,
      db.students,
      db.classes,
      db.enrollments,
    ],
    async () => {
      const [event, item, group, student] = await Promise.all([
        db.ccaEventsCalendar.get(input.eventId),
        db.ccaItemsMaster.get(input.itemId),
        db.ccaCompetitionGroups.get(input.competitionGroupId),
        db.students.get(input.studentId),
      ]);

      if (!event || event.status !== 'active') {
        throw new Error(`[CCAM Event Guard] Active event '${input.eventId}' not found.`);
      }
      if (!item || item.status !== 'active') {
        throw new Error(`[CCAM Event Guard] Active CCA item '${input.itemId}' not found.`);
      }
      if (!group || group.status !== 'active') {
        throw new Error(
          `[CCAM Event Guard] Active competition division '${input.competitionGroupId}' not found.`
        );
      }
      if (!student) {
        throw new Error(`[CCAM Event Guard] Student '${input.studentId}' not found.`);
      }

      // Resolve historical session enrollment for the event's academic session
      const enrollment = await ensureStudentSessionEnrollment(
        input.studentId,
        event.sessionId,
        input.institutionId
      );

      // Enforce class eligibility against the competition group
      if (
        Array.isArray(group.allowedClassIds) &&
        group.allowedClassIds.length > 0 &&
        !group.allowedClassIds.includes(enrollment.classId)
      ) {
        throw new Error(
          `[CCAM Eligibility Guard] Student class '${enrollment.classId}' is not eligible for division '${group.nameBn}' (allowed: ${group.allowedClassIds.join(', ')}).`
        );
      }

      // Enforce gender eligibility if configured on the division
      if (
        Array.isArray(group.allowedGenders) &&
        group.allowedGenders.length > 0 &&
        student.gender &&
        !group.allowedGenders.includes(student.gender)
      ) {
        throw new Error(
          `[CCAM Eligibility Guard] Student gender '${student.gender}' is not eligible for division '${group.nameBn}'.`
        );
      }

      // Prevent duplicate registration in the same event + activity + competition division
      const existingDuplicate = await db.ccaEventParticipants
        .where('[eventId+itemId+competitionGroupId+studentId]')
        .equals([input.eventId, input.itemId, input.competitionGroupId, input.studentId])
        .first();

      if (existingDuplicate) {
        throw new Error(
          `[CCAM Duplicate Guard] Student '${input.studentId}' is already registered for activity '${item.nameBn}' in division '${group.nameBn}'.`
        );
      }

      // Transactional Chest Number generation within the event
      const existingEventParticipants = await db.ccaEventParticipants
        .where('eventId')
        .equals(input.eventId)
        .toArray();

      const usedChestNumbers = new Set(existingEventParticipants.map((p) => p.chestNo));
      const prefix = event.chestNoPrefix || '';
      let seq = event.nextChestSequence || existingEventParticipants.length + 1;

      // Advance sequence until strictly unused within the event
      let candidateChestNo = `${prefix}${String(seq).padStart(4, '0')}`;
      while (usedChestNumbers.has(candidateChestNo)) {
        seq++;
        candidateChestNo = `${prefix}${String(seq).padStart(4, '0')}`;
      }

      // Persist updated sequence counter on the event record inside the same transaction
      await db.ccaEventsCalendar.update(event.id, {
        nextChestSequence: seq + 1,
        updatedAt: new Date().toISOString(),
      });

      const nowIso = new Date().toISOString();
      const participant: CcaEventParticipant = {
        id: input.id || `ccap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        institutionId: input.institutionId,
        eventId: input.eventId,
        eventItemId: input.eventItemId,
        itemId: input.itemId,
        competitionGroupId: input.competitionGroupId,
        participationType:
          input.participationType || (item.isTeamEvent ? 'TEAM' : 'INDIVIDUAL'),
        studentId: input.studentId,
        teamId: input.teamId,
        enrollmentId: enrollment.id,
        enrolledClassId: enrollment.classId,
        enrolledSectionId: enrollment.sectionId,
        enrolledGroupId: enrollment.groupId,
        enrolledRoll: enrollment.roll,
        chestNo: candidateChestNo,
        attendance: 'REGISTERED',
        finalScore: null,
        provisionalRank: null,
        rank: null,
        resultStatus: 'PENDING',
        prizeStatus: 'NONE',
        remarks: input.remarks,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await db.ccaEventParticipants.add(participant);
      return participant;
    }
  );
}

/**
 * Transactional Daily Assembly Log Recording (`cca_daily_assembly_logs`).
 * Enforces relational teacher/student foreign keys and unique `(sessionId, date)`.
 */
export async function recordCcaDailyAssemblyLogTransactional(input: {
  id?: string;
  institutionId?: string;
  sessionId: string;
  date: string;
  conductorTeacherId: string;
  scriptureReaderStudentId: string;
  oathReaderStudentId: string;
  nationalAnthemLeadStudentId?: string;
  ptInstructorTeacherId: string;
  totalPresentStudents: number;
  specialAnnouncement?: string;
}): Promise<CcaDailyAssemblyLog> {
  return db.transaction(
    'rw',
    [db.ccaDailyAssemblyLogs, db.sessions, db.staff, db.students],
    async () => {
      const [session, conductor, ptInstructor, scriptureReader, oathReader] =
        await Promise.all([
          db.sessions.get(input.sessionId),
          db.staff.get(input.conductorTeacherId),
          db.staff.get(input.ptInstructorTeacherId),
          db.students.get(input.scriptureReaderStudentId),
          db.students.get(input.oathReaderStudentId),
        ]);

      if (!session) {
        throw new Error(`[CCAM Assembly Guard] Session '${input.sessionId}' not found.`);
      }
      if (!conductor) {
        throw new Error(
          `[CCAM Assembly Guard] Conductor teacher '${input.conductorTeacherId}' not found.`
        );
      }
      if (!ptInstructor) {
        throw new Error(
          `[CCAM Assembly Guard] PT instructor '${input.ptInstructorTeacherId}' not found.`
        );
      }
      if (!scriptureReader) {
        throw new Error(
          `[CCAM Assembly Guard] Scripture reader student '${input.scriptureReaderStudentId}' not found.`
        );
      }
      if (!oathReader) {
        throw new Error(
          `[CCAM Assembly Guard] Oath reader student '${input.oathReaderStudentId}' not found.`
        );
      }

      const duplicate = await db.ccaDailyAssemblyLogs
        .where('[sessionId+date]')
        .equals([input.sessionId, input.date])
        .first();

      if (duplicate) {
        throw new Error(
          `[CCAM Assembly Guard] Daily assembly log already exists for session '${input.sessionId}' on date '${input.date}'.`
        );
      }

      const nowIso = new Date().toISOString();
      const logRecord: CcaDailyAssemblyLog = {
        id: input.id || `cca_asm_${input.sessionId}_${input.date}`,
        institutionId: input.institutionId,
        sessionId: input.sessionId,
        date: input.date,
        conductorTeacherId: input.conductorTeacherId,
        scriptureReaderStudentId: input.scriptureReaderStudentId,
        oathReaderStudentId: input.oathReaderStudentId,
        nationalAnthemLeadStudentId: input.nationalAnthemLeadStudentId,
        ptInstructorTeacherId: input.ptInstructorTeacherId,
        totalPresentStudents: input.totalPresentStudents,
        specialAnnouncement: input.specialAnnouncement,
        headmasterVerified: false,
        status: 'submitted',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await db.ccaDailyAssemblyLogs.add(logRecord);
      return logRecord;
    }
  );
}

/**
 * Resolves a participant's historical academic context (classId, sectionId, groupId, roll)
 * using the recorded `enrollmentId` / snapshot fields on `cca_event_participants`,
 * never blindly reading the student's mutated later-session class/roll.
 */
export async function resolveParticipantHistoricalAcademicContext(
  participant: CcaEventParticipant
): Promise<{
  studentId: string;
  studentName: string;
  studentNameBn?: string;
  historicalClassId: string;
  historicalSectionId?: string;
  historicalGroupId?: string;
  historicalRoll: string;
}> {
  const [student, enrollment] = await Promise.all([
    db.students.get(participant.studentId),
    participant.enrollmentId
      ? db.enrollments.get(participant.enrollmentId)
      : Promise.resolve(undefined),
  ]);

  if (!student) {
    throw new Error(`[CCAM Historical Context] Student '${participant.studentId}' not found.`);
  }

  return {
    studentId: student.id,
    studentName: student.name,
    studentNameBn: student.nameBn,
    historicalClassId: enrollment?.classId || participant.enrolledClassId,
    historicalSectionId: enrollment?.sectionId || participant.enrolledSectionId,
    historicalGroupId: enrollment?.groupId || participant.enrolledGroupId,
    historicalRoll: enrollment?.roll ?? participant.enrolledRoll ?? '',
  };
}
