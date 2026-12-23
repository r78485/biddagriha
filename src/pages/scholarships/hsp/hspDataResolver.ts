import {
  AcademicClass,
  AcademicGroup,
  AcademicSection,
  AcademicSession,
  ClassTeacherAssignment,
  ExamResult,
  Institution,
  ManagingCommitteeInfo,
  StaffMember,
  Student,
  SubCommittee,
} from '../../../types';
import { StudentEnrollmentRecord } from '../../../types/cca';
import { Guardian, StudentGuardian } from '../../../store/useGuardianStore';
import { LocationItem } from '../../../constants/bdLocations';
import { CURRENT_HSP_TEMPLATE_VERSION } from './hspFormDefinition';
import {
  HspAddressBlock,
  HspCommitteeReview,
  HspFamilyAnswers,
  HspGuardianSelectionType,
  HspInstitutionInfoBlock,
  HspOtherGuardianRelation,
  HspPersonBlock,
  HspSourceConflict,
  HspStipendApplication,
  HspStudentInfoBlock,
} from './hspTypes';
import {
  createEmptyPaymentDetails,
  normalizeDigitsPreserveLeadingZeros,
} from './hspValidation';
import { isClassMatch, isSectionMatch } from '../../../utils/academicRelations';

export const MISSING_CLASS_TEACHER_MESSAGE_BN =
  'এই শ্রেণির শ্রেণি শিক্ষক নির্ধারণ করা হয়নি। শিক্ষক বণ্টন থেকে নির্ধারণ করুন।';

export interface HspClassTeacherResolution {
  status: 'resolved' | 'missing' | 'conflict';
  assignment?: ClassTeacherAssignment;
  teacher?: StaffMember;
  conflictingAssignments?: Array<{
    assignment: ClassTeacherAssignment;
    teacher?: StaffMember;
  }>;
  messageBn?: string;
}

export interface HspEligibleCommitteeMember {
  id: string;
  sourceType: 'managing_committee' | 'sub_committee';
  committeeId: string;
  committeeTitleBn: string;
  nameBn: string;
  roleKey: string;
  roleLabelBn: string;
  designationBn?: string;
}

export interface HspResolutionContext {
  institution: Institution;
  student: Student;
  enrollments?: StudentEnrollmentRecord[];
  guardians?: Guardian[];
  studentGuardians?: StudentGuardian[];
  examResults?: ExamResult[];
  academicClasses?: AcademicClass[];
  academicSections?: AcademicSection[];
  academicGroups?: AcademicGroup[];
  academicSessions?: AcademicSession[];
  learnedLocations?: LocationItem[];
  staff?: StaffMember[];
  classTeacherAssignments?: ClassTeacherAssignment[];
  managingCommittee?: ManagingCommitteeInfo;
  managingCommitteesList?: ManagingCommitteeInfo[];
  subCommittees?: SubCommittee[];
  priorApplications?: HspStipendApplication[];
  explicitAdmissionSession?: string;
  deviceId: string;
  currentUserId?: string;
}

export interface HspResolvedFieldProvenance {
  fieldPath: string;
  labelBn: string;
  sourceLabelBn: string;
  valuePreview: string;
}

export interface HspResolutionResult {
  draft: HspStipendApplication;
  conflicts: HspSourceConflict[];
  provenance: HspResolvedFieldProvenance[];
  reusedPriorApplicationId?: string;
}

function findLocationLabel(
  locations: LocationItem[] | undefined,
  id?: string,
  fallbackText?: string
): string {
  if (id && locations && locations.length > 0) {
    const match = locations.find((l) => l.id === id);
    if (match) return match.nameBn || match.name;
  }
  return (fallbackText || '').trim();
}

function mapGuardianRelationStringToSelection(rel?: string): {
  selection: HspGuardianSelectionType | '';
  otherRelation: HspOtherGuardianRelation | '';
} {
  if (!rel) return { selection: '', otherRelation: '' };
  const r = rel.trim().toLowerCase();
  if (r === 'father' || r === 'পিতা' || r === 'বাবা') {
    return { selection: 'father', otherRelation: '' };
  }
  if (r === 'mother' || r === 'মাতা' || r === 'মা') {
    return { selection: 'mother', otherRelation: '' };
  }
  if (r === 'brother' || r === 'ভাই' || r === 'আপন ভাই') {
    return { selection: 'other', otherRelation: 'brother' };
  }
  if (r === 'sister' || r === 'বোন' || r === 'আপন বোন') {
    return { selection: 'other', otherRelation: 'sister' };
  }
  if (r === 'grandfather' || r === 'দাদা') {
    return { selection: 'other', otherRelation: 'paternal_grandfather' };
  }
  if (r === 'grandmother' || r === 'দাদী' || r === 'দাদি') {
    return { selection: 'other', otherRelation: 'paternal_grandmother' };
  }
  if (r === 'নানা') {
    return { selection: 'other', otherRelation: 'maternal_grandfather' };
  }
  if (r === 'নানী' || r === 'নানি') {
    return { selection: 'other', otherRelation: 'maternal_grandmother' };
  }
  return { selection: '', otherRelation: '' };
}

function mapParentsStatusToQ2(
  status?: string
): 'both_alive' | 'only_mother' | 'only_father' | 'neither_alive' | null {
  if (!status) return null;
  const s = status.trim().toLowerCase();
  if (s.includes('both') || s.includes('উভয়') || s.includes('দুই জনই')) return 'both_alive';
  if (s.includes('neither') || s.includes('orphan') || s.includes('কেউ জীবিত নেই') || s.includes('উভয় মৃত')) return 'neither_alive';
  if (s.includes('father deceased') || s.includes('only mother') || s.includes('পিতা মৃত') || s.includes('শুধু মা')) return 'only_mother';
  if (s.includes('mother deceased') || s.includes('only father') || s.includes('মাতা মৃত') || s.includes('শুধু বাবা')) return 'only_father';
  return null;
}

function mapOccupationToQ12(
  occ?: string
): 'job' | 'agriculture' | 'business' | 'other' | 'unemployed' | null {
  if (!occ) return null;
  const s = occ.trim().toLowerCase();
  if (s.includes('কৃষি') || s.includes('farmer') || s.includes('agri')) return 'agriculture';
  if (s.includes('চাকুরি') || s.includes('চাকরি') || s.includes('service') || s.includes('job') || s.includes('teacher')) return 'job';
  if (s.includes('ব্যবসা') || s.includes('business') || s.includes('shop')) return 'business';
  if (s.includes('কর্মহীন') || s.includes('বেকার') || s.includes('unemployed')) return 'unemployed';
  return null;
}

function pushConflictIfDifferent(
  conflicts: HspSourceConflict[],
  fieldPath: string,
  fieldLabelBn: string,
  sourceALabelBn: string,
  sourceAValue: string,
  sourceBLabelBn: string,
  sourceBValue: string,
  compareAsDigits = false
) {
  const a = (sourceAValue || '').trim();
  const b = (sourceBValue || '').trim();
  if (!a || !b) return;
  const normA = compareAsDigits ? normalizeDigitsPreserveLeadingZeros(a) : a.toLowerCase();
  const normB = compareAsDigits ? normalizeDigitsPreserveLeadingZeros(b) : b.toLowerCase();
  if (normA !== normB) {
    conflicts.push({
      id: `conflict_${fieldPath}`,
      fieldPath,
      fieldLabelBn,
      sourceALabelBn,
      sourceAValue: a,
      sourceBLabelBn,
      sourceBValue: b,
    });
  }
}

export function resolveInstitutionId(institution: Institution): string {
  return (
    institution.id?.trim() ||
    (institution.eiin ? `inst_${normalizeDigitsPreserveLeadingZeros(institution.eiin)}` : 'inst_default')
  );
}

