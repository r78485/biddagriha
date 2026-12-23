import {
  AcademicClass,
  AcademicGroup,
  AcademicSection,
  CurriculumDefinition,
  CurriculumSubjectMapping,
  ExamineeSelectionRecord,
  ExamResult,
  ExamTerm,
  Institution,
  MasterSubject,
  StaffMember,
  Student,
  SubCommittee,
  SubjectItem
} from '../types';
import { StudentExamSummary, StudentSubjectReport } from './examCalculations';
import { GrandOverviewSummary } from './examOverviewCalculations';
import { isClassMatch, isGroupMatch, isReligionSubject, isSessionMatch, doesStudentMatchReligionSubject } from './academicRelations';
import { isActiveStudent } from './studentStatus';
import { toBengaliNumber } from './bengaliUtils';

export type ExamSubjectLike = SubjectItem | CurriculumSubjectMapping;

export function getSubjectCode(subject: ExamSubjectLike): string {
  return String((subject as SubjectItem).code || (subject as CurriculumSubjectMapping).subjectCode || '').trim();
}

export function isContinuousAssessmentSubject(subject: ExamSubjectLike): boolean {
  const s = subject as unknown as Record<string, unknown>;
  return (
    s.passLogic === 'continuous_non_gpa' ||
    s.passRule === 'continuous_non_gpa' ||
    s.subjectType === 'continuous_assessment' ||
    s.subjectType === 'continuous_non_gpa' ||
    s.category === 'continuous_assessment' ||
    s.category === 'continuous_non_gpa' ||
    s.isContinuousAssessmentOnly === true ||
    s.isContinuous === true
  );
}

export function isOptionalFourthSubject(subject: ExamSubjectLike): boolean {
  const s = subject as unknown as Record<string, unknown>;
  return Boolean(s.isOptional) || s.subjectType === 'optional_4th' || s.category === 'optional_4th';
}

export function resolveActiveCurriculumId(params: {
  exam?: ExamTerm | null;
  curriculums?: CurriculumDefinition[];
}): string {
  const { exam, curriculums = [] } = params;
  if (exam?.curriculumId) return exam.curriculumId;
  const activeCurr = curriculums.find(c => c.isDefault) || curriculums[0];
  return activeCurr?.id || 'curr_nctb_2012';
}

function canonicalMappingGroupKey(m: CurriculumSubjectMapping): string {
  const raw = String(m.groupId || m.groupName || 'general').trim().toLowerCase();
  if (!raw || raw === 'grp_general' || raw === 'general' || raw === 'common' || raw === 'সাধারণ') return 'general';
  if (raw === 'grp_science' || raw === 'science' || raw === 'বিজ্ঞান') return 'science';
  if (raw === 'grp_humanities' || raw === 'humanities' || raw === 'মানবিক') return 'humanities';
  if (raw === 'grp_business' || raw.includes('business') || raw.includes('ব্যবসায়')) return 'business';
  return raw;
}

/**
 * Resolves strictly the subjects configured in Academic -> Curriculum & Subjects
 * for the active curriculum and target class (and optional group), with full deduplication.
 * Never pulls arbitrary or unmapped subjects outside the user's class curriculum.
 */
