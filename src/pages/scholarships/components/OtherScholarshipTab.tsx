import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  Plus, 
  Gift, 
  Edit3, 
  Trash2, 
  Building2, 
  Award,
  CheckCircle2,
  X
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { OtherScholarshipRecord, Student } from '../../../types';
import { toBengaliNumber } from '../../../utils/bengaliUtils';
import { DatabaseProvider } from '../../../db/DatabaseProvider';
import { get as idbGet } from 'idb-keyval';
import { toast } from 'react-hot-toast';

export const OtherScholarshipTab: React.FC = () => {
  const { 
    otherScholarships, 
    students, 
    addOtherScholarship, 
    updateOtherScholarship, 
    deleteOtherScholarship, 
    language,
    academicClasses,
    admissionYears,
    academicSessions,
  } = useAppStore();
  const isBn = language === 'bn';

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const collected: OtherScholarshipRecord[] = [];
        const fromDb = await DatabaseProvider.getSettings('otherScholarships').catch(() => null);
        if (Array.isArray(fromDb)) collected.push(...fromDb);

        try {
          const rawIdb = await idbGet('biddalok-database-v1');
          const parsed = typeof rawIdb === 'string' ? JSON.parse(rawIdb) : rawIdb;
          if (Array.isArray(parsed?.state?.otherScholarships)) {
            collected.push(...parsed.state.otherScholarships);
          }
        } catch {
          // ignore
        }

        if (!active || collected.length === 0) return;

        const current = useAppStore.getState().otherScholarships || [];
        const byId = new Map<string, OtherScholarshipRecord>();
        for (const r of [...collected, ...current]) {
          if (r && typeof r === 'object' && r.id) byId.set(r.id, r);
        }
        const merged = Array.from(byId.values());
        if (merged.length > current.length) {
          useAppStore.setState({ otherScholarships: merged });
          DatabaseProvider.saveSettings('otherScholarships', merged).catch(() => {});
        }
      } catch {
        // non-fatal
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const defaultDbYear = useMemo(
    () =>
      (admissionYears || []).find((y) => y.isDefault)?.year ||
      (academicSessions || []).find((s) => s.isDefault)?.name ||
      admissionYears?.[0]?.year ||
      academicSessions?.[0]?.name ||
      '',
    [admissionYears, academicSessions]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [filterProvider, setFilterProvider] = useState<string>('all');
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<OtherScholarshipRecord | null>(null);

  // Form state
  const [formData, setFormData] = useState<Partial<OtherScholarshipRecord>>({
    title: 'প্রতিষ্ঠানের মেধা বৃত্তি',
    provider: 'Institution',
    amount: 500,
    frequency: 'Monthly',
    year: defaultDbYear,
    status: 'Active',
  });
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentSearch, setStudentSearch] = useState('');

  const filteredList = useMemo(() => {
    return (otherScholarships || []).filter(r => {
      const matchProvider = filterProvider === 'all' || r.provider === filterProvider;
      const student = (students || []).find(st => st.id === r.studentId);
      const q = searchQuery.toLowerCase();
      const matchSearch = !q ||
        (r.title || '').toLowerCase().includes(q) ||
        (student?.nameBn || '').toLowerCase().includes(q) ||
        (student?.name || '').toLowerCase().includes(q) ||
        (student?.roll || '').includes(q);

      return matchProvider && matchSearch;
    });
  }, [otherScholarships, filterProvider, searchQuery, students]);

  const handleOpenAdd = () => {
    setEditingRecord(null);
    setSelectedStudentId('');
    setStudentSearch('');
    setFormData({
      title: 'প্রতিষ্ঠানের মেধা বৃত্তি',
      provider: 'Institution',
      amount: 500,
      frequency: 'Monthly',
      year: defaultDbYear,
      status: 'Active',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (rec: OtherScholarshipRecord) => {
    setEditingRecord(rec);
    setSelectedStudentId(rec.studentId);
    setFormData(rec);
    setIsModalOpen(true);
  };

  const handleDelete = (id: string) => {
    if (window.confirm(isBn ? 'আপনি কি নিশ্চিতভাবে এই রেকর্ডটি মুছে ফেলতে চান?' : 'Are you sure you want to delete this record?')) {
      deleteOtherScholarship(id);
      toast.success(isBn ? 'রেকর্ড মুছে ফেলা হয়েছে' : 'Record deleted');
    }
  };

  const handleSave = () => {
    if (!selectedStudentId) {
      toast.error(isBn ? 'শিক্ষার্থী নির্বাচন করুন' : 'Select a student');
      return;
    }
    if (!formData.title?.trim()) {
      toast.error(isBn ? 'বৃত্তির নাম প্রদান করুন' : 'Enter scholarship title');
      return;
    }

    const payload: OtherScholarshipRecord = {
      id: editingRecord?.id || `oth_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentId: selectedStudentId,
      title: formData.title.trim(),
      provider: formData.provider || 'Institution',
      amount: Number(formData.amount) || 0,
      frequency: formData.frequency || 'Monthly',
      year: formData.year || defaultDbYear,
      status: formData.status || 'Active',
      notes: formData.notes || '',
      createdAt: editingRecord?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (editingRecord?.id) {
      updateOtherScholarship(editingRecord.id, payload);
      toast.success(isBn ? 'রেকর্ড আপডেট হয়েছে' : 'Record updated');
    } else {
      addOtherScholarship(payload);
      toast.success(isBn ? 'নতুন বৃত্তি রেকর্ড যুক্ত হয়েছে' : 'Scholarship added');
    }
    setIsModalOpen(false);
  };

  const searchedStudents = useMemo(() => {
    if (!studentSearch.trim()) return [];
    const q = studentSearch.toLowerCase();
    return (students || []).filter(s =>
      (s.nameBn || '').toLowerCase().includes(q) ||
      (s.name || '').toLowerCase().includes(q) ||
      (s.roll || '').includes(q)
    ).slice(0, 10);
  }, [students, studentSearch]);

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* Top Banner */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-50 to-orange-50 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-amber-800 bg-amber-100/80 px-2.5 py-0.5 rounded-full">
              {isBn ? 'অভ্যন্তরীণ ও ট্রাস্ট ফান্ড' : 'Internal & Trust Funds'}
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-slate-900 mt-1">
            {isBn ? 'অন্যান্য বৃত্তি ও আর্থিক সহায়তা ব্যবস্থাপনা' : 'Other Scholarships & Grants'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isBn ? 'প্রতিষ্ঠানের নিজস্ব তহবিল, এনজিও, ট্রাস্ট বা দানশীল ব্যক্তিদের মেধা ও দরিদ্র বৃত্তির রেকর্ড' : 'Track internal tuition waivers, foundation grants and private donations'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black transition-all shadow-md shadow-amber-900/20 flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{isBn ? 'নতুন বৃত্তি যুক্ত করুন' : 'Add New Scholarship'}</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={isBn ? 'বৃত্তির নাম বা শিক্ষার্থী খুঁজুন...' : 'Search title or student...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <select
            value={filterProvider}
            onChange={(e) => setFilterProvider(e.target.value)}
            className="text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-amber-500 font-medium"
          >
            <option value="all">{isBn ? 'সকল উৎস' : 'All Sources'}</option>
            <option value="Institution">{isBn ? 'প্রতিষ্ঠান নিজস্ব' : 'Institution'}</option>
            <option value="Trust">{isBn ? 'ট্রাস্ট / ফাউন্ডেশন' : 'Trust / Foundation'}</option>
            <option value="NGO">{isBn ? 'এনজিও' : 'NGO'}</option>
            <option value="Private">{isBn ? 'ব্যক্তিগত অনুদান' : 'Private'}</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="px-4 sm:px-6 pb-6 overflow-x-auto">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold">
                <th className="py-3 px-3.5 text-center w-10">#</th>
                <th className="py-3 px-3.5">{isBn ? 'বৃত্তির নাম' : 'Title'}</th>
                <th className="py-3 px-3.5">{isBn ? 'শিক্ষার্থী' : 'Student'}</th>
                <th className="py-3 px-3.5">{isBn ? 'প্রদানকারী উৎস' : 'Provider'}</th>
                <th className="py-3 px-3.5">{isBn ? 'পরিমাণ (টাকা)' : 'Amount (BDT)'}</th>
                <th className="py-3 px-3.5">{isBn ? 'বিতরণের ধরন' : 'Frequency'}</th>
                <th className="py-3 px-3.5">{isBn ? 'শিক্ষাবর্ষ' : 'Year'}</th>
                <th className="py-3 px-3.5 text-center">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                <th className="py-3 px-3.5 text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredList.map((rec, idx) => {
                const st = (students || []).find(s => s.id === rec.studentId);
                return (
                  <tr key={rec.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-3.5 text-center text-slate-400 font-mono text-[11px]">
                      {toBengaliNumber(idx + 1)}
                    </td>
                    <td className="py-3 px-3.5 font-bold text-slate-900">
                      {rec.title}
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="font-bold text-slate-800">{st?.nameBn || st?.name || 'অজ্ঞাত শিক্ষার্থী'}</div>
                      <div className="text-[11px] text-slate-500">শ্রেণি: {st?.class || '-'}, রোল: {toBengaliNumber(st?.roll || '-')}</div>
                    </td>
                    <td className="py-3 px-3.5">
                      <span className="text-[11px] font-bold text-amber-900 bg-amber-100/70 px-2 py-0.5 rounded-md">
                        {rec.provider === 'Institution' ? 'প্রতিষ্ঠান নিজস্ব' : rec.provider === 'Trust' ? 'ট্রাস্ট' : rec.provider}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 font-mono font-bold text-slate-800">
                      ৳ {toBengaliNumber(rec.amount || 0)}
                    </td>
                    <td className="py-3 px-3.5 text-slate-600">
                      {rec.frequency === 'Monthly' ? 'মাসিক' : rec.frequency === 'Yearly' ? 'বার্ষিক' : 'এককালীন'}
                    </td>
                    <td className="py-3 px-3.5 font-mono">{toBengaliNumber(rec.year)}</td>
                    <td className="py-3 px-3.5 text-center">
                      <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100/70 px-2 py-0.5 rounded-full">
                        {rec.status === 'Active' ? 'সক্রিয়' : 'সম্পন্ন'}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(rec)}
                          className="p-1.5 text-slate-600 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(rec.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredList.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Gift className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-semibold">{isBn ? 'কোনো অন্যান্য বৃত্তি রেকর্ড পাওয়া যায়নি' : 'No records found'}</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 bg-amber-600 text-white flex items-center justify-between">
              <h3 className="text-sm font-black flex items-center gap-2">
                <Gift className="w-4 h-4" />
                {editingRecord ? (isBn ? 'বৃত্তি সম্পাদনা' : 'Edit Scholarship') : (isBn ? 'নতুন বৃত্তি যুক্ত করুন' : 'Add New Scholarship')}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-white/80 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Select Student */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">{isBn ? 'শিক্ষার্থী নির্বাচন *' : 'Select Student *'}</label>
                {selectedStudentId ? (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-900">
                        {students.find(s => s.id === selectedStudentId)?.nameBn || 'শিক্ষার্থী'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedStudentId('')}
                      className="text-[11px] font-bold text-rose-600 hover:underline"
                    >
                      {isBn ? 'পরিবর্তন' : 'Change'}
                    </button>
                  </div>
                ) : (
                  <div>
                    <input
                      type="text"
                      placeholder={isBn ? 'শিক্ষার্থীর নাম বা রোল দিয়ে খুঁজুন...' : 'Search student...'}
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-amber-500"
                    />
                    {searchedStudents.length > 0 && (
                      <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-xl mt-1 divide-y divide-slate-100 bg-white">
                        {searchedStudents.map(s => (
                          <div
                            key={s.id}
                            onClick={() => {
                              setSelectedStudentId(s.id);
                              setStudentSearch('');
                            }}
                            className="px-3 py-1.5 text-xs hover:bg-amber-50 cursor-pointer flex justify-between"
                          >
                            <span>{s.nameBn || s.name}</span>
                            <span className="text-[11px] text-slate-500">রোল: {toBengaliNumber(s.roll || '-')}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Title */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">{isBn ? 'বৃত্তির নাম *' : 'Scholarship Title *'}</label>
                <input
                  type="text"
                  value={formData.title || ''}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* Provider & Amount */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">{isBn ? 'উৎস' : 'Provider'}</label>
                  <select
                    value={formData.provider || 'Institution'}
                    onChange={(e) => setFormData({ ...formData, provider: e.target.value as any })}
                    className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Institution">{isBn ? 'প্রতিষ্ঠান নিজস্ব' : 'Institution'}</option>
                    <option value="Trust">{isBn ? 'ট্রাস্ট / ফাউন্ডেশন' : 'Trust / Foundation'}</option>
                    <option value="NGO">{isBn ? 'এনজিও' : 'NGO'}</option>
                    <option value="Private">{isBn ? 'ব্যক্তিগত দান' : 'Private'}</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">{isBn ? 'পরিমাণ (টাকা)' : 'Amount'}</label>
                  <input
                    type="number"
                    value={formData.amount || 0}
                    onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                    className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              {/* Frequency & Year */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">{isBn ? 'বিতরণের ধরন' : 'Frequency'}</label>
                  <select
                    value={formData.frequency || 'Monthly'}
                    onChange={(e) => setFormData({ ...formData, frequency: e.target.value as any })}
                    className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Monthly">{isBn ? 'মাসিক' : 'Monthly'}</option>
                    <option value="Quarterly">{isBn ? 'ত্রৈমাসিক' : 'Quarterly'}</option>
                    <option value="Yearly">{isBn ? 'বার্ষিক' : 'Yearly'}</option>
                    <option value="OneTime">{isBn ? 'এককালীন' : 'One Time'}</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">{isBn ? 'শিক্ষাবর্ষ' : 'Year'}</label>
                  <input
                    type="text"
                    value={formData.year || '2026'}
                    onChange={(e) => setFormData({ ...formData, year: e.target.value })}
                    className="w-full text-xs py-2 px-3 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black"
              >
                {isBn ? 'সংরক্ষণ' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
