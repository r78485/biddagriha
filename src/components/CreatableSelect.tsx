import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Plus, Check, ChevronDown, X } from 'lucide-react';

export type CreatableOption =
  | string
  | { id: string; name: string; nameBn?: string; label?: string };

interface Props {
  options: CreatableOption[];
  value?: string;
  onChange: (value: string, id?: string) => void;
  onAddNew?: (newValue: string, generatedId?: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  language?: 'bn' | 'en';
  /**
   * 'select' (default): dropdown button with internal search & add-new.
   * 'combobox': direct free-text input with live autocomplete suggestions and automatic save on new entries.
   */
  mode?: 'select' | 'combobox';
  /** Show a clear (X) button when a value is selected/entered (default: true). */
  allowClear?: boolean;
}

export const CreatableSelect: React.FC<Props> = React.memo(({
  options = [],
  value = '',
  onChange,
  onAddNew,
  placeholder,
  className = '',
  disabled = false,
  language = 'bn',
  mode = 'select',
  allowClear = true,
}) => {
  const isBn = language === 'bn';
  const effectivePlaceholder = placeholder || (isBn ? 'নির্বাচন করুন বা লিখুন' : 'Select or type');
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [customValue, setCustomValue] = useState('');
  const [openUpward, setOpenUpward] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Normalized options coming strictly from existing database / passed options
  const baseNormalizedOptions = useMemo(() => {
    const list: { id: string; name: string; nameBn: string; label: string }[] = [];
    const seenKeys = new Set<string>();

    options.forEach((opt) => {
      if (typeof opt === 'string') {
        const trimmed = opt.trim();
        if (trimmed && !seenKeys.has(trimmed.toLowerCase())) {
          seenKeys.add(trimmed.toLowerCase());
          list.push({
            id: trimmed.toLowerCase().replace(/[^a-z0-9]/g, '_'),
            name: trimmed,
            nameBn: trimmed,
            label: trimmed,
          });
        }
      } else if (opt && typeof opt === 'object') {
        const cleanName = (opt.name || '').trim();
        const cleanBn = (opt.nameBn || '').trim();
        const cleanId = (opt.id || '').trim();
        const primaryLabel = opt.label
          ? opt.label.trim()
          : isBn
          ? cleanBn || cleanName
          : cleanName || cleanBn;

        if (primaryLabel && !seenKeys.has(primaryLabel.toLowerCase())) {
          seenKeys.add(primaryLabel.toLowerCase());
          if (cleanName) seenKeys.add(cleanName.toLowerCase());
          if (cleanBn) seenKeys.add(cleanBn.toLowerCase());
          if (cleanId) seenKeys.add(cleanId.toLowerCase());
          list.push({
            id: cleanId || primaryLabel.toLowerCase().replace(/[^a-z0-9]/g, '_'),
            name: cleanName || primaryLabel,
            nameBn: cleanBn || primaryLabel,
            label: primaryLabel,
          });
        }
      }
    });

    return list;
  }, [options, isBn]);

  // In select mode, preserve any previously saved custom value in the options list if not already present
  const normalizedOptions = useMemo(() => {
    if (mode === 'combobox') return baseNormalizedOptions;
    const list = [...baseNormalizedOptions];
    if (value) {
      const cleanVal = value.trim();
      const valLower = cleanVal.toLowerCase();
      const exists = list.some(
        (o) =>
          o.label.toLowerCase() === valLower ||
          o.name.toLowerCase() === valLower ||
          o.nameBn.toLowerCase() === valLower ||
          o.id.toLowerCase() === valLower
      );
      if (cleanVal && !exists) {
        list.unshift({
          id: cleanVal.toLowerCase().replace(/[^a-z0-9]/g, '_'),
          name: cleanVal,
          nameBn: cleanVal,
          label: cleanVal,
        });
      }
    }
    return list;
  }, [baseNormalizedOptions, value, mode]);

  const findExactBaseMatch = (raw: string) => {
    const lower = raw.trim().toLowerCase();
    if (!lower) return undefined;
    return baseNormalizedOptions.find(
      (o) =>
        o.label.toLowerCase() === lower ||
        o.name.toLowerCase() === lower ||
        o.nameBn.toLowerCase() === lower ||
        o.id.toLowerCase() === lower
    );
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsAddingNew(false);
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen && wrapperRef.current) {
      const rect = wrapperRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      if (spaceBelow < 250 && spaceAbove > spaceBelow) {
        setOpenUpward(true);
      } else {
        setOpenUpward(false);
      }
    }
  }, [isOpen]);