export function resolveClassCurriculumSubjects(params: {
  curriculumMappings: CurriculumSubjectMapping[];
  curriculums?: CurriculumDefinition[];
  exam?: ExamTerm | null;
  targetClass: string;
  targetGroup?: string;
  academicClasses: AcademicClass[];
  academicGroups?: AcademicGroup[];
  masterSubjects?: MasterSubject[];
  dedupeAcrossGroups?: boolean;
}): (CurriculumSubjectMapping & { code: string })[] {
  const {
    curriculumMappings = [],
    curriculums = [],
    exam,
    targetClass,
    targetGroup,
    academicClasses = [],
    academicGroups = [],
    masterSubjects = [],
    dedupeAcrossGroups = false
  } = params;

  if (!targetClass) return [];

  const activeCurriculumId = resolveActiveCurriculumId({ exam, curriculums });
  const hasAnyForActiveCurr = curriculumMappings.some(
    cm => (cm.curriculumId || 'curr_nctb_2012') === activeCurriculumId
  );

  const matched = curriculumMappings.filter(cm => {
    if (cm.isActive === false) return false;
    const cmCurr = cm.curriculumId || 'curr_nctb_2012';
    if (hasAnyForActiveCurr && cmCurr !== activeCurriculumId) return false;
    if (!isClassMatch({ class: cm.className, classId: cm.classId }, targetClass, academicClasses)) return false;

    if (targetGroup && targetGroup !== 'all') {
      const isCommon =
        (!cm.groupName || cm.groupName === 'General' || cm.groupName === 'সাধারণ' || cm.groupName === 'Common') &&
        (!cm.groupId || cm.groupId === 'grp_general');
      if (isCommon) return true;
      return isGroupMatch({ group: cm.groupName, groupId: cm.groupId }, targetGroup, academicGroups);
    }

    return true;
  });

  const shouldCollapseByCode = dedupeAcrossGroups || Boolean(targetGroup && targetGroup !== 'all');
  const dedupedMap = new Map<string, CurriculumSubjectMapping & { code: string }>();

  matched.forEach(cm => {
    const code = String(cm.subjectCode || (cm as any).code || cm.id).trim();
    const grpKey = canonicalMappingGroupKey(cm);
    const key = shouldCollapseByCode ? code.toLowerCase() : `${grpKey}::${code.toLowerCase()}`;
    const normalized = { ...cm, code } as CurriculumSubjectMapping & { code: string };

    if (!dedupedMap.has(key)) {
      dedupedMap.set(key, normalized);
    } else if (shouldCollapseByCode && grpKey !== 'general') {
      const existing = dedupedMap.get(key)!;
      const existingGrp = canonicalMappingGroupKey(existing);
      // If collapsing across multiple stream groups when targetGroup === 'all',
      // mark collapsed entry as Common so cross-group student filtering / display remains clean
      if (!targetGroup || targetGroup === 'all') {
        if (existingGrp !== grpKey) {
          dedupedMap.set(key, {
            ...existing,
            groupId: 'grp_general',
            groupName: 'Common'
          });
        }
      } else {
        dedupedMap.set(key, normalized);
      }
    } else {
      // Last-write-wins for identical canonical key (user edits override legacy seed)
      dedupedMap.set(key, normalized);
    }
  });

  return sortSubjectsByDisplayOrder(Array.from(dedupedMap.values()), masterSubjects);
}

/**
 * Formats student pass/fail/absent result status consistently in Bangla or English:
 * - Merit List (`excludeAbsentInFailLabel = false`):
 *   e.g. "উত্তীর্ণ", "অকৃতকার্য: ১", "অকৃতকার্য: ১, অনুপস্থিত: ১", "অনুপস্থিত: ১", "অনুপস্থিত"
 * - Tabulation Sheet (`excludeAbsentInFailLabel = true`):
 *   shows failed count excluding absent ("অকৃতকার্য: ১" / "Fail: 1"), or "উত্তীর্ণ" / "Pass", or "অনুপস্থিত" / "Absent".
 */
export function formatStudentResultStatus(
  summary: StudentExamSummary | undefined,
  isBn: boolean,
  options?: { excludeAbsentInFailLabel?: boolean; compact?: boolean }
): string {
  const num = (v: number) => (isBn ? toBengaliNumber(v) : String(v));
  const excludeAbsent = Boolean(options?.excludeAbsentInFailLabel);
  const compact = Boolean(options?.compact);

  if (!summary) return isBn ? 'অনুপস্থিত' : 'Absent';
  const hasMarks = summary.hasAnyMarks ?? summary.subjectReports.some(r => r.hasMarks);
  if (!hasMarks || summary.isCompletelyAbsent) {
    return isBn ? 'অনুপস্থিত' : 'Absent';
  }
  if (summary.isWithheld) {
    return isBn ? 'স্থগিত' : 'Withheld';
  }
  if (summary.isPassed) {
    return isBn ? 'উত্তীর্ণ' : compact ? 'Pass' : 'Passed';
  }

  const absentCount = summary.absentSubjectCount ?? 0;
  const writtenFailCount =
    summary.failedWrittenSubjectCount ?? Math.max(0, (summary.failedSubjectCount || 0) - absentCount);

  if (excludeAbsent) {
    if (writtenFailCount > 0) {
      return isBn
        ? `${compact ? 'অকৃত' : 'অকৃতকার্য'}: ${num(writtenFailCount)}`
        : `${compact ? 'Fail' : 'Failed'}: ${writtenFailCount}`;
    }
    if (absentCount > 0) {
      return isBn
        ? `${compact ? 'অনু' : 'অনুপস্থিত'}: ${num(absentCount)}`
        : `${compact ? 'Abs' : 'Absent'}: ${absentCount}`;
    }
    return isBn ? (compact ? 'অকৃত' : 'অকৃতকার্য') : compact ? 'Fail' : 'Failed';
  }

  const parts: string[] = [];
  if (writtenFailCount > 0) {
    parts.push(
      isBn
        ? `${compact ? 'অকৃত' : 'অকৃতকার্য'}: ${num(writtenFailCount)}`
        : `${compact ? 'Fail' : 'Failed'}: ${writtenFailCount}`
    );
  }
  if (absentCount > 0) {
    parts.push(
      isBn
        ? `${compact ? 'অনু' : 'অনুপস্থিত'}: ${num(absentCount)}`
        : `${compact ? 'Abs' : 'Absent'}: ${absentCount}`
    );
  }

  if (parts.length > 0) return parts.join(', ');
  return isBn ? (compact ? 'অকৃত' : 'অকৃতকার্য') : compact ? 'Fail' : 'Failed';
}

