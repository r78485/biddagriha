import React, { useState } from 'react';
import { 
  X, Check, Plus, Trash2, Printer, 
  CheckCircle2, Clock, AlertTriangle, Users, 
  FileText, Calendar, Edit3, ShieldCheck,
  Download, Loader2
} from 'lucide-react';
import { CommitteeMeeting, Institution } from '../../types';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { toast } from '../../utils/toast';
import { CommitteeLetterhead } from '../../components/committee/CommitteeLetterhead';
import { exportCommitteeDocumentPdf } from '../../utils/committeePdfExporter';

interface MemberAttendeeItem {
  id: string;
  name: string;
  nameBn?: string;
  role: string;
  roleTitleBn: string;
  designation?: string;
}

interface DigitalResolutionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  meeting: CommitteeMeeting | null;
  committeeName: string;
  institution?: Institution | null;
  membersList?: MemberAttendeeItem[];
  onSaveMeeting: (updatedMeeting: CommitteeMeeting) => void;
}

export const DigitalResolutionDrawer: React.FC<DigitalResolutionDrawerProps> = ({
  isOpen,
  onClose,
  meeting,
  committeeName,
  institution,
  membersList = [],
  onSaveMeeting
}) => {
  const [activeTab, setActiveTab] = useState<'resolution' | 'attendance' | 'print_preview'>('resolution');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Form states
  const [title, setTitle] = useState(meeting?.title || '');
  const [meetingNo, setMeetingNo] = useState(meeting?.meetingNo || '');
  const [date, setDate] = useState(meeting?.date || '');
  const [time, setTime] = useState(meeting?.time || '');
  const [place, setPlace] = useState(meeting?.place || 'বিদ্যালয়ের সভাকক্ষ');
  const [presidedBy, setPresidedBy] = useState(meeting?.presidedBy || '');
  const [recordedBy, setRecordedBy] = useState(meeting?.recordedBy || '');
  const [resolutionNo, setResolutionNo] = useState(meeting?.resolutionNo || '');
  const [resolutionText, setResolutionText] = useState(meeting?.resolutionText || '');

  // Agenda list
  const [agendaList, setAgendaList] = useState<string[]>(meeting?.agenda || [
    'বিগত সভার কার্যবিবরণী পাঠ ও অনুমোদন',
    'বিদ্যালয়ের উন্নয়ন ও চলমান কার্যক্রম পর্যালোচনা',
    'বিবিধ আলোচনা ও পরবর্তী পদক্ষেপ'
  ]);
  const [newAgendaInput, setNewAgendaInput] = useState('');

  // Decisions list
  const [decisions, setDecisions] = useState(meeting?.decisionsList || []);
  const [newDecisionTitle, setNewDecisionTitle] = useState('');
  const [newDecisionDesc, setNewDecisionDesc] = useState('');
  const [newDecisionAssigned, setNewDecisionAssigned] = useState('');
  const [newDecisionDeadline, setNewDecisionDeadline] = useState('');

  // Attendance tracker (Member IDs present)
  const [attendeeIds, setAttendeeIds] = useState<string[]>(
    meeting?.attendeeMemberIds || membersList.map(m => m.id)
  );

  if (!isOpen || !meeting) return null;

  const handleAddAgenda = () => {
    if (!newAgendaInput.trim()) return;
    setAgendaList(prev => [...prev, newAgendaInput.trim()]);
    setNewAgendaInput('');
  };

  const handleRemoveAgenda = (idx: number) => {
    setAgendaList(prev => prev.filter((_, i) => i !== idx));
  };

  const handleAddDecision = () => {
    if (!newDecisionTitle.trim()) {
      toast.error('সিদ্ধান্তের শিরোনাম আবশ্যক');
      return;
    }

    const newDec = {
      id: `dec_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      decisionNo: toBengaliNumber(decisions.length + 1),
      title: newDecisionTitle.trim(),
      description: newDecisionDesc.trim(),
      assignedTo: newDecisionAssigned.trim() || 'প্রধান শিক্ষক',
      deadline: newDecisionDeadline || date,
      progressPercent: 0,
      status: 'in_progress' as const
    };

    setDecisions(prev => [...prev, newDec]);
    setNewDecisionTitle('');
    setNewDecisionDesc('');
    setNewDecisionAssigned('');
    setNewDecisionDeadline('');
    toast.success('নতুন সিদ্ধান্ত যুক্ত হয়েছে');
  };

  const handleRemoveDecision = (decId: string) => {
    setDecisions(prev => prev.filter(d => d.id !== decId));
  };

  const handleToggleAttendance = (memberId: string) => {
    setAttendeeIds(prev => 
      prev.includes(memberId) 
        ? prev.filter(id => id !== memberId) 
        : [...prev, memberId]
    );
  };

  const handleSave = () => {
    const updated: CommitteeMeeting = {
      ...meeting,
      title,
      meetingNo,
      date,
      time,
      place,
      presidedBy,
      recordedBy,
      resolutionNo,
      resolutionText,
      agenda: agendaList,
      decisionsList: decisions,
      attendeesCount: attendeeIds.length,
      attendeeMemberIds: attendeeIds,
      status: 'completed'
    };

    onSaveMeeting(updated);
    toast.success('ডিজিটাল রেজুলেশন সফলভাবে সংরক্ষিত হয়েছে');
    onClose();
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      setIsExportingPdf(true);
      await exportCommitteeDocumentPdf({
        elementId: 'printable-resolution-register',
        fileName: `resolution-${meetingNo || 'minutes'}.pdf`,
        title: `${institution?.nameBn || institution?.name || 'বিদ্যালয়'} - ${committeeName} রেজুলেশন ও কার্যবিবরণী`
      });
      toast.success('রেজুলেশন বহির পিডিএফ সফলভাবে ডাউনলোড হয়েছে');
    } catch (err) {
      console.error('Failed to export resolution PDF:', err);
      toast.error('পিডিএফ ডাউনলোড করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/50 backdrop-blur-xs flex justify-end transition-opacity">
      <div className="w-full max-w-4xl bg-white h-full shadow-2xl flex flex-col font-['Noto_Serif_Bengali']">
        
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4 print:hidden">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">ডিজিটাল রেজুলেশন বহি</span>
              <span className="text-slate-300">•</span>
              <span className="text-xs font-bold text-emerald-800">{committeeName}</span>
            </div>
            <h2 className="text-lg font-black text-slate-900 mt-0.5">
              {meeting.meetingNo} কার্যবিবরণী ও সিদ্ধান্ত বহি
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('resolution')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  activeTab === 'resolution' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                রেজুলেশন নথি
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('attendance')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  activeTab === 'attendance' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                উপস্থিতি ({toBengaliNumber(attendeeIds.length)})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('print_preview')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1 ${
                  activeTab === 'print_preview' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>প্রিন্ট প্রিভিউ</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Drawer Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* TAB 1: RESOLUTION MINUTES & DECISIONS */}
          {activeTab === 'resolution' && (
            <div className="space-y-6">
              
              {/* Meta Grid */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">সভার নম্বর</label>
                  <input
                    type="text"
                    value={meetingNo}
                    onChange={e => setMeetingNo(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">তারিখ</label>
                  <input
                    type="date"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">স্থান</label>
                  <input
                    type="text"
                    value={place}
                    onChange={e => setPlace(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">সভাপতি / আহ্বায়ক</label>
                  <input
                    type="text"
                    value={presidedBy}
                    onChange={e => setPresidedBy(e.target.value)}
                    placeholder="সভাপতিত্বকারী কর্মকর্তার নাম"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">সদস্য-সচিব</label>
                  <input
                    type="text"
                    value={recordedBy}
                    onChange={e => setRecordedBy(e.target.value)}
                    placeholder="সদস্য সচিবের নাম"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">রেজুলেশন / স্মারক নং</label>
                  <input
                    type="text"
                    value={resolutionNo}
                    onChange={e => setResolutionNo(e.target.value)}
                    placeholder="রেজুলেশন নং"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Agenda Items Builder */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                    আলোচ্যসূচি (Agenda Items)
                  </h3>
                  <span className="text-[11px] text-slate-500 font-medium">
                    {toBengaliNumber(agendaList.length)}টি বিষয়
                  </span>
                </div>

                <div className="space-y-1.5">
                  {agendaList.map((ag, i) => (
                    <div key={i} className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                      <span className="font-medium text-slate-800">
                        {toBengaliNumber(i + 1)}. {ag}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAgenda(i)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="নতুন আলোচ্যসূচি লিখুন..."
                    value={newAgendaInput}
                    onChange={e => setNewAgendaInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAddAgenda())}
                    className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-sans"
                  />
                  <button
                    type="button"
                    onClick={handleAddAgenda}
                    className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    যুক্ত করুন
                  </button>
                </div>
              </div>

              {/* Discussions & Meeting Minutes Body */}
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-900 block">
                  আলোচনা ও বিস্তারিত কার্যবিবরণী (Meeting Minutes)
                </label>
                <textarea
                  rows={5}
                  value={resolutionText}
                  onChange={e => setResolutionText(e.target.value)}
                  placeholder="সভায় উপস্থিত সদস্যদের আলোচনা, পর্যালোচনা ও সিদ্ধান্ত গ্রহণের পটভূমি বিস্তারিত লিখুন..."
                  className="w-full p-3.5 text-xs bg-white border border-slate-200 rounded-2xl focus:outline-none focus:border-emerald-600 leading-relaxed font-sans"
                />
              </div>

              {/* Decisions Taken Register */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                    সভায় গৃহীত সিদ্ধান্তসমূহ (Decisions Taken)
                  </h3>
                  <span className="text-[11px] text-slate-500 font-medium">
                    {toBengaliNumber(decisions.length)}টি সিদ্ধান্ত
                  </span>
                </div>

                {decisions.length > 0 && (
                  <div className="space-y-2">
                    {decisions.map(dec => (
                      <div
                        key={dec.id}
                        className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-1.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                            <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-[10px] font-black">
                              {dec.decisionNo}
                            </span>
                            <span>{dec.title}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveDecision(dec.id)}
                            className="text-slate-400 hover:text-rose-600 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {dec.description && (
                          <p className="text-[11px] text-slate-600 leading-relaxed pl-6">
                            {dec.description}
                          </p>
                        )}
                        <div className="flex items-center gap-4 text-[11px] text-slate-500 pl-6 pt-1">
                          <span>বাস্তবায়নে: <strong className="text-slate-700">{dec.assignedTo}</strong></span>
                          <span>•</span>
                          <span>সময়সীমা: <strong className="text-slate-700">{dec.deadline}</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Decision Form */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <span className="text-xs font-bold text-slate-800 block">নতুন সিদ্ধান্ত লিপিবদ্ধ করুন:</span>
                  <input
                    type="text"
                    placeholder="সিদ্ধান্তের শিরোনাম (যেমন: বিজ্ঞানাগারের জন্য নতুন অনুবীক্ষণ যন্ত্র ক্রয়)"
                    value={newDecisionTitle}
                    onChange={e => setNewDecisionTitle(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl font-sans"
                  />
                  <input
                    type="text"
                    placeholder="বিস্তারিত সিদ্ধান্ত বা অনুমোদন বিবরণ..."
                    value={newDecisionDesc}
                    onChange={e => setNewDecisionDesc(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl font-sans"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="বাস্তবায়নে দায়িত্বপ্রাপ্ত ব্যক্তি/শিক্ষক"
                      value={newDecisionAssigned}
                      onChange={e => setNewDecisionAssigned(e.target.value)}
                      className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl font-sans"
                    />
                    <input
                      type="date"
                      value={newDecisionDeadline}
                      onChange={e => setNewDecisionDeadline(e.target.value)}
                      className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl font-sans"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddDecision}
                    className="w-full py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>সিদ্ধান্ত যোগ করুন</span>
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: ATTENDANCE TRACKER */}
          {activeTab === 'attendance' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                    উপস্থিতি চেকলিস্ট
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    সভায় উপস্থিত সদস্যদের টিক দিন। উপস্থিত সংখ্যা: {toBengaliNumber(attendeeIds.length)} / {toBengaliNumber(membersList.length)} জন
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('print_preview')}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>উপস্থিতির স্বাক্ষর শিট প্রিন্ট</span>
                </button>
              </div>

              <div className="space-y-2">
                {membersList.map((m, idx) => {
                  const isPresent = attendeeIds.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      onClick={() => handleToggleAttendance(m.id)}
                      className={`p-3 rounded-2xl border text-xs cursor-pointer flex items-center justify-between transition-all ${
                        isPresent
                          ? 'bg-emerald-50/50 border-emerald-300 text-emerald-950 font-bold'
                          : 'bg-white border-slate-200 text-slate-500 opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-5 text-[11px] text-slate-400 font-mono">
                          {toBengaliNumber(idx + 1)}.
                        </span>
                        <div>
                          <p className="font-black text-slate-900">{m.nameBn || m.name}</p>
                          <p className="text-[11px] text-slate-500">{m.roleTitleBn} • {m.designation || 'সদস্য'}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          isPresent ? 'bg-emerald-800 text-white' : 'bg-slate-200 text-slate-600'
                        }`}>
                          {isPresent ? 'উপস্থিত' : 'অনুপস্থিত'}
                        </span>
                        <div className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                          isPresent ? 'bg-emerald-800 border-emerald-800 text-white' : 'border-slate-300 bg-white'
                        }`}>
                          {isPresent && <Check className="w-3.5 h-3.5 stroke-3" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: A4 PRINTABLE RESOLUTION & ATTENDANCE SHEET */}
          {activeTab === 'print_preview' && (
            <div className="space-y-6">
              <div className="flex items-center justify-end gap-2 print:hidden">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isExportingPdf}
                  className="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                  title="প্রাতিষ্ঠানিক প্যাডে সরাসরি রেজুলেশন পিডিএফ ডাউনলোড করুন"
                >
                  {isExportingPdf ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>{isExportingPdf ? 'পিডিএফ তৈরি হচ্ছে...' : 'পিডিএফ ডাউনলোড'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-black flex items-center gap-2 shadow-md cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>এখনই A4 সাইজে প্রিন্ট করুন</span>
                </button>
              </div>

              {/* Printable Resolution Sheet */}
              <div id="printable-resolution-register" className="p-8 sm:p-10 border border-slate-300 bg-white max-w-[210mm] mx-auto text-slate-900 space-y-6 print:border-none print:p-0">
                
                {/* Header */}
                <CommitteeLetterhead
                  institution={institution}
                  subTitle="রেজুলেশন ও সভার কার্যবিবরণী বহি"
                  subTitleBadge={committeeName}
                  memoNo={resolutionNo || `রেজুলেশন-${toBengaliNumber(meetingNo)}`}
                  date={date}
                />

                {/* Meta */}
                <div className="grid grid-cols-2 text-xs font-bold border-b border-slate-200 pb-2">
                  <div>
                    <p>কমিটি: {committeeName}</p>
                    <p>সভার ক্রম: {meetingNo}</p>
                    <p>স্থান: {place}</p>
                  </div>
                  <div className="text-right">
                    <p>তারিখ: {date} খ্রি.</p>
                    <p>রেজুলেশন স্মারক: {resolutionNo || '-'}</p>
                    <p>উপস্থিত সদস্য: {toBengaliNumber(attendeeIds.length)} জন</p>
                  </div>
                </div>

                {/* Agenda */}
                <div className="space-y-1 text-xs">
                  <h3 className="font-bold underline">গৃহীত আলোচ্যসূচি:</h3>
                  <ol className="list-decimal pl-5 space-y-0.5">
                    {agendaList.map((ag, i) => (
                      <li key={i}>{ag}</li>
                    ))}
                  </ol>
                </div>

                {/* Meeting Minutes */}
                {resolutionText && (
                  <div className="space-y-1 text-xs leading-relaxed text-justify">
                    <h3 className="font-bold underline">কার্যবিবরণী ও আলোচনা:</h3>
                    <p className="whitespace-pre-line">{resolutionText}</p>
                  </div>
                )}

                {/* Decisions Table */}
                {decisions.length > 0 && (
                  <div className="space-y-2 text-xs pt-2">
                    <h3 className="font-bold underline">গৃহীত চূড়ান্ত সিদ্ধান্তসমূহ:</h3>
                    <table className="w-full border-collapse border border-slate-400 text-xs">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-400 p-2 text-center w-12">নং</th>
                          <th className="border border-slate-400 p-2 text-left">সিদ্ধান্ত ও বিবরণ</th>
                          <th className="border border-slate-400 p-2 text-left w-36">বাস্তবায়নে</th>
                          <th className="border border-slate-400 p-2 text-center w-28">সময়সীমা</th>
                        </tr>
                      </thead>
                      <tbody>
                        {decisions.map(d => (
                          <tr key={d.id}>
                            <td className="border border-slate-400 p-2 text-center font-bold">{d.decisionNo}</td>
                            <td className="border border-slate-400 p-2">
                              <strong>{d.title}</strong>
                              {d.description && <p className="text-[11px] text-slate-600 mt-0.5">{d.description}</p>}
                            </td>
                            <td className="border border-slate-400 p-2">{d.assignedTo}</td>
                            <td className="border border-slate-400 p-2 text-center font-mono">{d.deadline}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Attendees Signature Sheet Table */}
                <div className="space-y-2 text-xs pt-4">
                  <h3 className="font-bold underline">উপস্থিত সদস্যদের স্বাক্ষর:</h3>
                  <table className="w-full border-collapse border border-slate-400 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-400 p-1.5 text-center w-12">ক্রমিক</th>
                        <th className="border border-slate-400 p-1.5 text-left">সদস্যের নাম</th>
                        <th className="border border-slate-400 p-1.5 text-left">কমিটিতে দায়িত্ব</th>
                        <th className="border border-slate-400 p-1.5 text-center w-36">স্বাক্ষর</th>
                      </tr>
                    </thead>
                    <tbody>
                      {membersList.map((m, idx) => {
                        const isPresent = attendeeIds.includes(m.id);
                        return (
                          <tr key={m.id}>
                            <td className="border border-slate-400 p-2 text-center font-bold">{toBengaliNumber(idx + 1)}</td>
                            <td className="border border-slate-400 p-2 font-bold">{m.nameBn || m.name}</td>
                            <td className="border border-slate-400 p-2">{m.roleTitleBn}</td>
                            <td className="border border-slate-400 p-2 text-center">
                              {isPresent ? (
                                <span className="text-[11px] italic font-serif text-slate-800">স্বাক্ষরিত</span>
                              ) : (
                                <span className="text-[10px] text-slate-400">(অনুপস্থিত)</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Formal Sign-off */}
                <div className="pt-14 grid grid-cols-2 gap-8 text-center text-xs">
                  <div className="space-y-1">
                    <div className="h-10" />
                    <div className="border-t border-slate-900 w-44 mx-auto pt-1 font-bold">
                      {recordedBy || 'সদস্য-সচিব'}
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
                    <div className="border-t border-slate-900 w-44 mx-auto pt-1 font-bold">
                      {presidedBy || institution?.headmasterNameBn || institution?.headmasterName || 'সভাপতি / আহ্বায়ক'}
                    </div>
                    <p className="text-[11px] text-slate-600">
                      {presidedBy ? 'সভাপতি / আহ্বায়ক' : 'প্রধান শিক্ষক'}
                    </p>
                    <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>

        {/* Drawer Footer Actions */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between print:hidden">
          <p className="text-[11px] text-slate-500">
            রেজুলেশন বহির সকল এন্ট্রি সুরক্ষিত অফলাইন আর্কাইভে জমা হবে।
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-6 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-black shadow-md shadow-emerald-900/20 cursor-pointer"
            >
              রেজুলেশন সংরক্ষণ করুন
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
