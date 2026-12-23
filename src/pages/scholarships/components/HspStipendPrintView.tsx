import React, { useState } from 'react';
import { ArrowLeft, Printer, FileDown, Loader2 } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { HspStipendApplication } from '../hsp/hspTypes';
import { HspStipendFormDocument } from './HspStipendFormDocument';
import { downloadHspStipendFivePagePdf } from '../utils/hspStipendPdfExporter';
import { toast } from 'react-hot-toast';

interface HspStipendPrintViewProps {
  application: HspStipendApplication;
  onClose: () => void;
}

export const HspStipendPrintView: React.FC<HspStipendPrintViewProps> = ({
  application,
  onClose,
}) => {
  const { students, institution } = useAppStore();
  const [isDownloading, setIsDownloading] = useState(false);

  const student = (students || []).find((s) => s.id === application.studentId);

  const handleDownload = async () => {
    try {
      setIsDownloading(true);
      toast.loading('৫ পৃষ্ঠার আবেদন পিডিএফ তৈরি হচ্ছে...', { id: 'hsp-5p-pdf' });
      await downloadHspStipendFivePagePdf(application, student, institution);
      toast.success('৫ পৃষ্ঠার আবেদন পিডিএফ ডাউনলোড হয়েছে', { id: 'hsp-5p-pdf' });
    } catch (err: any) {
      toast.error(err?.message || 'পিডিএফ তৈরি ব্যর্থ হয়েছে', { id: 'hsp-5p-pdf' });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-200/70 min-h-screen print:bg-white">
      <div className="bg-white border-b border-slate-200 px-5 py-3 sticky top-0 z-30 flex items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-slate-700 hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>তালিকায় ফিরুন</span>
          </button>
          <span className="text-xs text-slate-500 hidden sm:inline">
            সংস্করণ: {application.finalizedSnapshot?.templateVersion || application.templateVersion} •
            {application.committeeReview.decision === 'pending'
              ? ' কমিটির সিদ্ধান্ত অমীমাংসিত (পৃষ্ঠা ৪-এর দুটি ঘর ফাঁকা থাকবে)'
              : application.committeeReview.decision === 'recommended'
              ? ' কমিটি কর্তৃক সুপারিশযোগ্য'
              : ' কমিটি কর্তৃক সুপারিশের অযোগ্য'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-800 hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>প্রিন্ট (A4)</span>
          </button>

          <button
            type="button"
            disabled={isDownloading}
            onClick={handleDownload}
            className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isDownloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
            <span>৫ পৃষ্ঠা পিডিএফ ডাউনলোড</span>
          </button>
        </div>
      </div>

      <div className="flex-1 p-4 sm:p-6 overflow-auto print:p-0">
        <HspStipendFormDocument
          application={application}
          student={student}
          institution={institution}
        />
      </div>
    </div>
  );
};
