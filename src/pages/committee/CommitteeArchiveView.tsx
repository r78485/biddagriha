import React, { useState, useMemo } from 'react';
import { 
  History, Calendar, Users, Award, FileText, ArrowLeft, 
  BookOpen, ChevronRight, CheckCircle2, ShieldCheck, 
  Search, Eye, Printer, X, Download, Edit3, Trash2, 
  Copy, Sparkles, AlertCircle, Loader2
} from 'lucide-react';
import { ManagingCommitteeInfo, Institution, SubCommittee, AcademicSession } from '../../types';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { toast } from '../../utils/toast';
import { CommitteeLetterhead } from '../../components/committee/CommitteeLetterhead';
import { exportCommitteeDocumentPdf } from '../../utils/committeePdfExporter';

interface CommitteeArchiveViewProps {
  currentCommittee: ManagingCommitteeInfo;
  archiveCommittees: ManagingCommitteeInfo[];
  subCommittees?: SubCommittee[];
  academicSessions?: AcademicSession[];
  onBackToCurrent: () => void;
  onOpenPolicyGuide: (topicKey: string) => void;
  institution?: Institution | null;
  onOpenDirectEntry?: () => void;
  onPrintArchive?: (committee: ManagingCommitteeInfo) => void;
  onEditArchive?: (committee: ManagingCommitteeInfo) => void;
  onDeleteArchive?: (id: string) => void;
  onCloneToNewSession?: (targetSession: string, sourceSession: string) => void;
}