/**
 * Sorts subjects deterministically using Subject Master / Class Subject Mapping displayOrder
 * and curriculum sequence — strictly without hardcoding subject names or codes in UI.
 *
 * Ordering guarantees:
 * 1. Regular GPA-bearing subjects come first (ordered by displayOrder -> master displayOrder -> original mapping index).
 * 2. Optional 4th subjects follow regular subjects (unless explicitly given a lower displayOrder).
 * 3. Continuous Assessment subjects always appear after all regular & optional subjects.
 */
export function sortSubjectsByDisplayOrder<T extends ExamSubjectLike>(
  subjects: T[],
  masterSubjects: MasterSubject[] = []
): T[] {
  const masterByCode = new Map<string, { master: MasterSubject; index: number }>();
  masterSubjects.forEach((ms, idx) => {
    const code = String(ms.code || ms.id || '').trim();
    if (code) {
      masterByCode.set(code, { master: ms, index: idx });
    }
  });

  return subjects
    .map((subject, originalIndex) => {
      const code = getSubjectCode(subject);
      const masterEntry = code ? masterByCode.get(code) : undefined;
      const isCA = isContinuousAssessmentSubject(subject);
      const isOpt = !isCA && isOptionalFourthSubject(subject);

      const explicitOrder =
        typeof subject.displayOrder === 'number'
          ? subject.displayOrder
          : typeof masterEntry?.master.displayOrder === 'number'
          ? masterEntry.master.displayOrder
          : undefined;

      // Tier: 0 = regular subjects, 1 = optional 4th subject, 2 = continuous assessment subjects
      const tier = isCA ? 2 : isOpt ? 1 : 0;

      return {
        subject,
        tier,
        hasExplicitOrder: explicitOrder !== undefined,
        explicitOrder: explicitOrder ?? Number.MAX_SAFE_INTEGER,
        originalIndex,
        masterIndex: masterEntry?.index ?? Number.MAX_SAFE_INTEGER
      };
    })
    .sort((a, b) => {
      // Continuous assessment subjects strictly appear after all regular/optional subjects
      if (a.tier !== b.tier) return a.tier - b.tier;
      // Within the same tier, honor explicit displayOrder from mapping or MasterSubject
      if (a.hasExplicitOrder || b.hasExplicitOrder) {
        if (a.explicitOrder !== b.explicitOrder) return a.explicitOrder - b.explicitOrder;
      }
      // Preserve class-curriculum mapping order (which already follows NCTB 1..10 order)
      if (a.originalIndex !== b.originalIndex) return a.originalIndex - b.originalIndex;
      return a.masterIndex - b.masterIndex;
    })
    .map(item => item.subject);
}

/**
 * Sorts a student's evaluated subject reports using the exact same display order rules.
 */
export function sortSubjectReportsByDisplayOrder(
  reports: StudentSubjectReport[],
  masterSubjects: MasterSubject[] = []
): StudentSubjectReport[] {
  const orderedSubjects = sortSubjectsByDisplayOrder(
    reports.map(r => r.subject),
    masterSubjects
  );
  const reportByRef = new Map<ExamSubjectLike, StudentSubjectReport>();
  reports.forEach(r => reportByRef.set(r.subject, r));
  return orderedSubjects
    .map(sub => reportByRef.get(sub))
    .filter((r): r is StudentSubjectReport => Boolean(r));
}

export interface CommitteeSignatory {
  id: string;
  name: string;
  nameBn: string;
  roleTitleBn: string;
  roleTitleEn: string;
  designation?: string;
  signatureUrl?: string;
  isPrincipal?: boolean;
}

/**
 * Relationally resolves Examination Committee signatories from the institutional
 * SubCommittee database (`sub_comm_exam` / Exam Committee) linked with HR Staff records
 * for optional auto-signatures. Never hardcodes person names.
 */
