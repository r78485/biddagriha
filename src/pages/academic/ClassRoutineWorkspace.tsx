import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Clock,
  Download,
  Edit3,
  GraduationCap,
  Plus,
  Settings2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { ModulePageHeader } from '../../components/common/ModulePageHeader';
import { useAppStore } from '../../store/useAppStore';
import { ClassRoutineEntry, ClassRoutinePeriodSlot } from '../../types';
import { isClassMatch } from '../../utils/academicRelations';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { exportErpClassRoutinePdf } from '../../utils/classRoutinePdf';
import { generateId } from '../../utils/generateId';
import { toast } from '../../utils/toast';

const DAY_OPTIONS: Array<{ value: ClassRoutineEntry['dayOfWeek']; labelBn: string; labelEn: string }> = [
  { value: 'all', labelBn: 'সাপ্তাহিক মাস্টার রুটিন (সকল দিন)', labelEn: 'Master Routine (All Days)' },
  { value: 'saturday', labelBn: 'শনিবার', labelEn: 'Saturday' },
  { value: 'sunday', labelBn: 'রবিবার', labelEn: 'Sunday' },
  { value: 'monday', labelBn: 'সোমবার', labelEn: 'Monday' },
  { value: 'tuesday', labelBn: 'মঙ্গলবার', labelEn: 'Tuesday' },
  { value: 'wednesday', labelBn: 'বুধবার', labelEn: 'Wednesday' },
  { value: 'thursday', labelBn: 'বৃহস্পতিবার', labelEn: 'Thursday' },
];

