import {
  GradingRule,
  SubjectItem,
  CurriculumSubjectMapping,
  ExamResult,
  Student,
  MasterLookupItem,
  AcademicGroup,
  MarkCellState,
  MeritRankingPolicyConfig,
  MeritTieBreakerKey
} from '../types';
import { filterSubjectsForStudent, isReligionSubject } from './academicRelations';
import { getActiveAssessmentSchema } from './assessmentReconciliation';

export interface SubjectScoreBreakdown {
  cq: number | string | null;
  mcq: number | string | null;
  practical?: number | string | null;
  continuous?: number | string | null;
  cw?: number | string | null;
  ct?: number | string | null;
}

export interface SubjectEvaluationResult {
  total: number;
  grade: string;
  gpa: number;
  isPassed: boolean;
  cqPassed: boolean;
  mcqPassed: boolean;
  practicalPassed: boolean;
  percentage: number;
}

export type SubjectCellStates = Partial<
  Record<'cq' | 'mcq' | 'practical' | 'continuous' | 'cw' | 'ct', MarkCellState>
>;

export interface StudentSubjectReport {
  subject: SubjectItem | CurriculumSubjectMapping;
  scores: SubjectScoreBreakdown;
  evaluation: SubjectEvaluationResult;
  hasMarks: boolean;
  cellStates?: SubjectCellStates;
  isAbsent?: boolean;
  isNotEntered?: boolean;
}

export type MeritRankingBasis = 'total_marks' | 'gpa';

export const DEFAULT_MERIT_RANKING_POLICY: MeritRankingPolicyConfig = {
  basis: 'total_marks',
  requireAllCompulsoryPassFirst: true,
  tieBreakerOrder: ['gpa', 'total_marks', 'failed_count', 'roll'],
  incompletePolicy: 'exclude_from_merit'
};

export function resolveMeritRankingPolicy(
  policyOrBasis?: MeritRankingPolicyConfig | MeritRankingBasis
): MeritRankingPolicyConfig {
  if (!policyOrBasis) return DEFAULT_MERIT_RANKING_POLICY;
  if (typeof policyOrBasis === 'string') {
    return {
      ...DEFAULT_MERIT_RANKING_POLICY,
      basis: policyOrBasis,
      requireAllCompulsoryPassFirst: true
    };
  }
  return {
    basis: policyOrBasis.basis || 'total_marks',
    requireAllCompulsoryPassFirst: true,
    tieBreakerOrder:
      Array.isArray(policyOrBasis.tieBreakerOrder) && policyOrBasis.tieBreakerOrder.length > 0
        ? policyOrBasis.tieBreakerOrder
        : DEFAULT_MERIT_RANKING_POLICY.tieBreakerOrder,
    incompletePolicy: policyOrBasis.incompletePolicy || 'exclude_from_merit'
  };
}

export interface StudentExamSummary {
  studentId: string;
  totalObtained: number;
  totalMaxMarks: number;
  percentage: number;
  gpa: number;
  grade: string;
  isPassed: boolean;
  isAbsent?: boolean;
  isCompletelyAbsent?: boolean;
  isWithheld?: boolean;
  failedSubjectCount: number;
  failedWrittenSubjectCount?: number;
  absentSubjectCount?: number;
  notEnteredSubjectCount?: number;
  hasIncompleteMarks?: boolean;
  effectiveSubjectCount?: number;
  hasAnyMarks?: boolean;
  subjectReports: StudentSubjectReport[];
  rank?: number;
}

export interface ExamEvaluationOptions {
  evaluationMode?: 'draft' | 'final';
}

/**
 * Classifies a mark cell into one of the 5 canonical states without ever
 * coercing `not_entered` or `absent` to numeric `0`.
 */
export function resolveMarkCellState(
  rawValue: number | string | null | undefined,
  componentMaxMarks: number,
  isAbsent?: boolean
): MarkCellState {
  if (componentMaxMarks <= 0) return 'not_applicable';
  if (isAbsent || rawValue === 'A') return 'absent';
  if (rawValue === null || rawValue === undefined || rawValue === '' || rawValue === 'W') {
    return 'not_entered';
  }
  const num = Number(rawValue);
  if (Number.isNaN(num)) return 'not_entered';
  return num === 0 ? 'zero' : 'entered';
}

/**
 * Standard Bangladesh Secondary Grading Scale rules
 */
