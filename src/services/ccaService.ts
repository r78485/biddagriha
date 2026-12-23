import { db } from '../db/database';
import { useAppStore } from '../store/useAppStore';
import { assertPermission } from '../security/guard';
import {
  runCcaPhase1MigrationAndSeed,
  ensureStudentSessionEnrollment,
  registerCcaClubMemberTransactional,
  registerCcaEventParticipantTransactional,
  recordCcaDailyAssemblyLogTransactional,
  resolveParticipantHistoricalAcademicContext,
} from '../db/migrations/ccaSchemaMigration';
import {
  CONFIGURABLE_CCA_CLUB_TEMPLATES,
  buildDefaultCompetitionGroupsForSession,
} from '../data/defaultCcaData';
import {
  CcaActivityCategory,
  CcaClub,
  CcaClubMember,
  CcaCompetitionGroup,
  CcaDailyAssemblyLog,
  CcaEventCalendar,
  CcaEventType,
  CcaEventItemConfig,
  CcaEventLifecycleState,
  CcaEventParticipant,
  CcaItemMaster,
  CcaJerseyAssignment,
  CcaJerseyDistributionStatus,
  CcaJerseyPreparationStatus,
  CcaJerseySize,
  CcaJudgeScore,
  CcaParticipantAttendance,
  CcaPrizeStatus,
  CcaRecordStatus,
  CcaScoringMethod,
  CcaTeamEntry,
  HydratedCcaJerseyAssignment,
} from '../types/cca';

export type { HydratedCcaJerseyAssignment };

export interface HydratedCcaClubMember extends CcaClubMember {
  studentName: string;
  studentNameBn?: string;
  studentBusinessId: string;
  historicalClassId: string;
  historicalClassNameBn: string;
  historicalSectionId?: string;
  historicalSectionNameBn?: string;
  historicalRoll: string;
}

export interface HydratedCcaParticipant extends CcaEventParticipant {
  studentName: string;
  studentNameBn?: string;
  studentBusinessId: string;
  historicalClassId: string;
  historicalClassNameBn: string;
  historicalSectionId?: string;
  historicalSectionNameBn?: string;
  historicalRoll: string;
  itemNameBn: string;
  itemCategory: CcaActivityCategory;
  groupNameBn: string;
  team?: CcaTeamEntry;
  teamMemberNamesBn?: string[];
  judgeScores: CcaJudgeScore[];
  meritRank?: number | null;
  meritPositionBn?: string;
  certificateNo?: string;
}

export interface ParticipantScoreDraftInput {
  participantId: string;
  attendance: CcaParticipantAttendance;
  finalScore?: number | null;
  performanceMetric?: string;
  directRank?: number | null;
  prizeStatus?: CcaPrizeStatus;
  remarks?: string;
}

export interface HydratedDailyAssemblyLog extends CcaDailyAssemblyLog {
  conductorTeacherNameBn: string;
  ptInstructorTeacherNameBn?: string;
  scriptureReaderStudentNameBn?: string;
  oathReaderStudentNameBn?: string;
}

export interface ScoreCalculationResult {
  updatedParticipants: CcaEventParticipant[];
  hasUnresolvedTies: boolean;
  tiePositions: number[];
  warningMessageBn?: string;
}

class CcaService {
  /**
   * Ensures official 36 DSHE items, subtypes, and default session competition divisions exist.
   */
  async ensureInitialized(defaultSessionId?: string, institutionId?: string) {
    const count = await db.ccaItemsMaster.count();
    if (count < 36) {
      await runCcaPhase1MigrationAndSeed({
        defaultSessionId,
        institutionId,
        includeSubtypes: true,
      });
    } else if (defaultSessionId) {
      const existingGroups = await db.ccaCompetitionGroups
        .where('sessionId')
        .equals(defaultSessionId)
        .count();
      if (existingGroups === 0) {
        const defaults = buildDefaultCompetitionGroupsForSession(
          defaultSessionId,
          institutionId
        );
        await db.ccaCompetitionGroups.bulkPut(defaults);
      }
    }
  }

  // ============================================================================
  // 1. MASTER ACTIVITIES (`cca_items_master`)
  // ============================================================================

  async getMasterItems(filters?: {
    category?: CcaActivityCategory | 'ALL';
    sourceType?: 'OFFICIAL' | 'INSTITUTION' | 'ALL';
    status?: CcaRecordStatus | 'ALL';
    rootOnly?: boolean;
  }): Promise<CcaItemMaster[]> {
    let items = await db.ccaItemsMaster.toArray();

    if (filters?.category && filters.category !== 'ALL') {
      items = items.filter((i) => i.category === filters.category);
    }
    if (filters?.sourceType && filters.sourceType !== 'ALL') {
      items = items.filter((i) => i.sourceType === filters.sourceType);
    }
    if (filters?.status && filters.status !== 'ALL') {
      items = items.filter((i) => i.status === filters.status);
    }
    if (filters?.rootOnly) {
      items = items.filter((i) => !i.parentItemId);
    }

    return items.sort((a, b) => {
      if (a.category !== b.category) return a.category.localeCompare(b.category);
      if ((a.officialSerialNo || 999) !== (b.officialSerialNo || 999)) {
        return (a.officialSerialNo || 999) - (b.officialSerialNo || 999);
      }
      return a.nameBn.localeCompare(b.nameBn, 'bn');
    });
  }

