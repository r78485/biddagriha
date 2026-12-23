import React, { useState, useEffect, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  Users,
  UserPlus,
  Plus,
  Search,
  CheckSquare,
  Square,
  Edit3,
  ShieldCheck,
  X,
  FileDown,
  FileText,
  Trash2,
} from 'lucide-react';
import {
  AcademicClass,
  AcademicSection,
  StaffMember,
  Student,
  CcaClub,
} from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { ccaService, HydratedCcaClubMember } from '../../services/ccaService';
import { CONFIGURABLE_CCA_CLUB_TEMPLATES } from '../../data/defaultCcaData';
import { toBengaliNumber } from '../../utils/numberUtils';
import {
  generateClubMemberRegisterPdf,
  generateStudentCcaProfilePdf,
} from '../../utils/ccaPdfGenerator';

interface ClubScoutsWorkspaceProps {
  selectedSessionId: string;
  classes: AcademicClass[];
  sections: AcademicSection[];
  students: Student[];
  staff: StaffMember[];
  clubs: CcaClub[];
  onRefresh: () => Promise<void>;
}

const DESIGNATION_OPTIONS = [
  { value: 'president', labelBn: 'সভাপতি (President)' },
  { value: 'vice_president', labelBn: 'সহ-সভাপতি (Vice President)' },
  { value: 'general_secretary', labelBn: 'সাধারণ সম্পাদক (General Secretary)' },
  { value: 'patrol_leader', labelBn: 'দলনেতা / পেট্রোল লিডার (Patrol Leader)' },
  { value: 'executive_member', labelBn: 'কার্যনির্বাহী সদস্য (Executive Member)' },
  { value: 'member', labelBn: 'সাধারণ সদস্য (General Member)' },
];