export function resolveExamCommitteeSignatories(params: {
  subCommittees?: SubCommittee[];
  staff?: StaffMember[];
  institution?: Institution;
  academicYear?: string;
}): CommitteeSignatory[] {
  const { subCommittees = [], staff = [], institution, academicYear } = params;

  const staffById = new Map<string, StaffMember>();
  staff.forEach(member => {
    staffById.set(member.id, member);
  });

  const headTeacher = staff.find(
    s =>
      s.designationId === 'des_head_teacher' ||
      s.designation === 'Head Teacher' ||
      s.designation === 'Principal' ||
      s.designationBn === 'প্রধান শিক্ষক' ||
      s.designationBn === 'অধ্যক্ষ'
  );

  // Locate active Exam Management Committee in subCommittees
  const examCommittees = subCommittees.filter(c => {
    if (c.status === 'dissolved') return false;
    const key = (c.presetKey || c.code || '').toLowerCase();
    const nameEn = (c.name || '').toLowerCase();
    const nameBn = c.nameBn || '';
    return (
      key === 'sub_comm_exam' ||
      key.includes('exam') ||
      nameEn.includes('exam') ||
      nameBn.includes('পরীক্ষা')
    );
  });

  const targetCommittee =
    examCommittees.find(c => c.status === 'active' && (!academicYear || c.academicYear === academicYear)) ||
    examCommittees.find(c => c.status === 'active') ||
    examCommittees[0];

  const signatories: CommitteeSignatory[] = [];

  if (targetCommittee && Array.isArray(targetCommittee.members)) {
    const activeMembers = targetCommittee.members.filter(m => m.status !== 'inactive');
    // Sort: member_secretary / convener first, then members
    const rolePriority = (role: string) => {
      if (role === 'member_secretary') return 1;
      if (role === 'convener') return 2;
      if (role === 'member') return 3;
      return 4;
    };

    const sortedMembers = [...activeMembers].sort(
      (a, b) => rolePriority(a.role) - rolePriority(b.role)
    );

    // Take up to 3 committee members so signature row stays crisp and readable on print
    sortedMembers.slice(0, 3).forEach(member => {
      const linkedStaff = member.staffId ? staffById.get(member.staffId) : undefined;
      signatories.push({
        id: member.id,
        name: linkedStaff?.name || member.name || '',
        nameBn: linkedStaff?.nameBn || member.nameBn || member.name || '',
        roleTitleBn: member.roleTitleBn || (member.role === 'convener' ? 'আহ্বায়ক, পরীক্ষা কমিটি' : member.role === 'member_secretary' ? 'সদস্য-সচিব, পরীক্ষা কমিটি' : 'সদস্য, পরীক্ষা কমিটি'),
        roleTitleEn: member.roleTitleEn || (member.role === 'convener' ? 'Convener, Exam Committee' : member.role === 'member_secretary' ? 'Member Secretary, Exam Committee' : 'Member, Exam Committee'),
        designation: linkedStaff?.designationBn || linkedStaff?.designation || member.designation,
        signatureUrl: linkedStaff?.signaturePhoto
      });
    });
  }

  // Ensure Head Teacher / Principal is included as final counter-signatory if not already in the list
  const principalNameEn = headTeacher?.name || institution?.headmasterName || '';
  const principalNameBn = headTeacher?.nameBn || institution?.headmasterName || '';
  const principalSigUrl = headTeacher?.signaturePhoto || institution?.headmasterSignature;
  const principalAlreadyListed =
    headTeacher &&
    signatories.some(
      s =>
        (s.nameBn && principalNameBn && s.nameBn === principalNameBn) ||
        (s.name && principalNameEn && s.name === principalNameEn)
    );

  if (signatories.length === 0) {
    // Graceful relational fallback when no Exam Committee members have been added yet
    signatories.push(
      {
        id: 'fallback_tabulator',
        name: '',
        nameBn: '',
        roleTitleBn: 'পরীক্ষা নিয়ন্ত্রক / সদস্য-সচিব',
        roleTitleEn: 'Member Secretary, Exam Committee'
      },
      {
        id: 'fallback_convener',
        name: '',
        nameBn: '',
        roleTitleBn: 'আহ্বায়ক, পরীক্ষা কমিটি',
        roleTitleEn: 'Convener, Exam Committee'
      }
    );
  }

  if (!principalAlreadyListed) {
    signatories.push({
      id: headTeacher?.id || 'principal_signatory',
      name: principalNameEn,
      nameBn: principalNameBn,
      roleTitleBn: institution?.headmasterTitleBn || 'প্রধান শিক্ষক / অধ্যক্ষ',
      roleTitleEn: institution?.headmasterTitle || 'Headmaster / Principal',
      signatureUrl: principalSigUrl,
      isPrincipal: true
    });
  }

  return signatories;
}