function isIsoDateExpired(dateStr?: string, referenceIsoDate?: string): boolean {
  if (!dateStr || !dateStr.trim()) return false;
  const parsed = Date.parse(dateStr.trim());
  if (Number.isNaN(parsed)) return false;
  const ref = referenceIsoDate ? Date.parse(referenceIsoDate) : Date.now();
  const refDay = new Date(ref).toISOString().slice(0, 10);
  const targetDay = new Date(parsed).toISOString().slice(0, 10);
  return targetDay < refDay;
}

function isStaffEligibleAsClassTeacher(teacher?: StaffMember): boolean {
  if (!teacher) return false;
  const st = (teacher.status || 'active').toLowerCase();
  if (st === 'retired' || st === 'transferred' || st === 'suspended' || st === 'inactive') {
    return false;
  }
  return true;
}

function isSessionCompatible(
  assignment: ClassTeacherAssignment,
  targetSessionId?: string,
  targetSessionName?: string
): boolean {
  const assignYear = normalizeDigitsPreserveLeadingZeros(
    assignment.academicYear || assignment.sessionName || ''
  );
  const targetYear = normalizeDigitsPreserveLeadingZeros(targetSessionName || '');

  if (targetSessionId && assignment.sessionId) {
    if (assignment.sessionId === targetSessionId) return true;
  }
  if (targetYear && assignYear) {
    return assignYear === targetYear || assignYear.includes(targetYear) || targetYear.includes(assignYear);
  }
  // If either side has no session tag, treat as potentially compatible only when no session-exact record exists
  return !assignYear || !targetYear;
}

/**
 * Authoritatively resolves the Member Secretary (Class Teacher) for a student strictly from
 * HR -> Teacher Allocation (`classTeacherAssignments`) and `staff`.
 * Never picks an unrelated, inactive, or arbitrary fallback teacher.
 * Detects missing assignments and conflicting multiple active assignments.
 */
export function resolveClassTeacherForStudent(params: {
  classId?: string;
  className?: string;
  sectionId?: string;
  sectionName?: string;
  sessionId?: string;
  sessionName?: string;
  classTeacherAssignments?: ClassTeacherAssignment[];
  staff?: StaffMember[];
  academicClasses?: AcademicClass[];
  academicSections?: AcademicSection[];
}): HspClassTeacherResolution {
  const {
    classId,
    className,
    sectionId,
    sectionName,
    sessionId,
    sessionName,
    classTeacherAssignments = [],
    staff = [],
    academicClasses = [],
    academicSections = [],
  } = params;

  if (!classId && !className) {
    return {
      status: 'missing',
      messageBn: MISSING_CLASS_TEACHER_MESSAGE_BN,
    };
  }

  const resolvedClassObj = academicClasses.find(
    (c) =>
      (classId && c.id === classId) ||
      (className &&
        isClassMatch({ classId: c.id, className: c.name }, className, academicClasses)) ||
      (className &&
        c.nameBn &&
        isClassMatch({ classId: c.id, className: c.nameBn }, className, academicClasses))
  );
  const resolvedSectionObj = academicSections.find(
    (s) =>
      (sectionId && s.id === sectionId) ||
      (sectionName &&
        isSectionMatch({ sectionId: s.id, section: s.name }, sectionName, academicSections)) ||
      (sectionName &&
        s.nameBn &&
        isSectionMatch({ sectionId: s.id, section: s.nameBn }, sectionName, academicSections))
  );

  // Filter strictly active assignments whose teacher exists and is active in HR
  const activeAssignments = classTeacherAssignments.filter((a) => {
    const status = (a.status || 'active').toLowerCase();
    if (status === 'inactive' || status === 'archived' || status === 'expired') return false;
    const teacher = staff.find((s) => s.id === a.teacherId);
    // If staff list is populated, teacher MUST exist and be active in HR
    if (staff.length > 0 && !isStaffEligibleAsClassTeacher(teacher)) return false;
    return true;
  });

  // 1. Match class (by stable ID first, normalized name helper second)
  const targetClassRef = resolvedClassObj?.id || classId || className || '';
  const classMatched = activeAssignments.filter((a) => {
    if (classId && a.classId === classId) return true;
    if (resolvedClassObj && a.classId === resolvedClassObj.id) return true;
    return (
      isClassMatch({ classId: a.classId, className: a.className }, targetClassRef, academicClasses) ||
      (Boolean(a.classNameBn) &&
        isClassMatch({ classId: a.classId, className: a.classNameBn }, targetClassRef, academicClasses))
    );
  });

  if (classMatched.length === 0) {
    return {
      status: 'missing',
      messageBn: MISSING_CLASS_TEACHER_MESSAGE_BN,
    };
  }

  // 2. Narrow by academic session where applicable
  const exactSessionMatches = classMatched.filter((a) => {
    const hasSession = Boolean(a.sessionId || a.academicYear || a.sessionName);
    if (!hasSession) return false;
    return isSessionCompatible(a, sessionId, sessionName);
  });
  const sessionScoped =
    exactSessionMatches.length > 0
      ? exactSessionMatches
      : classMatched.filter((a) => isSessionCompatible(a, sessionId, sessionName));

  if (sessionScoped.length === 0) {
    return {
      status: 'missing',
      messageBn: MISSING_CLASS_TEACHER_MESSAGE_BN,
    };
  }

  // 3. Narrow by section where student has a section; fall back to class-level assignment (no sectionId)
  const hasStudentSection = Boolean(sectionId || sectionName || resolvedSectionObj);
  let finalCandidates = sessionScoped;

  if (hasStudentSection) {
    const targetSecRef = resolvedSectionObj?.id || sectionId || sectionName || '';
    const exactSectionMatches = sessionScoped.filter((a) => {
      if (sectionId && a.sectionId === sectionId) return true;
      if (resolvedSectionObj && a.sectionId === resolvedSectionObj.id) return true;
      return (
        Boolean(a.sectionId || a.sectionName || a.sectionNameBn) &&
        (isSectionMatch(
          { sectionId: a.sectionId, section: a.sectionName },
          targetSecRef,
          academicSections
        ) ||
          (Boolean(a.sectionNameBn) &&
            isSectionMatch(
              { sectionId: a.sectionId, section: a.sectionNameBn },
              targetSecRef,
              academicSections
            )))
      );
    });

    if (exactSectionMatches.length > 0) {
      finalCandidates = exactSectionMatches;
    } else {
      // Only allow class-wide (sectionless) allocation when no section-specific allocation exists
      finalCandidates = sessionScoped.filter(
        (a) => !a.sectionId && !a.sectionName && !a.sectionNameBn
      );
    }
  } else {
    // Student has no section: prefer sectionless assignment, otherwise any single assignment for the class
    const sectionless = sessionScoped.filter(
      (a) => !a.sectionId && !a.sectionName && !a.sectionNameBn
    );
    if (sectionless.length > 0) {
      finalCandidates = sectionless;
    }
  }

  if (finalCandidates.length === 0) {
    return {
      status: 'missing',
      messageBn: MISSING_CLASS_TEACHER_MESSAGE_BN,
    };
  }

  // Deduplicate by teacherId to detect true conflicting assignments
  const uniqueByTeacher = new Map<string, { assignment: ClassTeacherAssignment; teacher?: StaffMember }>();
  finalCandidates.forEach((assignment) => {
    if (!uniqueByTeacher.has(assignment.teacherId)) {
      uniqueByTeacher.set(assignment.teacherId, {
        assignment,
        teacher: staff.find((s) => s.id === assignment.teacherId),
      });
    }
  });

  const resolvedEntries = Array.from(uniqueByTeacher.values());

  if (resolvedEntries.length > 1) {
    return {
      status: 'conflict',
      conflictingAssignments: resolvedEntries,
      messageBn:
        'এই শ্রেণি/শাখার জন্য শিক্ষক বণ্টনে একাধিক শ্রেণি শিক্ষক নির্ধারিত রয়েছে। শিক্ষক বণ্টন থেকে বিরোধ নিষ্পত্তি করুন।',
    };
  }

  const single = resolvedEntries[0];
  return {
    status: 'resolved',
    assignment: single.assignment,
    teacher: single.teacher,
  };
}