export const defaultFallbackGradingRules: GradingRule[] = [
  { id: '1', grade: 'A+', gpa: 5.0, minMarks: 80, maxMarks: 100, remarks: 'Outstanding', remarksBn: 'অসাধারণ' },
  { id: '2', grade: 'A', gpa: 4.0, minMarks: 70, maxMarks: 79, remarks: 'Excellent', remarksBn: 'চমৎকার' },
  { id: '3', grade: 'A-', gpa: 3.5, minMarks: 60, maxMarks: 69, remarks: 'Very Good', remarksBn: 'খুব ভালো' },
  { id: '4', grade: 'B', gpa: 3.0, minMarks: 50, maxMarks: 59, remarks: 'Good', remarksBn: 'ভালো' },
  { id: '5', grade: 'C', gpa: 2.0, minMarks: 40, maxMarks: 49, remarks: 'Satisfactory', remarksBn: 'সন্তোষজনক' },
  { id: '6', grade: 'D', gpa: 1.0, minMarks: 33, maxMarks: 39, remarks: 'Pass', remarksBn: 'উত্তীর্ণ' },
  { id: '7', grade: 'F', gpa: 0.0, minMarks: 0, maxMarks: 32, remarks: 'Fail', remarksBn: 'অনুত্তীর্ণ' }
];

function isContinuousSubjectConfig(subject: Partial<SubjectItem | CurriculumSubjectMapping> | undefined): boolean {
  if (!subject) return false;
  const s = subject as any;
  return (
    s.passLogic === 'continuous_non_gpa' ||
    s.subjectType === 'continuous_assessment' ||
    s.isContinuousAssessmentOnly === true
  );
}

export function isCombinedPaperSubjectConfig(subject: Partial<SubjectItem | CurriculumSubjectMapping> | undefined): boolean {
  if (!subject) return false;
  const s = subject as any;
  if (s.paperPassType === 'separate') return false;
  if (s.paperPassType === 'combined') return true;
  return s.passLogic === 'gross_combined';
}

/**
 * Single Source of Truth for CQ/MCQ pass mode across Mark Entry, Tabulation Sheet,
 * Marksheet, Progress Report, Merit List, and Combined-Paper Evaluation.
 * Explicit `cqMcqPassType` ('combined' | 'separate') ALWAYS takes precedence over legacy `passLogic`.
 */
export function resolveCqMcqPassMode(
  subject: Partial<SubjectItem | CurriculumSubjectMapping> | undefined
): 'combined' | 'separate' {
  if (!subject) return 'combined';
  const s = subject as any;
  if (s.cqMcqPassType === 'combined') return 'combined';
  if (s.cqMcqPassType === 'separate') return 'separate';
  if (s.passLogic === 'individual_separator' || s.passLogic === 'component_33') {
    return 'separate';
  }
  return 'combined';
}

/**
 * Evaluates performance for a single subject based strictly on its active
 * Assessment Configuration components and curriculum pass rules.
 * Obsolete legacy components (e.g., old MCQ on a subject reconfigured to CW/Prac/CT)
 * are never summed into the total.
 */