/**
 * Dynamically generates the Result Policy Note (বি.দ্র.) strictly matching the student's
 * actual continuous assessment subjects and 4th optional subject calculation rules.
 * Returns null if no special policy note applies to this student/class.
 */
export function generateDynamicResultPolicyNote(params: {
  studentSummary: StudentExamSummary;
  isBn: boolean;
}): string | null {
  const { studentSummary, isBn } = params;
  const reports = studentSummary.subjectReports || [];

  const continuousSubjects = reports
    .filter(r => isContinuousAssessmentSubject(r.subject))
    .map(r => (isBn ? r.subject.nameBn || r.subject.name : r.subject.name))
    .filter(Boolean);

  const optionalSubjects = reports
    .filter(r => !isContinuousAssessmentSubject(r.subject) && isOptionalFourthSubject(r.subject))
    .map(r => (isBn ? r.subject.nameBn || r.subject.name : r.subject.name))
    .filter(Boolean);

  const uniqueContinuous = Array.from(new Set(continuousSubjects));
  const uniqueOptional = Array.from(new Set(optionalSubjects));

  const sentences: string[] = [];

  if (uniqueContinuous.length > 0) {
    const joined = isBn
      ? uniqueContinuous.length === 1
        ? uniqueContinuous[0]
        : `${uniqueContinuous.slice(0, -1).join(', ')} ও ${uniqueContinuous[uniqueContinuous.length - 1]}`
      : uniqueContinuous.length === 1
      ? uniqueContinuous[0]
      : `${uniqueContinuous.slice(0, -1).join(', ')} and ${uniqueContinuous[uniqueContinuous.length - 1]}`;

    sentences.push(
      isBn
        ? `ধারাবাহিক মূল্যায়নের বিষয় (${joined}) ফলাফল বিবরণীতে প্রদর্শিত হয়েছে, তবে সর্বমোট নম্বর ও জিপিএ নির্ধারণে অন্তর্ভুক্ত করা হয়নি।`
        : `Continuous assessment subject(s) (${joined}) are shown on the report card but excluded from Total Marks and GPA calculation.`
    );
  }

  if (uniqueOptional.length > 0) {
    const joinedOpt = uniqueOptional.join(', ');
    sentences.push(
      isBn
        ? `চতুর্থ বিষয় (${joinedOpt})-এ প্রাপ্ত গ্রেড পয়েন্ট ২.০০-এর অতিরিক্ত অংশ অন্যান্য আবশ্যিক বিষয়ের মোট গ্রেড পয়েন্টের সাথে যোগ করে আবশ্যিক বিষয়ের সংখ্যা দিয়ে ভাগ করে চূড়ান্ত জিপিএ (সর্বোচ্চ ৫.০০) নির্ধারণ করা হয়েছে।`
        : `For the 4th optional subject (${joinedOpt}), grade points above 2.00 are added to compulsory subjects and divided by the number of compulsory subjects to calculate final GPA (capped at 5.00).`
    );
  }

  if (sentences.length === 0) return null;

  return `${isBn ? 'বি.দ্র.:' : 'Note:'} ${sentences.join(' ')}`;
}

export interface ContinuousAssessmentColumnsData {
  mcq: number | null;
  cw: number | null;
  prac: number | null;
  ct: number | null;
  total: number;
  gp: string;
  grade: string;
  hasMarks: boolean;
}

/**
 * Extracts Continuous Assessment column values (MCQ, CW, Prac, CT, Total, GP, Grade)
 * directly from persisted ExamResult and evaluated report without hardcoding.
 */