  async saveMasterItem(input: {
    id?: string;
    code?: string;
    category: CcaActivityCategory;
    parentItemId?: string | null;
    nameBn: string;
    nameEn?: string;
    isTeamEvent: boolean;
    isCompetitive: boolean;
    defaultScoringMethod?: CcaScoringMethod;
    status?: CcaRecordStatus;
  }): Promise<CcaItemMaster> {
    assertPermission('cca:manage_master', 'cca_items_master');

    const cleanNameBn = input.nameBn?.trim();
    if (!cleanNameBn) {
      throw new Error('কার্যক্রমের বাংলা নাম প্রদান করা আবশ্যক।');
    }

    const nowIso = new Date().toISOString();
    const existing = input.id ? await db.ccaItemsMaster.get(input.id) : undefined;

    const record: CcaItemMaster = {
      id:
        existing?.id ||
        input.id ||
        `cca_inst_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      code: input.code?.trim() || existing?.code || `CCA-${Date.now().toString().slice(-4)}`,
      category: input.category,
      parentItemId: input.parentItemId ?? existing?.parentItemId ?? null,
      nameBn: cleanNameBn,
      nameEn: input.nameEn?.trim() || existing?.nameEn || cleanNameBn,
      isTeamEvent: Boolean(input.isTeamEvent),
      isCompetitive: Boolean(input.isCompetitive),
      defaultScoringMethod:
        input.defaultScoringMethod ||
        existing?.defaultScoringMethod ||
        (input.isCompetitive ? 'JUDGE_AVERAGE' : 'PARTICIPATION_ONLY'),
      sourceType: existing ? existing.sourceType : 'INSTITUTION',
      officialReference: existing?.officialReference,
      officialSerialNo: existing?.officialSerialNo,
      seedVersion: existing?.seedVersion,
      isCustomized: existing?.sourceType === 'OFFICIAL' ? true : existing?.isCustomized,
      status: input.status || existing?.status || 'active',
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    await db.ccaItemsMaster.put(record);
    return record;
  }

  async getOfficialSummaryCounts(): Promise<{
    sports: number;
    coCurricular: number;
    cultural: number;
    totalOfficial: number;
  }> {
    const items = await db.ccaItemsMaster.toArray();
    const officialRoots = items.filter(
      (i) => i.sourceType === 'OFFICIAL' && !i.parentItemId
    );
    const sports = officialRoots.filter((i) => i.category === 'SPORTS').length;
    const coCurricular = officialRoots.filter((i) => i.category === 'CO_CURRICULAR').length;
    const cultural = officialRoots.filter((i) => i.category === 'CULTURAL').length;
    return {
      sports,
      coCurricular,
      cultural,
      totalOfficial: sports + coCurricular + cultural,
    };
  }

  // ============================================================================
  // 2. COMPETITION GROUPS / DIVISIONS (`cca_competition_groups`)
  // ============================================================================

  async getCompetitionGroups(
    sessionId: string,
    eventId?: string | null
  ): Promise<CcaCompetitionGroup[]> {
    if (!sessionId) return [];
    let groups = await db.ccaCompetitionGroups
      .where('sessionId')
      .equals(sessionId)
      .toArray();

    if (groups.length === 0) {
      const defaults = buildDefaultCompetitionGroupsForSession(sessionId);
      await db.ccaCompetitionGroups.bulkPut(defaults);
      groups = defaults;
    }

    if (eventId) {
      groups = groups.filter((g) => !g.eventId || g.eventId === eventId);
    }

    return groups.filter((g) => g.status === 'active');
  }

  async saveCompetitionGroup(input: {
    id?: string;
    sessionId: string;
    eventId?: string | null;
    code: string;
    nameBn: string;
    nameEn?: string;
    allowedClassIds: string[];
    allowedGenders?: ('Male' | 'Female' | 'Other')[];
    maxItemsPerStudent?: number;
    status?: CcaRecordStatus;
  }): Promise<CcaCompetitionGroup> {
    assertPermission('cca:manage_events', 'cca_competition_groups');

    if (!input.sessionId) {
      throw new Error('শিক্ষাবর্ষ নির্বাচন করা আবশ্যক।');
    }
    if (!input.nameBn?.trim()) {
      throw new Error('প্রতিযোগিতা বিভাগের নাম (বাংলা) প্রদান করা আবশ্যক।');
    }
    if (!Array.isArray(input.allowedClassIds) || input.allowedClassIds.length === 0) {
      throw new Error('বিভাগের জন্য অন্তত একটি অনুমোদিত শ্রেণি নির্বাচন করুন।');
    }

    const nowIso = new Date().toISOString();
    const existing = input.id ? await db.ccaCompetitionGroups.get(input.id) : undefined;

    const record: CcaCompetitionGroup = {
      id:
        existing?.id ||
        input.id ||
        `cca_grp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sessionId: input.sessionId,
      eventId: input.eventId ?? existing?.eventId ?? null,
      code: input.code?.trim() || existing?.code || `GRP-${Date.now().toString().slice(-3)}`,
      nameBn: input.nameBn.trim(),
      nameEn: input.nameEn?.trim() || existing?.nameEn,
      allowedClassIds: input.allowedClassIds,
      allowedGenders: input.allowedGenders,
      maxItemsPerStudent: input.maxItemsPerStudent,
      status: input.status || existing?.status || 'active',
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    await db.ccaCompetitionGroups.put(record);
    return record;
  }

  // ============================================================================
  // 3. ANNUAL CCA CALENDAR & EVENT SETUP (`cca_events_calendar` & `cca_event_items`)
  // ============================================================================

  async getEventsBySession(sessionId: string): Promise<CcaEventCalendar[]> {
    if (!sessionId) return [];
    const events = await db.ccaEventsCalendar
      .where('sessionId')
      .equals(sessionId)
      .toArray();
    return events.sort((a, b) => a.startDate.localeCompare(b.startDate));
  }

  async getEventsCalendar(sessionId: string): Promise<CcaEventCalendar[]> {
    return this.getEventsBySession(sessionId);
  }

  async saveEventCalendar(input: {
    id?: string;
    sessionId: string;
    titleBn: string;
    titleEn?: string;
    eventType: CcaEventCalendar['eventType'];
    startDate: string;
    endDate: string;
    venue?: string;
    convenerTeacherId: string;
    coConvenerTeacherId?: string;
    chestNoPrefix?: string;
    lifecycleState?: CcaEventLifecycleState;
    status?: CcaRecordStatus;
    remarks?: string;
  }): Promise<CcaEventCalendar> {
    assertPermission('cca:manage_events', 'cca_events_calendar');

    if (!input.sessionId) {
      throw new Error('শিক্ষাবর্ষ নির্বাচন করা আবশ্যক।');
    }
    if (!input.titleBn?.trim()) {
      throw new Error('ইভেন্ট বা অনুষ্ঠানের শিরোনাম (বাংলা) প্রদান করা আবশ্যক।');
    }
    if (!input.convenerTeacherId) {
      throw new Error('আহ্বায়ক শিক্ষক নির্বাচন করা আবশ্যক।');
    }
    if (!input.startDate || !input.endDate) {
      throw new Error('শুরু ও শেষের তারিখ প্রদান করা আবশ্যক।');
    }
    if (input.startDate > input.endDate) {
      throw new Error('শেষের তারিখ শুরুর তারিখের পূর্বে হতে পারবে না।');
    }

    const [session, convener] = await Promise.all([
      db.sessions.get(input.sessionId),
      db.staff.get(input.convenerTeacherId),
    ]);

    if (!session) {
      throw new Error('নির্বাচিত শিক্ষাবর্ষ ডাটাবেসে পাওয়া যায়নি।');
    }
    if (!convener) {
      throw new Error('নির্বাচিত আহ্বায়ক শিক্ষক ডাটাবেসে পাওয়া যায়নি।');
    }

    const nowIso = new Date().toISOString();
    const existing = input.id ? await db.ccaEventsCalendar.get(input.id) : undefined;

    const record: CcaEventCalendar = {
      id:
        existing?.id ||
        input.id ||
        `cca_evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sessionId: input.sessionId,
      titleBn: input.titleBn.trim(),
      titleEn: input.titleEn?.trim() || existing?.titleEn,
      eventType: input.eventType,
      startDate: input.startDate,
      endDate: input.endDate,
      venue: input.venue?.trim() || existing?.venue || 'বিদ্যালয় প্রাঙ্গণ',
      convenerTeacherId: input.convenerTeacherId,
      coConvenerTeacherId: input.coConvenerTeacherId || existing?.coConvenerTeacherId,
      chestNoPrefix:
        input.chestNoPrefix !== undefined
          ? input.chestNoPrefix.trim()
          : existing?.chestNoPrefix ?? '',
      nextChestSequence: existing?.nextChestSequence || 1,
      lifecycleState: input.lifecycleState || existing?.lifecycleState || 'PLANNED',
      status: input.status || existing?.status || 'active',
      remarks: input.remarks ?? existing?.remarks,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    await db.ccaEventsCalendar.put(record);
    return record;
  }

  async updateEventLifecycle(
    eventId: string,
    lifecycleState: CcaEventLifecycleState
  ): Promise<CcaEventCalendar> {
    assertPermission('cca:manage_events', 'cca_events_calendar');
    const existing = await db.ccaEventsCalendar.get(eventId);
    if (!existing) {
      throw new Error('ইভেন্ট পাওয়া যায়নি।');
    }
    const updated: CcaEventCalendar = {
      ...existing,
      lifecycleState,
      updatedAt: new Date().toISOString(),
    };
    await db.ccaEventsCalendar.put(updated);
    return updated;
  }

  async attachActivityToEvent(input: {
    id?: string;
    eventId: string;
    itemId: string;
    competitionGroupId: string;
    scoringMethod?: CcaScoringMethod;
    maxScore?: number;
    unitLabelBn?: string;
    allowTies?: boolean;
    judgeTeacherIds?: string[];
    scheduledDate?: string;
    scheduledTime?: string;
    venue?: string;
  }): Promise<CcaEventItemConfig> {
    assertPermission('cca:manage_events', 'cca_event_items');

    const [event, item, group] = await Promise.all([
      db.ccaEventsCalendar.get(input.eventId),
      db.ccaItemsMaster.get(input.itemId),
      db.ccaCompetitionGroups.get(input.competitionGroupId),
    ]);

    if (!event) throw new Error('ইভেন্ট পাওয়া যায়নি।');
    if (!item) throw new Error('কার্যক্রম/আইটেম পাওয়া যায়নি।');
    if (!group) throw new Error('প্রতিযোগিতা বিভাগ পাওয়া যায়নি।');

    const duplicate = await db.ccaEventItems
      .where('[eventId+itemId+competitionGroupId]')
      .equals([input.eventId, input.itemId, input.competitionGroupId])
      .first();

    if (duplicate && duplicate.id !== input.id) {
      return duplicate;
    }

    const nowIso = new Date().toISOString();
    const record: CcaEventItemConfig = {
      id:
        duplicate?.id ||
        input.id ||
        `ccaei_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      eventId: input.eventId,
      itemId: input.itemId,
      competitionGroupId: input.competitionGroupId,
      isTeamEvent: item.isTeamEvent,
      isCompetitive: item.isCompetitive,
      scoringMethod:
        input.scoringMethod ||
        duplicate?.scoringMethod ||
        item.defaultScoringMethod ||
        (item.isCompetitive ? 'JUDGE_AVERAGE' : 'PARTICIPATION_ONLY'),
      maxScore: input.maxScore ?? duplicate?.maxScore ?? 100,
      unitLabelBn:
        input.unitLabelBn ??
        duplicate?.unitLabelBn ??
        (item.defaultScoringMethod === 'TIME_ASC'
          ? 'সেকেন্ড'
          : item.defaultScoringMethod === 'DISTANCE_DESC'
          ? 'মিটার'
          : 'নম্বর'),
      allowTies: input.allowTies ?? duplicate?.allowTies ?? false,
      judgeTeacherIds: input.judgeTeacherIds ?? duplicate?.judgeTeacherIds ?? [],
      scheduledDate: input.scheduledDate ?? duplicate?.scheduledDate ?? event.startDate,
      scheduledTime: input.scheduledTime ?? duplicate?.scheduledTime,
      venue: input.venue ?? duplicate?.venue ?? event.venue,
      resultStatus: duplicate?.resultStatus || 'PENDING',
      status: 'active',
      createdAt: duplicate?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    await db.ccaEventItems.put(record);
    return record;
  }

  async getEventItems(eventId: string): Promise<CcaEventItemConfig[]> {
    if (!eventId) return [];
    return db.ccaEventItems.where('eventId').equals(eventId).toArray();
  }

  async deleteEventItem(eventItemId: string): Promise<void> {
    assertPermission('cca:manage_events', 'cca_event_items');
    const existing = await db.ccaEventItems.get(eventItemId);
    if (!existing) return;
    if (existing.resultStatus === 'APPROVED' || existing.resultStatus === 'PUBLISHED') {
      throw new Error('এই কার্যক্রমের ফলাফল চূড়ান্তভাবে অনুমোদিত/প্রকাশিত রয়েছে। এটি মুছে ফেলা যাবে না।');
    }

    const participants = await db.ccaEventParticipants
      .where('eventItemId')
      .equals(eventItemId)
      .toArray();

    for (const p of participants) {
      if (p.teamId) {
        await db.ccaTeamEntries.delete(p.teamId);
      }
      await db.ccaJudgeScores.where('participantId').equals(p.id).delete();
      await db.ccaJerseyAssignments.where('participantId').equals(p.id).delete();
      await db.ccaEventParticipants.delete(p.id);
    }

    await db.ccaEventItems.delete(eventItemId);
  }

  async deleteEventCalendar(eventId: string, force = false): Promise<void> {
    assertPermission('cca:manage_events', 'cca_events_calendar');
    const existing = await db.ccaEventsCalendar.get(eventId);
    if (!existing) return;

    const eventItems = await db.ccaEventItems.where('eventId').equals(eventId).toArray();
    const hasApprovedResults = eventItems.some(
      (ei) => ei.resultStatus === 'APPROVED' || ei.resultStatus === 'PUBLISHED'
    );
    if (hasApprovedResults && !force) {
      throw new Error('এই ইভেন্টের ফলাফল চূড়ান্তভাবে অনুমোদিত/প্রকাশিত রয়েছে। এটি মুছে ফেলা যাবে না।');
    }

    const participants = await db.ccaEventParticipants.where('eventId').equals(eventId).toArray();
    for (const p of participants) {
      if (p.teamId) {
        await db.ccaTeamEntries.delete(p.teamId);
      }
      await db.ccaJudgeScores.where('participantId').equals(p.id).delete();
      await db.ccaJerseyAssignments.where('participantId').equals(p.id).delete();
      await db.ccaEventParticipants.delete(p.id);
    }

    await db.ccaJerseyAssignments.where('eventId').equals(eventId).delete();
    await db.ccaEventItems.where('eventId').equals(eventId).delete();
    await db.ccaEventsCalendar.delete(eventId);
  }

  async deleteMasterItem(itemId: string): Promise<void> {
    assertPermission('cca:manage_events', 'cca_items_master');
    const existing = await db.ccaItemsMaster.get(itemId);
    if (!existing) return;
    if (existing.sourceType === 'OFFICIAL') {
      throw new Error('মাউশি কর্তৃক নির্ধারিত সরকারি কার্যক্রম তালিকা থেকে মুছে ফেলা যাবে না।');
    }
    await db.ccaEventItems.where('itemId').equals(itemId).delete();
    await db.ccaItemsMaster.delete(itemId);
  }

  // ============================================================================
  // 4. CLUBS, SCOUTS & GUIDES MANAGEMENT (`cca_clubs` & `cca_club_members`)
  // ============================================================================

  async getClubs(includeInactive = false): Promise<CcaClub[]> {
    const clubs = await db.ccaClubs.toArray();
    return includeInactive ? clubs : clubs.filter((c) => c.status === 'active');
  }

  async saveClub(input: {
    id?: string;
    code?: string;
    nameBn: string;
    nameEn?: string;
    clubType?: CcaClub['clubType'];
    moderatorTeacherId: string;
    assistantTeacherId?: string;
    establishedDate?: string;
    descriptionBn?: string;
    status?: CcaRecordStatus;
  }): Promise<CcaClub> {
    assertPermission('cca:manage_clubs', 'cca_clubs');

    if (!input.nameBn?.trim()) {
      throw new Error('ক্লাব বা ইউনিটের নাম (বাংলা) প্রদান করা আবশ্যক।');
    }
    if (!input.moderatorTeacherId) {
      throw new Error('ক্লাব মডারেটর বা দায়িত্বপ্রাপ্ত শিক্ষক নির্বাচন করা আবশ্যক।');
    }

    const moderator = await db.staff.get(input.moderatorTeacherId);
    if (!moderator) {
      throw new Error('নির্বাচিত মডারেটর শিক্ষক ডাটাবেসে পাওয়া যায়নি।');
    }

    const nowIso = new Date().toISOString();
    const existing = input.id ? await db.ccaClubs.get(input.id) : undefined;

    const record: CcaClub = {
      id:
        existing?.id ||
        input.id ||
        `ccaclub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      code: input.code?.trim() || existing?.code || `CLB-${Date.now().toString().slice(-3)}`,
      nameBn: input.nameBn.trim(),
      nameEn: input.nameEn?.trim() || existing?.nameEn,
      clubType: input.clubType || existing?.clubType || 'CLUB',
      moderatorTeacherId: input.moderatorTeacherId,
      assistantTeacherId: input.assistantTeacherId || existing?.assistantTeacherId,
      establishedDate:
        input.establishedDate || existing?.establishedDate || nowIso.slice(0, 10),
      descriptionBn: input.descriptionBn ?? existing?.descriptionBn,
      sourceType: existing?.sourceType || 'INSTITUTION',
      status: input.status || existing?.status || 'active',
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    await db.ccaClubs.put(record);
    return record;
  }

  async createSuggestedClubFromTemplate(
    templateCode: string,
    moderatorTeacherId: string,
    assistantTeacherId?: string
  ): Promise<CcaClub> {
    assertPermission('cca:manage_clubs', 'cca_clubs');
    const template = CONFIGURABLE_CCA_CLUB_TEMPLATES.find((t) => t.code === templateCode);
    if (!template) {
      throw new Error('নির্বাচিত ক্লাব টেমপ্লেট পাওয়া যায়নি।');
    }

    const existing = (await db.ccaClubs.toArray()).find(
      (c) => c.code === template.code || c.nameBn === template.nameBn
    );
    if (existing) {
      return existing;
    }

    return this.saveClub({
      code: template.code,
      nameBn: template.nameBn,
      nameEn: template.nameEn,
      clubType: template.clubType,
      moderatorTeacherId,
      assistantTeacherId,
    });
  }

  /**
   * Bulk or single club member enrollment following:
   * Session -> Class -> Section -> Student Selection -> Club -> Designation -> Save
   */
  async enrollClubMembersBulk(input: {
    clubId: string;
    sessionId: string;
    studentIds: string[];
    designation: string;
    designationBn?: string;
    joinDate: string;
  }): Promise<{
    enrolled: CcaClubMember[];
    skippedDuplicateStudentIds: string[];
  }> {
    assertPermission('cca:manage_clubs', 'cca_club_members');

    if (!input.clubId) throw new Error('ক্লাব নির্বাচন করা আবশ্যক।');
    if (!input.sessionId) throw new Error('শিক্ষাবর্ষ নির্বাচন করা আবশ্যক।');
    if (!Array.isArray(input.studentIds) || input.studentIds.length === 0) {
      throw new Error('অন্তত একজন শিক্ষার্থী নির্বাচন করুন।');
    }

    const club = await db.ccaClubs.get(input.clubId);
    if (!club) throw new Error('নির্বাচিত ক্লাব পাওয়া যায়নি।');

    const existingMembersInClubSession = await db.ccaClubMembers
      .where('[clubId+sessionId]')
      .equals([input.clubId, input.sessionId])
      .toArray();

    let nextSeq = existingMembersInClubSession.length + 1;
    const prefix = club.code || 'CLB';

    const enrolled: CcaClubMember[] = [];
    const skippedDuplicateStudentIds: string[] = [];

    for (const studentId of input.studentIds) {
      const existing = existingMembersInClubSession.find(
        (m) => m.studentId === studentId && m.status === 'active'
      );
      if (existing) {
        skippedDuplicateStudentIds.push(studentId);
        continue;
      }

      const memberRegNo = `${prefix}-${String(nextSeq).padStart(4, '0')}`;
      nextSeq++;

      const created = await registerCcaClubMemberTransactional({
        clubId: input.clubId,
        sessionId: input.sessionId,
        studentId,
        designation: input.designation || 'member',
        designationBn: input.designationBn,
        memberRegNo,
        joinDate: input.joinDate || new Date().toISOString().slice(0, 10),
      });
      enrolled.push(created);
      existingMembersInClubSession.push(created);
    }

    return { enrolled, skippedDuplicateStudentIds };
  }

  async updateClubMember(
    memberId: string,
    patch: {
      designation?: string;
      designationBn?: string;
      memberRegNo?: string;
      joinDate?: string;
      status?: CcaClubMember['status'];
    }
  ): Promise<CcaClubMember> {
    assertPermission('cca:manage_clubs', 'cca_club_members');
    const existing = await db.ccaClubMembers.get(memberId);
    if (!existing) {
      throw new Error('সদস্যের তথ্য পাওয়া যায়নি।');
    }

    const updated: CcaClubMember = {
      ...existing,
      ...(patch.designation ? { designation: patch.designation } : {}),
      ...(patch.designationBn !== undefined ? { designationBn: patch.designationBn } : {}),
      ...(patch.memberRegNo ? { memberRegNo: patch.memberRegNo.trim() } : {}),
      ...(patch.joinDate ? { joinDate: patch.joinDate } : {}),
      ...(patch.status ? { status: patch.status } : {}),
      updatedAt: new Date().toISOString(),
    };

    await db.ccaClubMembers.put(updated);
    return updated;
  }

  async deleteClubMember(memberId: string): Promise<void> {
    assertPermission('cca:manage_clubs', 'cca_club_members');
    await db.ccaClubMembers.delete(memberId);
  }

  async deleteClub(clubId: string): Promise<void> {
    assertPermission('cca:manage_clubs', 'cca_clubs');
    const existing = await db.ccaClubs.get(clubId);
    if (!existing) return;
    await db.ccaClubMembers.where('clubId').equals(clubId).delete();
    await db.ccaClubs.delete(clubId);
  }

  async getClubMembersHydrated(
    clubId: string,
    sessionId: string
  ): Promise<HydratedCcaClubMember[]> {
    if (!clubId || !sessionId) return [];

    const [members, students, enrollments, classes, sections] = await Promise.all([
      db.ccaClubMembers.where('[clubId+sessionId]').equals([clubId, sessionId]).toArray(),
      db.students.toArray(),
      db.enrollments.where('sessionId').equals(sessionId).toArray(),
      db.classes.toArray(),
      db.sections.toArray(),
    ]);

    const studentMap = new Map(students.map((s) => [s.id, s]));
    const enrollmentById = new Map(enrollments.map((e) => [e.id, e]));
    const enrollmentByStudent = new Map(enrollments.map((e) => [e.studentId, e]));
    const classMap = new Map(classes.map((c) => [c.id, c]));
    const sectionMap = new Map(sections.map((s) => [s.id, s]));

    return members.map((m) => {
      const student = studentMap.get(m.studentId);
      const enr =
        (m.enrollmentId ? enrollmentById.get(m.enrollmentId) : undefined) ||
        enrollmentByStudent.get(m.studentId);
      const clsId = enr?.classId || student?.classId || '';
      const secId = enr?.sectionId || student?.sectionId || '';
      const clsObj = classMap.get(clsId);
      const secObj = sectionMap.get(secId);

      return {
        ...m,
        studentName: student?.name || '',
        studentNameBn: student?.nameBn || student?.name || '',
        studentBusinessId: student?.studentId || '',
        historicalClassId: clsId,
        historicalClassNameBn: clsObj?.nameBn || clsObj?.name || student?.class || '',
        historicalSectionId: secId,
        historicalSectionNameBn: secObj?.nameBn || secObj?.name || student?.section || '',
        historicalRoll: enr?.roll ?? student?.roll ?? '',
      };
    }).sort((a, b) => {
      const numA = parseInt(a.historicalRoll, 10);
      const numB = parseInt(b.historicalRoll, 10);
      if (!isNaN(numA) && !isNaN(numB)) {
        return numA - numB;
      }
      return a.historicalRoll.localeCompare(b.historicalRoll);
    });
  }

  // ============================================================================
  // 5. COMPETITION PARTICIPANT & TEAM REGISTRATION (`cca_event_participants`)
  // ============================================================================

  async registerParticipantsBulk(input: {
    eventId: string;
    eventItemId?: string;
    itemId: string;
    competitionGroupId: string;
    studentIds: string[];
    remarks?: string;
  }): Promise<{
    registered: CcaEventParticipant[];
    errors: { studentId: string; message: string }[];
  }> {
    assertPermission('cca:register_participants', 'cca_event_participants');

    if (!Array.isArray(input.studentIds) || input.studentIds.length === 0) {
      throw new Error('অংশগ্রহণকারী হিসেবে নিবন্ধনের জন্য অন্তত একজন শিক্ষার্থী নির্বাচন করুন।');
    }

    // Ensure eventItem config exists for this event + item + division
    const eventItem = await this.attachActivityToEvent({
      eventId: input.eventId,
      itemId: input.itemId,
      competitionGroupId: input.competitionGroupId,
    });

    const registered: CcaEventParticipant[] = [];
    const errors: { studentId: string; message: string }[] = [];

    for (const studentId of input.studentIds) {
      try {
        const participant = await registerCcaEventParticipantTransactional({
          eventId: input.eventId,
          eventItemId: input.eventItemId || eventItem.id,
          itemId: input.itemId,
          competitionGroupId: input.competitionGroupId,
          participationType: 'INDIVIDUAL',
          studentId,
          remarks: input.remarks,
        });
        registered.push(participant);
      } catch (err: any) {
        errors.push({
          studentId,
          message: err?.message || 'নিবন্ধন ব্যর্থ হয়েছে।',
        });
      }
    }

    return { registered, errors };
  }

  /**
   * Registers a normalized team entry (`cca_team_entries`) and creates its corresponding
   * participant registration (`cca_event_participants`) with a transactional Chest Number.
   */
  async registerTeamEntry(input: {
    eventId: string;
    eventItemId?: string;
    itemId: string;
    competitionGroupId: string;
    teamNameBn: string;
    teamNameEn?: string;
    captainStudentId: string;
    memberStudentIds: string[];
    houseOrSectionId?: string;
    remarks?: string;
  }): Promise<{ team: CcaTeamEntry; participant: CcaEventParticipant }> {
    assertPermission('cca:register_participants', 'cca_event_participants');

    if (!input.teamNameBn?.trim()) {
      throw new Error('দলের নাম (বাংলা) প্রদান করা আবশ্যক।');
    }
    if (!input.captainStudentId) {
      throw new Error('দলনেতা (Captain) নির্বাচন করা আবশ্যক।');
    }

    const uniqueMemberIds = Array.from(
      new Set([input.captainStudentId, ...(input.memberStudentIds || [])])
    );
    if (uniqueMemberIds.length < 2) {
      throw new Error('দলীয় ইভেন্টে দলনেতাসহ অন্তত ২ জন সদস্য নির্বাচন করা আবশ্যক।');
    }

    const [event, group] = await Promise.all([
      db.ccaEventsCalendar.get(input.eventId),
      db.ccaCompetitionGroups.get(input.competitionGroupId),
    ]);

    if (!event) throw new Error('ইভেন্ট পাওয়া যায়নি।');
    if (!group) throw new Error('প্রতিযোগিতা বিভাগ পাওয়া যায়নি।');

    // Validate all team members' session enrollments and division eligibility
    const memberEnrollmentIds: string[] = [];
    for (const memberStudentId of uniqueMemberIds) {
      const enrollment = await ensureStudentSessionEnrollment(
        memberStudentId,
        event.sessionId
      );
      if (
        Array.isArray(group.allowedClassIds) &&
        group.allowedClassIds.length > 0 &&
        !group.allowedClassIds.includes(enrollment.classId)
      ) {
        const student = await db.students.get(memberStudentId);
        throw new Error(
          `শিক্ষার্থী '${student?.nameBn || student?.name || memberStudentId}' নির্বাচিত বিভাগের (${group.nameBn}) অনুমোদিত শ্রেণির অন্তর্ভুক্ত নয়।`
        );
      }
      memberEnrollmentIds.push(enrollment.id);
    }

    // Check that none of the members are already on another team in the same event + item + division
    const existingTeams = await db.ccaTeamEntries
      .where('[eventId+itemId+competitionGroupId]')
      .equals([input.eventId, input.itemId, input.competitionGroupId])
      .toArray();

    for (const existingTeam of existingTeams) {
      const overlap = existingTeam.memberStudentIds.find((id) =>
        uniqueMemberIds.includes(id)
      );
      if (overlap) {
        const student = await db.students.get(overlap);
        throw new Error(
          `শিক্ষার্থী '${student?.nameBn || student?.name || overlap}' ইতিমধ্যে '${existingTeam.teamNameBn}' দলে নিবন্ধিত রয়েছে।`
        );
      }
    }

    const eventItem = await this.attachActivityToEvent({
      eventId: input.eventId,
      itemId: input.itemId,
      competitionGroupId: input.competitionGroupId,
    });

    const nowIso = new Date().toISOString();
    const team: CcaTeamEntry = {
      id: `ccateam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      eventId: input.eventId,
      eventItemId: input.eventItemId || eventItem.id,
      itemId: input.itemId,
      competitionGroupId: input.competitionGroupId,
      teamNameBn: input.teamNameBn.trim(),
      teamNameEn: input.teamNameEn?.trim(),
      captainStudentId: input.captainStudentId,
      memberStudentIds: uniqueMemberIds,
      memberEnrollmentIds,
      houseOrSectionId: input.houseOrSectionId,
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await db.ccaTeamEntries.put(team);

    const participant = await registerCcaEventParticipantTransactional({
      eventId: input.eventId,
      eventItemId: team.eventItemId,
      itemId: input.itemId,
      competitionGroupId: input.competitionGroupId,
      participationType: 'TEAM',
      studentId: input.captainStudentId,
      teamId: team.id,
      remarks: input.remarks,
    });

    return { team, participant };
  }

  async getEventParticipantsHydrated(
    eventIdOrFilter:
      | string
      | {
          eventId: string;
          itemId?: string;
          competitionGroupId?: string;
        },
    filters?: {
      itemId?: string;
      competitionGroupId?: string;
    }
  ): Promise<HydratedCcaParticipant[]> {
    const eventId =
      typeof eventIdOrFilter === 'string'
        ? eventIdOrFilter
        : eventIdOrFilter?.eventId || '';
    const effectiveFilters =
      typeof eventIdOrFilter === 'string' ? filters : eventIdOrFilter;

    if (!eventId) return [];

    let participants = await db.ccaEventParticipants
      .where('eventId')
      .equals(eventId)
      .toArray();

    if (effectiveFilters?.itemId && effectiveFilters.itemId !== 'ALL') {
      participants = participants.filter((p) => p.itemId === effectiveFilters.itemId);
    }
    if (
      effectiveFilters?.competitionGroupId &&
      effectiveFilters.competitionGroupId !== 'ALL'
    ) {
      participants = participants.filter(
        (p) => p.competitionGroupId === effectiveFilters.competitionGroupId
      );
    }

    const [students, classes, sections, items, groups, teams, judgeScores] =
      await Promise.all([
        db.students.toArray(),
        db.classes.toArray(),
        db.sections.toArray(),
        db.ccaItemsMaster.toArray(),
        db.ccaCompetitionGroups.toArray(),
        db.ccaTeamEntries.where('eventId').equals(eventId).toArray(),
        db.ccaJudgeScores.where('eventId').equals(eventId).toArray(),
      ]);

    const studentMap = new Map(students.map((s) => [s.id, s]));
    const classMap = new Map(classes.map((c) => [c.id, c]));
    const sectionMap = new Map(sections.map((s) => [s.id, s]));
    const itemMap = new Map(items.map((i) => [i.id, i]));
    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const teamMap = new Map(teams.map((t) => [t.id, t]));

    const hydrated: HydratedCcaParticipant[] = [];

    for (const p of participants) {
      const hist = await resolveParticipantHistoricalAcademicContext(p);
      const student = studentMap.get(p.studentId);
      const clsObj = classMap.get(hist.historicalClassId);
      const secObj = hist.historicalSectionId
        ? sectionMap.get(hist.historicalSectionId)
        : undefined;
      const itemObj = itemMap.get(p.itemId);
      const grpObj = groupMap.get(p.competitionGroupId);
      const teamObj = p.teamId ? teamMap.get(p.teamId) : undefined;
      const teamMemberNamesBn = teamObj
        ? teamObj.memberStudentIds.map((id) => {
            const st = studentMap.get(id);
            return st?.nameBn || st?.name || id;
          })
        : undefined;

      const pScores = judgeScores.filter((js) => js.participantId === p.id);

      hydrated.push({
        ...p,
        studentName: hist.studentName,
        studentNameBn: hist.studentNameBn || hist.studentName,
        studentBusinessId: student?.studentId || '',
        historicalClassId: hist.historicalClassId,
        historicalClassNameBn: clsObj?.nameBn || clsObj?.name || hist.historicalClassId,
        historicalSectionId: hist.historicalSectionId,
        historicalSectionNameBn: secObj?.nameBn || secObj?.name || '',
        historicalRoll: hist.historicalRoll,
        itemNameBn: itemObj?.nameBn || p.itemId,
        itemCategory: itemObj?.category || 'SPORTS',
        groupNameBn: grpObj?.nameBn || p.competitionGroupId,
        team: teamObj,
        teamMemberNamesBn,
        judgeScores: pScores,
      });
    }

    return hydrated.sort((a, b) => a.chestNo.localeCompare(b.chestNo));
  }

  async removeParticipant(participantId: string): Promise<void> {
    assertPermission('cca:register_participants', 'cca_event_participants');
    const existing = await db.ccaEventParticipants.get(participantId);
    if (!existing) return;
    if (existing.resultStatus === 'APPROVED' || existing.resultStatus === 'PUBLISHED') {
      throw new Error('চূড়ান্ত অনুমোদিত বা প্রকাশিত ফলাফলের নিবন্ধন মুছে ফেলা যাবে না।');
    }
    if (existing.teamId) {
      await db.ccaTeamEntries.delete(existing.teamId);
    }
    await db.ccaJudgeScores.where('participantId').equals(participantId).delete();
    await db.ccaJerseyAssignments.where('participantId').equals(participantId).delete();
    await db.ccaEventParticipants.delete(participantId);
  }

  async removeParticipantsBulk(participantIds: string[]): Promise<number> {
    assertPermission('cca:register_participants', 'cca_event_participants');
    if (!Array.isArray(participantIds) || participantIds.length === 0) return 0;
    let deletedCount = 0;
    for (const pid of participantIds) {
      await this.removeParticipant(pid);
      deletedCount++;
    }
    return deletedCount;
  }

  // ============================================================================
  // 6. SCORE, JUDGE EVALUATION & RANKING ENGINE
  // ============================================================================

  /**
   * Saves an individual judge's score sheet entry (`cca_judge_scores`)
   * and recalculates the participant's aggregated score according to `scoringMethod`.
   */
  async submitJudgeScore(input: {
    eventId: string;
    eventItemId?: string;
    participantId: string;
    judgeStaffId: string;
    criteriaScores?: CcaJudgeScore['criteriaScores'];
    totalScore: number;
    remarks?: string;
  }): Promise<CcaJudgeScore> {
    assertPermission('cca:enter_scores', 'cca_judge_scores');

    const [participant, judge] = await Promise.all([
      db.ccaEventParticipants.get(input.participantId),
      db.staff.get(input.judgeStaffId),
    ]);

    if (!participant) {
      throw new Error('অংশগ্রহণকারীর তথ্য পাওয়া যায়নি।');
    }
    if (!judge) {
      throw new Error('নির্বাচিত বিচারক (শিক্ষক) ডাটাবেসে পাওয়া যায়নি।');
    }
    if (
      participant.resultStatus === 'APPROVED' ||
      participant.resultStatus === 'PUBLISHED'
    ) {
      throw new Error(
        'চূড়ান্ত অনুমোদিত বা প্রকাশিত ফলাফলের নম্বর পরিবর্তন করা যাবে না।'
      );
    }

    const existing = await db.ccaJudgeScores
      .where('[participantId+judgeStaffId]')
      .equals([input.participantId, input.judgeStaffId])
      .first();

    const nowIso = new Date().toISOString();
    const scoreRecord: CcaJudgeScore = {
      id:
        existing?.id ||
        `ccajs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      eventId: input.eventId,
      eventItemId: input.eventItemId || participant.eventItemId,
      participantId: input.participantId,
      judgeStaffId: input.judgeStaffId,
      criteriaScores: input.criteriaScores,
      totalScore: Number(input.totalScore),
      remarks: input.remarks,
      submittedAt: existing?.submittedAt || nowIso,
      updatedAt: nowIso,
    };

    await db.ccaJudgeScores.put(scoreRecord);

    // Recalculate aggregated score across all judges for this participant
    const allJudgeScores = await db.ccaJudgeScores
      .where('participantId')
      .equals(input.participantId)
      .toArray();

    const eventItem = participant.eventItemId
      ? await db.ccaEventItems.get(participant.eventItemId)
      : undefined;

    const method = eventItem?.scoringMethod || 'JUDGE_AVERAGE';
    if (allJudgeScores.length > 0) {
      const sum = allJudgeScores.reduce((acc, s) => acc + Number(s.totalScore || 0), 0);
      const aggregated =
        method === 'JUDGE_SUM'
          ? Number(sum.toFixed(2))
          : Number((sum / allJudgeScores.length).toFixed(2));

      await db.ccaEventParticipants.update(participant.id, {
        finalScore: aggregated,
        attendance:
          participant.attendance === 'REGISTERED' ? 'PRESENT' : participant.attendance,
        updatedAt: nowIso,
      });
    }

    return scoreRecord;
  }

  /**
   * Saves participant attendance & scores and computes provisional rankings
   * according to the explicit `scoringMethod` and `allowTies` configuration.
   * Never silently publishes final results!
   */
  async saveScoresAndCalculateProvisionalRanks(input: {
    eventId: string;
    itemId: string;
    competitionGroupId: string;
    scoringMethod: CcaScoringMethod;
    allowTies: boolean;
    entries: {
      participantId: string;
      attendance: CcaParticipantAttendance;
      finalScore?: number | null;
      performanceMetric?: string;
      directRank?: number | null;
      prizeStatus?: CcaPrizeStatus;
      remarks?: string;
    }[];
  }): Promise<ScoreCalculationResult> {
    assertPermission('cca:enter_scores', 'cca_event_participants');

    const eventItem = await this.attachActivityToEvent({
      eventId: input.eventId,
      itemId: input.itemId,
      competitionGroupId: input.competitionGroupId,
      scoringMethod: input.scoringMethod,
      allowTies: input.allowTies,
    });

    if (
      eventItem.resultStatus === 'APPROVED' ||
      eventItem.resultStatus === 'PUBLISHED'
    ) {
      throw new Error(
        'এই ইভেন্টের ফলাফল ইতিমধ্যে চূড়ান্ত অনুমোদিত/প্রকাশিত হয়েছে। অনুমোদিত ফলাফল সরাসরি পরিবর্তন করা যাবে না।'
      );
    }

    const nowIso = new Date().toISOString();
    const updatedParticipants: CcaEventParticipant[] = [];

    for (const entry of input.entries) {
      const existing = await db.ccaEventParticipants.get(entry.participantId);
      if (!existing) continue;

      const isEligibleForRank =
        entry.attendance === 'PRESENT' || entry.attendance === 'REGISTERED';

      const numericScore =
        entry.finalScore !== undefined &&
        entry.finalScore !== null &&
        !Number.isNaN(Number(entry.finalScore))
          ? Number(entry.finalScore)
          : null;

      updatedParticipants.push({
        ...existing,
        attendance: entry.attendance,
        finalScore: isEligibleForRank ? numericScore : null,
        performanceMetric: entry.performanceMetric ?? existing.performanceMetric,
        provisionalRank:
          input.scoringMethod === 'DIRECT_RANK' && isEligibleForRank
            ? entry.directRank ?? null
            : null,
        rank: null, // Never silently set final rank during provisional calculation
        isTie: false,
        resultStatus: 'PROVISIONAL',
        prizeStatus: entry.prizeStatus || existing.prizeStatus || 'NONE',
        remarks: entry.remarks ?? existing.remarks,
        updatedAt: nowIso,
      });
    }

    // Compute provisional ranks based on explicit scoringMethod
    const tiePositions = new Set<number>();

    if (input.scoringMethod === 'PARTICIPATION_ONLY') {
      for (const p of updatedParticipants) {
        p.provisionalRank = null;
        p.isTie = false;
      }
    } else if (input.scoringMethod === 'DIRECT_RANK') {
      const rankCounts = new Map<number, number>();
      for (const p of updatedParticipants) {
        if (
          (p.attendance === 'PRESENT' || p.attendance === 'REGISTERED') &&
          p.provisionalRank &&
          p.provisionalRank > 0
        ) {
          rankCounts.set(p.provisionalRank, (rankCounts.get(p.provisionalRank) || 0) + 1);
        } else {
          p.provisionalRank = null;
        }
      }
      for (const p of updatedParticipants) {
        if (p.provisionalRank && (rankCounts.get(p.provisionalRank) || 0) > 1) {
          p.isTie = true;
          if (p.provisionalRank <= 3) {
            tiePositions.add(p.provisionalRank);
          }
        }
      }
    } else {
      // Numeric ranking: TIME_ASC (lower is better) vs POINTS / DISTANCE_DESC / JUDGE_AVERAGE / JUDGE_SUM (higher is better)
      const rankable = updatedParticipants.filter(
        (p) =>
          (p.attendance === 'PRESENT' || p.attendance === 'REGISTERED') &&
          typeof p.finalScore === 'number' &&
          !Number.isNaN(p.finalScore) &&
          (input.scoringMethod !== 'TIME_ASC' || p.finalScore > 0)
      );

      rankable.sort((a, b) => {
        if (input.scoringMethod === 'TIME_ASC') {
          return (a.finalScore as number) - (b.finalScore as number);
        }
        return (b.finalScore as number) - (a.finalScore as number);
      });

      // Assign standard dense competition ranks with tie detection
      let currentRank = 0;
      let lastScore: number | null = null;
      const scoreCounts = new Map<number, number>();
      for (const r of rankable) {
        scoreCounts.set(r.finalScore as number, (scoreCounts.get(r.finalScore as number) || 0) + 1);
      }

      for (const r of rankable) {
        const sc = r.finalScore as number;
        if (lastScore === null || sc !== lastScore) {
          currentRank++;
          lastScore = sc;
        }
        r.provisionalRank = currentRank;
        const isTied = (scoreCounts.get(sc) || 0) > 1;
        r.isTie = isTied;
        if (isTied && currentRank <= 3) {
          tiePositions.add(currentRank);
        }
      }

      // Non-rankable (absent/disqualified/withdrawn) get null provisionalRank
      const rankableIds = new Set(rankable.map((r) => r.id));
      for (const p of updatedParticipants) {
        if (!rankableIds.has(p.id)) {
          p.provisionalRank = null;
          p.isTie = false;
        }
      }
    }

    await db.ccaEventParticipants.bulkPut(updatedParticipants);
    await db.ccaEventItems.update(eventItem.id, {
      scoringMethod: input.scoringMethod,
      allowTies: input.allowTies,
      resultStatus: 'PROVISIONAL',
      updatedAt: nowIso,
    });

    const tieList = Array.from(tiePositions).sort((a, b) => a - b);
    const hasUnresolvedTies = !input.allowTies && tieList.length > 0;

    return {
      updatedParticipants,
      hasUnresolvedTies,
      tiePositions: tieList,
      warningMessageBn: hasUnresolvedTies
        ? `এই ইভেন্টে মেধা তালিকার শীর্ষ স্থানে (${tieList.join(', ')} নং স্থান) সমতা (Tie) রয়েছে। ফলাফল যাচাই ও চূড়ান্ত করার পূর্বে টাই-ব্রেকার নিষ্পত্তি করুন অথবা 'যৌথ স্থান অনুমোদন (Allow Ties)' সক্রিয় করুন।`
        : undefined,
    };
  }

  /**
   * Step 1 of Controlled Publication: Teacher/Convener Result Verification
   */
  async verifyEventDivisionResults(input: {
    eventId: string;
    itemId: string;
    competitionGroupId: string;
    verifiedByStaffId?: string;
  }): Promise<CcaEventItemConfig> {
    assertPermission('cca:verify_results', 'cca_event_items');

    const eventItem = await db.ccaEventItems
      .where('[eventId+itemId+competitionGroupId]')
      .equals([input.eventId, input.itemId, input.competitionGroupId])
      .first();

    if (!eventItem) {
      throw new Error('ইভেন্টের কার্যক্রম কনফিগারেশন পাওয়া যায়নি।');
    }

    const participants = await db.ccaEventParticipants
      .where('[eventId+itemId+competitionGroupId]')
      .equals([input.eventId, input.itemId, input.competitionGroupId])
      .toArray();

    if (participants.length === 0) {
      throw new Error('কোনো অংশগ্রহণকারী নিবন্ধিত নেই।');
    }

    // Check for conflicting duplicate top positions when allowTies is false
    if (!eventItem.allowTies && eventItem.scoringMethod !== 'PARTICIPATION_ONLY') {
      const rankFreq = new Map<number, number>();
      for (const p of participants) {
        if (p.provisionalRank && p.provisionalRank <= 3) {
          rankFreq.set(p.provisionalRank, (rankFreq.get(p.provisionalRank) || 0) + 1);
        }
      }
      for (const [rk, count] of rankFreq.entries()) {
        if (count > 1) {
          throw new Error(
            `মেধা তালিকার ${rk} নং স্থানে একাধিক প্রতিযোগীর সমতা (Tie) রয়েছে। সমতা অনুমোদন (Allow Ties) ছাড়া ফলাফল যাচাই করা যাবে না।`
          );
        }
      }
    }

    const nowIso = new Date().toISOString();
    const verifiedParticipants = participants.map((p) => ({
      ...p,
      rank: p.provisionalRank ?? null,
      resultStatus: 'VERIFIED' as const,
      updatedAt: nowIso,
    }));

    await db.ccaEventParticipants.bulkPut(verifiedParticipants);

    const updatedItem: CcaEventItemConfig = {
      ...eventItem,
      resultStatus: 'VERIFIED',
      verifiedByStaffId: input.verifiedByStaffId,
      verifiedAt: nowIso,
      updatedAt: nowIso,
    };
    await db.ccaEventItems.put(updatedItem);
    return updatedItem;
  }

  /**
   * Step 2 of Controlled Publication: Final Headmaster/Admin Approval & Publication
   */
  async approveAndPublishDivisionResults(input: {
    eventId: string;
    itemId: string;
    competitionGroupId: string;
    approvedByStaffId?: string;
    publishedByUserId?: string;
    publishImmediately?: boolean;
  }): Promise<CcaEventItemConfig> {
    assertPermission('cca:approve_publish_results', 'cca_event_items');

    let eventItem = await db.ccaEventItems
      .where('[eventId+itemId+competitionGroupId]')
      .equals([input.eventId, input.itemId, input.competitionGroupId])
      .first();

    if (!eventItem) {
      throw new Error('ইভেন্টের কার্যক্রম কনফিগারেশন পাওয়া যায়নি।');
    }

    // If not yet verified, run verification checks first (including tie protection)
    if (eventItem.resultStatus !== 'VERIFIED' && eventItem.resultStatus !== 'APPROVED') {
      eventItem = await this.verifyEventDivisionResults({
        eventId: input.eventId,
        itemId: input.itemId,
        competitionGroupId: input.competitionGroupId,
        verifiedByStaffId: input.approvedByStaffId,
      });
    }

    const participants = await db.ccaEventParticipants
      .where('[eventId+itemId+competitionGroupId]')
      .equals([input.eventId, input.itemId, input.competitionGroupId])
      .toArray();

    const publishNow = input.publishImmediately ?? true;
    const targetStatus = publishNow ? 'PUBLISHED' : 'APPROVED';
    const nowIso = new Date().toISOString();

    const finalizedParticipants = participants.map((p, idx) => {
      const finalRank = p.rank ?? p.provisionalRank ?? null;
      const isWinner = finalRank !== null && finalRank >= 1 && finalRank <= 3;
      const isParticipationEligible =
        eventItem!.scoringMethod === 'PARTICIPATION_ONLY' && p.attendance === 'PRESENT';

      const prizeStatus: CcaPrizeStatus =
        p.prizeStatus && p.prizeStatus !== 'NONE'
          ? p.prizeStatus
          : isWinner
          ? 'ELIGIBLE'
          : 'NONE';

      const certificateSerialNo =
        p.certificateSerialNo ||
        (isWinner || isParticipationEligible
          ? `CERT-${input.eventId.slice(-4).toUpperCase()}-${p.chestNo}-${idx + 1}`
          : undefined);

      return {
        ...p,
        rank: finalRank,
        resultStatus: targetStatus as CcaEventParticipant['resultStatus'],
        prizeStatus,
        certificateSerialNo,
        updatedAt: nowIso,
      };
    });

    await db.ccaEventParticipants.bulkPut(finalizedParticipants);

    const updatedItem: CcaEventItemConfig = {
      ...eventItem,
      resultStatus: targetStatus,
      approvedByStaffId: input.approvedByStaffId || eventItem.approvedByStaffId,
      approvedAt: nowIso,
      ...(publishNow
        ? {
            publishedByUserId: input.publishedByUserId,
            publishedAt: nowIso,
          }
        : {}),
      updatedAt: nowIso,
    };

    await db.ccaEventItems.put(updatedItem);
    return updatedItem;
  }

  async updateParticipantPrizeStatus(
    participantId: string,
    prizeStatus: CcaPrizeStatus
  ): Promise<CcaEventParticipant> {
    assertPermission('cca:verify_results', 'cca_event_participants');
    const existing = await db.ccaEventParticipants.get(participantId);
    if (!existing) {
      throw new Error('অংশগ্রহণকারীর তথ্য পাওয়া যায়নি।');
    }

    const nowIso = new Date().toISOString();
    const updated: CcaEventParticipant = {
      ...existing,
      prizeStatus,
      prizeReceivedAt: prizeStatus === 'DISTRIBUTED' ? nowIso : existing.prizeReceivedAt,
      updatedAt: nowIso,
    };

    await db.ccaEventParticipants.put(updated);
    return updated;
  }

  // ============================================================================
  // 7. DAILY ASSEMBLY REGISTER (`cca_daily_assembly_logs`)
  // ============================================================================

  async getDailyAssemblyLogsBySession(sessionId: string): Promise<CcaDailyAssemblyLog[]> {
    if (!sessionId) return [];
    const logs = await db.ccaDailyAssemblyLogs
      .where('sessionId')
      .equals(sessionId)
      .toArray();
    return logs.sort((a, b) => b.date.localeCompare(a.date));
  }

  async getDailyAssemblyLogsHydrated(
    sessionId: string
  ): Promise<HydratedDailyAssemblyLog[]> {
    const [logs, staffList, studentList] = await Promise.all([
      this.getDailyAssemblyLogsBySession(sessionId),
      db.staff.toArray(),
      db.students.toArray(),
    ]);

    const staffMap = new Map(staffList.map((s) => [s.id, s]));
    const studentMap = new Map(studentList.map((s) => [s.id, s]));

    return logs.map((log) => {
      const cond = staffMap.get(log.conductorTeacherId);
      const pt = log.ptInstructorTeacherId
        ? staffMap.get(log.ptInstructorTeacherId)
        : undefined;
      const scrip = log.scriptureReaderStudentId
        ? studentMap.get(log.scriptureReaderStudentId)
        : undefined;
      const oath = log.oathReaderStudentId
        ? studentMap.get(log.oathReaderStudentId)
        : undefined;

      return {
        ...log,
        conductorTeacherNameBn: cond?.nameBn || cond?.name || log.conductorTeacherId,
        ptInstructorTeacherNameBn: pt?.nameBn || pt?.name || undefined,
        scriptureReaderStudentNameBn: scrip?.nameBn || scrip?.name || undefined,
        oathReaderStudentNameBn: oath?.nameBn || oath?.name || undefined,
      };
    });
  }

  async saveDailyAssemblyLog(input: {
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
    assertPermission('cca:manage_assembly', 'cca_daily_assembly_logs');

    if (!input.sessionId) throw new Error('শিক্ষাবর্ষ নির্বাচন করা আবশ্যক।');
    if (!input.date) throw new Error('সমাবেশের তারিখ প্রদান করা আবশ্যক।');
    if (!input.conductorTeacherId) {
      throw new Error('সমাবেশ পরিচালনাকারী শিক্ষক নির্বাচন করা আবশ্যক।');
    }
    if (!input.scriptureReaderStudentId) {
      throw new Error('পবিত্র ধর্মগ্রন্থ পাঠকারী শিক্ষার্থী নির্বাচন করা আবশ্যক।');
    }
    if (!input.oathReaderStudentId) {
      throw new Error('শপথ বাক্য পাঠকারী শিক্ষার্থী নির্বাচন করা আবশ্যক।');
    }
    if (!input.ptInstructorTeacherId) {
      throw new Error('পিটি (শারীরিক কসরত) শিক্ষক নির্বাচন করা আবশ্যক।');
    }
    if (
      typeof input.totalPresentStudents !== 'number' ||
      Number.isNaN(input.totalPresentStudents) ||
      input.totalPresentStudents < 0
    ) {
      throw new Error('উপস্থিত শিক্ষার্থীর সঠিক সংখ্যা প্রদান করুন।');
    }

    // If updating an existing record by ID
    if (input.id) {
      const existing = await db.ccaDailyAssemblyLogs.get(input.id);
      if (existing) {
        if (existing.headmasterVerified) {
          throw new Error(
            'প্রধান শিক্ষক কর্তৃক প্রত্যয়িত সমাবেশ লগ পরিবর্তন করা যাবে না।'
          );
        }
        const updated: CcaDailyAssemblyLog = {
          ...existing,
          date: input.date,
          conductorTeacherId: input.conductorTeacherId,
          scriptureReaderStudentId: input.scriptureReaderStudentId,
          oathReaderStudentId: input.oathReaderStudentId,
          nationalAnthemLeadStudentId: input.nationalAnthemLeadStudentId,
          ptInstructorTeacherId: input.ptInstructorTeacherId,
          totalPresentStudents: Number(input.totalPresentStudents),
          specialAnnouncement: input.specialAnnouncement?.trim(),
          updatedAt: new Date().toISOString(),
        };
        await db.ccaDailyAssemblyLogs.put(updated);
        return updated;
      }
    }

    return recordCcaDailyAssemblyLogTransactional({
      institutionId: input.institutionId,
      sessionId: input.sessionId,
      date: input.date,
      conductorTeacherId: input.conductorTeacherId,
      scriptureReaderStudentId: input.scriptureReaderStudentId,
      oathReaderStudentId: input.oathReaderStudentId,
      nationalAnthemLeadStudentId: input.nationalAnthemLeadStudentId,
      ptInstructorTeacherId: input.ptInstructorTeacherId,
      totalPresentStudents: Number(input.totalPresentStudents),
      specialAnnouncement: input.specialAnnouncement?.trim(),
    });
  }

  async verifyDailyAssemblyLog(
    logId: string,
    verifiedByStaffId?: string,
    verifiedByUserId?: string
  ): Promise<CcaDailyAssemblyLog> {
    assertPermission('cca:verify_assembly', 'cca_daily_assembly_logs');

    const existing = await db.ccaDailyAssemblyLogs.get(logId);
    if (!existing) {
      throw new Error('সমাবেশ লগ পাওয়া যায়নি।');
    }

    // Resolve Headmaster relationally if verifiedByStaffId is not explicitly passed
    let resolvedVerifierStaffId = verifiedByStaffId;
    if (!resolvedVerifierStaffId) {
      const allStaff = await db.staff.toArray();
      const headmaster = allStaff.find(
        (s) =>
          s.designationId === 'des_head_teacher' ||
          s.designation === 'Head Teacher' ||
          s.designationBn === 'প্রধান শিক্ষক'
      );
      resolvedVerifierStaffId = headmaster?.id;
    }

    const nowIso = new Date().toISOString();
    const verified: CcaDailyAssemblyLog = {
      ...existing,
      headmasterVerified: true,
      verifiedByStaffId: resolvedVerifierStaffId,
      verifiedByUserId,
      verifiedAt: nowIso,
      status: 'verified',
      updatedAt: nowIso,
    };

    await db.ccaDailyAssemblyLogs.put(verified);
    return verified;
  }

  async deleteDailyAssemblyLog(logId: string): Promise<void> {
    assertPermission('cca:manage_assembly', 'cca_daily_assembly_logs');
    const existing = await db.ccaDailyAssemblyLogs.get(logId);
    if (!existing) return;
    if (existing.headmasterVerified) {
      throw new Error('প্রধান শিক্ষক কর্তৃক প্রত্যয়িত সমাবেশ লগ মুছে ফেলা যাবে না।');
    }
    await db.ccaDailyAssemblyLogs.delete(logId);
  }

  /**
   * Relationally aggregates a student's complete Co-Curricular Profile for a given session
   * (preserving historical enrollment context, club memberships, individual & team participations,
   * and daily assembly leadership roles).
   */
  async getStudentCcaProfileHydrated(studentId: string, sessionId: string) {
    assertPermission('view:activities', 'cca_event_participants');

    const student = await db.students.get(studentId);
    if (!student) {
      throw new Error('শিক্ষার্থীর রেকর্ড পাওয়া যায়নি।');
    }

    const [
      classes,
      sections,
      enrollments,
      clubs,
      allSessionClubMembers,
      events,
      masterItems,
      groups,
      allParticipants,
      allTeams,
      assemblyLogs,
    ] = await Promise.all([
      db.classes.toArray(),
      db.sections.toArray(),
      db.enrollments.where('sessionId').equals(sessionId).toArray(),
      db.ccaClubs.toArray(),
      db.ccaClubMembers.where('sessionId').equals(sessionId).toArray(),
      db.ccaEventsCalendar.where('sessionId').equals(sessionId).toArray(),
      db.ccaItemsMaster.toArray(),
      db.ccaCompetitionGroups.where('sessionId').equals(sessionId).toArray(),
      db.ccaEventParticipants.toArray(),
      db.ccaTeamEntries.toArray(),
      db.ccaDailyAssemblyLogs.where('sessionId').equals(sessionId).toArray(),
    ]);

    const classMap = new Map(classes.map((c) => [c.id, c]));
    const sectionMap = new Map(sections.map((s) => [s.id, s]));
    const clubMap = new Map(clubs.map((c) => [c.id, c]));
    const eventMap = new Map(events.map((e) => [e.id, e]));
    const itemMap = new Map(masterItems.map((i) => [i.id, i]));
    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const teamMap = new Map(allTeams.map((t) => [t.id, t]));

    const enrollment = enrollments.find((e) => e.studentId === studentId);

    // 1. Club memberships in this session
    const sessionClubMembers = allSessionClubMembers.filter((m) => m.studentId === studentId);

    const clubMemberships = sessionClubMembers.map((cm) => {
      const club = clubMap.get(cm.clubId);
      return {
        clubNameBn: club?.nameBn || cm.clubId,
        memberRegNo: cm.memberRegNo,
        designationBn: cm.designationBn || cm.designation,
        joinDate: cm.joinDate,
        status: cm.status,
      };
    });

    // 2. Event participations (both individual and as member of a team!)
    const sessionEventIds = new Set(events.map((e) => e.id));
    const studentTeamIds = new Set(
      allTeams
        .filter(
          (t) =>
            sessionEventIds.has(t.eventId) &&
            (t.captainStudentId === studentId ||
              (Array.isArray(t.memberStudentIds) && t.memberStudentIds.includes(studentId)))
        )
        .map((t) => t.id)
    );

    const studentParticipations = allParticipants.filter(
      (p) =>
        sessionEventIds.has(p.eventId) &&
        (p.studentId === studentId || (p.teamId && studentTeamIds.has(p.teamId)))
    );

    // Resolve historical class/section/roll from enrollment first, then participant snapshot, then student fallback
    const firstPart = studentParticipations.find((p) => p.studentId === studentId);
    const resolvedClassId =
      enrollment?.classId || firstPart?.enrolledClassId || student.classId || '';
    const resolvedSectionId =
      enrollment?.sectionId || firstPart?.enrolledSectionId || student.sectionId || '';
    const resolvedRoll =
      enrollment?.roll || firstPart?.enrolledRoll || student.roll || '';

    const clsObj = classMap.get(resolvedClassId);
    const secObj = sectionMap.get(resolvedSectionId);

    const historicalClassNameBn = clsObj?.nameBn || clsObj?.name || student.class || '';
    const historicalSectionNameBn = secObj?.nameBn || secObj?.name || student.section || '';

    const participations = studentParticipations.map((p) => {
      const ev = eventMap.get(p.eventId);
      const item = itemMap.get(p.itemId);
      const grp = groupMap.get(p.competitionGroupId);
      const team = p.teamId ? teamMap.get(p.teamId) : undefined;

      return {
        eventTitleBn: ev?.titleBn || p.eventId,
        eventDate: ev?.startDate || '',
        itemNameBn: team ? `${item?.nameBn || p.itemId} (${team.teamNameBn})` : item?.nameBn || p.itemId,
        category: item?.category || 'SPORTS',
        groupNameBn: grp?.nameBn || p.competitionGroupId,
        chestNo: p.chestNo,
        attendance: p.attendance,
        finalScore: p.finalScore ?? null,
        performanceMetric: p.performanceMetric,
        rank: p.rank ?? null,
        resultStatus: p.resultStatus || 'DRAFT',
        certificateNo: p.certificateSerialNo,
      };
    });

    // 3. Daily assembly leadership roles
    const assemblyRoles: Array<{ date: string; roleBn: string }> = [];
    for (const log of assemblyLogs) {
      if (log.scriptureReaderStudentId === studentId) {
        assemblyRoles.push({ date: log.date, roleBn: 'পবিত্র ধর্মগ্রন্থ পাঠ' });
      }
      if (log.oathReaderStudentId === studentId) {
        assemblyRoles.push({ date: log.date, roleBn: 'জাতীয় শপথ বাক্য পাঠ' });
      }
      if (log.nationalAnthemLeadStudentId === studentId) {
        assemblyRoles.push({ date: log.date, roleBn: 'জাতীয় সংগীত পরিচালনা' });
      }
    }

    return {
      student,
      historicalClassNameBn,
      historicalSectionNameBn,
      historicalRoll: resolvedRoll,
      clubMemberships,
      participations,
      assemblyRoles,
    };
  }

  /**
   * 4. SPORTS JERSEY MANAGEMENT METHODS
   */

  /**
   * Retrieves hydrated sports jersey assignments with student, class, section, roll, chest no, item, and team details.
   */
  async getJerseyAssignments(filters: {
    eventId?: string;
    itemId?: string;
    teamId?: string;
    sessionId?: string;
    competitionGroupId?: string;
  }): Promise<HydratedCcaJerseyAssignment[]> {
    assertPermission('view:activities', 'cca_jersey_assignments');

    let assignments = await db.ccaJerseyAssignments.toArray();

    if (filters.sessionId) {
      assignments = assignments.filter((a) => a.sessionId === filters.sessionId);
    }
    if (filters.eventId) {
      assignments = assignments.filter((a) => a.eventId === filters.eventId);
    }
    if (filters.itemId && filters.itemId !== 'ALL') {
      assignments = assignments.filter((a) => a.itemId === filters.itemId);
    }
    if (filters.teamId && filters.teamId !== 'ALL') {
      assignments = assignments.filter((a) => a.teamId === filters.teamId);
    }
    if (filters.competitionGroupId && filters.competitionGroupId !== 'ALL') {
      assignments = assignments.filter((a) => a.competitionGroupId === filters.competitionGroupId);
    }

    if (assignments.length === 0) return [];

    const [students, classes, sections, items, events, groups, teams, participants] =
      await Promise.all([
        db.students.toArray(),
        db.classes.toArray(),
        db.sections.toArray(),
        db.ccaItemsMaster.toArray(),
        db.ccaEventsCalendar.toArray(),
        db.ccaCompetitionGroups.toArray(),
        db.ccaTeamEntries.toArray(),
        db.ccaEventParticipants.toArray(),
      ]);

    const studentMap = new Map<string, any>();
    for (const s of students) {
      if (s.id) studentMap.set(s.id, s);
      if (s.studentId) studentMap.set(s.studentId, s);
    }
    const storeStudents = useAppStore.getState().students || [];
    for (const s of storeStudents) {
      if (s.id && !studentMap.has(s.id)) studentMap.set(s.id, s);
      if (s.studentId && !studentMap.has(s.studentId)) studentMap.set(s.studentId, s);
    }

    const classMap = new Map(classes.map((c) => [c.id, c]));
    const sectionMap = new Map(sections.map((s) => [s.id, s]));
    const itemMap = new Map(items.map((i) => [i.id, i]));
    const eventMap = new Map(events.map((e) => [e.id, e]));
    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const teamMap = new Map(teams.map((t) => [t.id, t]));
    const participantMap = new Map(participants.map((p) => [p.id, p]));

    const hydrated: HydratedCcaJerseyAssignment[] = [];

    for (const a of assignments) {
      let student = studentMap.get(a.studentId);
      const participant = participantMap.get(a.participantId);
      if (!student && participant?.studentId) {
        student = studentMap.get(participant.studentId);
      }
      const item = itemMap.get(a.itemId);
      const ev = eventMap.get(a.eventId);
      const grp = a.competitionGroupId ? groupMap.get(a.competitionGroupId) : undefined;
      const team = a.teamId ? teamMap.get(a.teamId) : undefined;

      let histClassId = student?.classId || '';
      let histSecId = student?.sectionId || '';
      let histRoll = student?.roll || '';

      if (participant) {
        try {
          const hist = await resolveParticipantHistoricalAcademicContext(participant);
          histClassId = hist.historicalClassId || histClassId;
          histSecId = hist.historicalSectionId || histSecId;
          histRoll = hist.historicalRoll || histRoll;
        } catch {
          // ignore
        }
      }

      const clsObj = classMap.get(histClassId);
      const secObj = histSecId ? sectionMap.get(histSecId) : undefined;

      const resolvedName = student?.name || '';
      let resolvedNameBn = student?.nameBn || student?.name || '';
      if (!resolvedNameBn || resolvedNameBn === a.studentId || resolvedNameBn.startsWith('SP-') || resolvedNameBn.startsWith('sp-')) {
        resolvedNameBn = resolvedName || 'শিক্ষার্থী';
      }

      hydrated.push({
        ...a,
        studentName: resolvedName || a.studentId,
        studentNameBn: resolvedNameBn || 'শিক্ষার্থী',
        historicalClassNameBn: clsObj?.nameBn || clsObj?.name || histClassId,
        historicalSectionNameBn: secObj?.nameBn || secObj?.name || '',
        historicalRoll: histRoll,
        chestNo: participant?.chestNo || '',
        teamNameBn: team?.teamNameBn,
        itemNameBn: item?.nameBn || a.itemId,
        eventTitleBn: ev?.titleBn || a.eventId,
        groupNameBn: grp?.nameBn,
      });
    }

    return hydrated.sort((x, y) => {
      const numX = parseInt(x.jerseyNo, 10);
      const numY = parseInt(y.jerseyNo, 10);
      if (!isNaN(numX) && !isNaN(numY)) {
        return numX - numY;
      }
      return x.jerseyNo.localeCompare(y.jerseyNo);
    });
  }

  /**
   * Bulk saves or updates sports jersey preparation list.
   * Enforces jersey number uniqueness within the specified sport and team scope.
   */
  async saveJerseyAssignmentsBulk(input: {
    eventId: string;
    itemId: string;
    sessionId?: string;
    teamId?: string;
    competitionGroupId?: string;
    assignments: Array<{
      id?: string;
      participantId: string;
      studentId: string;
      jerseyNo: string;
      jerseyShortName: string;
      jerseySize: CcaJerseySize | string;
      quantity?: number;
      color?: string;
      sleeveType?: 'HALF' | 'FULL';
      preparationStatus?: CcaJerseyPreparationStatus;
      distributionStatus?: CcaJerseyDistributionStatus;
      distributedAt?: string;
      distributedByStaffId?: string;
      receivedBy?: string;
      remarks?: string;
    }>;
  }): Promise<CcaJerseyAssignment[]> {
    assertPermission('cca:register_participants', 'cca_jersey_assignments');

    if (!input.eventId) throw new Error('ইভেন্ট নির্বাচন করা আবশ্যক।');
    if (!input.itemId) throw new Error('কার্যক্রম/খেলা নির্বাচন করা আবশ্যক।');
    if (!Array.isArray(input.assignments) || input.assignments.length === 0) {
      throw new Error('অন্তত একজন খেলোয়াড়ের জার্সি তথ্য প্রদান করুন।');
    }

    // Check duplicate jersey numbers within submitted batch
    const seenJerseyNos = new Set<string>();
    for (const item of input.assignments) {
      const cleanNo = item.jerseyNo?.trim();
      if (cleanNo) {
        if (seenJerseyNos.has(cleanNo)) {
          throw new Error(
            `একই দলের বা খেলার মধ্যে ডুপ্লিকেট জার্সি নম্বর ব্যবহার করা যাবে না। জার্সি নম্বর: ${cleanNo} একাধিক খেলোয়াড়কে দেওয়া হয়েছে।`
          );
        }
        seenJerseyNos.add(cleanNo);
      }
    }

    // Check against existing database assignments for this event + item + team (excluding self)
    const existingInScope = await db.ccaJerseyAssignments
      .where('eventId')
      .equals(input.eventId)
      .toArray();

    const currentParticipantIds = new Set(input.assignments.map((a) => a.participantId));
    for (const ex of existingInScope) {
      if (
        ex.itemId === input.itemId &&
        (!input.teamId || ex.teamId === input.teamId) &&
        !currentParticipantIds.has(ex.participantId)
      ) {
        if (ex.jerseyNo && seenJerseyNos.has(ex.jerseyNo.trim())) {
          throw new Error(
            `জার্সি নম্বর ${ex.jerseyNo} ইতিপূর্বে অন্য একজন খেলোয়াড়ের জন্য সংরক্ষিত রয়েছে।`
          );
        }
      }
    }

    const nowIso = new Date().toISOString();
    const savedRecords: CcaJerseyAssignment[] = [];

    await db.transaction('rw', db.ccaJerseyAssignments, async () => {
      for (const item of input.assignments) {
        const existing = item.id
          ? await db.ccaJerseyAssignments.get(item.id)
          : (
              await db.ccaJerseyAssignments
                .where('participantId')
                .equals(item.participantId)
                .first()
            );

        const recordId =
          existing?.id ||
          item.id ||
          `ccajersey_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

        const record: CcaJerseyAssignment = {
          id: recordId,
          institutionId: existing?.institutionId,
          sessionId: input.sessionId || existing?.sessionId || '',
          eventId: input.eventId,
          eventItemId: existing?.eventItemId,
          itemId: input.itemId,
          competitionGroupId: input.competitionGroupId || existing?.competitionGroupId,
          teamId: input.teamId || existing?.teamId,
          participantId: item.participantId,
          studentId: item.studentId,
          jerseyNo: item.jerseyNo?.trim() || '',
          jerseyShortName: (item.jerseyShortName || '').trim().toUpperCase(),
          jerseySize: item.jerseySize || 'M',
          quantity: item.quantity && item.quantity > 0 ? item.quantity : 1,
          color: item.color || existing?.color,
          sleeveType: item.sleeveType || existing?.sleeveType || 'HALF',
          preparationStatus: item.preparationStatus || existing?.preparationStatus || 'PREPARING',
          distributionStatus: item.distributionStatus || existing?.distributionStatus || 'PENDING',
          distributedAt: item.distributedAt || existing?.distributedAt,
          distributedByStaffId: item.distributedByStaffId || existing?.distributedByStaffId,
          receivedBy: item.receivedBy || existing?.receivedBy,
          remarks: item.remarks || existing?.remarks,
          createdAt: existing?.createdAt || nowIso,
          updatedAt: nowIso,
        };

        await db.ccaJerseyAssignments.put(record);
        savedRecords.push(record);
      }
    });

    return savedRecords;
  }

  /**
   * Bulk updates jersey distribution status (distributed / pending) with dates and recipient records.
   */
  async updateJerseyDistributionBulk(input: {
    assignmentIds: string[];
    distributionStatus: CcaJerseyDistributionStatus;
    distributedAt?: string;
    distributedByStaffId?: string;
    receivedBy?: string;
    remarks?: string;
  }): Promise<{ updatedCount: number }> {
    assertPermission('cca:register_participants', 'cca_jersey_assignments');

    if (!Array.isArray(input.assignmentIds) || input.assignmentIds.length === 0) {
      throw new Error('বিতরণ আপডেট করতে অন্তত একটি জার্সি নির্বাচন করুন।');
    }

    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);
    let updatedCount = 0;

    await db.transaction('rw', db.ccaJerseyAssignments, async () => {
      for (const id of input.assignmentIds) {
        const record = await db.ccaJerseyAssignments.get(id);
        if (!record) continue;

        record.distributionStatus = input.distributionStatus;
        if (input.distributionStatus === 'DISTRIBUTED') {
          record.distributedAt = input.distributedAt || record.distributedAt || today;
          record.preparationStatus = 'DISTRIBUTED';
        } else if (input.distributionStatus === 'PENDING') {
          record.distributedAt = undefined;
        }

        if (input.distributedByStaffId !== undefined) {
          record.distributedByStaffId = input.distributedByStaffId;
        }
        if (input.receivedBy !== undefined) {
          record.receivedBy = input.receivedBy;
        }
        if (input.remarks !== undefined) {
          record.remarks = input.remarks;
        }
        record.updatedAt = nowIso;

        await db.ccaJerseyAssignments.put(record);
        updatedCount++;
      }
    });

    return { updatedCount };
  }