const INACTIVE_COMMITTEE_STATUSES = new Set([
  'expired',
  'dissolved',
  'archived',
  'inactive',
  'terminated',
  'suspended',
  'draft',
]);

const INACTIVE_MEMBER_STATUSES = new Set([
  'resigned',
  'inactive',
  'expired',
  'removed',
  'suspended',
  'terminated',
]);

function isManagingCommitteeActiveForStipend(
  mc: ManagingCommitteeInfo,
  referenceIsoDate?: string
): boolean {
  if (!mc) return false;
  if (isIsoDateExpired(mc.endDate, referenceIsoDate)) return false;

  const statusKey = (mc.status || '').trim().toLowerCase();
  if (INACTIVE_COMMITTEE_STATUSES.has(statusKey)) return false;

  if (statusKey === 'active' || statusKey === 'adhoc') {
    return true;
  }

  // Legacy/uninitialized default committee records (`status: 'none'` or `''`) that already
  // contain assigned members from Committee Management are treated as active unless expired.
  return (statusKey === '' || statusKey === 'none') && (mc.members || []).length > 0;
}

function isCommitteeMemberEligibleActive(
  member: {
    status?: string;
    isResigned?: boolean;
    exitDate?: string;
    expiryDate?: string;
  },
  referenceIsoDate?: string
): boolean {
  if (!member) return false;
  if (member.isResigned) return false;
  if (member.exitDate && member.exitDate.trim()) return false;
  if (isIsoDateExpired(member.expiryDate, referenceIsoDate)) return false;

  const statusKey = (member.status || '').trim().toLowerCase();
  if (INACTIVE_MEMBER_STATUSES.has(statusKey)) return false;

  return statusKey === '' || statusKey === 'active';
}

function isEligibleGuardianOrTeacherRepRole(member: {
  role?: string;
  roleBn?: string;
  roleTitleBn?: string;
  roleTitleEn?: string;
}): boolean {
  const roleKey = (member.role || '').trim().toLowerCase();
  if (
    roleKey === 'guardian_representative' ||
    roleKey === 'guardian_representative_female' ||
    roleKey === 'guardian_rep' ||
    roleKey === 'teacher_representative' ||
    roleKey === 'teacher_representative_female' ||
    roleKey === 'teacher_rep'
  ) {
    return true;
  }

  // Explicitly exclude non-representative executive roles
  if (
    roleKey === 'president' ||
    roleKey === 'vice_president' ||
    roleKey === 'member_secretary' ||
    roleKey === 'convener' ||
    roleKey === 'founder_member' ||
    roleKey === 'donor_member' ||
    roleKey === 'education_enthusiast' ||
    roleKey === 'enthusiast_member' ||
    roleKey === 'patron_member'
  ) {
    return false;
  }

  const labelText = `${member.roleTitleBn || ''} ${member.roleBn || ''} ${member.roleTitleEn || ''} ${member.role || ''}`.toLowerCase();
  return (
    labelText.includes('অভিভাবক') ||
    labelText.includes('guardian') ||
    labelText.includes('শিক্ষক প্রতিনিধি') ||
    labelText.includes('teacher representative') ||
    labelText.includes('teacher_representative') ||
    labelText.includes('teacher_rep')
  );
}

/**
 * Authoritatively fetches eligible Guardian / Teacher Representatives strictly from
 * active, non-expired Committee Management records (`managingCommittee`, `managingCommitteesList`,
 * and active Stipend `subCommittees`). Never includes expired, resigned, inactive, or executive members.
 */
export function resolveEligibleCommitteeRepresentatives(params: {
  managingCommittee?: ManagingCommitteeInfo;
  managingCommitteesList?: ManagingCommitteeInfo[];
  subCommittees?: SubCommittee[];
  referenceIsoDate?: string;
}): HspEligibleCommitteeMember[] {
  const {
    managingCommittee,
    managingCommitteesList = [],
    subCommittees = [],
    referenceIsoDate,
  } = params;

  const results: HspEligibleCommitteeMember[] = [];
  const seenIds = new Set<string>();

  // 1. Active Stipend Sub-Committee members (if institution formed a dedicated stipend sub-committee)
  (subCommittees || []).forEach((sc) => {
    if (!sc) return;
    const scStatus = (sc.status || 'active').trim().toLowerCase();
    if (INACTIVE_COMMITTEE_STATUSES.has(scStatus)) return;
    if (isIsoDateExpired(sc.expiryDate, referenceIsoDate)) return;
    const isStipendCommittee =
      (sc.presetKey || '').toLowerCase().includes('stipend') ||
      (sc.nameBn || '').includes('উপবৃত্তি') ||
      (sc.name || '').toLowerCase().includes('stipend');
    if (!isStipendCommittee) return;

    (sc.members || []).forEach((m) => {
      if (!isCommitteeMemberEligibleActive(m, referenceIsoDate)) return;
      const roleKey = (m.role || '').trim().toLowerCase();
      const isEligibleSubRole =
        roleKey === 'member' || isEligibleGuardianOrTeacherRepRole(m);
      if (!isEligibleSubRole) return;
      const displayName = (m.nameBn || m.name || '').trim();
      if (!displayName) return;
      if (seenIds.has(m.id)) return;
      seenIds.add(m.id);
      results.push({
        id: m.id,
        sourceType: 'sub_committee',
        committeeId: sc.id,
        committeeTitleBn: sc.nameBn || sc.name || 'উপবৃত্তি যাচাই-বাছাই উপ-কমিটি',
        nameBn: displayName,
        roleKey: m.role,
        roleLabelBn: m.roleTitleBn || 'সদস্য (উপবৃত্তি উপ-কমিটি)',
        designationBn: m.designation,
      });
    });
  });

  // 2. Active Managing Committees (current + list, deduplicated)
  const candidateMCs: ManagingCommitteeInfo[] = [];
  const seenMcIds = new Set<string>();
  const addMc = (mc?: ManagingCommitteeInfo) => {
    if (!mc) return;
    const key = mc.id || `mc_${mc.year || 'default'}_${mc.titleBn || ''}`;
    if (seenMcIds.has(key)) return;
    seenMcIds.add(key);
    candidateMCs.push(mc);
  };
  addMc(managingCommittee);
  (managingCommitteesList || []).forEach(addMc);

  candidateMCs.forEach((mc) => {
    if (!isManagingCommitteeActiveForStipend(mc, referenceIsoDate)) return;

    (mc.members || []).forEach((m) => {
      if (!isCommitteeMemberEligibleActive(m, referenceIsoDate)) return;
      if (!isEligibleGuardianOrTeacherRepRole(m)) return;
      const displayName = (m.nameBn || m.name || '').trim();
      if (!displayName) return;
      if (seenIds.has(m.id)) return;

      seenIds.add(m.id);
      results.push({
        id: m.id,
        sourceType: 'managing_committee',
        committeeId: mc.id || `mc_${mc.year || 'active'}`,
        committeeTitleBn: mc.titleBn || mc.nameBn || 'ব্যবস্থাপনা কমিটি',
        nameBn: displayName,
        roleKey: m.role,
        roleLabelBn: (m.roleTitleBn || m.roleBn || m.roleTitleEn || m.role || '').trim(),
        designationBn: m.designation,
      });
    });
  });

  return results;
}

