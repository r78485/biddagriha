/**
 * Co-Curricular Activities Management (CCAM) — Relational Domain Models
 * Aligned with Bangladesh DSHE Directive dated 10 September 2026:
 * - 15 Sports Activities (SPORTS)
 * - 13 Co-Curricular Activities (CO_CURRICULAR)
 * - 8 Cultural Activities (CULTURAL)
 * Total: 36 official root activities + configurable subtypes & institution-defined activities.
 */

export type CcaActivityCategory =
  | 'SPORTS'
  | 'CO_CURRICULAR'
  | 'CULTURAL'
  | 'CREATIVE_TALENT'
  | 'NATIONAL_DAY';

export type CcaSourceType = 'OFFICIAL' | 'INSTITUTION';

export type CcaScoringMethod =
  | 'POINTS'
  | 'TIME_ASC'
  | 'DISTANCE_DESC'
  | 'JUDGE_AVERAGE'
  | 'JUDGE_SUM'
  | 'DIRECT_RANK'
  | 'PARTICIPATION_ONLY';

export type CcaRecordStatus = 'active' | 'inactive' | 'archived';

export type CcaEventType =
  | 'ANNUAL_SPORTS'
  | 'CULTURAL_COMPETITION'
  | 'EDUCATION_WEEK'
  | 'TALENT_HUNT'
  | 'NATIONAL_DAY'
  | 'CLUB_ACTIVITY'
  | 'OTHER';

export type CcaEventLifecycleState =
  | 'PLANNED'
  | 'REGISTRATION_OPEN'
  | 'ONGOING'
  | 'SCORING'
  | 'VERIFIED'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'COMPLETED'
  | 'CANCELLED';

export type CcaParticipantAttendance =
  | 'REGISTERED'
  | 'PRESENT'
  | 'ABSENT'
  | 'DISQUALIFIED'
  | 'WITHDRAWN';

export type CcaResultApprovalStatus =
  | 'PENDING'
  | 'PROVISIONAL'
  | 'VERIFIED'
  | 'APPROVED'
  | 'PUBLISHED';

export type CcaPrizeStatus = 'NONE' | 'ELIGIBLE' | 'AWARDED' | 'DISTRIBUTED';

/**
 * Historical Session-Wise Student Enrollment Record (`enrollments`)
 * Preserves a student's exact academic context (classId, sectionId, groupId, roll)
 * for a given academic session (`sessionId`), ensuring historical CCA reports
 * remain accurate even after a student is promoted to a higher class in later sessions.
 */
