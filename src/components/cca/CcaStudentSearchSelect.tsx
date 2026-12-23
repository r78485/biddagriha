import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search, X, Check, Users, ChevronDown, CheckSquare, Square, Filter } from 'lucide-react';
import { Student, AcademicClass, AcademicSection } from '../../types';
import { toBengaliNumber } from '../../utils/numberUtils';

export interface CcaStudentSearchSelectProps {
  students: Student[];
  classes?: AcademicClass[];
  sections?: AcademicSection[];
  selectedStudentIds: string[];
  onSelectStudentIds: (ids: string[]) => void;
  multiple?: boolean;
  placeholder?: string;
  disabled?: boolean;
  label?: string;
  required?: boolean;
  selectedClassId?: string;
  selectedSectionId?: string;
  onClassChange?: (classId: string) => void;
  onSectionChange?: (sectionId: string) => void;
  showInlineClassFilters?: boolean;
  excludeStudentIds?: Set<string> | string[];
}

export const CcaStudentSearchSelect: React.FC<CcaStudentSearchSelectProps> = ({
  students,
  classes = [],
  sections = [],
  selectedStudentIds,
  onSelectStudentIds,
  multiple = false,
  placeholder,
  disabled = false,
  label,
  required = false,
  selectedClassId,
  selectedSectionId,
  onClassChange,
  onSectionChange,
  showInlineClassFilters = false,
  excludeStudentIds,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [internalClassId, setInternalClassId] = useState(selectedClassId || '');
  const [internalSectionId, setInternalSectionId] = useState(selectedSectionId || '');

  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Sync external filter changes
  useEffect(() => {
    if (selectedClassId !== undefined) {
      setInternalClassId(selectedClassId);
    }
  }, [selectedClassId]);

  useEffect(() => {
    if (selectedSectionId !== undefined) {
      setInternalSectionId(selectedSectionId);
    }
  }, [selectedSectionId]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      // Auto focus search input
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const excludedSet = useMemo(() => {
    if (!excludeStudentIds) return new Set<string>();
    return Array.isArray(excludeStudentIds) ? new Set(excludeStudentIds) : excludeStudentIds;
  }, [excludeStudentIds]);

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const sectionMap = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections]);

  // Filter students based on class, section, search query, and exclusions
  const filteredStudents = useMemo(() => {
    const effectiveClassId = showInlineClassFilters ? internalClassId : selectedClassId || internalClassId;
    const effectiveSecId = showInlineClassFilters ? internalSectionId : selectedSectionId || internalSectionId;

    const q = searchQuery.trim().toLowerCase();
    const bnQ = toBengaliNumber(q);

    return students.filter((st) => {
      // Must be active
      if (st.status && st.status !== 'active') return false;

      // Exclude already added
      if (excludedSet.has(st.id)) return false;

      // Class filter
      if (effectiveClassId && st.classId !== effectiveClassId) return false;

      // Section filter
      if (effectiveSecId && st.sectionId !== effectiveSecId) return false;

      // Search filter
      if (!q) return true;

      const nameEn = (st.name || '').toLowerCase();
      const nameBn = (st.nameBn || '').toLowerCase();
      const roll = String(st.roll || '');
      const rollBn = toBengaliNumber(roll);
      const studentId = (st.studentId || '').toLowerCase();

      return (
        nameEn.includes(q) ||
        nameBn.includes(q) ||
        roll.includes(q) ||
        rollBn.includes(q) ||
        rollBn.includes(bnQ) ||
        studentId.includes(q)
      );
    });
  }, [
    students,
    excludedSet,
    showInlineClassFilters,
    internalClassId,
    internalSectionId,
    selectedClassId,
    selectedSectionId,
    searchQuery,
  ]);

  // Map of currently selected students for quick display
  const selectedStudents = useMemo(() => {
    const idSet = new Set(selectedStudentIds);
    return students.filter((s) => idSet.has(s.id));
  }, [students, selectedStudentIds]);

  // Toggle single selection
  const handleToggleStudent = (id: string) => {
    if (multiple) {
      if (selectedStudentIds.includes(id)) {
        onSelectStudentIds(selectedStudentIds.filter((x) => x !== id));
      } else {
        onSelectStudentIds([...selectedStudentIds, id]);
      }
    } else {
      onSelectStudentIds([id]);
      setIsOpen(false);
    }
  };

  // Toggle Select All in current filtered list
  const handleToggleSelectAll = () => {
    const currentFilteredIds = filteredStudents.map((s) => s.id);
    const allSelected = currentFilteredIds.length > 0 && currentFilteredIds.every((id) => selectedStudentIds.includes(id));

    if (allSelected) {
      // Deselect current filtered
      const filterSet = new Set(currentFilteredIds);
      onSelectStudentIds(selectedStudentIds.filter((id) => !filterSet.has(id)));
    } else {
      // Select all current filtered
      const combined = Array.from(new Set([...selectedStudentIds, ...currentFilteredIds]));
      onSelectStudentIds(combined);
    }
  };

  const handleClearAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelectStudentIds([]);
  };

  // Format student summary display
  const displayText = useMemo(() => {
    if (selectedStudents.length === 0) {
      return placeholder || (multiple ? 'শিক্ষার্থী নির্বাচন করুন (একাধিক সম্ভব)...' : 'শিক্ষার্থী নির্বাচন করুন...');
    }
    if (!multiple) {
      const st = selectedStudents[0];
      const cls = classMap.get(st.classId);
      const sec = st.sectionId ? sectionMap.get(st.sectionId) : undefined;
      const classSec = [cls?.nameBn || cls?.name, sec?.nameBn || sec?.name].filter(Boolean).join(' - ');
      return `রোল: ${toBengaliNumber(st.roll || '—')} — ${st.nameBn || st.name}${classSec ? ` (${classSec})` : ''}`;
    }
    return `${toBengaliNumber(selectedStudents.length)} জন শিক্ষার্থী নির্বাচিত`;
  }, [selectedStudents, multiple, placeholder, classMap, sectionMap]);

  return (
    <div className="relative w-full" ref={dropdownRef}>
      {label && (
        <label className="block text-[11px] font-bold text-slate-700 mb-1">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Main trigger button */}
      <div
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`w-full min-h-[34px] px-3 py-1.5 bg-white border rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors shadow-2xs ${
          disabled
            ? 'bg-slate-100 border-slate-200 cursor-not-allowed opacity-60'
            : isOpen
            ? 'border-emerald-500 ring-2 ring-emerald-500/10'
            : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Users className={`w-3.5 h-3.5 shrink-0 ${selectedStudents.length > 0 ? 'text-emerald-600' : 'text-slate-400'}`} />
          <span className={`truncate font-semibold ${selectedStudents.length > 0 ? 'text-slate-800' : 'text-slate-400'}`}>
            {displayText}
          </span>
          {multiple && selectedStudents.length > 0 && (
            <span className="shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              {toBengaliNumber(selectedStudents.length)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 text-slate-400">
          {selectedStudents.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              title="নির্বাচন মুছুন"
              className="p-0.5 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180 text-emerald-600' : ''}`} />
        </div>
      </div>

      {/* Dropdown panel */}
      {isOpen && (
        <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in-50 duration-150">
          {/* Header: Search Box & Inline Filters */}
          <div className="p-2.5 bg-slate-50 border-b border-slate-200 space-y-2">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="নাম, রোল বা আইডি দিয়ে খুঁজুন..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Optional Inline Class & Section Filters */}
            {showInlineClassFilters && (
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <select
                  value={internalClassId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    setInternalClassId(cid);
                    if (onClassChange) onClassChange(cid);
                  }}
                  className="px-2 py-1 bg-white border border-slate-300 rounded-md text-[11px] font-semibold text-slate-700 focus:outline-none focus:border-emerald-500"
                >
                  <option value="">সকল শ্রেণি</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameBn || c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={internalSectionId}
                  onChange={(e) => {
                    const sid = e.target.value;
                    setInternalSectionId(sid);
                    if (onSectionChange) onSectionChange(sid);
                  }}
                  className="px-2 py-1 bg-white border border-slate-300 rounded-md text-[11px] font-semibold text-slate-700 focus:outline-none focus:border-emerald-500"
                >
                  <option value="">সকল শাখা</option>
                  {sections
                    .filter((s) => !internalClassId || s.classId === internalClassId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nameBn || s.name}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Multi-Select Action Bar */}
            {multiple && (
              <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1">
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  disabled={filteredStudents.length === 0}
                  className="flex items-center gap-1.5 font-bold text-emerald-700 hover:text-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {filteredStudents.length > 0 &&
                  filteredStudents.every((s) => selectedStudentIds.includes(s.id)) ? (
                    <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Square className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>সবাইকে নির্বাচন ({toBengaliNumber(filteredStudents.length)})</span>
                </button>

                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-500">
                    নির্বাচিত: <strong className="text-emerald-700 font-bold">{toBengaliNumber(selectedStudentIds.length)}</strong> জন
                  </span>
                  {selectedStudentIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onSelectStudentIds([])}
                      className="text-rose-600 hover:text-rose-700 font-bold hover:underline"
                    >
                      মুছুন
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Student List */}
          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
            {filteredStudents.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                {searchQuery ? 'খোঁজার ফলাফলে কোনো শিক্ষার্থী পাওয়া যায়নি।' : 'কোনো শিক্ষার্থী অবশিষ্ট নেই।'}
              </div>
            ) : (
              filteredStudents.map((st) => {
                const isSelected = selectedStudentIds.includes(st.id);
                const cls = classMap.get(st.classId);
                const sec = st.sectionId ? sectionMap.get(st.sectionId) : undefined;
                const classSecName = [cls?.nameBn || cls?.name, sec?.nameBn || sec?.name].filter(Boolean).join(' - ');

                return (
                  <div
                    key={st.id}
                    onClick={() => handleToggleStudent(st.id)}
                    className={`px-3 py-2 flex items-center justify-between gap-2.5 cursor-pointer transition-colors text-xs ${
                      isSelected
                        ? 'bg-emerald-50/80 text-emerald-900 font-semibold'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {multiple ? (
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      ) : (
                        <div
                          className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'border-emerald-600 bg-emerald-600'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold text-slate-900">
                          {st.nameBn || st.name}
                        </div>
                        <div className="text-[10px] text-slate-500 flex items-center gap-2 font-medium">
                          <span>রোল: {toBengaliNumber(st.roll || '—')}</span>
                          {classSecName && <span>• {classSecName}</span>}
                        </div>
                      </div>
                    </div>

                    {isSelected && (
                      <span className="shrink-0 text-[10px] font-bold text-emerald-700 bg-emerald-100/70 px-1.5 py-0.5 rounded">
                        নির্বাচিত
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer (For multiple mode) */}
          {multiple && (
            <div className="p-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-600 font-medium">
                {selectedStudentIds.length > 0
                  ? `মোট ${toBengaliNumber(selectedStudentIds.length)} জন শিক্ষার্থী নির্বাচন করা হয়েছে`
                  : 'অন্তত একজন শিক্ষার্থী নির্বাচন করুন'}
              </span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
              >
                সম্পন্ন করুন
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