/**
 * Resolves all relational records for a student into a clean HSP Stipend Application draft
 * without ever matching people by name or conflating admission session with current session.
 */
export function resolveHspApplicationFromSources(
  ctx: HspResolutionContext
): HspResolutionResult {
  const {
    institution,
    student,
    enrollments = [],
    guardians = [],
    studentGuardians = [],
    examResults = [],
    academicClasses = [],
    academicSections = [],
    academicGroups = [],
    academicSessions = [],
    learnedLocations = [],
    staff = [],
    classTeacherAssignments = [],
    managingCommittee,
    managingCommitteesList = [],
    subCommittees = [],
    priorApplications = [],
    explicitAdmissionSession,
    deviceId,
    currentUserId,
  } = ctx;

  const conflicts: HspSourceConflict[] = [];
  const provenance: HspResolvedFieldProvenance[] = [];
  const institutionId = resolveInstitutionId(institution);

  // 1. Resolve Active Enrollment vs Admission Year/Session separately!
  const studentEnrollments = enrollments.filter((e) => e.studentId === student.id);
  const activeEnrollment =
    studentEnrollments.find((e) => e.status === 'active') ||
    studentEnrollments[studentEnrollments.length - 1];

  const resolvedClassId = activeEnrollment?.classId || student.classId || '';
  const classObj = academicClasses.find((c) => c.id === resolvedClassId);
  const resolvedClassNameBn = classObj?.nameBn || classObj?.name || student.class || '';

  const resolvedSectionId = activeEnrollment?.sectionId || student.sectionId || '';
  const sectionObj = academicSections.find((s) => s.id === resolvedSectionId);
  const resolvedSectionNameBn = sectionObj?.nameBn || sectionObj?.name || student.section || '';

  const resolvedGroupId = activeEnrollment?.groupId || student.groupId || '';
  const groupObj = academicGroups.find((g) => g.id === resolvedGroupId);
  const resolvedGroupNameBn = groupObj?.nameBn || groupObj?.name || student.group || '';

  const resolvedCurrentSessionId = activeEnrollment?.sessionId || student.sessionId || '';
  const sessionObj = academicSessions.find((s) => s.id === resolvedCurrentSessionId);
  const currentSessionName = sessionObj?.nameBn || sessionObj?.name || student.session || '';

  // CRITICAL: Admission session is read from admissionYear / year — NOT blindly from current session!
  const admissionSession =
    (explicitAdmissionSession || '').trim() ||
    (student.admissionYear || '').trim() ||
    (student.year || '').trim() ||
    '';

  if (admissionSession) {
    provenance.push({
      fieldPath: 'studentInfo.admissionSession',
      labelBn: 'ভর্তির শিক্ষাবর্ষ/সেশন',
      sourceLabelBn: student.admissionYear ? 'শিক্ষার্থী ভর্তি সন (admissionYear)' : 'শিক্ষার্থী ভর্তি বছর (year)',
      valuePreview: admissionSession,
    });
  }

  // 2. Resolve Board Registration Number separately from Exam Results & Student Profile
  const studentExamWithReg = examResults.find(
    (r) => r.studentId === student.id && r.registrationNo && r.registrationNo.trim().length > 0
  );
  const examBoardReg = normalizeDigitsPreserveLeadingZeros(studentExamWithReg?.registrationNo || '');
  const studentBoardReg = normalizeDigitsPreserveLeadingZeros(
    student.registrationNo || student.prevRegistrationNo || ''
  );

  if (examBoardReg && studentBoardReg) {
    pushConflictIfDifferent(
      conflicts,
      'studentInfo.boardRegistrationNo',
      'বোর্ড রেজিস্ট্রেশন নম্বর',
      'পরীক্ষা/বোর্ড ফলাফল রেকর্ড',
      examBoardReg,
      'শিক্ষার্থী প্রোফাইল',
      studentBoardReg,
      true
    );
  }
  const boardRegistrationNo = examBoardReg || studentBoardReg;
  if (boardRegistrationNo) {
    provenance.push({
      fieldPath: 'studentInfo.boardRegistrationNo',
      labelBn: 'বোর্ড রেজিস্ট্রেশন নম্বর',
      sourceLabelBn: examBoardReg ? 'পরীক্ষা/বোর্ড রেকর্ড' : 'শিক্ষার্থী প্রোফাইল',
      valuePreview: boardRegistrationNo,
    });
  }

  // 3. Student Personal Info
  const rollPreserved = (activeEnrollment?.roll || student.roll || '').trim();
  const birthRegPreserved = normalizeDigitsPreserveLeadingZeros(student.birthRegistrationNo);

  const studentInfo: HspStudentInfoBlock = {
    nameBn: (student.nameBn || '').trim(),
    nameEn: (student.name || '').trim(),
    birthRegistrationNo: birthRegPreserved,
    dateOfBirth: (student.dateOfBirth || (student as any).dob || '').trim(),
    gender:
      student.gender === 'Female'
        ? 'Female'
        : student.gender === 'Other'
        ? 'Other'
        : student.gender === 'Male'
        ? 'Male'
        : '',
    birthPlace: ((student as any).birthPlace || student.districtBn || student.district || '').trim(),
    nationalityProfileValue: (student.nationality || '').trim(),
    nationalityPrintedBn: 'বাংলাদেশী',
    nationalityMismatchConfirmed: false,
    religion: (student.religion || '').trim(),
    occupationProfileValue: 'শিক্ষার্থী',
    occupationPrintedBn: 'শিক্ষার্থী',
    photoRef: student.photo || student.photoUrl || undefined,
    boardRegistrationNo,
    admissionSession,
    currentSessionId: resolvedCurrentSessionId || undefined,
    currentSessionName,
    currentClassId: resolvedClassId || undefined,
    currentClassNameBn: resolvedClassNameBn,
    currentGroupId: resolvedGroupId || undefined,
    currentGroupNameBn: resolvedGroupNameBn,
    currentSectionId: resolvedSectionId || undefined,
    currentSectionNameBn: resolvedSectionNameBn,
    currentRoll: rollPreserved,
    enrollmentId: activeEnrollment?.id,
  };

  provenance.push({
    fieldPath: 'studentInfo',
    labelBn: 'শিক্ষার্থীর ব্যক্তিগত ও শ্রেণি তথ্য',
    sourceLabelBn: activeEnrollment ? 'শিক্ষার্থী প্রোফাইল ও সক্রিয় ভর্তি রেকর্ড' : 'শিক্ষার্থী প্রোফাইল',
    valuePreview: `${studentInfo.nameBn || studentInfo.nameEn} (${resolvedClassNameBn}, রোল: ${rollPreserved || '—'})`,
  });

  // 4. Separate Person Records via student_guardians -> guardians (strictly by studentId & guardianId!)
  const linkedGuardianRows = studentGuardians.filter((sg) => sg.studentId === student.id);
  const findLinkedGuardianByRelation = (matchFn: (rel: string) => boolean): Guardian | undefined => {
    const link = linkedGuardianRows.find((sg) => matchFn((sg.relation || '').trim().toLowerCase()));
    if (!link) return undefined;
    return guardians.find((g) => g.id === link.guardianId);
  };

  const linkedFather = findLinkedGuardianByRelation(
    (r) => r === 'father' || r === 'পিতা' || r === 'বাবা'
  );
  const linkedMother = findLinkedGuardianByRelation(
    (r) => r === 'mother' || r === 'মাতা' || r === 'মা'
  );
  const linkedOther = findLinkedGuardianByRelation(
    (r) => r !== 'father' && r !== 'পিতা' && r !== 'বাবা' && r !== 'mother' && r !== 'মাতা' && r !== 'মা'
  );

  // Father person block + conflict detection
  if (linkedFather) {
    pushConflictIfDifferent(
      conflicts,
      'father.nid',
      'পিতার এনআইডি',
      'অভিভাবক রেকর্ড (guardians)',
      linkedFather.nid || '',
      'শিক্ষার্থী প্রোফাইল',
      student.fatherNid || '',
      true
    );
    pushConflictIfDifferent(
      conflicts,
      'father.mobile',
      'পিতার মোবাইল',
      'অভিভাবক রেকর্ড (guardians)',
      linkedFather.primaryContact || '',
      'শিক্ষার্থী প্রোফাইল',
      student.fatherMobile || '',
      true
    );
  }

  const parentsAliveFromProfile = mapParentsStatusToQ2(student.parentsStatus);

  const rawFatherNid = normalizeDigitsPreserveLeadingZeros(linkedFather?.nid || student.fatherNid);
  const fatherInferredDeceasedNoNid =
    !student.fatherNidStatus &&
    !rawFatherNid &&
    (parentsAliveFromProfile === 'only_mother' || parentsAliveFromProfile === 'neither_alive');
  const fatherNidStatus: import('../../../types').ParentNidStatus =
    student.fatherNidStatus || (fatherInferredDeceasedNoNid ? 'unavailable' : 'available');
  const fatherNidUnavailableReason: import('../../../types').ParentNidUnavailableReason | '' =
    fatherNidStatus === 'unavailable'
      ? student.fatherNidUnavailableReason || (fatherInferredDeceasedNoNid ? 'deceased' : '')
      : '';

  const father: HspPersonBlock = {
    personId: linkedFather?.id,
    nameBn: (linkedFather?.nameBn || student.fatherNameBn || '').trim(),
    nameEn: (linkedFather?.name || student.fatherName || '').trim(),
    nid: fatherNidStatus === 'unavailable' ? '' : rawFatherNid,
    nidStatus: fatherNidStatus,
    nidUnavailableReason: fatherNidUnavailableReason,
    birthRegistrationNo:
      fatherNidUnavailableReason === 'deceased'
        ? ''
        : normalizeDigitsPreserveLeadingZeros(student.fatherBirthRegistrationNo),
    deathRegistrationNo:
      fatherNidUnavailableReason === 'deceased'
        ? normalizeDigitsPreserveLeadingZeros(student.fatherDeathRegistrationNo)
        : '',
    dob: (student.fatherDob || '').trim(),
    mobile: normalizeDigitsPreserveLeadingZeros(linkedFather?.primaryContact || student.fatherMobile),
    occupation: (linkedFather?.occupation || student.fatherProfession || '').trim(),
  };

  // Mother person block + conflict detection
  if (linkedMother) {
    pushConflictIfDifferent(
      conflicts,
      'mother.nid',
      'মাতার এনআইডি',
      'অভিভাবক রেকর্ড (guardians)',
      linkedMother.nid || '',
      'শিক্ষার্থী প্রোফাইল',
      student.motherNid || '',
      true
    );
    pushConflictIfDifferent(
      conflicts,
      'mother.mobile',
      'মাতার মোবাইল',
      'অভিভাবক রেকর্ড (guardians)',
      linkedMother.primaryContact || '',
      'শিক্ষার্থী প্রোফাইল',
      student.motherMobile || '',
      true
    );
  }

  const rawMotherNid = normalizeDigitsPreserveLeadingZeros(linkedMother?.nid || student.motherNid);
  const motherInferredDeceasedNoNid =
    !student.motherNidStatus &&
    !rawMotherNid &&
    (parentsAliveFromProfile === 'only_father' || parentsAliveFromProfile === 'neither_alive');
  const motherNidStatus: import('../../../types').ParentNidStatus =
    student.motherNidStatus || (motherInferredDeceasedNoNid ? 'unavailable' : 'available');
  const motherNidUnavailableReason: import('../../../types').ParentNidUnavailableReason | '' =
    motherNidStatus === 'unavailable'
      ? student.motherNidUnavailableReason || (motherInferredDeceasedNoNid ? 'deceased' : '')
      : '';

  const mother: HspPersonBlock = {
    personId: linkedMother?.id,
    nameBn: (linkedMother?.nameBn || student.motherNameBn || '').trim(),
    nameEn: (linkedMother?.name || student.motherName || '').trim(),
    nid: motherNidStatus === 'unavailable' ? '' : rawMotherNid,
    nidStatus: motherNidStatus,
    nidUnavailableReason: motherNidUnavailableReason,
    birthRegistrationNo:
      motherNidUnavailableReason === 'deceased'
        ? ''
        : normalizeDigitsPreserveLeadingZeros(student.motherBirthRegistrationNo),
    deathRegistrationNo:
      motherNidUnavailableReason === 'deceased'
        ? normalizeDigitsPreserveLeadingZeros(student.motherDeathRegistrationNo)
        : '',
    dob: (student.motherDob || '').trim(),
    mobile: normalizeDigitsPreserveLeadingZeros(linkedMother?.primaryContact || student.motherMobile),
    occupation: (linkedMother?.occupation || student.motherProfession || '').trim(),
  };

  const specialEntryInfo = deriveHspSpecialEntryInfo(father, mother);

  // Guardian selection resolution (respecting regular + PMEAT special entry rules 02a & 02b)
  const mappedRel = mapGuardianRelationStringToSelection(student.guardianRelation);
  let guardianSelection: HspGuardianSelectionType | '' = mappedRel.selection;
  let otherGuardianRelation: HspOtherGuardianRelation | '' = mappedRel.otherRelation;

  // Guard: never pre-select 'other' if parents are not both deceased / both lacking NID
  if (
    guardianSelection === 'other' &&
    parentsAliveFromProfile !== 'neither_alive' &&
    !specialEntryInfo.bothUnavailable
  ) {
    guardianSelection = '';
    otherGuardianRelation = '';
  }

  // Rule 02(a): If one parent lacks NID and the other has NID, guide to the parent with NID
  if (specialEntryInfo.fatherUnavailable && !specialEntryInfo.motherUnavailable) {
    if (!guardianSelection || guardianSelection === 'father') {
      guardianSelection = 'mother';
      otherGuardianRelation = '';
    }
  } else if (specialEntryInfo.motherUnavailable && !specialEntryInfo.fatherUnavailable) {
    if (!guardianSelection || guardianSelection === 'mother') {
      guardianSelection = 'father';
      otherGuardianRelation = '';
    }
  } else if (specialEntryInfo.bothUnavailable && (guardianSelection === 'father' || guardianSelection === 'mother')) {
    guardianSelection = 'other';
  }

  let selectedGuardian: HspPersonBlock = {
    nameBn: '',
    nameEn: '',
    nid: '',
    dob: '',
    mobile: '',
    occupation: '',
  };

  if (guardianSelection === 'father') {
    selectedGuardian = { ...father };
  } else if (guardianSelection === 'mother') {
    selectedGuardian = { ...mother };
  } else if (guardianSelection === 'other') {
    selectedGuardian = {
      personId: linkedOther?.id,
      nameBn: (linkedOther?.nameBn || student.guardianName || '').trim(),
      nameEn: (linkedOther?.name || student.guardianNameEn || '').trim(),
      nid: normalizeDigitsPreserveLeadingZeros(linkedOther?.nid || student.guardianNid),
      dob: (student.guardianDob || '').trim(),
      mobile: normalizeDigitsPreserveLeadingZeros(linkedOther?.primaryContact || student.guardianMobile),
      occupation: (linkedOther?.occupation || student.guardianProfession || '').trim(),
    };
  }

  // 5. Addresses (Permanent & Present from location master + student)
  const permanentAddress: HspAddressBlock = {
    divisionId: student.divisionId,
    divisionBn: findLocationLabel(learnedLocations, student.divisionId, student.divisionBn || student.division),
    districtId: student.districtId,
    districtBn: findLocationLabel(learnedLocations, student.districtId, student.districtBn || student.district),
    upazilaId: student.upazilaId,
    upazilaBn: findLocationLabel(learnedLocations, student.upazilaId, student.upazilaBn || student.upazila),
    unionId: student.unionId,
    unionOrPourashavaBn: findLocationLabel(
      learnedLocations,
      student.unionId,
      student.pourashavaBn || student.pourashava || student.unionBn || student.union
    ),
    wardNo: (student.wardNo || '').trim(),
    villageOrHouseBn: [student.villageBn || student.village, student.houseNo]
      .filter(Boolean)
      .join(', ')
      .trim(),
  };

  const presentAddressSameAsPermanent = student.isAddressSame === true;
  const presentAddress: HspAddressBlock = presentAddressSameAsPermanent
    ? { ...permanentAddress }
    : {
        divisionId: student.presentDivisionId,
        divisionBn: findLocationLabel(learnedLocations, student.presentDivisionId, student.presentDivision),
        districtId: student.presentDistrictId,
        districtBn: findLocationLabel(learnedLocations, student.presentDistrictId, student.presentDistrict),
        upazilaId: student.presentUpazilaId,
        upazilaBn: findLocationLabel(learnedLocations, student.presentUpazilaId, student.presentUpazila),
        unionId: student.presentUnionId,
        unionOrPourashavaBn: findLocationLabel(learnedLocations, student.presentUnionId, student.presentUnion),
        wardNo: '',
        villageOrHouseBn: [student.presentVillage, student.presentHouseNo]
          .filter(Boolean)
          .join(', ')
          .trim(),
      };

  // 6. Institution Info
  const institutionInfo: HspInstitutionInfoBlock = {
    institutionId,
    nameBn: (institution.nameBn || institution.name || '').trim(),
    eiin: normalizeDigitsPreserveLeadingZeros(institution.eiin),
    divisionBn: (institution.divisionBn || institution.division || institution.defaultDivision || '').trim(),
    districtBn: (institution.districtBn || institution.district || institution.defaultDistrict || '').trim(),
    upazilaBn: (institution.upazilaBn || institution.upazila || institution.defaultUpazila || '').trim(),
  };

  // 7. Prior Same-Period Application & Verified Family Answers (Empty vs 'no' strictly preserved!)
  const priorForStudent = priorApplications
    .filter((a) => a.studentId === student.id && a.institutionId === institutionId)
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))[0];

  const familyAnswers: HspFamilyAnswers = priorForStudent
    ? { ...priorForStudent.familyAnswers }
    : {};

  if (!familyAnswers.q2_parentsAlive && parentsAliveFromProfile) {
    familyAnswers.q2_parentsAlive = parentsAliveFromProfile;
  }
  if (!familyAnswers.q12_guardianOccupation) {
    const inferredOcc = mapOccupationToQ12(
      selectedGuardian.occupation || father.occupation || mother.occupation
    );
    if (inferredOcc) familyAnswers.q12_guardianOccupation = inferredOcc;
  }

  // 8. Committee Members Resolution (Decision strictly starts as 'pending'!)
  const headTeacherStaff = staff.find(
    (s) =>
      (s.status || 'active') === 'active' &&
      (s.id === institution.headmasterStaffId ||
        s.designationId === 'des_head_teacher' ||
        s.designation === 'Head Teacher' ||
        s.designation === 'প্রধান শিক্ষক' ||
        s.designationBn === 'প্রধান শিক্ষক')
  );

  // Member Secretary — strictly resolved from HR -> Teacher Allocation (classTeacherAssignments)
  const classTeacherRes = resolveClassTeacherForStudent({
    classId: resolvedClassId,
    className: resolvedClassNameBn || student.class,
    sectionId: resolvedSectionId,
    sectionName: studentInfo.currentSectionNameBn || student.section,
    sessionId: resolvedCurrentSessionId,
    sessionName: studentInfo.currentSessionName || admissionSession,
    classTeacherAssignments,
    staff,
    academicClasses,
    academicSections,
  });

  const resolvedClassTeacher = classTeacherRes.status === 'resolved' ? classTeacherRes.teacher : undefined;
  const resolvedClassTeacherAssignment =
    classTeacherRes.status === 'resolved' ? classTeacherRes.assignment : undefined;

  // Member — strictly resolved from active, non-expired Committee Management records
  const eligibleReps = resolveEligibleCommitteeRepresentatives({
    managingCommittee,
    managingCommitteesList,
    subCommittees,
  });
  const defaultRep = eligibleReps.length === 1 ? eligibleReps[0] : undefined;

  const committeeReview: HspCommitteeReview = {
    decision: 'pending',
    presidentStaffId: headTeacherStaff?.id,
    presidentNameBn:
      headTeacherStaff?.nameBn ||
      headTeacherStaff?.name ||
      institution.headmasterNameBn ||
      institution.headmasterName ||
      '',
    memberSourceType: defaultRep?.sourceType,
    memberCommitteeId: defaultRep?.committeeId,
    memberRefId: defaultRep?.id,
    memberRoleLabelBn: defaultRep?.roleLabelBn,
    memberNameBn: defaultRep?.nameBn || '',
    memberSecretaryAssignmentId: resolvedClassTeacherAssignment?.id,
    memberSecretaryStaffId: resolvedClassTeacher?.id || resolvedClassTeacherAssignment?.teacherId,
    memberSecretaryDesignationBn:
      resolvedClassTeacher?.designationBn ||
      resolvedClassTeacher?.designation ||
      resolvedClassTeacherAssignment?.teacherDesignation ||
      '',
    memberSecretaryNameBn:
      resolvedClassTeacher?.nameBn ||
      resolvedClassTeacher?.name ||
      resolvedClassTeacherAssignment?.teacherNameBn ||
      resolvedClassTeacherAssignment?.teacherName ||
      '',
    decisionHistory: [],
  };

  // CRITICAL: Payment NEVER auto-copies student/guardian contact mobile into payment account!
  const payment = createEmptyPaymentDetails();

  const now = new Date().toISOString();
  const cleanSessionKey = normalizeDigitsPreserveLeadingZeros(admissionSession || 'pending');

  const draft: HspStipendApplication = {
    id: `hsp_app_${institutionId}_${student.id}_${cleanSessionKey || Date.now()}`,
    institutionId,
    studentId: student.id,
    programCode: 'HSP_PMEAT',
    admissionSession,
    currentSessionId: resolvedCurrentSessionId || undefined,
    templateVersion: CURRENT_HSP_TEMPLATE_VERSION,
    entryMode: specialEntryInfo.entryMode,
    studentInfo,
    father,
    mother,
    guardianSelection,
    otherGuardianRelation,
    selectedGuardian,
    payment,
    permanentAddress,
    presentAddressSameAsPermanent,
    presentAddress,
    institutionInfo,
    familyAnswers,
    unresolvedConflicts: conflicts,
    workflowStatus: 'draft',
    committeeReview,
    hspMisSyncStatus: 'not_submitted',
    revision: 0,
    deviceId,
    createdAt: now,
    updatedAt: now,
    createdByUserId: currentUserId,
    updatedByUserId: currentUserId,
  };

  return {
    draft,
    conflicts,
    provenance,
    reusedPriorApplicationId: priorForStudent?.id,
  };
}