export interface StudentEnrollmentRecord {
  id: string;
  institutionId?: string;
  studentId: string; // FK -> students.id
  sessionId: string; // FK -> sessions.id
  classId: string; // FK -> classes.id
  sectionId?: string; // FK -> sections.id
  groupId?: string; // FK -> groups.id
  roll: string;
  status: 'active' | 'promoted' | 'graduated' | 'transferred' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

/**
 * 3.1 `cca_items_master` — Master Activity Registry
 * Stores the 36 official DSHE activities (15 Sports, 13 Co-Curricular, 8 Cultural),
 * optional subtypes via `parentItemId`, and institution-defined activities.
 */
export interface CcaItemMaster {
  id: string;
  institutionId?: string;
  code?: string;
  category: CcaActivityCategory;
  parentItemId?: string | null; // FK -> cca_items_master.id (for subtypes such as song genres, languages, athletics events)
  nameBn: string;
  nameEn: string;
  isTeamEvent: boolean;
  isCompetitive: boolean;
  defaultScoringMethod?: CcaScoringMethod;
  sourceType: CcaSourceType;
  officialReference?: string; // e.g., 'DSHE-2026-09-10'
  officialSerialNo?: number; // 1..15 (SPORTS), 1..13 (CO_CURRICULAR), 1..8 (CULTURAL) for root official items
  seedVersion?: number;
  isCustomized?: boolean; // Set true if institution modifies an official item; prevents seeder overwrite
  status: CcaRecordStatus;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

/**
 * 3.2 `cca_clubs` — Clubs, Scouts, Girl Guides & Co-Curricular Units
 */
export interface CcaClub {
  id: string;
  institutionId?: string;
  code?: string;
  nameBn: string;
  nameEn?: string;
  clubType?: 'CLUB' | 'SCOUTS' | 'GIRL_GUIDES' | 'RED_CRESCENT' | 'OTHER';
  moderatorTeacherId: string; // FK -> staff.id
  assistantTeacherId?: string; // FK -> staff.id
  establishedDate?: string;
  descriptionBn?: string;
  motto?: string;
  category?: string;
  isCustom?: boolean;
  sourceType?: 'CONFIGURABLE_DEFAULT' | 'INSTITUTION';
  status: CcaRecordStatus;
  createdAt: string;
  updatedAt: string;
}

/**
 * 3.3 `cca_club_members` — Session-Scoped Student Club Membership
 * Strictly stores relational FKs (`clubId`, `sessionId`, `studentId`, optional `enrollmentId`).
 * Never duplicates student names, roll numbers, class names, or section names.
 */
export interface CcaClubMember {
  id: string;
  institutionId?: string;
  clubId: string; // FK -> cca_clubs.id
  sessionId: string; // FK -> sessions.id
  studentId: string; // FK -> students.id
  enrollmentId?: string; // Optional FK -> enrollments.id for historical session context
  designation: string; // e.g., 'president' | 'vice_president' | 'general_secretary' | 'executive_member' | 'member'
  designationBn?: string;
  memberRegNo: string;
  joinDate: string;
  status: 'active' | 'inactive' | 'alumni' | 'transferred';
  createdAt: string;
  updatedAt: string;
}

/**
 * 3.4 `cca_events_calendar` — Institutional Co-Curricular Events Calendar
 * Separates `lifecycleState` (workflow progression) from `status` (active/inactive record state).
 */
export interface CcaEventCalendar {
  id: string;
  institutionId?: string;
  sessionId: string; // FK -> sessions.id
  titleBn: string;
  titleEn?: string;
  eventType: CcaEventType;
  startDate: string;
  endDate: string;
  venue?: string;
  convenerTeacherId: string; // FK -> staff.id
  coConvenerTeacherId?: string; // FK -> staff.id
  chestNoPrefix?: string;
  nextChestSequence?: number;
  lifecycleState: CcaEventLifecycleState;
  status: CcaRecordStatus;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Supporting Entity: `cca_competition_groups` — Configurable Class/Group Division Eligibility
 * e.g., ক বিভাগ (ষষ্ঠ–সপ্তম শ্রেণি), খ বিভাগ (অষ্টম শ্রেণি), গ বিভাগ (নবম–দশম শ্রেণি)
 */
export interface CcaCompetitionGroup {
  id: string;
  institutionId?: string;
  sessionId: string; // FK -> sessions.id
  eventId?: string | null; // Optional FK -> cca_events_calendar.id (null = session-level reusable division)
  code: string; // e.g., 'GROUP_KA', 'GROUP_KHA', 'GROUP_GA'
  nameBn: string;
  nameEn?: string;
  allowedClassIds: string[]; // FKs -> classes.id
  allowedGenders?: ('Male' | 'Female' | 'Other')[];
  maxItemsPerStudent?: number;
  status: CcaRecordStatus;
  createdAt: string;
  updatedAt: string;
}

/**
 * Supporting Entity: `cca_event_items` — Event Activity & Division Configuration
 * Configures which activities and divisions are contested in a specific event,
 * their scoring method, assigned judges (`judgeTeacherIds`), and result approval state.
 */
export interface CcaEventItemConfig {
  id: string;
  institutionId?: string;
  eventId: string; // FK -> cca_events_calendar.id
  itemId: string; // FK -> cca_items_master.id
  competitionGroupId: string; // FK -> cca_competition_groups.id
  isTeamEvent: boolean;
  isCompetitive: boolean;
  scoringMethod: CcaScoringMethod;
  maxScore?: number;
  unitLabelBn?: string; // e.g., 'সেকেন্ড', 'মিটার', 'নম্বর'
  allowTies: boolean;
  judgeTeacherIds: string[]; // FKs -> staff.id
  scheduledDate?: string;
  scheduledTime?: string;
  venue?: string;
  resultStatus: CcaResultApprovalStatus;
  verifiedByStaffId?: string; // FK -> staff.id
  verifiedAt?: string;
  approvedByStaffId?: string; // FK -> staff.id
  approvedAt?: string;
  publishedByUserId?: string;
  publishedAt?: string;
  status: CcaRecordStatus;
  createdAt: string;
  updatedAt: string;
}

/**
 * Supporting Entity: `cca_team_entries` — Normalized Team Entries & Member Roster
 * Ensures team competitions (e.g., Football, Debate, Kabaddi, Wall Magazine) are
 * modeled with full team member relationships rather than as individual-only entries.
 */
export interface CcaTeamEntry {
  id: string;
  institutionId?: string;
  eventId: string; // FK -> cca_events_calendar.id
  eventItemId?: string; // FK -> cca_event_items.id
  itemId: string; // FK -> cca_items_master.id
  competitionGroupId: string; // FK -> cca_competition_groups.id
  teamNameBn: string;
  teamNameEn?: string;
  captainStudentId: string; // FK -> students.id
  memberStudentIds: string[]; // FKs -> students.id
  memberEnrollmentIds?: string[]; // FKs -> enrollments.id (historical academic context per team member)
  houseOrSectionId?: string; // Optional FK -> sections.id
  status: CcaRecordStatus;
  createdAt: string;
  updatedAt: string;
}

/**
 * 3.5 `cca_event_participants` — Event Participant Registration, Chest No, Attendance & Result
 * Enforces event, activity, student, and division eligibility; stores transactional Chest Numbers
 * and immutable historical enrollment references (`enrollmentId`, `enrolledClassId`, `enrolledSectionId`, `enrolledRoll`).
 */
export interface CcaEventParticipant {
  id: string;
  institutionId?: string;
  eventId: string; // FK -> cca_events_calendar.id
  eventItemId?: string; // FK -> cca_event_items.id
  itemId: string; // FK -> cca_items_master.id
  competitionGroupId: string; // FK -> cca_competition_groups.id
  participationType: 'INDIVIDUAL' | 'TEAM';
  studentId: string; // FK -> students.id (individual student or team captain)
  teamId?: string; // FK -> cca_team_entries.id (when participationType === 'TEAM')
  enrollmentId?: string; // FK -> enrollments.id (historical session enrollment reference)
  enrolledClassId: string; // FK -> classes.id (immutable session-time class FK)
  enrolledSectionId?: string; // FK -> sections.id (immutable session-time section FK)
  enrolledGroupId?: string; // FK -> groups.id (immutable session-time group FK)
  enrolledRoll?: string; // Immutable session-time roll reference
  chestNo: string; // Uniquely & transactionally generated within `eventId`
  attendance: CcaParticipantAttendance;
  finalScore?: number | null;
  performanceMetric?: string; // Raw time/distance string if applicable
  provisionalRank?: number | null;
  rank?: number | null; // Final verified/approved rank (1, 2, 3, etc.)
  isTie?: boolean;
  resultStatus: CcaResultApprovalStatus;
  prizeStatus?: CcaPrizeStatus;
  prizeReceivedAt?: string;
  certificateSerialNo?: string;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Supporting Entity: `cca_judge_scores` — Individual Judge Scores
 * Normalized per-judge score sheet record so multiple judges' scores are never
 * stored in an unstructured string field.
 */
export interface CcaJudgeScore {
  id: string;
  institutionId?: string;
  eventId: string; // FK -> cca_events_calendar.id
  eventItemId?: string; // FK -> cca_event_items.id
  participantId: string; // FK -> cca_event_participants.id
  judgeStaffId: string; // FK -> staff.id
  criteriaScores?: {
    criteriaKey: string;
    labelBn: string;
    maxMarks: number;
    obtainedMarks: number;
  }[];
  totalScore: number;
  remarks?: string;
  submittedAt: string;
  updatedAt: string;
}

/**
 * 3.6 `cca_daily_assembly_logs` — Daily Assembly Register
 */
export interface CcaDailyAssemblyLog {
  id: string;
  institutionId?: string;
  sessionId: string; // FK -> sessions.id
  date: string; // YYYY-MM-DD (unique per institutionId + sessionId + date)
  conductorTeacherId: string; // FK -> staff.id
  scriptureReaderStudentId: string; // FK -> students.id
  oathReaderStudentId: string; // FK -> students.id
  nationalAnthemLeadStudentId?: string; // Optional FK -> students.id
  ptInstructorTeacherId: string; // FK -> staff.id
  totalPresentStudents: number;
  specialAnnouncement?: string;
  headmasterVerified: boolean;
  verifiedByStaffId?: string; // FK -> staff.id
  verifiedByUserId?: string;
  verifiedAt?: string;
  status: 'draft' | 'submitted' | 'verified';
  createdAt: string;
  updatedAt: string;
}

/**
 * Summary report returned by the idempotent DSHE Official CCA Master Seeder
 */
export interface CcaMasterSeedResult {
  seedVersion: number;
  officialReference: string;
  totalOfficialRootItems: number;
  countsByCategory: {
    SPORTS: number;
    CO_CURRICULAR: number;
    CULTURAL: number;
    CREATIVE_TALENT: number;
    NATIONAL_DAY: number;
  };
  subtypeChildItemsCount: number;
  insertedCount: number;
  updatedCount: number;
  preservedCustomCount: number;
  items: CcaItemMaster[];
}

/**
 * 3.7 `cca_jersey_assignments` — Sports Jersey Management & Distribution
 */
export type CcaJerseySize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'XXXL' | 'Custom';
export type CcaJerseyPreparationStatus = 'PREPARING' | 'READY' | 'DISTRIBUTED';
export type CcaJerseyDistributionStatus = 'PENDING' | 'DISTRIBUTED' | 'RETURNED';

export interface CcaJerseyAssignment {
  id: string;
  institutionId?: string;
  sessionId: string; // FK -> sessions.id
  eventId: string; // FK -> cca_events_calendar.id
  eventItemId?: string; // FK -> cca_event_items.id
  itemId: string; // FK -> cca_items_master.id
  competitionGroupId?: string; // FK -> cca_competition_groups.id
  teamId?: string; // FK -> cca_team_entries.id
  participantId: string; // FK -> cca_event_participants.id
  studentId: string; // FK -> students.id
  jerseyNo: string; // Assigned jersey number, unique per event/sport/team scope
  jerseyShortName: string; // Name printed on jersey (e.g. RAHIM, MAMUN)
  jerseySize: CcaJerseySize | string;
  quantity: number;
  color?: string;
  sleeveType?: 'HALF' | 'FULL';
  preparationStatus: CcaJerseyPreparationStatus;
  distributionStatus: CcaJerseyDistributionStatus;
  distributedAt?: string; // YYYY-MM-DD
  distributedByStaffId?: string; // FK -> staff.id
  receivedBy?: string; // Player or recipient name
  remarks?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HydratedCcaJerseyAssignment extends CcaJerseyAssignment {
  studentName: string;
  studentNameBn: string;
  historicalClassNameBn: string;
  historicalSectionNameBn?: string;
  historicalRoll: string;
  chestNo: string;
  teamNameBn?: string;
  itemNameBn: string;
  eventTitleBn: string;
  groupNameBn?: string;
}