  /**
   * Automatically assigns sequential jersey numbers (1..N or startNo..N) and defaults short names from player names.
   */
  async autoAssignSequentialJerseyNumbers(input: {
    eventId: string;
    itemId: string;
    sessionId?: string;
    teamId?: string;
    competitionGroupId?: string;
    startNo?: number;
    defaultSize?: CcaJerseySize | string;
  }): Promise<CcaJerseyAssignment[]> {
    assertPermission('cca:register_participants', 'cca_jersey_assignments');

    const participants = await this.getEventParticipantsHydrated(input.eventId, {
      itemId: input.itemId,
      competitionGroupId: input.competitionGroupId,
    });

    const filtered = input.teamId
      ? participants.filter((p) => p.teamId === input.teamId)
      : participants;

    if (filtered.length === 0) {
      throw new Error('এই খেলা বা দলের জন্য কোনো নিবন্ধিত প্রতিযোগী পাওয়া যায়নি।');
    }

    const existingAssignments = await db.ccaJerseyAssignments
      .where('eventId')
      .equals(input.eventId)
      .toArray();

    const existingMap = new Map(existingAssignments.map((a) => [a.participantId, a]));

    let currentNo = input.startNo && input.startNo > 0 ? input.startNo : 1;
    const assignmentsInput: Array<{
      id?: string;
      participantId: string;
      studentId: string;
      jerseyNo: string;
      jerseyShortName: string;
      jerseySize: CcaJerseySize | string;
      quantity?: number;
      preparationStatus?: CcaJerseyPreparationStatus;
      distributionStatus?: CcaJerseyDistributionStatus;
    }> = [];

    for (const p of filtered) {
      const existing = existingMap.get(p.id);

      // Derive short name: extract english name parts or fallback to clean identifier
      let shortName = existing?.jerseyShortName || '';
      if (!shortName) {
        const rawName = p.studentName || '';
        const parts = rawName.trim().split(/\s+/);
        const lastPart = parts[parts.length - 1] || rawName;
        const englishOnly = lastPart.replace(/[^a-zA-Z]/g, '').toUpperCase();
        shortName = englishOnly || `PLAYER-${currentNo}`;
      }

      const assignedNo = existing?.jerseyNo ? existing.jerseyNo : String(currentNo);
      currentNo++;

      assignmentsInput.push({
        id: existing?.id,
        participantId: p.id,
        studentId: p.studentId,
        jerseyNo: assignedNo,
        jerseyShortName: shortName,
        jerseySize: existing?.jerseySize || input.defaultSize || 'M',
        quantity: existing?.quantity || 1,
        preparationStatus: existing?.preparationStatus || 'PREPARING',
        distributionStatus: existing?.distributionStatus || 'PENDING',
      });
    }

    return this.saveJerseyAssignmentsBulk({
      eventId: input.eventId,
      itemId: input.itemId,
      sessionId: input.sessionId,
      teamId: input.teamId,
      competitionGroupId: input.competitionGroupId,
      assignments: assignmentsInput,
    });
  }