export const CommitteeArchiveView: React.FC<CommitteeArchiveViewProps> = ({
  currentCommittee,
  archiveCommittees,
  subCommittees = [],
  academicSessions = [],
  onBackToCurrent,
  onOpenPolicyGuide,
  institution,
  onOpenDirectEntry,
  onPrintArchive,
  onEditArchive,
  onDeleteArchive,
  onCloneToNewSession
}) => {
  const [selectedCommittee, setSelectedCommittee] = useState<ManagingCommitteeInfo | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSessionFilter, setActiveSessionFilter] = useState<string>('all');

  // Clone to New Session Modal
  const [isCloneModalOpen, setIsCloneModalOpen] = useState(false);
  const [sourceSession, setSourceSession] = useState(currentCommittee.year || String(new Date().getFullYear()));
  const [targetSession, setTargetSession] = useState(String(new Date().getFullYear() + 1));
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleDownloadArchivePdf = async () => {
    try {
      setIsExportingPdf(true);
      await exportCommitteeDocumentPdf({
        elementId: 'printable-committee-archive',
        fileName: `committee-archive-${activeSessionFilter || 'all'}.pdf`,
        title: `${institution?.nameBn || institution?.name || 'বিদ্যালয়'} - ঐতিহাসিক কমিটি ও রেজুলেশন আর্কাইভ`
      });
      toast.success('আর্কাইভ রেজিস্টার শিটের পিডিএফ সফলভাবে ডাউনলোড হয়েছে');
    } catch (err) {
      console.error('Failed to export archive PDF:', err);
      toast.error('পিডিএফ ডাউনলোড করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Deduplicate and filter past committees
  const pastList = useMemo(() => {
    return archiveCommittees.filter(c => {
      if (activeSessionFilter !== 'all' && c.year !== activeSessionFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          (c.year && c.year.toLowerCase().includes(q)) ||
          (c.titleBn && c.titleBn.toLowerCase().includes(q)) ||
          (c.approvalResolutionNo && c.approvalResolutionNo.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [archiveCommittees, activeSessionFilter, searchQuery]);

  // Unique session list
  const sessionList = useMemo(() => {
    const set = new Set<string>();
    archiveCommittees.forEach(c => {
      if (c.year) set.add(c.year);
    });
    subCommittees.forEach(sc => {
      if (sc.academicYear) set.add(sc.academicYear);
    });
    return Array.from(set).sort().reverse();
  }, [archiveCommittees, subCommittees]);

  const handleCloneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetSession.trim()) {
      toast.error('নতুন শিক্ষাবর্ষ/সেশন উল্লেখ করুন');
      return;
    }
    if (targetSession.trim() === sourceSession) {
      toast.error('উৎস ও লক্ষ্য সেশন ভিন্ন হতে হবে');
      return;
    }

    onCloneToNewSession?.(targetSession.trim(), sourceSession);
    toast.success(`${sourceSession} থেকে ${targetSession} সেশনে কমিটি ও উপ-কমিটি সফলভাবে ক্লোন করা হয়েছে`);
    setIsCloneModalOpen(false);
  };

  return (
    <div id="committee-archive-view" className="space-y-6 font-['Noto_Serif_Bengali']">
      
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">কমিটি ব্যবস্থাপনা</span>
            <span className="text-xs text-slate-300">›</span>
            <span className="text-xs font-bold text-emerald-800">আর্কাইভ ও পূর্ববর্তী কমিটি</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
            ঐতিহাসিক কমিটি ও রেজুলেশন আর্কাইভ
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            বিগত সেশনের সকল ম্যানেজিং কমিটি, উপ-কমিটি এবং অনুমোদিত রেজুলেশনের সুরক্ষিত ডিজিটাল রেজিস্টার
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {onCloneToNewSession && (
            <button
              type="button"
              onClick={() => setIsCloneModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
              title="বর্তমান বা বিগত সেশনের কমিটি কাঠামো নতুন শিক্ষাবর্ষে ১-ক্লিকে ক্লোন করুন"
            >
              <Copy className="w-4 h-4 text-purple-700" />
              <span>নতুন সেশনে ক্লোন করুন</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenPolicyGuide('archive')}
            className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm group"
          >
            <BookOpen className="w-4 h-4 text-emerald-600" />
            <span>রেকর্ড সংরক্ষণ বিধিমালা</span>
          </button>

          <button
            type="button"
            onClick={onBackToCurrent}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>বর্তমান ড্যাশবোর্ডে ফিরুন</span>
          </button>
        </div>
      </div>

      {/* 2. Search & Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {/* Session filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
            <span className="font-bold text-slate-400">সেশন:</span>
            <select
              value={activeSessionFilter}
              onChange={e => setActiveSessionFilter(e.target.value)}
              className="bg-transparent font-bold text-slate-800 focus:outline-none cursor-pointer"
            >
              <option value="all">সকল সেশন</option>
              {sessionList.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="সাল, স্মারক বা শিরোনাম..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-sans"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          <button
            type="button"
            onClick={handleDownloadArchivePdf}
            disabled={isExportingPdf}
            className="px-3.5 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
            title="প্রাতিষ্ঠানিক প্যাডে সরাসরি আর্কাইভ রেজিস্টার পিডিএফ ডাউনলোড করুন"
          >
            {isExportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{isExportingPdf ? 'পিডিএফ হচ্ছে...' : 'আর্কাইভ পিডিএফ'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>আর্কাইভ প্রিন্ট</span>
          </button>

          {onOpenDirectEntry && (
            <button
              type="button"
              onClick={onOpenDirectEntry}
              className="px-4 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-black shadow-xs transition-all cursor-pointer"
            >
              + নতুন রেকর্ড এন্ট্রি
            </button>
          )}
        </div>
      </div>

      {/* 3. Archive Committee Table / Printable Area */}
      <div 
        id="printable-committee-archive" 
        className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden p-0 print:p-8 print:border-none print:shadow-none font-['Noto_Serif_Bengali']"
      >
        {/* Printable Institutional Letterhead */}
        <div className="hidden print:block p-6 pb-2 border-b border-slate-200">
          <CommitteeLetterhead
            institution={institution}
            subTitle="ঐতিহাসিক কমিটি ও রেজুলেশন আর্কাইভ তালিকা"
            subTitleBadge={activeSessionFilter === 'all' ? 'সকল সেশন' : `সেশন: ${activeSessionFilter}`}
            memoNo={`আর্কাইভ-${new Date().getFullYear()}`}
            date={new Date().toLocaleDateString('bn-BD')}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200/70">
              <tr>
                <th className="px-4 py-3 text-center w-12">ক্রম</th>
                <th className="px-4 py-3">ধরন ও শিক্ষাবর্ষ</th>
                <th className="px-4 py-3">সভাপতি / আহ্বায়ক</th>
                <th className="px-4 py-3">বোর্ড স্মারক / অনুমোদন</th>
                <th className="px-4 py-3 text-center">মোট সদস্য</th>
                <th className="px-4 py-3 text-center">সভা সংখ্যা</th>
                <th className="px-4 py-3 text-right pr-6 print:hidden">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {pastList.map((comm, index) => {
                const isCurrent = comm.id === currentCommittee.id || comm.year === currentCommittee.year;
                const president = comm.members?.find(m => m.role === 'president');
                const meetingCount = comm.meetings?.length || 0;

                return (
                  <tr key={comm.id || comm.year} className={`hover:bg-slate-50/60 transition-colors ${isCurrent ? 'bg-emerald-50/30' : ''}`}>
                    <td className="px-4 py-3 text-center text-slate-400 font-mono">
                      {toBengaliNumber(index + 1)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[10px] font-bold">
                          {comm.committeeType === 'adhoc' ? 'এডহক কমিটি' : 'নিয়মিত পরিষদ'}
                        </span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 bg-emerald-800 text-white rounded-md text-[10px] font-bold">
                            বর্তমান সেশন
                          </span>
                        )}
                      </div>
                      <strong className="text-slate-900 text-xs">{comm.year || 'অনির্ধারিত'} সেশন</strong>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-800">
                      {president?.nameBn || president?.name || 'অনির্ধারিত'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-700 font-mono">
                        {comm.approvalResolutionNo || comm.resolutionNo || '-'}
                      </div>
                      {comm.approvalDate && (
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          অনুমোদন: {comm.approvalDate}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-slate-800">
                      {toBengaliNumber(comm.members?.length || 0)} জন
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-slate-700">
                      {toBengaliNumber(meetingCount)}টি
                    </td>
                    <td className="px-4 py-3 text-right pr-6 print:hidden">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedCommittee(comm)}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-emerald-800 hover:bg-slate-100 transition-all cursor-pointer"
                          title="বিস্তারিত সদস্য ও রেজুলেশন দেখুন"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {onPrintArchive && (
                          <button
                            type="button"
                            onClick={() => onPrintArchive(comm)}
                            className="p-1.5 rounded-lg text-slate-600 hover:text-emerald-800 hover:bg-slate-100 transition-all cursor-pointer"
                            title="প্রিন্ট করুন"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        )}

                        {onEditArchive && (
                          <button
                            type="button"
                            onClick={() => onEditArchive(comm)}
                            className="p-1.5 rounded-lg text-slate-600 hover:text-emerald-800 hover:bg-slate-100 transition-all cursor-pointer"
                            title="তথ্য সম্পাদন"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}

                        {onDeleteArchive && !isCurrent && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`আপনি কি "${comm.year}" সালের কমিটি রেকর্ড মুছে ফেলতে চান?`)) {
                                onDeleteArchive(comm.id || '');
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                            title="মুছে ফেলুন"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Print / PDF Official Signatures */}
        <div className="hidden print:grid grid-cols-2 gap-8 pt-16 p-6 text-center text-xs">
          <div className="space-y-1">
            <div className="h-10" />
            <div className="border-t border-slate-900 w-44 mx-auto pt-1 font-bold">
              {institution?.headmasterNameBn || institution?.headmasterName || 'সদস্য-সচিব'}
            </div>
            <p className="text-[11px] text-slate-600">প্রধান শিক্ষক ও সদস্য-সচিব</p>
            <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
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
            <div className="border-t border-slate-900 w-44 mx-auto pt-1 font-bold">
              {currentCommittee.members?.find(m => m.role === 'president')?.nameBn || currentCommittee.members?.find(m => m.role === 'president')?.name || 'সভাপতি'}
            </div>
            <p className="text-[11px] text-slate-600">সভাপতি, পরিচালনা পরিষদ</p>
            <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
          </div>
        </div>

        {/* Official Footer Note */}
        <div className="hidden print:flex mt-8 pt-3 border-t border-slate-300 items-center justify-between text-[10px] text-slate-400 p-6 pt-2">
          <span>বিদ্যালোক এডুকেশন ম্যানেজমেন্ট সিস্টেম • ঐতিহাসিক আর্কাইভ রেজিস্টার</span>
          <span>মুদ্রণের তারিখ: {new Date().toLocaleDateString('bn-BD')}</span>
        </div>
      </div>

      {/* 4. Details Modal for Selected Archived Committee */}
      {selectedCommittee && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  {selectedCommittee.titleBn || selectedCommittee.nameBn || 'কমিটি বিবরণী'} ({selectedCommittee.year})
                </h3>
                <p className="text-xs text-slate-500">
                  স্মারক: {selectedCommittee.approvalResolutionNo || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCommittee(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 text-xs">
              <h4 className="font-bold text-slate-800">
                সদস্য তালিকা ({toBengaliNumber(selectedCommittee.members?.length || 0)} জন):
              </h4>
              <div className="space-y-1.5">
                {(selectedCommittee.members || []).map((m, idx) => (
                  <div key={m.id} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900">{m.nameBn || m.name}</span>
                      <span className="text-[11px] text-slate-500 ml-2">({m.roleTitleBn || m.role})</span>
                    </div>
                    <span className="font-mono text-slate-600">{m.mobile || '-'}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCommittee(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Clone to New Session Wizard Modal */}
      {isCloneModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center">
                  <Copy className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">নতুন সেশনে ক্লোন করুন</h3>
                  <p className="text-[11px] text-slate-500">পূর্ববর্তী কমিটি কাঠামো নতুন বছরে স্থানান্তর</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCloneModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCloneSubmit} className="space-y-4 text-xs">
              <div className="p-3 rounded-2xl bg-purple-50/50 border border-purple-200 text-purple-900 leading-relaxed text-[11px]">
                <p>
                  এই ফিচারের মাধ্যমে নির্বাচিত পূর্ববর্তী সেশনের সকল ম্যানেজিং ও সাব-কমিটি কাঠামো (ক্যাটাগরি, নাম, সদস্য তালিকা ও দায়িত্ব) নতুন শিক্ষাবর্ষে ১-ক্লিকে প্রতিস্থাপিত হবে এবং পূর্ববর্তী সেশনের রেকর্ড নিরাপদ আর্কাইভে অক্ষুণ্ণ থাকবে।
                </p>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  উৎস সেশন (Source Session):
                </label>
                <select
                  value={sourceSession}
                  onChange={e => setSourceSession(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-bold cursor-pointer"
                >
                  {sessionList.map(s => (
                    <option key={s} value={s}>{s} সেশন</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  নতুন লক্ষ্য সেশন (Target Academic Session) *:
                </label>
                <input
                  type="text"
                  placeholder="যেমন: 2027 বা 2026-2027"
                  value={targetSession}
                  onChange={e => setTargetSession(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 font-sans"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCloneModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-purple-800 hover:bg-purple-900 text-white font-black shadow-md shadow-purple-900/20"
                >
                  ক্লোন সম্পন্ন করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