export interface HspSpecialEntryInfo {
  isSpecialEntry: boolean;
  entryMode: 'regular' | 'special';
  fatherUnavailable: boolean;
  motherUnavailable: boolean;
  bothUnavailable: boolean;
  circularRuleCode: '02a' | '02b' | null;
  modeLabelBn: string;
  guidanceBn: string;
}

/**
 * Pure relational derivation of PMEAT HSP Special Entry mode based on Father & Mother NID status.
 * Strictly implements Circular 03 Dec 2026 (Rule 02a & Rule 02b).
 */
export function deriveHspSpecialEntryInfo(
  father?: Pick<HspPersonBlock, 'nidStatus' | 'nidUnavailableReason'> | null,
  mother?: Pick<HspPersonBlock, 'nidStatus' | 'nidUnavailableReason'> | null
): HspSpecialEntryInfo {
  const fatherUnavailable = father?.nidStatus === 'unavailable';
  const motherUnavailable = mother?.nidStatus === 'unavailable';
  const bothUnavailable = fatherUnavailable && motherUnavailable;
  const isSpecialEntry = fatherUnavailable || motherUnavailable;

  if (!isSpecialEntry) {
    return {
      isSpecialEntry: false,
      entryMode: 'regular',
      fatherUnavailable: false,
      motherUnavailable: false,
      bothUnavailable: false,
      circularRuleCode: null,
      modeLabelBn: 'সাধারণ এন্ট্রি',
      guidanceBn: '',
    };
  }

  if (bothUnavailable) {
    return {
      isSpecialEntry: true,
      entryMode: 'special',
      fatherUnavailable: true,
      motherUnavailable: true,
      bothUnavailable: true,
      circularRuleCode: '02b',
      modeLabelBn: 'নতুন শিক্ষার্থী এন্ট্রি (বিশেষ) — অনুচ্ছেদ ০২(খ)',
      guidanceBn:
        'পিতা ও মাতা উভয়ের এনআইডি না থাকায় অনুমোদিত অভিভাবক (আপন ভাই/বোন/দাদা/দাদী/নানা/নানী) নির্বাচন করুন, শিক্ষার্থীর নিজ নামীয় স্কুল ব্যাংকিং হিসাব ব্যবহার করুন এবং প্রতিষ্ঠান প্রধানের প্রত্যয়নপত্র সংযুক্ত করুন।',
    };
  }

  const availableParentBn = fatherUnavailable ? 'মাতা' : 'পিতা';
  const unavailableParentBn = fatherUnavailable ? 'পিতা' : 'মাতা';
  return {
    isSpecialEntry: true,
    entryMode: 'special',
    fatherUnavailable,
    motherUnavailable,
    bothUnavailable: false,
    circularRuleCode: '02a',
    modeLabelBn: 'নতুন শিক্ষার্থী এন্ট্রি (বিশেষ) — অনুচ্ছেদ ০২(ক)',
    guidanceBn: `${unavailableParentBn}র এনআইডি না থাকায় বৈধ এনআইডি-ধারী ${availableParentBn}-কে অভিভাবক হিসেবে নির্বাচন করুন এবং HSP-MIS-এ বিশেষ এন্ট্রির জন্য প্রতিষ্ঠান প্রধানের প্রত্যয়নপত্র সংযুক্ত করুন।`,
  };
}

