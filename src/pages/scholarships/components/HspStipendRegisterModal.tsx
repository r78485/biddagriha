import React, { useMemo, useState } from 'react';
import {
  X,
  FileDown,
  Printer,
  ZoomIn,
  ZoomOut,
  Loader2,
  Eye,
  EyeOff,
  AlertTriangle,
} from 'lucide-react';
import { Institution } from '../../../types';
import { useAppStore } from '../../../store/useAppStore';
import { HspStipendApplication } from '../hsp/hspTypes';
import { toBengaliDigitsPreserveLeadingZeros } from '../hsp/hspValidation';
import {
  paginateRegisterGroups,
  resolveRegisterCommitteeGroups,
} from '../hsp/hspRegisterPagination';
import { HspStipendRegisterDocument } from './HspStipendRegisterDocument';
import { downloadHspStipendRegisterPdf } from '../utils/hspStipendPdfExporter';
import { HspStipendService } from '../../../services/hspStipendService';
import { toast } from 'react-hot-toast';

interface HspStipendRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  applications: HspStipendApplication[];
  institution: Institution;
  canViewSensitive: boolean;
}

export const HspStipendRegisterModal: React.FC<HspStipendRegisterModalProps> = ({
  isOpen,
  onClose,
  applications,
  institution,
  canViewSensitive,
}) => {
  const {
    students,
    staff,
    classTeacherAssignments,
    managingCommittee,
    managingCommitteesList,
    subCommittees,
    academicClasses,
    academicSections,
    masterBankPayments,
  } = useAppStore();

  const [zoom, setZoom] = useState(0.78);
  const [isExporting, setIsExporting] = useState(false);
  const [showUnmasked, setShowUnmasked] = useState(false);

  const { pages, warnings } = useMemo(() => {
    const resolved = resolveRegisterCommitteeGroups(applications, {
      institution,
      staff,
      classTeacherAssignments,
      managingCommittee,
      managingCommitteesList,
      subCommittees,
      academicClasses,
      academicSections,
      masterBankPayments,
      showUnmaskedNumbers: canViewSensitive && showUnmasked,
    });
    const computedPages = paginateRegisterGroups(resolved.groups, {
      showUnmaskedNumbers: canViewSensitive && showUnmasked,
      masterBankPayments,
      students,
    });
    return { pages: computedPages, warnings: resolved.warnings };
  }, [
    applications,
    institution,
    students,
    staff,
    classTeacherAssignments,
    managingCommittee,
    managingCommitteesList,
    subCommittees,
    academicClasses,
    academicSections,
    masterBankPayments,
    canViewSensitive,
    showUnmasked,
  ]);

  if (!isOpen) return null;

  const handleToggleMask = () => {
    const next = !showUnmasked;
    setShowUnmasked(next);
    HspStipendService.recordSensitivePreviewToggle(next, 'register_modal', applications.length);
  };

  const handleDownloadPdf = async () => {
    if (applications.length === 0) {
      toast.error('ডাউনলোড করার মতো কোনো আবেদন নেই');
      return;
    }
    try {
      setIsExporting(true);
      toast.loading('অফিশিয়াল তালিকা পিডিএফ প্রস্তুত হচ্ছে...', { id: 'hsp-reg-pdf' });
      await downloadHspStipendRegisterPdf(applications, institution, {
        requireUnmasked: canViewSensitive,
        onProgress: (current, total) => {
          toast.loading(
            `অফিশিয়াল পিডিএফ তৈরি হচ্ছে: পৃষ্ঠা ${toBengaliDigitsPreserveLeadingZeros(current)} / ${toBengaliDigitsPreserveLeadingZeros(total)}`,
            { id: 'hsp-reg-pdf' }
          );
        },
      });
      toast.success('অফিশিয়াল তালিকা পিডিএফ ডাউনলোড হয়েছে', { id: 'hsp-reg-pdf' });
    } catch (err: any) {
      toast.error(err?.message || 'পিডিএফ তৈরি ব্যর্থ হয়েছে', { id: 'hsp-reg-pdf' });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-3 overflow-y-auto">
      <div className="bg-slate-100 w-full max-w-7xl rounded-2xl shadow-2xl border border-slate-300 overflow-hidden flex flex-col h-[92vh]">
        <div className="px-5 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              সমন্বিত উপবৃত্তি আবেদন তালিকা (A4 ল্যান্ডস্কেপ)
            </h3>
            <p className="text-[11px] text-slate-500">
              মোট আবেদন: {toBengaliDigitsPreserveLeadingZeros(applications.length)} জন • মোট পৃষ্ঠা:{' '}
              {toBengaliDigitsPreserveLeadingZeros(pages.length)} টি (প্রতি পাতায় ৫ জন)
              {canViewSensitive
                ? ' • প্রাতিষ্ঠানিক পিডিএফ এক্সপোর্টে পূর্ণ এনআইডি ও হিসাব নম্বর স্বয়ংক্রিয়ভাবে যুক্ত হবে'
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canViewSensitive && (
              <button
                type="button"
                onClick={handleToggleMask}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {showUnmasked ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showUnmasked ? 'স্ক্রিনে আড়াল করুন' : 'স্ক্রিনে পূর্ণ নম্বর দেখুন'}</span>
              </button>
            )}

            <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.55, +(z - 0.1).toFixed(2)))}
                className="p-1 text-slate-600 hover:text-slate-900 rounded cursor-pointer"
                aria-label="জুম কমান"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-semibold px-2 text-slate-700">
                {toBengaliDigitsPreserveLeadingZeros(Math.round(zoom * 100))}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.25, +(z + 0.1).toFixed(2)))}
                className="p-1 text-slate-600 hover:text-slate-900 rounded cursor-pointer"
                aria-label="জুম বাড়ান"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>প্রিন্ট</span>
            </button>

            <button
              type="button"
              disabled={isExporting || applications.length === 0}
              onClick={handleDownloadPdf}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>পিডিএফ</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Missing Committee Assignment Notice — clearly reported before official export */}
        {warnings.length > 0 && (
          <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-start gap-2 shrink-0 print:hidden">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-bold">
                চূড়ান্ত অফিশিয়াল প্রিন্টের আগে যাচাই-বাছাই কমিটির অসম্পূর্ণ তথ্য লক্ষ করুন:
              </div>
              <div className="text-[11px] text-amber-800">
                {warnings.slice(0, 3).map((w) => w.messageBn).join(' • ')}
                {warnings.length > 3
                  ? ` (+আরও ${toBengaliDigitsPreserveLeadingZeros(warnings.length - 3)}টি দল)`
                  : ''}
              </div>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-auto p-6 flex justify-center bg-slate-200/70 print:p-0 print:bg-white">
          <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}>
            <HspStipendRegisterDocument
              applications={applications}
              institution={institution}
              showUnmaskedNumbers={canViewSensitive && showUnmasked}
              precomputedPages={pages}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

