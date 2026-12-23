import React, { useMemo } from 'react';
import { 
  Users, Calendar, Award, ShieldCheck, 
  ShieldAlert, Clock, Sparkles, ArrowRight, 
  Phone, Mail, CheckCircle2, AlertTriangle, 
  FileText, Printer, Edit3, UserPlus, Eye, 
  User, BookOpen, Share2, Search, Trash2, 
  Plus, Check, MessageSquare, ChevronRight,
  TrendingUp, Shield, AlertCircle
} from 'lucide-react';
import { ManagingCommitteeInfo, ManagingCommitteeMember, SubCommittee, Institution } from '../../types';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { 
  calculateTenureDaysRemaining, 
  calculateMandatoryCompliance 
} from '../../utils/committeeUtils';
import { 
  STANDARD_COMMITTEE_PRESETS, 
  SUB_COMMITTEE_CATEGORIES 
} from '../../data/defaultCommitteeData';

interface CommitteeDashboardProps {
  committee: ManagingCommitteeInfo;
  subCommittees?: SubCommittee[];
  institution?: Institution | null;
  academicYear: string;
  onNavigateTab: (tab: 'overview' | 'main_mc' | 'sub_committees' | 'meetings_resolutions' | 'inspection_docs' | 'archive' | 'formation') => void;
  onOpenInfoModal: () => void;
  onOpenAddMember: () => void;
  onActivatePresets: (year: string, keys: string[]) => void;
  onOpenQuickMeeting: () => void;
  onOpenPolicyGuide?: (topicKey: string) => void;
  onPrintChart?: () => void;
}