/**
 * Builds a minimal, authoritative patch strictly for Father/Mother NID availability & reason
 * so Stipend <-> Student Enrollment remain bidirectionally synchronized.
 */
export function buildParentNidSyncPatch(
  app: HspStipendApplication,
  student: Student
): Partial<Student> {
  const patch: Partial<Student> = {};
  const fStatus = app.father.nidStatus || 'available';
  const fReason = fStatus === 'unavailable' ? app.father.nidUnavailableReason || '' : '';
  const fIsDeceased = fStatus === 'unavailable' && fReason === 'deceased';
  const fBirthReg =
    fStatus === 'unavailable' && !fIsDeceased
      ? normalizeDigitsPreserveLeadingZeros(app.father.birthRegistrationNo)
      : '';
  const fDeathReg = fIsDeceased
    ? normalizeDigitsPreserveLeadingZeros(app.father.deathRegistrationNo)
    : '';

  const mStatus = app.mother.nidStatus || 'available';
  const mReason = mStatus === 'unavailable' ? app.mother.nidUnavailableReason || '' : '';
  const mIsDeceased = mStatus === 'unavailable' && mReason === 'deceased';
  const mBirthReg =
    mStatus === 'unavailable' && !mIsDeceased
      ? normalizeDigitsPreserveLeadingZeros(app.mother.birthRegistrationNo)
      : '';
  const mDeathReg = mIsDeceased
    ? normalizeDigitsPreserveLeadingZeros(app.mother.deathRegistrationNo)
    : '';

  if (fStatus !== (student.fatherNidStatus || 'available')) {
    patch.fatherNidStatus = fStatus;
  }
  if (fReason !== (student.fatherNidUnavailableReason || '')) {
    patch.fatherNidUnavailableReason = fReason;
  }
  if (fBirthReg !== normalizeDigitsPreserveLeadingZeros(student.fatherBirthRegistrationNo)) {
    patch.fatherBirthRegistrationNo = fBirthReg;
  }
  if (fDeathReg !== normalizeDigitsPreserveLeadingZeros(student.fatherDeathRegistrationNo)) {
    patch.fatherDeathRegistrationNo = fDeathReg;
  }
  if (fStatus === 'unavailable' && student.fatherNid) {
    patch.fatherNid = '';
  }

  if (mStatus !== (student.motherNidStatus || 'available')) {
    patch.motherNidStatus = mStatus;
  }
  if (mReason !== (student.motherNidUnavailableReason || '')) {
    patch.motherNidUnavailableReason = mReason;
  }
  if (mBirthReg !== normalizeDigitsPreserveLeadingZeros(student.motherBirthRegistrationNo)) {
    patch.motherBirthRegistrationNo = mBirthReg;
  }
  if (mDeathReg !== normalizeDigitsPreserveLeadingZeros(student.motherDeathRegistrationNo)) {
    patch.motherDeathRegistrationNo = mDeathReg;
  }
  if (mStatus === 'unavailable' && student.motherNid) {
    patch.motherNid = '';
  }

  return patch;
}

