import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Globe,
  GraduationCap,
  Pin,
  Send,
  Smartphone,
  Trash2,
  Users,
} from 'lucide-react';
import { db } from '../../db/database';
import {
  buildDeviceSmsLink,
  enqueueMessage,
  normalizeBdMobileNumber,
  processMessageQueue,
} from '../../services/messagingAdapter';
import {
  createDefaultWebsiteConfig,
  projectPublicWebsiteBundle,
  verifyNoPrivateDataLeakage,
} from '../../services/websitePublicProjector';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { CcaClub, CcaEventCalendar } from '../../types/cca';
import { FeeHead } from '../../types/finance';
import { Holiday } from '../../types/staffHr';
import { WebsiteNotice } from '../../types/website';
import { isClassMatch, isSectionMatch } from '../../utils/academicRelations';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { generateId } from '../../utils/generateId';
import { isActiveStudent } from '../../utils/studentStatus';
import { toast } from '../../utils/toast';

export const SystemNoticeWorkspace: React.FC = () => {
  const {
    language,
    institution,
    staff,
    students,
    academicClasses,
    academicSections,
    managingCommittee,
    managingCommitteesList,
    curriculumMappings,
    masterSubjects,
    examTerms,
    examRoutines,
    examResults,
    gradingRules,
    classRoutineConfig,
    classRoutines,
    websiteConfig: rawWebsiteConfig,
    updateWebsiteConfig,
    publishWebsiteSnapshot,
    smsConfig,
  } = useAppStore();
  const { currentUser } = useAuthStore();

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? toBengaliNumber(v) : String(v));
  const websiteConfig = rawWebsiteConfig || createDefaultWebsiteConfig();

  // Authoritative Dexie collections for website bundle projection
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [ccaClubs, setCcaClubs] = useState<CcaClub[]>([]);
  const [ccaEvents, setCcaEvents] = useState<CcaEventCalendar[]>([]);
  const [feeHeads, setFeeHeads] = useState<FeeHead[]>([]);

  useEffect(() => {
    db.holidays.toArray().then(setHolidays).catch(() => setHolidays([]));
    db.ccaClubs.toArray().then(setCcaClubs).catch(() => setCcaClubs([]));
    db.ccaEventsCalendar.toArray().then(setCcaEvents).catch(() => setCcaEvents([]));
    db.feeHeads.toArray().then(setFeeHeads).catch(() => setFeeHeads([]));
  }, []);

  // Notice Composer State
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [titleBn, setTitleBn] = useState('');
  const [category, setCategory] = useState<WebsiteNotice['category']>('general');
  const [publishDate, setPublishDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState('');
  const [pinned, setPinned] = useState(false);
  const [bodyBn, setBodyBn] = useState('');

  // Public Website toggle
  const [publishToWebsite, setPublishToWebsite] = useState(true);

  // SMS Target & Same/Separate Mode
  const [sendToTeachers, setSendToTeachers] = useState(true);
  const [sendToGuardians, setSendToGuardians] = useState(true);
  const [smsMode, setSmsMode] = useState<'same' | 'separate'>('same');

  const [teacherTypeFilter, setTeacherTypeFilter] = useState<'all' | 'teaching' | 'non_teaching'>('all');
  const [guardianClassFilter, setGuardianClassFilter] = useState<string>('all');
  const [guardianSectionFilter, setGuardianSectionFilter] = useState<string>('all');

  const [sharedSmsText, setSharedSmsText] = useState('');
  const [teacherSmsText, setTeacherSmsText] = useState('');
  const [guardianSmsText, setGuardianSmsText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const instDisplayName = institution?.nameBn || institution?.name || 'বিদ্যাগৃহ';

  const targetTeachers = useMemo(() => {
    return (staff || [])
      .filter((s) => {
        if (s.status === 'retired') return false;
        if (teacherTypeFilter !== 'all' && s.staffType !== teacherTypeFilter) return false;
        return Boolean(normalizeBdMobileNumber(s.mobile || s.contact));
      })
      .map((s) => ({
        id: s.id,
        name: s.nameBn || s.name,
        mobile: normalizeBdMobileNumber(s.mobile || s.contact),
      }));
  }, [staff, teacherTypeFilter]);

  const targetGuardians = useMemo(() => {
    return (students || [])
      .filter((st) => {
        if (!isActiveStudent(st)) return false;
        if (
          guardianClassFilter !== 'all' &&
          !isClassMatch(st, guardianClassFilter, academicClasses)
        ) {
          return false;
        }
        if (
          guardianSectionFilter !== 'all' &&
          !isSectionMatch(st, guardianSectionFilter, academicSections)
        ) {
          return false;
        }
        return Boolean(
          normalizeBdMobileNumber(
            st.guardianMobile || st.fatherMobile || st.motherMobile || st.mobile
          )
        );
      })
      .map((st) => ({
        id: st.id,
        name: st.nameBn || st.name,
        mobile: normalizeBdMobileNumber(
          st.guardianMobile || st.fatherMobile || st.motherMobile || st.mobile
        ),
      }));
  }, [students, guardianClassFilter, guardianSectionFilter, academicClasses, academicSections]);

  // Auto-sync default SMS preview from title/body when user hasn't manually diverged
  const defaultAutoSms = useMemo(() => {
    const cleanTitle = titleBn.trim();
    const cleanBody = bodyBn.trim();
    if (!cleanTitle && !cleanBody) return '';
    return `${instDisplayName} নোটিশ: ${cleanTitle}${cleanBody ? ` — ${cleanBody}` : ''}`;
  }, [instDisplayName, titleBn, bodyBn]);

  const effectiveSharedSms = sharedSmsText.trim() || defaultAutoSms;
  const effectiveTeacherSms =
    smsMode === 'same' ? effectiveSharedSms : teacherSmsText.trim() || defaultAutoSms;
  const effectiveGuardianSms =
    smsMode === 'same' ? effectiveSharedSms : guardianSmsText.trim() || defaultAutoSms;

  const syncWebsitePublicSnapshot = async (nextConfig: typeof websiteConfig) => {
    const bundle = projectPublicWebsiteBundle({
      institution,
      websiteConfig: nextConfig,
      staff,
      managingCommittee,
      managingCommitteesList,
      students,
      academicClasses,
      academicSections,
      curriculumMappings,
      masterSubjects,
      examTerms,
      examRoutines,
      examResults,
      gradingRules,
      holidays,
      ccaClubs,
      ccaEventsCalendar: ccaEvents,
      feeHeads,
      classRoutineConfig,
      classRoutines,
    });

    const scan = verifyNoPrivateDataLeakage(bundle);
    if (!scan.safe) {
      toast.error(`প্রাইভেসি যাচাই ব্যর্থ: ${scan.violations[0]}`);
      return false;
    }

    publishWebsiteSnapshot(bundle, currentUser?.name || 'Admin');
    try {
      await fetch('/api/website/public-snapshot', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'BiddalokApp',
        },
        body: JSON.stringify(bundle),
      });
    } catch {
      // Offline / standalone mode: local snapshot is already updated
    }
    return true;
  };

  const resetForm = () => {
    setEditingNoticeId(null);
    setTitleBn('');
    setCategory('general');
    setPublishDate(new Date().toISOString().slice(0, 10));
    setExpiryDate('');
    setPinned(false);
    setBodyBn('');
    setSharedSmsText('');
    setTeacherSmsText('');
    setGuardianSmsText('');
  };

  const handleSubmitNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleBn.trim() || !bodyBn.trim()) {
      toast.error(isBn ? 'নোটিশের শিরোনাম ও বিস্তারিত লিখুন।' : 'Notice title and body are required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date().toISOString();
      const noticeRecord: WebsiteNotice = {
        id: editingNoticeId || generateId('not_'),
        titleBn: titleBn.trim(),
        category,
        summaryBn: bodyBn.trim().slice(0, 140),
        bodyBn: bodyBn.trim(),
        publishDate,
        expiryDate: expiryDate || undefined,
        pinned,
        status: publishToWebsite ? 'published' : 'draft',
        createdAt:
          (editingNoticeId &&
            websiteConfig.notices.find((n) => n.id === editingNoticeId)?.createdAt) ||
          now,
        updatedAt: now,
      };

      const nextNotices = editingNoticeId
        ? websiteConfig.notices.map((n) => (n.id === editingNoticeId ? noticeRecord : n))
        : [noticeRecord, ...websiteConfig.notices];

      const nextConfig = {
        ...websiteConfig,
        notices: nextNotices,
        updatedAt: now,
      };

      updateWebsiteConfig({ notices: nextNotices });

      if (publishToWebsite) {
        await syncWebsitePublicSnapshot(nextConfig);
      }

      // Queue & send SMS to Teachers and/or Guardians
      let queuedCount = 0;
      if (sendToTeachers && targetTeachers.length > 0 && effectiveTeacherSms) {
        for (const t of targetTeachers) {
          await enqueueMessage(t.id, t.mobile, effectiveTeacherSms, 'system_notice_teacher');
          queuedCount += 1;
        }
      }
      if (sendToGuardians && targetGuardians.length > 0 && effectiveGuardianSms) {
        for (const g of targetGuardians) {
          await enqueueMessage(g.id, g.mobile, effectiveGuardianSms, 'system_notice_guardian');
          queuedCount += 1;
        }
      }

      if (queuedCount > 0 && smsConfig?.enabled && smsConfig?.apiUrl?.trim()) {
        const smsResult = await processMessageQueue(smsConfig);
        toast.success(
          isBn
            ? `নোটিশ ${publishToWebsite ? 'ওয়েবসাইটে প্রকাশিত হয়েছে এবং ' : ''}SMS প্রেরিত: ${fmt(smsResult.sent)}, ব্যর্থ: ${fmt(smsResult.failed)}`
            : `Notice saved${publishToWebsite ? ' & published' : ''}; SMS sent: ${smsResult.sent}, failed: ${smsResult.failed}`
        );
      } else {
        toast.success(
          isBn
            ? `নোটিশ সংরক্ষিত${publishToWebsite ? ' ও ওয়েবসাইটে পাবলিক হয়েছে' : ''}${
                queuedCount > 0 ? ` (${fmt(queuedCount)}টি SMS কিউতে যুক্ত হয়েছে)` : ''
              }!`
            : `Notice saved${publishToWebsite ? ' & published to website' : ''}!`
        );
      }

      resetForm();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditNotice = (notice: WebsiteNotice) => {
    setEditingNoticeId(notice.id);
    setTitleBn(notice.titleBn);
    setCategory(notice.category);
    setPublishDate(notice.publishDate);
    setExpiryDate(notice.expiryDate || '');
    setPinned(Boolean(notice.pinned));
    setBodyBn(notice.bodyBn);
    setPublishToWebsite(notice.status === 'published');
  };

  const handleToggleWebsitePublish = async (notice: WebsiteNotice) => {
    const nextStatus: WebsiteNotice['status'] =
      notice.status === 'published' ? 'unpublished' : 'published';
    const nextNotices = websiteConfig.notices.map((n) =>
      n.id === notice.id ? { ...n, status: nextStatus, updatedAt: new Date().toISOString() } : n
    );
    const nextConfig = { ...websiteConfig, notices: nextNotices, updatedAt: new Date().toISOString() };
    updateWebsiteConfig({ notices: nextNotices });
    await syncWebsitePublicSnapshot(nextConfig);
    toast.success(
      nextStatus === 'published'
        ? isBn
          ? 'নোটিশ ওয়েবসাইটে প্রকাশ করা হয়েছে!'
          : 'Notice published to website!'
        : isBn
        ? 'নোটিশ ওয়েবসাইট থেকে অপ্রকাশিত করা হয়েছে।'
        : 'Notice unpublished.'
    );
  };

  const handleDeleteNotice = async (id: string) => {
    const nextNotices = websiteConfig.notices.filter((n) => n.id !== id);
    const nextConfig = { ...websiteConfig, notices: nextNotices, updatedAt: new Date().toISOString() };
    updateWebsiteConfig({ notices: nextNotices });
    await syncWebsitePublicSnapshot(nextConfig);
    toast.success(isBn ? 'নোটিশ মুছে ফেলা হয়েছে।' : 'Notice deleted.');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Notice Composer & SMS/Website Publisher */}
        <form
          onSubmit={handleSubmitNotice}
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-2xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-indigo-600" />
                <span>
                  {editingNoticeId
                    ? isBn
                      ? 'নোটিশ সম্পাদনা ও প্রকাশ'
                      : 'Edit & Publish Notice'
                    : isBn
                    ? 'নতুন নোটিশ তৈরি (SMS ও ওয়েবসাইট)'
                    : 'Create Notice (SMS & Website)'}
                </span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isBn
                  ? 'একই নোটিশ বা আলাদা আলাদা বার্তা শিক্ষক ও অভিভাবকের মোবাইলে পাঠান এবং সরাসরি ওয়েবসাইটে পাবলিক করুন।'
                  : 'Send the same or separate SMS to teachers and guardians and publish directly to the website.'}
              </p>
            </div>
            <a
              href="#/site"
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isBn ? 'ওয়েবসাইট দেখুন' : 'View Website'}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Notice Details */}
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isBn ? 'নোটিশের শিরোনাম *' : 'Notice Title *'}
              </label>
              <input
                type="text"
                value={titleBn}
                onChange={(e) => setTitleBn(e.target.value)}
                placeholder="যেমন: বার্ষিক পরীক্ষার সময়সূচি ও জরুরি বিজ্ঞপ্তি"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {isBn ? 'ধরন' : 'Category'}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as WebsiteNotice['category'])}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                >
                  <option value="general">{isBn ? 'সাধারণ' : 'General'}</option>
                  <option value="exam">{isBn ? 'পরীক্ষা' : 'Exam'}</option>
                  <option value="admission">{isBn ? 'ভর্তি' : 'Admission'}</option>
                  <option value="holiday">{isBn ? 'ছুটি' : 'Holiday'}</option>
                  <option value="scholarship">{isBn ? 'বৃত্তি / উপবৃত্তি' : 'Scholarship'}</option>
                  <option value="administrative">{isBn ? 'প্রশাসনিক' : 'Administrative'}</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {isBn ? 'তারিখ' : 'Publish Date'}
                </label>
                <input
                  type="date"
                  value={publishDate}
                  onChange={(e) => setPublishDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {isBn ? 'মেয়াদ শেষ (ঐচ্ছিক)' : 'Expiry Date'}
                </label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isBn ? 'নোটিশের বিস্তারিত বিবরণ *' : 'Notice Content *'}
              </label>
              <textarea
                rows={4}
                value={bodyBn}
                onChange={(e) => setBodyBn(e.target.value)}
                placeholder="নোটিশের পূর্ণাঙ্গ বিবরণ লিখুন..."
                className="w-full rounded-xl border border-slate-300 p-3 outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-2 font-bold text-emerald-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishToWebsite}
                  onChange={(e) => setPublishToWebsite(e.target.checked)}
                  className="rounded border-emerald-400 text-emerald-600"
                />
                <Globe className="w-3.5 h-3.5" />
                <span>{isBn ? 'ওয়েবসাইটে সরাসরি পাবলিক করুন' : 'Publish to Public Website'}</span>
              </label>

              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <Pin className="w-3.5 h-3.5" />
                <span>{isBn ? 'গুরুত্বপূর্ণ পিন করুন' : 'Pin Notice'}</span>
              </label>
            </div>
          </div>

          {/* Mobile SMS Target & Same/Separate Message Controls */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900">
                {isBn ? 'মোবাইল SMS প্রেরণের লক্ষ্য ও ধরন' : 'Mobile SMS Audience & Mode'}
              </span>
              <div className="flex bg-white rounded-lg border border-slate-200 p-0.5">
                <button
                  type="button"
                  onClick={() => setSmsMode('same')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                    smsMode === 'same' ? 'bg-indigo-600 text-white' : 'text-slate-600'
                  }`}
                >
                  {isBn ? 'একই নোটিশ পাঠান' : 'Same Message'}
                </button>
                <button
                  type="button"
                  onClick={() => setSmsMode('separate')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                    smsMode === 'separate' ? 'bg-indigo-600 text-white' : 'text-slate-600'
                  }`}
                >
                  {isBn ? 'আলাদা আলাদা বার্তা' : 'Separate Messages'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Teachers Target Box */}
              <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                <label className="flex items-center justify-between gap-2 font-bold text-slate-800 cursor-pointer">
                  <span className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={sendToTeachers}
                      onChange={(e) => setSendToTeachers(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <Users className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{isBn ? 'শিক্ষক ও স্টাফ' : 'Teachers & Staff'}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px]">
                    {fmt(targetTeachers.length)} {isBn ? 'নম্বর' : 'nos'}
                  </span>
                </label>
                {sendToTeachers && (
                  <select
                    value={teacherTypeFilter}
                    onChange={(e) => setTeacherTypeFilter(e.target.value as any)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] bg-slate-50"
                  >
                    <option value="all">{isBn ? 'সকল শিক্ষক ও কর্মচারী' : 'All Staff'}</option>
                    <option value="teaching">{isBn ? 'শুধু শিক্ষক মণ্ডলী' : 'Teachers Only'}</option>
                    <option value="non_teaching">{isBn ? 'শুধু কর্মচারী' : 'Staff Only'}</option>
                  </select>
                )}
              </div>

              {/* Guardians Target Box */}
              <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                <label className="flex items-center justify-between gap-2 font-bold text-slate-800 cursor-pointer">
                  <span className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={sendToGuardians}
                      onChange={(e) => setSendToGuardians(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600"
                    />
                    <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isBn ? 'অভিভাবক (শিক্ষার্থী)' : 'Guardians'}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px]">
                    {fmt(targetGuardians.length)} {isBn ? 'নম্বর' : 'nos'}
                  </span>
                </label>
                {sendToGuardians && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={guardianClassFilter}
                      onChange={(e) => setGuardianClassFilter(e.target.value)}
                      className="rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] bg-slate-50"
                    >
                      <option value="all">{isBn ? 'সকল শ্রেণি' : 'All Classes'}</option>
                      {academicClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {isBn ? c.nameBn || c.name : c.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={guardianSectionFilter}
                      onChange={(e) => setGuardianSectionFilter(e.target.value)}
                      className="rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] bg-slate-50"
                    >
                      <option value="all">{isBn ? 'সকল শাখা' : 'All Sections'}</option>
                      {academicSections.map((s) => (
                        <option key={s.id} value={s.id}>
                          {isBn ? s.nameBn || s.name : s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Message Text Editors */}
            {smsMode === 'same' ? (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {isBn
                    ? 'শিক্ষক ও অভিভাবকের জন্য অভিন্ন SMS বার্তা (খালি রাখলে নোটিশ থেকেই তৈরি হবে)'
                    : 'Unified SMS Message (defaults to notice title & body)'}
                </label>
                <textarea
                  rows={2}
                  value={sharedSmsText}
                  onChange={(e) => setSharedSmsText(e.target.value)}
                  placeholder={defaultAutoSms || 'SMS বার্তা লিখুন...'}
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-indigo-800 mb-1">
                    {isBn ? 'শিক্ষকদের জন্য SMS বার্তা' : 'SMS for Teachers'}
                  </label>
                  <textarea
                    rows={3}
                    value={teacherSmsText}
                    onChange={(e) => setTeacherSmsText(e.target.value)}
                    placeholder={defaultAutoSms || 'শিক্ষকদের জন্য আলাদা বার্তা...'}
                    className="w-full rounded-lg border border-indigo-200 bg-white p-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-emerald-800 mb-1">
                    {isBn ? 'অভিভাবকদের জন্য SMS বার্তা' : 'SMS for Guardians'}
                  </label>
                  <textarea
                    rows={3}
                    value={guardianSmsText}
                    onChange={(e) => setGuardianSmsText(e.target.value)}
                    placeholder={defaultAutoSms || 'অভিভাবকদের জন্য আলাদা বার্তা...'}
                    className="w-full rounded-lg border border-emerald-200 bg-white p-2.5 text-xs"
                  />
                </div>
              </div>
            )}

            {/* Quick Phone SMS App fallback buttons */}
            {(sendToTeachers || sendToGuardians) && (effectiveTeacherSms || effectiveGuardianSms) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {sendToTeachers && targetTeachers.length > 0 && (
                  <a
                    href={buildDeviceSmsLink(
                      targetTeachers.map((t) => t.mobile),
                      effectiveTeacherSms
                    )}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <Smartphone className="w-3 h-3" />
                    <span>{isBn ? 'ফোন SMS অ্যাপ (শিক্ষক)' : 'Phone SMS (Teachers)'}</span>
                  </a>
                )}
                {sendToGuardians && targetGuardians.length > 0 && (
                  <a
                    href={buildDeviceSmsLink(
                      targetGuardians.map((g) => g.mobile),
                      effectiveGuardianSms
                    )}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <Smartphone className="w-3 h-3" />
                    <span>{isBn ? 'ফোন SMS অ্যাপ (অভিভাবক)' : 'Phone SMS (Guardians)'}</span>
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {editingNoticeId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {isSubmitting
                  ? isBn
                    ? 'প্রক্রিয়াকরণ হচ্ছে...'
                    : 'Publishing...'
                  : editingNoticeId
                  ? isBn
                    ? 'আপডেট ও প্রকাশ করুন'
                    : 'Update & Publish'
                  : isBn
                  ? 'নোটিশ পাঠান ও পাবলিক করুন'
                  : 'Send SMS & Publish Notice'}
              </span>
            </button>
          </div>
        </form>

        {/* Right: Published & Saved Notices List */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">
              {isBn
                ? `প্রকাশিত ও সংরক্ষিত নোটিশ (${fmt(websiteConfig.notices.length)}টি)`
                : `Notices (${websiteConfig.notices.length})`}
            </h3>
          </div>

          <div className="p-4 space-y-3 max-h-[680px] overflow-y-auto">
            {websiteConfig.notices.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                {isBn
                  ? 'এখনো কোনো নোটিশ তৈরি করা হয়নি।'
                  : 'No notices created yet.'}
              </div>
            ) : (
              websiteConfig.notices.map((n) => (
                <div
                  key={n.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                            n.status === 'published'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          {n.status === 'published'
                            ? isBn
                              ? 'ওয়েবসাইটে পাবলিক'
                              : 'Published'
                            : isBn
                            ? 'খসড়া / অপ্রকাশিত'
                            : 'Draft'}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                          {fmt(n.publishDate)}
                        </span>
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900">{n.titleBn}</h4>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditNotice(n)}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-indigo-600 cursor-pointer"
                        title={isBn ? 'সম্পাদনা' : 'Edit'}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNotice(n.id)}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-rose-600 cursor-pointer"
                        title={isBn ? 'মুছুন' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-3 whitespace-pre-line">
                    {n.bodyBn}
                  </p>

                  <div className="pt-1 border-t border-slate-200/60 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => handleToggleWebsitePublish(n)}
                      className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                    >
                      {n.status === 'published'
                        ? isBn
                          ? 'ওয়েবসাইট থেকে সরান'
                          : 'Unpublish'
                        : isBn
                        ? 'ওয়েবসাইটে পাবলিক করুন'
                        : 'Publish to Website'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