export default function ClassRoutineWorkspace() {
  const {
    language,
    institution,
    staff,
    academicClasses,
    academicSections,
    academicSessions,
    curriculumMappings,
    classRoutineConfig,
    updateClassRoutineConfig,
    classRoutines,
    upsertClassRoutineEntry,
    deleteClassRoutineEntry,
  } = useAppStore();

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? toBengaliNumber(v) : String(v));

  const [viewMode, setViewMode] = useState<'master' | 'student_preview'>('master');
  const [selectedDay, setSelectedDay] = useState<ClassRoutineEntry['dayOfWeek']>('all');
  const [selectedSession, setSelectedSession] = useState<string>(
    classRoutineConfig?.academicYear ||
      academicSessions?.find((s) => s.isDefault)?.name ||
      '2026'
  );
  const [showSettings, setShowSettings] = useState(false);

  // Student-friendly preview selectors
  const [previewClassId, setPreviewClassId] = useState<string>(academicClasses?.[0]?.id || '');
  const [previewSectionId, setPreviewSectionId] = useState<string>('all');

  // Slot editor modal state
  const [editingCell, setEditingCell] = useState<{
    teacherId: string;
    teacherName: string;
    period: ClassRoutinePeriodSlot;
    existing?: ClassRoutineEntry;
  } | null>(null);
  const [slotClassId, setSlotClassId] = useState('');
  const [slotSectionId, setSlotSectionId] = useState('');
  const [slotSubjectId, setSlotSubjectId] = useState('');
  const [slotSubjectName, setSlotSubjectName] = useState('');
  const [slotRoomNo, setSlotRoomNo] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const teachingStaff = useMemo(
    () => (staff || []).filter((s) => s.staffType === 'teaching' && s.status !== 'retired'),
    [staff]
  );

  const sortedPeriods = useMemo(
    () => [...(classRoutineConfig?.periods || [])].sort((a, b) => a.order - b.order),
    [classRoutineConfig?.periods]
  );

  const beforeBreakPeriods = useMemo(
    () => sortedPeriods.filter((p) => p.order <= (classRoutineConfig?.breakAfterPeriodOrder ?? 5)),
    [sortedPeriods, classRoutineConfig?.breakAfterPeriodOrder]
  );

  const afterBreakPeriods = useMemo(
    () => sortedPeriods.filter((p) => p.order > (classRoutineConfig?.breakAfterPeriodOrder ?? 5)),
    [sortedPeriods, classRoutineConfig?.breakAfterPeriodOrder]
  );

  const activeEntries = useMemo(
    () =>
      (classRoutines || []).filter(
        (r) => r.academicYear === selectedSession && r.dayOfWeek === selectedDay
      ),
    [classRoutines, selectedSession, selectedDay]
  );

  const slotSubjectOptions = useMemo(() => {
    if (!slotClassId) return [];
    return (curriculumMappings || []).filter(
      (m) =>
        m.isActive !== false &&
        isClassMatch({ class: m.className, classId: m.classId }, slotClassId, academicClasses)
    );
  }, [slotClassId, curriculumMappings, academicClasses]);

  const conflictWarning = useMemo(() => {
    if (!editingCell || !slotClassId) return null;
    const conflict = activeEntries.find(
      (e) =>
        e.periodId === editingCell.period.id &&
        e.teacherId !== editingCell.teacherId &&
        e.classId === slotClassId &&
        (!slotSectionId || !e.sectionId || e.sectionId === slotSectionId)
    );
    if (!conflict) return null;
    const otherTeacher = (staff || []).find((s) => s.id === conflict.teacherId);
    return isBn
      ? `সতর্কতা: এই পিরিয়ডে ${otherTeacher?.nameBn || otherTeacher?.name || 'অন্য শিক্ষক'}-এর "${conflict.subjectNameBn}" ক্লাস নির্ধারিত আছে।`
      : `Conflict: ${otherTeacher?.name || 'Another teacher'} is already assigned "${conflict.subjectNameBn}" in this period.`;
  }, [editingCell, slotClassId, slotSectionId, activeEntries, staff, isBn]);

  const openSlotEditor = (teacherId: string, teacherName: string, period: ClassRoutinePeriodSlot) => {
    const existing = activeEntries.find(
      (e) => e.teacherId === teacherId && e.periodId === period.id
    );
    setEditingCell({ teacherId, teacherName, period, existing });
    setSlotClassId(existing?.classId || academicClasses?.[0]?.id || '');
    setSlotSectionId(existing?.sectionId || '');
    setSlotSubjectId(existing?.subjectId || '');
    setSlotSubjectName(existing?.subjectNameBn || '');
    setSlotRoomNo(existing?.roomNo || '');
  };

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell) return;
    if (!slotClassId || !slotSubjectName.trim()) {
      toast.error(isBn ? 'শ্রেণি এবং বিষয়ের নাম আবশ্যক।' : 'Class and Subject are required.');
      return;
    }

    const entry: ClassRoutineEntry = {
      id: editingCell.existing?.id || generateId('cr_'),
      academicYear: selectedSession,
      dayOfWeek: selectedDay,
      teacherId: editingCell.teacherId,
      periodId: editingCell.period.id,
      classId: slotClassId,
      sectionId: slotSectionId || undefined,
      subjectId: slotSubjectId || undefined,
      subjectNameBn: slotSubjectName.trim(),
      roomNo: slotRoomNo.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };

    upsertClassRoutineEntry(entry);
    toast.success(isBn ? 'ক্লাস রুটিন স্লট সংরক্ষিত হয়েছে!' : 'Routine slot saved!');
    setEditingCell(null);
  };

  const handleDeleteSlot = () => {
    if (!editingCell?.existing) return;
    deleteClassRoutineEntry(editingCell.existing.id);
    toast.success(isBn ? 'স্লট মুছে ফেলা হয়েছে।' : 'Slot cleared.');
    setEditingCell(null);
  };

  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    try {
      await exportErpClassRoutinePdf({
        institution,
        staff,
        classes: academicClasses,
        sections: academicSections,
        config: { ...classRoutineConfig, academicYear: selectedSession },
        entries: classRoutines,
        dayOfWeek: selectedDay,
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleUpdatePeriod = (periodId: string, patch: Partial<ClassRoutinePeriodSlot>) => {
    const nextPeriods = sortedPeriods.map((p) => (p.id === periodId ? { ...p, ...patch } : p));
    updateClassRoutineConfig({ periods: nextPeriods });
  };

  const handleAddPeriod = () => {
    const nextOrder = sortedPeriods.length + 1;
    const newSlot: ClassRoutinePeriodSlot = {
      id: `p${Date.now()}`,
      order: nextOrder,
      labelBn: `${toBengaliNumber(nextOrder)}ম`,
      labelEn: `${nextOrder}th`,
      startTime: '৩:০০',
      endTime: '৩:৪০',
    };
    updateClassRoutineConfig({ periods: [...sortedPeriods, newSlot] });
  };

  // Student-friendly class schedule for selected previewClassId
  const classScheduleRows = useMemo(() => {
    if (!previewClassId) return [];
    return sortedPeriods.map((period) => {
      const matched = activeEntries.filter(
        (e) =>
          e.classId === previewClassId &&
          e.periodId === period.id &&
          (previewSectionId === 'all' || !e.sectionId || e.sectionId === previewSectionId)
      );
      return {
        period,
        assignments: matched.map((m) => {
          const teacher = (staff || []).find((s) => s.id === m.teacherId);
          const sec = m.sectionId
            ? academicSections.find((s) => s.id === m.sectionId)
            : undefined;
          return {
            ...m,
            teacherName: teacher ? teacher.nameBn || teacher.name : 'শিক্ষক নির্ধারিত নয়',
            sectionName: sec ? sec.nameBn || sec.name : '',
          };
        }),
      };
    });
  }, [previewClassId, previewSectionId, sortedPeriods, activeEntries, staff, academicSections]);

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={isBn ? 'ক্লাস রুটিন ব্যবস্থাপনা' : 'Class Routine Management'}
        subtitle={
          isBn
            ? 'শিক্ষক ও পিরিয়ডভিত্তিক মাস্টার ক্লাস রুটিন তৈরি, শিক্ষার্থী ভিউ ও PDF প্রিন্ট'
            : 'Build teacher-period master routine, preview student view, and export official PDF'
        }
        icon={<CalendarDays className="w-4 h-4" />}
        breadcrumbs={[
          { label: isBn ? 'একাডেমিক' : 'Academic', to: '/academic' },
          { label: isBn ? 'ক্লাস রুটিন' : 'Class Routine' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>{isBn ? 'পিরিয়ড ও সময় সেটিংস' : 'Period Settings'}</span>
            </button>
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={handleExportPdf}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExportingPdf ? (isBn ? 'তৈরি হচ্ছে...' : 'Generating...') : (isBn ? 'রুটিন PDF' : 'Routine PDF')}</span>
            </button>
          </div>
        }
      />

      {/* Controls Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('master')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'master'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{isBn ? 'মাস্টার রুটিন (শিক্ষকভিত্তিক)' : 'Master Routine (Teachers)'}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('student_preview')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'student_preview'
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>{isBn ? 'শিক্ষার্থী ভিউ (শ্রেণি অনুযায়ী)' : 'Student View (By Class)'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSession}
            onChange={(e) => {
              setSelectedSession(e.target.value);
              updateClassRoutineConfig({ academicYear: e.target.value });
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
          >
            {(academicSessions || []).map((s) => (
              <option key={s.id} value={s.name}>
                {isBn ? s.nameBn || s.name : s.name}
              </option>
            ))}
          </select>
          <select
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value as ClassRoutineEntry['dayOfWeek'])}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
          >
            {DAY_OPTIONS.map((d) => (
              <option key={d.value} value={d.value}>
                {isBn ? d.labelBn : d.labelEn}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Period & Timing Config Panel */}
      {showSettings && (
        <div className="bg-white rounded-xl border border-indigo-200 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-indigo-600" />
              <span>{isBn ? 'ক্লাস রুটিন শিরোনাম, পিরিয়ড ও বিরতির সময়সূচি' : 'Routine Title, Periods & Break Configuration'}</span>
            </h2>
            <button
              type="button"
              onClick={handleAddPeriod}
              className="px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBn ? 'নতুন পিরিয়ড' : 'Add Period'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                {isBn ? 'রুটিনের শিরোনাম (পিডিএফ-এ প্রদর্শিত হবে)' : 'Routine Heading'}
              </label>
              <input
                type="text"
                value={classRoutineConfig?.titleBn || ''}
                onChange={(e) => updateClassRoutineConfig({ titleBn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {isBn ? 'বিরতি কোন পিরিয়ডের পরে?' : 'Break After Period #'}
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={Math.max(sortedPeriods.length - 1, 1)}
                  value={classRoutineConfig?.breakAfterPeriodOrder ?? 5}
                  onChange={(e) =>
                    updateClassRoutineConfig({ breakAfterPeriodOrder: Number(e.target.value) || 5 })
                  }
                  className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
                <input
                  type="text"
                  value={classRoutineConfig?.breakTimeBn || ''}
                  onChange={(e) => updateClassRoutineConfig({ breakTimeBn: e.target.value })}
                  placeholder="১২:৫০-১:২০"
                  className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {sortedPeriods.map((p) => (
              <div key={p.id} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={p.labelBn}
                    onChange={(e) => handleUpdatePeriod(p.id, { labelBn: e.target.value })}
                    className="w-20 font-bold rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                  <span className="text-[10px] text-slate-500">#{fmt(p.order)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={p.startTime}
                    onChange={(e) => handleUpdatePeriod(p.id, { startTime: e.target.value })}
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                  <span>-</span>
                  <input
                    type="text"
                    value={p.endTime}
                    onChange={(e) => handleUpdatePeriod(p.id, { endTime: e.target.value })}
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 1: MASTER TEACHER × PERIOD MATRIX */}
      {viewMode === 'master' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="p-4 border-b border-slate-200 text-center bg-gradient-to-b from-emerald-50/50 to-white">
            <h2 className="text-base sm:text-lg font-extrabold text-emerald-900">
              {institution?.nameBn || institution?.name || 'শিক্ষা প্রতিষ্ঠান'}
            </h2>
            <p className="text-xs font-bold text-slate-700 mt-0.5">
              {classRoutineConfig?.titleBn}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {isBn
                ? 'যেকোনো ঘরে ক্লিক করে শ্রেণি ও বিষয় নির্ধারণ বা পরিবর্তন করুন।'
                : 'Click any cell to assign or edit class and subject.'}
            </p>
          </div>

          {teachingStaff.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {isBn
                ? 'ডাটাবেজে কোনো সক্রিয় শিক্ষক পাওয়া যায়নি। প্রথমে মানবসম্পদ (HR) থেকে শিক্ষক যুক্ত করুন।'
                : 'No active teaching staff found. Add teachers in HR first.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-[920px] w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-emerald-50 text-emerald-900">
                    <th className="border border-slate-200 px-2 py-2.5 w-12 text-center font-bold">
                      {isBn ? 'ক্রম' : 'SL'}
                    </th>
                    <th className="border border-slate-200 px-3 py-2.5 w-44 text-left font-bold sticky left-0 bg-emerald-50 z-10">
                      {isBn ? 'শিক্ষকগণের নাম' : 'Teacher Name'}
                    </th>
                    {beforeBreakPeriods.map((p) => (
                      <th key={p.id} className="border border-slate-200 px-2 py-2 text-center">
                        <div className="font-bold">{p.labelBn}</div>
                        <div className="text-[10px] font-medium text-emerald-700">
                          {fmt(p.startTime)}-{fmt(p.endTime)}
                        </div>
                      </th>
                    ))}
                    <th className="border border-slate-200 px-1.5 py-2 w-10 bg-amber-100 text-amber-900 text-center font-bold">
                      {classRoutineConfig?.breakLabelBn || 'বিরতি'}
                    </th>
                    {afterBreakPeriods.map((p) => (
                      <th key={p.id} className="border border-slate-200 px-2 py-2 text-center">
                        <div className="font-bold">{p.labelBn}</div>
                        <div className="text-[10px] font-medium text-emerald-700">
                          {fmt(p.startTime)}-{fmt(p.endTime)}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {teachingStaff.map((teacher, idx) => {
                    const teacherName = teacher.nameBn || teacher.name;
                    const renderCell = (p: ClassRoutinePeriodSlot) => {
                      const entry = activeEntries.find(
                        (e) => e.teacherId === teacher.id && e.periodId === p.id
                      );
                      const cls = entry
                        ? academicClasses.find((c) => c.id === entry.classId)
                        : undefined;
                      const sec = entry?.sectionId
                        ? academicSections.find((s) => s.id === entry.sectionId)
                        : undefined;

                      return (
                        <td
                          key={p.id}
                          onClick={() => openSlotEditor(teacher.id, teacherName, p)}
                          className="border border-slate-200 px-2 py-2.5 text-center cursor-pointer hover:bg-indigo-50/70 transition-colors group relative"
                        >
                          {entry ? (
                            <div>
                              <div className="font-bold text-slate-900 leading-snug">
                                {entry.subjectNameBn}
                              </div>
                              <div className="text-[10.5px] text-slate-500 mt-0.5">
                                {cls ? cls.nameBn || cls.name : ''}
                                {sec ? ` (${sec.nameBn || sec.name})` : ''}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-300 group-hover:text-indigo-500 font-semibold">
                              —
                            </span>
                          )}
                          <Edit3 className="w-3 h-3 text-indigo-500 opacity-0 group-hover:opacity-100 absolute top-1 right-1" />
                        </td>
                      );
                    };

                    return (
                      <tr key={teacher.id} className={idx % 2 === 1 ? 'bg-slate-50/50' : 'bg-white'}>
                        <td className="border border-slate-200 px-2 py-2.5 text-center font-semibold text-slate-600">
                          {fmt(idx + 1)}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 font-bold text-slate-900 sticky left-0 bg-inherit z-10">
                          {teacherName}
                        </td>
                        {beforeBreakPeriods.map(renderCell)}
                        {idx === 0 && (
                          <td
                            rowSpan={teachingStaff.length}
                            className="border border-slate-200 bg-amber-50 text-amber-800 text-center align-middle px-1"
                          >
                            <div
                              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                              className="mx-auto font-bold text-[11px] whitespace-nowrap"
                            >
                              {classRoutineConfig?.breakLabelBn} {fmt(classRoutineConfig?.breakTimeBn || '')}
                            </div>
                          </td>
                        )}
                        {afterBreakPeriods.map(renderCell)}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: STUDENT-FRIENDLY CLASS VIEW */}
      {viewMode === 'student_preview' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {isBn ? 'শিক্ষার্থীর জন্য সহজ ক্লাস রুটিন প্রিভিউ' : 'Student-Friendly Class Routine Preview'}
              </h2>
              <p className="text-xs text-slate-500">
                {isBn
                  ? 'ওয়েবসাইটে শিক্ষার্থীরা এইভাবে নিজ নিজ শ্রেণি নির্বাচন করে রুটিন দেখতে পারবে।'
                  : 'Students on the website can pick their class and view periods cleanly.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {academicClasses.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setPreviewClassId(c.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    previewClassId === c.id
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {isBn ? c.nameBn || c.name : c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {classScheduleRows.map(({ period, assignments }) => (
              <React.Fragment key={period.id}>
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 text-xs font-extrabold">
                      {period.labelBn} {isBn ? 'পিরিয়ড' : 'Period'}
                    </span>
                    <span className="text-xs font-mono text-slate-600">
                      {fmt(period.startTime)} - {fmt(period.endTime)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {assignments.length === 0 ? (
                      <span className="text-xs text-slate-400">
                        {isBn ? 'কোনো ক্লাস নির্ধারিত নেই' : 'No class scheduled'}
                      </span>
                    ) : (
                      assignments.map((a) => (
                        <div
                          key={a.id}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs"
                        >
                          <strong className="text-slate-900">{a.subjectNameBn}</strong>
                          <span className="text-slate-500"> • {a.teacherName}</span>
                          {a.sectionName && (
                            <span className="text-indigo-600 font-semibold"> ({a.sectionName})</span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
                {period.order === (classRoutineConfig?.breakAfterPeriodOrder ?? 5) && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-center text-xs font-bold text-amber-900">
                    ☕ {classRoutineConfig?.breakLabelBn || 'বিরতি'} ({fmt(classRoutineConfig?.breakTimeBn || '')})
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

      {/* SLOT ASSIGNMENT MODAL */}
      {editingCell && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSlot}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {editingCell.teacherName} — {editingCell.period.labelBn} {isBn ? 'পিরিয়ড' : 'Period'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {fmt(editingCell.period.startTime)} - {fmt(editingCell.period.endTime)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {conflictWarning && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>{conflictWarning}</span>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {isBn ? 'শ্রেণি *' : 'Class *'}
                  </label>
                  <select
                    value={slotClassId}
                    onChange={(e) => {
                      setSlotClassId(e.target.value);
                      setSlotSubjectId('');
                    }}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                    required
                  >
                    <option value="">{isBn ? '-- শ্রেণি --' : '-- Class --'}</option>
                    {academicClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isBn ? c.nameBn || c.name : c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {isBn ? 'শাখা (ঐচ্ছিক)' : 'Section'}
                  </label>
                  <select
                    value={slotSectionId}
                    onChange={(e) => setSlotSectionId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                  >
                    <option value="">{isBn ? 'সকল শাখা' : 'All'}</option>
                    {academicSections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isBn ? s.nameBn || s.name : s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {isBn ? 'কারিকুলাম থেকে বিষয় নির্বাচন' : 'Pick Subject from Curriculum'}
                </label>
                <select
                  value={slotSubjectId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSlotSubjectId(id);
                    const found = slotSubjectOptions.find((m) => m.id === id);
                    if (found) {
                      setSlotSubjectName(found.shortNameBn || found.nameBn || found.name);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                >
                  <option value="">{isBn ? '-- তালিকা থেকে বাছাই করুন --' : '-- Select Subject --'}</option>
                  {slotSubjectOptions.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nameBn || m.name} ({m.subjectCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {isBn ? 'বিষয়ের প্রদর্শন নাম * (রুটিনে যেমন দেখাবে)' : 'Display Subject Name *'}
                </label>
                <input
                  type="text"
                  value={slotSubjectName}
                  onChange={(e) => setSlotSubjectName(e.target.value)}
                  placeholder="যেমন: ইংরেজি ১ম / সমাজ/ আই.সি.টি"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {isBn ? 'কক্ষ নম্বর (ঐচ্ছিক)' : 'Room No (Optional)'}
                </label>
                <input
                  type="text"
                  value={slotRoomNo}
                  onChange={(e) => setSlotRoomNo(e.target.value)}
                  placeholder="যেমন: ১০২"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              {editingCell.existing ? (
                <button
                  type="button"
                  onClick={handleDeleteSlot}
                  className="px-3 py-2 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isBn ? 'মুছুন' : 'Remove'}</span>
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCell(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  {isBn ? 'সংরক্ষণ করুন' : 'Save Slot'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
