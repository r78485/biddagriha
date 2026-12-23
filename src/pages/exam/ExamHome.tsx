import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  GraduationCap,
  Award,
  FileText,
  BarChart3,
  Settings2,
  Layers,
  FileSpreadsheet,
  ClipboardList,
  Calendar,
  BookOpen
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { InternalExamOverview } from '../../components/exam/internal/InternalExamOverview';
import { InternalExamSettings } from '../../components/exam/internal/InternalExamSettings';
import { InternalExamActivities } from '../../components/exam/internal/InternalExamActivities';
import { InternalResultProcessing } from '../../components/exam/internal/InternalResultProcessing';
import { InternalExamReports } from '../../components/exam/internal/InternalExamReports';
import { PublicExamModule } from '../../components/exam/public/PublicExamModule';
import { OtherExamModule } from '../../components/exam/other/OtherExamModule';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { AnimatedActiveIndicator } from '../../components/ui/MotionPrimitives';

// 3 Top-Level Examination Sub-Modules
export type ExamSubModule = 'internal' | 'public' | 'other';

// 5 Sub-modules under 'অভ্যন্তরীণ পরীক্ষা' (Internal Examination)
export type InternalTabId = 'overview' | 'settings' | 'activities' | 'processing' | 'reports';

interface SubModuleItem {
  id: ExamSubModule;
  labelBn: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SUB_MODULES: SubModuleItem[] = [
  { id: 'internal', labelBn: 'অভ্যন্তরীণ পরীক্ষা', labelEn: 'Internal Exam', icon: GraduationCap },
  { id: 'public', labelBn: 'পাবলিক পরীক্ষা', labelEn: 'Public Exam', icon: Award },
  { id: 'other', labelBn: 'অন্যান্য পরীক্ষা', labelEn: 'Other Exams', icon: FileText }
];

interface InternalTabItem {
  id: InternalTabId;
  labelBn: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}

const INTERNAL_TABS: InternalTabItem[] = [
  { id: 'overview', labelBn: 'ওভারভিউ', labelEn: 'Overview', icon: BarChart3 },
  { id: 'settings', labelBn: 'পরীক্ষা সেটিং', labelEn: 'Exam Settings', icon: Settings2 },
  { id: 'activities', labelBn: 'পরীক্ষা কার্যক্রম', labelEn: 'Activities', icon: Layers },
  { id: 'processing', labelBn: 'ফলাফল প্রক্রিয়াকরণ', labelEn: 'Result Processing', icon: FileSpreadsheet },
  { id: 'reports', labelBn: 'রিপোর্ট', labelEn: 'Reports', icon: ClipboardList }
];

export interface ExamHomeProps {
  activitiesOnly?: boolean;
}

export const ExamHome: React.FC<ExamHomeProps> = ({ activitiesOnly = false }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeRole = useAuthStore((s) => s.activeRole);
  const isActivitiesOnly = activitiesOnly || activeRole === 'teacher';

  const rawSubmodule = searchParams.get('submodule') as ExamSubModule;
  const rawTab = searchParams.get('tab');

  const initialSubmodule: ExamSubModule =
    isActivitiesOnly
      ? 'internal'
      : rawSubmodule === 'public' || rawSubmodule === 'other' || rawSubmodule === 'internal'
      ? rawSubmodule
      : 'internal';

  const resolveTab = (tabStr: string | null): InternalTabId => {
    if (!tabStr) return 'overview';
    if (
      tabStr === 'overview' ||
      tabStr === 'settings' ||
      tabStr === 'activities' ||
      tabStr === 'processing' ||
      tabStr === 'reports'
    ) {
      return tabStr;
    }
    if (tabStr === 'results') return 'processing';
    if (tabStr === 'routine' || tabStr === 'admit-card' || tabStr === 'seat-planning') return 'activities';
    if (tabStr === 'certificates') return 'reports';
    return 'overview';
  };

  const [activeSubModule, setActiveSubModule] = useState<ExamSubModule>(initialSubmodule);
  const [activeInternalTab, setActiveInternalTab] = useState<InternalTabId>(
    isActivitiesOnly ? 'activities' : resolveTab(rawTab)
  );
  const [visitedTabs, setVisitedTabs] = useState<Record<string, boolean>>({
    [`${initialSubmodule}:${isActivitiesOnly ? 'activities' : resolveTab(rawTab)}`]: true,
    [initialSubmodule]: true
  });

  const resolvedSubModule: ExamSubModule = isActivitiesOnly ? 'internal' : activeSubModule;
  const resolvedInternalTab: InternalTabId = isActivitiesOnly ? 'activities' : activeInternalTab;

  useEffect(() => {
    if (isActivitiesOnly) {
      setVisitedTabs((prev) => ({
        ...prev,
        internal: true,
        'internal:activities': true
      }));
      return;
    }
    if (rawSubmodule && (rawSubmodule === 'internal' || rawSubmodule === 'public' || rawSubmodule === 'other')) {
      if (rawSubmodule !== activeSubModule) {
        setActiveSubModule(rawSubmodule);
      }
      setVisitedTabs(prev => ({ ...prev, [rawSubmodule]: true }));
    }
    if (rawTab) {
      const resolved = resolveTab(rawTab);
      if (resolved !== activeInternalTab) {
        setActiveInternalTab(resolved);
      }
      setVisitedTabs(prev => ({ ...prev, [`internal:${resolved}`]: true }));
    }
  }, [rawSubmodule, rawTab, isActivitiesOnly]);

  const handleSubModuleChange = (newSub: ExamSubModule) => {
    setActiveSubModule(newSub);
    setVisitedTabs(prev => ({
      ...prev,
      [newSub]: true,
      ...(newSub === 'internal' ? { [`internal:${activeInternalTab}`]: true } : {})
    }));
    setSearchParams({
      submodule: newSub,
      ...(newSub === 'internal' ? { tab: activeInternalTab } : {})
    });
  };

  const handleInternalTabChange = (newTab: InternalTabId) => {
    setActiveInternalTab(newTab);
    setVisitedTabs(prev => ({ ...prev, [`internal:${newTab}`]: true }));
    setSearchParams({ submodule: 'internal', tab: newTab });
  };

  const { language, examTerms, academicSessions } = useAppStore();
  const isBn = language === 'bn';

  const defaultSession =
    academicSessions?.find(s => s.isDefault)?.name || academicSessions?.[0]?.name || '2026';
  const [selectedSession, setSelectedSession] = useState<string>(defaultSession);

  // Automatically prefer the latest / default active exam term
  const defaultExamId = useMemo(() => {
    const terms = examTerms || [];
    const defaultTerm = terms.find(t => t.isDefault);
    if (defaultTerm) return defaultTerm.id;
    const latest = [...terms].sort((a, b) =>
      String(b.startDate || b.year || '').localeCompare(String(a.startDate || a.year || ''))
    )[0];
    return latest?.id || terms[0]?.id || 'term_1';
  }, [examTerms]);

  const [selectedExamId, setSelectedExamId] = useState<string>(defaultExamId);

  return (
    <div className="min-h-0 lg:h-[calc(100dvh-7rem)] flex flex-col gap-2 lg:overflow-hidden print:h-auto print:overflow-visible print:block">
      {/* Compact Command Header */}
      <div className="shrink-0 bg-white px-3 py-2 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
            <h1 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight whitespace-nowrap">
              {isBn ? 'পরীক্ষা ব্যবস্থাপনা' : 'Examination'}
            </h1>
          </div>

          <div className="h-4 w-px bg-slate-200 hidden sm:block" />

          {/* Session & Active Exam Context */}
          <div className="flex flex-wrap items-center gap-1.5 max-w-full">
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <select
                value={selectedSession}
                onChange={(e) => setSelectedSession(e.target.value)}
                aria-label={isBn ? 'শিক্ষাবর্ষ' : 'Session'}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer pr-0.5"
              >
                {(academicSessions || []).map((s) => (
                  <option key={s.id} value={s.name}>
                    {isBn ? toBengaliNumber(s.name) : s.name}
                  </option>
                ))}
                {(!academicSessions || academicSessions.length === 0) && (
                  <option value="2026">{isBn ? '২০২৬' : '2026'}</option>
                )}
              </select>
            </div>

            {resolvedSubModule === 'internal' && (
              <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 gap-1.5 min-w-0 max-w-full">
                <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <select
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  aria-label={isBn ? 'পরীক্ষা' : 'Examination'}
                  className="bg-transparent text-xs font-semibold text-slate-900 focus:outline-none cursor-pointer max-w-[155px] sm:max-w-[230px] truncate"
                >
                  {(examTerms || []).map((term) => (
                    <option key={term.id} value={term.id}>
                      {isBn ? term.nameBn || term.name : term.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* 3 Top Sub-Modules Switcher */}
        {!isActivitiesOnly && (
          <div className="bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg flex items-center gap-0.5 border border-slate-200 dark:border-slate-700 overflow-x-auto no-scrollbar scroll-touch max-w-full">
            {SUB_MODULES.map((sub) => {
              const Icon = sub.icon;
              const isActive = resolvedSubModule === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => handleSubModuleChange(sub.id)}
                  className={`relative flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {isActive && (
                    <AnimatedActiveIndicator
                      layoutId="exam-submodule-pill"
                      className="absolute inset-0 rounded-md bg-white dark:bg-slate-900 shadow-2xs"
                    />
                  )}
                  <Icon className={`relative z-10 w-3.5 h-3.5 shrink-0 ${isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500'}`} />
                  <span className="relative z-10">{isBn ? sub.labelBn : sub.labelEn}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Workspace Area + Right-Side Compact Navigation Panel (for Internal Exam) */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2 lg:overflow-hidden print:h-auto print:overflow-visible print:block">
        {/* Mobile/Tablet Compact Navigation Strip (Hidden on lg+) */}
        {!isActivitiesOnly && resolvedSubModule === 'internal' && (
          <nav
            aria-label={isBn ? 'অভ্যন্তরীণ পরীক্ষা নেভিগেশন' : 'Internal Exam Navigation'}
            className="lg:hidden shrink-0 flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 overflow-x-auto no-scrollbar scroll-touch print:hidden"
          >
            {INTERNAL_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = resolvedInternalTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleInternalTabChange(tab.id)}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex-1 min-w-fit cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{isBn ? tab.labelBn : tab.labelEn}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Active Workspace Content Panel */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col lg:overflow-hidden print:h-auto print:overflow-visible print:block">
          {/* Internal Examination Submodule Panels */}
          <div
            className={
              resolvedSubModule === 'internal'
                ? 'flex-1 min-h-0 flex flex-col lg:overflow-hidden print:h-auto print:overflow-visible print:block'
                : 'hidden'
            }
          >
            {!isActivitiesOnly && visitedTabs['internal:overview'] && (
              <div
                className={
                  resolvedInternalTab === 'overview'
                    ? 'flex-1 min-h-0 flex flex-col lg:overflow-hidden print:h-auto print:overflow-visible print:block'
                    : 'hidden'
                }
              >
                <InternalExamOverview
                  selectedSession={selectedSession}
                  setSelectedSession={setSelectedSession}
                  selectedExamId={selectedExamId}
                  setSelectedExamId={setSelectedExamId}
                />
              </div>
            )}

            {!isActivitiesOnly && visitedTabs['internal:settings'] && (
              <div
                className={
                  resolvedInternalTab === 'settings'
                    ? 'flex-1 min-h-0 flex flex-col lg:overflow-hidden print:h-auto print:overflow-visible print:block'
                    : 'hidden'
                }
              >
                <InternalExamSettings />
              </div>
            )}

            {visitedTabs['internal:activities'] && (
              <div
                className={
                  resolvedInternalTab === 'activities'
                    ? 'flex-1 min-h-0 flex flex-col lg:overflow-hidden print:h-auto print:overflow-visible print:block'
                    : 'hidden'
                }
              >
                <InternalExamActivities
                  selectedSession={selectedSession}
                  selectedExamId={selectedExamId}
                />
              </div>
            )}

            {!isActivitiesOnly && visitedTabs['internal:processing'] && (
              <div
                className={
                  resolvedInternalTab === 'processing'
                    ? 'flex-1 min-h-0 flex flex-col lg:overflow-hidden print:h-auto print:overflow-visible print:block'
                    : 'hidden'
                }
              >
                <InternalResultProcessing
                  selectedSession={selectedSession}
                  selectedExamId={selectedExamId}
                />
              </div>
            )}

            {!isActivitiesOnly && visitedTabs['internal:reports'] && (
              <div
                className={
                  resolvedInternalTab === 'reports'
                    ? 'flex-1 min-h-0 flex flex-col lg:overflow-hidden print:h-auto print:overflow-visible print:block'
                    : 'hidden'
                }
              >
                <InternalExamReports
                  selectedSession={selectedSession}
                  selectedExamId={selectedExamId}
                />
              </div>
            )}
          </div>

          {/* Public Exam Sub-Module */}
          {!isActivitiesOnly && visitedTabs['public'] && (
            <div
              className={
                resolvedSubModule === 'public'
                  ? 'flex-1 min-h-0 flex flex-col lg:overflow-hidden print:h-auto print:overflow-visible print:block'
                  : 'hidden'
              }
            >
              <PublicExamModule />
            </div>
          )}

          {/* Other Exam Sub-Module */}
          {!isActivitiesOnly && visitedTabs['other'] && (
            <div
              className={
                resolvedSubModule === 'other'
                  ? 'flex-1 min-h-0 flex flex-col lg:overflow-hidden print:h-auto print:overflow-visible print:block'
                  : 'hidden'
              }
            >
              <OtherExamModule />
            </div>
          )}
        </div>

        {/* Right-Side Compact Navigation Panel (Desktop lg+) */}
        {!isActivitiesOnly && resolvedSubModule === 'internal' && (
          <aside
            aria-label={isBn ? 'অভ্যন্তরীণ পরীক্ষা মডিউল' : 'Internal Exam Modules'}
            className="hidden lg:flex flex-col w-44 xl:w-48 shrink-0 bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-800 gap-1.5 print:hidden"
          >
            <div className="px-2 py-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
              {isBn ? 'কার্যক্রম মেনু' : 'Exam Menu'}
            </div>
            <div className="flex flex-col gap-1">
              {INTERNAL_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = resolvedInternalTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleInternalTabChange(tab.id)}
                    className={`relative w-full h-9.5 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isActive && (
                      <AnimatedActiveIndicator
                        layoutId="exam-internal-tab-pill"
                        className="absolute inset-0 rounded-lg bg-indigo-600 shadow-2xs"
                      />
                    )}
                    <Icon
                      className={`relative z-10 w-4 h-4 shrink-0 ${
                        isActive ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'
                      }`}
                    />
                    <span className="relative z-10 truncate">{isBn ? tab.labelBn : tab.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};

export default ExamHome;