  async ensureEventForCategory(
    sessionId: string,
    category: 'SPORTS' | 'CULTURAL'
  ): Promise<CcaEventCalendar> {
    const events = await this.getEventsBySession(sessionId);
    const targetType: CcaEventType =
      category === 'SPORTS' ? 'ANNUAL_SPORTS' : 'CULTURAL_COMPETITION';
    const found = events.find((e) => e.eventType === targetType);
    if (found) return found;

    const session = await db.sessions.get(sessionId);
    const sessionName = session?.name || sessionId.replace('session-', '');
    const titleBn =
      category === 'SPORTS'
        ? `বার্ষিক ক্রীড়া প্রতিযোগিতা (${sessionName})`
        : `বার্ষিক সাংস্কৃতিক ও সাহিত্য প্রতিযোগিতা (${sessionName})`;

    const staffMembers = await db.staff.toArray();
    const convener = staffMembers[0];

    return this.saveEventCalendar({
      sessionId,
      titleBn,
      eventType: targetType,
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date().toISOString().slice(0, 10),
      venue: 'বিদ্যালয় প্রাঙ্গণ',
      convenerTeacherId: convener?.id || 'staff_default',
      chestNoPrefix: category === 'SPORTS' ? 'SPT' : 'CUL',
      lifecycleState: 'ONGOING',
    });
  }

