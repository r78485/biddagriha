import React, { useState, useMemo } from 'react';
import { 
  Users, Plus, Search, Filter, ShieldCheck, 
  AlertTriangle, CheckCircle2, FileText, Printer, 
  Trash2, Edit3, Sparkles, BookOpen, Clock, 
  Calendar, ArrowRight, UserCheck, Phone, Check, X
} from 'lucide-react';
import { SubCommittee, SubCommitteeCategory, StaffMember, ManagingCommitteeMember } from '../../types';
import { 
  STANDARD_COMMITTEE_PRESETS, 
  SUB_COMMITTEE_CATEGORIES,
  MANDATORY_DSHE_PRESET_KEYS 
} from '../../data/defaultCommitteeData';
import { 
  validateSexualHarassmentCommittee, 
  calculateTenureDaysRemaining 
} from '../../utils/committeeUtils';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { SubCommitteeMemberDrawer } from './SubCommitteeMemberDrawer';
import { toast } from '../../utils/toast';

interface SubCommitteesHubProps {
  subCommittees: SubCommittee[];
  staff: StaffMember[];
  mcMembers: ManagingCommitteeMember[];
  academicYear: string;
  onAddSubCommittee: (subComm: SubCommittee) => void;
  onUpdateSubCommittee: (id: string, data: Partial<SubCommittee>) => void;
  onDeleteSubCommittee: (id: string) => void;
  onActivatePresets: (year: string, keys: string[]) => void;
  onScheduleMeeting: (subCommittee: SubCommittee) => void;
  onPrintOfficeOrder: (subCommittee: SubCommittee) => void;
}

