import React, { useEffect, useState } from 'react';
import { X, FileDown, Printer, Paperclip, Loader2, CheckCircle2 } from 'lucide-react';
import { Institution, StaffMember } from '../../../types';
import { HspStipendApplication } from '../hsp/hspTypes';
import {
  buildDefaultCertificateMemoNo,
  HspParentNidCertificateDocument,
} from '../components/HspParentNidCertificateDocument';
import {
  downloadHspParentNidCertificatePdf,
  generateHspParentNidCertificatePdf,
} from '../utils/hspStipendPdfExporter';
import { toast } from 'react-hot-toast';

export interface HspParentNidCertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  application: HspStipendApplication;
  institution: Institution;
  staff: StaffMember[];
  isAlreadyAttached?: boolean;
  canAttachToApplication?: boolean;
  onAttachGeneratedPdf?: (file: File) => Promise<void>;
}

export const HspParentNidCertificateModal: React.FC<HspParentNidCertificateModalProps> = ({
  isOpen,
  onClose,
  application,
  institution,
  staff,
  isAlreadyAttached = false,
  canAttachToApplication = false,
  onAttachGeneratedPdf,
}) => {
  const [memoNo, setMemoNo] = useState('');
  const [issueDateIso, setIssueDateIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [isDownloading, setIsDownloading] = useState(false);
  const [isAttaching, setIsAttaching] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMemoNo(buildDefaultCertificateMemoNo(institution, application));
      setIssueDateIso(new Date().toISOString().slice(0, 10));
    }
  }, [isOpen, application.id, institution]);

  if (!isOpen) return null;

  const handleDownload = async () => {
    try {
      setIsDownloading(true);
      toast.loading('প্রত্যয়নপত্র পিডিএফ তৈরি হচ্ছে...', { id: 'hsp-nid-cert-pdf' });
      await downloadHspParentNidCertificatePdf({
        application,
        institution,
        staff,
        memoNo,
        issueDateIso,
      });
      toast.success('প্রত্যয়নপত্র পিডিএফ ডাউনলোড সম্পন্ন হয়েছে', { id: 'hsp-nid-cert-pdf' });
    } catch (err: any) {
      toast.error(err?.message || 'প্রত্যয়নপত্র পিডিএফ তৈরি ব্যর্থ হয়েছে', {
        id: 'hsp-nid-cert-pdf',
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleAttach = async () => {
    if (!onAttachGeneratedPdf) return;
    try {
      setIsAttaching(true);
      toast.loading('প্রত্যয়নপত্র পিডিএফ তৈরি ও সংযুক্ত হচ্ছে...', { id: 'hsp-nid-cert-attach' });
      const { file } = await generateHspParentNidCertificatePdf({
        application,
        institution,
        staff,
        memoNo,
        issueDateIso,
      });
      await onAttachGeneratedPdf(file);
      toast.success('প্রত্যয়নপত্রটি আবেদনের প্রমাণপত্রে সংযুক্ত হয়েছে', {
        id: 'hsp-nid-cert-attach',
      });
    } catch (err: any) {
      toast.error(err?.message || 'প্রত্যয়নপত্র সংযুক্ত করতে সমস্যা হয়েছে', {
        id: 'hsp-nid-cert-attach',
      });
    } finally {
      setIsAttaching(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto print:static print:bg-white print:p-0">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[94vh] print:max-h-none print:shadow-none print:border-0 print:rounded-none">
        {/* Top Action Bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0 print:hidden">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              পিতা/মাতার এনআইডি না থাকার প্রাতিষ্ঠানিক প্রত্যয়নপত্র
            </h3>
            <p className="text-[11px] text-slate-600">
              প্রতিষ্ঠানের প্যাডে প্রস্তুতকৃত • HSP-MIS ‘নতুন শিক্ষার্থী এন্ট্রি (বিশেষ)’ আপলোডযোগ্য পিডিএফ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Compact Controls Bar: Memo No, Date, Actions */}
        <div className="px-4 sm:px-5 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-end justify-between gap-3 text-xs shrink-0 print:hidden">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label
                htmlFor="cert-memo-no"
                className="block text-[11px] font-bold text-slate-700 mb-0.5"
              >
                স্মারক নং
              </label>
              <input
                id="cert-memo-no"
                type="text"
                value={memoNo}
                onChange={(e) => setMemoNo(e.target.value)}
                className="w-48 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800"
              />
            </div>
            <div>
              <label
                htmlFor="cert-issue-date"
                className="block text-[11px] font-bold text-slate-700 mb-0.5"
              >
                প্রদানের তারিখ
              </label>
              <input
                id="cert-issue-date"
                type="date"
                value={issueDateIso}
                onChange={(e) => setIssueDateIso(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-800"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>প্রিন্ট</span>
            </button>

            <button
              type="button"
              disabled={isDownloading || isAttaching}
              onClick={handleDownload}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isDownloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>পিডিএফ ডাউনলোড</span>
            </button>

            {canAttachToApplication && onAttachGeneratedPdf && (
              <button
                type="button"
                disabled={isAttaching || isDownloading}
                onClick={handleAttach}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isAttaching ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : isAlreadyAttached ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Paperclip className="w-3.5 h-3.5" />
                )}
                <span>
                  {isAlreadyAttached ? 'পুনরায় সংযুক্ত করুন' : 'আবেদনে সংযুক্ত করুন'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Live A4 Certificate Preview */}
        <div className="flex-1 overflow-auto bg-slate-200/70 p-4 flex justify-center print:bg-white print:p-0 print:overflow-visible">
          <div className="shadow-xl bg-white print:shadow-none">
            <HspParentNidCertificateDocument
              application={application}
              institution={institution}
              staff={staff}
              memoNo={memoNo}
              issueDateIso={issueDateIso}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
