import React, { useState } from 'react';
import { 
  X, Printer, Copy, Check, MessageSquare, 
  Calendar, Clock, MapPin, Send, AlertCircle, 
  FileText, ShieldCheck, Download, Loader2
} from 'lucide-react';
import { CommitteeMeeting, Institution } from '../../types';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { toast } from '../../utils/toast';
import { CommitteeLetterhead } from '../../components/committee/CommitteeLetterhead';
import { exportCommitteeDocumentPdf } from '../../utils/committeePdfExporter';

interface MeetingNoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  meeting: CommitteeMeeting | null;
  committeeName: string;
  institution?: Institution | null;
  attendeePhones?: { name: string; phone: string; role: string }[];
}

export const MeetingNoticeModal: React.FC<MeetingNoticeModalProps> = ({
  isOpen,
  onClose,
  meeting,
  committeeName,
  institution,
  attendeePhones = []
}) => {
  const [activeTab, setActiveTab] = useState<'notice' | 'sms'>('notice');
  const [copiedSms, setCopiedSms] = useState(false);
  const [copiedPhones, setCopiedPhones] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  if (!isOpen || !meeting) return null;

  const validPhones = attendeePhones.filter(p => p.phone && p.phone.trim().length >= 10);

  // Auto-generate SMS text
  const smsText = `সম্মানিত সদস্য, ${institution?.nameBn || institution?.name || 'বিদ্যালয়ের'} ${committeeName}-এর সভা আগামী ${meeting.date} তারিখ ${meeting.time ? 'সময় ' + meeting.time : ''} ${meeting.place || 'বিদ্যালয় সভাকক্ষে'} অনুষ্ঠিত হবে। আপনার উপস্থিতি একান্ত কাম্য। - প্রধান শিক্ষক`;

  const handleCopySms = () => {
    navigator.clipboard.writeText(smsText);
    setCopiedSms(true);
    toast.success('এসএমএস টেক্সট কপি হয়েছে');
    setTimeout(() => setCopiedSms(false), 2000);
  };

  const handleCopyPhoneNumbers = () => {
    const list = validPhones.map(p => p.phone).join(', ');
    navigator.clipboard.writeText(list);
    setCopiedPhones(true);
    toast.success('সদস্যদের ফোন নম্বর তালিকা কপি হয়েছে');
    setTimeout(() => setCopiedPhones(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      setIsExportingPdf(true);
      await exportCommitteeDocumentPdf({
        elementId: 'printable-meeting-notice',
        fileName: `meeting-notice-${meeting.meetingNo || 'notice'}.pdf`,
        title: `${institution?.nameBn || institution?.name || 'বিদ্যালয়'} - ${committeeName} সভার নোটিশ`
      });
      toast.success('সভার নোটিশের পিডিএফ সফলভাবে ডাউনলোড হয়েছে');
    } catch (err) {
      console.error('PDF export error:', err);
      toast.error('পিডিএফ ডাউনলোড করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 print:p-0 print:bg-white">
      <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] print:max-h-none print:shadow-none print:border-none print:rounded-none font-['Noto_Serif_Bengali']">
        
        {/* Modal Top Control Bar (Hidden on print) */}
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('notice')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'notice'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
              }`}
            >
              অফিসিয়াল সভার নোটিশ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sms')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'sms'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>এসএমএস নোটিফিকেশন</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 text-slate-800">
                {toBengaliNumber(validPhones.length)}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'notice' && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isExportingPdf}
                  className="px-3.5 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                  title="প্রাতিষ্ঠানিক প্যাডে সরাসরি পিডিএফ ফাইল ডাউনলোড করুন"
                >
                  {isExportingPdf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{isExportingPdf ? 'পিডিএফ হচ্ছে...' : 'পিডিএফ ডাউনলোড'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-4 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-black flex items-center gap-1.5 shadow-md shadow-emerald-900/20 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>প্রিন্ট করুন</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8">
          
          {/* TAB 1: FORMAL PRINTABLE NOTICE */}
          {activeTab === 'notice' && (
            <div id="printable-meeting-notice" className="space-y-6 max-w-[210mm] mx-auto text-slate-900 bg-white p-4 sm:p-6 print:p-0">
              
              {/* Institution Letterhead Header */}
              <CommitteeLetterhead
                institution={institution}
                subTitle="সভার আনুষ্ঠানিক নোটিশ"
                subTitleBadge={committeeName}
                memoNo={meeting.resolutionNo || `বিউবি/${new Date().getFullYear()}/সভা-${toBengaliNumber(meeting.meetingNo)}`}
                date={meeting.date}
              />

              {/* Notice Title */}
              <div className="text-center space-y-1 py-3">
                <h2 className="text-base sm:text-lg font-black underline underline-offset-4 tracking-wide text-slate-900">
                  সভার নোটিশ
                </h2>
                <p className="text-xs font-bold text-slate-700">
                  {committeeName}-এর {meeting.meetingNo}
                </p>
              </div>

              {/* Notice Body */}
              <div className="space-y-4 text-xs leading-relaxed text-justify">
                <p>
                  এতদ্বারা <strong>{committeeName}</strong>-এর সকল সম্মানিত সদস্য মহোদয়ের সদয় অবগতির জন্য জানানো যাচ্ছে যে, আগামী <strong>{meeting.date}</strong> খ্রি. তারিখ, রোজ {meeting.time ? `বেলা ${meeting.time} ঘটিকায়` : 'নির্ধারিত সময়ে'} বিদ্যালয়ের <strong>{meeting.place || 'সভাকক্ষে'}</strong> অত্র কমিটির এক বিশেষ/নিয়মিত সভা অনুষ্ঠিত হবে।
                </p>

                <p>
                  উক্ত সভায় সংশ্লিষ্ট সকল সম্মানিত সদস্যবৃন্দকে যথাসময়ে উপস্থিত থেকে আলোচনা ও সিদ্ধান্ত গ্রহণে সক্রিয় অংশগ্রহণ করার জন্য বিনীত অনুরোধ জানানো যাচ্ছে।
                </p>

                {/* Agenda Box */}
                <div className="p-4 rounded-xl border border-slate-300 bg-slate-50/50 space-y-2 mt-4">
                  <h3 className="font-black text-xs text-slate-900 underline underline-offset-2">
                    আলোচ্যসূচি (Agenda):
                  </h3>
                  {meeting.agenda && meeting.agenda.length > 0 ? (
                    <ol className="list-decimal pl-5 space-y-1 text-xs text-slate-800">
                      {meeting.agenda.map((ag, i) => (
                        <li key={i}>{ag}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs text-slate-500 italic">
                      ১. বিগত সভার কার্যবিবরণী পাঠ ও অনুমোদন।<br />
                      ২. {meeting.title || 'কমিটির চলতি কার্যক্রম পর্যালোচনা ও সিদ্ধান্ত গ্রহণ।'}<br />
                      ৩. বিবিধ।
                    </p>
                  )}
                </div>
              </div>

              {/* Signatures */}
              <div className="pt-14 grid grid-cols-2 gap-8 text-center text-xs">
                <div className="space-y-1">
                  <div className="h-10" />
                  <div className="border-t border-slate-900 w-44 mx-auto pt-1 font-bold text-slate-900">
                    {meeting.recordedBy || 'সদস্য-সচিব'}
                  </div>
                  <p className="text-[11px] text-slate-600">সদস্য-সচিব, {committeeName}</p>
                </div>

                <div className="space-y-1">
                  {institution?.headmasterSignature ? (
                    <div className="h-10 flex items-center justify-center">
                      <img 
                        src={institution.headmasterSignature} 
                        alt="স্বাক্ষর" 
                        className="max-h-9 max-w-[130px] object-contain mx-auto"
                      />
                    </div>
                  ) : (
                    <div className="h-10" />
                  )}
                  <div className="border-t border-slate-900 w-44 mx-auto pt-1 font-bold text-slate-900">
                    {meeting.presidedBy || institution?.headmasterNameBn || institution?.headmasterName || 'সভাপতি / আহ্বায়ক'}
                  </div>
                  <p className="text-[11px] text-slate-600">
                    {meeting.presidedBy ? 'সভাপতি / আহ্বায়ক' : 'প্রধান শিক্ষক ও সদস্য-সচিব'}
                  </p>
                  <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
                </div>
              </div>

              {/* Distribution & CC */}
              <div className="pt-8 text-[10px] text-slate-500 space-y-0.5 border-t border-slate-200 mt-6">
                <p className="font-bold text-slate-700">অনুলিপি সদয় অবগতি ও প্রয়োজনীয় কার্যার্থে প্রেরিত হলো:</p>
                <p>১. সভাপতি, ম্যানেজিং কমিটি / আহ্বায়ক, সংশ্লিষ্ট উপ-কমিটি।</p>
                <p>২. সকল সম্মানিত সদস্যবৃন্দ, {committeeName}।</p>
                <p>৩. নোটিশ বোর্ড ও অফিস নথি সংরক্ষণ।</p>
              </div>

            </div>
          )}

          {/* TAB 2: SMS NOTIFICATION PREVIEW & PHONE LIST */}
          {activeTab === 'sms' && (
            <div className="space-y-6">
              <div className="p-5 rounded-3xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-emerald-700" />
                    <span>স্বয়ংক্রিয় এসএমএস ড্রাফট</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySms}
                    className="px-3 py-1 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                  >
                    {copiedSms ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSms ? 'কপি হয়েছে' : 'টেক্সট কপি করুন'}</span>
                  </button>
                </div>

                <div className="p-3 bg-white rounded-2xl border border-slate-200 text-xs text-slate-800 leading-relaxed font-sans">
                  {smsText}
                </div>
                <p className="text-[11px] text-slate-400">
                  অক্ষর সংখ্যা: {smsText.length} • নূন্যতম ১টি স্ট্যান্ডার্ড বাংলা এসএমএস
                </p>
              </div>

              {/* Members Phone Number Directory for Bulk SMS */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-black text-slate-900">
                      সদস্যদের মোবাইল নম্বর তালিকা ({toBengaliNumber(validPhones.length)} জন)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      যেকোনো বাল্ক এসএমএস গেটওয়ে বা মডেম সফটওয়্যারে পেস্ট করার জন্য প্রস্তুত।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyPhoneNumbers}
                    disabled={validPhones.length === 0}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    {copiedPhones ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedPhones ? 'কপি হয়েছে' : 'সব নম্বর কপি'}</span>
                  </button>
                </div>

                {validPhones.length === 0 ? (
                  <div className="p-6 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                    কোনো সদস্যের মোবাইল নম্বর যুক্ত করা হয়নি।
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {validPhones.map((p, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-800">{p.name}</p>
                          <p className="text-[11px] text-slate-400">{p.role}</p>
                        </div>
                        <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                          {p.phone}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );
};
