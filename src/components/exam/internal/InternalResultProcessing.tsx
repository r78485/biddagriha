import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  FileText,
  FileDown,
  RefreshCw,
  Users,
  Trophy,
  LayoutGrid,
  GraduationCap,
  BarChart2,
  X,
  AlertCircle
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { isActiveStudent } from '../../../utils/studentStatus';
import {
  Student,
  SubjectItem,
  CurriculumSubjectMapping,
  ExamResultEntry,
  ExamTerm
} from '../../../types';
import { MarkEntryGrid } from '../MarkEntryGrid';
import { TabulationSheetView } from '../TabulationSheetView';
import { MeritListView } from '../MeritListView';
import { StudentMarksheetCard } from '../StudentMarksheetCard';
import { BlankMarksEntrySheet } from '../reports/BlankMarksEntrySheet';
import { ExamLetterhead } from '../reports/ExamLetterhead';
import { ReportLanguageToggle, useReportLanguage } from '../reports/ReportLanguageToggle';
import { PieDonutChart } from '../../ui/DataCharts';
import {
  isClassMatch,
  isSectionMatch,
  isGroupMatch,
  isSessionMatch,
  findClass,
  isReligionSubject,
  doesStudentMatchReligionSubject
} from '../../../utils/academicRelations';
import { calculateStudentExamSummary } from '../../../utils/examCalculations';
import { resolveClassCurriculumSubjects } from '../../../utils/examReportUtils';
import { detectExamUnreconciledConflicts } from '../../../utils/assessmentReconciliation';
import { AssessmentConflictActionBar } from '../AssessmentConflictActionBar';
import { toBengaliNumber } from '../../../utils/bengaliUtils';
import { downloadExamReportPDF } from '../../../utils/pdfGenerator';

interface InternalResultProcessingProps {
  selectedSession: string;
  selectedExamId: string;
  initialClass?: string;
  initialGroup?: string;
  initialSection?: string;
}

type ResultActionModal =
  | 'none'
  | 'blank_form'
  | 'merit'
  | 'tabulation'
  | 'marksheet'
  | 'analytics';

