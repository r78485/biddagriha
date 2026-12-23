import React, { useState, useEffect } from 'react';

export type ReportLanguage = 'bn' | 'en';

/**
 * Syncs report language automatically with the global software language (`defaultIsBn`),
 * while allowing the user to switch between Bengali and English per report anytime.
 */
export function useReportLanguage(defaultIsBn: boolean): [ReportLanguage, (lang: ReportLanguage) => void, boolean] {
  const [reportLang, setReportLang] = useState<ReportLanguage>(defaultIsBn ? 'bn' : 'en');

  useEffect(() => {
    setReportLang(defaultIsBn ? 'bn' : 'en');
  }, [defaultIsBn]);

  return [reportLang, setReportLang, reportLang === 'bn'];
}

interface ReportLanguageToggleProps {
  value: ReportLanguage;
  onChange: (lang: ReportLanguage) => void;
  className?: string;
}

export const ReportLanguageToggle: React.FC<ReportLanguageToggleProps> = ({
  value,
  onChange,
  className = ''
}) => {
  return (
    <div
      className={`inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold shrink-0 ${className}`}
      role="group"
      aria-label="Report Language"
    >
      <button
        type="button"
        onClick={() => onChange('bn')}
        className={`px-2 py-1 rounded-md transition-colors ${
          value === 'bn'
            ? 'bg-white text-slate-900 shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        বাংলা
      </button>
      <button
        type="button"
        onClick={() => onChange('en')}
        className={`px-2 py-1 rounded-md transition-colors ${
          value === 'en'
            ? 'bg-white text-slate-900 shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        English
      </button>
    </div>
  );
};
