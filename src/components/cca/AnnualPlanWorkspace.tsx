import React, { useState, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  Calendar,
  Plus,
  Edit3,
  Settings2,
  CheckCircle2,
  Clock,
  Layers,
  ListChecks,
  X,
  Search,
  FileDown,
  Trash2,
} from 'lucide-react';
import {
  AcademicClass,
  AcademicSession,
  StaffMember,
  CcaActivityCategory,
  CcaCompetitionGroup,
  CcaEventCalendar,
  CcaEventItemConfig,
  CcaEventLifecycleState,
  CcaEventType,
  CcaItemMaster,
  CcaScoringMethod,
} from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { ccaService } from '../../services/ccaService';
import { getOfficialCcaCategoryCounts } from '../../data/defaultCcaData';
import { toBengaliNumber } from '../../utils/numberUtils';
import { generateAnnualCcaPlanPdf } from '../../utils/ccaPdfGenerator';

interface AnnualPlanWorkspaceProps {
  selectedSessionId: string;
  sessions: AcademicSession[];
  classes: AcademicClass[];
  staff: StaffMember[];
  events: CcaEventCalendar[];
  masterItems: CcaItemMaster[];
  competitionGroups: CcaCompetitionGroup[];
  onRefresh: () => Promise<void>;
}

const EVENT_TYPE_LABELS: Record<CcaEventType, string> = {
  ANNUAL_SPORTS: 'বার্ষিক ক্রীড়া প্রতিযোগিতা',
  CULTURAL_COMPETITION: 'সাংস্কৃতিক প্রতিযোগিতা',
  EDUCATION_WEEK: 'জাতীয় শিক্ষা সপ্তাহ',
  TALENT_HUNT: 'সৃজনশীল মেধা অন্বেষণ',
  NATIONAL_DAY: 'জাতীয় দিবস উদযাপন',
  CLUB_ACTIVITY: 'ক্লাব ও স্কাউট কার্যক্রম',
  OTHER: 'অন্যান্য সহশিক্ষা কার্যক্রম',
};

const LIFECYCLE_LABELS: Record<
  CcaEventLifecycleState,
  { labelBn: string; badgeClass: string }