  async assignJerseyDirectly(input: {
    sessionId: string;
    itemId: string;
    studentId: string;
    jerseyNo: string;
    jerseyShortName?: string;
    jerseySize?: string;
    color?: string;
    sleeveType?: 'HALF' | 'FULL';
  }): Promise<CcaJerseyAssignment> {
    assertPermission('cca:register_participants', 'cca_jersey_assignments');

    const event = await this.ensureEventForCategory(input.sessionId, 'SPORTS');
    const groups = await this.getCompetitionGroups(input.sessionId);
    const group = groups[0] || (await db.ccaCompetitionGroups.where('sessionId').equals(input.sessionId).first());
    const groupId = group?.id || 'default_group';

    let participant = await db.ccaEventParticipants
      .where('eventId')
      .equals(event.id)
      .and((p) => p.itemId === input.itemId && p.studentId === input.studentId)
      .first();

    if (!participant) {
      participant = await registerCcaEventParticipantTransactional({
        eventId: event.id,
        itemId: input.itemId,
        competitionGroupId: groupId,
        participationType: 'INDIVIDUAL',
        studentId: input.studentId,
      });
    }

    const assignments = await this.saveJerseyAssignmentsBulk({
      eventId: event.id,
      itemId: input.itemId,
      sessionId: input.sessionId,
      competitionGroupId: groupId,
      assignments: [
        {
          participantId: participant.id,
          studentId: input.studentId,
          jerseyNo: input.jerseyNo,
          jerseyShortName: input.jerseyShortName || '',
          jerseySize: input.jerseySize || 'M',
          color: input.color,
          sleeveType: input.sleeveType || 'HALF',
          distributionStatus: 'DISTRIBUTED',
          distributedAt: new Date().toISOString().slice(0, 10),
        },
      ],
    });

    return assignments[0];
  }