export const CommitteeDashboard: React.FC<CommitteeDashboardProps> = ({
  committee,
  subCommittees = [],
  institution,
  academicYear,
  onNavigateTab,
  onOpenInfoModal,
  onOpenAddMember,
  onActivatePresets,
  onOpenQuickMeeting,
  onOpenPolicyGuide,
  onPrintChart
}) => {
  // Current session sub-committees
  const sessionSubCommittees = useMemo(() => {
    return subCommittees.filter(c => c.academicYear === academicYear);
  }, [subCommittees, academicYear]);

  // Main MC members
  const mcMembers = committee.members || [];
  const president = mcMembers.find(m => m.role === 'president');
  const secretary = mcMembers.find(m => m.role === 'member_secretary');

  // Tenure countdown
  const tenure = useMemo(() => {
    return calculateTenureDaysRemaining(committee.endDate);
  }, [committee.endDate]);

  // Mandatory DSHE Compliance
  const compliance = useMemo(() => {
    return calculateMandatoryCompliance(sessionSubCommittees);
  }, [sessionSubCommittees]);

  // Count by categories
  const categoryCounts = useMemo(() => {
    const fin = sessionSubCommittees.filter(c => c.category === 'financial_admin').length;
    const prot = sessionSubCommittees.filter(c => c.category === 'mandatory_protection').length;
    const acad = sessionSubCommittees.filter(c => c.category === 'academic_internal').length;
    const custom = sessionSubCommittees.filter(c => c.category === 'custom').length;
    return { fin, prot, acad, custom, total: sessionSubCommittees.length };
  }, [sessionSubCommittees]);

  // Collect meetings across Main MC and Sub-Committees
  const allMeetings = useMemo(() => {
    const list: any[] = [];
    (committee.meetings || []).forEach(m => {
      list.push({ ...m, committeeName: committee.titleBn || 'মূল ম্যানেজিং কমিটি' });
    });
    sessionSubCommittees.forEach(sc => {
      (sc.meetings || []).forEach(m => {
        list.push({ ...m, committeeName: sc.nameBn });
      });
    });
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [committee, sessionSubCommittees]);

  // Upcoming scheduled meeting
  const upcomingMeeting = useMemo(() => {
    return allMeetings.find(m => m.status === 'scheduled');
  }, [allMeetings]);

  return (
    <div id="committee-command-dashboard" className="space-y-5 font-['Noto_Serif_Bengali']">
      {/* Compact Contextual Actions Bar (Module title & Policy Guide live in CommitteeModule header) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-semibold text-slate-600">
          কার্যকরী পরিষদ ও উপ-কমিটি মনিটরিং সারসংক্ষেপ ({academicYear} সেশন)
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {onPrintChart && (
            <button
              type="button"
              onClick={onPrintChart}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600" />
              <span>পরিদর্শন চার্ট প্রিন্ট</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenQuickMeeting}
            className="px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>নতুন সভা আহ্বান</span>
          </button>
        </div>
      </div>

      {/* 2. Smart Alert & Action Banner */}
      {(tenure.isNearExpiry || tenure.isExpired || !compliance.isFullyCompliant) && (
        <div className="space-y-3">
          {/* Near Expiry / Expired Alert */}
          {(tenure.isNearExpiry || tenure.isExpired) && (
            <div className={`p-4 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              tenure.isExpired 
                ? 'bg-rose-50 border-rose-200 text-rose-950' 
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  tenure.isExpired ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
                }`}>
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black">
                    {tenure.isExpired ? 'ম্যানেজিং কমিটির মেয়াদ শেষ হয়েছে!' : 'ম্যানেজিং কমিটির মেয়াদ সমাপ্তির সতর্কতা'}
                  </h4>
                  <p className="text-[11px] opacity-80 mt-0.5">
                    {tenure.isExpired 
                      ? 'বর্তমান কার্যকরী পরিষদের মেয়াদ ইতিমধ্যে অতিক্রান্ত হয়েছে। অবিলম্বে নতুন নির্বাচন অথবা এডহক কমিটি অনুমোদনের আবেদন করুন।' 
                      : `বর্তমান কার্যকরী পরিষদের মেয়াদ আর মাত্র ${tenure.formattedDaysBn} বাকি আছে। নতুন নির্বাচনের তফসিল ঘোষণার প্রস্তুতি নিন।`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('formation')}
                className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer shadow-xs ${
                  tenure.isExpired ? 'bg-rose-800 text-white hover:bg-rose-900' : 'bg-amber-800 text-white hover:bg-amber-900'
                }`}
              >
                নির্বাচন ও গঠন পাইপলাইন
              </button>
            </div>
          )}

          {/* Mandatory Compliance Alert */}
          {!compliance.isFullyCompliant && (
            <div className="p-4 rounded-3xl border bg-rose-50/70 border-rose-200 text-rose-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black">
                    সরকারি কমপ্লায়েন্স সতর্কবার্তা: {toBengaliNumber(compliance.missingCount)}টি সুরক্ষা কমিটি অগঠিত!
                  </h4>
                  <p className="text-[11px] text-rose-800 mt-0.5">
                    মাউশি ও শিক্ষা মন্ত্রণালয় পরিপত্র অনুযায়ী বুলিং, যৌন হয়রানি, মাদক ও অডিট কমিটি থাকা বাধ্যতামূলক।
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const missingKeys = compliance.items.filter(i => !i.isFormed).map(i => i.key);
                  onActivatePresets(academicYear, missingKeys);
                }}
                className="px-4 py-2 rounded-xl bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold shrink-0 cursor-pointer shadow-xs"
              >
                ১-ক্লিকে বাধ্যতামূলক কমিটি গঠন
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. 4 Clean KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* CARD 1: মূল পরিচালনা পর্ষদ (Main MC) */}
        <div 
          onClick={() => onNavigateTab('main_mc')}
          className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex items-start justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
              মূল পরিচালনা পর্ষদ
            </span>
            <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-800 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-black text-slate-900 truncate">
                {committee.committeeType === 'adhoc' ? 'এডহক কমিটি' : 'নিয়মিত পরিষদ (SMC)'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              সভাপতি: <strong>{president ? (president.nameBn || president.name) : 'অনির্ধারিত'}</strong>
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">মেয়াদকাল:</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
              tenure.isExpired 
                ? 'bg-rose-50 text-rose-800 border-rose-300' 
                : tenure.isNearExpiry 
                ? 'bg-amber-50 text-amber-800 border-amber-300' 
                : 'bg-emerald-50 text-emerald-800 border-emerald-300'
            }`}>
              {tenure.formattedDaysBn}
            </span>
          </div>
        </div>

        {/* CARD 2: সক্রিয় উপ-কমিটি (Active Sub-Committees) */}
        <div 
          onClick={() => onNavigateTab('sub_committees')}
          className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-blue-300 transition-all cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex items-start justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
              সক্রিয় উপ-কমিটি
            </span>
            <div className="w-9 h-9 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-slate-900">
                {toBengaliNumber(sessionSubCommittees.length)}টি
              </span>
              <span className="text-xs font-bold text-slate-400">
                / {toBengaliNumber(STANDARD_COMMITTEE_PRESETS.length)}টি স্ট্যান্ডার্ড
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              আর্থিক ({toBengaliNumber(categoryCounts.fin)}) • সুরক্ষা ({toBengaliNumber(categoryCounts.prot)}) • একাডেমিক ({toBengaliNumber(categoryCounts.acad)})
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-blue-800 font-bold">
            <span>উপ-কমিটি হাব দেখুন</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* CARD 3: সরকারি কমপ্লায়েন্স স্ট্যাটাস (Mandatory Compliance Meter) */}
        <div 
          onClick={() => onNavigateTab('sub_committees')}
          className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-rose-300 transition-all cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex items-start justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
              সরকারি কমপ্লায়েন্স মিটার
            </span>
            <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${
              compliance.isFullyCompliant ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
            }`}>
              <Shield className="w-5 h-5" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-2">
              <span className={`text-2xl font-black ${
                compliance.percentage === 100 ? 'text-emerald-800' : 'text-rose-700'
              }`}>
                {toBengaliNumber(compliance.percentage)}%
              </span>
              <span className="text-xs font-bold text-slate-500">
                ({toBengaliNumber(compliance.score)}/{toBengaliNumber(compliance.total)} গঠিত)
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {compliance.isFullyCompliant 
                ? 'মাউশি সুরক্ষা শর্ত ১০০% সম্পন্ন' 
                : `${toBengaliNumber(compliance.missingCount)}টি বাধ্যতামূলক কমিটি এখনো বাকি`}
            </p>
          </div>

          {/* Progress bar */}
          <div className="pt-2 border-t border-slate-100 space-y-1">
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all duration-500 ${
                  compliance.percentage === 100 ? 'bg-emerald-600' : 'bg-rose-500'
                }`}
                style={{ width: `${compliance.percentage}%` }}
              />
            </div>
          </div>
        </div>

        {/* CARD 4: আসন্ন ও সাম্প্রতিক সভা (Meetings & Resolutions) */}
        <div 
          onClick={() => onNavigateTab('meetings_resolutions')}
          className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-purple-300 transition-all cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex items-start justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
              আসন্ন ও সাম্প্রতিক সভা
            </span>
            <div className="w-9 h-9 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {toBengaliNumber(allMeetings.length)}টি
              </span>
              <span className="text-xs font-bold text-slate-500">
                সভা সম্পন্ন ও নির্ধারিত
              </span>
            </div>
            {upcomingMeeting ? (
              <p className="text-xs text-purple-800 font-bold mt-0.5 truncate">
                আসন্ন: {upcomingMeeting.date} ({upcomingMeeting.title})
              </p>
            ) : (
              <p className="text-xs text-slate-500 mt-0.5">
                কোনো নির্ধারিত সভা অপেক্ষমান নেই
              </p>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-purple-800 font-bold">
            <span>রেজুলেশন বুক দেখুন</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>

      </div>

      {/* 4. Mandatory DSHE Committees Quick Compliance Status Tracker */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>সরকারি বাধ্যতামূলক সুরক্ষা ও অডিট কমিটি কমপ্লায়েন্স স্ট্যাটাস</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              মাউশি ও শিক্ষা মন্ত্রণালয় কর্তৃক বিদ্যালয় পরিদর্শনে যে ৪টি কমিটি আবশ্যিকভাবে যাচাই করা হয়
            </p>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-black border ${
            compliance.isFullyCompliant 
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300' 
              : 'bg-rose-50 text-rose-800 border-rose-300'
          }`}>
            কমপ্লায়েন্স: {toBengaliNumber(compliance.percentage)}%
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {compliance.items.map(item => (
            <div 
              key={item.key}
              className={`p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-2 ${
                item.isFormed 
                  ? 'bg-slate-50/70 border-slate-200' 
                  : 'bg-rose-50/40 border-dashed border-rose-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-black text-slate-900 leading-snug">
                  {item.nameBn}
                </span>
                {item.isFormed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                )}
              </div>

              <div className="text-[11px] text-slate-500">
                {item.isFormed ? (
                  <span className="text-emerald-800 font-bold">
                    সক্রিয় ({toBengaliNumber(item.memberCount)} জন সদস্য)
                  </span>
                ) : (
                  <span className="text-rose-700 font-medium">এখনো গঠন করা হয়নি</span>
                )}
              </div>

              {item.hasRuleViolations && (
                <div className="p-1.5 bg-rose-100/70 text-rose-900 rounded-lg text-[10px] font-bold">
                  {item.ruleViolationMessage}
                </div>
              )}

              <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs">
                {item.isFormed ? (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('sub_committees')}
                    className="text-slate-600 hover:text-emerald-800 font-bold cursor-pointer"
                  >
                    সদস্য তালিকা
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onActivatePresets(academicYear, [item.key])}
                    className="text-rose-700 hover:text-rose-900 font-black flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>এখনই গঠন করুন</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Two-Column Live Overview: Active Sub-Committees & Upcoming Meetings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Left Column: Sub-Committees Live Status */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-700" />
              <span>সক্রিয় উপ-কমিটি সারসংক্ষেপ ({toBengaliNumber(sessionSubCommittees.length)})</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('sub_committees')}
              className="text-xs font-bold text-blue-800 hover:text-blue-900 flex items-center gap-1 cursor-pointer"
            >
              <span>সব দেখুন</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {sessionSubCommittees.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
              কোনো উপ-কমিটি সক্রিয় নেই। ১-ক্লিক প্রিসেট ব্যবহার করে গঠন করুন।
            </div>
          ) : (
            <div className="space-y-2">
              {sessionSubCommittees.slice(0, 5).map(sc => {
                const convener = sc.members?.find(m => m.role === 'convener') || sc.members?.[0];
                return (
                  <div
                    key={sc.id}
                    className="p-3 rounded-2xl border border-slate-100 bg-slate-50/60 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-black text-slate-900 truncate">{sc.nameBn}</p>
                      <p className="text-[11px] text-slate-500">
                        আহ্বায়ক: <span className="font-bold text-slate-700">{convener ? (convener.nameBn || convener.name) : 'নির্ধারিত হয়নি'}</span>
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white text-slate-700 border border-slate-200 shrink-0">
                      {toBengaliNumber(sc.members?.length || 0)} জন
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Recent & Upcoming Meetings */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-purple-700" />
              <span>সাম্প্রতিক ও আসন্ন সভা ({toBengaliNumber(allMeetings.length)})</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('meetings_resolutions')}
              className="text-xs font-bold text-purple-800 hover:text-purple-900 flex items-center gap-1 cursor-pointer"
            >
              <span>রেজুলেশন বহি</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {allMeetings.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
              এখনো কোনো সভার রেকর্ড নেই। সভার নোটিশ জারি করতে উপরের বাটন চাপুন।
            </div>
          ) : (
            <div className="space-y-2">
              {allMeetings.slice(0, 5).map(m => (
                <div
                  key={m.id}
                  className="p-3 rounded-2xl border border-slate-100 bg-slate-50/60 flex items-center justify-between text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-black text-slate-900 truncate">
                      {m.meetingNo}: {m.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {m.committeeName} • তারিখ: {m.date}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                    m.status === 'completed' ? 'bg-slate-200 text-slate-700' : 'bg-amber-100 text-amber-900'
                  }`}>
                    {m.status === 'completed' ? 'সম্পন্ন' : 'আসন্ন'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