export const InternalResultProcessing: React.FC<InternalResultProcessingProps> = ({
  selectedSession,
  selectedExamId,
  initialClass,
  initialGroup = 'all',
  initialSection = 'all'
}) => {
  const {
    language,
    institution,
    examTerms,
    academicClasses,
    academicSections,
    academicGroups,
    curriculums,
    curriculumMappings,
    masterSubjects,
    masterReligions,
    students,
    gradingRules,
    examResults,
    saveExamResults
  } = useAppStore();

  const isBn = language === 'bn';
  const [analyticsLang, setAnalyticsLang, analyticsIsBn] = useReportLanguage(isBn);
  const analyticsRef = useRef<HTMLDivElement>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const defaultClass =
    initialClass || academicClasses?.[0]?.nameBn || academicClasses?.[0]?.name || '৬ষ্ঠ শ্রেণি';
  const [selectedClass, setSelectedClass] = useState<string>(defaultClass);
  const [selectedGroup, setSelectedGroup] = useState<string>(initialGroup);
  const [selectedSection, setSelectedSection] = useState<string>(initialSection);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [activeModal, setActiveModal] = useState<ResultActionModal>('none');

  const currentExam = useMemo<ExamTerm>(() => {
    return (
      (examTerms || []).find(t => t.id === selectedExamId) || {
        id: selectedExamId || 'term_1',
        name: 'Annual Exam',
        nameBn: 'বার্ষিক পরীক্ষা',
        year: selectedSession || '2026',
        status: 'ongoing'
      }
    );
  }, [examTerms, selectedExamId, selectedSession]);

  const currentClassObj = useMemo(() => {
    return findClass(selectedClass, academicClasses);
  }, [selectedClass, academicClasses]);

  // Strict curriculum-isolated & deduplicated subjects for UI dropdown, Blank Sheets & Subject Analytics
  const availableSubjects = useMemo<(SubjectItem | CurriculumSubjectMapping)[]>(() => {
    return resolveClassCurriculumSubjects({
      curriculumMappings,
      curriculums,
      exam: currentExam,
      targetClass: selectedClass,
      targetGroup: selectedGroup,
      academicClasses,
      academicGroups,
      masterSubjects,
      dedupeAcrossGroups: true
    }).map(cm => ({
      ...cm,
      continuousMarks: cm.continuousMarks || cm.caMarks
    })) as (SubjectItem | CurriculumSubjectMapping)[];
  }, [
    curriculumMappings,
    curriculums,
    masterSubjects,
    currentExam,
    selectedClass,
    selectedGroup,
    academicClasses,
    academicGroups
  ]);

  // Group-preserving deduplicated subjects for per-student result evaluation (Merit, Tabulation, Marksheet)
  const calculationSubjects = useMemo<(SubjectItem | CurriculumSubjectMapping)[]>(() => {
    return resolveClassCurriculumSubjects({
      curriculumMappings,
      curriculums,
      exam: currentExam,
      targetClass: selectedClass,
      targetGroup: selectedGroup,
      academicClasses,
      academicGroups,
      masterSubjects,
      dedupeAcrossGroups: false
    }).map(cm => ({
      ...cm,
      continuousMarks: cm.continuousMarks || cm.caMarks
    })) as (SubjectItem | CurriculumSubjectMapping)[];
  }, [
    curriculumMappings,
    curriculums,
    masterSubjects,
    currentExam,
    selectedClass,
    selectedGroup,
    academicClasses,
    academicGroups
  ]);

  useEffect(() => {
    if (availableSubjects.length > 0) {
      if (
        !selectedSubjectId ||
        !availableSubjects.some(
          s =>
            s.id === selectedSubjectId ||
            ((s as SubjectItem).code || (s as CurriculumSubjectMapping).subjectCode) ===
              selectedSubjectId
        )
      ) {
        setSelectedSubjectId(availableSubjects[0].id);
      }
    } else {
      setSelectedSubjectId('');
    }
  }, [availableSubjects, selectedSubjectId]);

  const activeSubject = useMemo(() => {
    return (
      availableSubjects.find(
        s =>
          s.id === selectedSubjectId ||
          ((s as SubjectItem).code || (s as CurriculumSubjectMapping).subjectCode) ===
            selectedSubjectId
      ) || availableSubjects[0]
    );
  }, [availableSubjects, selectedSubjectId]);

  // Cohort students matching filters
  const cohortStudents = useMemo<Student[]>(() => {
    const resultStudentIds = new Set<string>();
    (examResults || []).forEach(r => {
      if (r.examId === selectedExamId) {
        if (r.studentId) resultStudentIds.add(r.studentId);
        if (r.studentDbId) resultStudentIds.add(r.studentDbId);
      }
    });

    return (students || [])
      .filter(st => {
        const matchCls = isClassMatch(st, selectedClass, academicClasses);
        const matchSec =
          selectedSection === 'all' || isSectionMatch(st, selectedSection, academicSections);
        const matchGrp =
          selectedGroup === 'all' || isGroupMatch(st, selectedGroup, academicGroups);
        const matchSes = isSessionMatch(st, selectedSession);
        const hasExamHistory =
          resultStudentIds.has(st.id) ||
          (st.studentId ? resultStudentIds.has(st.studentId) : false);
        return matchCls && matchSec && matchGrp && matchSes && (isActiveStudent(st) || hasExamHistory);
      })
      .sort((a, b) => {
        const rollA = parseInt(a.roll || '999999', 10) || 999999;
        const rollB = parseInt(b.roll || '999999', 10) || 999999;
        return rollA - rollB;
      });
  }, [
    students,
    examResults,
    selectedExamId,
    selectedClass,
    selectedSection,
    selectedGroup,
    selectedSession,
    academicClasses,
    academicSections,
    academicGroups
  ]);

  const markEntryStudents = useMemo<Student[]>(() => {
    if (!activeSubject) return cohortStudents;
    return cohortStudents.filter(st => {
      if (isReligionSubject(activeSubject)) {
        return doesStudentMatchReligionSubject(st, activeSubject);
      }
      return true;
    });
  }, [cohortStudents, activeSubject]);

  // Real database-driven analytics for the active cohort (zero dummy data)
  const cohortAnalytics = useMemo(() => {
    if (activeModal !== 'analytics') return null;

    const summaries = cohortStudents.map(st =>
      calculateStudentExamSummary(
        st.id,
        calculationSubjects,
        examResults,
        selectedExamId,
        gradingRules,
        st,
        masterReligions,
        academicGroups
      )
    );

    const evaluated = summaries.filter(
      s => (s.hasAnyMarks ?? s.subjectReports.some(r => r.hasMarks)) && !s.isCompletelyAbsent
    );
    const absent = cohortStudents.length - evaluated.length;
    const passed = evaluated.filter(s => s.isPassed).length;
    const failed = evaluated.length - passed;
    const failedOne = evaluated.filter(s => !s.isPassed && s.failedSubjectCount === 1).length;
    const failedMultiple = evaluated.filter(s => !s.isPassed && s.failedSubjectCount > 1).length;
    const passRate = evaluated.length > 0 ? Number(((passed / evaluated.length) * 100).toFixed(2)) : 0;

    const grades = {
      'A+': evaluated.filter(s => s.isPassed && s.grade === 'A+').length,
      A: evaluated.filter(s => s.isPassed && s.grade === 'A').length,
      'A-': evaluated.filter(s => s.isPassed && s.grade === 'A-').length,
      B: evaluated.filter(s => s.isPassed && s.grade === 'B').length,
      C: evaluated.filter(s => s.isPassed && s.grade === 'C').length,
      D: evaluated.filter(s => s.isPassed && s.grade === 'D').length,
      F: failed
    };

    const subjectStats = availableSubjects.map(sub => {
      const subCode = (sub as SubjectItem).code || (sub as CurriculumSubjectMapping).subjectCode;
      let appeared = 0;
      let subPassed = 0;
      let highest = 0;
      let sumTotal = 0;

      summaries.forEach(sum => {
        const rep = sum.subjectReports.find(
          r =>
            r.subject.id === sub.id ||
            (subCode &&
              ((r.subject as SubjectItem).code ||
                (r.subject as CurriculumSubjectMapping).subjectCode) === subCode)
        );
        if (rep && rep.hasMarks) {
          appeared += 1;
          if (rep.evaluation.isPassed) subPassed += 1;
          if (rep.evaluation.total > highest) highest = rep.evaluation.total;
          sumTotal += rep.evaluation.total;
        }
      });

      return {
        id: sub.id,
        code: subCode || '',
        nameBn: sub.nameBn || sub.name,
        nameEn: sub.name,
        fullMarks: sub.fullMarks || 100,
        appeared,
        passed: subPassed,
        failed: Math.max(0, appeared - subPassed),
        passRate: appeared > 0 ? Number(((subPassed / appeared) * 100).toFixed(1)) : 0,
        highest,
        average: appeared > 0 ? Number((sumTotal / appeared).toFixed(1)) : 0
      };
    });

    return {
      totalStudents: cohortStudents.length,
      evaluatedCount: evaluated.length,
      absent,
      passed,
      failed,
      failedOne,
      failedMultiple,
      passRate,
      gpa5: grades['A+'],
      grades,
      subjectStats
    };
  }, [
    activeModal,
    cohortStudents,
    calculationSubjects,
    availableSubjects,
    examResults,
    selectedExamId,
    gradingRules,
    masterReligions,
    academicGroups
  ]);

  const handleAutoSave = (newEntries: ExamResultEntry[], clearedIds?: string[]) => {
    saveExamResults(newEntries, clearedIds);
  };

  const selectedGroupLabel = useMemo(() => {
    if (selectedGroup === 'all') return undefined;
    const g = (academicGroups || []).find(
      item => item.name === selectedGroup || item.nameBn === selectedGroup || item.id === selectedGroup
    );
    return isBn ? g?.nameBn || selectedGroup : g?.name || selectedGroup;
  }, [selectedGroup, academicGroups, isBn]);

  const selectedSectionLabel = selectedSection === 'all' ? undefined : selectedSection;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden print:block print:h-auto print:overflow-visible">
      {/* Workflow Toolbar: Selection Filters + Report Output Actions */}
      <div className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-2 shrink-0 print:hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-2 items-end">
          {/* Class */}
          <div className="lg:col-span-2">
            <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">
              {isBn ? 'শ্রেণি' : 'Class'}
            </label>
            <select
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setSelectedGroup('all');
                setSelectedSection('all');
              }}
              className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:border-indigo-500"
            >
              {(academicClasses || []).map((cls) => (
                <option key={cls.id} value={cls.nameBn || cls.name}>
                  {isBn ? cls.nameBn || cls.name : cls.name}
                </option>
              ))}
            </select>
          </div>

          {/* Group */}
          <div className="lg:col-span-2">
            <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">
              {isBn ? 'বিভাগ' : 'Group'}
            </label>
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:border-indigo-500"
            >
              <option value="all">{isBn ? 'সকল বিভাগ' : 'All Groups'}</option>
              {(academicGroups || []).map((grp) => (
                <option key={grp.id} value={grp.name}>
                  {isBn ? grp.nameBn || grp.name : grp.name}
                </option>
              ))}
            </select>
          </div>

          {/* Section */}
          <div className="lg:col-span-2">
            <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">
              {isBn ? 'শাখা' : 'Section'}
            </label>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:border-indigo-500"
            >
              <option value="all">{isBn ? 'সকল শাখা' : 'All Sections'}</option>
              {(academicSections || []).map((sec) => (
                <option key={sec.id} value={sec.nameBn || sec.name}>
                  {isBn ? sec.nameBn || sec.name : sec.name}
                </option>
              ))}
            </select>
          </div>

          {/* Subject */}
          <div className="col-span-2 sm:col-span-4 lg:col-span-6">
            <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">
              {isBn ? 'বিষয়' : 'Subject'}
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              disabled={availableSubjects.length === 0}
              className="w-full text-xs font-semibold bg-indigo-50/50 border border-indigo-200 rounded-lg px-2.5 py-1.5 text-indigo-950 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
            >
              {availableSubjects.length === 0 ? (
                <option value="">{isBn ? 'কোনো বিষয় নির্ধারিত নেই' : 'No Subjects Mapped'}</option>
              ) : (
                availableSubjects.map((sub, idx) => {
                  const code =
                    (sub as SubjectItem).code || (sub as CurriculumSubjectMapping).subjectCode;
                  return (
                    <option key={sub.id} value={sub.id}>
                      {isBn ? toBengaliNumber(idx + 1) : idx + 1}.{' '}
                      {isBn ? sub.nameBn || sub.name : sub.name} ({code})
                    </option>
                  );
                })
              )}
            </select>
          </div>
        </div>

        {/* Clean Single-Row Result Workflow Action Buttons */}
        <div className="pt-1.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-600 font-medium">
            {isBn
              ? `শিক্ষার্থী: ${toBengaliNumber(markEntryStudents.length)} জন`
              : `Students: ${markEntryStudents.length}`}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveModal('blank_form')}
              disabled={availableSubjects.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5 text-slate-600" />
              <span>{isBn ? 'ব্লাঙ্ক নম্বর ফর্দ' : 'Blank Sheet'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('merit')}
              disabled={cohortStudents.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-600" />
              <span>{isBn ? 'মেধাতালিকা' : 'Merit List'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('tabulation')}
              disabled={cohortStudents.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
              <span>{isBn ? 'ট্যাবুলেশন শীট' : 'Tabulation'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('marksheet')}
              disabled={cohortStudents.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isBn ? 'ফলাফল বিবরণী' : 'Marksheet'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('analytics')}
              disabled={cohortStudents.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <BarChart2 className="w-3.5 h-3.5 text-rose-600" />
              <span>{isBn ? 'বিশ্লেষণ' : 'Analytics'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Data-Focused Marks Entry Workspace */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden gap-2">
        {selectedExamId && (
          <AssessmentConflictActionBar
            examId={selectedExamId}
            classId={currentClassObj?.id}
            subjects={calculationSubjects}
            conflicts={detectExamUnreconciledConflicts({
              examId: selectedExamId,
              subjects: calculationSubjects,
              examResults: examResults || [],
              masterSubjects: masterSubjects || []
            })}
            isBn={isBn}
            onSelectSubject={(subId) => setSelectedSubjectId(subId)}
          />
        )}
        {!activeSubject ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-6 bg-white rounded-xl border border-amber-200 text-slate-700">
            <AlertCircle className="w-6 h-6 text-amber-600 mb-2" />
            <h4 className="text-sm font-bold text-slate-900">
              {isBn
                ? 'এই শ্রেণির জন্য কারিকুলামে কোনো বিষয় যুক্ত নেই'
                : 'No subjects mapped for this class'}
            </h4>
          </div>
        ) : markEntryStudents.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-10 bg-white rounded-xl border border-slate-200 text-slate-500">
            <Users className="w-6 h-6 mb-2 text-slate-400" />
            <p className="text-xs font-semibold text-slate-700">
              {isBn ? 'নির্বাচিত ফিল্টারে কোনো শিক্ষার্থী নেই' : 'No students found for this filter'}
            </p>
          </div>
        ) : (
          <div className="flex-1 min-h-0 bg-white rounded-xl border border-slate-200 flex flex-col overflow-hidden">
            <MarkEntryGrid
              key={`${selectedExamId}_${activeSubject.id}_${selectedClass}_${selectedSection}_${selectedGroup}`}
              examId={selectedExamId}
              examName={currentExam ? (isBn ? currentExam.nameBn || currentExam.name : currentExam.name) : selectedExamId}
              sessionName={selectedSession}
              className={selectedClass}
              classId={currentClassObj?.id}
              sectionName={selectedSectionLabel || (isBn ? 'সকল শাখা' : 'All Sections')}
              sessionId={selectedSession}
              groupId={selectedGroup === 'all' ? undefined : selectedGroup}
              subject={activeSubject}
              students={markEntryStudents}
              gradingRules={gradingRules}
              existingResults={examResults}
              onAutoSave={handleAutoSave}
              isBn={isBn}
            />
          </div>
        )}
      </div>

      {/* Focused Report Workspace Modal */}
      {activeModal !== 'none' && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-hidden">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 w-full max-w-[96vw] h-[94vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                  {activeModal === 'blank_form' && (isBn ? 'ব্লাঙ্ক নম্বর ফর্দ' : 'Blank Marks Entry Sheet')}
                  {activeModal === 'merit' && (isBn ? 'মেধাতালিকা' : 'Merit List')}
                  {activeModal === 'tabulation' && (isBn ? 'ট্যাবুলেশন শীট' : 'Tabulation Sheet')}
                  {activeModal === 'marksheet' && (isBn ? 'ফলাফল বিবরণী স্টুডিও' : 'Marksheet Studio')}
                  {activeModal === 'analytics' && (isBn ? 'ফলাফল বিশ্লেষণ' : 'Result Analytics')}
                </span>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold shrink-0">
                  {selectedClass}
                  {selectedGroupLabel ? ` • ${selectedGroupLabel}` : ''}
                  {selectedSectionLabel ? ` • ${selectedSectionLabel}` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 bg-slate-50/50 dark:bg-slate-950/40">
              {activeModal === 'blank_form' && (
                <BlankMarksEntrySheet
                  institution={institution}
                  exam={currentExam}
                  className={selectedClass}
                  groupName={selectedGroupLabel}
                  sectionName={selectedSectionLabel}
                  sessionName={selectedSession}
                  activeSubject={activeSubject}
                  allSubjects={availableSubjects}
                  students={cohortStudents}
                  isBn={isBn}
                />
              )}

              {activeModal === 'merit' && (
                <MeritListView
                  institution={institution}
                  exam={currentExam}
                  className={selectedClass}
                  sectionName={selectedSectionLabel}
                  groupName={selectedGroupLabel}
                  sessionName={selectedSession}
                  subjects={calculationSubjects}
                  students={cohortStudents}
                  gradingRules={gradingRules}
                  examResults={examResults}
                  isBn={isBn}
                />
              )}

              {activeModal === 'tabulation' && (
                <TabulationSheetView
                  institution={institution}
                  exam={currentExam}
                  className={selectedClass}
                  sectionName={selectedSectionLabel}
                  groupName={selectedGroupLabel}
                  sessionName={selectedSession}
                  subjects={calculationSubjects}
                  students={cohortStudents}
                  gradingRules={gradingRules}
                  examResults={examResults}
                  isBn={isBn}
                />
              )}

              {activeModal === 'marksheet' && (
                <StudentMarksheetCard
                  institution={institution}
                  exam={currentExam}
                  className={selectedClass}
                  sectionName={selectedSectionLabel}
                  groupName={selectedGroupLabel}
                  sessionName={selectedSession}
                  subjects={calculationSubjects}
                  students={cohortStudents}
                  gradingRules={gradingRules}
                  examResults={examResults}
                  isBn={isBn}
                />
              )}

              {activeModal === 'analytics' && cohortAnalytics && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
                    <ReportLanguageToggle value={analyticsLang} onChange={setAnalyticsLang} />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!analyticsRef.current || isDownloadingPdf) return;
                        setIsDownloadingPdf(true);
                        try {
                          const safeClass = (selectedClass || 'Class').replace(/\s+/g, '_');
                          await downloadExamReportPDF(
                            analyticsRef.current,
                            `Result_Analytics_${safeClass}_${selectedSession}.pdf`,
                            { orientation: 'portrait', format: 'a4' }
                          );
                        } finally {
                          setIsDownloadingPdf(false);
                        }
                      }}
                      disabled={isDownloadingPdf}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      {isDownloadingPdf ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileDown className="w-3.5 h-3.5" />
                      )}
                      <span>{isBn ? 'পিডিএফ ডাউনলোড' : 'Download PDF'}</span>
                    </button>
                  </div>

                  <div
                    ref={analyticsRef}
                    className="bg-white p-6 rounded-xl border border-slate-200 max-w-4xl mx-auto space-y-5 text-slate-900"
                  >
                    <ExamLetterhead
                      institution={institution}
                      reportTitle={analyticsIsBn ? 'ফলাফল বিশ্লেষণ প্রতিবেদন' : 'Result Analysis Report'}
                      examLine={`${analyticsIsBn ? 'পরীক্ষা:' : 'Examination:'} ${
                        analyticsIsBn ? currentExam.nameBn || currentExam.name : currentExam.name
                      } — ${analyticsIsBn ? toBengaliNumber(selectedSession) : selectedSession}`}
                      classLine={[
                        `${analyticsIsBn ? 'শ্রেণি:' : 'Class:'} ${selectedClass}`,
                        selectedGroupLabel ? `${analyticsIsBn ? 'বিভাগ:' : 'Group:'} ${selectedGroupLabel}` : '',
                        selectedSectionLabel ? `${analyticsIsBn ? 'শাখা:' : 'Section:'} ${selectedSectionLabel}` : ''
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                      isBn={analyticsIsBn}
                      variant="left-logo"
                    />

                    {/* Dual Summary Boxes: সংক্ষিপ্ত ফলাফল বিবরণী & GPA-এর ভিত্তিতে ফলাফল বিবরণী */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left: সংক্ষিপ্ত ফলাফল বিবরণী */}
                      <div className="border border-slate-800 rounded-lg p-3.5 bg-white">
                        <div className="text-xs font-bold text-slate-900 border-b border-slate-300 pb-1.5 mb-2.5 text-center">
                          {analyticsIsBn ? 'সংক্ষিপ্ত ফলাফল বিবরণী' : 'Brief Result Summary'}
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 text-xs space-y-1">
                            {[
                              { label: analyticsIsBn ? 'মোট শিক্ষার্থী' : 'Total Students', val: cohortAnalytics.totalStudents, cls: 'text-slate-900' },
                              { label: analyticsIsBn ? 'অংশগ্রহণকারী' : 'Appeared', val: cohortAnalytics.evaluatedCount, cls: 'text-indigo-700' },
                              { label: analyticsIsBn ? 'সকল বিষয়ে উত্তীর্ণ' : 'Passed All', val: cohortAnalytics.passed, cls: 'text-emerald-700' },
                              { label: analyticsIsBn ? 'পাশের হার (%)' : 'Pass Rate (%)', val: `${cohortAnalytics.passRate}%`, cls: 'text-teal-700', raw: true },
                              { label: analyticsIsBn ? 'এক বিষয়ে অকৃতকার্য' : 'Failed 1 Subject', val: cohortAnalytics.failedOne, cls: 'text-amber-700' },
                              { label: analyticsIsBn ? 'একাধিক বিষয়ে অকৃতকার্য' : 'Failed Multiple', val: cohortAnalytics.failedMultiple, cls: 'text-rose-700' },
                              { label: analyticsIsBn ? 'অনুপস্থিত' : 'Absent', val: cohortAnalytics.absent, cls: 'text-slate-600' }
                            ].map(row => (
                              <div key={row.label} className="flex items-center justify-between border-b border-slate-100 pb-0.5">
                                <span className="text-slate-700">{row.label}</span>
                                <span className={`font-bold font-mono ${row.cls}`}>
                                  {row.raw
                                    ? analyticsIsBn
                                      ? toBengaliNumber(String(row.val))
                                      : row.val
                                    : analyticsIsBn
                                    ? toBengaliNumber(Number(row.val))
                                    : row.val}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="shrink-0 flex flex-col items-center">
                            <PieDonutChart
                              size={88}
                              slices={[
                                { id: 'pass', label: analyticsIsBn ? 'উত্তীর্ণ' : 'Pass', value: cohortAnalytics.passed, color: '#059669' },
                                { id: 'fail1', label: analyticsIsBn ? '১ বিষয়ে' : '1 Sub', value: cohortAnalytics.failedOne, color: '#f59e0b' },
                                { id: 'failm', label: analyticsIsBn ? 'একাধিক' : 'Multi', value: cohortAnalytics.failedMultiple, color: '#e11d48' },
                                { id: 'abs', label: analyticsIsBn ? 'অনুপস্থিত' : 'Absent', value: cohortAnalytics.absent, color: '#94a3b8' }
                              ]}
                            />
                            <span className="text-[10px] font-bold text-emerald-700 mt-1">
                              {analyticsIsBn
                                ? `পাশ ${toBengaliNumber(cohortAnalytics.passRate)}%`
                                : `Pass ${cohortAnalytics.passRate}%`}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: GPA-এর ভিত্তিতে ফলাফল বিবরণী */}
                      <div className="border border-slate-800 rounded-lg p-3.5 bg-white">
                        <div className="text-xs font-bold text-slate-900 border-b border-slate-300 pb-1.5 mb-2.5 text-center">
                          {analyticsIsBn ? 'GPA-এর ভিত্তিতে ফলাফল বিবরণী' : 'GPA-wise Result Summary'}
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 text-xs space-y-1">
                            {(
                              [
                                { label: 'A+ (5.00)', val: cohortAnalytics.grades['A+'], dot: 'bg-emerald-600' },
                                { label: 'A (4.00–4.99)', val: cohortAnalytics.grades.A, dot: 'bg-sky-600' },
                                { label: 'A- (3.50–3.99)', val: cohortAnalytics.grades['A-'], dot: 'bg-indigo-600' },
                                { label: 'B (3.00–3.49)', val: cohortAnalytics.grades.B, dot: 'bg-violet-600' },
                                { label: 'C (2.00–2.99)', val: cohortAnalytics.grades.C, dot: 'bg-amber-600' },
                                { label: 'D (1.00–1.99)', val: cohortAnalytics.grades.D, dot: 'bg-slate-500' },
                                { label: analyticsIsBn ? 'F (অনুত্তীর্ণ)' : 'F (Failed)', val: cohortAnalytics.grades.F, dot: 'bg-rose-600' }
                              ]
                            ).map(row => (
                              <div key={row.label} className="flex items-center justify-between border-b border-slate-100 pb-0.5">
                                <span className="inline-flex items-center gap-1.5 text-slate-700">
                                  <span className={`w-2 h-2 rounded-full ${row.dot}`} />
                                  {row.label}
                                </span>
                                <span className="font-bold font-mono text-slate-900">
                                  {analyticsIsBn ? toBengaliNumber(row.val) : row.val}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="shrink-0 flex flex-col items-center">
                            <PieDonutChart
                              size={88}
                              slices={[
                                { id: 'A+', label: 'A+', value: cohortAnalytics.grades['A+'], color: '#059669' },
                                { id: 'A', label: 'A', value: cohortAnalytics.grades.A, color: '#0284c7' },
                                { id: 'A-', label: 'A-', value: cohortAnalytics.grades['A-'], color: '#4f46e5' },
                                { id: 'B', label: 'B', value: cohortAnalytics.grades.B, color: '#7c3aed' },
                                { id: 'C', label: 'C', value: cohortAnalytics.grades.C, color: '#d97706' },
                                { id: 'D', label: 'D', value: cohortAnalytics.grades.D, color: '#64748b' },
                                { id: 'F', label: 'F', value: cohortAnalytics.grades.F, color: '#e11d48' }
                              ]}
                            />
                            <span className="text-[10px] font-bold text-slate-700 mt-1">
                              {analyticsIsBn
                                ? `A+: ${toBengaliNumber(cohortAnalytics.grades['A+'])}`
                                : `A+: ${cohortAnalytics.grades['A+']}`}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Subject-Wise Analysis Table */}
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 mb-2">
                        {analyticsIsBn ? 'বিষয়ভিত্তিক ফলাফল বিশ্লেষণ' : 'Subject-wise Performance Analysis'}
                      </h4>
                      <table className="w-full border-collapse border border-slate-800 text-xs text-center">
                        <thead>
                          <tr className="bg-slate-100 font-bold text-slate-900">
                            <th className="border border-slate-800 px-2 py-2 w-16">
                              {analyticsIsBn ? 'কোড' : 'Code'}
                            </th>
                            <th className="border border-slate-800 px-2.5 py-2 text-left">
                              {analyticsIsBn ? 'বিষয়' : 'Subject'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {analyticsIsBn ? 'পূর্ণমান' : 'Full'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {analyticsIsBn ? 'অংশগ্রহণ' : 'Appeared'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {analyticsIsBn ? 'উত্তীর্ণ' : 'Passed'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {analyticsIsBn ? 'অকৃতকার্য' : 'Failed'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {analyticsIsBn ? 'পাশের হার' : 'Pass %'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {analyticsIsBn ? 'গড় নম্বর' : 'Avg'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {analyticsIsBn ? 'সর্বোচ্চ' : 'Highest'}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {cohortAnalytics.subjectStats.map(sub => (
                            <tr key={sub.id} className="border-b border-slate-300">
                              <td className="border border-slate-800 px-2 py-1.5 font-mono">
                                {sub.code || '—'}
                              </td>
                              <td className="border border-slate-800 px-2.5 py-1.5 text-left font-semibold">
                                {analyticsIsBn ? sub.nameBn : sub.nameEn}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5 font-mono">
                                {analyticsIsBn ? toBengaliNumber(sub.fullMarks) : sub.fullMarks}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5">
                                {analyticsIsBn ? toBengaliNumber(sub.appeared) : sub.appeared}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5 text-emerald-700 font-semibold">
                                {analyticsIsBn ? toBengaliNumber(sub.passed) : sub.passed}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5 text-rose-700">
                                {analyticsIsBn ? toBengaliNumber(sub.failed) : sub.failed}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5 font-semibold">
                                {analyticsIsBn ? `${toBengaliNumber(sub.passRate)}%` : `${sub.passRate}%`}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5">
                                {analyticsIsBn ? toBengaliNumber(sub.average) : sub.average}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5 font-bold">
                                {analyticsIsBn ? toBengaliNumber(sub.highest) : sub.highest}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InternalResultProcessing;
