import React, { useEffect, useState } from 'react';
import { X, FileDown, Eye, CheckCircle2 } from 'lucide-react';
import { sanitizePdfFilename } from '../../utils/ccaPdfGenerator';

interface CcaPdfPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  filename: string;
  pdfBytes?: Uint8Array | null;
  onDownload?: () => void;
}

export const CcaPdfPreviewModal: React.FC<CcaPdfPreviewModalProps> = ({
  isOpen,
  onClose,
  title,
  filename,
  pdfBytes,
  onDownload,
}) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen || !pdfBytes) {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
        setBlobUrl(null);
      }
      return;
    }

    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [isOpen, pdfBytes]);

  if (!isOpen) return null;

  const handleDownloadClick = () => {
    if (onDownload) {
      onDownload();
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 2500);
      return;
    }

    if (!blobUrl) return;
    const cleanName = sanitizePdfFilename(filename);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = cleanName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="bg-white rounded-xl shadow-2xl flex flex-col w-full max-w-5xl h-[92vh] border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Eye className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">{title}</h3>
              <p className="text-xs text-slate-500 font-mono">
                {sanitizePdfFilename(filename)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadClick}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-xs ${
                downloadSuccess
                  ? 'bg-emerald-700 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95'
              }`}
            >
              {downloadSuccess ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>ডাউনলোড সম্পন্ন</span>
                </>
              ) : (
                <>
                  <FileDown className="w-3.5 h-3.5" />
                  <span>PDF ডাউনলোড</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
              title="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PDF Viewer Body */}
        <div className="flex-1 bg-slate-100 relative min-h-0">
          {blobUrl ? (
            <iframe
              src={`${blobUrl}#toolbar=0`}
              className="w-full h-full border-0"
              title={title}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
              <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs font-medium">পিডিএফ রেন্ডার হচ্ছে...</p>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="px-5 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>* অফলাইন ফন্টে শতভাগ সঠিক বাংলা যুক্তবর্ণে প্রস্তুতকৃত</span>
          <div className="flex items-center gap-3">
            <span className="font-medium text-emerald-700">বিদ্যালোক এডুকেশন সফটওয়্যার</span>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-600 hover:text-slate-900 font-medium"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
