/**
 * Canonical Business Logic & Relational Persistence Service for Activated ERP Modules:
 * 1. Student Promotion & Academic Progression (`promotionBatches` + `enrollments` + `students` + `alumniRecords`)
 * 2. Internal Student Transfer & Section/Group Migration (`internalTransfers` + `enrollments` + `students`)
 * 3. Student Discipline, Conduct & Counseling (`disciplineRecords`)
 * 4. Alumni Directory & Graduation Tracer (`alumniRecords`)
 * 5. Hostel & Dormitory Management (`hostelBuildings`, `hostelRooms`, `hostelAllocations` + `financeService`)
 */

import { db } from '../db/database';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { assertPermission } from '../security/guard';
import { nextAtomicSequence } from './withdrawalService';
import { createInvoice } from './financeService';
import { generateId } from '../utils/generateId';
import {
  calculateClassMeritList,
  calculateStudentExamSummary,
} from '../utils/examCalculations';
import {
  findClass,
  findGroup,
  findSection,
  findSession,
  isClassMatch,
  isGroupMatch,
  isSectionMatch,
  isSessionMatch,
  linkStudentIds,
} from '../utils/academicRelations';
import { isActiveStudent, normalizeStudentStatus } from '../utils/studentStatus';
import {
  AlumniExamType,
  AlumniRecord,
  DisciplineActionType,
  DisciplineCategory,
  DisciplineIncidentRecord,
  DisciplineSeverity,
  DisciplineStatus,
  HostelAllocation,
  HostelBuilding,
  HostelRoom,
  InternalTransferRecord,
  InternalTransferType,
  PromotionBatchRecord,
  PromotionOutcome,
  PromotionRollStrategy,
  PromotionStudentItem,
  Student,
  StudentEnrollmentRecord,
} from '../types';

function getCurrentActorName(): string {
  const auth = useAuthStore.getState();
  return auth.currentUser?.name || auth.currentUser?.username || 'System Admin';
}

function getInstitutionId(): string {
  const inst = useAppStore.getState().institution;
  return inst?.id || inst?.eiin || 'inst_default';
}

function currentYearStr(): string {
  return new Date().getFullYear().toString();
}

function formatSeqCode(prefix: string, year: string, seq: number): string {
  return `${prefix}-${year}-${String(seq).padStart(4, '0')}`;
}

export function inferAlumniExamFromClass(className?: string): AlumniExamType {
  const norm = (className || '').toLowerCase();
  if (norm.includes('dakhil') || norm.includes('দাখিল')) return 'Dakhil';
  if (norm.includes('alim') || norm.includes('আলিম')) return 'Alim';
  if (norm.includes('hsc') || norm.includes('12') || norm.includes('দ্বাদশ')) return 'HSC';
  if (norm.includes('voc') || norm.includes('ভোকেশনাল')) return 'Vocational';
  if (norm.includes('ssc') || norm.includes('10') || norm.includes('দশম')) return 'SSC';
  if (norm.includes('jdc') || norm.includes('জেডিসি')) return 'JDC';
  if (norm.includes('jsc') || norm.includes('8') || norm.includes('অষ্টম')) return 'JSC';
  return 'Class Completion';
}

function formatStudentAddress(student: Student): string {
  if (student.presentAddress) return student.presentAddress;
  if (student.permanentAddress) return student.permanentAddress;
  return [
    student.villageBn || student.village,
    student.postOfficeBn || student.postOffice,
    student.upazilaBn || student.upazila,
    student.districtBn || student.district,
  ]
    .filter(Boolean)
    .join(', ');
}

// ============================================================================
// 1. STUDENT PROMOTION & ACADEMIC PROGRESSION
// ============================================================================

export interface EvaluatePromotionParams {
  fromSession: string;
  fromClassId: string;
  fromSectionId?: string;
  fromGroupId?: string;
  toSession: string;
  toClassId: string; // AcademicClass.id or 'GRADUATED'
  toSectionId?: string;
  toGroupId?: string;
  examTermId?: string;
  rollStrategy: PromotionRollStrategy;
}

export function recalculatePromotionRolls(
  items: PromotionStudentItem[],
  rollStrategy: PromotionRollStrategy
): PromotionStudentItem[] {
  const cloned = items.map((item) => ({ ...item }));
  const promoted = cloned.filter((i) => i.outcome === 'promoted');

  if (rollStrategy === 'merit') {
    promoted.sort((a, b) => {
      const rankA = a.meritRank && a.meritRank > 0 ? a.meritRank : 999999;
      const rankB = b.meritRank && b.meritRank > 0 ? b.meritRank : 999999;
      if (rankA !== rankB) return rankA - rankB;
      const gpaDiff = (b.examGpa || 0) - (a.examGpa || 0);
      if (gpaDiff !== 0) return gpaDiff;
      const marksDiff = (b.examTotalMarks || 0) - (a.examTotalMarks || 0);
      if (marksDiff !== 0) return marksDiff;
      return (parseInt(a.previousRoll, 10) || 999999) - (parseInt(b.previousRoll, 10) || 999999);
    });
    promoted.forEach((item, idx) => {
      item.newRoll = String(idx + 1);
    });
  } else if (rollStrategy === 'sequential') {
    promoted.sort(
      (a, b) =>
        (parseInt(a.previousRoll, 10) || 999999) - (parseInt(b.previousRoll, 10) || 999999)
    );
    promoted.forEach((item, idx) => {
      item.newRoll = String(idx + 1);
    });
  } else {
    promoted.forEach((item) => {
      item.newRoll = item.previousRoll || '1';
    });
  }

  const rollByStudent = new Map<string, string>();
  promoted.forEach((p) => rollByStudent.set(p.studentId, p.newRoll));

  return cloned.map((item) => {
    if (item.outcome === 'promoted') {
      return {
        ...item,
        newRoll: rollByStudent.get(item.studentId) || item.previousRoll || '1',
        newStatus: 'active',
      };
    }
    if (item.outcome === 'graduated') {
      return {
        ...item,
        newClassId: 'GRADUATED',
        newClassName: 'Graduated (Alumni)',
        newRoll: item.previousRoll || '',
        newStatus: 'passed_out',
      };
    }
    // retained
    return {
      ...item,
      newClassId: item.previousClassId,
      newClassName: item.previousClassName,
      newSectionId: item.previousSectionId,
      newSectionName: item.previousSectionName,
      newGroupId: item.previousGroupId,
      newGroupName: item.previousGroupName,
      newRoll: item.previousRoll || '1',
      newStatus: 'active',
    };
  });
}

