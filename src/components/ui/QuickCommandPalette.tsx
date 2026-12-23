import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Command, Users, X, CornerDownLeft } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { isActiveStudent } from '../../utils/studentStatus';
import { toBengaliNumber } from '../../utils/bengaliUtils';

export interface CommandNavItem {
  id: string;
  path: string;
  titleBn: string;
  titleEn: string;
  sectionBn?: string;
  sectionEn?: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface QuickCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  navItems: CommandNavItem[];
  isBn: boolean;
}

/**
 * Keyboard-first desktop command palette (Ctrl+K / Cmd+K) for instant
 * module navigation and live student directory jump. Zero dummy items.
 */
export const QuickCommandPalette: React.FC<QuickCommandPaletteProps> = ({
  isOpen,
  onClose,
  navItems,
  isBn
}) => {
  const navigate = useNavigate();
  const students = useAppStore((s) => s.students);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const canSearchStudents = useMemo(
    () => navItems.some((n) => n.id === 'students'),
    [navItems]
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedModules = navItems
      .filter((item) => {
        if (!q) return true;
        return (
          item.titleBn.toLowerCase().includes(q) ||
          item.titleEn.toLowerCase().includes(q) ||
          item.path.toLowerCase().includes(q)
        );
      })
      .map((item) => ({
        kind: 'module' as const,
        id: `mod_${item.id}`,
        title: isBn ? item.titleBn : item.titleEn,
        subtitle: isBn ? item.sectionBn || item.path : item.sectionEn || item.path,
        path: item.path,
        icon: item.icon
      }));

    const matchedStudents =
      q.length >= 2 && canSearchStudents
        ? (students || [])
            .filter(isActiveStudent)
            .filter(
              (st) =>
                (st.name || '').toLowerCase().includes(q) ||
                (st.nameBn || '').toLowerCase().includes(q) ||
                String(st.studentId || '').toLowerCase().includes(q) ||
                String(st.roll || '').toLowerCase().includes(q)
            )
            .slice(0, 6)
            .map((st) => ({
              kind: 'student' as const,
              id: `st_${st.id}`,
              title: isBn ? st.nameBn || st.name : st.name,
              subtitle: isBn
                ? `রোল: ${toBengaliNumber(st.roll || '—')} • ${st.class || ''} • আইডি: ${st.studentId}`
                : `Roll: ${st.roll || '—'} • ${st.class || ''} • ID: ${st.studentId}`,
              path: `/students/list?q=${encodeURIComponent(st.studentId || st.name)}`,
              icon: Users
            }))
        : [];

    return [...matchedModules, ...matchedStudents];
  }, [query, navItems, students, canSearchStudents, isBn]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          results.length > 0 ? (prev - 1 + results.length) % results.length : 0
        );
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        navigate(results[activeIndex].path);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, results, activeIndex, navigate, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/55 backdrop-blur-[2px] flex items-start justify-center pt-3 sm:pt-[12vh] px-3 sm:px-4 pb-safe print:hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={isBn ? 'দ্রুত নেভিগেশন' : 'Quick Navigation'}
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)] sm:max-h-[76dvh]">
        <div className="flex items-center gap-2.5 px-3.5 py-3 sm:py-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isBn
                ? 'মডিউল বা শিক্ষার্থীর নাম / রোল / আইডি খুঁজুন...'
                : 'Jump to module or search student name / roll / ID...'
            }
            className="flex-1 min-w-0 bg-transparent text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-y-contain py-1.5 divide-y divide-slate-100 dark:divide-slate-800/60">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {isBn ? 'কোনো ফলাফল পাওয়া যায়নি' : 'No matching modules or records found'}
            </div>
          ) : (
            results.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    navigate(item.path);
                    onClose();
                  }}
                  className={`w-full px-3.5 py-2.5 sm:py-2 min-h-[46px] sm:min-h-0 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-indigo-50/90 dark:bg-indigo-950/60 text-indigo-950 dark:text-indigo-100'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.title}</div>
                      <div className="text-[11px] sm:text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <ArrowRight
                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                      selected ? 'text-indigo-600 dark:text-indigo-400 translate-x-0.5' : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                </button>
              );
            })
          )}
        </div>

        <div className="hidden sm:flex px-3.5 py-2 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="w-3 h-3" /> {isBn ? 'খুলুন' : 'Open'}
            </span>
            <span>↑↓ {isBn ? 'নির্বাচন' : 'Navigate'}</span>
            <span>Esc {isBn ? 'বন্ধ' : 'Close'}</span>
          </div>
          <span className="inline-flex items-center gap-1 font-mono">
            <Command className="w-3 h-3" />K
          </span>
        </div>
      </div>
    </div>
  );
};