  async assignJerseysDirectlyBulk(input: {
    sessionId: string;
    itemId: string;
    items: Array<{
      studentId: string;
      jerseyNo: string;
      jerseyShortName?: string;
      jerseySize?: string;
      color?: string;
      sleeveType?: 'HALF' | 'FULL';
    }>;
  }): Promise<CcaJerseyAssignment[]> {
    assertPermission('cca:register_participants', 'cca_jersey_assignments');

    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new Error('অন্তত একজন শিক্ষার্থীর জার্সি তথ্য প্রদান করুন।');
    }

    const event = await this.ensureEventForCategory(input.sessionId, 'SPORTS');
    const groups = await this.getCompetitionGroups(input.sessionId);
    const group = groups[0] || (await db.ccaCompetitionGroups.where('sessionId').equals(input.sessionId).first());
    const groupId = group?.id || 'default_group';

    const assignmentsPayload: any[] = [];
    const today = new Date().toISOString().slice(0, 10);

    for (const item of input.items) {
      let participant = await db.ccaEventParticipants
        .where('eventId')
        .equals(event.id)
        .and((p) => p.itemId === input.itemId && p.studentId === item.studentId)
        .first();

      if (!participant) {
        participant = await registerCcaEventParticipantTransactional({
          eventId: event.id,
          itemId: input.itemId,
          competitionGroupId: groupId,
          participationType: 'INDIVIDUAL',
          studentId: item.studentId,
        });
      }

      assignmentsPayload.push({
        participantId: participant.id,
        studentId: item.studentId,
        jerseyNo: item.jerseyNo,
        jerseyShortName: item.jerseyShortName || '',
        jerseySize: item.jerseySize || 'M',
        color: item.color,
        sleeveType: item.sleeveType || 'HALF',
        distributionStatus: 'DISTRIBUTED',
        distributedAt: today,
      });
    }