export function evaluatePromotionCandidates(
  params: EvaluatePromotionParams
): PromotionStudentItem[] {
  const state = useAppStore.getState();
  const classes = state.academicClasses || [];
  const sections = state.academicSections || [];
  const groups = state.academicGroups || [];
  const sessions = state.academicSessions || [];

  const sourceClassObj = findClass(params.fromClassId, classes);
  const targetClassObj =
    params.toClassId === 'GRADUATED' ? undefined : findClass(params.toClassId, classes);
  const targetSecObj = params.toSectionId ? findSection(params.toSectionId, sections) : undefined;
  const targetGrpObj = params.toGroupId ? findGroup(params.toGroupId, groups) : undefined;
  const fromSessionObj =
    params.fromSession && params.fromSession !== 'all'
      ? findSession(params.fromSession, sessions)
      : undefined;
  const toSessionObj = params.toSession ? findSession(params.toSession, sessions) : undefined;

  const candidates = (state.students || [])
    .filter((s) => {
      if (!isActiveStudent(s)) return false;
      if (!isClassMatch(s, params.fromClassId, classes)) return false;
      if (
        params.fromSession &&
        params.fromSession !== 'all' &&
        !isSessionMatch(s, params.fromSession, sessions)
      ) {
        return false;
      }
      if (
        params.fromSectionId &&
        params.fromSectionId !== 'all' &&
        !isSectionMatch(s, params.fromSectionId, sections)
      ) {
        return false;
      }
      if (
        params.fromGroupId &&
        params.fromGroupId !== 'all' &&
        !isGroupMatch(s, params.fromGroupId, groups)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => (parseInt(a.roll, 10) || 999999) - (parseInt(b.roll, 10) || 999999));

  // Resolve class subjects for exam calculation if examTermId provided
  const mappingsForClass = (state.curriculumMappings || []).filter((m) =>
    isClassMatch({ classId: m.classId, className: (m as { className?: string }).className }, params.fromClassId, classes)
  );
  const subjectsForClass =
    mappingsForClass.length > 0
      ? mappingsForClass
      : (state.subjects || []).filter((sub) =>
          isClassMatch({ classId: sub.classId, className: sub.className }, params.fromClassId, classes)
        );

  const summaryMap = new Map<
    string,
    {
      totalObtained: number;
      gpa: number;
      grade: string;
      isPassed: boolean;
      hasMarks: boolean;
      rank: number;
    }
  >();

  if (params.examTermId && candidates.length > 0) {
    const examResultsForTerm = (state.examResults || []).filter(
      (r) => r.examId === params.examTermId
    );
    const rollsMap: Record<string, number> = {};
    const rawSummaries = candidates.map((st) => {
      rollsMap[st.id] = parseInt(st.roll, 10) || 999999;
      return calculateStudentExamSummary(
        st.id,
        subjectsForClass,
        examResultsForTerm,
        params.examTermId!,
        state.gradingRules || [],
        st,
        state.masterReligions || [],
        groups
      );
    });
    const ranked = calculateClassMeritList(rawSummaries, rollsMap);
    ranked.forEach((r) => {
      const hasMarks = r.subjectReports.some((sr) => sr.hasMarks);
      summaryMap.set(r.studentId, {
        totalObtained: r.totalObtained,
        gpa: r.gpa,
        grade: r.grade,
        isPassed: r.isPassed,
        hasMarks,
        rank: r.rank,
      });
    });
  }

  const rawItems: PromotionStudentItem[] = candidates.map((st) => {
    const prevCls = findClass(st.classId || st.class, classes) || sourceClassObj;
    const prevSec = findSection(st.sectionId || st.section, sections);
    const prevGrp = findGroup(st.groupId || st.group, groups);
    const prevSes = findSession(st.sessionId || st.session, sessions) || fromSessionObj;

    const examStat = summaryMap.get(st.id);
    let defaultOutcome: PromotionOutcome =
      params.toClassId === 'GRADUATED' ? 'graduated' : 'promoted';

    if (params.examTermId && examStat && examStat.hasMarks && !examStat.isPassed) {
      defaultOutcome = 'retained';
    }

    const effectiveTargetSec = targetSecObj || prevSec;
    const effectiveTargetGrp = targetGrpObj || prevGrp;

    return {
      studentId: st.id,
      studentCode: st.studentId,
      studentName: st.name,
      studentNameBn: st.nameBn,
      previousSession: st.session || prevSes?.name || params.fromSession,
      previousSessionId: st.sessionId || prevSes?.id,
      previousClassId: st.classId || prevCls?.id,
      previousClassName: prevCls?.name || st.class,
      previousSectionId: st.sectionId || prevSec?.id,
      previousSectionName: prevSec?.name || st.section,
      previousGroupId: st.groupId || prevGrp?.id,
      previousGroupName: prevGrp?.name || st.group,
      previousRoll: st.roll || '1',
      previousStatus: st.status || 'active',
      newSession: toSessionObj?.name || params.toSession,
      newSessionId: toSessionObj?.id,
      newClassId:
        defaultOutcome === 'graduated'
          ? 'GRADUATED'
          : defaultOutcome === 'retained'
          ? st.classId || prevCls?.id
          : targetClassObj?.id || params.toClassId,
      newClassName:
        defaultOutcome === 'graduated'
          ? 'Graduated (Alumni)'
          : defaultOutcome === 'retained'
          ? prevCls?.name || st.class
          : targetClassObj?.name || params.toClassId,
      newSectionId:
        defaultOutcome === 'retained'
          ? st.sectionId || prevSec?.id
          : effectiveTargetSec?.id,
      newSectionName:
        defaultOutcome === 'retained'
          ? prevSec?.name || st.section
          : effectiveTargetSec?.name || st.section,
      newGroupId:
        defaultOutcome === 'retained'
          ? st.groupId || prevGrp?.id
          : effectiveTargetGrp?.id,
      newGroupName:
        defaultOutcome === 'retained'
          ? prevGrp?.name || st.group
          : effectiveTargetGrp?.name || st.group,
      newRoll: st.roll || '1',
      newStatus: defaultOutcome === 'graduated' ? 'passed_out' : 'active',
      examTotalMarks: examStat?.hasMarks ? examStat.totalObtained : undefined,
      examGpa: examStat?.hasMarks ? examStat.gpa : undefined,
      examGrade: examStat?.hasMarks ? examStat.grade : undefined,
      examPassed: examStat?.hasMarks ? examStat.isPassed : undefined,
      meritRank: examStat?.rank && examStat.rank > 0 ? examStat.rank : undefined,
      outcome: defaultOutcome,
    };
  });

  return recalculatePromotionRolls(rawItems, params.rollStrategy);
}

export interface ExecutePromotionBatchInput {
  fromSession: string;
  toSession: string;
  fromClassId: string;
  toClassId: string;
  toSectionId?: string;
  toGroupId?: string;
  examTermId?: string;
  rollStrategy: PromotionRollStrategy;
  items: PromotionStudentItem[];
  notes?: string;
}

export async function executePromotionBatch(
  input: ExecutePromotionBatchInput
): Promise<PromotionBatchRecord> {
  assertPermission('students:promote', 'Execute student promotion batch');

  if (!input.items || input.items.length === 0) {
    throw new Error('প্রমোশন তালিকায় কোনো শিক্ষার্থী নির্বাচন করা হয়নি।');
  }
  if (!input.toSession.trim()) {
    throw new Error('গন্তব্য সেশন নির্বাচন আবশ্যক।');
  }

  const state = useAppStore.getState();
  const classes = state.academicClasses || [];
  const sections = state.academicSections || [];
  const groups = state.academicGroups || [];
  const sessions = state.academicSessions || [];
  const examTerm = input.examTermId
    ? (state.examTerms || []).find((t) => t.id === input.examTermId)
    : undefined;

  const fromClassObj = findClass(input.fromClassId, classes);
  const toClassObj =
    input.toClassId === 'GRADUATED' ? undefined : findClass(input.toClassId, classes);
  const toSecObj = input.toSectionId ? findSection(input.toSectionId, sections) : undefined;
  const toGrpObj = input.toGroupId ? findGroup(input.toGroupId, groups) : undefined;
  const fromSessionObj =
    input.fromSession && input.fromSession !== 'all'
      ? findSession(input.fromSession, sessions)
      : undefined;
  const toSessionObj = findSession(input.toSession, sessions);

  const year = currentYearStr();
  const seq = await nextAtomicSequence(`PROMO_${year}`, 'PRM', year);
  const batchNo = formatSeqCode('PRM', year, seq);
  const now = new Date().toISOString();
  const actor = getCurrentActorName();
  const institutionId = getInstitutionId();

  const studentMap = new Map<string, Student>();
  (state.students || []).forEach((s) => studentMap.set(s.id, s));

  const updatedStudents: Student[] = [];
  let promotedCount = 0;
  let retainedCount = 0;
  let graduatedCount = 0;

  for (const item of input.items) {
    const existingStudent = studentMap.get(item.studentId);
    if (!existingStudent) continue;

    if (item.outcome === 'promoted') {
      promotedCount += 1;
      const targetCls = findClass(item.newClassId || input.toClassId, classes) || toClassObj;
      const targetSec = item.newSectionId
        ? findSection(item.newSectionId, sections)
        : toSecObj;
      const targetGrp = item.newGroupId
        ? findGroup(item.newGroupId, groups)
        : toGrpObj;

      const updated = linkStudentIds(
        {
          ...existingStudent,
          session: toSessionObj?.name || input.toSession,
          sessionId: toSessionObj?.id || existingStudent.sessionId,
          year: input.toSession,
          academicYear: input.toSession,
          class: targetCls?.name || item.newClassName || existingStudent.class,
          classId: targetCls?.id || item.newClassId || existingStudent.classId,
          section: targetSec?.name || item.newSectionName || existingStudent.section,
          sectionId: targetSec?.id || item.newSectionId || existingStudent.sectionId,
          group: targetGrp?.name || item.newGroupName || existingStudent.group,
          groupId: targetGrp?.id || item.newGroupId || existingStudent.groupId,
          roll: item.newRoll || existingStudent.roll,
          status: 'active',
        },
        { classes, groups, sections, sessions }
      );
      updatedStudents.push(updated);
    } else if (item.outcome === 'graduated') {
      graduatedCount += 1;
      const updated: Student = {
        ...existingStudent,
        status: 'passed_out',
        passingYear: input.toSession || existingStudent.passingYear || year,
        gpa:
          item.examGpa !== undefined
            ? item.examGpa.toFixed(2)
            : existingStudent.gpa,
      };
      updatedStudents.push(updated);
    } else {
      retainedCount += 1;
      const updated = linkStudentIds(
        {
          ...existingStudent,
          session: toSessionObj?.name || input.toSession,
          sessionId: toSessionObj?.id || existingStudent.sessionId,
          year: input.toSession,
          academicYear: input.toSession,
          roll: item.newRoll || existingStudent.roll,
          status: 'active',
        },
        { classes, groups, sections, sessions }
      );
      updatedStudents.push(updated);
    }
  }

  const batchRecord: PromotionBatchRecord = {
    id: generateId('prmb_'),
    batchNo,
    institutionId,
    fromSession: fromSessionObj?.name || input.fromSession,
    fromSessionId: fromSessionObj?.id,
    toSession: toSessionObj?.name || input.toSession,
    toSessionId: toSessionObj?.id,
    fromClassId: fromClassObj?.id || input.fromClassId,
    fromClassName: fromClassObj?.name || input.fromClassId,
    toClassId:
      input.toClassId === 'GRADUATED'
        ? 'GRADUATED'
        : toClassObj?.id || input.toClassId,
    toClassName:
      input.toClassId === 'GRADUATED'
        ? 'Graduated (Alumni)'
        : toClassObj?.name || input.toClassId,
    toSectionId: toSecObj?.id || input.toSectionId,
    toSectionName: toSecObj?.name,
    toGroupId: toGrpObj?.id || input.toGroupId,
    toGroupName: toGrpObj?.name,
    examTermId: input.examTermId,
    examTermName: examTerm?.nameBn || examTerm?.name,
    rollStrategy: input.rollStrategy,
    promotedCount,
    retainedCount,
    graduatedCount,
    items: input.items,
    notes: input.notes,
    isRolledBack: false,
    createdBy: actor,
    createdAt: now,
  };

  await db.transaction(
    'rw',
    db.promotionBatches,
    db.enrollments,
    db.alumniRecords,
    async () => {
      await db.promotionBatches.put(batchRecord);

      for (const item of input.items) {
        const prevSessionKey = item.previousSessionId || item.previousSession || 'ses_prev';
        const existingPrevEnrollment = await db.enrollments
          .where('[studentId+sessionId]')
          .equals([item.studentId, prevSessionKey])
          .first();

        const prevStatus: StudentEnrollmentRecord['status'] =
          item.outcome === 'graduated'
            ? 'graduated'
            : item.outcome === 'promoted'
            ? 'promoted'
            : 'active';

        if (existingPrevEnrollment) {
          await db.enrollments.update(existingPrevEnrollment.id, {
            status: prevStatus,
            updatedAt: now,
          });
        } else if (item.previousClassId) {
          await db.enrollments.put({
            id: generateId('enr_'),
            institutionId,
            studentId: item.studentId,
            sessionId: prevSessionKey,
            classId: item.previousClassId,
            sectionId: item.previousSectionId,
            groupId: item.previousGroupId,
            roll: item.previousRoll || '1',
            status: prevStatus,
            createdAt: now,
            updatedAt: now,
          });
        }

        if (item.outcome === 'promoted' || item.outcome === 'retained') {
          const nextSessionKey = item.newSessionId || item.newSession;
          if (nextSessionKey && nextSessionKey !== prevSessionKey) {
            const existingNext = await db.enrollments
              .where('[studentId+sessionId]')
              .equals([item.studentId, nextSessionKey])
              .first();
            const nextClassId =
              item.outcome === 'promoted'
                ? item.newClassId || batchRecord.toClassId
                : item.previousClassId || batchRecord.fromClassId;
            if (existingNext) {
              await db.enrollments.update(existingNext.id, {
                classId: nextClassId,
                sectionId: item.newSectionId,
                groupId: item.newGroupId,
                roll: item.newRoll || '1',
                status: 'active',
                updatedAt: now,
              });
            } else {
              await db.enrollments.put({
                id: generateId('enr_'),
                institutionId,
                studentId: item.studentId,
                sessionId: nextSessionKey,
                classId: nextClassId,
                sectionId: item.newSectionId,
                groupId: item.newGroupId,
                roll: item.newRoll || '1',
                status: 'active',
                createdAt: now,
                updatedAt: now,
              });
            }
          }
        }

        if (item.outcome === 'graduated') {
          const st = studentMap.get(item.studentId);
          if (st) {
            const existingAlumnus = await db.alumniRecords
              .where('studentId')
              .equals(st.id)
              .first();
            if (!existingAlumnus) {
              const alumnus: AlumniRecord = {
                id: generateId('alm_'),
                institutionId,
                studentId: st.id,
                studentCode: st.studentId,
                name: st.name,
                nameBn: st.nameBn,
                gender: st.gender || 'Male',
                fatherName: st.fatherNameBn || st.fatherName,
                motherName: st.motherNameBn || st.motherName,
                graduationYear: input.toSession || st.passingYear || year,
                passingExam: inferAlumniExamFromClass(item.previousClassName || st.class),
                lastClassId: item.previousClassId || st.classId,
                lastClassName: item.previousClassName || st.class,
                groupName: item.previousGroupName || st.group,
                boardRollNo: st.boardRollNo,
                registrationNo: st.registrationNo,
                gpa:
                  item.examGpa !== undefined
                    ? item.examGpa.toFixed(2)
                    : st.gpa || undefined,
                mobile: st.mobile || st.guardianMobile || st.fatherMobile,
                presentAddress: formatStudentAddress(st),
                createdAt: now,
                updatedAt: now,
              };
              await db.alumniRecords.put(alumnus);
            }
          }
        }
      }
    }
  );

  if (updatedStudents.length > 0) {
    useAppStore.getState().bulkUpdateStudents(updatedStudents);
  }

  return batchRecord;
}

export async function rollbackPromotionBatch(batchId: string): Promise<PromotionBatchRecord> {
  assertPermission('students:promote', 'Rollback student promotion batch');

  const batch = await db.promotionBatches.get(batchId);
  if (!batch) {
    throw new Error('প্রমোশন ব্যাচ খুঁজে পাওয়া যায়নি।');
  }
  if (batch.isRolledBack) {
    throw new Error('এই প্রমোশন ব্যাচটি ইতোমধ্যে রোলব্যাক করা হয়েছে।');
  }

  const state = useAppStore.getState();
  const classes = state.academicClasses || [];
  const sections = state.academicSections || [];
  const groups = state.academicGroups || [];
  const sessions = state.academicSessions || [];

  const studentMap = new Map<string, Student>();
  (state.students || []).forEach((s) => studentMap.set(s.id, s));

  const restoredStudents: Student[] = [];
  for (const item of batch.items) {
    const existing = studentMap.get(item.studentId);
    if (!existing) continue;
    const restored = linkStudentIds(
      {
        ...existing,
        session: item.previousSession || existing.session,
        sessionId: item.previousSessionId || existing.sessionId,
        year: item.previousSession || existing.year,
        academicYear: item.previousSession || existing.academicYear,
        class: item.previousClassName || existing.class,
        classId: item.previousClassId || existing.classId,
        section: item.previousSectionName || existing.section,
        sectionId: item.previousSectionId || existing.sectionId,
        group: item.previousGroupName || existing.group,
        groupId: item.previousGroupId || existing.groupId,
        roll: item.previousRoll || existing.roll,
        status: item.previousStatus || 'active',
      },
      { classes, groups, sections, sessions }
    );
    restoredStudents.push(restored);
  }

  const now = new Date().toISOString();
  const actor = getCurrentActorName();

  await db.transaction(
    'rw',
    db.promotionBatches,
    db.enrollments,
    db.alumniRecords,
    async () => {
      await db.promotionBatches.update(batchId, {
        isRolledBack: true,
        rolledBackAt: now,
        rolledBackBy: actor,
      });

      for (const item of batch.items) {
        const prevSessionKey = item.previousSessionId || item.previousSession;
        if (prevSessionKey) {
          const prevEnr = await db.enrollments
            .where('[studentId+sessionId]')
            .equals([item.studentId, prevSessionKey])
            .first();
          if (prevEnr) {
            await db.enrollments.update(prevEnr.id, {
              status: 'active',
              updatedAt: now,
            });
          }
        }
        const nextSessionKey = item.newSessionId || item.newSession;
        if (nextSessionKey && nextSessionKey !== prevSessionKey) {
          const nextEnr = await db.enrollments
            .where('[studentId+sessionId]')
            .equals([item.studentId, nextSessionKey])
            .first();
          if (nextEnr) {
            await db.enrollments.delete(nextEnr.id);
          }
        }
        if (item.outcome === 'graduated') {
          const autoAlumnus = await db.alumniRecords
            .where('studentId')
            .equals(item.studentId)
            .first();
          if (autoAlumnus && autoAlumnus.createdAt === autoAlumnus.updatedAt) {
            await db.alumniRecords.delete(autoAlumnus.id);
          }
        }
      }
    }
  );

  if (restoredStudents.length > 0) {
    useAppStore.getState().bulkUpdateStudents(restoredStudents);
  }

  const updatedBatch = await db.promotionBatches.get(batchId);
  return updatedBatch!;
}

// ============================================================================
// 2. INTERNAL STUDENT TRANSFER & SECTION/GROUP MIGRATION
// ============================================================================

export interface InternalTransferExecutionItem {
  studentId: string;
  toYear?: string;
  toSession: string;
  toClassId: string;
  toSectionId?: string;
  toGroupId?: string;
  toRoll: string;
}

export interface ExecuteInternalTransferParams {
  transferType?: InternalTransferType;
  items: InternalTransferExecutionItem[];
  effectiveDate?: string;
  reason: string;
  approvedByStaffId?: string;
  customOrderNo?: string;
}

export async function executeInternalTransfer(
  params: ExecuteInternalTransferParams
): Promise<InternalTransferRecord[]> {
  assertPermission('students:transfer', 'Execute internal student transfer');

  if (!params.items || params.items.length === 0) {
    throw new Error('স্থানান্তরের জন্য কোনো শিক্ষার্থী নির্বাচন করা হয়নি।');
  }

  const state = useAppStore.getState();
  const classes = state.academicClasses || [];
  const sections = state.academicSections || [];
  const groups = state.academicGroups || [];
  const sessions = state.academicSessions || [];
  const staffList = state.staff || [];

  const approver = params.approvedByStaffId
    ? staffList.find((s) => s.id === params.approvedByStaffId)
    : undefined;

  const year = currentYearStr();
  let orderNo = (params.customOrderNo || '').trim();
  if (!orderNo) {
    const seq = await nextAtomicSequence(`ITRF_${year}`, 'TRF', year);
    orderNo = formatSeqCode('TRF', year, seq);
  }

  const now = new Date().toISOString();
  const effectiveDate = params.effectiveDate || now.split('T')[0];
  const actor = getCurrentActorName();
  const institutionId = getInstitutionId();

  const studentMap = new Map<string, Student>();
  (state.students || []).forEach((s) => studentMap.set(s.id, s));

  const updatedStudents: Student[] = [];
  const transferRecords: InternalTransferRecord[] = [];

  for (const item of params.items) {
    const st = studentMap.get(item.studentId);
    if (!st) continue;

    const fromCls = findClass(st.classId || st.class, classes);
    const fromSec = findSection(st.sectionId || st.section, sections);
    const fromGrp = findGroup(st.groupId || st.group, groups);

    const toCls = findClass(item.toClassId, classes);
    const toSec = item.toSectionId ? findSection(item.toSectionId, sections) : fromSec;
    const toGrp = item.toGroupId ? findGroup(item.toGroupId, groups) : fromGrp;
    const toSes = findSession(item.toSession, sessions);

    let inferredType: InternalTransferType = params.transferType || 'section_change';
    if (!params.transferType) {
      if ((toSes?.name || item.toSession) !== st.session) {
        inferredType = 'session_migration';
      } else if ((toCls?.id || item.toClassId) !== (fromCls?.id || st.classId)) {
        inferredType = 'class_adjustment';
      } else if ((toGrp?.id || item.toGroupId) !== (fromGrp?.id || st.groupId)) {
        inferredType = 'group_change';
      } else {
        inferredType = 'section_change';
      }
    }

    const updatedStudent = linkStudentIds(
      {
        ...st,
        year: item.toYear || st.year || st.admissionYear,
        admissionYear: item.toYear || st.admissionYear || st.year,
        session: toSes?.name || item.toSession || st.session,
        sessionId: toSes?.id || st.sessionId,
        class: toCls?.name || item.toClassId || st.class,
        classId: toCls?.id || st.classId,
        section: toSec?.name || item.toSectionId || st.section,
        sectionId: toSec?.id || st.sectionId,
        group: toGrp?.name || item.toGroupId || st.group,
        groupId: toGrp?.id || st.groupId,
        roll: item.toRoll || st.roll,
      },
      { classes, groups, sections, sessions }
    );
    updatedStudents.push(updatedStudent);

    transferRecords.push({
      id: generateId('itrf_'),
      orderNo,
      institutionId,
      transferType: inferredType,
      studentId: st.id,
      studentCode: st.studentId,
      studentName: st.name,
      studentNameBn: st.nameBn,
      fromSession: st.session || year,
      fromClassId: fromCls?.id || st.classId,
      fromClassName: fromCls?.name || st.class,
      fromSectionId: fromSec?.id || st.sectionId,
      fromSectionName: fromSec?.name || st.section,
      fromGroupId: fromGrp?.id || st.groupId,
      fromGroupName: fromGrp?.name || st.group,
      fromRoll: st.roll || '',
      toSession: toSes?.name || item.toSession || st.session,
      toClassId: toCls?.id || updatedStudent.classId,
      toClassName: toCls?.name || updatedStudent.class,
      toSectionId: toSec?.id || updatedStudent.sectionId,
      toSectionName: toSec?.name || updatedStudent.section,
      toGroupId: toGrp?.id || updatedStudent.groupId,
      toGroupName: toGrp?.name || updatedStudent.group,
      toRoll: item.toRoll || st.roll,
      effectiveDate,
      reason: params.reason.trim() || 'প্রশাসনিক ও একাডেমিক সমন্বয়',
      approvedByStaffId: approver?.id,
      approvedByName: approver?.nameBn || approver?.name,
      recordedBy: actor,
      createdAt: now,
    });
  }

  await db.transaction('rw', db.internalTransfers, db.enrollments, async () => {
    if (transferRecords.length > 0) {
      await db.internalTransfers.bulkPut(transferRecords);
    }

    for (const rec of transferRecords) {
      const sesObj = findSession(rec.toSession, sessions);
      const sesKey = sesObj?.id || rec.toSession;
      if (sesKey && rec.toClassId) {
        const existingEnr = await db.enrollments
          .where('[studentId+sessionId]')
          .equals([rec.studentId, sesKey])
          .first();
        if (existingEnr) {
          await db.enrollments.update(existingEnr.id, {
            classId: rec.toClassId,
            sectionId: rec.toSectionId,
            groupId: rec.toGroupId,
            roll: rec.toRoll || '1',
            updatedAt: now,
          });
        } else {
          await db.enrollments.put({
            id: generateId('enr_'),
            institutionId,
            studentId: rec.studentId,
            sessionId: sesKey,
            classId: rec.toClassId,
            sectionId: rec.toSectionId,
            groupId: rec.toGroupId,
            roll: rec.toRoll || '1',
            status: 'active',
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    }
  });

  if (updatedStudents.length > 0) {
    useAppStore.getState().bulkUpdateStudents(updatedStudents);
  }

  return transferRecords;
}

export async function deleteInternalTransferRecord(id: string): Promise<void> {
  assertPermission('students:transfer', 'Delete internal transfer log');
  await db.internalTransfers.delete(id);
}

// ============================================================================
// 3. STUDENT DISCIPLINE, CONDUCT & COUNSELING
// ============================================================================

export interface CreateDisciplineIncidentInput {
  studentId: string;
  incidentDate: string;
  category: DisciplineCategory;
  severity: DisciplineSeverity;
  title: string;
  description: string;
  reportedByStaffId?: string;
  actionTaken: DisciplineActionType;
  counselorStaffId?: string;
  guardianNotified: boolean;
  guardianMeetingDate?: string;
  followUpDate?: string;
  resolutionNote?: string;
  status?: DisciplineStatus;
}

export async function createDisciplineIncident(
  input: CreateDisciplineIncidentInput
): Promise<DisciplineIncidentRecord> {
  assertPermission('students:discipline', 'Create student discipline record');

  const state = useAppStore.getState();
  const st = (state.students || []).find((s) => s.id === input.studentId);
  if (!st) {
    throw new Error('শিক্ষার্থী খুঁজে পাওয়া যায়নি।');
  }
  const cls = findClass(st.classId || st.class, state.academicClasses || []);
  const sec = findSection(st.sectionId || st.section, state.academicSections || []);
  const ses = findSession(st.sessionId || st.session, state.academicSessions || []);

  const year = currentYearStr();
  const seq = await nextAtomicSequence(`DISC_${year}`, 'DSC', year);
  const caseNo = formatSeqCode('DSC', year, seq);
  const now = new Date().toISOString();
  const status: DisciplineStatus = input.status || 'open';

  const record: DisciplineIncidentRecord = {
    id: generateId('dsc_'),
    caseNo,
    institutionId: getInstitutionId(),
    studentId: st.id,
    classId: cls?.id || st.classId || st.class,
    sectionId: sec?.id || st.sectionId,
    sessionId: ses?.id || st.sessionId || st.session || year,
    incidentDate: input.incidentDate || now.split('T')[0],
    category: input.category,
    severity: input.severity,
    title: input.title.trim(),
    description: input.description.trim(),
    reportedByStaffId: input.reportedByStaffId || undefined,
    actionTaken: input.actionTaken,
    counselorStaffId: input.counselorStaffId || undefined,
    guardianNotified: Boolean(input.guardianNotified),
    guardianMeetingDate: input.guardianMeetingDate || undefined,
    followUpDate: input.followUpDate || undefined,
    resolutionNote: input.resolutionNote?.trim() || undefined,
    resolvedAt: status === 'resolved' ? now : undefined,
    status,
    createdBy: getCurrentActorName(),
    createdAt: now,
    updatedAt: now,
  };

  await db.disciplineRecords.add(record);
  return record;
}

export async function updateDisciplineIncident(
  id: string,
  patch: Partial<DisciplineIncidentRecord>
): Promise<DisciplineIncidentRecord> {
  assertPermission('students:discipline', 'Update student discipline record');

  const existing = await db.disciplineRecords.get(id);
  if (!existing) {
    throw new Error('আচরণ রেকর্ডটি খুঁজে পাওয়া যায়নি।');
  }
  const now = new Date().toISOString();
  const nextStatus = patch.status || existing.status;
  const resolvedAt =
    nextStatus === 'resolved'
      ? existing.resolvedAt || now
      : patch.status
      ? undefined
      : existing.resolvedAt;

  const updated: DisciplineIncidentRecord = {
    ...existing,
    ...patch,
    id: existing.id,
    caseNo: existing.caseNo,
    resolvedAt,
    updatedAt: now,
  };
  await db.disciplineRecords.put(updated);
  return updated;
}

export async function deleteDisciplineIncident(id: string): Promise<void> {
  assertPermission('students:discipline', 'Delete student discipline record');
  await db.disciplineRecords.delete(id);
}

// ============================================================================
// 4. ALUMNI DIRECTORY & GRADUATION TRACER
// ============================================================================

function normalizeBoardExamType(raw?: string, fallbackClass?: string): AlumniExamType {
  const txt = (raw || '').toLowerCase();
  if (txt.includes('dakhil') || txt.includes('দাখিল')) return 'Dakhil';
  if (txt.includes('alim') || txt.includes('আলিম')) return 'Alim';
  if (txt.includes('hsc') || txt.includes('এইচএসসি')) return 'HSC';
  if (txt.includes('voc') || txt.includes('ভোকেশনাল')) return 'Vocational';
  if (txt.includes('ssc') || txt.includes('এসএসসি')) return 'SSC';
  if (txt.includes('jdc') || txt.includes('জেডিসি')) return 'JDC';
  if (txt.includes('jsc') || txt.includes('জেএসসি')) return 'JSC';
  if (fallbackClass) return inferAlumniExamFromClass(fallbackClass);
  return 'Other';
}

export async function syncAlumniFromErp(): Promise<{
  added: number;
  updated: number;
  total: number;
}> {
  assertPermission('students:alumni', 'Sync alumni directory from ERP records');

  const state = useAppStore.getState();
  const students = state.students || [];
  const testimonials = state.issuedTestimonials || [];
  const examResults = state.examResults || [];
  const existing = await db.alumniRecords.toArray();

  const byStudentId = new Map<string, AlumniRecord>();
  const byBoardKey = new Map<string, AlumniRecord>();

  existing.forEach((a) => {
    if (a.studentId) byStudentId.set(a.studentId, a);
    if (a.boardRollNo && a.graduationYear) {
      byBoardKey.set(`${a.boardRollNo}_${a.graduationYear}`, a);
    }
  });

  const studentById = new Map<string, Student>();
  const studentByCode = new Map<string, Student>();
  students.forEach((s) => {
    studentById.set(s.id, s);
    if (s.studentId) studentByCode.set(s.studentId, s);
  });

  const now = new Date().toISOString();
  const institutionId = getInstitutionId();
  let added = 0;
  let updated = 0;
  const toSave: AlumniRecord[] = [];

  const upsertCandidate = (cand: Partial<AlumniRecord> & { name: string }) => {
    const matched =
      (cand.studentId && byStudentId.get(cand.studentId)) ||
      (cand.boardRollNo &&
        cand.graduationYear &&
        byBoardKey.get(`${cand.boardRollNo}_${cand.graduationYear}`));

    if (matched) {
      let changed = false;
      const merged: AlumniRecord = { ...matched };
      const fillKeys: (keyof AlumniRecord)[] = [
        'studentId',
        'studentCode',
        'nameBn',
        'fatherName',
        'motherName',
        'boardRollNo',
        'registrationNo',
        'gpa',
        'groupName',
        'mobile',
        'presentAddress',
        'lastClassId',
        'lastClassName',
      ];
      for (const key of fillKeys) {
        if (!merged[key] && cand[key]) {
          (merged as unknown as Record<string, unknown>)[key] = cand[key];
          changed = true;
        }
      }
      if (changed) {
        merged.updatedAt = now;
        toSave.push(merged);
        if (merged.studentId) byStudentId.set(merged.studentId, merged);
        if (merged.boardRollNo && merged.graduationYear) {
          byBoardKey.set(`${merged.boardRollNo}_${merged.graduationYear}`, merged);
        }
        updated += 1;
      }
      return;
    }

    const created: AlumniRecord = {
      id: generateId('alm_'),
      institutionId,
      studentId: cand.studentId,
      studentCode: cand.studentCode,
      name: cand.name,
      nameBn: cand.nameBn,
      gender: cand.gender || 'Male',
      fatherName: cand.fatherName,
      motherName: cand.motherName,
      graduationYear: cand.graduationYear || currentYearStr(),
      passingExam: cand.passingExam || 'SSC',
      lastClassId: cand.lastClassId,
      lastClassName: cand.lastClassName,
      groupName: cand.groupName,
      boardRollNo: cand.boardRollNo,
      registrationNo: cand.registrationNo,
      gpa: cand.gpa,
      mobile: cand.mobile,
      presentAddress: cand.presentAddress,
      createdAt: now,
      updatedAt: now,
    };
    toSave.push(created);
    if (created.studentId) byStudentId.set(created.studentId, created);
    if (created.boardRollNo && created.graduationYear) {
      byBoardKey.set(`${created.boardRollNo}_${created.graduationYear}`, created);
    }
    added += 1;
  };

  // 1. Graduated / passed_out students
  for (const st of students) {
    if (normalizeStudentStatus(st.status) === 'passed_out') {
      upsertCandidate({
        studentId: st.id,
        studentCode: st.studentId,
        name: st.name,
        nameBn: st.nameBn,
        gender: st.gender || 'Male',
        fatherName: st.fatherNameBn || st.fatherName,
        motherName: st.motherNameBn || st.motherName,
        graduationYear: st.passingYear || st.session || currentYearStr(),
        passingExam: inferAlumniExamFromClass(st.class),
        lastClassId: st.classId,
        lastClassName: st.class,
        groupName: st.group,
        boardRollNo: st.boardRollNo,
        registrationNo: st.registrationNo,
        gpa: st.gpa || undefined,
        mobile: st.mobile || st.guardianMobile || st.fatherMobile,
        presentAddress: formatStudentAddress(st),
      });
    }
  }

  // 2. Passed Board Exam Results (public exam records without individual subjectId)
  for (const er of examResults) {
    if (er.subjectId) continue;
    const isBoardPassed =
      er.resultStatus === 'Passed' ||
      er.resultStatus === 'পাস' ||
      (er.gpa && parseFloat(er.gpa) > 0 && er.resultStatus !== 'Failed' && er.resultStatus !== 'ফেল');
    if (!isBoardPassed || (!er.examName && !er.boardRollNo)) continue;

    const linkedSt =
      (er.studentDbId && studentById.get(er.studentDbId)) ||
      (er.studentId && (studentById.get(er.studentId) || studentByCode.get(er.studentId)));

    const name = linkedSt?.name || er.name || er.nameBn;
    if (!name) continue;

    upsertCandidate({
      studentId: linkedSt?.id,
      studentCode: linkedSt?.studentId || er.studentId,
      name,
      nameBn: linkedSt?.nameBn || er.nameBn,
      gender:
        linkedSt?.gender ||
        (er.gender === 'Female' ? 'Female' : er.gender === 'Other' ? 'Other' : 'Male'),
      fatherName: linkedSt?.fatherNameBn || linkedSt?.fatherName || er.fatherNameBn || er.fatherName,
      motherName: linkedSt?.motherNameBn || linkedSt?.motherName || er.motherNameBn || er.motherName,
      graduationYear: er.passingYear || er.session || linkedSt?.passingYear || currentYearStr(),
      passingExam: normalizeBoardExamType(er.examName || er.examType, linkedSt?.class),
      lastClassId: linkedSt?.classId || er.classId,
      lastClassName: linkedSt?.class || er.className,
      groupName: er.group || linkedSt?.group,
      boardRollNo: er.boardRollNo || linkedSt?.boardRollNo,
      registrationNo: er.registrationNo || linkedSt?.registrationNo,
      gpa: er.gpa || linkedSt?.gpa,
      mobile: linkedSt?.mobile || linkedSt?.guardianMobile || linkedSt?.fatherMobile,
      presentAddress: linkedSt
        ? formatStudentAddress(linkedSt)
        : [er.villageBn || er.village, er.upazilaBn || er.upazila, er.districtBn || er.district]
            .filter(Boolean)
            .join(', '),
    });
  }

  // 3. Non-revoked Issued Testimonials
  for (const tm of testimonials) {
    if (tm.state === 'revoked' || tm.status === 'revoked' || tm.revokedAt) continue;
    const snap = tm.snapshotData || tm.snapshot || {};
    const linkedSt =
      (tm.studentDbId && studentById.get(tm.studentDbId)) ||
      (tm.studentId && (studentById.get(tm.studentId) || studentByCode.get(tm.studentId)));

    const name = linkedSt?.name || snap.studentName || snap.name;
    if (!name) continue;

    upsertCandidate({
      studentId: linkedSt?.id,
      studentCode: linkedSt?.studentId || tm.studentId,
      name,
      nameBn: linkedSt?.nameBn || snap.studentNameBn || snap.nameBn,
      gender: linkedSt?.gender || 'Male',
      fatherName: linkedSt?.fatherNameBn || linkedSt?.fatherName || snap.fatherName,
      motherName: linkedSt?.motherNameBn || linkedSt?.motherName || snap.motherName,
      graduationYear:
        snap.passingYear ||
        linkedSt?.passingYear ||
        (tm.issueDate ? tm.issueDate.slice(0, 4) : currentYearStr()),
      passingExam: normalizeBoardExamType(tm.examName || snap.examName, linkedSt?.class),
      lastClassId: linkedSt?.classId,
      lastClassName: linkedSt?.class,
      groupName: snap.group || linkedSt?.group,
      boardRollNo: snap.boardRollNo || snap.roll || linkedSt?.boardRollNo,
      registrationNo: snap.registrationNo || linkedSt?.registrationNo,
      gpa: snap.gpa || linkedSt?.gpa,
      mobile: linkedSt?.mobile || linkedSt?.guardianMobile || linkedSt?.fatherMobile,
      presentAddress: linkedSt ? formatStudentAddress(linkedSt) : undefined,
    });
  }

  if (toSave.length > 0) {
    await db.alumniRecords.bulkPut(toSave);
  }

  const total = await db.alumniRecords.count();
  return { added, updated, total };
}

export async function saveAlumniRecord(
  input: Omit<AlumniRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<AlumniRecord> {
  assertPermission('students:alumni', 'Save alumni record');

  const now = new Date().toISOString();
  const existing = input.id ? await db.alumniRecords.get(input.id) : undefined;

  let membershipNo = input.membershipNo?.trim() || existing?.membershipNo;
  if (!membershipNo) {
    const year = input.graduationYear || currentYearStr();
    const seq = await nextAtomicSequence(`ALUMNI_${year}`, 'ALM', year);
    membershipNo = formatSeqCode('ALM', year, seq);
  }

  const record: AlumniRecord = {
    ...existing,
    ...input,
    id: existing?.id || input.id || generateId('alm_'),
    institutionId: existing?.institutionId || getInstitutionId(),
    name: input.name.trim(),
    membershipNo,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  await db.alumniRecords.put(record);
  return record;
}

export async function deleteAlumniRecord(id: string): Promise<void> {
  assertPermission('students:alumni', 'Delete alumni record');
  await db.alumniRecords.delete(id);
}

// ============================================================================
// 5. HOSTEL & DORMITORY MANAGEMENT
// ============================================================================

export async function saveHostelBuilding(
  input: Omit<HostelBuilding, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<HostelBuilding> {
  assertPermission('institution:hostel', 'Save hostel building');

  const now = new Date().toISOString();
  const existing = input.id ? await db.hostelBuildings.get(input.id) : undefined;

  const building: HostelBuilding = {
    ...existing,
    ...input,
    id: existing?.id || input.id || generateId('hstb_'),
    institutionId: existing?.institutionId || getInstitutionId(),
    code: input.code.trim().toUpperCase(),
    name: input.name.trim(),
    nameBn: input.nameBn.trim() || input.name.trim(),
    totalFloors: Math.max(1, Number(input.totalFloors) || 1),
    monthlySeatFee: Math.max(0, Number(input.monthlySeatFee) || 0),
    monthlyMealFee: Math.max(0, Number(input.monthlyMealFee) || 0),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  await db.hostelBuildings.put(building);
  return building;
}

export async function deleteHostelBuilding(id: string): Promise<void> {
  assertPermission('institution:hostel', 'Delete hostel building');

  const activeAllocs = await db.hostelAllocations
    .where('buildingId')
    .equals(id)
    .filter((a) => a.status === 'active')
    .count();
  if (activeAllocs > 0) {
    throw new Error('এই ভবনে সক্রিয় আবাসিক শিক্ষার্থী বরাদ্দ রয়েছে। আগে সিট খালি করুন।');
  }
  const roomsCount = await db.hostelRooms.where('buildingId').equals(id).count();
  if (roomsCount > 0) {
    throw new Error('ভবনটি মুছে ফেলার আগে এর আওতাধীন কক্ষসমূহ মুছে ফেলুন।');
  }
  await db.hostelBuildings.delete(id);
}

export async function saveHostelRoom(
  input: Omit<HostelRoom, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<HostelRoom> {
  assertPermission('institution:hostel', 'Save hostel room');

  const roomNumber = input.roomNumber.trim();
  if (!roomNumber) {
    throw new Error('কক্ষ নম্বর আবশ্যক।');
  }
  const capacity = Math.max(1, Number(input.capacity) || 1);

  const duplicate = await db.hostelRooms
    .where('[buildingId+roomNumber]')
    .equals([input.buildingId, roomNumber])
    .first();
  if (duplicate && duplicate.id !== input.id) {
    throw new Error(`এই ভবনে "${roomNumber}" নম্বর কক্ষ ইতোমধ্যে বিদ্যমান।`);
  }

  let activeCount = 0;
  if (input.id) {
    activeCount = await db.hostelAllocations
      .where('roomId')
      .equals(input.id)
      .filter((a) => a.status === 'active')
      .count();
    if (capacity < activeCount) {
      throw new Error(
        `বর্তমানে ${activeCount}টি সিট বরাদ্দ আছে; ধারণক্ষমতা এর নিচে কমানো যাবে না।`
      );
    }
  }

  const now = new Date().toISOString();
  const existing = input.id ? await db.hostelRooms.get(input.id) : undefined;
  const computedStatus: HostelRoom['status'] =
    input.status === 'maintenance'
      ? 'maintenance'
      : activeCount >= capacity
      ? 'full'
      : 'available';

  const room: HostelRoom = {
    ...existing,
    ...input,
    id: existing?.id || input.id || generateId('hstr_'),
    roomNumber,
    capacity,
    status: computedStatus,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  await db.hostelRooms.put(room);
  return room;
}

export async function deleteHostelRoom(id: string): Promise<void> {
  assertPermission('institution:hostel', 'Delete hostel room');

  const activeCount = await db.hostelAllocations
    .where('roomId')
    .equals(id)
    .filter((a) => a.status === 'active')
    .count();
  if (activeCount > 0) {
    throw new Error('এই কক্ষে সক্রিয় আবাসিক শিক্ষার্থী রয়েছে। আগে সিট অবমুক্ত করুন।');
  }
  await db.hostelRooms.delete(id);
}

export interface AllocateHostelSeatInput {
  buildingId: string;
  roomId: string;
  bedNo: string;
  studentId: string;
  sessionId?: string;
  joinDate: string;
  monthlyFee?: number;
  mealIncluded: boolean;
  guardianEmergencyPhone?: string;
  remarks?: string;
}

export async function allocateHostelSeat(
  input: AllocateHostelSeatInput
): Promise<HostelAllocation> {
  assertPermission('institution:hostel', 'Allocate hostel seat');

  const building = await db.hostelBuildings.get(input.buildingId);
  if (!building || building.status !== 'active') {
    throw new Error('নির্বাচিত হোস্টেল ভবনটি সক্রিয় নয়।');
  }
  const room = await db.hostelRooms.get(input.roomId);
  if (!room || room.buildingId !== building.id) {
    throw new Error('নির্বাচিত কক্ষটি বৈধ নয়।');
  }
  if (room.status === 'maintenance') {
    throw new Error('নির্বাচিত কক্ষটি রক্ষণাবেক্ষণাধীন রয়েছে।');
  }

  const state = useAppStore.getState();
  const student = (state.students || []).find((s) => s.id === input.studentId);
  if (!student) {
    throw new Error('শিক্ষার্থী খুঁজে পাওয়া যায়নি।');
  }

  const existingStudentActive = await db.hostelAllocations
    .where('studentId')
    .equals(input.studentId)
    .filter((a) => a.status === 'active')
    .first();
  if (existingStudentActive) {
    throw new Error('এই শিক্ষার্থীর নামে ইতোমধ্যে একটি সক্রিয় হোস্টেল সিট বরাদ্দ রয়েছে।');
  }

  const activeInRoom = await db.hostelAllocations
    .where('roomId')
    .equals(room.id)
    .filter((a) => a.status === 'active')
    .toArray();

  if (activeInRoom.length >= room.capacity) {
    throw new Error('নির্বাচিত কক্ষে কোনো খালি সিট অবশিষ্ট নেই।');
  }

  const bedNo = input.bedNo.trim();
  if (!bedNo) {
    throw new Error('বেড/সিট নম্বর প্রদান আবশ্যক।');
  }
  if (activeInRoom.some((a) => a.bedNo.toLowerCase() === bedNo.toLowerCase())) {
    throw new Error(`এই কক্ষে "${bedNo}" নম্বর সিটটি ইতোমধ্যে বরাদ্দকৃত।`);
  }

  const year = currentYearStr();
  const seq = await nextAtomicSequence(`HOSTEL_${year}`, 'HST', year);
  const allocationNo = formatSeqCode('HST', year, seq);
  const now = new Date().toISOString();

  const defaultFee =
    building.monthlySeatFee + (input.mealIncluded ? building.monthlyMealFee : 0);
  const monthlyFee =
    input.monthlyFee !== undefined ? Math.max(0, Number(input.monthlyFee)) : defaultFee;

  const allocation: HostelAllocation = {
    id: generateId('hsta_'),
    allocationNo,
    buildingId: building.id,
    roomId: room.id,
    bedNo,
    studentId: student.id,
    sessionId: input.sessionId || student.sessionId || student.session || year,
    joinDate: input.joinDate || now.split('T')[0],
    monthlyFee,
    mealIncluded: Boolean(input.mealIncluded),
    guardianEmergencyPhone:
      input.guardianEmergencyPhone?.trim() ||
      student.guardianMobile ||
      student.fatherMobile ||
      student.mobile,
    status: 'active',
    remarks: input.remarks?.trim() || undefined,
    allocatedBy: getCurrentActorName(),
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction('rw', db.hostelAllocations, db.hostelRooms, async () => {
    await db.hostelAllocations.add(allocation);
    const nextOccupied = activeInRoom.length + 1;
    await db.hostelRooms.update(room.id, {
      status: nextOccupied >= room.capacity ? 'full' : 'available',
      updatedAt: now,
    });
  });

  return allocation;
}

export async function vacateHostelSeat(
  allocationId: string,
  leaveDate?: string,
  remarks?: string
): Promise<HostelAllocation> {
  assertPermission('institution:hostel', 'Vacate hostel seat');

  const existing = await db.hostelAllocations.get(allocationId);
  if (!existing) {
    throw new Error('সিট বরাদ্দ রেকর্ড খুঁজে পাওয়া যায়নি।');
  }
  if (existing.status !== 'active') {
    throw new Error('এই সিটটি ইতোমধ্যে অবমুক্ত করা হয়েছে।');
  }

  const now = new Date().toISOString();
  const updated: HostelAllocation = {
    ...existing,
    status: 'vacated',
    leaveDate: leaveDate || now.split('T')[0],
    remarks: remarks?.trim() || existing.remarks,
    updatedAt: now,
  };

  await db.transaction('rw', db.hostelAllocations, db.hostelRooms, async () => {
    await db.hostelAllocations.put(updated);
    const room = await db.hostelRooms.get(existing.roomId);
    if (room && room.status !== 'maintenance') {
      const remaining = await db.hostelAllocations
        .where('roomId')
        .equals(room.id)
        .filter((a) => a.status === 'active' && a.id !== allocationId)
        .count();
      await db.hostelRooms.update(room.id, {
        status: remaining >= room.capacity ? 'full' : 'available',
        updatedAt: now,
      });
    }
  });

  return updated;
}

/**
 * Ensures double-entry accounts, active fiscal period, and hostel fee head exist,
 * then bills all active hostel residents for `billingMonth` (YYYY-MM) without duplicate billing.
 */
export async function generateHostelMonthlyInvoices(billingMonth: string): Promise<{
  billedCount: number;
  skippedCount: number;
  totalBilledBdt: number;
}> {
  assertPermission('institution:hostel', 'Generate hostel monthly fee invoices');

  if (!/^\d{4}-\d{2}$/.test(billingMonth)) {
    throw new Error('বিলিং মাস অবশ্যই YYYY-MM ফরম্যাটে হতে হবে।');
  }

  const year = billingMonth.slice(0, 4);
  const periodId = `fp_${year}`;
  const today = new Date().toISOString().split('T')[0];

  // Ensure Fiscal Period & Accounts & FeeHead exist
  const existingPeriod = await db.fiscalPeriods.get(periodId);
  if (!existingPeriod) {
    await db.fiscalPeriods.put({
      id: periodId,
      name: `Fiscal Year ${year}`,
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
      isClosed: false,
    });
  }

  const existingAr = await db.accounts.get('acc_ar');
  if (!existingAr) {
    await db.accounts.put({
      id: 'acc_ar',
      code: '1200',
      name: 'Accounts Receivable (Students)',
      nameBn: 'শিক্ষার্থী প্রাপ্য হিসাব',
      type: 'asset',
    });
  }

  const existingHostelAcc = await db.accounts.get('acc_hostel_income');
  if (!existingHostelAcc) {
    await db.accounts.put({
      id: 'acc_hostel_income',
      code: '4200',
      name: 'Hostel & Boarding Fee Income',
      nameBn: 'হোস্টেল ও আবাসন ফি আয়',
      type: 'income',
    });
  }

  const existingHostelHead = await db.feeHeads.get('fh_hostel');
  if (!existingHostelHead) {
    await db.feeHeads.put({
      id: 'fh_hostel',
      name: 'Hostel & Dining Fee',
      nameBn: 'হোস্টেল ও ডাইনিং ফি',
      defaultAmountMinor: 0,
      accountId: 'acc_hostel_income',
    });
  }

  const activeAllocations = await db.hostelAllocations
    .where('status')
    .equals('active')
    .toArray();

  const buildings = await db.hostelBuildings.toArray();
  const buildingMap = new Map(buildings.map((b) => [b.id, b]));

  let billedCount = 0;
  let skippedCount = 0;
  let totalBilledBdt = 0;
  const now = new Date().toISOString();

  for (const alloc of activeAllocations) {
    if (alloc.lastBilledMonth === billingMonth || alloc.monthlyFee <= 0) {
      skippedCount += 1;
      continue;
    }

    const bld = buildingMap.get(alloc.buildingId);
    const feeHeadId = bld?.feeHeadId || 'fh_hostel';
    const feeHead = (await db.feeHeads.get(feeHeadId)) || {
      id: 'fh_hostel',
      accountId: 'acc_hostel_income',
    };
    const amountMinor = Math.round(alloc.monthlyFee * 100);

    await createInvoice(
      alloc.studentId,
      periodId,
      [
        {
          feeHeadId: feeHead.id,
          amountMinor,
          incomeAccountId: feeHead.accountId || 'acc_hostel_income',
        },
      ],
      'acc_ar',
      today,
      `${billingMonth}-28`
    );

    await db.hostelAllocations.update(alloc.id, {
      lastBilledMonth: billingMonth,
      updatedAt: now,
    });

    billedCount += 1;
    totalBilledBdt += alloc.monthlyFee;
  }

  return { billedCount, skippedCount, totalBilledBdt };
}