  const selectedItem = useMemo(() => {
    if (!value) return undefined;
    const valLower = value.toLowerCase().trim();
    return normalizedOptions.find(
      (o) =>
        o.label.toLowerCase() === valLower ||
        o.name.toLowerCase() === valLower ||
        o.nameBn.toLowerCase() === valLower ||
        o.id.toLowerCase() === valLower
    );
  }, [normalizedOptions, value]);

  const effectiveSearchQuery = mode === 'combobox' ? value || '' : searchTerm || '';

  const filteredOptions = useMemo(() => {
    const term = effectiveSearchQuery.toLowerCase().trim();
    if (!term) return normalizedOptions.slice(0, 60);
    return normalizedOptions
      .filter(
        (opt) =>
          opt.label.toLowerCase().includes(term) ||
          opt.name.toLowerCase().includes(term) ||
          opt.nameBn.toLowerCase().includes(term) ||
          opt.id.toLowerCase().includes(term)
      )
      .slice(0, 60);
  }, [normalizedOptions, effectiveSearchQuery]);

  const hasExactSearchMatch = useMemo(() => {
    const term = effectiveSearchQuery.trim().toLowerCase();
    if (!term) return true;
    return baseNormalizedOptions.some(
      (o) =>
        o.label.toLowerCase() === term ||
        o.name.toLowerCase() === term ||
        o.nameBn.toLowerCase() === term
    );
  }, [baseNormalizedOptions, effectiveSearchQuery]);

  const handleSelect = (item: { id: string; name: string; nameBn: string; label: string }) => {
    onChange(item.label, item.id);
    setIsOpen(false);
    setSearchTerm('');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    onChange('', '');
    setSearchTerm('');
    if (mode === 'combobox') {
      setIsOpen(true);
      inputRef.current?.focus();
    } else {
      setIsOpen(false);
    }
  };

  const commitNewValue = (rawVal: string) => {
    const trimmed = rawVal.trim();
    if (!trimmed) return;
    const existing = findExactBaseMatch(trimmed);
    if (existing) {
      onChange(existing.label, existing.id);
      setCustomValue('');
      setSearchTerm('');
      setIsAddingNew(false);
      setIsOpen(false);
      return;
    }
    const slug =
      trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') ||
      Date.now().toString(36);
    const generatedId = `custom_${slug}`;
    if (onAddNew) {
      onAddNew(trimmed, generatedId);
    } else {
      onChange(trimmed, generatedId);
    }
    setCustomValue('');
    setSearchTerm('');
    setIsAddingNew(false);
    setIsOpen(false);
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    commitNewValue(customValue);
  };