export function evaluateSubjectMarks(
  scores: SubjectScoreBreakdown,
  subject: Partial<SubjectItem | CurriculumSubjectMapping> | undefined,
  gradingRules: GradingRule[] = defaultFallbackGradingRules
): SubjectEvaluationResult {
  const isComponentMissing = (val: any) =>
    val === 'A' || val === 'W' || val === null || val === '' || val === undefined || Number.isNaN(Number(val));
  const getNum = (val: any) => (isComponentMissing(val) ? 0 : Number(val));

  const subAny = subject as any;
  const schema = subject ? getActiveAssessmentSchema(subject) : null;
  const isContinuousType = schema ? schema.isContinuous : isContinuousSubjectConfig(subject);

  const cq = getNum(scores.cq);
  const mcq = getNum(scores.mcq);
  const practical = getNum(scores.practical);
  const continuous = getNum(scores.continuous);
  const cw = getNum(scores.cw);
  const ct = getNum(scores.ct);

  const activeCw = schema ? (schema.components.cw ?? 0) > 0 : false;
  const activeCt = schema ? (schema.components.ct ?? 0) > 0 : false;
  const activePrac = schema ? (schema.components.practical ?? 0) > 0 : true;
  const activeMcq = schema ? (schema.components.mcq ?? 0) > 0 : true;
  const activeCq = schema ? (schema.components.cq ?? 0) > 0 : true;
  const activeContinuous = schema ? (schema.components.continuous ?? 0) > 0 : false;

  const hasDetailedCaEntered =
    (activeCw && !isComponentMissing(scores.cw)) ||
    (activeCt && !isComponentMissing(scores.ct)) ||
    (activePrac && !isComponentMissing(scores.practical)) ||
    (activeMcq && !isComponentMissing(scores.mcq));

  let total = 0;
  if (!schema) {
    const hasDetailedCaSplit = !isComponentMissing(scores.cw) || !isComponentMissing(scores.ct);
    total = hasDetailedCaSplit
      ? cq + mcq + practical + cw + ct
      : cq + mcq + practical + continuous;
  } else if (isContinuousType) {
    if (hasDetailedCaEntered) {
      total =
        (activeCw ? cw : 0) +
        (activePrac ? practical : 0) +
        (activeCt ? ct : 0) +
        (activeMcq ? mcq : 0);
    } else if (!isComponentMissing(scores.continuous)) {
      // Legacy continuous-only record fallback when detailed CA split is not yet entered
      total = continuous;
    } else {
      total = 0;
    }
  } else {
    total =
      (activeCq ? cq : 0) +
      (activeMcq ? mcq : 0) +
      (activePrac ? practical : 0) +
      (activeContinuous ? continuous : 0);
  }

  const fullMarks = Number(subject?.fullMarks) || (isContinuousType ? 50 : 100);
  const percentage = fullMarks > 0 ? (total / fullMarks) * 100 : 0;
  const roundedPercentage = Math.round(percentage);

  let cqPassed = true;
  let mcqPassed = true;
  let practicalPassed = true;
  let cwPassed = true;
  let ctPassed = true;
  let isMissingRequired = false;

  const isSeparatePass = resolveCqMcqPassMode(subject) === 'separate';

  if (isContinuousType) {
    if (!hasDetailedCaEntered && isComponentMissing(scores.continuous)) {
      isMissingRequired = true;
    }
    if (hasDetailedCaEntered) {
      if (activeCw && (subAny?.classWorkPassMarks ?? 0) > 0 && Math.round(cw) < Number(subAny.classWorkPassMarks)) {
        cwPassed = false;
      }
      if (activePrac && (subAny?.practicalPassMarks ?? 0) > 0 && Math.round(practical) < Number(subAny.practicalPassMarks)) {
        practicalPassed = false;
      }
      if (activeCt && (subAny?.classTestPassMarks ?? 0) > 0 && Math.round(ct) < Number(subAny.classTestPassMarks)) {
        ctPassed = false;
      }
    }
    if (activeMcq && (subAny?.mcqPassMarks ?? 0) > 0 && Math.round(mcq) < Number(subAny.mcqPassMarks)) {
      mcqPassed = false;
    }
  } else {
    if (activeCq && (subAny?.cqMarks ?? 0) > 0) {
      if (isComponentMissing(scores.cq)) {
        isMissingRequired = true;
        cqPassed = false;
      } else if (isSeparatePass && subAny.cqPassMarks !== undefined && subAny.cqPassMarks > 0 && Math.round(cq) < subAny.cqPassMarks) {
        cqPassed = false;
      }
    }
    if (activeMcq && (subAny?.mcqMarks ?? 0) > 0) {
      if (isComponentMissing(scores.mcq)) {
        isMissingRequired = true;
        mcqPassed = false;
      } else if (isSeparatePass && subAny.mcqPassMarks !== undefined && subAny.mcqPassMarks > 0 && Math.round(mcq) < subAny.mcqPassMarks) {
        mcqPassed = false;
      }
    }
    if (activePrac && (subAny?.practicalMarks ?? 0) > 0) {
      if (isComponentMissing(scores.practical)) {
        isMissingRequired = true;
        practicalPassed = false;
      } else if (isSeparatePass && subAny.practicalPassMarks !== undefined && subAny.practicalPassMarks > 0 && Math.round(practical) < subAny.practicalPassMarks) {
        practicalPassed = false;
      }
    }
  }

  const minPassMarks = subject?.passMarks !== undefined ? subject.passMarks : Math.ceil(fullMarks * 0.33);
  const aggregatePassed = Math.round(total) >= minPassMarks;

  const isPassed =
    cqPassed &&
    mcqPassed &&
    practicalPassed &&
    cwPassed &&
    ctPassed &&
    aggregatePassed &&
    !isMissingRequired;

  if (isMissingRequired) {
    return {
      total,
      grade: 'Incomplete',
      gpa: 0.0,
      isPassed: false,
      cqPassed,
      mcqPassed,
      practicalPassed,
      percentage
    };
  }

  if (!isPassed) {
    return {
      total,
      grade: 'F',
      gpa: 0.0,
      isPassed: false,
      cqPassed,
      mcqPassed,
      practicalPassed,
      percentage
    };
  }

  let grade = 'A+';
  let gpa = 5.0;

  const matchedRule = gradingRules.find(r => roundedPercentage >= r.minMarks && roundedPercentage <= r.maxMarks);
  if (matchedRule) {
    grade = matchedRule.grade;
    gpa = matchedRule.gpa;
  } else {
    grade = 'Pass';
    gpa = 1.0;
  }

  return {
    total,
    grade,
    gpa,
    isPassed: true,
    cqPassed,
    mcqPassed,
    practicalPassed,
    percentage
  };
}

/**
 * Calculates student's complete academic exam summary:
 * - Student-specific subject filtering (group, religion, 4th optional subject, continuous electives)
 * - Combined Multi-Paper Subject logic: when 2 papers (e.g., Bangla 1st + 2nd, English 1st + 2nd)
 *   are configured with combined pass (`paperPassType === 'combined'`), they count as 1 logical subject
 *   for GPA division (`effectiveSubjectCount`), combined grade point, and failed/absent subject count.
 * - 4th optional subject bonus points (> 2.00 GPA)
 * - Continuous assessment (`CW + Prac + CT`) exclusion from total marks & GPA
 */