export function extractContinuousAssessmentBreakdown(
  rep: StudentSubjectReport | undefined,
  rawResult: ExamResult | undefined
): ContinuousAssessmentColumnsData {
  if (!rep || !rep.hasMarks) {
    return { mcq: null, cw: null, prac: null, ct: null, total: 0, gp: '—', grade: '—', hasMarks: false };
  }

  const subAny = rep.subject as unknown as Record<string, unknown>;
  const hasConfiguredMcq = Number(subAny?.mcqMarks || 0) > 0;

  const mcqRaw =
    rawResult?.mcqMarksObtained ??
    rawResult?.mcq ??
    (typeof rep.scores.mcq === 'number' ? rep.scores.mcq : undefined);
  const cwRaw =
    rawResult?.cwMarksObtained ??
    rawResult?.cw ??
    (typeof rep.scores.cw === 'number' ? rep.scores.cw : undefined);
  const pracRaw =
    rawResult?.practicalMarksObtained ??
    rawResult?.practical ??
    (typeof rep.scores.practical === 'number' ? rep.scores.practical : undefined);
  const ctRaw =
    rawResult?.ctMarksObtained ??
    rawResult?.ct ??
    (typeof rep.scores.ct === 'number' ? rep.scores.ct : undefined);
  const contTotal =
    rawResult?.continuousMarksObtained ??
    rawResult?.continuous ??
    (typeof rep.scores.continuous === 'number' ? rep.scores.continuous : undefined);

  const hasDetailedSplit = cwRaw !== undefined || ctRaw !== undefined || pracRaw !== undefined;
  const mcq =
    hasConfiguredMcq || (mcqRaw !== undefined && Number(mcqRaw) > 0)
      ? Number(mcqRaw ?? 0)
      : null;
  const cw = hasDetailedSplit ? Number(cwRaw ?? 0) : contTotal !== undefined ? Number(contTotal) : null;
  const prac = hasDetailedSplit ? Number(pracRaw ?? 0) : null;
  const ct = hasDetailedSplit ? Number(ctRaw ?? 0) : null;

  return {
    mcq,
    cw,
    prac,
    ct,
    total: rep.evaluation.total,
    gp: rep.evaluation.gpa.toFixed(2),
    grade: rep.evaluation.grade,
    hasMarks: true
  };
}

export interface ClassProgressMetric {
  classId: string;
  className: string;
  classNameBn: string;
  enrolled: number;
  examinees: number;
  passed: number;
  failed: number;
  expectedEntries: number;
  completedEntries: number;
  marksCompletionPercent: number;
  resultStatus: 'ready' | 'in_progress' | 'not_started';
}

export interface ExamDashboardMetrics {
  overallMarksCompletionPercent: number;
  totalExpectedEntries: number;
  totalCompletedEntries: number;
  classesReadyCount: number;
  totalActiveClasses: number;
  resultReadinessStatus: 'ready' | 'in_progress' | 'not_started';
  classProgress: ClassProgressMetric[];
  gradeDistribution: {
    grade: string;
    labelBn: string;
    count: number;
    color: string;
  }[];
}

/**
 * Computes real database-driven exam progress, marks entry completion,
 * result readiness, and grade distribution metrics for the Overview Dashboard.
 */
