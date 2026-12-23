import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Flag,
  CheckCircle2,
  ShieldCheck,
  Calendar,
  Users,
  Megaphone,
  Edit3,
  RotateCcw,
  Save,
  X,
  FileDown,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { ccaService, HydratedDailyAssemblyLog } from '../../services/ccaService';
import { toBengaliNumber } from '../../utils/numberUtils';
import { generateDailyAssemblyLogBookPdf } from '../../utils/ccaPdfGenerator';
import { CcaStudentSearchSelect } from './CcaStudentSearchSelect';

interface DailyAssemblyWorkspaceProps {
  selectedSessionId: string;
}

export const DailyAssemblyWorkspace: React.FC<DailyAssemblyWorkspaceProps> = ({
  selectedSessionId,
}) => {
  const {
    institution,
    academicSessions,
    staff,
    students,
    academicClasses: classes,
    academicSections: sections,
  } = useAppStore();
  const { currentUser } = useAuthStore();

  const [logs, setLogs] = useState<HydratedDailyAssemblyLog[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Form fields for rapid daily entry
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [date, setDate] = useState<string>(todayIso);
  const [conductorTeacherId, setConductorTeacherId] = useState<string>('');
  const [ptInstructorTeacherId, setPtInstructorTeacherId] = useState<string>('');
  const [studentClassFilterId, setStudentClassFilterId] = useState<string>('');
  const [scriptureReaderStudentId, setScriptureReaderStudentId] = useState<string>('');
  const [oathReaderStudentId, setOathReaderStudentId] = useState<string>('');
  const [totalPresentStudents, setTotalPresentStudents] = useState<string>('');
  const [specialAnnouncement, setSpecialAnnouncement] = useState<string>('');

  const showMessage = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const loadLogs = useCallback(async () => {
    if (!selectedSessionId) return;
    try {
      const list = await ccaService.getDailyAssemblyLogsHydrated(selectedSessionId);
      setLogs(list);
    } catch (err: any) {
      showMessage('error', err?.message || 'প্রাত্যহিক সমাবেশ রেজিস্টার লোড করতে ত্রুটি হয়েছে।');
    }
  }, [selectedSessionId]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // Default conductor & PT teacher if not set
  useEffect(() => {
    if (!conductorTeacherId && staff.length > 0) {
      setConductorTeacherId(staff[0].id);
    }
    if (!ptInstructorTeacherId && staff.length > 0) {
      setPtInstructorTeacherId(staff[0].id);
    }
  }, [staff, conductorTeacherId, ptInstructorTeacherId]);

  const filteredStudents = useMemo(() => {
    return students.filter((st) => {
      if (st.status && st.status !== 'active') return false;
      if (studentClassFilterId && st.classId !== studentClassFilterId) return false;
      return true;
    });
  }, [students, studentClassFilterId]);

  const resetForm = () => {
    setEditingId(undefined);
    setDate(todayIso);
    setConductorTeacherId(staff[0]?.id || '');
    setPtInstructorTeacherId(staff[0]?.id || '');
    setScriptureReaderStudentId('');
    setOathReaderStudentId('');
    setTotalPresentStudents('');
    setSpecialAnnouncement('');
  };

  const handleSelectLogForEdit = (log: HydratedDailyAssemblyLog) => {
    if (log.headmasterVerified) {
      showMessage(
        'error',
        'প্রধান শিক্ষক কর্তৃক প্রত্যয়নকৃত সমাবেশ রেকর্ড সংশোধন করা যাবে না।'
      );
      return;
    }
    setEditingId(log.id);
    setDate(log.date);
    setConductorTeacherId(log.conductorTeacherId);
    setPtInstructorTeacherId(log.ptInstructorTeacherId || '');
    setScriptureReaderStudentId(log.scriptureReaderStudentId || '');
    setOathReaderStudentId(log.oathReaderStudentId || '');
    setTotalPresentStudents(String(log.totalPresentStudents));
    setSpecialAnnouncement(log.specialAnnouncement || '');
  };

  const handleSaveAssemblyLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSessionId) {
      showMessage('error', 'সক্রিয় শিক্ষাবর্ষ নির্বাচন করুন।');
      return;
    }
    if (!conductorTeacherId) {
      showMessage('error', 'সমাবেশ পরিচালনাকারী শিক্ষক নির্বাচন করুন।');
      return;
    }
    if (!scriptureReaderStudentId) {
      showMessage('error', 'পবিত্র ধর্মগ্রন্থ পাঠকারী শিক্ষার্থী নির্বাচন করুন।');
      return;
    }
    if (!oathReaderStudentId) {
      showMessage('error', 'শপথ বাক্য পাঠকারী শিক্ষার্থী নির্বাচন করুন।');
      return;
    }
    if (!ptInstructorTeacherId) {
      showMessage('error', 'পিটি (শারীরিক কসরত) শিক্ষক নির্বাচন করুন।');
      return;
    }
    const presentCount = Number(totalPresentStudents || '0');
    if (Number.isNaN(presentCount) || presentCount < 0) {
      showMessage('error', 'উপস্থিত শিক্ষার্থীর সঠিক সংখ্যা লিখুন।');
      return;
    }

    try {
      await ccaService.saveDailyAssemblyLog({
        id: editingId,
        sessionId: selectedSessionId,
        date,
        conductorTeacherId,
        scriptureReaderStudentId,
        oathReaderStudentId,
        ptInstructorTeacherId,
        totalPresentStudents: presentCount,
        specialAnnouncement: specialAnnouncement.trim() || undefined,
      });

      await loadLogs();
      showMessage(
        'success',
        editingId
          ? 'প্রাত্যহিক সমাবেশের তথ্য সংশোধন করা হয়েছে।'
          : 'প্রাত্যহিক সমাবেশের তথ্য রেজিস্টারে সংরক্ষিত হয়েছে।'
      );
      resetForm();
    } catch (err: any) {
      showMessage('error', err?.message || 'সমাবেশের তথ্য সংরক্ষণে ত্রুটি হয়েছে।');
    }
  };

  const handleVerifyLog = async (logId: string) => {
    try {
      const headTeacher =
        staff.find(
          (s) =>
            s.designation === 'Head Teacher' ||
            s.designationBn === 'প্রধান শিক্ষক' ||
            s.designation?.toLowerCase().includes('principal')
        ) || staff[0];

      await ccaService.verifyDailyAssemblyLog(
        logId,
        headTeacher?.id,
        currentUser?.id
      );
      await loadLogs();
      if (editingId === logId) {
        resetForm();
      }
      showMessage('success', 'প্রাত্যহিক সমাবেশ রেকর্ড প্রধান শিক্ষক কর্তৃক প্রত্যয়ন করা হয়েছে।');
    } catch (err: any) {
      showMessage('error', err?.message || 'প্রত্যয়ন করতে ত্রুটি হয়েছে।');
    }
  };

  const getClassNameBn = (classId?: string) => {
    if (!classId) return '';
    const cls = classes.find((c) => c.id === classId);
    return cls?.nameBn || cls?.name || classId;
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50/70 p-3">
      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`mb-2.5 px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between border shrink-0 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0 lg:overflow-hidden">
        {/* Left Panel: Rapid Daily Assembly Entry & Correction Form */}
        <form
          onSubmit={handleSaveAssemblyLog}
          className="lg:col-span-5 bg-white rounded-xl border border-slate-200 flex flex-col min-h-0 shadow-2xs"
        >
          <div className="p-3 border-b border-slate-100 flex items-center justify-between shrink-0">
            <div>
              <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Flag className="w-4 h-4 text-emerald-600" />
                <span>
                  {editingId
                    ? 'প্রাত্যহিক সমাবেশ তথ্য সংশোধন'
                    : 'প্রাত্যহিক সমাবেশ দ্রুত এন্ট্রি ফরম'}
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                জাতীয় সংগীত, শপথ বাক্য পাঠ, ধর্মগ্রন্থ পাঠ ও পিটি নিবন্ধন
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>নতুন এন্ট্রি</span>
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-0">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  সমাবেশের তারিখ *
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  উপস্থিত শিক্ষার্থী সংখ্যা *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={totalPresentStudents}
                  onChange={(e) => setTotalPresentStudents(e.target.value)}
                  placeholder="যেমন: ৪৫০"
                  className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  সমাবেশ পরিচালনাকারী শিক্ষক *
                </label>
                <select
                  required
                  value={conductorTeacherId}
                  onChange={(e) => setConductorTeacherId(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                >
                  <option value="">— শিক্ষক নির্বাচন করুন —</option>
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.nameBn || st.name} ({st.designationBn || st.designation})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  পিটি (PT) ও কুচকাওয়াজ প্রশিক্ষক *
                </label>
                <select
                  required
                  value={ptInstructorTeacherId}
                  onChange={(e) => setPtInstructorTeacherId(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                >
                  <option value="">— পিটি শিক্ষক নির্বাচন করুন —</option>
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.nameBn || st.name} ({st.designationBn || st.designation})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Student Reader Selection with Class Filter */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  ধর্মগ্রন্থ ও শপথ বাক্য পাঠকারী শিক্ষার্থী
                </span>
                <select
                  value={studentClassFilterId}
                  onChange={(e) => setStudentClassFilterId(e.target.value)}
                  className="text-[11px] border border-slate-300 rounded-md px-2 py-0.5 bg-white"
                >
                  <option value="">সকল শ্রেণি</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameBn || c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  পবিত্র ধর্মগ্রন্থ পাঠকারী শিক্ষার্থী *
                </label>
                <CcaStudentSearchSelect
                  students={students}
                  classes={classes}
                  sections={sections}
                  selectedClassId={studentClassFilterId}
                  selectedStudentIds={scriptureReaderStudentId ? [scriptureReaderStudentId] : []}
                  onSelectStudentIds={(ids) => setScriptureReaderStudentId(ids[0] || '')}
                  multiple={false}
                  placeholder="ধর্মগ্রন্থ পাঠকারী শিক্ষার্থী খুঁজুন বা নির্বাচন করুন (নাম বা রোল)..."
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  শপথ বাক্য পাঠকারী শিক্ষার্থী *
                </label>
                <CcaStudentSearchSelect
                  students={students}
                  classes={classes}
                  sections={sections}
                  selectedClassId={studentClassFilterId}
                  selectedStudentIds={oathReaderStudentId ? [oathReaderStudentId] : []}
                  onSelectStudentIds={(ids) => setOathReaderStudentId(ids[0] || '')}
                  multiple={false}
                  placeholder="শপথ বাক্য পাঠকারী শিক্ষার্থী খুঁজুন বা নির্বাচন করুন (নাম বা রোল)..."
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                বিশেষ ঘোষণা / নীতিবাক্য / নির্দেশনা (ঐচ্ছিক)
              </label>
              <textarea
                rows={2}
                value={specialAnnouncement}
                onChange={(e) => setSpecialAnnouncement(e.target.value)}
                placeholder="যেমন: পরিষ্কার-পরিচ্ছন্নতা অভিযান ও ডেঙ্গু সচেতনতা বিষয়ক নির্দেশনা প্রদান..."
                className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white resize-none"
              />
            </div>
          </div>

          <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2 shrink-0">
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {editingId
                  ? 'সমাবেশ রেকর্ড হালনাগাদ করুন'
                  : 'সমাবেশ রেজিস্টারে সংরক্ষণ করুন'}
              </span>
            </button>
          </div>
        </form>

        {/* Right Panel: Daily Assembly Register Table & Headmaster Verification */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 flex flex-col min-h-0 shadow-2xs">
          <div className="p-3 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
            <div>
              <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-emerald-600" />
                <span>
                  প্রাত্যহিক সমাবেশ রেজিস্টার ও প্রত্যয়ন ({toBengaliNumber(logs.length)} দিন)
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                তারিখওয়ারী সমাবেশ বিবরণী, উপস্থিতির হার ও প্রধান শিক্ষকের অনুমোদন
              </p>
            </div>

            <button
              type="button"
              onClick={async () => {
                try {
                  const ses = academicSessions.find((s) => s.id === selectedSessionId);
                  const sessionName =
                    ses?.name || selectedSessionId.replace('session-', '');
                  await generateDailyAssemblyLogBookPdf({
                    institution,
                    sessionName,
                    logs,
                    staff,
                  });
                  showMessage(
                    'success',
                    'প্রাত্যহিক সমাবেশ লগ বুক PDF ডাউনলোড সম্পন্ন হয়েছে।'
                  );
                } catch (err: any) {
                  showMessage(
                    'error',
                    err?.message || 'সমাবেশ লগ বুক PDF তৈরিতে ত্রুটি হয়েছে।'
                  );
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>সমাবেশ লগ বুক PDF</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto min-h-0">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                <tr>
                  <th className="py-2.5 px-3">তারিখ</th>
                  <th className="py-2.5 px-3">পরিচালনা ও পিটি শিক্ষক</th>
                  <th className="py-2.5 px-3">ধর্মগ্রন্থ ও শপথ পাঠকারী</th>
                  <th className="py-2.5 px-3">উপস্থিতি ও ঘোষণা</th>
                  <th className="py-2.5 px-3 text-right">প্রত্যয়ন ও সংশোধন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      এই শিক্ষাবর্ষে এখনো কোনো প্রাত্যহিক সমাবেশ রেকর্ড সংরক্ষিত হয়নি।
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                        {toBengaliNumber(log.date)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800">
                          পরিচালনা: {log.conductorTeacherNameBn}
                        </div>
                        {log.ptInstructorTeacherNameBn && (
                          <div className="text-[11px] text-slate-500">
                            পিটি: {log.ptInstructorTeacherNameBn}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-slate-700">
                          ধর্মগ্রন্থ: {log.scriptureReaderStudentNameBn || '—'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          শপথ: {log.oathReaderStudentNameBn || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold text-[11px]">
                          <Users className="w-3 h-3" />
                          <span>{toBengaliNumber(log.totalPresentStudents)} জন</span>
                        </div>
                        {log.specialAnnouncement && (
                          <div className="text-[11px] text-slate-600 mt-1 line-clamp-2 flex items-start gap-1">
                            <Megaphone className="w-3 h-3 text-amber-600 shrink-0 mt-0.5" />
                            <span>{log.specialAnnouncement}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {log.headmasterVerified ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>প্রধান শিক্ষক প্রত্যয়নকৃত</span>
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSelectLogForEdit(log)}
                                className="px-2 py-1 rounded-md border border-slate-300 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center gap-1"
                                title="তথ্য সংশোধন করুন"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>সংশোধন</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleVerifyLog(log.id)}
                                className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold flex items-center gap-1"
                                title="প্রধান শিক্ষক কর্তৃক প্রত্যয়ন করুন"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>প্রত্যয়ন</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              const confirmed = window.confirm(
                                `আপনি কি ${toBengaliNumber(log.date)} তারিখের সমাবেশ লগটি মুছে ফেলতে চান?`
                              );
                              if (!confirmed) return;
                              try {
                                await ccaService.deleteDailyAssemblyLog(log.id);
                                if (editingId === log.id) {
                                  resetForm();
                                }
                                await loadLogs();
                                showMessage('success', 'সমাবেশ লগটি সফলভাবে মুছে ফেলা হয়েছে।');
                              } catch (err: any) {
                                showMessage('error', err?.message || 'সমাবেশ লগ মুছতে ব্যর্থ হয়েছে।');
                              }
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                            title="সমাবেশ লগ মুছে ফেলুন"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