> = {
  PLANNED: { labelBn: 'পরিকল্পিত', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  REGISTRATION_OPEN: {
    labelBn: 'নিবন্ধন চলমান',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  ONGOING: { labelBn: 'চলমান', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  SCORING: {
    labelBn: 'মূল্যায়ন/নম্বর এন্ট্রি',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  VERIFIED: { labelBn: 'যাচাইকৃত', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
  APPROVED: {
    labelBn: 'অনুমোদিত',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  PUBLISHED: {
    labelBn: 'চূড়ান্ত প্রকাশিত',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  },
  COMPLETED: { labelBn: 'সম্পন্ন', badgeClass: 'bg-slate-200 text-slate-800 border-slate-300' },
  CANCELLED: { labelBn: 'বাতিল', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const CATEGORY_LABELS: Record<CcaActivityCategory, string> = {
  SPORTS: 'ক্রীড়া (Sports)',
  CO_CURRICULAR: 'সহ-পাঠক্রমিক (Co-Curricular)',
  CULTURAL: 'সাংস্কৃতিক (Cultural)',
  CREATIVE_TALENT: 'সৃজনশীল মেধা',
  NATIONAL_DAY: 'জাতীয় দিবস',
};

const SCORING_METHOD_LABELS: Record<CcaScoringMethod, string> = {
  JUDGE_AVERAGE: 'বিচারকদের গড় নম্বর',
  JUDGE_SUM: 'বিচারকদের মোট নম্বর',
  POINTS: 'প্রাপ্ত পয়েন্ট / নম্বর (সর্বোচ্চক্রম)',
  TIME_ASC: 'সময় (সর্বনিম্ন সময় অগ্রগণ্য)',
  DISTANCE_DESC: 'দূরত্ব / উচ্চতা (সর্বোচ্চ অগ্রগণ্য)',
  DIRECT_RANK: 'সরাসরি স্থান নির্ধারণ (১ম/২য়/৩য়)',
  PARTICIPATION_ONLY: 'অংশগ্রহণমূলক (র‍্যাঙ্কিং বিহীন)',
};

export const AnnualPlanWorkspace: React.FC<AnnualPlanWorkspaceProps> = ({
  selectedSessionId,
  sessions,
  classes,
  staff,
  events,
  masterItems,
  competitionGroups,
  onRefresh,
}) => {
  const { institution } = useAppStore();
  const [selectedEventId, setSelectedEventId] = useState<string>(events[0]?.id || '');
  const [eventItems, setEventItems] = useState<CcaEventItemConfig[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'UPCOMING' | 'ONGOING' | 'COMPLETED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isMasterDrawerOpen, setIsMasterDrawerOpen] = useState(false);
  const [isAttachModalOpen, setIsAttachModalOpen] = useState(false);

  // Event Form State
  const [eventForm, setEventForm] = useState<{
    id?: string;
    titleBn: string;
    eventType: CcaEventType;
    startDate: string;
    endDate: string;
    venue: string;
    convenerTeacherId: string;
    chestNoPrefix: string;
    lifecycleState: CcaEventLifecycleState;
  }>({
    titleBn: '',
    eventType: 'ANNUAL_SPORTS',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    venue: 'বিদ্যালয় মাঠ',
    convenerTeacherId: staff[0]?.id || '',
    chestNoPrefix: 'SP-',
    lifecycleState: 'PLANNED',
  });

  // Attach Activity to Event Form State
  const [attachForm, setAttachForm] = useState<{
    itemId: string;
    competitionGroupId: string;
    scoringMethod: CcaScoringMethod;
    allowTies: boolean;
    judgeTeacherIds: string[];
  }>({
    itemId: masterItems[0]?.id || '',
    competitionGroupId: competitionGroups[0]?.id || '',
    scoringMethod: 'JUDGE_AVERAGE',
    allowTies: false,
    judgeTeacherIds: [],
  });

  // Master Activity / Division Setup Tab inside Drawer
  const [masterTab, setMasterTab] = useState<'ITEMS' | 'DIVISIONS'>('ITEMS');
  const [masterCategoryFilter, setMasterCategoryFilter] = useState<CcaActivityCategory | 'ALL'>('ALL');
  const [customItemForm, setCustomItemForm] = useState<{
    id?: string;
    nameBn: string;
    nameEn: string;
    category: CcaActivityCategory;
    parentItemId: string;
    isTeamEvent: boolean;
    isCompetitive: boolean;
    defaultScoringMethod: CcaScoringMethod;
  }>({
    nameBn: '',
    nameEn: '',
    category: 'CO_CURRICULAR',
    parentItemId: '',
    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',
  });

  const [divisionForm, setDivisionForm] = useState<{
    id?: string;
    code: string;
    nameBn: string;
    allowedClassIds: string[];
  }>({
    code: '',
    nameBn: '',
    allowedClassIds: [],
  });

  const activeEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) || events[0],
    [events, selectedEventId]
  );

  React.useEffect(() => {
    if (activeEvent?.id) {
      setSelectedEventId(activeEvent.id);
      ccaService.getEventItems(activeEvent.id).then(setEventItems).catch(() => {});
    } else {
      setEventItems([]);
    }
  }, [activeEvent?.id]);

  const officialSummary = useMemo(
    () => getOfficialCcaCategoryCounts(masterItems),
    [masterItems]
  );

  const staffMap = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff]);
  const itemMap = useMemo(() => new Map(masterItems.map((i) => [i.id, i])), [masterItems]);
  const groupMap = useMemo(
    () => new Map(competitionGroups.map((g) => [g.id, g])),
    [competitionGroups]
  );

  const filteredEvents = useMemo(() => {
    return events.filter((evt) => {
      if (statusFilter === 'UPCOMING' && evt.lifecycleState !== 'PLANNED' && evt.lifecycleState !== 'REGISTRATION_OPEN') {
        return false;
      }
      if (
        statusFilter === 'ONGOING' &&
        evt.lifecycleState !== 'ONGOING' &&
        evt.lifecycleState !== 'SCORING' &&
        evt.lifecycleState !== 'VERIFIED'
      ) {
        return false;
      }
      if (
        statusFilter === 'COMPLETED' &&
        evt.lifecycleState !== 'PUBLISHED' &&
        evt.lifecycleState !== 'COMPLETED' &&
        evt.lifecycleState !== 'APPROVED'
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          evt.titleBn.toLowerCase().includes(q) ||
          (evt.venue || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [events, statusFilter, searchQuery]);

  const openCreateEventModal = () => {
    setEventForm({
      id: undefined,
      titleBn: '',
      eventType: 'ANNUAL_SPORTS',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date().toISOString().slice(0, 10),
      venue: 'বিদ্যালয় মাঠ',
      convenerTeacherId: staff[0]?.id || '',
      chestNoPrefix: 'SP-',
      lifecycleState: 'PLANNED',
    });
    setIsEventModalOpen(true);
  };

  const openEditEventModal = (evt: CcaEventCalendar) => {
    setEventForm({
      id: evt.id,
      titleBn: evt.titleBn,
      eventType: evt.eventType,
      startDate: evt.startDate,
      endDate: evt.endDate,
      venue: evt.venue || '',
      convenerTeacherId: evt.convenerTeacherId,
      chestNoPrefix: evt.chestNoPrefix || '',
      lifecycleState: evt.lifecycleState,
    });
    setIsEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const saved = await ccaService.saveEventCalendar({
        ...eventForm,
        sessionId: selectedSessionId,
      });
      await onRefresh();
      setSelectedEventId(saved.id);
      setIsEventModalOpen(false);
      toast.success('সহশিক্ষা ইভেন্ট সংরক্ষিত হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'ইভেন্ট সংরক্ষণ ব্যর্থ হয়েছে।');
    }
  };

  const handleAttachActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEvent) return;
    try {
      await ccaService.attachActivityToEvent({
        eventId: activeEvent.id,
        itemId: attachForm.itemId,
        competitionGroupId: attachForm.competitionGroupId,
        scoringMethod: attachForm.scoringMethod,
        allowTies: attachForm.allowTies,
        judgeTeacherIds: attachForm.judgeTeacherIds,
      });
      const updated = await ccaService.getEventItems(activeEvent.id);
      setEventItems(updated);
      setIsAttachModalOpen(false);
      toast.success('ইভেন্টে কার্যক্রম ও বিভাগ যুক্ত হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'কার্যক্রম যুক্ত করতে সমস্যা হয়েছে।');
    }
  };

  const handleSaveCustomMasterItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await ccaService.saveMasterItem({
        id: customItemForm.id,
        nameBn: customItemForm.nameBn,
        nameEn: customItemForm.nameEn,
        category: customItemForm.category,
        parentItemId: customItemForm.parentItemId || null,
        isTeamEvent: customItemForm.isTeamEvent,
        isCompetitive: customItemForm.isCompetitive,
        defaultScoringMethod: customItemForm.defaultScoringMethod,
      });
      await onRefresh();
      setCustomItemForm({
        id: undefined,
        nameBn: '',
        nameEn: '',
        category: 'CO_CURRICULAR',
        parentItemId: '',
        isTeamEvent: false,
        isCompetitive: true,
        defaultScoringMethod: 'JUDGE_AVERAGE',
      });
      toast.success('সহশিক্ষা কার্যক্রম মাস্টার তালিকায় সংরক্ষিত হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'সংরক্ষণ ব্যর্থ হয়েছে।');
    }
  };

  const handleSaveDivision = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await ccaService.saveCompetitionGroup({
        id: divisionForm.id,
        sessionId: selectedSessionId,
        code: divisionForm.code || `GRP-${Date.now().toString().slice(-3)}`,
        nameBn: divisionForm.nameBn,
        allowedClassIds: divisionForm.allowedClassIds,
      });
      await onRefresh();
      setDivisionForm({ id: undefined, code: '', nameBn: '', allowedClassIds: [] });
      toast.success('প্রতিযোগিতা বিভাগ সংরক্ষিত হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'বিভাগ সংরক্ষণ ব্যর্থ হয়েছে।');
    }
  };

  const handleDownloadAnnualPlanPdf = async () => {
    try {
      const sessionObj = sessions.find((s) => s.id === selectedSessionId);
      const sessionName = sessionObj?.name || selectedSessionId.replace('session-', '');
      const eventItemsByEventId: Record<string, CcaEventItemConfig[]> = {};
      for (const ev of events) {
        eventItemsByEventId[ev.id] = await ccaService.getEventItems(ev.id);
      }
      await generateAnnualCcaPlanPdf({
        institution,
        sessionName,
        events,
        masterItems,
        competitionGroups,
        eventItemsByEventId,
        staff,
      });
      toast.success('বার্ষিক সহ-পাঠক্রমিক কর্মপরিকল্পনা PDF ডাউনলোড সম্পন্ন হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'কর্মপরিকল্পনা PDF তৈরি করতে ত্রুটি হয়েছে।');
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white rounded-lg border border-slate-200 overflow-hidden">
      {/* Compact Workspace Action Bar */}
      <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ইভেন্ট বা স্থান খুঁজুন..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 w-48"
            />
          </div>
          <div className="flex items-center bg-white border border-slate-200 rounded-md p-0.5 text-xs">
            {(
              [
                ['ALL', 'সকল'],
                ['UPCOMING', 'আসন্ন'],
                ['ONGOING', 'চলমান'],
                ['COMPLETED', 'সম্পন্ন'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  statusFilter === key
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="hidden lg:inline-flex items-center gap-1.5 text-[11px] text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-md">
            <span>মাউশি তালিকা (১০ সেপ্টেম্বর ২০২৬):</span>
            <strong className="text-indigo-700">
              ক্রীড়া {toBengaliNumber(officialSummary.countsByCategory.SPORTS)}টি • সহশিক্ষা{' '}
              {toBengaliNumber(officialSummary.countsByCategory.CO_CURRICULAR)}টি • সাংস্কৃতিক{' '}
              {toBengaliNumber(officialSummary.countsByCategory.CULTURAL)}টি (মোট{' '}
              {toBengaliNumber(officialSummary.totalOfficialRootItems)}টি)
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadAnnualPlanPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>বার্ষিক কর্মপরিকল্পনা PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setIsMasterDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <Settings2 className="w-3.5 h-3.5 text-slate-500" />
            <span>কার্যক্রম ও বিভাগ সেটিংস</span>
          </button>
          <button
            type="button"
            onClick={openCreateEventModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>নতুন ইভেন্ট সূচি</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Left Event List (42%) | Right Selected Event Activities & Divisions (58%) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {/* Left Column: Session Event Schedule */}
        <div className="lg:col-span-5 flex flex-col min-h-0">
          <div className="px-4 py-2 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-700 shrink-0">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
              বার্ষিক সহশিক্ষা ইভেন্ট তালিকা ({toBengaliNumber(filteredEvents.length)})
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredEvents.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                <p>এই শিক্ষাবর্ষে কোনো সহশিক্ষা ইভেন্ট সূচিবদ্ধ নেই।</p>
                <button
                  type="button"
                  onClick={openCreateEventModal}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-md font-medium hover:bg-indigo-100"
                >
                  <Plus className="w-3.5 h-3.5" /> প্রথম ইভেন্ট তৈরি করুন
                </button>
              </div>
            ) : (
              filteredEvents.map((evt) => {
                const isSelected = activeEvent?.id === evt.id;
                const convener = staffMap.get(evt.convenerTeacherId);
                const lc = LIFECYCLE_LABELS[evt.lifecycleState] || LIFECYCLE_LABELS.PLANNED;
                return (
                  <div
                    key={evt.id}
                    onClick={() => setSelectedEventId(evt.id)}
                    className={`p-3.5 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-indigo-50/60 border-l-4 border-l-indigo-600'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {evt.titleBn}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {EVENT_TYPE_LABELS[evt.eventType]} • ভেন্যু: {evt.venue || 'বিদ্যালয়'}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-medium border rounded-full shrink-0 ${lc.badgeClass}`}
                      >
                        {lc.labelBn}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {toBengaliNumber(evt.startDate)} হতে {toBengaliNumber(evt.endDate)}
                      </span>
                      <span>
                        আহ্বায়ক: {convener?.nameBn || convener?.name || 'নির্ধারিত নয়'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Selected Event Details & Attached Activities */}
        <div className="lg:col-span-7 flex flex-col min-h-0 bg-white">
          {!activeEvent ? (
            <div className="flex-1 flex items-center justify-center p-8 text-xs text-slate-400">
              বাম পাশের তালিকা থেকে একটি ইভেন্ট নির্বাচন করুন অথবা নতুন ইভেন্ট তৈরি করুন।
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/40 shrink-0">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{activeEvent.titleBn}</h3>
                  <p className="text-xs text-slate-500">
                    {EVENT_TYPE_LABELS[activeEvent.eventType]} • চেস্ট নম্বর প্রিফিক্স:{' '}
                    <code className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                      {activeEvent.chestNoPrefix || '0001'}
                    </code>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="ইভেন্টের ধাপ পরিবর্তন"
                    value={activeEvent.lifecycleState}
                    onChange={async (e) => {
                      try {
                        await ccaService.updateEventLifecycle(
                          activeEvent.id,
                          e.target.value as CcaEventLifecycleState
                        );
                        await onRefresh();
                        toast.success('ইভেন্টের অবস্থা হালনাগাদ হয়েছে।');
                      } catch (err: any) {
                        toast.error(err?.message || 'হালনাগাদ ব্যর্থ হয়েছে।');
                      }
                    }}
                    className="text-xs border border-slate-300 rounded-md px-2 py-1 bg-white text-slate-700"
                  >
                    {Object.entries(LIFECYCLE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        অবস্থা: {v.labelBn}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => openEditEventModal(activeEvent)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> সম্পাদনা
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const confirmed = window.confirm(
                        `আপনি কি নিশ্চিত যে "${activeEvent.titleBn}" ইভেন্টটি মুছে ফেলতে চান? এতে ইভেন্টের সংযুক্ত কার্যক্রম ও নিবন্ধনসমূহও মুছে যাবে।`
                      );
                      if (!confirmed) return;
                      try {
                        await ccaService.deleteEventCalendar(activeEvent.id, true);
                        setSelectedEventId(null);
                        await onRefresh();
                        toast.success('ইভেন্টটি সফলভাবে মুছে ফেলা হয়েছে।');
                      } catch (err: any) {
                        toast.error(err?.message || 'ইভেন্ট মুছতে ব্যর্থ হয়েছে।');
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 transition-colors"
                    title="সম্পূর্ণ ইভেন্টটি মুছে ফেলুন"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> মুছুন
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachForm({
                        itemId: masterItems[0]?.id || '',
                        competitionGroupId: competitionGroups[0]?.id || '',
                        scoringMethod:
                          masterItems[0]?.defaultScoringMethod || 'JUDGE_AVERAGE',
                        allowTies: false,
                        judgeTeacherIds: [],
                      });
                      setIsAttachModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700"
                  >
                    <Plus className="w-3.5 h-3.5" /> ইভেন্টে আইটেম যুক্ত করুন
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="py-2 px-3">কার্যক্রম / আইটেম</th>
                      <th className="py-2 px-3">ক্যাটাগরি ও ধরন</th>
                      <th className="py-2 px-3">প্রতিযোগিতা বিভাগ</th>
                      <th className="py-2 px-3">মূল্যায়ন পদ্ধতি</th>
                      <th className="py-2 px-3">নির্ধারিত বিচারক</th>
                      <th className="py-2 px-3">ফলাফল অবস্থা</th>
                      <th className="py-2 px-3 w-16 text-right">মুছুন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {eventItems.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-400">
                          এই ইভেন্টে এখনো কোনো নির্দিষ্ট প্রতিযোগিতা বা কার্যক্রম যুক্ত করা হয়নি।
                        </td>
                      </tr>
                    ) : (
                      eventItems.map((ei) => {
                        const item = itemMap.get(ei.itemId);
                        const grp = groupMap.get(ei.competitionGroupId);
                        const judges = (ei.judgeTeacherIds || [])
                          .map((jid) => staffMap.get(jid)?.nameBn || staffMap.get(jid)?.name)
                          .filter(Boolean);
                        return (
                          <tr key={ei.id} className="hover:bg-slate-50/80">
                            <td className="py-2.5 px-3 font-medium text-slate-900">
                              {item?.nameBn || ei.itemId}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-[10px]">
                                {item ? CATEGORY_LABELS[item.category] : ''}
                              </span>{' '}
                              <span className="text-[11px] text-slate-500">
                                ({ei.isTeamEvent ? 'দলীয়' : 'একক'})
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">
                              {grp?.nameBn || ei.competitionGroupId}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {SCORING_METHOD_LABELS[ei.scoringMethod]}
                              {ei.allowTies ? ' (যৌথ স্থান অনুমোদিত)' : ''}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {judges.length > 0 ? judges.join(', ') : 'সকল দায়িত্বপ্রাপ্ত শিক্ষক'}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-700">
                                {ei.resultStatus}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={async () => {
                                  const confirmed = window.confirm(
                                    `আপনি কি "${item?.nameBn || ei.itemId}" কার্যক্রমটি এই ইভেন্ট থেকে মুছে ফেলতে চান?`
                                  );
                                  if (!confirmed) return;
                                  try {
                                    await ccaService.deleteEventItem(ei.id);
                                    await onRefresh();
                                    toast.success('কার্যক্রমটি সফলভাবে মুছে ফেলা হয়েছে।');
                                  } catch (err: any) {
                                    toast.error(err?.message || 'কার্যক্রম মুছতে ব্যর্থ হয়েছে।');
                                  }
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                                title="কার্যক্রমটি মুছে ফেলুন"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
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

      {/* Modal: Create / Edit Event Calendar */}
      {isEventModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                {eventForm.id ? 'সহশিক্ষা ইভেন্ট সম্পাদনা' : 'নতুন সহশিক্ষা ইভেন্ট সূচি'}
              </h3>
              <button
                type="button"
                onClick={() => setIsEventModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEvent} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  ইভেন্ট বা অনুষ্ঠানের শিরোনাম (বাংলা) *
                </label>
                <input
                  type="text"
                  required
                  value={eventForm.titleBn}
                  onChange={(e) => setEventForm({ ...eventForm, titleBn: e.target.value })}
                  placeholder="যেমন: বার্ষিক ক্রীড়া ও সাংস্কৃতিক প্রতিযোগিতা ২০২৬"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">ইভেন্টের ধরন *</label>
                  <select
                    value={eventForm.eventType}
                    onChange={(e) =>
                      setEventForm({
                        ...eventForm,
                        eventType: e.target.value as CcaEventType,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                  >
                    {Object.entries(EVENT_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    আহ্বায়ক শিক্ষক *
                  </label>
                  <select
                    required
                    value={eventForm.convenerTeacherId}
                    onChange={(e) =>
                      setEventForm({ ...eventForm, convenerTeacherId: e.target.value })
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
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">শুরুর তারিখ *</label>
                  <input
                    type="date"
                    required
                    value={eventForm.startDate}
                    onChange={(e) =>
                      setEventForm({ ...eventForm, startDate: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">শেষের তারিখ *</label>
                  <input
                    type="date"
                    required
                    value={eventForm.endDate}
                    onChange={(e) =>
                      setEventForm({ ...eventForm, endDate: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">স্থান / ভেন্যু</label>
                  <input
                    type="text"
                    value={eventForm.venue}
                    onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    চেস্ট নম্বর প্রিফিক্স (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    value={eventForm.chestNoPrefix}
                    onChange={(e) =>
                      setEventForm({ ...eventForm, chestNoPrefix: e.target.value })
                    }
                    placeholder="যেমন: SP-"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEventModalOpen(false)}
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

      {/* Modal: Attach Activity & Division to Event */}
      {isAttachModalOpen && activeEvent && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                ইভেন্টে কার্যক্রম ও বিভাগ যুক্তকরণ ({activeEvent.titleBn})
              </h3>
              <button
                type="button"
                onClick={() => setIsAttachModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAttachActivity} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  কার্যক্রম / প্রতিযোগিতার আইটেম নির্বাচন করুন *
                </label>
                <select
                  required
                  value={attachForm.itemId}
                  onChange={(e) => {
                    const selected = itemMap.get(e.target.value);
                    setAttachForm({
                      ...attachForm,
                      itemId: e.target.value,
                      scoringMethod:
                        selected?.defaultScoringMethod ||
                        (selected?.isCompetitive ? 'JUDGE_AVERAGE' : 'PARTICIPATION_ONLY'),
                    });
                  }}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                >
                  {masterItems
                    .filter((i) => i.status === 'active')
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        [{CATEGORY_LABELS[item.category]}] {item.nameBn}{' '}
                        {item.parentItemId ? '(উপ-আইটেম)' : ''}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    প্রতিযোগিতা বিভাগ *
                  </label>
                  <select
                    required
                    value={attachForm.competitionGroupId}
                    onChange={(e) =>
                      setAttachForm({
                        ...attachForm,
                        competitionGroupId: e.target.value,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                  >
                    {competitionGroups.map((grp) => (
                      <option key={grp.id} value={grp.id}>
                        {grp.nameBn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    মূল্যায়ন ও র‍্যাঙ্কিং পদ্ধতি *
                  </label>
                  <select
                    value={attachForm.scoringMethod}
                    onChange={(e) =>
                      setAttachForm({
                        ...attachForm,
                        scoringMethod: e.target.value as CcaScoringMethod,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                  >
                    {Object.entries(SCORING_METHOD_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  বিচারক প্যানেল নির্বাচন (একাধিক শিক্ষক নির্বাচন করা যাবে)
                </label>
                <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-md p-2 grid grid-cols-2 gap-1.5 bg-slate-50/50">
                  {staff.map((st) => {
                    const checked = attachForm.judgeTeacherIds.includes(st.id);
                    return (
                      <label
                        key={st.id}
                        className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...attachForm.judgeTeacherIds, st.id]
                              : attachForm.judgeTeacherIds.filter((id) => id !== st.id);
                            setAttachForm({ ...attachForm, judgeTeacherIds: next });
                          }}
                        />
                        <span className="truncate">{st.nameBn || st.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={attachForm.allowTies}
                  onChange={(e) =>
                    setAttachForm({ ...attachForm, allowTies: e.target.checked })
                  }
                />
                <span>যৌথ স্থান (Tie Position) অনুমোদিত</span>
              </label>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAttachModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded-md text-slate-700"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 text-white rounded-md font-medium hover:bg-indigo-700"
                >
                  যুক্ত করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Slide-Over Drawer: Master Activity & Competition Division Settings */}
      {isMasterDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end">
          <div className="bg-white w-full max-w-3xl h-full flex flex-col shadow-2xl border-l border-slate-200">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-bold text-slate-900">
                  সহশিক্ষা মাস্টার তালিকা ও প্রতিযোগিতা বিভাগ সেটিংস
                </h3>
                <div className="flex bg-white border border-slate-200 rounded-md p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setMasterTab('ITEMS')}
                    className={`px-2.5 py-1 rounded font-medium ${
                      masterTab === 'ITEMS'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    কার্যক্রম তালিকা ({toBengaliNumber(masterItems.length)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMasterTab('DIVISIONS')}
                    className={`px-2.5 py-1 rounded font-medium ${
                      masterTab === 'DIVISIONS'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    প্রতিযোগিতা বিভাগ ({toBengaliNumber(competitionGroups.length)})
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMasterDrawerOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {masterTab === 'ITEMS' ? (
              <div className="flex-1 flex flex-col min-h-0 p-4 gap-4">
                <form
                  onSubmit={handleSaveCustomMasterItem}
                  className="bg-slate-50 p-3 rounded-lg border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-2.5 text-xs shrink-0"
                >
                  <input
                    type="text"
                    required
                    value={customItemForm.nameBn}
                    onChange={(e) =>
                      setCustomItemForm({ ...customItemForm, nameBn: e.target.value })
                    }
                    placeholder="নতুন কার্যক্রমের নাম (বাংলা) *"
                    className="px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                  />
                  <select
                    value={customItemForm.category}
                    onChange={(e) =>
                      setCustomItemForm({
                        ...customItemForm,
                        category: e.target.value as CcaActivityCategory,
                      })
                    }
                    className="px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-3 px-2">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customItemForm.isTeamEvent}
                        onChange={(e) =>
                          setCustomItemForm({
                            ...customItemForm,
                            isTeamEvent: e.target.checked,
                          })
                        }
                      />
                      <span>দলীয়</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customItemForm.isCompetitive}
                        onChange={(e) =>
                          setCustomItemForm({
                            ...customItemForm,
                            isCompetitive: e.target.checked,
                          })
                        }
                      />
                      <span>প্রতিযোগিতামূলক</span>
                    </label>
                  </div>
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-indigo-600 text-white rounded-md font-medium hover:bg-indigo-700"
                  >
                    {customItemForm.id ? 'হালনাগাদ করুন' : '+ কার্যক্রম যুক্ত করুন'}
                  </button>
                </form>

                <div className="flex items-center gap-1.5 text-xs shrink-0">
                  {(['ALL', 'SPORTS', 'CO_CURRICULAR', 'CULTURAL', 'CREATIVE_TALENT', 'NATIONAL_DAY'] as const).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setMasterCategoryFilter(cat)}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-medium ${
                          masterCategoryFilter === cat
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        {cat === 'ALL' ? 'সকল ক্যাটাগরি' : CATEGORY_LABELS[cat]}
                      </button>
                    )
                  )}
                </div>

                <div className="flex-1 overflow-y-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      <tr>
                        <th className="py-2 px-3">কার্যক্রমের নাম (বাংলা)</th>
                        <th className="py-2 px-3">ক্যাটাগরি</th>
                        <th className="py-2 px-3">উৎস</th>
                        <th className="py-2 px-3">ধরন</th>
                        <th className="py-2 px-3">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {masterItems
                        .filter(
                          (i) =>
                            masterCategoryFilter === 'ALL' ||
                            i.category === masterCategoryFilter
                        )
                        .map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-medium text-slate-900">
                              {item.parentItemId ? '↳ ' : ''}
                              {item.nameBn}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {CATEGORY_LABELS[item.category]}
                            </td>
                            <td className="py-2 px-3">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                  item.sourceType === 'OFFICIAL'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {item.sourceType === 'OFFICIAL'
                                  ? `সরকারি (${item.officialReference || 'DSHE'})`
                                  : 'প্রতিষ্ঠান নির্ধারিত'}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {item.isTeamEvent ? 'দলীয়' : 'একক'} •{' '}
                              {item.isCompetitive ? 'প্রতিযোগিতামূলক' : 'কর্মসূচি'}
                            </td>
                            <td className="py-2 px-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setCustomItemForm({
                                    id: item.id,
                                    nameBn: item.nameBn,
                                    nameEn: item.nameEn,
                                    category: item.category,
                                    parentItemId: item.parentItemId || '',
                                    isTeamEvent: item.isTeamEvent,
                                    isCompetitive: item.isCompetitive,
                                    defaultScoringMethod:
                                      item.defaultScoringMethod || 'JUDGE_AVERAGE',
                                  })
                                }
                                className="text-indigo-600 hover:underline text-[11px]"
                              >
                                সম্পাদনা
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col min-h-0 p-4 gap-4 text-xs">
                <form
                  onSubmit={handleSaveDivision}
                  className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-2.5 shrink-0"
                >
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      required
                      value={divisionForm.nameBn}
                      onChange={(e) =>
                        setDivisionForm({ ...divisionForm, nameBn: e.target.value })
                      }
                      placeholder="বিভাগের নাম (যেমন: ক বিভাগ — ষষ্ঠ–সপ্তম) *"
                      className="px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                    />
                    <input
                      type="text"
                      value={divisionForm.code}
                      onChange={(e) =>
                        setDivisionForm({ ...divisionForm, code: e.target.value })
                      }
                      placeholder="কোড (যেমন: GROUP_KA)"
                      className="px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-indigo-600 text-white rounded-md font-medium hover:bg-indigo-700"
                    >
                      {divisionForm.id ? 'বিভাগ হালনাগাদ' : '+ নতুন বিভাগ সংরক্ষণ'}
                    </button>
                  </div>
                  <div>
                    <span className="block font-medium text-slate-700 mb-1">
                      এই বিভাগের অনুমোদিত শ্রেণিসমূহ নির্বাচন করুন *:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {classes.map((cls) => {
                        const checked = divisionForm.allowedClassIds.includes(cls.id);
                        return (
                          <label
                            key={cls.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-md cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...divisionForm.allowedClassIds, cls.id]
                                  : divisionForm.allowedClassIds.filter(
                                      (id) => id !== cls.id
                                    );
                                setDivisionForm({
                                  ...divisionForm,
                                  allowedClassIds: next,
                                });
                              }}
                            />
                            <span>{cls.nameBn || cls.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </form>

                <div className="flex-1 overflow-y-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      <tr>
                        <th className="py-2 px-3">বিভাগের নাম</th>
                        <th className="py-2 px-3">কোড</th>
                        <th className="py-2 px-3">অনুমোদিত শ্রেণিসমূহ</th>
                        <th className="py-2 px-3">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {competitionGroups.map((grp) => (
                        <tr key={grp.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            {grp.nameBn}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500">{grp.code}</td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {grp.allowedClassIds
                              .map(
                                (cid) =>
                                  classes.find((c) => c.id === cid)?.nameBn ||
                                  classes.find((c) => c.id === cid)?.name ||
                                  cid
                              )
                              .join(', ')}
                          </td>
                          <td className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() =>
                                setDivisionForm({
                                  id: grp.id,
                                  code: grp.code,
                                  nameBn: grp.nameBn,
                                  allowedClassIds: grp.allowedClassIds,
                                })
                              }
                              className="text-indigo-600 hover:underline text-[11px]"
                            >
                              সম্পাদনা
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
