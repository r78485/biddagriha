import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { toBengaliNumber, toEnglishNumber } from '../../utils/bengaliUtils';

interface EstablishmentDatePickerProps {
  value: string;
  onChange: (val: string) => void;
  language?: 'bn' | 'en';
}

const MONTHS = [
  { index: 0, value: '01', nameEn: 'January', nameBn: 'জানুয়ারি' },
  { index: 1, value: '02', nameEn: 'February', nameBn: 'ফেব্রুয়ারি' },
  { index: 2, value: '03', nameEn: 'March', nameBn: 'মার্চ' },
  { index: 3, value: '04', nameEn: 'April', nameBn: 'এপ্রিল' },
  { index: 4, value: '05', nameEn: 'May', nameBn: 'মে' },
  { index: 5, value: '06', nameEn: 'June', nameBn: 'জুন' },
  { index: 6, value: '07', nameEn: 'July', nameBn: 'জুলাই' },
  { index: 7, value: '08', nameEn: 'August', nameBn: 'আগস্ট' },
  { index: 8, value: '09', nameEn: 'September', nameBn: 'সেপ্টেম্বর' },
  { index: 9, value: '10', nameEn: 'October', nameBn: 'অক্টোবর' },
  { index: 10, value: '11', nameEn: 'November', nameBn: 'নভেম্বর' },
  { index: 11, value: '12', nameEn: 'December', nameBn: 'ডিসেম্বর' },
];

const WEEKDAYS_BN = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'];
const WEEKDAYS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/**
 * Simple, compact establishment date input & calendar popover:
 * - Direct manual typing (YYYY-MM-DD or YYYY, auto-converts Bengali digits)
 * - Easy Year & Month selectors with clickable day grid
 */
export const EstablishmentDatePicker: React.FC<EstablishmentDatePickerProps> = ({
  value,
  onChange,
  language = 'bn',
}) => {
  const isBn = language === 'bn';
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentYear = new Date().getFullYear();
  const yearsList = useMemo(() => {
    const list: number[] = [];
    for (let y = currentYear; y >= 1800; y--) {
      list.push(y);
    }
    return list;
  }, [currentYear]);

  const parsed = useMemo(() => {
    const clean = toEnglishNumber(value || '').trim();
    const matchFull = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (matchFull) {
      return {
        year: Math.min(currentYear, Math.max(1800, parseInt(matchFull[1], 10))),
        monthIndex: Math.min(11, Math.max(0, parseInt(matchFull[2], 10) - 1)),
        day: Math.min(31, Math.max(1, parseInt(matchFull[3], 10))),
      };
    }
    const matchYear = clean.match(/^(\d{4})$/);
    if (matchYear) {
      return {
        year: Math.min(currentYear, Math.max(1800, parseInt(matchYear[1], 10))),
        monthIndex: 0,
        day: null as number | null,
      };
    }
    return { year: 1995, monthIndex: 0, day: null as number | null };
  }, [value, currentYear]);

  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.monthIndex);

  useEffect(() => {
    if (isOpen) {
      setViewYear(parsed.year);
      setViewMonth(parsed.monthIndex);
    }
  }, [isOpen, parsed.year, parsed.monthIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [isOpen]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const handleManualInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const converted = toEnglishNumber(e.target.value);
    const cleaned = converted.replace(/[^0-9-]/g, '').slice(0, 10);
    onChange(cleaned);
  };

  const handleSelectDay = (day: number) => {
    const mm = String(viewMonth + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    onChange(`${viewYear}-${mm}-${dd}`);
    setIsOpen(false);
  };

  const stepMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    const y = Math.min(currentYear, Math.max(1800, d.getFullYear()));
    setViewYear(y);
    setViewMonth(d.getMonth());
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      <div className="relative flex items-center">
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
          <Calendar className="h-4 w-4" />
        </div>

        <input
          type="text"
          inputMode="numeric"
          placeholder={isBn ? 'YYYY-MM-DD বা শুধু সাল (যেমন: 1995-01-01)' : 'YYYY-MM-DD or YYYY (e.g. 1995-01-01)'}
          value={value}
          onChange={handleManualInput}
          className="w-full h-10 pl-10 pr-16 text-sm border border-slate-200 bg-slate-50/80 focus:bg-white rounded-xl focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 outline-none transition-colors font-mono"
        />

        <div className="absolute right-1.5 flex items-center gap-1">
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label={isBn ? 'মুছুন' : 'Clear date'}
              className="p-1 text-slate-400 hover:text-rose-600 rounded-md cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label={isBn ? 'ক্যালেন্ডার খুলুন' : 'Open calendar'}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isOpen
                ? 'bg-indigo-600 text-white'
                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-50 mt-1.5 w-72 rounded-xl bg-white border border-slate-200 shadow-xl p-3 space-y-2.5">
          {/* Month & Year Direct Selectors */}
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
              aria-label={isBn ? 'পূর্ববর্তী মাস' : 'Previous month'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5 flex-1">
              <select
                aria-label={isBn ? 'মাস' : 'Month'}
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="flex-1 h-8 px-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-slate-50 text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.index}>
                    {isBn ? m.nameBn : m.nameEn}
                  </option>
                ))}
              </select>

              <select
                aria-label={isBn ? 'সাল' : 'Year'}
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="w-20 h-8 px-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-slate-50 text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
              >
                {yearsList.map((y) => (
                  <option key={y} value={y}>
                    {isBn ? toBengaliNumber(y) : y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => stepMonth(1)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
              aria-label={isBn ? 'পরবর্তী মাস' : 'Next month'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
            {(isBn ? WEEKDAYS_BN : WEEKDAYS_EN).map((d) => (
              <div key={d} className="py-0.5">
                {d}
              </div>
            ))}
          </div>

          {/* Calendar Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} />;
              }
              const isSelected =
                parsed.day === day && parsed.year === viewYear && parsed.monthIndex === viewMonth;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={`h-7 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 text-white font-bold'
                      : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                  }`}
                >
                  {isBn ? toBengaliNumber(day) : day}
                </button>
              );
            })}
          </div>

          {/* Quick Year-Only Action */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
            <button
              type="button"
              onClick={() => {
                onChange(String(viewYear));
                setIsOpen(false);
              }}
              className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
            >
              {isBn ? `শুধু ${toBengaliNumber(viewYear)} সাল ব্যবহার করুন` : `Use year ${viewYear} only`}
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-slate-500 hover:text-slate-700 font-medium cursor-pointer"
            >
              {isBn ? 'বন্ধ' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
