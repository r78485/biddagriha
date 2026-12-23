import React, { useState, useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { useMasterData } from '../../hooks/useMasterData';
import { ManagingCommitteeInfo, ManagingCommitteeMember, CommitteeMeeting, SubCommittee } from '../../types';
import { 
  Users, UserPlus, Calendar, Award, ShieldCheck, 
  Phone, Mail, MapPin, Printer, Download, Edit3, 
  Trash2, Plus, CheckCircle2, Clock, FileText, 
  Search, Filter, AlertTriangle, Sparkles, ChevronRight, 
  Check, Eye, User, FileCheck, Building, ShieldAlert, 
  GraduationCap, BookOpen, History, Share2, Layers
} from 'lucide-react';
import { toast } from '../../utils/toast';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { CommitteeInfoModal } from './CommitteeInfoModal';
import { CommitteeMemberModal } from './CommitteeMemberModal';
import { CommitteeElectionWorkflow } from './CommitteeElectionWorkflow';
import { CommitteeDashboard } from './CommitteeDashboard';
import { MainManagingCommitteeView } from './MainManagingCommitteeView';
import { SubCommitteesHub } from './SubCommitteesHub';
import { MeetingsResolutionsManager } from './MeetingsResolutionsManager';
import { CommitteeInspectionPrintKit } from './CommitteeInspectionPrintKit';
import { CommitteeArchiveView } from './CommitteeArchiveView';
import { CommitteePolicyGuideModal } from './CommitteePolicyGuideModal';
import { CommitteeMemberSocialCardModal } from './CommitteeMemberSocialCardModal';
import { CommitteeDirectEntryModal } from './modals/CommitteeDirectEntryModal';

export type CommitteeTab = 
  | 'overview' 
  | 'main_mc' 
  | 'sub_committees' 
  | 'meetings_resolutions' 
  | 'inspection_docs' 
  | 'archive' 
  | 'formation';

export const CommitteeModule: React.FC = () => {
  const { 
    managingCommittee, 
    managingCommitteesList = [],
    subCommittees = [],
    staff = [],
    academicSessions = [],
    institution,
    updateManagingCommittee, 
    saveManagingCommitteeRecord,
    addCommitteeMember, 
    updateCommitteeMember, 
    deleteCommitteeMember,
    addSubCommittee,
    updateSubCommittee,
    deleteSubCommittee,
    activatePresetSubCommittees,
    cloneCommitteesToNewSession
  } = useAppStore();

  const { categoryMap } = useMasterData();
  const committeeTypes = categoryMap.committeeType || [];

  // Active sub-tab state
  const [activeTab, setActiveTab] = useState<CommitteeTab>('overview');

  // Print Kit Inspection initial sub-committee or template state
  const [inspectionTargetSubId, setInspectionTargetSubId] = useState<string | undefined>(undefined);
  const [inspectionTemplate, setInspectionTemplate] = useState<'office_order' | 'wall_chart' | 'board_gazette'>('office_order');

  // Modals state
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<ManagingCommitteeMember | null>(null);

  // Policy Guide Modal
  const [isPolicyGuideOpen, setIsPolicyGuideOpen] = useState(false);
  const [policyGuideTopic, setPolicyGuideTopic] = useState('overview');

  // Social Profile Card Modal
  const [isSocialCardOpen, setIsSocialCardOpen] = useState(false);
  const [socialCardMember, setSocialCardMember] = useState<ManagingCommitteeMember | null>(null);

  // Direct Entry Modal
  const [isDirectEntryModalOpen, setIsDirectEntryModalOpen] = useState(false);
  const [directEntryInitialData, setDirectEntryInitialData] = useState<ManagingCommitteeInfo | null>(null);

  // Selected Committee Term / Year
  const currentYear = managingCommittee?.year || String(new Date().getFullYear());
  const [selectedTerm, setSelectedTerm] = useState<string>(currentYear);

  // Terms list from historical records + current
  const termsList = useMemo(() => {
    const set = new Set<string>();
    if (managingCommittee?.year) set.add(managingCommittee.year);
    if (managingCommitteesList) {
      managingCommitteesList.forEach(c => {
        if (c.year) set.add(c.year);
      });
    }
    subCommittees.forEach(sc => {
      if (sc.academicYear) set.add(sc.academicYear);
    });
    if (set.size === 0) set.add(String(new Date().getFullYear()));
    return Array.from(set).sort().reverse();
  }, [managingCommittee, managingCommitteesList, subCommittees]);

  // Active committee record calculation
  const committee: ManagingCommitteeInfo = useMemo(() => {
    if (managingCommitteesList && managingCommitteesList.length > 0) {
      const matched = managingCommitteesList.find(c => c.year === selectedTerm);
      if (matched) return matched;
    }
    return managingCommittee || {
      id: '',
      name: '',
      nameBn: '',
      title: '',
      titleBn: '',
      type: 'regular',
      year: selectedTerm,
      hasCommittee: false,
      approvalDate: '',
      approvalResolutionNo: '',
      resolutionNo: '',
      startDate: '',
      endDate: '',
      status: 'active',
      members: []
    };
  }, [selectedTerm, managingCommitteesList, managingCommittee]);

  const members = committee.members || [];

  // Handlers for Member management
  const handleOpenAddMember = () => {
    setEditingMember(null);
    setIsMemberModalOpen(true);
  };

  const handleOpenEditMember = (member: ManagingCommitteeMember) => {
    setEditingMember(member);
    setIsMemberModalOpen(true);
  };

  const handleSaveMember = (member: ManagingCommitteeMember) => {
    const existingMembers = committee.members || [];
    const nextMembers = editingMember
      ? existingMembers.map((m) => (m.id === member.id ? { ...m, ...member } : m))
      : [...existingMembers, member];

    // Update the currently viewed selectedTerm committee directly so term-switched committees stay 100% synced
    if (committee.id && managingCommittee?.id && committee.id !== managingCommittee.id) {
      updateManagingCommittee({
        ...committee,
        hasCommittee: true,
        status: !committee.status || committee.status === 'none' ? 'active' : committee.status,
        members: nextMembers,
      });
    } else if (editingMember) {
      updateCommitteeMember(member.id, member);
    } else {
      addCommitteeMember(member);
    }
    toast.success(
      editingMember ? 'সদস্যের তথ্য সফলভাবে আপডেট হয়েছে' : 'নতুন সদস্য সফলভাবে যুক্ত হয়েছে'
    );
    setIsMemberModalOpen(false);
  };

  const handleDeleteMember = (memberId: string) => {
    const member = members.find(m => m.id === memberId);
    const memberName = member ? (member.nameBn || member.name) : 'এই';
    if (confirm(`আপনি কি নিশ্চিতভাবে "${memberName}" সদস্যকে পরিষদ থেকে অপসারণ করতে চান?`)) {
      if (committee.id && managingCommittee?.id && committee.id !== managingCommittee.id) {
        updateManagingCommittee({
          ...committee,
          members: members.filter((m) => m.id !== memberId),
        });
      } else {
        deleteCommitteeMember(memberId);
      }
      toast.success('সদস্যকে সফলভাবে অপসারণ করা হয়েছে');
    }
  };

  const handleSaveCommitteeInfo = (updatedInfo: Partial<ManagingCommitteeInfo>) => {
    const resolvedStatus =
      updatedInfo.status && updatedInfo.status !== 'none'
        ? updatedInfo.status
        : committee.status && committee.status !== 'none'
        ? committee.status
        : 'active';
    const merged: ManagingCommitteeInfo = {
      ...committee,
      ...updatedInfo,
      id: committee.id || `comm_${Date.now()}`,
      year: updatedInfo.year || committee.year || selectedTerm,
      hasCommittee: updatedInfo.hasCommittee ?? true,
      status: resolvedStatus,
      members: committee.members || []
    };
    updateManagingCommittee(merged);
    if (merged.year) {
      setSelectedTerm(merged.year);
    }
    toast.success('কমিটির প্রোফাইল তথ্য সংরক্ষিত হয়েছে');
  };

  // Update meetings & decisions in Zustand store
  const handleUpdateCommitteeMeetings = (updatedFields: Partial<ManagingCommitteeInfo>) => {
    const merged: ManagingCommitteeInfo = {
      ...committee,
      ...updatedFields
    };
    updateManagingCommittee(merged);
    toast.success('সভার তথ্য ও রেজুলেশন সফলভাবে সংরক্ষিত হয়েছে');
  };

  // Complete Formation Pipeline callback
  const handleCompleteFormation = (newCommittee: ManagingCommitteeInfo) => {
    updateManagingCommittee(newCommittee);
    saveManagingCommitteeRecord(newCommittee);
    if (newCommittee.year) {
      setSelectedTerm(newCommittee.year);
    }
    setActiveTab('overview');
    toast.success('নতুন কমিটি সফলভাবে গঠিত ও সক্রিয় পরিষদ হিসেবে সংরক্ষিত হয়েছে');
  };

  // Policy Guide Modal opener
  const handleOpenPolicyGuide = (topicKey: string) => {
    setPolicyGuideTopic(topicKey);
    setIsPolicyGuideOpen(true);
  };

  // Social Card Modal opener
  const handleOpenSocialCard = (member: ManagingCommitteeMember) => {
    setSocialCardMember(member);
    setIsSocialCardOpen(true);
  };

  // Direct Entry Save
  const handleSaveDirectEntry = (newCommittee: Partial<ManagingCommitteeInfo>) => {
    const record: ManagingCommitteeInfo = {
      ...(newCommittee as ManagingCommitteeInfo),
      hasCommittee: true,
      status:
        newCommittee.status && newCommittee.status !== 'none' ? newCommittee.status : 'active',
    };
    if (record.approvalResolutionNo && record.approvalDate) {
      saveManagingCommitteeRecord(record);
    } else {
      updateManagingCommittee(record);
    }
    if (record.year) {
      setSelectedTerm(record.year);
    }
    setActiveTab('overview');
  };

  // Print inspection order trigger
  const handlePrintSubCommitteeOfficeOrder = (subComm: SubCommittee) => {
    setInspectionTargetSubId(subComm.id);
    setInspectionTemplate('office_order');
    setActiveTab('inspection_docs');
  };

  const handlePrintWallChart = () => {
    setInspectionTemplate('wall_chart');
    setActiveTab('inspection_docs');
  };

  const handlePrintBoardGazette = () => {
    setInspectionTemplate('board_gazette');
    setActiveTab('inspection_docs');
  };

  return (
    <div className="space-y-6 pb-12">
      
      {/* ============================================================ */}
      {/* 1. TOP COMMAND BAR & TABBED WORKSPACE NAVIGATION */}
      {/* ============================================================ */}
      <div className="bg-white p-2.5 sm:p-3 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 print:hidden">
        
        {/* Navigation Tabs (Zero-Friction 1-Click Switcher) */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          
          {/* TAB 1: OVERVIEW COMMAND DASHBOARD */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'overview'
                ? 'bg-emerald-800 text-white shadow-md shadow-emerald-900/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>কমান্ড ড্যাশবোর্ড</span>
          </button>

          {/* TAB 2: MAIN MANAGING COMMITTEE */}
          <button
            type="button"
            onClick={() => setActiveTab('main_mc')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'main_mc'
                ? 'bg-emerald-800 text-white shadow-md shadow-emerald-900/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Building className="w-4 h-4" />
            <span>মূল পরিচালনা পর্ষদ</span>
          </button>

          {/* TAB 3: SUB-COMMITTEES HUB */}
          <button
            type="button"
            onClick={() => setActiveTab('sub_committees')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'sub_committees'
                ? 'bg-emerald-800 text-white shadow-md shadow-emerald-900/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>উপ-কমিটি হাব</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
              activeTab === 'sub_committees' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
            }`}>
              {toBengaliNumber(subCommittees.filter(c => c.academicYear === selectedTerm).length)}
            </span>
          </button>

          {/* TAB 4: MEETINGS & RESOLUTIONS */}
          <button
            type="button"
            onClick={() => setActiveTab('meetings_resolutions')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'meetings_resolutions'
                ? 'bg-emerald-800 text-white shadow-md shadow-emerald-900/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>সভা ও রেজুলেশন বহি</span>
          </button>

          {/* TAB 5: INSPECTION & PRINT KIT */}
          <button
            type="button"
            onClick={() => {
              setInspectionTemplate('office_order');
              setActiveTab('inspection_docs');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'inspection_docs'
                ? 'bg-emerald-800 text-white shadow-md shadow-emerald-900/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>পরিদর্শন ও প্রিন্ট কিট</span>
          </button>

          {/* TAB 6: HISTORICAL ARCHIVE */}
          <button
            type="button"
            onClick={() => setActiveTab('archive')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'archive'
                ? 'bg-emerald-800 text-white shadow-md shadow-emerald-900/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <History className="w-4 h-4" />
            <span>আর্কাইভ</span>
          </button>

          {/* TAB 7: ELECTION WORKFLOW PIPELINE */}
          <button
            type="button"
            onClick={() => setActiveTab('formation')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'formation'
                ? 'bg-emerald-800 text-white shadow-md shadow-emerald-900/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>গঠন পাইপলাইন</span>
          </button>

        </div>

        {/* Right side Session & Helper Controls */}
        <div className="flex items-center gap-2.5 self-end md:self-center shrink-0">
          
          {/* Term Selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-[11px] font-bold text-slate-400 uppercase">সেশন:</span>
            <select
              value={selectedTerm}
              onChange={e => setSelectedTerm(e.target.value)}
              className="bg-transparent font-bold text-slate-800 text-xs focus:outline-none cursor-pointer"
            >
              {termsList.map(t => (
                <option key={t} value={t}>{t} সেশন</option>
              ))}
            </select>
          </div>

          {/* Module Guideline Button */}
          <button
            type="button"
            onClick={() => handleOpenPolicyGuide(activeTab)}
            className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
            title="বর্তমান মডিউলের সরকারি ও শিক্ষা বোর্ড পরিচালনা বিধিমালা পড়ুন"
          >
            <BookOpen className="w-4 h-4 text-emerald-700" />
            <span className="hidden sm:inline">বিধিমালা গাইড</span>
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 2. SUB-MODULE VIEWPORT */}
      {/* ============================================================ */}
      
      {/* VIEW 1: COMMAND DASHBOARD OVERVIEW */}
      {activeTab === 'overview' && (
        <CommitteeDashboard
          committee={committee}
          subCommittees={subCommittees}
          institution={institution}
          academicYear={selectedTerm}
          onNavigateTab={setActiveTab}
          onOpenInfoModal={() => setIsInfoModalOpen(true)}
          onOpenAddMember={handleOpenAddMember}
          onActivatePresets={activatePresetSubCommittees}
          onOpenQuickMeeting={() => setActiveTab('meetings_resolutions')}
          onOpenPolicyGuide={handleOpenPolicyGuide}
          onPrintChart={handlePrintWallChart}
        />
      )}

      {/* VIEW 2: MAIN MANAGING COMMITTEE */}
      {activeTab === 'main_mc' && (
        <MainManagingCommitteeView
          committee={committee}
          institution={institution}
          onOpenInfoModal={() => setIsInfoModalOpen(true)}
          onOpenAddMember={handleOpenAddMember}
          onEditMember={handleOpenEditMember}
          onDeleteMember={handleDeleteMember}
          onOpenSocialCard={handleOpenSocialCard}
          onPrintSheet={handlePrintBoardGazette}
        />
      )}

      {/* VIEW 3: SUB-COMMITTEES HUB */}
      {activeTab === 'sub_committees' && (
        <SubCommitteesHub
          subCommittees={subCommittees}
          staff={staff}
          mcMembers={members}
          academicYear={selectedTerm}
          onAddSubCommittee={addSubCommittee}
          onUpdateSubCommittee={updateSubCommittee}
          onDeleteSubCommittee={deleteSubCommittee}
          onActivatePresets={activatePresetSubCommittees}
          onScheduleMeeting={(_sc) => setActiveTab('meetings_resolutions')}
          onPrintOfficeOrder={handlePrintSubCommitteeOfficeOrder}
        />
      )}

      {/* VIEW 4: MEETINGS & DIGITAL RESOLUTIONS */}
      {activeTab === 'meetings_resolutions' && (
        <MeetingsResolutionsManager
          committee={committee}
          subCommittees={subCommittees.filter(c => c.academicYear === selectedTerm)}
          institution={institution}
          onUpdateCommittee={handleUpdateCommitteeMeetings}
          onUpdateSubCommittee={updateSubCommittee}
          onOpenPolicyGuide={handleOpenPolicyGuide}
        />
      )}

      {/* VIEW 5: INSPECTION & PRINT KIT */}
      {activeTab === 'inspection_docs' && (
        <CommitteeInspectionPrintKit
          committee={committee}
          subCommittees={subCommittees.filter(c => c.academicYear === selectedTerm)}
          institution={institution}
          initialTemplate={inspectionTemplate}
          initialSubCommitteeId={inspectionTargetSubId}
          onBack={() => setActiveTab('overview')}
        />
      )}

      {/* VIEW 6: HISTORICAL ARCHIVE */}
      {activeTab === 'archive' && (
        <CommitteeArchiveView
          currentCommittee={committee}
          archiveCommittees={managingCommitteesList || []}
          subCommittees={subCommittees}
          academicSessions={academicSessions}
          onBackToCurrent={() => setActiveTab('overview')}
          onOpenPolicyGuide={handleOpenPolicyGuide}
          institution={institution}
          onOpenDirectEntry={() => {
            setDirectEntryInitialData(null);
            setIsDirectEntryModalOpen(true);
          }}
          onPrintArchive={(comm) => {
            if (comm.year) setSelectedTerm(comm.year);
            handlePrintBoardGazette();
          }}
          onEditArchive={(comm) => {
            setDirectEntryInitialData(comm);
            setIsDirectEntryModalOpen(true);
          }}
          onDeleteArchive={(id) => {
            useAppStore.getState().deleteManagingCommitteeRecord(id);
          }}
          onCloneToNewSession={(targetYear, sourceYear) => {
            cloneCommitteesToNewSession(targetYear, sourceYear);
            setSelectedTerm(targetYear);
            setActiveTab('overview');
          }}
        />
      )}

      {/* VIEW 7: FORMATION ELECTION WORKFLOW PIPELINE */}
      {activeTab === 'formation' && (
        <CommitteeElectionWorkflow
          onActivateCommittee={handleCompleteFormation}
          onOpenPolicyGuide={handleOpenPolicyGuide}
        />
      )}

      {/* ============================================================ */}
      {/* 3. MODALS & SLIDE-OVERS */}
      {/* ============================================================ */}

      {/* REGULATORY POLICY GUIDE MODAL */}
      <CommitteePolicyGuideModal
        isOpen={isPolicyGuideOpen}
        onClose={() => setIsPolicyGuideOpen(false)}
        topicKey={policyGuideTopic}
      />

      {/* SOCIAL MEDIA SMART PROFILE CARD (1080x1080) */}
      <CommitteeMemberSocialCardModal
        isOpen={isSocialCardOpen}
        onClose={() => {
          setIsSocialCardOpen(false);
          setSocialCardMember(null);
        }}
        member={socialCardMember}
        institution={institution}
        committeeTerm={committee?.title || committee?.year || ''}
      />

      {/* COMMITTEE INFO & BOARD APPROVAL MODAL */}
      {isInfoModalOpen && (
        <CommitteeInfoModal
          key={committee.id || selectedTerm || 'info'}
          isOpen={isInfoModalOpen}
          onClose={() => setIsInfoModalOpen(false)}
          initialData={committee}
          onSave={handleSaveCommitteeInfo}
        />
      )}

      {/* DIRECT ENTRY FOR NEW COMMITTEE */}
      <CommitteeDirectEntryModal
        isOpen={isDirectEntryModalOpen}
        onClose={() => setIsDirectEntryModalOpen(false)}
        initialData={directEntryInitialData}
        onSave={handleSaveDirectEntry}
      />

      {/* ADD / EDIT COMMITTEE MEMBER (MAIN MC) */}
      {isMemberModalOpen && (
        <CommitteeMemberModal
          key={editingMember?.id || 'new_member'}
          isOpen={isMemberModalOpen}
          onClose={() => setIsMemberModalOpen(false)}
          initialData={editingMember}
          onSave={handleSaveMember}
        />
      )}

    </div>
  );
};

export default CommitteeModule;