export const ClubScoutsWorkspace: React.FC<ClubScoutsWorkspaceProps> = ({
  selectedSessionId,
  classes,
  sections,
  students,
  staff,
  clubs,
  onRefresh,
}) => {
  const { institution, academicSessions } = useAppStore();
  const [selectedClubId, setSelectedClubId] = useState<string>(clubs[0]?.id || '');
  const [selectedClassId, setSelectedClassId] = useState<string>('ALL');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('ALL');
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [selectedDesignation, setSelectedDesignation] = useState<string>('member');
  const [joinDate, setJoinDate] = useState<string>(new Date().toISOString().slice(0, 10));

  const [members, setMembers] = useState<HydratedCcaClubMember[]>([]);
  const [memberSearch, setMemberSearch] = useState<string>('');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editingDesignation, setEditingDesignation] = useState<string>('member');
  const [editingStatus, setEditingStatus] = useState<HydratedCcaClubMember['status']>('active');

  // Club Create/Edit Modal
  const [isClubModalOpen, setIsClubModalOpen] = useState(false);
  const [clubForm, setClubForm] = useState<{
    id?: string;
    code: string;
    nameBn: string;
    nameEn: string;
    clubType: CcaClub['clubType'];
    moderatorTeacherId: string;
    assistantTeacherId: string;
    establishedDate: string;
  }>({
    code: '',
    nameBn: '',
    nameEn: '',
    clubType: 'CLUB',
    moderatorTeacherId: staff[0]?.id || '',
    assistantTeacherId: '',
    establishedDate: new Date().toISOString().slice(0, 10),
  });

  const activeClub = useMemo(
    () => clubs.find((c) => c.id === selectedClubId) || clubs[0],
    [clubs, selectedClubId]
  );

  const staffMap = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff]);

  const loadMembers = async (clubId: string, sessionId: string) => {
    if (!clubId || !sessionId) {
      setMembers([]);
      return;
    }
    try {
      const list = await ccaService.getClubMembersHydrated(clubId, sessionId);
      setMembers(list);
    } catch {
      setMembers([]);
    }
  };

  useEffect(() => {
    if (activeClub?.id) {
      setSelectedClubId(activeClub.id);
      loadMembers(activeClub.id, selectedSessionId);
    } else {
      setMembers([]);
    }
  }, [activeClub?.id, selectedSessionId]);

  const alreadyEnrolledActiveIds = useMemo(
    () => new Set(members.filter((m) => m.status === 'active').map((m) => m.studentId)),
    [members]
  );

  // Filter real students by Class -> Section -> Search
  const filteredCandidateStudents = useMemo(() => {
    return students.filter((st) => {
      if (selectedClassId !== 'ALL') {
        const clsObj = classes.find((c) => c.id === selectedClassId);
        const matchesClass =
          st.classId === selectedClassId ||
          (clsObj && (st.class === clsObj.name || st.class === clsObj.nameBn || st.class === clsObj.code));
        if (!matchesClass) return false;
      }

      if (selectedSectionId !== 'ALL') {
        const secObj = sections.find((s) => s.id === selectedSectionId);
        const matchesSec =
          st.sectionId === selectedSectionId ||
          (secObj && (st.section === secObj.name || st.section === secObj.nameBn));
        if (!matchesSec) return false;
      }

      if (studentSearch.trim()) {
        const q = studentSearch.trim().toLowerCase();
        const match =
          (st.nameBn || '').toLowerCase().includes(q) ||
          (st.name || '').toLowerCase().includes(q) ||
          (st.roll || '').toLowerCase().includes(q) ||
          (st.studentId || '').toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [students, classes, sections, selectedClassId, selectedSectionId, studentSearch]);

  const eligibleSelectableIds = useMemo(
    () =>
      filteredCandidateStudents
        .filter((s) => !alreadyEnrolledActiveIds.has(s.id))
        .map((s) => s.id),
    [filteredCandidateStudents, alreadyEnrolledActiveIds]
  );

  const handleToggleSelectStudent = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleToggleSelectAllVisible = () => {
    const allSelected =
      eligibleSelectableIds.length > 0 &&
      eligibleSelectableIds.every((id) => selectedStudentIds.includes(id));
    if (allSelected) {
      setSelectedStudentIds((prev) =>
        prev.filter((id) => !eligibleSelectableIds.includes(id))
      );
    } else {
      setSelectedStudentIds((prev) =>
        Array.from(new Set([...prev, ...eligibleSelectableIds]))
      );
    }
  };

  const handleBulkEnrollSave = async () => {
    if (!activeClub) {
      toast.error('প্রথমে একটি ক্লাব বা স্কাউট ইউনিট নির্বাচন করুন।');
      return;
    }
    if (selectedStudentIds.length === 0) {
      toast.error('সদস্য অন্তর্ভুক্তির জন্য অন্তত একজন শিক্ষার্থী নির্বাচন করুন।');
      return;
    }

    try {
      const desOption = DESIGNATION_OPTIONS.find((d) => d.value === selectedDesignation);
      const res = await ccaService.enrollClubMembersBulk({
        clubId: activeClub.id,
        sessionId: selectedSessionId,
        studentIds: selectedStudentIds,
        designation: selectedDesignation,
        designationBn: desOption?.labelBn.split(' (')[0],
        joinDate,
      });

      setSelectedStudentIds([]);
      await loadMembers(activeClub.id, selectedSessionId);

      if (res.enrolled.length > 0) {
        toast.success(
          `${toBengaliNumber(res.enrolled.length)} জন শিক্ষার্থী সফলভাবে '${activeClub.nameBn}'-এ অন্তর্ভুক্ত হয়েছে।`
        );
      }
      if (res.skippedDuplicateStudentIds.length > 0) {
        toast(
          `${toBengaliNumber(res.skippedDuplicateStudentIds.length)} জন শিক্ষার্থী ইতিমধ্যে সদস্য থাকায় বাদ দেওয়া হয়েছে।`
        );
      }
    } catch (err: any) {
      toast.error(err?.message || 'সদস্য নিবন্ধন ব্যর্থ হয়েছে।');
    }
  };

  const handleSaveClub = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const saved = await ccaService.saveClub({
        id: clubForm.id,
        code: clubForm.code,
        nameBn: clubForm.nameBn,
        nameEn: clubForm.nameEn,
        clubType: clubForm.clubType,
        moderatorTeacherId: clubForm.moderatorTeacherId,
        assistantTeacherId: clubForm.assistantTeacherId || undefined,
        establishedDate: clubForm.establishedDate,
      });
      await onRefresh();
      setSelectedClubId(saved.id);
      setIsClubModalOpen(false);
      toast.success('ক্লাব / ইউনিট সংরক্ষিত হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'ক্লাব সংরক্ষণ ব্যর্থ হয়েছে।');
    }
  };

  const handleQuickCreateFromTemplate = async (templateCode: string) => {
    if (!staff[0]?.id) {
      toast.error('ক্লাব গঠনের পূর্বে শিক্ষক/কর্মচারী মডিউলে অন্তত একজন শিক্ষক যুক্ত করুন।');
      return;
    }
    try {
      const created = await ccaService.createSuggestedClubFromTemplate(
        templateCode,
        staff[0].id
      );
      await onRefresh();
      setSelectedClubId(created.id);
      toast.success(`'${created.nameBn}' সক্রিয় করা হয়েছে।`);
    } catch (err: any) {
      toast.error(err?.message || 'ক্লাব সক্রিয় করতে সমস্যা হয়েছে।');
    }
  };

  const filteredMembers = useMemo(() => {
    if (!memberSearch.trim()) return members;
    const q = memberSearch.trim().toLowerCase();
    return members.filter(
      (m) =>
        (m.studentNameBn || '').toLowerCase().includes(q) ||
        (m.studentName || '').toLowerCase().includes(q) ||
        (m.memberRegNo || '').toLowerCase().includes(q) ||
        (m.historicalRoll || '').toLowerCase().includes(q)
    );
  }, [members, memberSearch]);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white rounded-lg border border-slate-200 overflow-hidden">
      {/* Top Club Selector Bar */}
      <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 overflow-x-auto max-w-full">
          <span className="text-xs font-semibold text-slate-700 shrink-0">সক্রিয় ক্লাব/ইউনিট:</span>
          {clubs.map((club) => (
            <button
              key={club.id}
              type="button"
              onClick={() => setSelectedClubId(club.id)}
              className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors shrink-0 ${
                activeClub?.id === club.id
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {club.nameBn}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="প্রস্তাবিত ক্লাব টেমপ্লেট থেকে দ্রুত গঠন"
            value=""
            onChange={(e) => {
              if (e.target.value) handleQuickCreateFromTemplate(e.target.value);
            }}
            className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-700"
          >
            <option value="">+ প্রস্তাবিত ক্লাব/স্কাউট দ্রুত গঠন...</option>
            {CONFIGURABLE_CCA_CLUB_TEMPLATES.map((tpl) => (
              <option key={tpl.code} value={tpl.code}>
                {tpl.nameBn}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setClubForm({
                id: undefined,
                code: '',
                nameBn: '',
                nameEn: '',
                clubType: 'CLUB',
                moderatorTeacherId: staff[0]?.id || '',
                assistantTeacherId: '',
                establishedDate: new Date().toISOString().slice(0, 10),
              });
              setIsClubModalOpen(true);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700"
          >
            <Plus className="w-3.5 h-3.5" /> নতুন ক্লাব গঠন
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Left Bulk Enrollment Workflow (50%) | Right Club Member Register (50%) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {/* Left Panel: Session -> Class -> Section -> Student Selection -> Club -> Designation -> Save */}
        <div className="lg:col-span-6 flex flex-col min-h-0">
          <div className="px-4 py-2.5 bg-slate-50/50 border-b border-slate-200 space-y-2 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5 text-indigo-600" />
                ধাপভিত্তিক দ্রুত সদস্য অন্তর্ভুক্তি (শ্রেণি → শাখা → শিক্ষার্থী → পদবি → সংরক্ষণ)
              </span>
              <span className="text-[11px] font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                নির্বাচিত: {toBengaliNumber(selectedStudentIds.length)} জন
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <select
                aria-label="শ্রেণি নির্বাচন"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="px-2 py-1.5 border border-slate-300 rounded-md bg-white"
              >
                <option value="ALL">সকল শ্রেণি</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameBn || c.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="শাখা নির্বাচন"
                value={selectedSectionId}
                onChange={(e) => setSelectedSectionId(e.target.value)}
                className="px-2 py-1.5 border border-slate-300 rounded-md bg-white"
              >
                <option value="ALL">সকল শাখা</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameBn || s.name}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="নাম, রোল বা আইডি..."
                  className="w-full pl-7 pr-2 py-1.5 border border-slate-300 rounded-md bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center pt-1 text-xs">
              <select
                aria-label="পদবি নির্বাচন"
                value={selectedDesignation}
                onChange={(e) => setSelectedDesignation(e.target.value)}
                className="px-2 py-1.5 border border-slate-300 rounded-md bg-white"
              >
                {DESIGNATION_OPTIONS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.labelBn}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={joinDate}
                onChange={(e) => setJoinDate(e.target.value)}
                className="px-2 py-1.5 border border-slate-300 rounded-md bg-white"
              />

              <button
                type="button"
                disabled={!activeClub || selectedStudentIds.length === 0}
                onClick={handleBulkEnrollSave}
                className="px-3 py-1.5 bg-indigo-600 text-white rounded-md font-semibold hover:bg-indigo-700 disabled:opacity-50"
              >
                সদস্য হিসেবে সংরক্ষণ ({toBengaliNumber(selectedStudentIds.length)})
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="py-2 px-3 w-8">
                    <button
                      type="button"
                      onClick={handleToggleSelectAllVisible}
                      className="text-slate-500 hover:text-indigo-600"
                      title="দৃশ্যমান সকল যোগ্য শিক্ষার্থী নির্বাচন"
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                    </button>
                  </th>
                  <th className="py-2 px-2">রোল</th>
                  <th className="py-2 px-3">শিক্ষার্থীর নাম</th>
                  <th className="py-2 px-2">শ্রেণি ও শাখা</th>
                  <th className="py-2 px-2">অবস্থা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCandidateStudents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      নির্বাচিত ফিল্টারে কোনো শিক্ষার্থী পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  filteredCandidateStudents.map((st) => {
                    const isAlreadyMember = alreadyEnrolledActiveIds.has(st.id);
                    const isChecked = selectedStudentIds.includes(st.id);
                    return (
                      <tr
                        key={st.id}
                        onClick={() => !isAlreadyMember && handleToggleSelectStudent(st.id)}
                        className={`cursor-pointer ${
                          isAlreadyMember
                            ? 'bg-slate-50/70 opacity-60 cursor-not-allowed'
                            : isChecked
                            ? 'bg-indigo-50/60'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2 px-3">
                          {isAlreadyMember ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          ) : isChecked ? (
                            <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-300" />
                          )}
                        </td>
                        <td className="py-2 px-2 font-semibold text-slate-700">
                          {toBengaliNumber(st.roll)}
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-900">
                          {st.nameBn || st.name}
                          <span className="block text-[10px] text-slate-400">
                            ID: {st.studentId}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-slate-600">
                          {st.class} {st.section ? `(${st.section})` : ''}
                        </td>
                        <td className="py-2 px-2">
                          {isAlreadyMember ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-medium">
                              অন্তর্ভুক্ত
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400">নির্বাচনযোগ্য</span>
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

        {/* Right Panel: Selected Club's Session Member Register */}
        <div className="lg:col-span-6 flex flex-col min-h-0">
          {!activeClub ? (
            <div className="flex-1 flex items-center justify-center p-8 text-xs text-slate-400">
              উপরের বার থেকে একটি ক্লাব নির্বাচন করুন অথবা প্রস্তাবিত তালিকা থেকে ক্লাব গঠন করুন।
            </div>
          ) : (
            <>
              <div className="px-4 py-2.5 bg-slate-50/50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {activeClub.nameBn} — সদস্য রেজিস্টার ({toBengaliNumber(members.length)} জন)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    মডারেটর শিক্ষক:{' '}
                    {staffMap.get(activeClub.moderatorTeacherId)?.nameBn ||
                      staffMap.get(activeClub.moderatorTeacherId)?.name ||
                      'নির্ধারিত নয়'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="সদস্য খুঁজুন..."
                      className="pl-7 pr-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white w-36"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const sessionObj = academicSessions.find(
                          (s) => s.id === selectedSessionId
                        );
                        const sessionName =
                          sessionObj?.name ||
                          selectedSessionId.replace('session-', '');
                        await generateClubMemberRegisterPdf({
                          institution,
                          sessionName,
                          club: activeClub,
                          members: filteredMembers,
                          staff,
                        });
                        toast.success('ক্লাব সদস্য রেজিস্টার PDF ডাউনলোড সম্পন্ন হয়েছে।');
                      } catch (err: any) {
                        toast.error(err?.message || 'রেজিস্টার PDF তৈরি ব্যর্থ হয়েছে।');
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
                  >
                    <FileDown className="w-3.5 h-3.5" /> রেজিস্টার PDF
                  </button>
                  {(activeClub.isCustom || activeClub.sourceType === 'INSTITUTION') && (
                    <button
                      type="button"
                      onClick={async () => {
                        const confirmed = window.confirm(
                          `আপনি কি নিশ্চিত যে "${activeClub.nameBn}" ক্লাবটি মুছে ফেলতে চান? এতে ক্লাবের সকল সদস্যপদও মুছে যাবে।`
                        );
                        if (!confirmed) return;
                        try {
                          await ccaService.deleteClub(activeClub.id);
                          setSelectedClubId(null);
                          await onRefresh();
                          toast.success('ক্লাবটি সফলভাবে মুছে ফেলা হয়েছে।');
                        } catch (err: any) {
                          toast.error(err?.message || 'ক্লাব মুছতে ব্যর্থ হয়েছে।');
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 transition-colors"
                      title="ক্লাবটি মুছে ফেলুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> মুছুন
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setClubForm({
                        id: activeClub.id,
                        code: activeClub.code || '',
                        nameBn: activeClub.nameBn,
                        nameEn: activeClub.nameEn || '',
                        clubType: activeClub.clubType || 'CLUB',
                        moderatorTeacherId: activeClub.moderatorTeacherId,
                        assistantTeacherId: activeClub.assistantTeacherId || '',
                        establishedDate:
                          activeClub.establishedDate ||
                          new Date().toISOString().slice(0, 10),
                      });
                      setIsClubModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                  >
                    <Edit3 className="w-3 h-3" /> ক্লাব তথ্য
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="py-2 px-3">সদস্য নং</th>
                      <th className="py-2 px-3">শিক্ষার্থী (রোল ও শ্রেণি)</th>
                      <th className="py-2 px-3">পদবি</th>
                      <th className="py-2 px-3">যোগদান</th>
                      <th className="py-2 px-3">অবস্থা ও সম্পাদনা</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMembers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-slate-400">
                          এই শিক্ষাবর্ষে এই ক্লাবে এখনো কোনো সদস্য নিবন্ধিত নেই।
                        </td>
                      </tr>
                    ) : (
                      filteredMembers.map((m) => {
                        const isEditing = editingMemberId === m.id;
                        const desLabel =
                          m.designationBn ||
                          DESIGNATION_OPTIONS.find((d) => d.value === m.designation)
                            ?.labelBn.split(' (')[0] ||
                          m.designation;
                        return (
                          <tr key={m.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                              {m.memberRegNo}
                            </td>
                            <td className="py-2 px-3">
                              <div className="font-medium text-slate-900">
                                {m.studentNameBn || m.studentName}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                শ্রেণি: {m.historicalClassNameBn} • রোল:{' '}
                                {toBengaliNumber(m.historicalRoll)}
                              </div>
                            </td>
                            <td className="py-2 px-3">
                              {isEditing ? (
                                <select
                                  value={editingDesignation}
                                  onChange={(e) => setEditingDesignation(e.target.value)}
                                  className="px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                                >
                                  {DESIGNATION_OPTIONS.map((d) => (
                                    <option key={d.value} value={d.value}>
                                      {d.labelBn}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="font-medium text-indigo-700">
                                  {desLabel}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-500">
                              {toBengaliNumber(m.joinDate)}
                            </td>
                            <td className="py-2 px-3">
                              {isEditing ? (
                                <div className="flex items-center gap-1.5">
                                  <select
                                    value={editingStatus}
                                    onChange={(e) =>
                                      setEditingStatus(
                                        e.target.value as HydratedCcaClubMember['status']
                                      )
                                    }
                                    className="px-1.5 py-0.5 border border-slate-300 rounded text-[11px]"
                                  >
                                    <option value="active">সক্রিয়</option>
                                    <option value="inactive">নিষ্ক্রিয়</option>
                                    <option value="alumni">প্রাক্তন</option>
                                  </select>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        const opt = DESIGNATION_OPTIONS.find(
                                          (d) => d.value === editingDesignation
                                        );
                                        await ccaService.updateClubMember(m.id, {
                                          designation: editingDesignation,
                                          designationBn: opt?.labelBn.split(' (')[0],
                                          status: editingStatus,
                                        });
                                        setEditingMemberId(null);
                                        await loadMembers(
                                          activeClub.id,
                                          selectedSessionId
                                        );
                                        toast.success('সদস্যের তথ্য হালনাগাদ হয়েছে।');
                                      } catch (err: any) {
                                        toast.error(err?.message || 'হালনাগাদ ব্যর্থ।');
                                      }
                                    }}
                                    className="px-2 py-0.5 bg-indigo-600 text-white rounded text-[11px]"
                                  >
                                    সংরক্ষণ
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                      m.status === 'active'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {m.status === 'active' ? 'সক্রিয়' : m.status}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMemberId(m.id);
                                      setEditingDesignation(m.designation);
                                      setEditingStatus(m.status);
                                    }}
                                    className="text-indigo-600 hover:underline text-[11px]"
                                  >
                                    সম্পাদনা
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        const sessionObj = academicSessions.find(
                                          (s) => s.id === selectedSessionId
                                        );
                                        const sessionName =
                                          sessionObj?.name ||
                                          selectedSessionId.replace('session-', '');
                                        const profile =
                                          await ccaService.getStudentCcaProfileHydrated(
                                            m.studentId,
                                            selectedSessionId
                                          );
                                        await generateStudentCcaProfilePdf({
                                          institution,
                                          sessionName,
                                          ...profile,
                                          staff,
                                        });
                                        toast.success(
                                          'শিক্ষার্থীর সহ-পাঠক্রমিক প্রোফাইল PDF ডাউনলোড হয়েছে।'
                                        );
                                      } catch (err: any) {
                                        toast.error(
                                          err?.message || 'প্রোফাইল PDF তৈরি ব্যর্থ হয়েছে।'
                                        );
                                      }
                                    }}
                                    className="inline-flex items-center gap-0.5 text-emerald-700 hover:underline text-[11px] font-medium"
                                    title="শিক্ষার্থীর সহ-পাঠক্রমিক প্রোফাইল PDF"
                                  >
                                    <FileText className="w-3 h-3" /> প্রোফাইল PDF
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const confirmed = window.confirm(
                                        `আপনি কি "${m.studentNameBn || m.studentName}" শিক্ষার্থীকে এই ক্লাবের সদস্য তালিকা থেকে মুছে ফেলতে চান?`
                                      );
                                      if (!confirmed) return;
                                      try {
                                        await ccaService.deleteClubMember(m.id);
                                        await loadMembers(activeClub.id, selectedSessionId);
                                        toast.success('সদস্য পদ সফলভাবে মুছে ফেলা হয়েছে।');
                                      } catch (err: any) {
                                        toast.error(err?.message || 'সদস্য মুছতে ব্যর্থ হয়েছে।');
                                      }
                                    }}
                                    className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                                    title="সদস্য পদ মুছে ফেলুন"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modal: Create / Edit Club */}
      {isClubModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                {clubForm.id ? 'ক্লাব / ইউনিট সম্পাদনা' : 'নতুন ক্লাব / স্কাউট ইউনিট গঠন'}
              </h3>
              <button
                type="button"
                onClick={() => setIsClubModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveClub} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  ক্লাব বা ইউনিটের নাম (বাংলা) *
                </label>
                <input
                  type="text"
                  required
                  value={clubForm.nameBn}
                  onChange={(e) => setClubForm({ ...clubForm, nameBn: e.target.value })}
                  placeholder="যেমন: বিজ্ঞান ক্লাব / বাংলাদেশ স্কাউটস"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">সংক্ষিপ্ত কোড</label>
                  <input
                    type="text"
                    value={clubForm.code}
                    onChange={(e) => setClubForm({ ...clubForm, code: e.target.value })}
                    placeholder="যেমন: CLUB-SCI"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">প্রতিষ্ঠার তারিখ</label>
                  <input
                    type="date"
                    value={clubForm.establishedDate}
                    onChange={(e) =>
                      setClubForm({ ...clubForm, establishedDate: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  মডারেটর / দায়িত্বপ্রাপ্ত শিক্ষক *
                </label>
                <select
                  required
                  value={clubForm.moderatorTeacherId}
                  onChange={(e) =>
                    setClubForm({ ...clubForm, moderatorTeacherId: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                >
                  <option value="">শিক্ষক নির্বাচন করুন</option>
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.nameBn || st.name} ({st.designationBn || st.designation})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  সহকারী মডারেটর শিক্ষক (ঐচ্ছিক)
                </label>
                <select
                  value={clubForm.assistantTeacherId}
                  onChange={(e) =>
                    setClubForm({ ...clubForm, assistantTeacherId: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                >
                  <option value="">নির্ধারিত নয়</option>
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.nameBn || st.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsClubModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded-md text-slate-700"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 text-white rounded-md font-medium hover:bg-indigo-700"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