/**
 * Computes explicit canonical profile updates when an authorized user approves
 * syncing corrected student/parent/address fields back to the student record.
 */
export function buildStudentProfileSyncPatch(
  app: HspStipendApplication,
  student: Student
): Partial<Student> {
  const patch: Partial<Student> = {
    ...buildParentNidSyncPatch(app, student),
  };

  if (app.studentInfo.nameBn && app.studentInfo.nameBn !== student.nameBn) {
    patch.nameBn = app.studentInfo.nameBn;
  }
  if (app.studentInfo.nameEn && app.studentInfo.nameEn !== student.name) {
    patch.name = app.studentInfo.nameEn;
  }
  if (
    app.studentInfo.birthRegistrationNo &&
    normalizeDigitsPreserveLeadingZeros(app.studentInfo.birthRegistrationNo) !==
      normalizeDigitsPreserveLeadingZeros(student.birthRegistrationNo)
  ) {
    patch.birthRegistrationNo = normalizeDigitsPreserveLeadingZeros(app.studentInfo.birthRegistrationNo);
  }
  if (app.studentInfo.dateOfBirth && app.studentInfo.dateOfBirth !== student.dateOfBirth) {
    patch.dateOfBirth = app.studentInfo.dateOfBirth;
  }
  if (app.studentInfo.gender && app.studentInfo.gender !== student.gender) {
    patch.gender = app.studentInfo.gender;
  }
  if (app.studentInfo.religion && app.studentInfo.religion !== student.religion) {
    patch.religion = app.studentInfo.religion;
  }
  if (app.studentInfo.boardRegistrationNo && app.studentInfo.boardRegistrationNo !== student.registrationNo) {
    patch.registrationNo = normalizeDigitsPreserveLeadingZeros(app.studentInfo.boardRegistrationNo);
  }

  // Father updates
  if (app.father.nameBn && app.father.nameBn !== student.fatherNameBn) patch.fatherNameBn = app.father.nameBn;
  if (app.father.nameEn && app.father.nameEn !== student.fatherName) patch.fatherName = app.father.nameEn;
  if (
    app.father.nidStatus !== 'unavailable' &&
    app.father.nid &&
    normalizeDigitsPreserveLeadingZeros(app.father.nid) !== normalizeDigitsPreserveLeadingZeros(student.fatherNid)
  ) {
    patch.fatherNid = normalizeDigitsPreserveLeadingZeros(app.father.nid);
  }
  if (app.father.dob && app.father.dob !== student.fatherDob) patch.fatherDob = app.father.dob;

  // Mother updates
  if (app.mother.nameBn && app.mother.nameBn !== student.motherNameBn) patch.motherNameBn = app.mother.nameBn;
  if (app.mother.nameEn && app.mother.nameEn !== student.motherName) patch.motherName = app.mother.nameEn;
  if (
    app.mother.nidStatus !== 'unavailable' &&
    app.mother.nid &&
    normalizeDigitsPreserveLeadingZeros(app.mother.nid) !== normalizeDigitsPreserveLeadingZeros(student.motherNid)
  ) {
    patch.motherNid = normalizeDigitsPreserveLeadingZeros(app.mother.nid);
  }
  if (app.mother.dob && app.mother.dob !== student.motherDob) patch.motherDob = app.mother.dob;

  // Guardian updates
  if (app.selectedGuardian.nid) patch.guardianNid = normalizeDigitsPreserveLeadingZeros(app.selectedGuardian.nid);
  if (app.selectedGuardian.dob) patch.guardianDob = app.selectedGuardian.dob;
  if (app.selectedGuardian.nameBn) patch.guardianName = app.selectedGuardian.nameBn;
  if (app.selectedGuardian.nameEn) patch.guardianNameEn = app.selectedGuardian.nameEn;
  if (app.selectedGuardian.mobile) patch.guardianMobile = normalizeDigitsPreserveLeadingZeros(app.selectedGuardian.mobile);
  if (app.selectedGuardian.occupation) patch.guardianProfession = app.selectedGuardian.occupation;

  // Permanent address updates
  if (app.permanentAddress.divisionId) patch.divisionId = app.permanentAddress.divisionId;
  if (app.permanentAddress.divisionBn) patch.divisionBn = app.permanentAddress.divisionBn;
  if (app.permanentAddress.districtId) patch.districtId = app.permanentAddress.districtId;
  if (app.permanentAddress.districtBn) patch.districtBn = app.permanentAddress.districtBn;
  if (app.permanentAddress.upazilaId) patch.upazilaId = app.permanentAddress.upazilaId;
  if (app.permanentAddress.upazilaBn) patch.upazilaBn = app.permanentAddress.upazilaBn;
  if (app.permanentAddress.unionId) patch.unionId = app.permanentAddress.unionId;
  if (app.permanentAddress.unionOrPourashavaBn) patch.unionBn = app.permanentAddress.unionOrPourashavaBn;
  if (app.permanentAddress.wardNo) patch.wardNo = app.permanentAddress.wardNo;
  if (app.permanentAddress.villageOrHouseBn) patch.villageBn = app.permanentAddress.villageOrHouseBn;

  patch.isAddressSame = app.presentAddressSameAsPermanent;

  return patch;
}

