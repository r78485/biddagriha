import React from 'react';
import { Institution } from '../../../types';
import { toBengaliNumber } from '../../../utils/bengaliUtils';

interface ExamLetterheadProps {
  institution?: Institution;
  reportTitle: string;
  examLine: string;
  classLine: string;
  extraMetaLine?: string;
  isBn: boolean;
  /** 'left-logo' places the institutional logo on the left side of the letterhead */
  variant?: 'left-logo' | 'centered';
  /** Compact repeating letterhead for pages 2+ of multi-page PDF reports */
  compact?: boolean;
  showLogo?: boolean;
}

/**
 * Unified database-driven Institutional Letterhead for all Examination PDF & Print reports.
 * Guarantees pure language consistency, crisp hierarchy, and clean repeating page-2+ headers.
 */
export const ExamLetterhead: React.FC<ExamLetterheadProps> = ({
  institution,
  reportTitle,
  examLine,
  classLine,
  extraMetaLine,
  isBn,
  variant = 'left-logo',
  compact = false,
  showLogo = true
}) => {
  const logoSrc = institution?.logoUrl || institution?.logo;
  const instName = isBn
    ? institution?.nameBn || institution?.name || ''
    : institution?.name || institution?.nameBn || '';
  const instAddress = isBn
    ? institution?.addressBn || institution?.address || ''
    : institution?.address || institution?.addressBn || '';
  const eiinDisplay = institution?.eiin
    ? isBn
      ? `ইআইআইএন: ${toBengaliNumber(institution.eiin)}`
      : `EIIN: ${institution.eiin}`
    : '';

  if (compact) {
    return (
      <div className="pb-2 mb-2.5 border-b-2 border-slate-900 flex items-center justify-between gap-3 text-slate-900">
        <div className="flex items-center gap-2.5 min-w-0">
          {showLogo && logoSrc && (
            <img src={logoSrc} alt="" className="w-9 h-9 object-contain shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 leading-tight truncate">
              {instName}
            </div>
            <div className="text-[11px] font-semibold text-slate-700 leading-tight">
              {examLine}
            </div>
            <div className="text-[11px] font-semibold text-slate-700 leading-tight">
              {classLine}
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="px-2.5 py-0.5 bg-slate-900 text-white rounded text-[10px] font-bold tracking-wide inline-block">
            {reportTitle}
          </div>
          {extraMetaLine && (
            <div className="text-[10px] text-slate-600 font-medium mt-0.5">{extraMetaLine}</div>
          )}
        </div>
      </div>
    );
  }

  if (variant === 'left-logo') {
    return (
      <div className="pb-3 mb-3 border-b-2 border-slate-900 text-slate-900">
        <div className="flex items-center gap-4">
          {showLogo && logoSrc && (
            <div className="w-16 h-16 shrink-0 flex items-center justify-center">
              <img src={logoSrc} alt="" className="max-w-16 max-h-16 object-contain" />
            </div>
          )}
          <div className="flex-1 text-center">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-tight tracking-tight">
              {instName}
            </h1>
            {(instAddress || eiinDisplay) && (
              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                {[instAddress, eiinDisplay].filter(Boolean).join(' • ')}
              </p>
            )}
            <div className="mt-1.5">
              <span className="inline-block px-3.5 py-0.5 bg-slate-900 text-white rounded text-xs font-bold tracking-wide">
                {reportTitle}
              </span>
            </div>
            <div className="mt-1.5 space-y-0.5 text-xs font-bold text-slate-800">
              <div>{examLine}</div>
              <div>{classLine}</div>
              {extraMetaLine && (
                <div className="text-[11px] font-semibold text-slate-600">{extraMetaLine}</div>
              )}
            </div>
          </div>
          {/* Right visual balance spacer matching logo width */}
          {showLogo && logoSrc && <div className="w-16 shrink-0 hidden sm:block" />}
        </div>
      </div>
    );
  }

  return (
    <div className="text-center pb-3 mb-3 border-b-2 border-slate-900 text-slate-900">
      <div className="flex items-center justify-center gap-3">
        {showLogo && logoSrc && (
          <img src={logoSrc} alt="" className="w-12 h-12 object-contain shrink-0" />
        )}
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-tight">{instName}</h1>
          {(instAddress || eiinDisplay) && (
            <p className="text-[11px] text-slate-600 mt-0.5">
              {[instAddress, eiinDisplay].filter(Boolean).join(' • ')}
            </p>
          )}
        </div>
      </div>
      <div className="mt-1.5">
        <span className="inline-block px-3.5 py-0.5 bg-slate-900 text-white rounded text-xs font-bold tracking-wide">
          {reportTitle}
        </span>
      </div>
      <div className="mt-1.5 space-y-0.5 text-xs font-bold text-slate-800">
        <div>{examLine}</div>
        <div>{classLine}</div>
        {extraMetaLine && (
          <div className="text-[11px] font-semibold text-slate-600">{extraMetaLine}</div>
        )}
      </div>
    </div>
  );
};