export const SubCommitteesHub: React.FC<SubCommitteesHubProps> = ({
  subCommittees = [],
  staff = [],
  mcMembers = [],
  academicYear,
  onAddSubCommittee,
  onUpdateSubCommittee,
  onDeleteSubCommittee,
  onActivatePresets,
  onScheduleMeeting,
  onPrintOfficeOrder
}) => {
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Drawer state for members
  const [activeDrawerSubCommittee, setActiveDrawerSubCommittee] = useState<SubCommittee | null>(null);
  const [isMemberDrawerOpen, setIsMemberDrawerOpen] = useState(false);

  // Custom Committee Modal state
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [editingCommittee, setEditingCommittee] = useState<SubCommittee | null>(null);

  // Custom form fields
  const [customNameBn, setCustomNameBn] = useState('');
  const [customNameEn, setCustomNameEn] = useState('');
  const [customCategory, setCustomCategory] = useState<SubCommitteeCategory>('academic_internal');
  const [customDescriptionBn, setCustomDescriptionBn] = useState('');
  const [customOrderNo, setCustomOrderNo] = useState(`বিউবি/${academicYear}/অঃআ-`);
  const [customFormationBasis, setCustomFormationBasis] = useState<SubCommittee['formationBasis']>('headmaster_order');

  // Filter committees for current academic year
  const sessionCommittees = useMemo(() => {
    return subCommittees.filter(c => c.academicYear === academicYear);
  }, [subCommittees, academicYear]);

  // Which presets are formed vs missing for current session
  const presetStatus = useMemo(() => {
    const formedKeys = new Set(sessionCommittees.map(c => c.presetKey || c.code));
    const missingPresets = STANDARD_COMMITTEE_PRESETS.filter(p => !formedKeys.has(p.presetKey));
    return {
      formedCount: sessionCommittees.length,
      totalPresets: STANDARD_COMMITTEE_PRESETS.length,
      missingPresets
    };
  }, [sessionCommittees]);

  // Filtered committees display
  const filteredCommittees = useMemo(() => {
    return sessionCommittees.filter(c => {
      if (activeCategoryFilter !== 'all' && c.category !== activeCategoryFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const convener = c.members?.find(m => m.role === 'convener');
        const matchTitle = (c.nameBn && c.nameBn.includes(q)) || (c.name && c.name.toLowerCase().includes(q));
        const matchConvener = convener && ((convener.nameBn && convener.nameBn.includes(q)) || (convener.name && convener.name.toLowerCase().includes(q)));
        return matchTitle || matchConvener;
      }
      return true;
    });
  }, [sessionCommittees, activeCategoryFilter, searchQuery]);

  // Handle 1-click activate preset
  const handleActivateSinglePreset = (presetKey: string) => {
    onActivatePresets(academicYear, [presetKey]);
    const preset = STANDARD_COMMITTEE_PRESETS.find(p => p.presetKey === presetKey);
    toast.success(`"${preset?.nameBn || presetKey}" সফলভাবে সক্রিয় করা হয়েছে`);
  };

  const handleActivateAllPresets = () => {
    const missingKeys = presetStatus.missingPresets.map(p => p.presetKey);
    if (missingKeys.length === 0) {
      toast.info('সকল স্ট্যান্ডার্ড উপ-কমিটি ইতিমধ্যে গঠিত হয়েছে');
      return;
    }
    onActivatePresets(academicYear, missingKeys);
    toast.success(`সকল (${toBengaliNumber(missingKeys.length)}টি) স্ট্যান্ডার্ড উপ-কমিটি সক্রিয় করা হয়েছে`);
  };

  // Open member drawer
  const handleOpenMembers = (committee: SubCommittee) => {
    setActiveDrawerSubCommittee(committee);
    setIsMemberDrawerOpen(true);
  };

  // Open custom modal
  const handleOpenCustomModal = (commToEdit?: SubCommittee) => {
    if (commToEdit) {
      setEditingCommittee(commToEdit);
      setCustomNameBn(commToEdit.nameBn);
      setCustomNameEn(commToEdit.name);
      setCustomCategory(commToEdit.category);
      setCustomDescriptionBn(commToEdit.descriptionBn || '');
      setCustomOrderNo(commToEdit.orderNo || '');
      setCustomFormationBasis(commToEdit.formationBasis);
    } else {
      setEditingCommittee(null);
      setCustomNameBn('');
      setCustomNameEn('');
      setCustomCategory('academic_internal');
      setCustomDescriptionBn('');
      setCustomOrderNo(`বিউবি/${academicYear}/অঃআ-`);
      setCustomFormationBasis('headmaster_order');
    }
    setIsCustomModalOpen(true);
  };

  const handleSaveCustomCommittee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customNameBn.trim()) {
      toast.error('কমিটির বাংলা নাম আবশ্যক');
      return;
    }

    const nowStr = new Date().toISOString().split('T')[0];

    if (editingCommittee) {
      onUpdateSubCommittee(editingCommittee.id, {
        nameBn: customNameBn.trim(),
        name: customNameEn.trim() || customNameBn.trim(),
        category: customCategory,
        descriptionBn: customDescriptionBn.trim(),
        orderNo: customOrderNo.trim(),
        formationBasis: customFormationBasis
      });
      toast.success('কমিটির তথ্য সফলভাবে হালনাগাদ করা হয়েছে');
    } else {
      const newSub: SubCommittee = {
        id: `sub_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        category: customCategory,
        name: customNameEn.trim() || customNameBn.trim(),
        nameBn: customNameBn.trim(),
        descriptionBn: customDescriptionBn.trim(),
        formationDate: nowStr,
        orderNo: customOrderNo.trim(),
        formationBasis: customFormationBasis,
        formationBasisBn: customFormationBasis === 'mc_resolution' 
          ? 'ম্যানেজিং কমিটির রেজুলেশন অনুযায়ী'
          : customFormationBasis === 'dshe_circular' 
          ? 'মাউশি পরিপত্র মোতাবেক' 
          : 'প্রধান শিক্ষকের অফিস আদেশ অনুযায়ী',
        status: 'active',
        academicYear: academicYear,
        members: []
      };
      onAddSubCommittee(newSub);
      toast.success(`"${newSub.nameBn}" সফলভাবে তৈরি হয়েছে`);
    }

    setIsCustomModalOpen(false);
  };

  const handleDeleteCommittee = (commId: string, nameBn: string) => {
    if (confirm(`আপনি কি নিশ্চিতভাবে "${nameBn}" উপ-কমিটি মুছে ফেলতে চান?`)) {
      onDeleteSubCommittee(commId);
      toast.success('উপ-কমিটি সফলভাবে মুছে ফেলা হয়েছে');
    }
  };

  return (
    <div id="sub-committees-hub-root" className="space-y-6 font-['Noto_Serif_Bengali']">
      
      {/* 1. Header & Controls */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">কমিটি ব্যবস্থাপনা</span>
            <span className="text-xs text-slate-300">›</span>
            <span className="text-xs font-bold text-emerald-800">উপ-কমিটি ও বিশেষ কমিটি হাব</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
            উপ-কমিটি ও বিশেষ কমিটি প্রশাসন ({toBengaliNumber(sessionCommittees.length)}টি সক্রিয়)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            মাউশি পরিপত্র ও শিক্ষা বোর্ড নির্দেশিত আর্থিক, সুরক্ষা ও অভ্যন্তরীণ কমিটি বাস্তবায়ন হাব ({academicYear} সেশন)
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {presetStatus.missingPresets.length > 0 && (
            <button
              type="button"
              onClick={handleActivateAllPresets}
              className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
              title="সকল বাকি স্ট্যান্ডার্ড উপ-কমিটি ১-ক্লিকে সক্রিয় করুন"
            >
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>স্ট্যান্ডার্ড প্রিসেট স্বয়ংক্রিয় সক্রিয়করণ</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleOpenCustomModal()}
            className="px-4 py-2 text-xs font-black text-white bg-emerald-800 hover:bg-emerald-900 rounded-xl transition-all shadow-md shadow-emerald-900/20 cursor-pointer flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন উপ-কমিটি তৈরি</span>
          </button>
        </div>
      </div>

      {/* 2. 1-Click Smart Preset Recommendation Banner (If any missing) */}
      {presetStatus.missingPresets.length > 0 && (
        <div className="bg-white p-5 rounded-3xl border border-amber-200/90 shadow-sm space-y-3 bg-amber-50/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
              <h3 className="text-xs font-black text-amber-950 uppercase tracking-wide">
                ১-ক্লিক প্রিসেট: অবশিষ্ট স্ট্যান্ডার্ড কমিটি ({toBengaliNumber(presetStatus.missingPresets.length)}টি বাকি)
              </h3>
            </div>
            <span className="text-[11px] text-amber-800 font-medium">
              টাইপ না করে সরাসরি বাটন চেপে কমিটি সক্রিয় করুন
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {presetStatus.missingPresets.slice(0, 6).map(preset => (
              <button
                key={preset.presetKey}
                type="button"
                onClick={() => handleActivateSinglePreset(preset.presetKey)}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-slate-800 hover:text-emerald-900 border border-slate-200 hover:border-emerald-300 text-xs font-bold shrink-0 flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer group"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-700 group-hover:scale-110 transition-transform" />
                <span>{preset.nameBn}</span>
                {preset.isMandatoryProtection && (
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" title="সরকারি বাধ্যতামূলক" />
                )}
              </button>
            ))}
            {presetStatus.missingPresets.length > 6 && (
              <button
                type="button"
                onClick={handleActivateAllPresets}
                className="px-3 py-1.5 rounded-xl bg-emerald-800 text-white text-xs font-black shrink-0 hover:bg-emerald-900 transition-all cursor-pointer"
              >
                + আরও {toBengaliNumber(presetStatus.missingPresets.length - 6)}টি বাকি
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. Category Filter Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/90 shadow-sm">
        
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveCategoryFilter('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeCategoryFilter === 'all'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            সব কমিটি ({toBengaliNumber(sessionCommittees.length)})
          </button>

          {SUB_COMMITTEE_CATEGORIES.map(cat => {
            const count = sessionCommittees.filter(c => c.category === cat.id).length;
            const isActive = activeCategoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategoryFilter(cat.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>{cat.nameBn}</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  {toBengaliNumber(count)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Bar */}
        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="কমিটির নাম বা আহ্বায়ক দিয়ে খুঁজুন..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-sans"
          />
        </div>
      </div>

      {/* 4. Sub-Committee Cards Grid */}
      {filteredCommittees.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Users className="w-8 h-8" />
          </div>
          <div className="max-w-sm mx-auto space-y-1">
            <h3 className="text-base font-black text-slate-900">কোনো উপ-কমিটি পাওয়া যায়নি</h3>
            <p className="text-xs text-slate-500">
              {searchQuery ? 'আপনার অনুসন্ধানের সাথে মিলে এমন কোনো উপ-কমিটি নেই।' : 'এই ক্যাটাগরিতে এখনো কোনো উপ-কমিটি সক্রিয় করা হয়নি।'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleActivateAllPresets}
            className="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-black shadow-md shadow-emerald-900/20 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>স্ট্যান্ডার্ড প্রিসেট লোড করুন</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCommittees.map(comm => {
            const members = comm.members || [];
            const convener = members.find(m => m.role === 'convener') || members[0];
            const secretary = members.find(m => m.role === 'member_secretary');
            const counselor = members.find(m => m.role === 'counselor_focal');

            // Category style
            const catMeta = SUB_COMMITTEE_CATEGORIES.find(c => c.id === comm.category) || SUB_COMMITTEE_CATEGORIES[0];

            // Special Sexual Harassment validation
            const isSexualHarassment = comm.presetKey === 'sub_comm_sexual_harassment';
            const shValidation = isSexualHarassment ? validateSexualHarassmentCommittee(members) : null;

            return (
              <div
                key={comm.id}
                className={`bg-white rounded-3xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden border-t-4 ${
                  comm.isMandatoryProtection ? 'border-t-rose-500' : 'border-t-emerald-700'
                }`}
              >
                {/* Card Top */}
                <div className="p-5 space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${catMeta.badgeColor}`}>
                      {catMeta.nameBn}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {comm.isMandatoryProtection && (
                        <span className="px-2 py-0.5 rounded-md text-[9px] font-black bg-rose-100 text-rose-800 border border-rose-200">
                          বাধ্যতামূলক
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-slate-100 text-slate-700">
                        {toBengaliNumber(members.length)} জন সদস্য
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-black text-slate-900 tracking-tight leading-snug">
                      {comm.nameBn}
                    </h3>
                    {comm.descriptionBn && (
                      <p className="text-[11px] text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                        {comm.descriptionBn}
                      </p>
                    )}
                  </div>

                  {/* Sexual Harassment Prevention Rule Status Alert */}
                  {isSexualHarassment && (
                    <div className={`p-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-2 ${
                      shValidation?.isValid 
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}>
                      {shValidation?.isValid ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <span className="truncate">
                        {shValidation?.isValid ? 'মাউশি নারী সুরক্ষা বিধি সম্মত' : 'সতর্কতা: প্রধান বা সংখ্যাগরিষ্ঠ নারী আবশ্যক'}
                      </span>
                    </div>
                  )}

                  {/* Key Officers Preview */}
                  <div className="space-y-2 pt-1 border-t border-slate-100">
                    {/* Convener */}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[11px] font-bold text-slate-400">আহ্বায়ক:</span>
                      <span className="font-bold text-slate-800 truncate max-w-[170px]">
                        {convener ? (convener.nameBn || convener.name) : 'নির্ধারিত হয়নি'}
                      </span>
                    </div>

                    {/* Member Secretary */}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[11px] font-bold text-slate-400">সদস্য-সচিব:</span>
                      <span className="font-bold text-slate-800 truncate max-w-[170px]">
                        {secretary ? (secretary.nameBn || secretary.name) : 'নির্ধারিত হয়নি'}
                      </span>
                    </div>

                    {/* Counselor Tag if applicable */}
                    {counselor && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[11px] font-bold text-purple-600">কাউন্সেলর:</span>
                        <span className="font-bold text-purple-900 truncate max-w-[170px]">
                          {counselor.nameBn || counselor.name}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Order / Memo No */}
                  <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
                    <span>স্মারক: {comm.orderNo || '-'}</span>
                    <span>গঠন: {comm.formationDate || '-'}</span>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="p-3 border-t border-slate-100 bg-slate-50/70 rounded-b-3xl flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenMembers(comm)}
                    className="flex-1 py-1.5 px-2.5 rounded-xl bg-white hover:bg-emerald-50 text-slate-800 hover:text-emerald-900 border border-slate-200 hover:border-emerald-300 text-xs font-bold transition-all shadow-2xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 text-emerald-700" />
                    <span>সদস্য তালিকা</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onScheduleMeeting(comm)}
                    className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-all shadow-2xs cursor-pointer"
                    title="এই কমিটির সভার নোটিশ জারি করুন"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-600" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onPrintOfficeOrder(comm)}
                    className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-all shadow-2xs cursor-pointer"
                    title="কমিটি গঠনের অফিস আদেশ প্রিন্ট করুন"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-600" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenCustomModal(comm)}
                    className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-all shadow-2xs cursor-pointer"
                    title="কমিটির তথ্য সম্পাদনা করুন"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteCommittee(comm.id, comm.nameBn)}
                    className="p-2 rounded-xl bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 hover:border-rose-200 transition-all shadow-2xs cursor-pointer"
                    title="কমিটি অপসারণ করুন"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* Member Management Slide-over Drawer */}
      {isMemberDrawerOpen && activeDrawerSubCommittee && (
        <SubCommitteeMemberDrawer
          isOpen={isMemberDrawerOpen}
          onClose={() => {
            setIsMemberDrawerOpen(false);
            setActiveDrawerSubCommittee(null);
          }}
          subCommittee={
            subCommittees.find(c => c.id === activeDrawerSubCommittee.id) || activeDrawerSubCommittee
          }
          onAddMember={(member) => {
            const current = subCommittees.find(c => c.id === activeDrawerSubCommittee.id) || activeDrawerSubCommittee;
            const updatedMembers = [...(current.members || []), member];
            onUpdateSubCommittee(current.id, { members: updatedMembers });
            setActiveDrawerSubCommittee({ ...current, members: updatedMembers });
          }}
          onUpdateMember={(memberId, data) => {
            const current = subCommittees.find(c => c.id === activeDrawerSubCommittee.id) || activeDrawerSubCommittee;
            const updatedMembers = (current.members || []).map(m => m.id === memberId ? { ...m, ...data } : m);
            onUpdateSubCommittee(current.id, { members: updatedMembers });
            setActiveDrawerSubCommittee({ ...current, members: updatedMembers });
          }}
          onDeleteMember={(memberId) => {
            const current = subCommittees.find(c => c.id === activeDrawerSubCommittee.id) || activeDrawerSubCommittee;
            const updatedMembers = (current.members || []).filter(m => m.id !== memberId);
            onUpdateSubCommittee(current.id, { members: updatedMembers });
            setActiveDrawerSubCommittee({ ...current, members: updatedMembers });
          }}
          staff={staff}
          mcMembers={mcMembers}
        />
      )}

      {/* Custom Committee Creator / Editor Modal */}
      {isCustomModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                {editingCommittee ? 'উপ-কমিটি সম্পাদনা' : 'নতুন বিশেষ উপ-কমিটি তৈরি'}
              </h3>
              <button
                type="button"
                onClick={() => setIsCustomModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomCommittee} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  কমিটির নাম (বাংলায়) *
                </label>
                <input
                  type="text"
                  placeholder="যেমন: বিজ্ঞান মেলা উদযাপন কমিটি"
                  value={customNameBn}
                  onChange={e => setCustomNameBn(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    ক্যাটাগরি *
                  </label>
                  <select
                    value={customCategory}
                    onChange={e => setCustomCategory(e.target.value as SubCommitteeCategory)}
                    className="w-full p-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 cursor-pointer"
                  >
                    {SUB_COMMITTEE_CATEGORIES.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.nameBn}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    গঠনের ভিত্তি *
                  </label>
                  <select
                    value={customFormationBasis}
                    onChange={e => setCustomFormationBasis(e.target.value as any)}
                    className="w-full p-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 cursor-pointer"
                  >
                    <option value="headmaster_order">প্রধান শিক্ষকের অফিস আদেশ</option>
                    <option value="mc_resolution">ম্যানেজিং কমিটির রেজুলেশন</option>
                    <option value="dshe_circular">মাউশি / মন্ত্রণালয় পরিপত্র</option>
                    <option value="general">সাধারণ সভা সিদ্ধান্ত</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  অফিস আদেশ / স্মারক নং
                </label>
                <input
                  type="text"
                  placeholder="বিউবি/২০২৬/অঃআ-০১"
                  value={customOrderNo}
                  onChange={e => setCustomOrderNo(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  কমিটির উদ্দেশ্য ও কার্যপরিধি (সংক্ষেপে)
                </label>
                <textarea
                  rows={3}
                  placeholder="কমিটির প্রধান দায়িত্ব ও লক্ষ্য উল্লেখ করুন..."
                  value={customDescriptionBn}
                  onChange={e => setCustomDescriptionBn(e.target.value)}
                  className="w-full p-3 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCustomModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-black shadow-md shadow-emerald-900/20"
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