export function calculateStudentExamSummary(
  studentId: string,
  subjectsForClass: (SubjectItem | CurriculumSubjectMapping)[],
  examResults: ExamResult[],
  examId: string,
  gradingRules: GradingRule[] = defaultFallbackGradingRules,
  student?: Student | null,
  masterReligions?: MasterLookupItem[],
  academicGroups?: AcademicGroup[],
  options?: ExamEvaluationOptions
): StudentExamSummary {
  const rules = gradingRules.length > 0 ? gradingRules : defaultFallbackGradingRules;
  const evaluationMode = options?.evaluationMode ?? 'draft';

  const studentExamResults = examResults.filter(
    r => r.examId === examId && r.studentId === studentId
  );

  const findResultRecord = (sub: SubjectItem | CurriculumSubjectMapping) => {
    const subCode = String((sub as any).code || (sub as any).subjectCode || '').trim();
    return studentExamResults.find(
      r =>
        r.subjectId === sub.id ||
        (subCode &&
          (r.subjectId === subCode ||
            (r as any).subjectCode === subCode ||
            String(r.subjectId || '').endsWith(`_${subCode}`)))
    );
  };

  // Filter subjects for this student (by group, religion 111-114, 4th optional subject, continuous electives, and deduplication)
  const rawEffectiveSubjects =
    student || subjectsForClass.filter(s => isReligionSubject(s)).length > 1
      ? filterSubjectsForStudent(
          subjectsForClass,
          student,
          studentExamResults,
          masterReligions,
          academicGroups
        )
      : subjectsForClass;

  const seenSubjectKeys = new Set<string>();
  const effectiveSubjects = rawEffectiveSubjects.filter(s => {
    const key = String((s as any).code || (s as any).subjectCode || s.id || '').trim().toLowerCase();
    if (!key) return true;
    if (seenSubjectKeys.has(key)) return false;
    seenSubjectKeys.add(key);
    return true;
  });

  // Build individual paper/subject reports with 5-state mark preservation (entered | zero | absent | not_entered | not_applicable)
  let reports: StudentSubjectReport[] = effectiveSubjects.map(sub => {
    const existing = findResultRecord(sub);
    const schema = getActiveAssessmentSchema(sub);
    const isAbsent = Boolean(existing?.isAbsent);
    const isWithheld = Boolean(existing?.isWithheld);
    const isAbsentOrWithheld = isAbsent || isWithheld;

    const rawCq = existing?.cqMarksObtained ?? existing?.cq ?? null;
    const rawMcq = existing?.mcqMarksObtained ?? existing?.mcq ?? null;
    const rawPractical = existing?.practicalMarksObtained ?? existing?.practical ?? null;
    const rawContinuous = existing?.continuousMarksObtained ?? existing?.continuous ?? null;
    const rawCw = existing?.cwMarksObtained ?? existing?.cw ?? null;
    const rawCt = existing?.ctMarksObtained ?? existing?.ct ?? null;

    const cellStates: SubjectCellStates = {
      cq: resolveMarkCellState(rawCq, schema.components.cq ?? 0, isAbsent),
      mcq: resolveMarkCellState(rawMcq, schema.components.mcq ?? 0, isAbsent),
      practical: resolveMarkCellState(rawPractical, schema.components.practical ?? 0, isAbsent),
      continuous: resolveMarkCellState(
        rawContinuous,
        schema.components.continuous ?? (schema.isContinuous && rawContinuous !== null ? schema.fullMarks : 0),
        isAbsent
      ),
      cw: resolveMarkCellState(rawCw, schema.components.cw ?? 0, isAbsent),
      ct: resolveMarkCellState(rawCt, schema.components.ct ?? 0, isAbsent)
    };

    const hasAnyEnteredActiveComponent = (
      ['cq', 'mcq', 'practical', 'continuous', 'cw', 'ct'] as const
    ).some(k => cellStates[k] === 'entered' || cellStates[k] === 'zero');

    const hasMarks = existing !== undefined && (isAbsentOrWithheld || hasAnyEnteredActiveComponent);
    const isNotEntered = !hasMarks;

    const scores: SubjectScoreBreakdown = {
      cq: cellStates.cq === 'entered' || cellStates.cq === 'zero' ? Number(rawCq) : null,
      mcq: cellStates.mcq === 'entered' || cellStates.mcq === 'zero' ? Number(rawMcq) : null,
      practical: cellStates.practical === 'entered' || cellStates.practical === 'zero' ? Number(rawPractical) : null,
      continuous:
        cellStates.continuous === 'entered' || cellStates.continuous === 'zero' ? Number(rawContinuous) : null,
      cw: cellStates.cw === 'entered' || cellStates.cw === 'zero' ? Number(rawCw) : null,
      ct: cellStates.ct === 'entered' || cellStates.ct === 'zero' ? Number(rawCt) : null
    };

    const evaluation = !hasMarks
      ? {
          total: 0,
          grade: '-',
          gpa: 0,
          isPassed: false,
          cqPassed: false,
          mcqPassed: false,
          practicalPassed: false,
          percentage: 0
        }
      : isAbsentOrWithheld
      ? {
          total: 0,
          grade: isAbsent ? 'F' : 'WH',
          gpa: 0,
          isPassed: false,
          cqPassed: false,
          mcqPassed: false,
          practicalPassed: false,
          percentage: 0
        }
      : evaluateSubjectMarks(scores, sub, rules);

    return {
      subject: sub,
      scores,
      evaluation,
      hasMarks,
      cellStates,
      isAbsent,
      isNotEntered
    };
  });

  // Update per-paper pass/fail status for Gross Combined 2-Paper Subjects (Bangla 1st + 2nd, English 1st + 2nd)
  reports = reports.map(rep => {
    const sub = rep.subject;
    const pairedCode = String(
      (sub as any).combinedWithSubjectCode || (sub as any).combinedWithCode || (sub as any).pairedSubjectCode || ''
    ).trim();
    const isCombined = isCombinedPaperSubjectConfig(sub);

    if (isCombined && pairedCode && rep.hasMarks) {
      const pairedReport = reports.find(r => {
        const rCode = String((r.subject as any).code || (r.subject as any).subjectCode || '').trim();
        return rCode === pairedCode;
      });
      if (pairedReport && pairedReport.hasMarks) {
        const resSelf = findResultRecord(sub);
        const resPair = findResultRecord(pairedReport.subject);
        if (resSelf?.isAbsent || resSelf?.isWithheld || resPair?.isAbsent || resPair?.isWithheld) {
          if (rep.evaluation.isPassed) {
            return {
              ...rep,
              evaluation: {
                ...rep.evaluation,
                isPassed: false,
                grade: 'F',
                gpa: 0.0
              }
            };
          }
          return rep;
        }

        const combinedTotal = rep.evaluation.total + pairedReport.evaluation.total;
        const combinedPass =
          Number((sub as any).combinedPassMarks || (pairedReport.subject as any).combinedPassMarks) ||
          ((sub.passMarks || 33) + (pairedReport.subject.passMarks || 33));
        const combinedCq = Number(rep.scores.cq || 0) + Number(pairedReport.scores.cq || 0);
        const combinedMcq = Number(rep.scores.mcq || 0) + Number(pairedReport.scores.mcq || 0);
        const isSeparateComp =
          resolveCqMcqPassMode(sub) === 'separate' ||
          resolveCqMcqPassMode(pairedReport.subject) === 'separate';
        const minCombinedCq = isSeparateComp
          ? Number((sub as any).combinedCqPass || (pairedReport.subject as any).combinedCqPass || 0)
          : 0;
        const minCombinedMcq = isSeparateComp
          ? (((sub as any).mcqPassMarks || 0) + ((pairedReport.subject as any).mcqPassMarks || 0))
          : 0;

        const cqOk = !isSeparateComp || minCombinedCq <= 0 || Math.round(combinedCq) >= minCombinedCq;
        const mcqOk = !isSeparateComp || minCombinedMcq <= 0 || Math.round(combinedMcq) >= minCombinedMcq;

        if (Math.round(combinedTotal) >= combinedPass && cqOk && mcqOk) {
          if (!rep.evaluation.isPassed && rep.evaluation.grade !== 'Incomplete' && rep.evaluation.grade !== 'WH') {
            return {
              ...rep,
              evaluation: {
                ...rep.evaluation,
                isPassed: true,
                cqPassed: true,
                mcqPassed: true,
                grade: rep.evaluation.grade === 'F' ? 'D' : rep.evaluation.grade,
                gpa: rep.evaluation.gpa === 0 ? 1.0 : rep.evaluation.gpa
              }
            };
          }
        } else if (rep.evaluation.isPassed && (!cqOk || !mcqOk || Math.round(combinedTotal) < combinedPass)) {
          return {
            ...rep,
            evaluation: {
              ...rep.evaluation,
              isPassed: false,
              grade: 'F',
              gpa: 0.0
            }
          };
        }
      }
    }
    return rep;
  });

  const isOptionalSubject = (sub: SubjectItem | CurriculumSubjectMapping) => {
    return Boolean(sub.isOptional) || (sub as any).subjectType === 'optional_4th';
  };

  const regularReports = reports.filter(
    r => !isOptionalSubject(r.subject) && !isContinuousSubjectConfig(r.subject)
  );
  const optionalReport = reports.find(r => isOptionalSubject(r.subject));

  // Build logical GPA-bearing compulsory units:
  // Any combined 2-paper pair (e.g., 101+102, 107+108 when paperPassType === 'combined') collapses into 1 logical subject!
  interface LogicalRegularUnit {
    gpa: number;
    isPassed: boolean;
    isAbsent: boolean;
    isWithheld: boolean;
    isMissing: boolean;
    hasAttendedPaper: boolean;
  }

  const logicalRegularUnits: LogicalRegularUnit[] = [];
  const pairedIndices = new Set<number>();

  for (let i = 0; i < regularReports.length; i++) {
    if (pairedIndices.has(i)) continue;
    const rep = regularReports[i];
    const sub = rep.subject;
    const selfCode = String((sub as any).code || (sub as any).subjectCode || '').trim();
    const pairedCode = String(
      (sub as any).combinedWithSubjectCode || (sub as any).combinedWithCode || (sub as any).pairedSubjectCode || ''
    ).trim();

    let partnerIndex = -1;
    if (pairedCode) {
      partnerIndex = regularReports.findIndex((cand, idx) => {
        if (idx <= i || pairedIndices.has(idx)) return false;
        const candCode = String((cand.subject as any).code || (cand.subject as any).subjectCode || '').trim();
        if (candCode !== pairedCode) return false;
        return isCombinedPaperSubjectConfig(sub) || isCombinedPaperSubjectConfig(cand.subject);
      });
    } else if (selfCode && isCombinedPaperSubjectConfig(sub)) {
      partnerIndex = regularReports.findIndex((cand, idx) => {
        if (idx <= i || pairedIndices.has(idx)) return false;
        const candPaired = String(
          (cand.subject as any).combinedWithSubjectCode ||
            (cand.subject as any).combinedWithCode ||
            (cand.subject as any).pairedSubjectCode ||
            ''
        ).trim();
        return candPaired === selfCode && isCombinedPaperSubjectConfig(cand.subject);
      });
    }

    if (partnerIndex !== -1) {
      pairedIndices.add(i);
      pairedIndices.add(partnerIndex);
      const partnerRep = regularReports[partnerIndex];
      const resA = findResultRecord(sub);
      const resB = findResultRecord(partnerRep.subject);

      const isWithheld = Boolean(resA?.isWithheld || resB?.isWithheld);
      const isAbsent = !isWithheld && Boolean(resA?.isAbsent || resB?.isAbsent);
      const isMissing = !rep.hasMarks || !partnerRep.hasMarks;
      const hasAttendedPaper =
        (rep.hasMarks && !resA?.isAbsent && !resA?.isWithheld) ||
        (partnerRep.hasMarks && !resB?.isAbsent && !resB?.isWithheld);

      const combinedTotal = (rep.hasMarks ? rep.evaluation.total : 0) + (partnerRep.hasMarks ? partnerRep.evaluation.total : 0);
      const combinedFullMarks =
        Number((sub as any).combinedTotalMarks || (partnerRep.subject as any).combinedTotalMarks) ||
        ((Number(sub.fullMarks) || 100) + (Number(partnerRep.subject.fullMarks) || 100));
      const combinedPass =
        Number((sub as any).combinedPassMarks || (partnerRep.subject as any).combinedPassMarks) ||
        ((sub.passMarks || 33) + (partnerRep.subject.passMarks || 33));

      const combinedCq = Number(rep.scores.cq || 0) + Number(partnerRep.scores.cq || 0);
      const combinedMcq = Number(rep.scores.mcq || 0) + Number(partnerRep.scores.mcq || 0);
      const isSeparateComp =
        resolveCqMcqPassMode(sub) === 'separate' ||
        resolveCqMcqPassMode(partnerRep.subject) === 'separate';
      const minCombinedCq = isSeparateComp
        ? Number((sub as any).combinedCqPass || (partnerRep.subject as any).combinedCqPass || 0)
        : 0;
      const minCombinedMcq = isSeparateComp
        ? (((sub as any).mcqPassMarks || 0) + ((partnerRep.subject as any).mcqPassMarks || 0))
        : 0;

      const cqOk = !isSeparateComp || minCombinedCq <= 0 || Math.round(combinedCq) >= minCombinedCq;
      const mcqOk = !isSeparateComp || minCombinedMcq <= 0 || Math.round(combinedMcq) >= minCombinedMcq;
      const unitPassed =
        !isWithheld &&
        !isAbsent &&
        !isMissing &&
        Math.round(combinedTotal) >= combinedPass &&
        cqOk &&
        mcqOk;

      let unitGpa = 0.0;
      if (unitPassed) {
        const roundedPct = combinedFullMarks > 0 ? Math.round((combinedTotal / combinedFullMarks) * 100) : 0;
        const matchedRule = rules.find(r => roundedPct >= r.minMarks && roundedPct <= r.maxMarks);
        unitGpa = matchedRule ? matchedRule.gpa : 1.0;
      }

      logicalRegularUnits.push({
        gpa: unitGpa,
        isPassed: unitPassed,
        isAbsent,
        isWithheld,
        isMissing,
        hasAttendedPaper
      });
    } else {
      const res = findResultRecord(sub);
      const isWithheld = Boolean(res?.isWithheld);
      const isAbsent = !isWithheld && Boolean(res?.isAbsent);
      const isMissing = !rep.hasMarks;
      const hasAttendedPaper = rep.hasMarks && !isAbsent && !isWithheld;
      const unitPassed = !isWithheld && !isAbsent && !isMissing && rep.evaluation.isPassed;

      logicalRegularUnits.push({
        gpa: unitPassed ? rep.evaluation.gpa : 0.0,
        isPassed: unitPassed,
        isAbsent,
        isWithheld,
        isMissing,
        hasAttendedPaper
      });
    }
  }

  const hasAnyMarks = reports.some(r => r.hasMarks);
  const hasAnyAttendedPaper = reports.some(r => {
    if (!r.hasMarks) return false;
    const res = findResultRecord(r.subject);
    return !res?.isAbsent;
  });
  const isCompletelyAbsent = !hasAnyMarks || !hasAnyAttendedPaper;

  const notEnteredSubjectCount = logicalRegularUnits.filter(
    u => !u.isAbsent && !u.isWithheld && u.isMissing
  ).length;
  const hasIncompleteMarks = notEnteredSubjectCount > 0;

  // During result processing, any applicable compulsory subject without entered marks
  // is evaluated under absence policy without mutating stored DB records to numeric zero.
  // Absent & unentered subjects are counted exclusively in absentSubjectCount — NEVER double-counted
  // inside failedWrittenSubjectCount.
  const effectiveAbsentUnits = logicalRegularUnits.filter(
    u => u.isAbsent || (!u.isWithheld && u.isMissing)
  );
  const hasAbsentRegular = effectiveAbsentUnits.length > 0;
  const hasWithheldRegular = logicalRegularUnits.some(u => u.isWithheld);

  const absentSubjectCount = effectiveAbsentUnits.length;
  const failedWrittenSubjectCount = logicalRegularUnits.filter(
    u => !u.isAbsent && !u.isWithheld && !u.isMissing && !u.isPassed
  ).length;
  const withheldSubjectCount = logicalRegularUnits.filter(u => u.isWithheld).length;
  const failedSubjectCount = failedWrittenSubjectCount + absentSubjectCount + withheldSubjectCount;

  const isOverallPassed =
    hasAnyMarks &&
    !isCompletelyAbsent &&
    !hasIncompleteMarks &&
    failedSubjectCount === 0 &&
    !hasAbsentRegular &&
    !hasWithheldRegular &&
    logicalRegularUnits.length > 0;

  // 4th Subject Bonus (GPA > 2.0 contributes up to 3.0 points bonus)
  const fourthBonus =
    optionalReport && optionalReport.hasMarks && optionalReport.evaluation.isPassed
      ? Math.max(0, optionalReport.evaluation.gpa - 2.0)
      : 0;

  const regularPointsSum = logicalRegularUnits.reduce((sum, u) => sum + u.gpa, 0);
  const effectiveSubjectCount = logicalRegularUnits.length;
  const baseCount = effectiveSubjectCount > 0 ? effectiveSubjectCount : 1;

  let gpa = 0.0;
  if (isOverallPassed) {
    const rawGpa = (regularPointsSum + fourthBonus) / baseCount;
    gpa = Math.min(5.0, Number(rawGpa.toFixed(2)));
  }

  // Continuous assessment marks are shown on report card,
  // but NOT included in total marks / GPA / grade determination.
  const gpaBearingReports = reports.filter(r => !isContinuousSubjectConfig(r.subject));
  const summaryTargetReports = gpaBearingReports.length > 0 ? gpaBearingReports : reports;

  const totalObtained = summaryTargetReports.reduce(
    (sum, r) => sum + (r.hasMarks ? r.evaluation.total : 0),
    0
  );
  const totalMaxMarks = summaryTargetReports.reduce(
    (sum, r) => sum + (r.subject.fullMarks || 100),
    0
  );
  const percentage = totalMaxMarks > 0 ? (totalObtained / totalMaxMarks) * 100 : 0;

  let overallGrade = '-';
  if (hasAnyMarks) {
    if (!isOverallPassed) {
      overallGrade = 'F';
    } else {
      const matched = rules.find(r => gpa >= r.gpa);
      overallGrade = matched ? matched.grade : gpa >= 1.0 ? 'D' : 'F';
    }
  }

  return {
    studentId,
    totalObtained,
    totalMaxMarks,
    percentage: Number(percentage.toFixed(2)),
    gpa,
    grade: overallGrade,
    isPassed: isOverallPassed,
    isAbsent: hasAbsentRegular,
    isCompletelyAbsent,
    isWithheld: hasWithheldRegular,
    failedSubjectCount,
    failedWrittenSubjectCount,
    absentSubjectCount,
    notEnteredSubjectCount,
    hasIncompleteMarks,
    effectiveSubjectCount,
    hasAnyMarks,
    subjectReports: reports
  };
}

