import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Shield,
  Trophy,
  Flag,
  Sparkles,
  Calendar,
  Shirt,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { ccaService } from '../services/ccaService';
import {
  CcaClub,
  CcaCompetitionGroup,
  CcaEventCalendar,
  CcaItemMaster,
} from '../types';
import { ActivityCategoryWorkspace } from '../components/cca/ActivityCategoryWorkspace';
import { StandaloneJerseyWorkspace } from '../components/cca/StandaloneJerseyWorkspace';
import { ClubScoutsWorkspace } from '../components/cca/ClubScoutsWorkspace';
import { DailyAssemblyWorkspace } from '../components/cca/DailyAssemblyWorkspace';
import { toBengaliNumber } from '../utils/numberUtils';

export type CcaWorkspaceTab =
  | 'SPORTS'
  | 'CULTURAL'
  | 'CLUBS_SCOUTS'
  | 'DAILY_ASSEMBLY'
  | 'JERSEY_MANAGEMENT';

const WORKSPACE_TABS: Array<{
  id: CcaWorkspaceTab;
  labelBn: string;
  subtitleBn: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'SPORTS',
    labelBn: 'ক্রীড়া ও খেলাধুলা',
    subtitleBn: '১৫টি খেলা, প্রতিযোগী তালিকা ও ফলাফল',
    icon: Trophy,
  },
  {
    id: 'CULTURAL',
    labelBn: 'সাংস্কৃতিক কার্যক্রম',
    subtitleBn: 'গান, আবৃত্তি, বিতর্ক ও সাহিত্য ইভেন্ট',
    icon: Sparkles,
  },
  {
    id: 'CLUBS_SCOUTS',
    labelBn: 'ক্লাব ও স্কাউট',
    subtitleBn: 'স্কাউট, গার্ল গাইডস ও বিজ্ঞান ক্লাব',
    icon: Shield,
  },
  {
    id: 'DAILY_ASSEMBLY',
    labelBn: 'প্রাত্যহিক সমাবেশ',
    subtitleBn: 'দৈনিক সমাবেশ রেজিস্টার ও প্রত্যয়ন',
    icon: Flag,
  },
  {
    id: 'JERSEY_MANAGEMENT',
    labelBn: 'জার্সি ব্যবস্থাপনা',
    subtitleBn: 'আউটডোর খেলার জার্সি বরাদ্দ ও ফেরত ট্র্যাকিং',
    icon: Shirt,
  },
];

