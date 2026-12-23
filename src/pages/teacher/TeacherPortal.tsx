import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  Download,
  FileSpreadsheet,
  GraduationCap,
  MapPin,
  Phone,
  Printer,
  Shield,
  UserCheck,
  UserCircle,
} from 'lucide-react';
import { ModulePageHeader } from '../../components/common/ModulePageHeader';
import { SyllabusManager } from '../../components/curriculum/SyllabusManager';
import { StudentFeeCollectionWorkspace } from '../../components/finance/StudentFeeCollectionWorkspace';
import { ExamHome } from '../exam/ExamHome';
import { ExamResults } from '../exam/ExamResults';
import { db } from '../../db/database';
import { markAttendance } from '../../services/hrService';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { exportTeacherProfilePdf } from '../../utils/teacherProfilePdf';
import { toast } from '../../utils/toast';

type TeacherPanelTab =
  | 'profile_routine'
  | 'syllabus'
  | 'marks'
  | 'exam_hub'
  | 'fees';

export default function TeacherPortal() {
  const {
    language,
    institution,
    staff,
    academicClasses,
    academicSections,
    classRoutineConfig,
    classRoutines,
  } = useAppStore();
  const { currentUser, activeRole } = useAuthStore();

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? toBengaliNumber(v) : String(v));

  const teachingStaff = useMemo(
    () => (staff || []).filter((s) => s.staffType === 'teaching' && s.status !== 'retired'),
    [staff]
  );

  const linkedTeacher = useMemo(() => {
    if (currentUser?.staffId) {
      const byId = (staff || []).find(
        (s) => s.id === currentUser.staffId || s.customStaffId === currentUser.staffId
      );
      if (byId) return byId;
    }
    if (currentUser?.username) {
      const byUsername = (staff || []).find(
        (s) =>
          (s.customStaffId && s.customStaffId.toLowerCase() === currentUser.username.toLowerCase()) ||
          (s.pdsId && s.pdsId.toLowerCase() === currentUser.username.toLowerCase())
      );
      if (byUsername) return byUsername;
    }
    return undefined;
  }, [currentUser, staff]);

  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const activeTeacher = useMemo(() => {
    if (linkedTeacher) return linkedTeacher;
    if (selectedTeacherId) {
      return teachingStaff.find((t) => t.id === selectedTeacherId);
    }
    return teachingStaff[0];
  }, [linkedTeacher, selectedTeacherId, teachingStaff]);

  const [activeTab, setActiveTab] = useState<TeacherPanelTab>('profile_routine');
  const [isMarkingFirstPeriod, setIsMarkingFirstPeriod] = useState(false);
  const [isExportingProfilePdf, setIsExportingProfilePdf] = useState(false);

  const todayIso = new Date().toISOString().split('T')[0];
  const todayStaffAttendance =
    useLiveQuery(() => db.staffAttendance.where('date').equals(todayIso).toArray(), [todayIso]) ||
    [];

  const teacherAttendanceRecord = useMemo(() => {
    if (!activeTeacher) return undefined;
    return todayStaffAttendance.find((r) => r.staffId === activeTeacher.id);
  }, [activeTeacher, todayStaffAttendance]);

  const sortedPeriods = useMemo(
    () => [...(classRoutineConfig?.periods || [])].sort((a, b) => a.order - b.order),
    [classRoutineConfig?.periods]
  );

  const teacherRoutineSlots = useMemo(() => {
    if (!activeTeacher) return [];
    const targetYear = classRoutineConfig?.academicYear;
    const myEntries = (classRoutines || []).filter(
      (r) =>
        r.teacherId === activeTeacher.id &&
        (!targetYear || r.academicYear === targetYear) &&
        (r.dayOfWeek === 'all' || !r.dayOfWeek)
    );
    return sortedPeriods.map((period) => {
      const entry = myEntries.find((e) => e.periodId === period.id);
      const cls = entry ? academicClasses.find((c) => c.id === entry.classId) : undefined;
      const sec = entry?.sectionId
        ? academicSections.find((s) => s.id === entry.sectionId)
        : undefined;
      return {
        period,
        entry,
        className: cls ? (isBn ? cls.nameBn || cls.name : cls.name) : '',
        sectionName: sec ? (isBn ? sec.nameBn || sec.name : sec.name) : '',
      };
    });
  }, [
    activeTeacher,
    classRoutines,
    classRoutineConfig?.academicYear,
    sortedPeriods,
    academicClasses,
    academicSections,
    isBn,
  ]);

  const firstPeriodSlot =
    teacherRoutineSlots.find((s) => s.period.order === 1) || teacherRoutineSlots[0];

  const handleFirstPeriodAttendance = async () => {
    if (!activeTeacher) {
      toast.error(isBn ? 'শিক্ষক প্রোফাইল পাওয়া যায়নি।' : 'Teacher profile not found.');
      return;
    }
    setIsMarkingFirstPeriod(true);
    try {
      const now = new Date();
      const inTime = now.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      const periodNote = firstPeriodSlot?.entry
        ? `১ম পিরিয়ড: ${firstPeriodSlot.entry.subjectNameBn} (${firstPeriodSlot.className})`
        : '১ম পিরিয়ড শিক্ষক লগইন হাজিরা';

      await markAttendance(
        activeTeacher.id,
        todayIso,
        'present',
        inTime,
        '',
        'manual',
        currentUser?.username || activeTeacher.name,
        periodNote
      );
      toast.success(
        isBn
          ? `১ম পিরিয়ড হিসেবে ${activeTeacher.nameBn || activeTeacher.name}-এর আজকের হাজিরা সংরক্ষিত হয়েছে (${inTime})!`
          : `1st-period attendance recorded for ${activeTeacher.name} at ${inTime}!`
      );
    } catch (err: any) {
      toast.error(err?.message || (isBn ? 'হাজিরা সংরক্ষণ করা যায়নি।' : 'Failed to record attendance.'));
    } finally {
      setIsMarkingFirstPeriod(false);
    }
  };

  const handleExportProfilePdf = async () => {
    if (!activeTeacher) return;
    setIsExportingProfilePdf(true);
    try {
      await exportTeacherProfilePdf({
        teacher: activeTeacher,
        institution,
        allStaff: staff,
        routineConfig: classRoutineConfig,
        routines: classRoutines,
        classes: academicClasses,
        sections: academicSections,
      });
    } finally {
      setIsExportingProfilePdf(false);
    }
  };

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={isBn ? 'শিক্ষক প্যানেল ও কার্যক্রম' : 'Teacher Panel'}
        subtitle={
          isBn
            ? 'নিজস্ব প্রোফাইল ও প্রিন্ট/PDF, ১ম পিরিয়ড হাজিরা, সিলেবাস, নম্বর ও মার্কশিট, পরীক্ষা ব্যবস্থাপনা, ফি আদায় এবং বাল্ক এসএমএস'
            : 'Profile & PDF, 1st-period attendance, syllabus, subject marksheets, exam management, fee collection & bulk SMS'
        }
        icon={<UserCircle className="w-4 h-4" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!linkedTeacher && activeRole === 'teacher' && teachingStaff.length > 0 && (
              <select
                value={activeTeacher?.id || ''}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
              >
                {teachingStaff.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nameBn || t.name}
                  </option>
                ))}
              </select>
            )}
            <Link
              to="/students/attendance"
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>{isBn ? 'শিক্ষার্থী হাজিরা (কার্ড/ফিঙ্গারপ্রিন্ট)' : 'Student Attendance'}</span>
            </Link>
          </div>
        }
        tabs={
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('profile_routine')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'profile_routine'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <UserCircle className="w-3.5 h-3.5" />
              <span>{isBn ? 'প্রোফাইল, রুটিন ও ১ম পিরিয়ড' : 'Profile & Routine'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('syllabus')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'syllabus'
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{isBn ? 'সিলেবাস তৈরি' : 'Syllabus'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('marks')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'marks'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isBn ? 'নম্বর ও মার্কশিট' : 'Marks & Marksheet'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('exam_hub')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'exam_hub'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>{isBn ? 'পরীক্ষা ও রুটিন হাজিরা' : 'Exam Management'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('fees')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'fees'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>{isBn ? 'ফি আদায়' : 'Fee Collection'}</span>
            </button>
          </div>
        }
      />

      {activeTab === 'profile_routine' && (
        !activeTeacher ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
            {isBn
              ? 'এই অ্যাকাউন্টের সাথে কোনো শিক্ষক প্রোফাইল লিংক করা নেই। অ্যাডমিনকে সিস্টেম অ্যাডমিন -> ইউজার অ্যাকাউন্ট থেকে শিক্ষক প্রোফাইল সংযুক্ত করতে বলুন।'
              : 'No teacher profile linked to this login account.'}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Top Row: Profile Summary + 1st Period Attendance */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
                    {activeTeacher.photo ? (
                      <img
                        src={activeTeacher.photo}
                        alt={activeTeacher.nameBn || activeTeacher.name}
                        className="w-20 h-20 rounded-2xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-2xl bg-indigo-50 text-indigo-700 font-black text-2xl flex items-center justify-center border border-indigo-200 shrink-0">
                        {(activeTeacher.nameBn || activeTeacher.name || 'T').charAt(0)}
                      </div>
                    )}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                          {activeTeacher.customStaffId || activeTeacher.id}
                        </span>
                        {activeTeacher.pdsId && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-mono font-semibold">
                            PDS: {activeTeacher.pdsId}
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        {activeTeacher.nameBn || activeTeacher.name}
                      </h2>
                      <p className="text-xs font-semibold text-slate-600">
                        {activeTeacher.designationBn || activeTeacher.designation}
                        {activeTeacher.subject ? ` • ${activeTeacher.subject}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 print:hidden shrink-0">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{isBn ? 'প্রোফাইল প্রিন্ট' : 'Print'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isExportingProfilePdf}
                      onClick={handleExportProfilePdf}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isExportingProfilePdf ? (isBn ? 'তৈরি হচ্ছে...' : 'Exporting...') : (isBn ? 'প্রোফাইল PDF' : 'Profile PDF')}</span>
                    </button>
                  </div>
                </div>

                {/* Detailed Profile Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-3 border-t border-slate-100 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50">
                    <span className="text-[10px] text-slate-400 block">{isBn ? 'মোবাইল নম্বর' : 'Mobile'}</span>
                    <span className="font-semibold text-slate-800 inline-flex items-center gap-1">
                      <Phone className="w-3 h-3 text-emerald-600" />
                      {activeTeacher.mobile || activeTeacher.contact || '—'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50">
                    <span className="text-[10px] text-slate-400 block">{isBn ? 'জাতীয় পরিচয়পত্র (NID)' : 'NID'}</span>
                    <span className="font-mono font-semibold text-slate-800 inline-flex items-center gap-1">
                      <Shield className="w-3 h-3 text-indigo-600" />
                      {activeTeacher.nid || '—'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50">
                    <span className="text-[10px] text-slate-400 block">{isBn ? 'যোগদানের তারিখ' : 'Joining Date'}</span>
                    <span className="font-semibold text-slate-800">
                      {activeTeacher.joiningDate ? fmt(activeTeacher.joiningDate) : '—'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50">
                    <span className="text-[10px] text-slate-400 block">{isBn ? 'পিতার নাম' : 'Father'}</span>
                    <span className="font-semibold text-slate-800">{activeTeacher.fatherName || '—'}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50">
                    <span className="text-[10px] text-slate-400 block">{isBn ? 'মাতার নাম' : 'Mother'}</span>
                    <span className="font-semibold text-slate-800">{activeTeacher.motherName || '—'}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50">
                    <span className="text-[10px] text-slate-400 block">{isBn ? 'বর্তমান ঠিকানা' : 'Address'}</span>
                    <span className="font-semibold text-slate-800 inline-flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                      {[
                        activeTeacher.presentVillage || activeTeacher.village,
                        activeTeacher.presentUpazila || activeTeacher.upazila,
                        activeTeacher.presentDistrict || activeTeacher.district,
                      ]
                        .filter(Boolean)
                        .join(', ') || '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* 1st-Period Teacher Attendance Card */}
              <div className="lg:col-span-5 bg-gradient-to-br from-emerald-50 to-teal-50/60 rounded-2xl border border-emerald-200 p-5 flex flex-col justify-between gap-3 print:hidden">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-emerald-700" />
                      <span>{isBn ? '১ম পিরিয়ড শিক্ষক হাজিরা' : '1st-Period Teacher Attendance'}</span>
                    </h3>
                    <span className="text-[11px] font-mono font-semibold text-emerald-800">
                      {fmt(todayIso)}
                    </span>
                  </div>

                  {firstPeriodSlot?.entry ? (
                    <p className="text-xs text-emerald-900 mt-2">
                      {isBn ? 'আজকের ১ম পিরিয়ড:' : '1st Period:'}{' '}
                      <strong>{firstPeriodSlot.entry.subjectNameBn}</strong> ({firstPeriodSlot.className}
                      {firstPeriodSlot.sectionName ? ` - ${firstPeriodSlot.sectionName}` : ''}) •{' '}
                      {fmt(firstPeriodSlot.period.startTime)}
                    </p>
                  ) : (
                    <p className="text-xs text-emerald-800/80 mt-2">
                      {isBn
                        ? 'দিনের ১ম পিরিয়ড হিসেবে আপনার উপস্থিতি নিবন্ধন করুন।'
                        : 'Record your daily attendance as 1st-period check-in.'}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {teacherAttendanceRecord ? (
                    <div className="flex-1 px-3 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        {isBn
                          ? `হাজিরা সম্পন্ন (${teacherAttendanceRecord.inTime || 'উপস্থিত'})`
                          : `Checked In (${teacherAttendanceRecord.inTime || 'Present'})`}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isMarkingFirstPeriod}
                      onClick={handleFirstPeriodAttendance}
                      className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>
                        {isMarkingFirstPeriod
                          ? isBn
                            ? 'সংরক্ষণ হচ্ছে...'
                            : 'Saving...'
                          : isBn
                          ? '১ম পিরিয়ড হাজিরা জমা দিন'
                          : 'Mark 1st-Period Present'}
                      </span>
                    </button>
                  )}

                  <Link
                    to="/students/attendance"
                    className="px-3.5 py-2.5 rounded-xl bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    <span>{isBn ? 'শিক্ষার্থী হাজিরা' : 'Student Attendance'}</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Teacher's Personal Period-by-Period Class Routine */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-indigo-600" />
                    <span>{isBn ? 'আমার ক্লাস রুটিন (কোন পিরিয়ডে কোন বিষয় ও শ্রেণি)' : 'My Class Routine & Assigned Periods'}</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {classRoutineConfig?.titleBn}
                  </p>
                </div>
              </div>

              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {teacherRoutineSlots.map(({ period, entry, className, sectionName }) => (
                  <div
                    key={period.id}
                    className={`p-3.5 rounded-xl border transition-all ${
                      entry
                        ? period.order === 1
                          ? 'bg-emerald-50/70 border-emerald-300'
                          : 'bg-indigo-50/50 border-indigo-200'
                        : 'bg-slate-50/60 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-extrabold ${
                          entry
                            ? period.order === 1
                              ? 'bg-emerald-600 text-white'
                              : 'bg-indigo-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {period.labelBn} {isBn ? 'পিরিয়ড' : 'Period'}
                      </span>
                      <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {fmt(period.startTime)}-{fmt(period.endTime)}
                      </span>
                    </div>

                    {entry ? (
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {entry.subjectNameBn}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5 flex items-center gap-1">
                          <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
                          <span>
                            {className}
                            {sectionName ? ` (${sectionName})` : ''}
                          </span>
                          {entry.roomNo && (
                            <span className="text-slate-400"> • কক্ষ {fmt(entry.roomNo)}</span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 py-1">
                        {isBn ? 'অবসর পিরিয়ড' : 'Free Period'}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      )}

      {activeTab === 'syllabus' && <SyllabusManager lockedTeacherId={linkedTeacher?.id} />}

      {activeTab === 'marks' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <ExamResults hideTopHeader={true} markEntryOnly={true} />
        </div>
      )}

      {activeTab === 'exam_hub' && <ExamHome activitiesOnly={true} />}

      {activeTab === 'fees' && <StudentFeeCollectionWorkspace />}
    </div>
  );
}