export interface StudentParentInfo {
  fatherNameBn: string;
  fatherNameEn: string;
  fatherDisplay: string;
  motherNameBn: string;
  motherNameEn: string;
  motherDisplay: string;
  isFatherMissing: boolean;
  isMotherMissing: boolean;
}

const BN_TO_EN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

/**
 * Normalizes Bengali & English text + numerals (০-৯ -> 0-9) for reliable
 * case-insensitive partial search across names, rolls, and student IDs.
 */
export function normalizeStipendSearchText(value?: string | number | null): string {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/[০-৯]/g, (d) => BN_TO_EN_DIGITS[d] || d)
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function isFatherRelation(rel?: string): boolean {
  const r = (rel || '').trim().toLowerCase();
  return r === 'father' || r === 'পিতা' || r === 'বাবা';
}

function isMotherRelation(rel?: string): boolean {
  const r = (rel || '').trim().toLowerCase();
  return r === 'mother' || r === 'মাতা' || r === 'মা';
}

/**
 * Batched O(N + M) relational resolution of Father & Mother names for all students
 * from authoritative Student master records + StudentGuardian -> Guardian tables.
 * - Zero per-row database queries
 * - Zero duplicate father/mother columns stored in stipend records
 * - Never injects placeholder names ("Unknown", "N/A", etc.)
 */
export function buildStudentParentsMap(
  students: Student[] = [],
  studentGuardians: StudentGuardian[] = [],
  guardians: Guardian[] = []
): Map<string, StudentParentInfo> {
  const guardianById = new Map<string, Guardian>();
  for (const g of guardians) {
    if (g?.id) guardianById.set(g.id, g);
  }

  const linksByStudentId = new Map<string, StudentGuardian[]>();
  for (const link of studentGuardians) {
    if (!link?.studentId) continue;
    const arr = linksByStudentId.get(link.studentId);
    if (arr) {
      arr.push(link);
    } else {
      linksByStudentId.set(link.studentId, [link]);
    }
  }

  const result = new Map<string, StudentParentInfo>();

  for (const st of students) {
    if (!st?.id) continue;
    const links = linksByStudentId.get(st.id) || [];

    let linkedFather: Guardian | undefined;
    let linkedMother: Guardian | undefined;
    for (const link of links) {
      const g = guardianById.get(link.guardianId);
      if (!g) continue;
      const rel = link.relation || g.relation;
      if (!linkedFather && isFatherRelation(rel)) {
        linkedFather = g;
      } else if (!linkedMother && isMotherRelation(rel)) {
        linkedMother = g;
      }
    }

    const fatherNameBn = (st.fatherNameBn || linkedFather?.nameBn || '').trim();
    const fatherNameEn = (st.fatherName || linkedFather?.name || '').trim();
    const motherNameBn = (st.motherNameBn || linkedMother?.nameBn || '').trim();
    const motherNameEn = (st.motherName || linkedMother?.name || '').trim();

    const fatherDisplay = fatherNameBn || fatherNameEn;
    const motherDisplay = motherNameBn || motherNameEn;

    result.set(st.id, {
      fatherNameBn,
      fatherNameEn,
      fatherDisplay,
      motherNameBn,
      motherNameEn,
      motherDisplay,
      isFatherMissing: !fatherDisplay,
      isMotherMissing: !motherDisplay,
    });
  }

  return result;
}

/**
 * Intelligent partial search matching Student Name, Father's Name, Mother's Name,
 * Student ID, Roll Number, Birth Registration, and Contact Numbers with
 * Bengali/English numeral normalization.
 */
export function matchesStudentSelectionQuery(
  student: Student,
  parents: StudentParentInfo | undefined,
  rawQuery: string
): boolean {
  const normalizedQuery = normalizeStipendSearchText(rawQuery);
  if (!normalizedQuery) return true;

  const haystack = normalizeStipendSearchText(
    [
      student.nameBn,
      student.name,
      parents?.fatherNameBn,
      parents?.fatherNameEn,
      parents?.motherNameBn,
      parents?.motherNameEn,
      student.roll,
      student.studentId,
      student.id,
      student.birthRegistrationNo,
      student.mobile,
      student.fatherMobile,
      student.motherMobile,
    ]
      .filter(Boolean)
      .join(' ')
  );

  // Support multi-word queries (e.g., "আয়েশা করিম" matching student name + father's name together!)
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  return tokens.every((token) => haystack.includes(token));
}