  // === COMBOBOX MODE: Direct free-text input with live autocomplete & auto-save ===
  if (mode === 'combobox') {
    const showDropdown = isOpen && !disabled && (filteredOptions.length > 0 || Boolean((value || '').trim() && !hasExactSearchMatch));

    return (
      <div className={`relative ${isOpen ? 'z-50' : 'z-0'} ${className}`} ref={wrapperRef}>
        <div
          className={`w-full flex items-center rounded-lg border border-slate-300 bg-white shadow-xs hover:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-500 ${
            disabled ? 'opacity-60 cursor-not-allowed bg-slate-50' : ''
          }`}
        >
          <input
            ref={inputRef}
            type="text"
            disabled={disabled}
            value={value || ''}
            placeholder={effectivePlaceholder}
            onFocus={() => !disabled && setIsOpen(true)}
            onChange={(e) => {
              const nextVal = e.target.value;
              const matched = findExactBaseMatch(nextVal);
              onChange(nextVal, matched ? matched.id : '');
              if (!isOpen) setIsOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setIsOpen(false);
              } else if (e.key === 'Enter') {
                const trimmed = (value || '').trim();
                if (trimmed) {
                  e.preventDefault();
                  commitNewValue(trimmed);
                }
              }
            }}
            onBlur={() => {
              // Auto-record newly typed non-empty value into Master Data cleanly on blur
              const trimmed = (value || '').trim();
              if (trimmed && !findExactBaseMatch(trimmed) && onAddNew) {
                onAddNew(trimmed);
              }
            }}
            className="w-full bg-transparent px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed"
          />
          {allowClear && !disabled && Boolean(value) && (
            <button
              type="button"
              onMouseDown={handleClear}
              title={isBn ? 'মুছে ফেলুন' : 'Clear'}
              aria-label={isBn ? 'মুছে ফেলুন' : 'Clear'}
              className="p-1 mr-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-full transition-colors cursor-pointer shrink-0"
            >
              <X size={14} />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onMouseDown={(e) => {
              e.preventDefault();
              if (!disabled) {
                setIsOpen((prev) => !prev);
                inputRef.current?.focus();
              }
            }}
            className="pr-2.5 pl-1 py-2 text-slate-400 hover:text-slate-600 cursor-pointer shrink-0 disabled:cursor-not-allowed"
          >
            <ChevronDown size={15} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {showDropdown && (
          <div
            className={`absolute z-50 ${
              openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            } w-full min-w-[200px] rounded-xl bg-white shadow-2xl border border-slate-200 py-1 text-sm max-h-56 overflow-hidden flex flex-col`}
          >
            {filteredOptions.length > 0 && (
              <div className="overflow-y-auto max-h-44 divide-y divide-slate-50">
                {filteredOptions.map((opt) => {
                  const isSelected =
                    value === opt.label || value === opt.name || value === opt.nameBn || value === opt.id;
                  return (
                    <div
                      key={opt.id + opt.label}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelect(opt);
                      }}
                      className={`px-3 py-1.5 text-xs flex items-center justify-between cursor-pointer hover:bg-indigo-50 transition-colors ${
                        isSelected ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-slate-700'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && <Check size={14} className="text-indigo-600 shrink-0 ml-1.5" />}
                    </div>
                  );
                })}
              </div>
            )}

            {(value || '').trim() && !hasExactSearchMatch && (
              <div className="border-t border-slate-100 px-3 py-1.5 bg-indigo-50/50 text-[11px] text-indigo-700 flex items-center justify-between gap-2">
                <span className="truncate">
                  {isBn
                    ? `নতুন তথ্য "${(value || '').trim()}" স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে`
                    : `New entry "${(value || '').trim()}" will auto-save`}
                </span>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    commitNewValue(value || '');
                  }}
                  className="font-semibold text-indigo-700 hover:text-indigo-900 underline shrink-0 cursor-pointer"
                >
                  {isBn ? 'সংরক্ষণ' : 'Save'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // === SELECT MODE (Default): Dropdown selector with search, clear button & add-new ===
  return (
    <div className={`relative ${isOpen ? 'z-50' : 'z-0'} ${className}`} ref={wrapperRef}>
      <div
        className={`w-full flex items-center justify-between gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-xs cursor-pointer hover:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-500 ${
          disabled ? 'opacity-60 cursor-not-allowed bg-slate-50' : ''
        }`}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
      >
        <div className="flex items-center gap-1.5 truncate flex-1 min-w-0">
          <span className={`block truncate ${value ? 'text-slate-900 font-medium' : 'text-slate-400'}`}>
            {selectedItem?.label || value || effectivePlaceholder}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {allowClear && !disabled && Boolean(value) && (
            <button
              type="button"
              onClick={handleClear}
              title={isBn ? 'বাদ দিন' : 'Clear'}
              aria-label={isBn ? 'বাদ দিন' : 'Clear'}
              className="p-0.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-full transition-colors cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
          <ChevronDown size={16} className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </div>

      {isOpen && !disabled && (
        <div className={`absolute z-50 ${openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} w-full min-w-[220px] rounded-xl bg-white shadow-2xl border border-slate-200 py-1.5 text-sm max-h-64 overflow-hidden flex flex-col`}>
          {/* Search input */}
          <div className="px-2.5 pb-1.5 pt-1 border-b border-slate-100">
            <input
              type="text"
              placeholder={isBn ? 'খুঁজুন বা নতুন লিখুন...' : 'Search or type new...'}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchTerm.trim() && !hasExactSearchMatch) {
                  e.preventDefault();
                  commitNewValue(searchTerm);
                }
              }}
              className="w-full px-2.5 py-1 text-xs rounded-md border border-slate-200 focus:outline-none focus:border-indigo-500 bg-white"
              autoFocus
            />
          </div>

          {/* Options list */}
          <div className="overflow-y-auto max-h-40 py-1 divide-y divide-slate-50">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => {
                const isSelected =
                  value === opt.label || value === opt.name || value === opt.nameBn || value === opt.id;
                return (
                  <div
                    key={opt.id + opt.label}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelect(opt);
                    }}
                    className={`px-3 py-1.5 text-xs flex items-center justify-between cursor-pointer hover:bg-indigo-50 transition-colors ${
                      isSelected ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate min-w-0">
                      <span className="truncate">{opt.label}</span>
                    </div>
                    {isSelected && <Check size={14} className="text-indigo-600 shrink-0 ml-1.5" />}
                  </div>
                );
              })
            ) : (
              <div className="px-3 py-2 text-xs text-slate-400 text-center">
                {isBn ? 'কোনো তথ্য পাওয়া যায়নি' : 'No matching records found'}
              </div>
            )}
          </div>

          {/* Quick-add or custom add section */}
          <div className="border-t border-slate-100 p-2 bg-slate-50">
            {searchTerm.trim() && !hasExactSearchMatch && !isAddingNew ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  commitNewValue(searchTerm);
                }}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors cursor-pointer"
              >
                <Plus size={13} />
                <span className="truncate">
                  {isBn ? `"${searchTerm.trim()}" যোগ করুন` : `Add "${searchTerm.trim()}"`}
                </span>
              </button>
            ) : !isAddingNew ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsAddingNew(true);
                  if (searchTerm) setCustomValue(searchTerm);
                }}
                className="w-full flex items-center justify-center gap-1.5 py-1 px-2 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
              >
                <Plus size={13} />
                <span>{isBn ? 'নতুন যোগ করুন' : 'Add New'}</span>
              </button>
            ) : (
              <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
                <input
                  type="text"
                  placeholder={isBn ? 'নতুন নাম / তথ্য লিখুন...' : 'Enter new name...'}
                  value={customValue}
                  onChange={(e) => setCustomValue(e.target.value)}
                  className="w-full px-2.5 py-1 text-xs rounded-md border border-indigo-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveCustom(e);
                    }
                  }}
                />
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={handleSaveCustom}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold py-1 rounded-md transition-colors shadow-2xs cursor-pointer"
                  >
                    {isBn ? 'যোগ করুন' : 'Add'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingNew(false);
                      setCustomValue('');
                    }}
                    className="px-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold py-1 rounded-md transition-colors cursor-pointer"
                  >
                    {isBn ? 'বাতিল' : 'Cancel'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
});