/**
 * Centralized Merit Ranking Engine (Single Source of Truth across all reports & dashboards).
 *
 * Mandatory 3-Tier Pass-First Hierarchy (applies to BOTH 'total_marks' and 'gpa' policies):
 *  - Tier 0: Passed ALL compulsory subjects (`isPassed === true`, `failedSubjectCount === 0`)
 *  - Tier 1: Failed/absent in 1+ compulsory subjects (participated in exam)
 *  - Tier 2: Ineligible / completely absent / unentered / withheld (`rank: 0`)
 *
 * Ranking Policy within eligible tiers:
 *  - `'total_marks'`: Primary = `failedSubjectCount` ASC (0 -> 1 -> 2 -> 3...), Secondary = `totalObtained` DESC, then deterministic `tieBreakerOrder`.
 *  - `'gpa'`: Primary = `gpa` DESC, then deterministic `tieBreakerOrder`.
 */
export function calculateClassMeritList(
  summaries: StudentExamSummary[],
  studentRollsMap: Record<string, number>,
  policyOrBasis: MeritRankingPolicyConfig | MeritRankingBasis = DEFAULT_MERIT_RANKING_POLICY
): (StudentExamSummary & { rank: number })[] {
  const policy = resolveMeritRankingPolicy(policyOrBasis);

  const getRankTier = (item: StudentExamSummary): 0 | 1 | 2 => {
    const hasMarks = item.hasAnyMarks ?? item.subjectReports.some(r => r.hasMarks);
    if (!hasMarks || item.isCompletelyAbsent || item.isWithheld) return 2;
    if (item.isPassed) return 0;
    return 1;
  };

  const compareTieBreaker = (
    key: MeritTieBreakerKey,
    a: StudentExamSummary,
    b: StudentExamSummary
  ): number => {
    switch (key) {
      case 'gpa':
        return b.gpa - a.gpa;
      case 'total_marks':
        return b.totalObtained - a.totalObtained;
      case 'failed_count':
        return a.failedSubjectCount - b.failedSubjectCount;
      case 'roll': {
        const rollA = studentRollsMap[a.studentId] || 999999;
        const rollB = studentRollsMap[b.studentId] || 999999;
        return rollA - rollB;
      }
      default:
        return 0;
    }
  };

  const sorted = [...summaries].sort((a, b) => {
    const tierA = getRankTier(a);
    const tierB = getRankTier(b);
    if (tierA !== tierB) return tierA - tierB;

    if (tierA !== 2) {
      if (policy.basis === 'total_marks') {
        // Mandatory Total Marks Priority:
        // 1. Failed subject count ASC (0 -> 1 -> 2 -> 3 ...)
        // 2. Total obtained marks DESC
        const failDiff = a.failedSubjectCount - b.failedSubjectCount;
        if (failDiff !== 0) return failDiff;

        const marksDiff = b.totalObtained - a.totalObtained;
        if (marksDiff !== 0) return marksDiff;
      } else {
        // Existing GPA-based ranking logic preserved intact
        const gpaDiff = b.gpa - a.gpa;
        if (gpaDiff !== 0) return gpaDiff;
      }

      // Deterministic configurable tie-breakers
      for (const tb of policy.tieBreakerOrder) {
        const diff = compareTieBreaker(tb, a, b);
        if (diff !== 0) return diff;
      }
    }

    const rollA = studentRollsMap[a.studentId] || 999999;
    const rollB = studentRollsMap[b.studentId] || 999999;
    if (rollA !== rollB) return rollA - rollB;
    return String(a.studentId).localeCompare(String(b.studentId));
  });

  let activeRank = 0;
  return sorted.map(item => {
    if (getRankTier(item) !== 2) {
      activeRank += 1;
      return { ...item, rank: activeRank };
    }
    return { ...item, rank: 0 };
  });
}

/**
 * Formats ordinal rank in Bengali (১ম, ২য়, ৩য়, ৪র্থ, ৫ম...)
 */
export function toBengaliRank(rank: number): string {
  const bnNums = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  const rankStr = rank.toString();
  const bnDigits = rankStr
    .split('')
    .map(d => bnNums[parseInt(d)] || d)
    .join('');

  if (rank === 1) return `${bnDigits}ম`;
  if (rank === 2) return `${bnDigits}য়`;
  if (rank === 3) return `${bnDigits}য়`;
  if (rank === 4) return `${bnDigits}র্থ`;
  if (rank >= 5 && rank <= 10) return `${bnDigits}ম`;
  return `${bnDigits}তম`;
}

/**
 * Formats ordinal rank in English (1st, 2nd, 3rd, 4th...)
 */
export function toEnglishRank(rank: number): string {
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}
