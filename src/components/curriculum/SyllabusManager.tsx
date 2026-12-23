import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { SyllabusEntry } from '../../types';
import { isClassMatch } from '../../utils/academicRelations';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { generateId } from '../../utils/generateId';
import { exportInstitutionalTablePdf } from '../../utils/institutionalPrintPdf';
import { toast } from '../../utils/toast';

interface SyllabusManagerProps {
  lockedTeacherId?: string;
}

export const SyllabusManager: React.FC<SyllabusManagerProps> = ({ lockedTeacherId }) => {
  const {
    language,
    institution,
    staff,
    academicClasses,
    academicSessions,
    curriculumMappings,
    examTerms,
    syllabi,
    addSyllabus,
    updateSyllabus,
    deleteSyllabus,
  } = useAppStore();

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? toBengaliNumber(v) : String(v));

  const defaultSession =
    academicSessions?.find((s) => s.isDefault)?.name || academicSessions?.[0]?.name || '2026';

  const [filterClassId, setFilterClassId] = useState<string>('all');
  const [filterExamId, setFilterExamId] = useState<string>('all');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [academicYear, setAcademicYear] = useState(defaultSession);
  const [classId, setClassId] = useState(academicClasses?.[0]?.id || '');
  const [subjectId, setSubjectId] = useState('');
  const [subjectNameBn, setSubjectNameBn] = useState('');
  const [examTermId, setExamTermId] = useState(examTerms?.[0]?.id || '');
  const [teacherId, setTeacherId] = useState(
    lockedTeacherId || staff?.find((s) => s.staffType === 'teaching')?.id || ''
  );
  const [unitTitleBn, setUnitTitleBn] = useState('');
  const [topicsBn, setTopicsBn] = useState('');
  const [referencePages, setReferencePages] = useState('');
  const [estimatedPeriods, setEstimatedPeriods] = useState<string>('4');
  const [status, setStatus] = useState<'draft' | 'published'>('published');

  const teachingStaff = useMemo(
    () => (staff || []).filter((s) => s.staffType === 'teaching' && s.status !== 'retired'),
    [staff]
  );

  const classSubjectOptions = useMemo(() => {
    if (!classId) return [];
    return (curriculumMappings || []).filter(
      (m) =>
        m.isActive !== false &&
        isClassMatch({ class: m.className, classId: m.classId }, classId, academicClasses)
    );
  }, [classId, curriculumMappings, academicClasses]);

  const filteredSyllabi = useMemo(() => {
    return (syllabi || []).filter((item) => {
      if (lockedTeacherId && item.teacherId !== lockedTeacherId) return false;
      if (filterClassId !== 'all' && item.classId !== filterClassId) return false;
      if (filterExamId !== 'all' && item.examTermId !== filterExamId) return false;
      return true;
    });
  }, [syllabi, lockedTeacherId, filterClassId, filterExamId]);

  const resetForm = () => {
    setEditingId(null);
    setUnitTitleBn('');
    setTopicsBn('');
    setReferencePages('');
    setEstimatedPeriods('4');
    setStatus('published');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classId || !subjectNameBn.trim() || !unitTitleBn.trim() || !topicsBn.trim()) {
      toast.error(
        isBn
          ? 'শ্রেণি, বিষয়, অধ্যায় ও পাঠ্যবিষয় পূরণ করুন।'
          : 'Class, subject, chapter, and topics are required.'
      );
      return;
    }

    const effectiveTeacherId = lockedTeacherId || teacherId || teachingStaff[0]?.id || '';
    const teacherObj = (staff || []).find((s) => s.id === effectiveTeacherId);
    const termObj = (examTerms || []).find((t) => t.id === examTermId);
    const now = new Date().toISOString();

    if (editingId) {
      updateSyllabus(editingId, {
        academicYear,
        classId,
        subjectId: subjectId || undefined,
        subjectNameBn: subjectNameBn.trim(),
        examTermId: examTermId || undefined,
        examTermNameBn: termObj ? termObj.nameBn || termObj.name : undefined,
        teacherId: effectiveTeacherId,
        teacherNameBn: teacherObj ? teacherObj.nameBn || teacherObj.name : undefined,
        unitTitleBn: unitTitleBn.trim(),
        topicsBn: topicsBn.trim(),
        referencePages: referencePages.trim() || undefined,
        estimatedPeriods: Number(estimatedPeriods) || undefined,
        status,
      });
      toast.success(isBn ? 'সিলেবাস হালনাগাদ হয়েছে!' : 'Syllabus updated!');
      resetForm();
      return;
    }

    const entry: SyllabusEntry = {
      id: generateId('syl_'),
      academicYear,
      classId,
      subjectId: subjectId || undefined,
      subjectNameBn: subjectNameBn.trim(),
      examTermId: examTermId || undefined,
      examTermNameBn: termObj ? termObj.nameBn || termObj.name : undefined,
      teacherId: effectiveTeacherId,
      teacherNameBn: teacherObj ? teacherObj.nameBn || teacherObj.name : undefined,
      unitTitleBn: unitTitleBn.trim(),
      topicsBn: topicsBn.trim(),
      referencePages: referencePages.trim() || undefined,
      estimatedPeriods: Number(estimatedPeriods) || undefined,
      status,
      createdAt: now,
      updatedAt: now,
    };

    addSyllabus(entry);
    toast.success(isBn ? 'সিলেবাস সফলভাবে সংরক্ষণ করা হয়েছে!' : 'Syllabus saved!');
    resetForm();
  };

  const handleEdit = (item: SyllabusEntry) => {
    setEditingId(item.id);
    setAcademicYear(item.academicYear);
    setClassId(item.classId);
    setSubjectId(item.subjectId || '');
    setSubjectNameBn(item.subjectNameBn);
    setExamTermId(item.examTermId || '');
    if (!lockedTeacherId) setTeacherId(item.teacherId);
    setUnitTitleBn(item.unitTitleBn);
    setTopicsBn(item.topicsBn);
    setReferencePages(item.referencePages || '');
    setEstimatedPeriods(item.estimatedPeriods ? String(item.estimatedPeriods) : '');
    setStatus(item.status);
  };

  const handleExportPdf = async () => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      title: isBn ? 'বিষয়ভিত্তিক পাঠ্যক্রম ও সিলেবাস' : 'Subject-wise Syllabus Plan',
      subtitle: `${isBn ? 'শিক্ষাবর্ষ' : 'Session'}: ${fmt(academicYear)} • ${isBn ? 'মোট একক' : 'Units'}: ${fmt(
        filteredSyllabi.length
      )}`,
      columns: [
        { header: isBn ? 'ক্রম' : 'SL', align: 'center', width: '40px' },
        { header: isBn ? 'শ্রেণি' : 'Class', width: '75px' },
        { header: isBn ? 'বিষয়' : 'Subject', width: '110px' },
        { header: isBn ? 'পরীক্ষা' : 'Term', width: '95px' },
        { header: isBn ? 'অধ্যায় / একক' : 'Unit / Chapter', width: '130px' },
        { header: isBn ? 'পাঠ্যবিষয় ও বিবরণ' : 'Topics & Details' },
        { header: isBn ? 'পৃষ্ঠা / পিরিয়ড' : 'Ref / Periods', align: 'center', width: '90px' },
      ],
      rows: filteredSyllabi.map((item, idx) => {
        const cls = academicClasses.find((c) => c.id === item.classId);
        return [
          fmt(idx + 1),
          cls ? cls.nameBn || cls.name : item.classId,
          item.subjectNameBn,
          item.examTermNameBn || '-',
          item.unitTitleBn,
          item.topicsBn,
          [
            item.referencePages ? `পৃষ্ঠা: ${item.referencePages}` : '',
            item.estimatedPeriods ? `${fmt(item.estimatedPeriods)} পিরিয়ড` : '',
          ]
            .filter(Boolean)
            .join(' • ') || '-',
        ];
      }),
      filename: `Syllabus_${academicYear}.pdf`,
      orientation: 'landscape',
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left Form: Create / Edit Syllabus */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 h-fit"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-teal-600" />
            <span>
              {editingId
                ? isBn
                  ? 'সিলেবাস সম্পাদনা'
                  : 'Edit Syllabus'
                : isBn
                ? 'নতুন সিলেবাস তৈরি করুন'
                : 'Create New Syllabus'}
            </span>
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              {isBn ? 'নতুন এন্ট্রি' : 'Cancel Edit'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {isBn ? 'শিক্ষাবর্ষ' : 'Session'}
            </label>
            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
            >
              {(academicSessions || []).map((s) => (
                <option key={s.id} value={s.name}>
                  {isBn ? s.nameBn || s.name : s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {isBn ? 'পরীক্ষার টার্ম' : 'Exam Term'}
            </label>
            <select
              value={examTermId}
              onChange={(e) => setExamTermId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
            >
              <option value="">{isBn ? 'বার্ষিক / সাধারণ' : 'Annual / General'}</option>
              {(examTerms || []).map((t) => (
                <option key={t.id} value={t.id}>
                  {isBn ? t.nameBn || t.name : t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {isBn ? 'শ্রেণি *' : 'Class *'}
            </label>
            <select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSubjectId('');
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
            <label className="block font-semibold text-slate-700 mb-1">
              {isBn ? 'কারিকুলাম বিষয়' : 'Curriculum Subject'}
            </label>
            <select
              value={subjectId}
              onChange={(e) => {
                const id = e.target.value;
                setSubjectId(id);
                const found = classSubjectOptions.find((m) => m.id === id);
                if (found) setSubjectNameBn(found.nameBn || found.name);
              }}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
            >
              <option value="">{isBn ? '-- বিষয় বাছাই --' : '-- Select Subject --'}</option>
              {classSubjectOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nameBn || m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {isBn ? 'বিষয়ের নাম *' : 'Subject Name *'}
            </label>
            <input
              type="text"
              value={subjectNameBn}
              onChange={(e) => setSubjectNameBn(e.target.value)}
              placeholder="যেমন: বাংলা ১ম পত্র"
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
              required
            />
          </div>
          {!lockedTeacherId && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {isBn ? 'দায়িত্বপ্রাপ্ত শিক্ষক' : 'Teacher'}
              </label>
              <select
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
              >
                <option value="">{isBn ? '-- শিক্ষক --' : '-- Teacher --'}</option>
                {teachingStaff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameBn || s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="text-xs">
          <label className="block font-semibold text-slate-700 mb-1">
            {isBn ? 'অধ্যায় / একক শিরোনাম *' : 'Chapter / Unit Title *'}
          </label>
          <input
            type="text"
            value={unitTitleBn}
            onChange={(e) => setUnitTitleBn(e.target.value)}
            placeholder="যেমন: ১ম অধ্যায় — স্বাভাবিক সংখ্যা ও ভগ্নাংশ"
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
            required
          />
        </div>

        <div className="text-xs">
          <label className="block font-semibold text-slate-700 mb-1">
            {isBn ? 'পাঠ্যবিষয় ও বিস্তারিত বিবরণ *' : 'Topics & Lesson Details *'}
          </label>
          <textarea
            rows={4}
            value={topicsBn}
            onChange={(e) => setTopicsBn(e.target.value)}
            placeholder="পাঠ্যবইয়ের অনুশীলনী, ব্যাকরণ বা সৃজনশীল অংশ লিখুন..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
            required
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {isBn ? 'পৃষ্ঠা নং' : 'Pages'}
            </label>
            <input
              type="text"
              value={referencePages}
              onChange={(e) => setReferencePages(e.target.value)}
              placeholder="১-২৪"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {isBn ? 'পিরিয়ড' : 'Periods'}
            </label>
            <input
              type="number"
              min={1}
              value={estimatedPeriods}
              onChange={(e) => setEstimatedPeriods(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {isBn ? 'অবস্থা' : 'Status'}
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
              className="w-full rounded-lg border border-slate-300 px-2 py-2 bg-white"
            >
              <option value="published">{isBn ? 'প্রকাশিত' : 'Published'}</option>
              <option value="draft">{isBn ? 'খসড়া' : 'Draft'}</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>
            {editingId
              ? isBn
                ? 'সিলেবাস আপডেট করুন'
                : 'Update Syllabus'
              : isBn
              ? 'সিলেবাস সংরক্ষণ করুন'
              : 'Save Syllabus'}
          </span>
        </button>
      </form>

      {/* Right List */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-teal-600" />
              <span>
                {isBn
                  ? `সংরক্ষিত সিলেবাস তালিকা (${fmt(filteredSyllabi.length)}টি)`
                  : `Saved Syllabi (${filteredSyllabi.length})`}
              </span>
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterClassId}
              onChange={(e) => setFilterClassId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="all">{isBn ? 'সকল শ্রেণি' : 'All Classes'}</option>
              {academicClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {isBn ? c.nameBn || c.name : c.name}
                </option>
              ))}
            </select>
            <select
              value={filterExamId}
              onChange={(e) => setFilterExamId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="all">{isBn ? 'সকল পরীক্ষা' : 'All Terms'}</option>
              {(examTerms || []).map((t) => (
                <option key={t.id} value={t.id}>
                  {isBn ? t.nameBn || t.name : t.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={filteredSyllabi.length === 0}
              onClick={handleExportPdf}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3 max-h-[620px] overflow-y-auto">
          {filteredSyllabi.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              {isBn
                ? 'এখনো কোনো সিলেবাস তৈরি করা হয়নি। বাম পাশের ফর্ম থেকে নতুন সিলেবাস যোগ করুন।'
                : 'No syllabus entries yet. Add one from the left form.'}
            </div>
          ) : (
            filteredSyllabi.map((item) => {
              const cls = academicClasses.find((c) => c.id === item.classId);
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-slate-200 hover:border-teal-300 bg-slate-50/40 space-y-2 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold">
                          {cls ? cls.nameBn || cls.name : item.classId}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-bold">
                          {item.subjectNameBn}
                        </span>
                        {item.examTermNameBn && (
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                            {item.examTermNameBn}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 ${
                            item.status === 'published'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          {item.status === 'published'
                            ? isBn
                              ? 'প্রকাশিত'
                              : 'Published'
                            : isBn
                            ? 'খসড়া'
                            : 'Draft'}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 pt-1">{item.unitTitleBn}</h4>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-indigo-600 cursor-pointer"
                        title={isBn ? 'সম্পাদনা' : 'Edit'}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSyllabus(item.id)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-rose-600 cursor-pointer"
                        title={isBn ? 'মুছুন' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                    {item.topicsBn}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-1 border-t border-slate-200/70">
                    {item.teacherNameBn && (
                      <span>
                        {isBn ? 'শিক্ষক:' : 'Teacher:'} <strong className="text-slate-700">{item.teacherNameBn}</strong>
                      </span>
                    )}
                    {item.referencePages && (
                      <span>
                        {isBn ? 'পৃষ্ঠা:' : 'Pages:'} {item.referencePages}
                      </span>
                    )}
                    {item.estimatedPeriods && (
                      <span>
                        {isBn ? 'পিরিয়ড:' : 'Periods:'} {fmt(item.estimatedPeriods)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