export function computeExamProgressMetrics(params: {
  selectedSession: string;
  selectedExamId: string;
  exam?: ExamTerm;
  students: Student[];
  academicClasses: AcademicClass[];
  academicGroups: AcademicGroup[];
  academicSections: AcademicSection[];
  curriculumMappings: CurriculumSubjectMapping[];
  curriculums?: CurriculumDefinition[];
  examResults: ExamResult[];
  examineeSelections?: ExamineeSelectionRecord[];
  stats: GrandOverviewSummary;
}): ExamDashboardMetrics {
  const {
    selectedSession,
    selectedExamId,
    exam,
    students,
    academicClasses,
    academicGroups,
    curriculumMappings,
    curriculums,
    examResults,
    examineeSelections = [],
    stats
  } = params;

  const termResults = (examResults || []).filter(r => r.examId === selectedExamId);
  const termResultKeys = new Set<string>();
  termResults.forEach(r => {
    if (r.studentId && r.subjectId) {
      termResultKeys.add(`${r.studentId}::${r.subjectId}`);
      const subCodeFromRes = String((r as any).subjectCode || '').trim();
      if (subCodeFromRes) {
        termResultKeys.add(`${r.studentId}::${subCodeFromRes}`);
      }
      const suffixMatch = String(r.subjectId).match(/_([0-9]{2,4})$/);
      if (suffixMatch) {
        termResultKeys.add(`${r.studentId}::${suffixMatch[1]}`);
      }
    }
  });

  const absentStudentIds = new Set<string>();
  examineeSelections.forEach(sel => {
    if (sel.examId === selectedExamId && sel.status === 'absent') {
      absentStudentIds.add(sel.studentId);
    }
  });

  let totalExpectedEntries = 0;
  let totalCompletedEntries = 0;

  const classProgress: ClassProgressMetric[] = stats.classes.map(clsStat => {
    const classStudents = (students || []).filter(st => {
      const matchCls = isClassMatch(st, clsStat.classNameBn || clsStat.className, academicClasses);
      const matchSes = isSessionMatch(st, selectedSession);
      return matchCls && matchSes && isActiveStudent(st) && !absentStudentIds.has(st.id);
    });

    const classSubjects = resolveClassCurriculumSubjects({
      curriculumMappings,
      curriculums,
      exam,
      targetClass: clsStat.classNameBn || clsStat.className,
      academicClasses,
      academicGroups,
      dedupeAcrossGroups: false
    });

    let expected = 0;
    let completed = 0;

    classStudents.forEach(st => {
      const eligibleSubjects = classSubjects.filter(sub => {
        if (isReligionSubject(sub) && !doesStudentMatchReligionSubject(st, sub)) return false;
        const isCommon =
          (!sub.groupName || sub.groupName === 'General' || sub.groupName === 'সাধারণ' || sub.groupName === 'Common') &&
          (!sub.groupId || sub.groupId === 'grp_general');
        if (!isCommon && !isGroupMatch(st, sub.groupName || sub.groupId || '', academicGroups)) {
          return false;
        }
        // Only count compulsory/core non-elective slots for realistic completion %
        if (sub.electiveGroupId === 'continuous_elective_6_8' || sub.isOptional || sub.subjectType === 'optional_4th') {
          return false;
        }
        return true;
      });

      eligibleSubjects.forEach(sub => {
        expected += 1;
        const code = getSubjectCode(sub);
        if (
          termResultKeys.has(`${st.id}::${sub.id}`) ||
          (code && termResultKeys.has(`${st.id}::${code}`))
        ) {
          completed += 1;
        }
      });
    });

    totalExpectedEntries += expected;
    totalCompletedEntries += completed;

    const pct = expected > 0 ? Math.min(100, Math.round((completed / expected) * 100)) : 0;
    const enrolled = clsStat.groupRows.reduce((acc, r) => acc + r.totalStudents, 0);
    const examinees = clsStat.groupRows.reduce((acc, r) => acc + r.totalExaminees, 0);
    const passed = clsStat.groupRows.reduce((acc, r) => acc + r.totalPassed, 0);
    const failed = clsStat.groupRows.reduce((acc, r) => acc + r.totalFailed, 0);

    const resultStatus: 'ready' | 'in_progress' | 'not_started' =
      pct >= 95 && expected > 0 ? 'ready' : completed > 0 ? 'in_progress' : 'not_started';

    return {
      classId: clsStat.classId,
      className: clsStat.className,
      classNameBn: clsStat.classNameBn,
      enrolled,
      examinees,
      passed,
      failed,
      expectedEntries: expected,
      completedEntries: completed,
      marksCompletionPercent: pct,
      resultStatus
    };
  });

  const overallMarksCompletionPercent =
    totalExpectedEntries > 0
      ? Math.min(100, Math.round((totalCompletedEntries / totalExpectedEntries) * 100))
      : 0;

  const activeClasses = classProgress.filter(c => c.enrolled > 0);
  const classesReadyCount = activeClasses.filter(c => c.resultStatus === 'ready').length;
  const resultReadinessStatus: 'ready' | 'in_progress' | 'not_started' =
    activeClasses.length > 0 && classesReadyCount === activeClasses.length
      ? 'ready'
      : totalCompletedEntries > 0
      ? 'in_progress'
      : 'not_started';

  const gt = stats.grandTotal;
  const gradeDistribution = [
    { grade: 'A+', labelBn: 'A+ (৫.০০)', count: gt.gpa5_00, color: '#059669' },
    { grade: 'A', labelBn: 'A (৪.০০-৪.৯৯)', count: gt.gpa4_00_4_99, color: '#0284c7' },
    { grade: 'A-', labelBn: 'A- (৩.৫০-৩.৯৯)', count: gt.gpa3_50_3_99, color: '#4f46e5' },
    { grade: 'B', labelBn: 'B (৩.০০-৩.৪৯)', count: gt.gpa3_00_3_49, color: '#7c3aed' },
    { grade: 'C', labelBn: 'C (২.০০-২.৯৯)', count: gt.gpa2_00_2_99, color: '#d97706' },
    { grade: 'D', labelBn: 'D (১.০০-১.৯৯)', count: gt.gpa1_00_1_99, color: '#64748b' },
    { grade: 'F', labelBn: 'F (অনুত্তীর্ণ)', count: gt.totalFailed, color: '#e11d48' }
  ];

  return {
    overallMarksCompletionPercent,
    totalExpectedEntries,
    totalCompletedEntries,
    classesReadyCount,
    totalActiveClasses: activeClasses.length,
    resultReadinessStatus,
    classProgress,
    gradeDistribution
  };
}

/**
 * Splits a list of rows into clean page chunks so multi-page PDF sheets
 * never clip rows and repeat headers/footers consistently across all pages.
 */
