import React from 'react';
import { CommitteeSignatory } from '../../../utils/examReportUtils';
import { toBengaliNumber } from '../../../utils/bengaliUtils';

interface ExamCommitteeSignatureFooterProps {
  signatories: CommitteeSignatory[];
  showAutoSignature?: boolean;
  pageNumber?: number;
  totalPages?: number;
  isBn: boolean;
  compact?: boolean;
  dense?: boolean;
  pinBottom?: boolean;
}

/**
 * Reusable Examination Committee Signature & Pagination Footer.
 * Renders database-driven committee members on every page with optional
 * auto-signature (strictly OFF by default).
 */
export const ExamCommitteeSignatureFooter: React.FC<ExamCommitteeSignatureFooterProps> = ({
  signatories,
  showAutoSignature = false,
  pageNumber,
  totalPages,
  isBn,
  compact = false,
  dense = false,
  pinBottom = true
}) => {
  const colsClass =
    signatories.length <= 2
      ? 'grid-cols-2'
      : signatories.length === 3
      ? 'grid-cols-3'
      : 'grid-cols-4';

  const topSpacing = dense ? 'pt-3' : compact ? 'pt-5' : 'pt-8';
  const sigBoxHeight = dense
    ? showAutoSignature
      ? 'h-7'
      : 'h-5'
    : compact
    ? 'h-8'
    : 'h-10';

  return (
    <div className={`${pinBottom ? 'mt-auto' : 'mt-2'} ${topSpacing} text-slate-800`}>
      <div className={`grid ${colsClass} gap-3 text-center items-end`}>
        {signatories.map((sig) => (
          <div key={sig.id} className="flex flex-col items-center justify-end">
            <div className={`${sigBoxHeight} flex items-end justify-center mb-0.5`}>
              {showAutoSignature && sig.signatureUrl ? (
                <img
                  src={sig.signatureUrl}
                  alt=""
                  className={`${dense ? 'max-h-6' : compact ? 'max-h-7' : 'max-h-9'} max-w-[120px] object-contain`}
                />
              ) : null}
            </div>
            <div className={`${dense ? 'w-32 pt-0.5' : 'w-36 pt-1'} max-w-full border-t border-slate-800`}>
              <div className={`${dense ? 'text-[10px]' : 'text-[11px]'} font-bold text-slate-900 leading-tight`}>
                {isBn ? sig.roleTitleBn : sig.roleTitleEn}
              </div>
              {(sig.nameBn || sig.name) && (
                <div className={`${dense ? 'text-[9px]' : 'text-[10px]'} font-medium text-slate-700 leading-tight`}>
                  {isBn ? sig.nameBn || sig.name : sig.name || sig.nameBn}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {pageNumber !== undefined && totalPages !== undefined && (
        <div
          className={`${
            dense ? 'mt-1.5 pt-1 text-[9px]' : 'mt-3 pt-1.5 text-[10px]'
          } border-t border-slate-200 flex items-center justify-between text-slate-500`}
        >
          <span>
            {isBn
              ? `মুদ্রণের তারিখ: ${toBengaliNumber(new Date().toLocaleDateString('en-GB'))}`
              : `Printed: ${new Date().toLocaleDateString('en-GB')}`}
          </span>
          <span className="font-semibold text-slate-700">
            {isBn
              ? `পৃষ্ঠা ${toBengaliNumber(pageNumber)} / ${toBengaliNumber(totalPages)}`
              : `Page ${pageNumber} of ${totalPages}`}
          </span>
        </div>
      )}
    </div>
  );
};
