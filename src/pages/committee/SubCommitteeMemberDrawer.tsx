import React, { useState, useMemo } from 'react';
import { 
  X, UserPlus, Trash2, CheckCircle2, AlertTriangle, 
  ShieldCheck, Phone, Mail, Award, User, Search, 
  ExternalLink, Sparkles, AlertCircle
} from 'lucide-react';
import { SubCommittee, SubCommitteeMember, StaffMember, ManagingCommitteeMember } from '../../types';
import { DEFAULT_ROLE_OPTIONS } from '../../data/defaultCommitteeData';
import { validateSexualHarassmentCommittee } from '../../utils/committeeUtils';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { toast } from '../../utils/toast';

interface SubCommitteeMemberDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  subCommittee: SubCommittee | null;
  onAddMember: (member: SubCommitteeMember) => void;
  onUpdateMember: (memberId: string, data: Partial<SubCommitteeMember>) => void;
  onDeleteMember: (memberId: string) => void;
  staff: StaffMember[];
  mcMembers: ManagingCommitteeMember[];
}

export const SubCommitteeMemberDrawer: React.FC<SubCommitteeMemberDrawerProps> = ({
  isOpen,
  onClose,
  subCommittee,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  staff = [],
  mcMembers = []
}) => {
  const [sourceType, setSourceType] = useState<'staff' | 'managing_committee' | 'external'>('staff');
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [selectedMcId, setSelectedMcId] = useState<string>('');
  const [staffSearchQuery, setStaffSearchQuery] = useState('');

  // External member fields
  const [externalName, setExternalName] = useState('');
  const [externalNameBn, setExternalNameBn] = useState('');
  const [externalDesignation, setExternalDesignation] = useState('');
  const [externalMobile, setExternalMobile] = useState('');
  const [externalGender, setExternalGender] = useState<'Male' | 'Female' | string>('Male');
  const [externalNid, setExternalNid] = useState('');

  // Role selection
  const [selectedRole, setSelectedRole] = useState<string>('member');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);

  const members = subCommittee?.members || [];

  // Sexual Harassment Validation
  const isSexualHarassment = subCommittee?.presetKey === 'sub_comm_sexual_harassment';
  const sexualHarassmentValidation = useMemo(() => {
    if (!isSexualHarassment || !subCommittee) return null;
    return validateSexualHarassmentCommittee(members);
  }, [isSexualHarassment, subCommittee, members]);

  // Filter staff by search query
  const filteredStaff = useMemo(() => {
    if (!staffSearchQuery.trim()) return staff;
    const q = staffSearchQuery.toLowerCase();
    return staff.filter(s => 
      (s.name && s.name.toLowerCase().includes(q)) ||
      (s.nameBn && s.nameBn.includes(q)) ||
      (s.designation && s.designation.toLowerCase().includes(q)) ||
      (s.designationBn && s.designationBn.includes(q))
    );
  }, [staff, staffSearchQuery]);

  if (!isOpen || !subCommittee) return null;

  const handleSelectStaff = (stId: string) => {
    setSelectedStaffId(stId);
    const selected = staff.find(s => s.id === stId);
    if (selected) {
      // Suggest role based on designation
      const isHead = selected.designationId === 'des_head_teacher' || selected.designation?.toLowerCase().includes('head');
      if (isHead) {
        setSelectedRole('convener');
      }
    }
  };

  const handleSelectMcMember = (mcId: string) => {
    setSelectedMcId(mcId);
    const selected = mcMembers.find(m => m.id === mcId);
    if (selected) {
      if (selected.role === 'president') {
        setSelectedRole('convener');
      }
    }
  };

  const handleAddMemberSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let newMember: SubCommitteeMember;
    const roleOpt = DEFAULT_ROLE_OPTIONS.find(r => r.value === selectedRole);
    const roleTitleBn = roleOpt ? roleOpt.labelBn.split(' ')[0] : 'সদস্য';
    const roleTitleEn = roleOpt?.roleTitleEn || 'Member';

    if (sourceType === 'staff') {
      const selected = staff.find(s => s.id === selectedStaffId);
      if (!selected) {
        toast.error('দয়া করে একজন শিক্ষক বা স্টাফ নির্বাচন করুন');
        return;
      }

      // Check if already in committee
      if (members.some(m => m.staffId === selected.id)) {
        toast.error('এই শিক্ষক/স্টাফ ইতিমধ্যে এই কমিটিতে যুক্ত আছেন');
        return;
      }

      newMember = {
        id: `scm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        subCommitteeId: subCommittee.id,
        sourceType: 'staff',
        staffId: selected.id,
        name: selected.name || '',
        nameBn: selected.nameBn || selected.name || '',
        role: selectedRole,
        roleTitleBn,
        roleTitleEn,
        designation: selected.designationBn || selected.designation || 'শিক্ষক',
        mobile: selected.mobile || '',
        email: selected.email || '',
        nid: selected.nid || '',
        gender: selected.gender || 'Male',
        photo: selected.photo,
        joiningDate: new Date().toISOString().split('T')[0],
        status: 'active'
      };
    } else if (sourceType === 'managing_committee') {
      const selected = mcMembers.find(m => m.id === selectedMcId);
      if (!selected) {
        toast.error('দয়া করে একজন ম্যানেজিং কমিটি সদস্য নির্বাচন করুন');
        return;
      }

      if (members.some(m => m.mcMemberId === selected.id)) {
        toast.error('এই সদস্য ইতিমধ্যে এই কমিটিতে যুক্ত আছেন');
        return;
      }

      newMember = {
        id: `scm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        subCommitteeId: subCommittee.id,
        sourceType: 'managing_committee',
        mcMemberId: selected.id,
        name: selected.name || '',
        nameBn: selected.nameBn || selected.name || '',
        role: selectedRole,
        roleTitleBn,
        roleTitleEn,
        designation: selected.roleTitleBn || selected.role || 'কমিটি সদস্য',
        mobile: selected.mobile || selected.phone || '',
        email: selected.email || '',
        nid: selected.nid || '',
        gender: selected.gender || 'Male',
        photo: selected.photo,
        joiningDate: new Date().toISOString().split('T')[0],
        status: 'active'
      };
    } else {
      if (!externalNameBn.trim() && !externalName.trim()) {
        toast.error('দয়া করে বহিরাগত সদস্যের নাম লিখুন');
        return;
      }

      newMember = {
        id: `scm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        subCommitteeId: subCommittee.id,
        sourceType: 'external',
        name: externalName.trim() || externalNameBn.trim(),
        nameBn: externalNameBn.trim() || externalName.trim(),
        role: selectedRole,
        roleTitleBn,
        roleTitleEn,
        isExternal: true,
        externalDesignation: externalDesignation.trim() || 'বহিরাগত সদস্য',
        designation: externalDesignation.trim() || 'বহিরাগত সদস্য',
        mobile: externalMobile.trim(),
        gender: externalGender,
        nid: externalNid.trim(),
        joiningDate: new Date().toISOString().split('T')[0],
        status: 'active'
      };
    }

    onAddMember(newMember);
    toast.success(`${newMember.nameBn || newMember.name} সফলভাবে যুক্ত হয়েছেন`);

    // Reset form
    setSelectedStaffId('');
    setSelectedMcId('');
    setExternalName('');
    setExternalNameBn('');
    setExternalDesignation('');
    setExternalMobile('');
    setExternalNid('');
  };

  const getRoleBadgeStyle = (role: string) => {
    switch (role) {
      case 'convener':
        return 'bg-amber-100 text-amber-900 border-amber-300 font-black';
      case 'member_secretary':
        return 'bg-emerald-100 text-emerald-900 border-emerald-300 font-black';
      case 'counselor_focal':
        return 'bg-purple-100 text-purple-900 border-purple-300 font-black';
      case 'advisor':
        return 'bg-indigo-100 text-indigo-900 border-indigo-300 font-bold';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200 font-medium';
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end transition-opacity">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col font-['Noto_Serif_Bengali']">
        
        {/* Drawer Header */}
        <div className="p-5 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">উপ-কমিটি সদস্য তালিকা</span>
              <span className="text-slate-300">•</span>
              <span className="text-xs font-bold text-emerald-800">{subCommittee.academicYear} সেশন</span>
            </div>
            <h2 className="text-lg font-black text-slate-900 mt-0.5 flex items-center gap-2">
              <span>{subCommittee.nameBn}</span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                {toBengaliNumber(members.length)} জন
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sexual Harassment Prevention Rule Banner (Special Validation) */}
        {isSexualHarassment && sexualHarassmentValidation && (
          <div className={`mx-5 mt-4 p-3.5 rounded-2xl border text-xs leading-relaxed ${
            sexualHarassmentValidation.isValid 
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}>
            <div className="flex items-start gap-2.5">
              {sexualHarassmentValidation.isValid ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="font-bold">
                  মাউশি ও মহামান্য হাইকোর্টের বাধ্যতামূলক নারী সুরক্ষা বিধিমালা:
                </p>
                <p>{sexualHarassmentValidation.message}</p>
                {!sexualHarassmentValidation.isValid && (
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] font-medium text-rose-800">
                    {sexualHarassmentValidation.details.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          
          {/* Section 1: Current Members List */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wide">
                কমিটিতে অন্তর্ভুক্ত সদস্যবৃন্দ ({toBengaliNumber(members.length)})
              </h3>
            </div>

            {members.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center bg-slate-50/50 space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                  <UserPlus className="w-6 h-6" />
                </div>
                <p className="text-xs font-bold text-slate-700">এখনো কোনো সদস্য যুক্ত করা হয়নি</p>
                <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                  নিচের ফর্ম থেকে আপনার বিদ্যালয়ের শিক্ষক, ম্যানেজিং কমিটি বা স্থানীয় কর্মকর্তা নির্বাচন করে কমিটিতে যুক্ত করুন।
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {members.map((m, idx) => (
                  <div 
                    key={m.id}
                    className="p-3 rounded-2xl border border-slate-200 bg-white hover:border-slate-300 transition-all flex items-center justify-between gap-3 shadow-2xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center text-slate-600 font-bold shrink-0">
                        {m.photo ? (
                          <img src={m.photo} alt={m.nameBn} className="w-full h-full object-cover" />
                        ) : (
                          <User className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black text-slate-900 truncate">
                            {m.nameBn || m.name}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] border ${getRoleBadgeStyle(m.role)}`}>
                            {m.roleTitleBn}
                          </span>
                          {m.isExternal && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] bg-purple-50 text-purple-700 border border-purple-200">
                              বহিরাগত
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-0.5">
                          <span>{m.designation || 'সদস্য'}</span>
                          {m.mobile && (
                            <>
                              <span>•</span>
                              <span className="flex items-center gap-1">
                                <Phone className="w-3 h-3 text-slate-400" />
                                {m.mobile}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`আপনি কি "${m.nameBn || m.name}" কে কমিটি থেকে সরাতে চান?`)) {
                            onDeleteMember(m.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                        title="সদস্য পদ থেকে অপসারণ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 2: Smart Member Picker & Adder Form */}
          <div className="p-4 rounded-3xl bg-slate-50 border border-slate-200/90 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-slate-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-700" />
                <span>নতুন সদস্য নির্বাচন ও যুক্তকরণ</span>
              </h3>
            </div>

            {/* Source Type Selector */}
            <div className="grid grid-cols-3 gap-1 bg-white p-1 rounded-xl border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setSourceType('staff')}
                className={`py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  sourceType === 'staff'
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                শিক্ষক / স্টাফ
              </button>
              <button
                type="button"
                onClick={() => setSourceType('managing_committee')}
                className={`py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  sourceType === 'managing_committee'
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ম্যানেজিং কমিটি
              </button>
              <button
                type="button"
                onClick={() => setSourceType('external')}
                className={`py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  sourceType === 'external'
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                বহিরাগত / অভিভাবক
              </button>
            </div>

            <form onSubmit={handleAddMemberSubmit} className="space-y-3.5">
              {/* SOURCE 1: STAFF DATABASE */}
              {sourceType === 'staff' && (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
                    <input
                      type="text"
                      placeholder="শিক্ষক বা স্টাফের নাম / পদবি দিয়ে খুঁজুন..."
                      value={staffSearchQuery}
                      onChange={e => setStaffSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-sans"
                    />
                  </div>

                  <div className="max-h-40 overflow-y-auto space-y-1 bg-white p-2 rounded-xl border border-slate-200">
                    {filteredStaff.length === 0 ? (
                      <p className="text-[11px] text-slate-400 text-center py-2">কোনো শিক্ষক পাওয়া যায়নি</p>
                    ) : (
                      filteredStaff.map(s => {
                        const isSelected = selectedStaffId === s.id;
                        return (
                          <div
                            key={s.id}
                            onClick={() => handleSelectStaff(s.id)}
                            className={`p-2 rounded-lg text-xs cursor-pointer flex items-center justify-between transition-all ${
                              isSelected
                                ? 'bg-emerald-50 border border-emerald-300 text-emerald-950 font-bold'
                                : 'hover:bg-slate-50 text-slate-700'
                            }`}
                          >
                            <div>
                              <span className="font-bold">{s.nameBn || s.name}</span>
                              <span className="text-[11px] text-slate-500 ml-2">
                                ({s.designationBn || s.designation || 'শিক্ষক'} • {s.gender === 'Female' ? 'নারী' : 'পুরুষ'})
                              </span>
                            </div>
                            {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-700" />}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* SOURCE 2: MANAGING COMMITTEE */}
              {sourceType === 'managing_committee' && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 block">
                    পরিচালনা পরিষদের সদস্য নির্বাচন করুন:
                  </label>
                  <select
                    value={selectedMcId}
                    onChange={e => handleSelectMcMember(e.target.value)}
                    className="w-full p-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 cursor-pointer"
                  >
                    <option value="">-- সদস্য নির্বাচন করুন --</option>
                    {mcMembers.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.nameBn || m.name} ({m.roleTitleBn || m.role} • {m.gender === 'Female' ? 'নারী' : 'পুরুষ'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* SOURCE 3: EXTERNAL MEMBER */}
              {sourceType === 'external' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        সদস্যের নাম (বাংলায়) *
                      </label>
                      <input
                        type="text"
                        placeholder="যেমন: জনাব মোঃ রফিকুল ইসলাম"
                        value={externalNameBn}
                        onChange={e => setExternalNameBn(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        পদবি বা পরিচয় *
                      </label>
                      <input
                        type="text"
                        placeholder="যেমন: উপজেলা শিক্ষা কর্মকর্তা / অভিভাবক"
                        value={externalDesignation}
                        onChange={e => setExternalDesignation(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        মোবাইল নম্বর
                      </label>
                      <input
                        type="text"
                        placeholder="017xxxxxxxx"
                        value={externalMobile}
                        onChange={e => setExternalMobile(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        লিঙ্গ *
                      </label>
                      <select
                        value={externalGender}
                        onChange={e => setExternalGender(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 cursor-pointer"
                      >
                        <option value="Male">পুরুষ</option>
                        <option value="Female">নারী</option>
                        <option value="Other">অন্যান্য</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        এনআইডি (NID)
                      </label>
                      <input
                        type="text"
                        placeholder="জাতীয় পরিচয়পত্র নং"
                        value={externalNid}
                        onChange={e => setExternalNid(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* ROLE ASSIGNMENT PICKER */}
              <div className="pt-1">
                <label className="text-xs font-black text-slate-800 block mb-1.5">
                  কমিটিতে দায়িত্ব / পদবি নির্ধারণ:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {DEFAULT_ROLE_OPTIONS.map(r => (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setSelectedRole(r.value)}
                      className={`p-2 rounded-xl text-xs font-bold border text-left transition-all cursor-pointer ${
                        selectedRole === r.value
                          ? 'bg-emerald-800 text-white border-emerald-800 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {r.labelBn}
                    </button>
                  ))}
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-black flex items-center justify-center gap-2 shadow-md shadow-emerald-900/20 transition-all cursor-pointer mt-2"
              >
                <UserPlus className="w-4 h-4" />
                <span>সদস্য হিসেবে যুক্ত করুন</span>
              </button>
            </form>
          </div>

        </div>

        {/* Drawer Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <p className="text-[11px] text-slate-500">
            পরিবর্তনসমূহ স্বয়ংক্রিয়ভাবে স্থানীয় অফলাইন ডাটাবেসে সংরক্ষিত হচ্ছে।
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-black transition-all cursor-pointer"
          >
            সম্পন্ন
          </button>
        </div>

      </div>
    </div>
  );
};
