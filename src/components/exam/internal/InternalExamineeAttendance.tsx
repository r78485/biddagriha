import React, { useState, useMemo, useRef } from 'react';
import { 
  UserCheck, 
  Users, 
  Calendar, 
  BookOpen, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  FileDown,
  RefreshCw,
  Sparkles, 
  Search, 
  AlertCircle,
  Filter,
  Check,
  X,
  FileCheck2,
  ChevronDown,
  Layers,
  GraduationCap
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { Student, CurriculumSubjectMapping } from '../../../types';
import { isClassMatch, isSessionMatch, isGroupMatch, isSectionMatch, findClass } from '../../../utils/academicRelations';
import { isActiveStudent } from '../../../utils/studentStatus';
import { toBengaliNumber } from '../../../utils/bengaliUtils';
import { downloadExamReportPDF } from '../../../utils/pdfGenerator';

interface InternalExamineeAttendanceProps {
  selectedSession: string;
  selectedExamId: string;
}

type AttendanceSubTab = 'selection' | 'daily';

export const InternalExamineeAttendance: React.FC<InternalExamineeAttendanceProps> = ({
  selectedSession,
  selectedExamId
}) => {
  const {
    language,
    institution,
    academicSessions,
    academicClasses,
    academicSections,
    academicGroups,
    students,
    examTerms,
    examRoutines,
    curriculumMappings,
    examineeSelections,
    updateExamineeSelection,
    bulkSetExamineeSelectionStatus,
    examDailyAttendances,
    updateExamDailyAttendance,
    bulkSetExamDailyAttendanceStatus,
    staff
  } = useAppStore();

  const isBn = language === 'bn';
  const sheetRef = useRef<HTMLDivElement>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const [activeSubTab, setActiveSubTab] = useState<AttendanceSubTab>('selection');

  // Shared Filters
  const defaultClass = academicClasses?.[0]?.nameBn || academicClasses?.[0]?.name || '৯ম শ্রেণি';
  const [selectedClass, setSelectedClass] = useState<string>(defaultClass);
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Daily Attendance specific filters
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [selectedRoutineId, setSelectedRoutineId] = useState<string>('');

  const examTermRoutines = useMemo(() => {
    return (examRoutines || [])
      .filter((r) => !selectedExamId || r.examId === selectedExamId)
      .sort((a, b) => (a.examDate || '').localeCompare(b.examDate || ''));
  }, [examRoutines, selectedExamId]);

  const handleSelectRoutineSlot = (routineId: string) => {
    setSelectedRoutineId(routineId);
    const rt = examTermRoutines.find((r) => r.id === routineId);
    if (!rt) return;
    if (rt.className) {
      const clsObj = (academicClasses || []).find(
        (c) =>
          c.id === rt.classId ||
          c.name === rt.className ||
          c.nameBn === rt.className
      );
      setSelectedClass(clsObj ? clsObj.nameBn || clsObj.name : rt.className);
    }
    if (rt.examDate) {
      setSelectedDate(rt.examDate);
    }
    const matchingSub = (curriculumMappings || []).find(
      (m) =>
        m.isActive !== false &&
        (m.id === rt.subjectId ||
          m.name === rt.subjectName ||
          m.nameBn === rt.subjectName)
    );
    if (matchingSub) {
      setSelectedSubjectId(matchingSub.id);
    }
  };

  // Print view state
  const [isPrintView, setIsPrintView] = useState<boolean>(false);

  // Active exam object
  const currentExam = useMemo(() => {
    return (examTerms || []).find(e => e.id === selectedExamId) || examTerms?.[0];
  }, [examTerms, selectedExamId]);

  // Current class object
  const currentClassObj = useMemo(() => {
    return findClass(selectedClass, academicClasses);
  }, [selectedClass, academicClasses]);

  // Available active subjects for selected class (canonical active resolver)
  const classSubjects = useMemo(() => {
    if (!currentClassObj) return [];
    return (curriculumMappings || []).filter(
      m => m.isActive !== false && (m.classId === currentClassObj.id || m.className === selectedClass)
    );
  }, [currentClassObj, curriculumMappings, selectedClass]);

  // Default subject selection
  const activeSubject = useMemo(() => {
    if (selectedSubjectId === 'all') return classSubjects[0];
    return classSubjects.find(s => s.id === selectedSubjectId || s.subjectCode === selectedSubjectId) || classSubjects[0];
  }, [classSubjects, selectedSubjectId]);

  // 1. All Enrolled Students for this Class, Section, Group and Session (active or historically recorded for this exam)
  const enrolledStudents = useMemo(() => {
    const recordedIds = new Set(
      (examineeSelections || [])
        .filter(r => r.examId === selectedExamId)
        .map(r => r.studentId)
    );
    return (students || []).filter(st => {
      if (!isActiveStudent(st) && !recordedIds.has(st.id) && !(st.studentId && recordedIds.has(st.studentId))) {
        return false;
      }
      const matchCls = isClassMatch(st, selectedClass, academicClasses);
      const matchSes = isSessionMatch(st, selectedSession, academicSessions);
      const matchSec = selectedSection === 'all' || isSectionMatch(st, selectedSection, academicSections);
      const matchGrp = selectedGroup === 'all' || isGroupMatch(st, selectedGroup, academicGroups);
      if (!matchCls || !matchSes || !matchSec || !matchGrp) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (st.name || '').toLowerCase().includes(q) || (st.nameBn || '').toLowerCase().includes(q);
        const matchRoll = (st.roll || '').includes(q) || (st.studentId || '').toLowerCase().includes(q);
        if (!matchName && !matchRoll) return false;
      }
      return true;
    }).sort((a, b) => {
      const rA = parseInt(a.roll || '999999', 10);
      const rB = parseInt(b.roll || '999999', 10);
      return (isNaN(rA) ? 999999 : rA) - (isNaN(rB) ? 999999 : rB);
    });
  }, [students, examineeSelections, selectedExamId, selectedClass, academicClasses, selectedSession, academicSessions, selectedSection, academicSections, selectedGroup, academicGroups, searchQuery]);

  // Map of examinee selection records for fast lookup: studentId -> ExamineeSelectionRecord
  const selectionMap = useMemo(() => {
    const map = new Map<string, string>(); // studentId -> status ('present' | 'absent')
    const reasonMap = new Map<string, string>();
    (examineeSelections || []).forEach(r => {
      if (r.examId === selectedExamId) {
        map.set(r.studentId, r.status);
        if (r.reason) reasonMap.set(r.studentId, r.reason);
      }
    });
    return { statusMap: map, reasonMap };
  }, [examineeSelections, selectedExamId]);

  // 2. Filtered Eligible Examinees (Only students where status !== 'absent')
  // STRICT RULE: Only students chosen as examinees appear in Daily Attendance!
  const eligibleExaminees = useMemo(() => {
    return enrolledStudents.filter(st => {
      const status = selectionMap.statusMap.get(st.id);
      return status !== 'absent'; // Default is present/eligible
    });
  }, [enrolledStudents, selectionMap]);

  // Daily attendance map: studentId -> status ('present' | 'absent' | 'late')
  const dailyAttendanceMap = useMemo(() => {
    const map = new Map<string, string>();
    const activeSubId = activeSubject?.id || activeSubject?.subjectCode || 'default_subject';
    (examDailyAttendances || []).forEach(r => {
      if (r.examId === selectedExamId && (r.subjectId === activeSubId || r.subjectCode === activeSubId) && r.date === selectedDate) {
        map.set(r.studentId, r.status);
      }
    });
    return map;
  }, [examDailyAttendances, selectedExamId, activeSubject, selectedDate]);

  // Counters for Selection
  const totalEnrolledCount = enrolledStudents.length;
  const selectedExamineeCount = eligibleExaminees.length;
  const excludedExamineeCount = totalEnrolledCount - selectedExamineeCount;

  // Counters for Daily Attendance
  const dailyPresentCount = eligibleExaminees.filter(st => {
    const status = dailyAttendanceMap.get(st.id);
    return status === 'present' || (!status && true); // default present
  }).length;
  const dailyAbsentCount = eligibleExaminees.filter(st => {
    const status = dailyAttendanceMap.get(st.id);
    return status === 'absent';
  }).length;

  // Actions for Examinee Selection
  const handleMarkAllExaminees = (status: 'present' | 'absent') => {
    const ids = enrolledStudents.map(s => s.id);
    bulkSetExamineeSelectionStatus(selectedExamId, ids, status);
  };

  const handleToggleExamineeStatus = (studentId: string, status: 'present' | 'absent', reason?: string) => {
    updateExamineeSelection(selectedExamId, studentId, status, reason);
  };

  // Actions for Daily Attendance
  const handleMarkAllDaily = (status: 'present' | 'absent') => {
    const ids = eligibleExaminees.map(s => s.id);
    const subId = activeSubject?.id || activeSubject?.subjectCode || 'default';
    bulkSetExamDailyAttendanceStatus(selectedExamId, subId, ids, selectedDate, status);
  };

  const handleToggleDailyStatus = (studentId: string, status: 'present' | 'absent' | 'late') => {
    const subId = activeSubject?.id || activeSubject?.subjectCode || 'default';
    updateExamDailyAttendance(selectedExamId, subId, studentId, selectedDate, status);
  };

  const handleDownloadPdf = async () => {
    if (!sheetRef.current || isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      const safeClass = (selectedClass || 'Class').replace(/\s+/g, '_');
      const prefix = activeSubTab === 'selection' ? 'Examinee_Selection' : 'Exam_Daily_Attendance';
      const fileName = `${prefix}_${safeClass}_${selectedDate}.pdf`;
      await downloadExamReportPDF(sheetRef.current, fileName, {
        orientation: 'portrait',
        format: 'a4',
      });
    } catch (err) {
      console.error('Failed to download Attendance PDF:', err);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden print:block print:h-auto print:overflow-visible">
      {/* 1. Unified Compact Control & Filter Bar */}
      <div className="shrink-0 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs space-y-2 print:hidden">
        {/* Top Row: Sub-Tabs + Inline KPI Badges + Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            {/* 2 Sub-Tabs Switcher */}
            <div className="bg-slate-100 p-0.5 rounded-lg flex items-center gap-1 border border-slate-200">
              <button
                type="button"
                onClick={() => { setActiveSubTab('selection'); setIsPrintView(false); }}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                  activeSubTab === 'selection'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{isBn ? 'পরীক্ষার্থী নির্বাচন' : 'Examinee Selection'}</span>
              </button>

              <button
                type="button"
                onClick={() => { setActiveSubTab('daily'); setIsPrintView(false); }}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                  activeSubTab === 'daily'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{isBn ? 'পরীক্ষার্থী হাজিরা' : 'Daily Attendance'}</span>
              </button>
            </div>

            {/* Compact KPI Badges */}
            {activeSubTab === 'selection' ? (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <span className="px-2 py-1 rounded-md bg-sky-50 text-sky-800 border border-sky-200/80">
                  {isBn ? 'মোট শিক্ষার্থী:' : 'Enrolled:'} {isBn ? toBengaliNumber(totalEnrolledCount) : totalEnrolledCount}
                </span>
                <span className="px-2 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                  {isBn ? 'নির্বাচিত পরীক্ষার্থী:' : 'Selected:'} {isBn ? toBengaliNumber(selectedExamineeCount) : selectedExamineeCount}
                </span>
                <span className="px-2 py-1 rounded-md bg-rose-50 text-rose-800 border border-rose-200/80">
                  {isBn ? 'অনুপস্থিত:' : 'Excluded:'} {isBn ? toBengaliNumber(excludedExamineeCount) : excludedExamineeCount}
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <span className="px-2 py-1 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200/80">
                  {isBn ? 'পরীক্ষার্থী:' : 'Eligible:'} {isBn ? toBengaliNumber(eligibleExaminees.length) : eligibleExaminees.length}
                </span>
                <span className="px-2 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                  {isBn ? 'আজ উপস্থিত:' : 'Present:'} {isBn ? toBengaliNumber(dailyPresentCount) : dailyPresentCount}
                </span>
                <span className="px-2 py-1 rounded-md bg-rose-50 text-rose-800 border border-rose-200/80">
                  {isBn ? 'আজ অনুপস্থিত:' : 'Absent:'} {isBn ? toBengaliNumber(dailyAbsentCount) : dailyAbsentCount}
                </span>
              </div>
            )}
          </div>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-1.5">
            {activeSubTab === 'selection' ? (
              <>
                <button
                  type="button"
                  onClick={() => handleMarkAllExaminees('present')}
                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                  title={isBn ? 'সবাইকে পরীক্ষার্থী হিসেবে নির্বাচন করুন' : 'Mark all eligible'}
                >
                  {isBn ? 'সবাই উপস্থিত' : 'All Present'}
                </button>
                <button
                  type="button"
                  onClick={() => handleMarkAllExaminees('absent')}
                  className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                  title={isBn ? 'সবাইকে অনুপস্থিত করুন' : 'Mark all absent'}
                >
                  {isBn ? 'সবাই অনুপস্থিত' : 'All Absent'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isDownloadingPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                >
                  {isDownloadingPdf ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>{isBn ? 'পিডিএফ...' : 'PDF...'}</span>
                    </>
                  ) : (
                    <>
                      <FileDown className="w-3.5 h-3.5" />
                      <span>{isBn ? 'তালিকা পিডিএফ' : 'Download PDF'}</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleMarkAllDaily('present')}
                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                >
                  {isBn ? 'সবাই উপস্থিত' : 'All Present'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isDownloadingPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                >
                  {isDownloadingPdf ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>{isBn ? 'পিডিএফ তৈরি হচ্ছে...' : 'Generating PDF...'}</span>
                    </>
                  ) : (
                    <>
                      <FileDown className="w-3.5 h-3.5" />
                      <span>{isBn ? 'হাজিরা শিট পিডিএফ' : 'Download PDF'}</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Exam Routine Quick Slot Picker for Daily Exam Attendance */}
        {activeSubTab === 'daily' && examTermRoutines.length > 0 && (
          <div className="mb-2 p-2 rounded-lg bg-indigo-50/70 border border-indigo-200/80 flex flex-col sm:flex-row sm:items-center gap-2">
            <span className="text-[11px] font-bold text-indigo-900 shrink-0 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              {isBn ? 'পরীক্ষার রুটিন অনুযায়ী হাজিরা:' : 'From Exam Routine:'}
            </span>
            <select
              value={selectedRoutineId}
              onChange={(e) => handleSelectRoutineSlot(e.target.value)}
              className="flex-1 text-xs font-semibold bg-white border border-indigo-200 rounded-lg px-2.5 py-1.5 text-slate-800"
            >
              <option value="">
                {isBn ? '-- রুটিন থেকে তারিখ, শ্রেণি ও বিষয় নির্বাচন করুন --' : '-- Pick Exam Routine Slot --'}
              </option>
              {examTermRoutines.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {isBn ? toBengaliNumber(rt.examDate) : rt.examDate} • {rt.className} • {rt.subjectName}
                  {rt.startTime ? ` (${rt.startTime})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Bottom Row: Compact Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {/* Class Selector */}
          <div>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              aria-label={isBn ? 'শ্রেণি' : 'Class'}
              className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-hidden focus:border-indigo-500"
            >
              {(academicClasses || []).map((cls) => (
                <option key={cls.id} value={cls.nameBn || cls.name}>
                  {isBn ? (cls.nameBn || cls.name) : cls.name}
                </option>
              ))}
            </select>
          </div>

          {/* Section Selector */}
          <div>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              aria-label={isBn ? 'শাখা' : 'Section'}
              className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-hidden focus:border-indigo-500"
            >
              <option value="all">{isBn ? 'সব শাখা' : 'All Sections'}</option>
              {(academicSections || []).map((sec) => (
                <option key={sec.id} value={sec.nameBn || sec.name}>
                  {sec.name} {sec.nameBn ? `(${sec.nameBn})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Group Selector */}
          <div>
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              aria-label={isBn ? 'বিভাগ / গ্রুপ' : 'Group'}
              className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-hidden focus:border-indigo-500"
            >
              <option value="all">{isBn ? 'সব বিভাগ' : 'All Groups'}</option>
              {(academicGroups || []).map((grp) => (
                <option key={grp.id} value={grp.name}>
                  {isBn ? (grp.nameBn || grp.name) : grp.name}
                </option>
              ))}
            </select>
          </div>

          {/* If daily tab: Subject selector */}
          {activeSubTab === 'daily' && (
            <div>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                aria-label={isBn ? 'পরীক্ষার বিষয়' : 'Subject'}
                className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-hidden focus:border-indigo-500"
              >
                {classSubjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {isBn ? sub.nameBn : sub.name} ({sub.subjectCode || (sub as any).code || ''})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Search or Date */}
          {activeSubTab === 'daily' ? (
            <div>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label={isBn ? 'পরীক্ষার তারিখ' : 'Exam Date'}
                className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-hidden focus:border-indigo-500"
              />
            </div>
          ) : (
            <div className="col-span-2 relative">
              <input
                type="text"
                placeholder={isBn ? 'নাম বা রোল দিয়ে অনুসন্ধান...' : 'Search by name or roll...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-2.5 py-1.5 text-slate-800 focus:outline-hidden focus:border-indigo-500"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            </div>
          )}
        </div>
      </div>

      {/* 2. Content Workspace: TAB 1 (পরীক্ষার্থী নির্বাচন) OR TAB 2 (পরীক্ষার্থী হাজিরা) */}
      {activeSubTab === 'selection' ? (
        /* ======================== TAB 1: পরীক্ষার্থী নির্বাচন ======================== */
        <div ref={sheetRef} className="flex-1 min-h-0 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col overflow-hidden">
          <div className="hidden print:block text-center p-4 border-b-2 border-slate-800">
            <h1 className="text-lg font-bold text-slate-900">{institution?.nameBn || institution?.name}</h1>
            <p className="text-xs text-slate-600">{institution?.addressBn || institution?.address}</p>
            <div className="inline-block mt-1.5 px-4 py-0.5 bg-slate-100 rounded-full border border-slate-400 text-xs font-bold text-slate-900">
              {isBn ? `${currentExam?.nameBn || currentExam?.name} - ${selectedClass} | পরীক্ষার্থী নির্বাচন তালিকা` : `${currentExam?.name} - ${selectedClass} | Examinee Selection List`}
            </div>
          </div>
          <div className="shrink-0 px-3 py-2 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                {isBn ? 'পরীক্ষার্থী নির্বাচন তালিকা' : 'Examinee Candidate Selection'}
              </h3>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                {selectedClass}
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              {isBn 
                ? '* যারা পরীক্ষা দিচ্ছে তাদের ‘উপস্থিত’ এবং যারা দিচ্ছে না তাদের ‘অনুপস্থিত’ নির্বাচন করুন।' 
                : '* Mark appearing students as Present and non-appearing as Absent.'}
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 shadow-2xs">
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold uppercase text-[11px] tracking-wider">
                  <th className="p-2.5 text-center w-12 bg-slate-100">{isBn ? 'ক্র.' : 'SL'}</th>
                  <th className="p-2.5 text-center w-16 bg-slate-100">{isBn ? 'রোল' : 'Roll'}</th>
                  <th className="p-2.5 bg-slate-100">{isBn ? 'শিক্ষার্থীর নাম ও আইডি' : 'Student Name & ID'}</th>
                  <th className="p-2.5 text-center bg-slate-100">{isBn ? 'শাখা ও বিভাগ' : 'Sec & Group'}</th>
                  <th className="p-2.5 text-center w-44 bg-slate-100">{isBn ? 'পরীক্ষার্থী স্থিতি' : 'Examinee Status'}</th>
                  <th className="p-2.5 text-center w-48 bg-slate-100">{isBn ? 'অনুপস্থিতির কারণ' : 'Absence Reason'}</th>
                  <th className="p-2.5 text-center w-28 bg-slate-100">{isBn ? 'ফলাফল স্থিতি' : 'Result Impact'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrolledStudents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Users className="w-8 h-8 text-slate-300" />
                        <span className="font-medium text-xs">
                          {isBn ? 'নির্বাচিত শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি' : 'No students found'}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  enrolledStudents.map((st, idx) => {
                    const currentStatus = selectionMap.statusMap.get(st.id) || 'present';
                    const currentReason = selectionMap.reasonMap.get(st.id) || '';
                    const isAbsent = currentStatus === 'absent';

                    return (
                      <tr 
                        key={st.id} 
                        className={`transition-colors ${
                          isAbsent ? 'bg-rose-50/40 hover:bg-rose-50/60' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="p-2 text-center text-slate-400 font-mono">
                          {isBn ? toBengaliNumber(idx + 1) : idx + 1}
                        </td>
                        <td className="p-2 text-center font-bold text-slate-900">
                          {isBn ? toBengaliNumber(st.roll) : st.roll}
                        </td>
                        <td className="p-2">
                          <div className="font-bold text-slate-900">{isBn ? (st.nameBn || st.name) : st.name}</div>
                          <div className="text-[10px] text-slate-500 font-mono">{st.studentId}</div>
                        </td>
                        <td className="p-2 text-center">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium text-[11px]">
                            {st.section || 'A'} • {st.group || 'সাধারণ'}
                          </span>
                        </td>
                        {/* Status Dropdown */}
                        <td className="p-2 text-center">
                          <select
                            value={currentStatus}
                            onChange={(e) => handleToggleExamineeStatus(st.id, e.target.value as 'present' | 'absent', currentReason)}
                            className={`w-full text-xs font-bold rounded-lg px-2 py-1 border transition-all ${
                              isAbsent 
                                ? 'bg-rose-100 text-rose-800 border-rose-300' 
                                : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            }`}
                          >
                            <option value="present">{isBn ? 'উপস্থিত (পরীক্ষার্থী)' : 'Present (Candidate)'}</option>
                            <option value="absent">{isBn ? 'অনুপস্থিত (পরীক্ষা দিচ্ছে না)' : 'Absent (Not Appearing)'}</option>
                          </select>
                        </td>
                        {/* Absence Reason (Only when absent) */}
                        <td className="p-2 text-center">
                          {isAbsent ? (
                            <select
                              value={currentReason || 'বকেয়া ফি'}
                              onChange={(e) => handleToggleExamineeStatus(st.id, 'absent', e.target.value)}
                              className="w-full text-xs bg-white border border-rose-300 rounded-lg px-2 py-1 text-rose-900 font-medium"
                            >
                              <option value="বকেয়া ফি">{isBn ? 'বকেয়া ফি' : 'Unpaid Fees'}</option>
                              <option value="অসুস্থতা">{isBn ? 'অসুস্থতা' : 'Sickness'}</option>
                              <option value="ড্রপআউট">{isBn ? 'ড্রপআউট / ছাড়পত্র' : 'Dropout'}</option>
                              <option value="অননুমোদিত">{isBn ? 'অননুমোদিত অনুপস্থিতি' : 'Unauthorized'}</option>
                              <option value="অন্যান্য">{isBn ? 'অন্যান্য কারণ' : 'Other'}</option>
                            </select>
                          ) : (
                            <span className="text-slate-300 font-mono">—</span>
                          )}
                        </td>
                        {/* Result Impact */}
                        <td className="p-2 text-center">
                          {isAbsent ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px] border border-rose-300">
                              <XCircle className="w-3 h-3" />
                              <span>{isBn ? 'মার্ক এন্ট্রি লক' : 'Locked'}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] border border-emerald-300">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{isBn ? 'নম্বর যোগ্য' : 'Eligible'}</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* ======================== TAB 2: পরীক্ষার্থী হাজিরা ======================== */
        <div ref={sheetRef} className="flex-1 min-h-0 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col overflow-hidden print:block print:h-auto print:overflow-visible">
          <div className="shrink-0 px-3 py-2 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                {isBn ? 'দৈনিক বিষয়ভিত্তিক হাজিরা শিট' : 'Daily Subject Exam Attendance Sheet'}
              </h3>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                {isBn ? activeSubject?.nameBn : activeSubject?.name}
              </span>
              <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {selectedDate}
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              {isBn 
                ? '* শুধুমাত্র পরীক্ষার্থী নির্বাচনে যারা ‘উপস্থিত’ রয়েছে কেবল তারাই এই হাজিরা তালিকায় এসেছে।' 
                : '* Only students selected as examinees are displayed for daily attendance.'}
            </span>
          </div>

          {/* Printable Attendance Sheet Header */}
          <div className="hidden print:block text-center p-6 border-b-2 border-slate-800">
            <h1 className="text-lg font-bold text-slate-900">{institution?.nameBn || institution?.name}</h1>
            <p className="text-xs text-slate-600">{institution?.addressBn || institution?.address}</p>
            <div className="flex items-center justify-center gap-3 text-xs text-slate-800 font-semibold mt-1">
              <span>{isBn ? 'পরীক্ষা:' : 'Exam:'} {isBn ? (currentExam?.nameBn || currentExam?.name) : currentExam?.name}</span>
              <span>•</span>
              <span>{isBn ? 'শ্রেণি:' : 'Class:'} {selectedClass}</span>
              <span>•</span>
              <span>{isBn ? 'বিষয়:' : 'Subject:'} {isBn ? activeSubject?.nameBn : activeSubject?.name}</span>
              <span>•</span>
              <span>{isBn ? 'তারিখ:' : 'Date:'} {isBn ? toBengaliNumber(selectedDate) : selectedDate}</span>
            </div>
            <div className="inline-block mt-2 px-4 py-0.5 bg-slate-100 rounded-full border border-slate-400 text-xs font-bold text-slate-900">
              {isBn ? 'পরীক্ষার্থী দৈনিক হাজিরা বিবরণী' : 'Examinee Daily Attendance Sheet'}
            </div>
          </div>

          {/* Table */}
          <div className="flex-1 min-h-0 overflow-auto print:overflow-visible">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 shadow-2xs print:static print:shadow-none">
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold uppercase text-[11px] tracking-wider print:border-slate-800 print:bg-slate-100">
                  <th className="p-2.5 text-center w-12 border-r border-slate-200 print:border-slate-800 bg-slate-100">{isBn ? 'ক্র.' : 'SL'}</th>
                  <th className="p-2.5 text-center w-16 border-r border-slate-200 print:border-slate-800 bg-slate-100">{isBn ? 'রোল' : 'Roll'}</th>
                  <th className="p-2.5 border-r border-slate-200 print:border-slate-800 bg-slate-100">{isBn ? 'শিক্ষার্থীর নাম ও আইডি' : 'Student Name & ID'}</th>
                  <th className="p-2.5 text-center border-r border-slate-200 print:border-slate-800 bg-slate-100">{isBn ? 'শাখা ও বিভাগ' : 'Sec & Group'}</th>
                  <th className="p-2.5 text-center w-36 border-r border-slate-200 print:border-slate-800 bg-slate-100">{isBn ? 'হাজিরা স্থিতি' : 'Attendance'}</th>
                  <th className="p-2.5 text-center w-40 border-r border-slate-200 print:border-slate-800 bg-slate-100">{isBn ? 'পরীক্ষার্থীর স্বাক্ষর' : 'Signature'}</th>
                  <th className="p-2.5 text-center w-32 bg-slate-100">{isBn ? 'ফলাফল স্থিতি' : 'Impact'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 print:divide-slate-800">
                {eligibleExaminees.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Users className="w-8 h-8 text-slate-300" />
                        <span className="font-medium text-xs">
                          {isBn ? 'এই শ্রেণিতে কোনো নির্বাচিত পরীক্ষার্থী নেই। দয়া করে ‘পরীক্ষার্থী নির্বাচন’ ট্যাবে গিয়ে শিক্ষার্থী নির্বাচন করুন।' : 'No eligible candidates found. Please select examinees in the first tab.'}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  eligibleExaminees.map((st, idx) => {
                    const status = dailyAttendanceMap.get(st.id) || 'present';
                    const isAbsent = status === 'absent';
                    const isLate = status === 'late';

                    return (
                      <tr key={st.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="p-2 text-center text-slate-400 font-mono border-r border-slate-100 print:border-slate-800">
                          {isBn ? toBengaliNumber(idx + 1) : idx + 1}
                        </td>
                        <td className="p-2 text-center font-bold text-slate-900 border-r border-slate-100 print:border-slate-800">
                          {isBn ? toBengaliNumber(st.roll) : st.roll}
                        </td>
                        <td className="p-2 border-r border-slate-100 print:border-slate-800">
                          <div className="font-bold text-slate-900">{isBn ? (st.nameBn || st.name) : st.name}</div>
                          <div className="text-[10px] text-slate-500 font-mono">{st.studentId}</div>
                        </td>
                        <td className="p-2 text-center border-r border-slate-100 print:border-slate-800">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium text-[11px]">
                            {st.section || 'A'} • {st.group || 'সাধারণ'}
                          </span>
                        </td>
                        {/* Attendance Dropdown */}
                        <td className="p-2 text-center border-r border-slate-100 print:border-slate-800">
                          <select
                            value={status}
                            onChange={(e) => handleToggleDailyStatus(st.id, e.target.value as 'present' | 'absent' | 'late')}
                            className={`w-full text-xs font-bold rounded-lg px-2 py-1 border print:hidden transition-all ${
                              isAbsent 
                                ? 'bg-rose-100 text-rose-800 border-rose-300' 
                                : isLate 
                                ? 'bg-amber-100 text-amber-800 border-amber-300'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            }`}
                          >
                            <option value="present">{isBn ? 'উপস্থিত' : 'Present'}</option>
                            <option value="absent">{isBn ? 'অনুপস্থিত' : 'Absent'}</option>
                            <option value="late">{isBn ? 'বিলম্বিত' : 'Late'}</option>
                          </select>
                          <span className="hidden print:inline-block font-bold">
                            {isAbsent ? (isBn ? 'অনুপস্থিত' : 'Absent') : (isBn ? 'উপস্থিত' : 'Present')}
                          </span>
                        </td>
                        {/* Signature Cell */}
                        <td className="p-2 text-center border-r border-slate-100 print:border-slate-800">
                          <div className="w-full h-5 border-b border-dashed border-slate-300 print:border-slate-400"></div>
                        </td>
                        {/* Result Impact */}
                        <td className="p-2 text-center">
                          {isAbsent ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px] border border-rose-300">
                              <XCircle className="w-3 h-3" />
                              <span>{isBn ? 'নম্বর এন্ট্রি লক' : 'Locked'}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] border border-emerald-300">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{isBn ? 'উপস্থিত' : 'Present'}</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Printable Signature Footer */}
          <div className="hidden print:flex justify-between items-end p-8 pt-16 text-xs text-slate-800">
            <div className="text-center">
              <div className="w-40 border-t border-slate-400 pt-1 font-semibold">{isBn ? 'কক্ষ প্রত্যবেক্ষকের স্বাক্ষর' : 'Invigilator Signature'}</div>
            </div>
            <div className="text-center">
              <div className="w-40 border-t border-slate-400 pt-1 font-semibold">{isBn ? 'হল সুপারের স্বাক্ষর' : 'Hall Super'}</div>
            </div>
            <div className="text-center">
              <div className="w-40 border-t border-slate-400 pt-1 font-semibold">{isBn ? 'প্রধান শিক্ষক / অধ্যক্ষ' : 'Headmaster'}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InternalExamineeAttendance;