const Activities: React.FC = () => {
  const {
    academicSessions,
    academicClasses,
    academicSections,
    students,
    staff,
  } = useAppStore();

  const defaultSessionId = useMemo(() => {
    const active = academicSessions.find((s) => s.isDefault);
    return active?.id || academicSessions[0]?.id || 'session-2026';
  }, [academicSessions]);

  const [selectedSessionId, setSelectedSessionId] = useState<string>(defaultSessionId);
  const [activeWorkspace, setActiveWorkspace] = useState<CcaWorkspaceTab>('SPORTS');
  const [initialized, setInitialized] = useState<boolean>(false);

  const [clubs, setClubs] = useState<CcaClub[]>([]);

  useEffect(() => {
    if (!selectedSessionId && defaultSessionId) {
      setSelectedSessionId(defaultSessionId);
    }
  }, [defaultSessionId, selectedSessionId]);

  const refreshWorkspaceData = useCallback(async () => {
    if (!selectedSessionId) return;
    await ccaService.ensureInitialized(selectedSessionId);
    const clubList = await ccaService.getClubs(true);
    setClubs(clubList);
  }, [selectedSessionId]);

  useEffect(() => {
    let mounted = true;
    refreshWorkspaceData()
      .then(() => {
        if (mounted) setInitialized(true);
      })
      .catch(() => {
        if (mounted) setInitialized(true);
      });
    return () => {
      mounted = false;
    };
  }, [refreshWorkspaceData]);

  return (
    <div className="min-h-0 lg:h-[calc(100dvh-5.5rem)] flex flex-col bg-slate-100 rounded-xl border border-slate-200/80 lg:overflow-hidden select-none">
      {/* Top Workspace Header & Category Navigation Bar */}
      <header className="bg-white border-b border-slate-200 px-3 sm:px-4 py-2.5 sm:py-2 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 shrink-0 shadow-2xs rounded-t-xl">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <Trophy className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                সহ-পাঠক্রমিক ও ক্রীড়া ব্যবস্থাপনা (CCAM)
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                <Sparkles className="w-3 h-3" />
                <span>ক্যাটাগরি-ভিত্তিক সরলীকরণ</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              ক্রীড়া • সাংস্কৃতিক কার্যক্রম • ক্লাব ও স্কাউট • সমাবেশ • স্বতন্ত্র জার্সি ব্যবস্থাপনা
            </p>
          </div>
        </div>

        {/* Workspace Switcher Tabs (5 Focused Categories) */}
        <nav
          aria-label="CCAM Primary Categories"
          className="w-full lg:w-auto max-w-full flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 overflow-x-auto no-scrollbar scroll-touch"
        >
          {WORKSPACE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeWorkspace === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveWorkspace(tab.id)}
                className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
                title={tab.subtitleBn}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                />
                <span>{tab.labelBn}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Academic Session Selector */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
            <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="text-[11px] font-semibold text-slate-600">শিক্ষাবর্ষ:</span>
            <select
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
            >
              {academicSessions.length === 0 ? (
                <option value="session-2026">{toBengaliNumber('2026')}</option>
              ) : (
                academicSessions.map((ses) => (
                  <option key={ses.id} value={ses.id}>
                    {toBengaliNumber(ses.name)} {ses.isDefault ? '(সক্রিয়)' : ''}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>
      </header>

      {/* Main Workspace Body */}
      <div className="flex-1 flex flex-col min-h-0 lg:overflow-hidden">
        {!initialized ? (
          <div className="flex-1 flex items-center justify-center text-xs font-medium text-slate-500">
            সহ-পাঠক্রমিক কার্যক্রম মডিউল প্রস্তুত হচ্ছে...
          </div>
        ) : (
          <>
            {/* 1. SPORTS ACTIVITY CATEGORY */}
            <div
              className={
                activeWorkspace === 'SPORTS'
                  ? 'flex-1 flex flex-col min-h-0'
                  : 'hidden'
              }
            >
              <ActivityCategoryWorkspace
                selectedSessionId={selectedSessionId}
                category="SPORTS"
                classes={academicClasses}
                sections={academicSections}
                students={students}
                staff={staff}
                onRefresh={refreshWorkspaceData}
              />
            </div>

            {/* 2. CULTURAL ACTIVITY CATEGORY */}
            <div
              className={
                activeWorkspace === 'CULTURAL'
                  ? 'flex-1 flex flex-col min-h-0'
                  : 'hidden'
              }
            >
              <ActivityCategoryWorkspace
                selectedSessionId={selectedSessionId}
                category="CULTURAL"
                classes={academicClasses}
                sections={academicSections}
                students={students}
                staff={staff}
                onRefresh={refreshWorkspaceData}
              />
            </div>

            {/* 3. CLUBS & SCOUTS */}
            <div
              className={
                activeWorkspace === 'CLUBS_SCOUTS'
                  ? 'flex-1 flex flex-col min-h-0'
                  : 'hidden'
              }
            >
              <ClubScoutsWorkspace
                selectedSessionId={selectedSessionId}
                classes={academicClasses}
                sections={academicSections}
                students={students}
                staff={staff}
                clubs={clubs}
                onRefresh={refreshWorkspaceData}
              />
            </div>

            {/* 4. DAILY ASSEMBLY */}
            <div
              className={
                activeWorkspace === 'DAILY_ASSEMBLY'
                  ? 'flex-1 flex flex-col min-h-0'
                  : 'hidden'
              }
            >
              <DailyAssemblyWorkspace selectedSessionId={selectedSessionId} />
            </div>

            {/* 5. STANDALONE JERSEY MANAGEMENT */}
            <div
              className={
                activeWorkspace === 'JERSEY_MANAGEMENT'
                  ? 'flex-1 flex flex-col min-h-0'
                  : 'hidden'
              }
            >
              <StandaloneJerseyWorkspace
                selectedSessionId={selectedSessionId}
                classes={academicClasses}
                sections={academicSections}
                students={students}
                staff={staff}
                onRefresh={refreshWorkspaceData}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Activities;