export function paginateRows<T>(
  items: T[],
  firstPageSize: number,
  subsequentPageSize: number = firstPageSize
): T[][] {
  if (items.length === 0) return [[]];
  const pages: T[][] = [];
  let cursor = 0;

  while (cursor < items.length) {
    const size = pages.length === 0 ? Math.max(1, firstPageSize) : Math.max(1, subsequentPageSize);
    pages.push(items.slice(cursor, cursor + size));
    cursor += size;
  }

  return pages;
}

export interface MarksheetQrSnapshot {
  i: string; // Institution
  eiin?: string;
  e: string; // Exam
  c: string; // Class
  y: string; // Year/Session
  n: string; // Student Name
  r: string; // Roll
  s: string; // Student ID
  t: number; // Total Obtained
  m: number; // Total Max
  g: string; // GPA
  gr: string; // Grade
  p: 0 | 1; // Passed flag
  rk?: number; // Merit Rank
}

function encodeBase64UrlUtf8(input: string): string {
  try {
    const bytes = new TextEncoder().encode(input);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  } catch {
    return '';
  }
}

export function decodeMarksheetQrToken(token: string | null | undefined): MarksheetQrSnapshot | null {
  if (!token) return null;
  try {
    const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<MarksheetQrSnapshot>;
    if (typeof parsed !== 'object' || !parsed || !parsed.n || !parsed.g) return null;
    return parsed as MarksheetQrSnapshot;
  } catch {
    return null;
  }
}

/**
 * Generates the QR payload for a student's marksheet according to the selected mode:
 * - 'verify_link': Fully functional verification URL (works locally with live DB AND cross-device via compact snapshot token)
 * - 'result_summary': Compact human-readable result summary directly scannable offline
 */
export function buildMarksheetQrPayload(params: {
  mode: 'verify_link' | 'result_summary';
  origin?: string;
  institution?: Institution;
  exam: ExamTerm;
  className: string;
  sessionName: string;
  student: Student;
  studentSummary: StudentExamSummary & { rank?: number };
}): string {
  const {
    mode,
    origin = '',
    institution,
    exam,
    className,
    sessionName,
    student,
    studentSummary
  } = params;

  const yearStr = sessionName || exam.year || '2026';

  if (mode === 'result_summary') {
    const inst = institution?.name || institution?.nameBn || 'Institution';
    const examTitle = exam.name || exam.nameBn || 'Exam';
    const statusText = studentSummary.isPassed ? 'PASSED' : 'FAILED';
    const meritPart =
      studentSummary.isPassed && studentSummary.rank ? ` | Merit: #${studentSummary.rank}` : '';
    return [
      inst,
      `${examTitle} (${yearStr})`,
      `Name: ${student.name || student.nameBn}`,
      `Class: ${className} | Roll: ${student.roll || '-'} | ID: ${student.studentId || '-'}`,
      `Marks: ${studentSummary.totalObtained}/${studentSummary.totalMaxMarks} | GPA: ${studentSummary.gpa.toFixed(
        2
      )} | Grade: ${studentSummary.grade}`,
      `Result: ${statusText}${meritPart}`
    ].join('\n');
  }

  // Prefer web origin; if running inside file:// desktop bundle and institution website exists, use it
  let resolvedOrigin = origin;
  if ((!resolvedOrigin || resolvedOrigin.startsWith('file://') || resolvedOrigin === 'null') && institution?.website) {
    const cleanWeb = institution.website.trim().replace(/\/+$/, '');
    resolvedOrigin = /^https?:\/\//i.test(cleanWeb) ? cleanWeb : `https://${cleanWeb}`;
  }

  const snapshot: MarksheetQrSnapshot = {
    i: institution?.nameBn || institution?.name || 'Institution',
    eiin: institution?.eiin || undefined,
    e: exam.nameBn || exam.name || 'Exam',
    c: className,
    y: yearStr,
    n: student.nameBn || student.name || '',
    r: String(student.roll || ''),
    s: String(student.studentId || ''),
    t: studentSummary.totalObtained,
    m: studentSummary.totalMaxMarks,
    g: studentSummary.gpa.toFixed(2),
    gr: studentSummary.grade,
    p: studentSummary.isPassed ? 1 : 0,
    rk: studentSummary.isPassed && studentSummary.rank ? studentSummary.rank : undefined
  };

  const encoded = encodeBase64UrlUtf8(JSON.stringify(snapshot));
  const baseUrl = `${resolvedOrigin}/#/verify/progress?id=${encodeURIComponent(
    student.id
  )}&term=${encodeURIComponent(exam.id)}&roll=${encodeURIComponent(
    student.roll || ''
  )}&year=${encodeURIComponent(yearStr)}`;

  return encoded ? `${baseUrl}&v=${encoded}` : baseUrl;
}