    return this.saveJerseyAssignmentsBulk({
      eventId: event.id,
      itemId: input.itemId,
      sessionId: input.sessionId,
      competitionGroupId: groupId,
      assignments: assignmentsPayload,
    });
  }

  async markJerseyReturned(assignmentId: string): Promise<void> {
    await this.updateJerseyDistributionBulk({
      assignmentIds: [assignmentId],
      distributionStatus: 'RETURNED',
    });
  }

  async markJerseyIssued(assignmentId: string): Promise<void> {
    await this.updateJerseyDistributionBulk({
      assignmentIds: [assignmentId],
      distributionStatus: 'DISTRIBUTED',
      distributedAt: new Date().toISOString().slice(0, 10),
    });
  }

  async deleteJerseyAssignment(assignmentId: string): Promise<void> {
    assertPermission('cca:register_participants', 'cca_jersey_assignments');
    await db.ccaJerseyAssignments.delete(assignmentId);
  }

  async deleteJerseyAssignmentsBulk(assignmentIds: string[]): Promise<number> {
    assertPermission('cca:register_participants', 'cca_jersey_assignments');
    if (!Array.isArray(assignmentIds) || assignmentIds.length === 0) return 0;
    await db.ccaJerseyAssignments.bulkDelete(assignmentIds);
    return assignmentIds.length;
  }
}

export const ccaService = new CcaService();
