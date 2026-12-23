import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  GraduationCap,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Send,
  Settings2,
  Smartphone,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { db } from '../../../db/database';
import { useAppStore } from '../../../store/useAppStore';
import {
  buildDeviceSmsLink,
  enqueueMessage,
  normalizeBdMobileNumber,
  processMessageQueue,
} from '../../../services/messagingAdapter';
import { isClassMatch, isSectionMatch } from '../../../utils/academicRelations';
import { toBengaliNumber } from '../../../utils/bengaliUtils';
import { isActiveStudent } from '../../../utils/studentStatus';
import { getWhatsAppUrl } from '../../../utils/whatsapp';
import { toast } from '../../../utils/toast';

interface SmsMessagingWorkspaceProps {
  onBack: () => void;
}

interface RecipientItem {
  id: string;
  name: string;
  subLabel: string;
  mobile: string;
  className?: string;
  roll?: string;
  type: 'student' | 'staff' | 'custom';
}

const SMS_TEMPLATES = [
  {
    id: 'absent_alert',
    labelBn: 'অনুপস্থিতি বিজ্ঞপ্তি',
    labelEn: 'Absence Alert',
    bodyBn:
      'আসসালামু আলাইকুম। {institution} থেকে জানানো যাচ্ছে যে, {name} (শ্রেণি: {class}, রোল: {roll}) আজ {date} তারিখে বিদ্যালয়ে অনুপস্থিত রয়েছে। অনুগ্রহ করে কারণ জানান।',
  },
  {
    id: 'exam_notice',
    labelBn: 'পরীক্ষা ও ফলাফল নোটিশ',
    labelEn: 'Exam & Result Notice',
    bodyBn:
      'প্রিয় অভিভাবক, {institution}-এর আসন্ন পরীক্ষার প্রস্তুতি ও সময়সূচি সম্পর্কে অবহিত থাকার অনুরোধ করা হলো। বিস্তারিত প্রতিষ্ঠানের নোটিশ বোর্ডে দেখুন।',
  },
  {
    id: 'staff_meeting',
    labelBn: 'শিক্ষক-কর্মচারী জরুরি সভা',
    labelEn: 'Teachers Meeting Notice',
    bodyBn:
      'সম্মানিত {name}, আগামীকাল নির্ধারিত সময়ে {institution}-এ একাডেমিক ও প্রশাসনিক সমন্বয় সভা অনুষ্ঠিত হবে। যথাসময়ে উপস্থিত থাকার অনুরোধ করা হলো।',
  },
  {
    id: 'general_notice',
    labelBn: 'সাধারণ নোটিশ',
    labelEn: 'General Notice',
    bodyBn: '{institution}: প্রিয় {name}, ',
  },
];

export const SmsMessagingWorkspace: React.FC<SmsMessagingWorkspaceProps> = ({ onBack }) => {
  const {
    language,
    institution,
    students,
    staff,
    academicClasses,
    academicSections,
    smsConfig,
    updateSmsConfig,
  } = useAppStore();

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? toBengaliNumber(v) : String(v));

  const [targetGroup, setTargetGroup] = useState<'students' | 'staff' | 'custom'>('students');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [onlyAbsentToday, setOnlyAbsentToday] = useState<boolean>(false);
  const [staffFilter, setStaffFilter] = useState<'all' | 'teaching' | 'non_teaching'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<string[]>([]);
  const [customNumbersRaw, setCustomNumbersRaw] = useState('');

  const [selectedTemplate, setSelectedTemplate] = useState<string>('general_notice');
  const [messageBody, setMessageBody] = useState<string>(
    `${institution?.nameBn || institution?.name || 'বিদ্যাগৃহ'}: `
  );
  const [showGatewayConfig, setShowGatewayConfig] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const todayIso = new Date().toISOString().split('T')[0];
  const todayAttendance =
    useLiveQuery(() => db.studentAttendance.where('date').equals(todayIso).toArray(), [todayIso]) ||
    [];
  const messageLogs =
    useLiveQuery(() => db.messageQueue.orderBy('createdAt').reverse().limit(100).toArray(), []) ||
    [];

  const absentStudentIdSet = useMemo(() => {
    const set = new Set<string>();
    todayAttendance.forEach((a) => {
      if (a.status === 'absent') set.add(a.studentId);
    });
    return set;
  }, [todayAttendance]);

  const studentRecipients = useMemo<RecipientItem[]>(() => {
    return (students || [])
      .filter((s) => {
        if (!isActiveStudent(s)) return false;
        if (selectedClass !== 'all' && !isClassMatch(s, selectedClass, academicClasses)) {
          return false;
        }
        if (selectedSection !== 'all' && !isSectionMatch(s, selectedSection, academicSections)) {
          return false;
        }
        if (onlyAbsentToday && !absentStudentIdSet.has(s.id)) return false;
        const mobile = normalizeBdMobileNumber(
          s.guardianMobile || s.fatherMobile || s.motherMobile || s.mobile
        );
        if (!mobile) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            (s.nameBn || s.name).toLowerCase().includes(q) ||
            (s.studentId || '').toLowerCase().includes(q) ||
            (s.roll || '').includes(q) ||
            mobile.includes(q)
          );
        }
        return true;
      })
      .map((s) => {
        const clsObj = academicClasses.find((c) => c.id === s.classId);
        const clsName = clsObj ? clsObj.nameBn || clsObj.name : s.class;
        const mobile = normalizeBdMobileNumber(
          s.guardianMobile || s.fatherMobile || s.motherMobile || s.mobile
        );
        return {
          id: s.id,
          name: isBn ? s.nameBn || s.name : s.name,
          subLabel: `${clsName} • ${isBn ? 'রোল' : 'Roll'} ${fmt(s.roll || '-')}`,
          mobile,
          className: clsName,
          roll: s.roll,
          type: 'student',
        };
      });
  }, [
    students,
    selectedClass,
    selectedSection,
    onlyAbsentToday,
    absentStudentIdSet,
    searchQuery,
    academicClasses,
    academicSections,
    isBn,
  ]);

  const staffRecipients = useMemo<RecipientItem[]>(() => {
    return (staff || [])
      .filter((st) => {
        if (st.status && st.status !== 'active') return false;
        if (staffFilter !== 'all' && st.staffType !== staffFilter) return false;
        const mobile = normalizeBdMobileNumber(st.mobile || st.contact);
        if (!mobile) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            (st.nameBn || st.name).toLowerCase().includes(q) ||
            (st.designationBn || st.designation || '').toLowerCase().includes(q) ||
            mobile.includes(q)
          );
        }
        return true;
      })
      .map((st) => ({
        id: st.id,
        name: isBn ? st.nameBn || st.name : st.name,
        subLabel: isBn ? st.designationBn || st.designation : st.designation,
        mobile: normalizeBdMobileNumber(st.mobile || st.contact),
        type: 'staff',
      }));
  }, [staff, staffFilter, searchQuery, isBn]);

  const customRecipients = useMemo<RecipientItem[]>(() => {
    return customNumbersRaw
      .split(/[\n,;]+/)
      .map((n) => normalizeBdMobileNumber(n))
      .filter((n) => n.length >= 10)
      .map((num, idx) => ({
        id: `custom_${idx}_${num}`,
        name: num,
        subLabel: isBn ? 'কাস্টম নম্বর' : 'Custom Number',
        mobile: num,
        type: 'custom',
      }));
  }, [customNumbersRaw, isBn]);

  const visibleRecipients =
    targetGroup === 'students'
      ? studentRecipients
      : targetGroup === 'staff'
      ? staffRecipients
      : customRecipients;

  const selectedRecipients = useMemo(() => {
    if (targetGroup === 'custom') return customRecipients;
    const idSet = new Set(selectedRecipientIds);
    return visibleRecipients.filter((r) => idSet.has(r.id));
  }, [targetGroup, customRecipients, selectedRecipientIds, visibleRecipients]);

  const toggleRecipient = (id: string) => {
    setSelectedRecipientIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllVisible = () => {
    setSelectedRecipientIds(visibleRecipients.map((r) => r.id));
  };

  const clearSelection = () => {
    setSelectedRecipientIds([]);
  };

  const interpolateMessage = (template: string, recipient: RecipientItem): string => {
    const instName = institution?.nameBn || institution?.name || 'বিদ্যাগৃহ';
    return template
      .replace(/\{institution\}/g, instName)
      .replace(/\{name\}/g, recipient.name)
      .replace(/\{class\}/g, recipient.className || '')
      .replace(/\{roll\}/g, recipient.roll ? fmt(recipient.roll) : '')
      .replace(/\{date\}/g, fmt(todayIso));
  };

  const hasUnicode = Array.from(messageBody).some((ch) => ch.charCodeAt(0) > 127);
  const charsPerSegment = hasUnicode ? 70 : 160;
  const segmentCount = Math.max(1, Math.ceil(messageBody.length / charsPerSegment));

  const handleDispatchSms = async () => {
    if (!messageBody.trim()) {
      toast.error(isBn ? 'অনুগ্রহ করে বার্তা লিখুন।' : 'Please enter a message.');
      return;
    }
    if (selectedRecipients.length === 0) {
      toast.error(isBn ? 'কমপক্ষে একজন প্রাপক নির্বাচন করুন।' : 'Select at least one recipient.');
      return;
    }

    setIsSending(true);
    try {
      for (const r of selectedRecipients) {
        const finalMsg = interpolateMessage(messageBody.trim(), r);
        await enqueueMessage(r.id, r.mobile, finalMsg, selectedTemplate);
      }

      if (smsConfig?.enabled && smsConfig?.apiUrl?.trim()) {
        const res = await processMessageQueue(smsConfig);
        toast.success(
          isBn
            ? `এসএমএস প্রক্রিয়াকরণ সম্পন্ন: প্রেরিত ${fmt(res.sent)}, ব্যর্থ ${fmt(res.failed)}`
            : `SMS processed: ${res.sent} sent, ${res.failed} failed`
        );
      } else {
        toast.success(
          isBn
            ? `${fmt(selectedRecipients.length)}টি এসএমএস কিউতে সংরক্ষিত হয়েছে। গেটওয়ে চালু করলে অথবা নিচের মোবাইল এসএমএস/হোয়াটসঅ্যাপ বাটন দিয়ে পাঠাতে পারবেন।`
            : `${selectedRecipients.length} SMS queued locally. Configure an HTTP gateway or use Mobile SMS/WhatsApp below.`
        );
      }
    } catch (err: any) {
      toast.error(err?.message || (isBn ? 'এসএমএস পাঠাতে সমস্যা হয়েছে।' : 'Failed to send SMS.'));
    } finally {
      setIsSending(false);
    }
  };

  const handleLaunchDeviceSmsApp = () => {
    if (selectedRecipients.length === 0 || !messageBody.trim()) {
      toast.error(isBn ? 'প্রাপক ও বার্তা নির্বাচন করুন।' : 'Select recipients and write a message.');
      return;
    }
    const sampleResolved = interpolateMessage(messageBody.trim(), selectedRecipients[0]);
    const href = buildDeviceSmsLink(
      selectedRecipients.map((r) => r.mobile),
      sampleResolved
    );
    window.location.href = href;
  };

  const handleRetryQueue = async () => {
    if (!smsConfig?.enabled || !smsConfig?.apiUrl?.trim()) {
      toast.error(isBn ? 'প্রথমে এসএমএস গেটওয়ে সেটিংস চালু করুন।' : 'Enable SMS Gateway settings first.');
      setShowGatewayConfig(true);
      return;
    }
    setIsSending(true);
    try {
      const res = await processMessageQueue(smsConfig);
      toast.success(
        isBn
          ? `পুনরায় প্রেরণ: সফল ${fmt(res.sent)}, ব্যর্থ ${fmt(res.failed)}`
          : `Retried queue: ${res.sent} sent, ${res.failed} failed`
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleClearLogs = async () => {
    await db.messageQueue.clear();
    toast.success(isBn ? 'এসএমএস লগ পরিষ্কার করা হয়েছে।' : 'SMS log cleared.');
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-emerald-600" />
              <span>{isBn ? 'শিক্ষার্থী ও শিক্ষক এসএমএস বার্তা কেন্দ্র' : 'Student & Teacher SMS Center'}</span>
            </h1>
            <p className="text-xs text-slate-500">
              {isBn
                ? 'শিক্ষার্থী/অভিভাবক ও শিক্ষকদের বাল্ক এসএমএস, অনুপস্থিতি এলার্ট ও হোয়াটসঅ্যাপ বার্তা প্রেরণ'
                : 'Send bulk SMS, absence alerts, and direct messages to students, guardians, and teachers'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowGatewayConfig((v) => !v)}
          className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto ${
            smsConfig?.enabled
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>
            {smsConfig?.enabled
              ? isBn
                ? 'এসএমএস গেটওয়ে সক্রিয়'
                : 'Gateway Active'
              : isBn
              ? 'এসএমএস গেটওয়ে সেটিংস'
              : 'SMS Gateway Setup'}
          </span>
        </button>
      </div>

      {/* Collapsible SMS Gateway Config */}
      {showGatewayConfig && (
        <div className="bg-white rounded-2xl border border-indigo-200 p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-slate-900">
                {isBn ? 'HTTP বাল্ক এসএমএস গেটওয়ে কনফিগারেশন' : 'HTTP Bulk SMS Gateway Configuration'}
              </h2>
              <p className="text-[11px] text-slate-500">
                {isBn
                  ? 'বাংলাদেশের যেকোনো বাল্ক এসএমএস গেটওয়ে (BulkSMSBD, Alpha SMS, GreenWeb, SSL Wireless ইত্যাদি) এপিআই লিংক যুক্ত করুন।'
                  : 'Connect any Bangladeshi bulk SMS HTTP gateway endpoint, API key, and sender ID.'}
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(smsConfig?.enabled)}
                onChange={(e) => updateSmsConfig({ enabled: e.target.checked })}
                className="rounded border-slate-300 text-emerald-600"
              />
              <span>{isBn ? 'API গেটওয়ে সক্রিয় করুন' : 'Enable API Gateway'}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">API Endpoint URL</label>
              <input
                type="url"
                value={smsConfig?.apiUrl || ''}
                onChange={(e) => updateSmsConfig({ apiUrl: e.target.value })}
                placeholder="https://bulksmsbd.net/api/smsapi"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">HTTP Method</label>
              <select
                value={smsConfig?.httpMethod || 'POST'}
                onChange={(e) => updateSmsConfig({ httpMethod: e.target.value as 'GET' | 'POST' })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white text-xs"
              >
                <option value="POST">POST (JSON)</option>
                <option value="GET">GET (Query Params)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Sender ID</label>
              <input
                type="text"
                value={smsConfig?.senderId || ''}
                onChange={(e) => updateSmsConfig({ senderId: e.target.value })}
                placeholder="8809617..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">API Key / Token</label>
              <input
                type="password"
                value={smsConfig?.apiKey || ''}
                onChange={(e) => updateSmsConfig({ apiKey: e.target.value })}
                placeholder="API Key..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Number Param Key</label>
              <input
                type="text"
                value={smsConfig?.toParam || 'to'}
                onChange={(e) => updateSmsConfig({ toParam: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Message Param Key</label>
              <input
                type="text"
                value={smsConfig?.messageParam || 'message'}
                onChange={(e) => updateSmsConfig({ messageParam: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Recipient Selector */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setTargetGroup('students');
                setSelectedRecipientIds([]);
              }}
              className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                targetGroup === 'students'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>{isBn ? 'শিক্ষার্থী ও অভিভাবক' : 'Students'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTargetGroup('staff');
                setSelectedRecipientIds([]);
              }}
              className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                targetGroup === 'staff'
                  ? 'bg-white text-emerald-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>{isBn ? 'শিক্ষক ও কর্মচারী' : 'Teachers & Staff'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTargetGroup('custom')}
              className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                targetGroup === 'custom'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{isBn ? 'কাস্টম নম্বর' : 'Custom'}</span>
            </button>
          </div>

          {targetGroup === 'students' && (
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={selectedClass}
                  onChange={(e) => {
                    setSelectedClass(e.target.value);
                    setSelectedSection('all');
                  }}
                  className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-semibold bg-white"
                >
                  <option value="all">{isBn ? 'সকল শ্রেণি' : 'All Classes'}</option>
                  {academicClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {isBn ? c.nameBn || c.name : c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-semibold bg-white"
                >
                  <option value="all">{isBn ? 'সকল শাখা' : 'All Sections'}</option>
                  {academicSections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {isBn ? s.nameBn || s.name : s.name}
                    </option>
                  ))}
                </select>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-rose-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyAbsentToday}
                  onChange={(e) => setOnlyAbsentToday(e.target.checked)}
                  className="rounded border-rose-300 text-rose-600"
                />
                <span>
                  {isBn
                    ? `শুধু আজকের অনুপস্থিত শিক্ষার্থী (${fmt(absentStudentIdSet.size)} জন)`
                    : `Only Today's Absent Students (${absentStudentIdSet.size})`}
                </span>
              </label>
            </div>
          )}

          {targetGroup === 'staff' && (
            <div className="flex gap-2">
              {(['all', 'teaching', 'non_teaching'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStaffFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    staffFilter === f
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  {f === 'all'
                    ? isBn
                      ? 'সকল স্টাফ'
                      : 'All Staff'
                    : f === 'teaching'
                    ? isBn
                      ? 'শিক্ষক মণ্ডলী'
                      : 'Teachers'
                    : isBn
                    ? 'কর্মচারী'
                    : 'Non-Teaching'}
                </button>
              ))}
            </div>
          )}

          {targetGroup === 'custom' ? (
            <textarea
              rows={7}
              value={customNumbersRaw}
              onChange={(e) => setCustomNumbersRaw(e.target.value)}
              placeholder={
                isBn
                  ? 'প্রতি লাইনে বা কমা দিয়ে মোবাইল নম্বর লিখুন:\n01719565306, 017XXXXXXXX'
                  : 'Enter mobile numbers separated by commas or new lines'
              }
              className="w-full rounded-xl border border-slate-300 p-3 text-xs font-mono outline-none focus:ring-2 focus:ring-indigo-500"
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isBn ? 'নাম, রোল বা মোবাইল...' : 'Search name, roll, mobile...'}
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300"
                  />
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={selectAllVisible}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold hover:bg-indigo-100 cursor-pointer"
                  >
                    {isBn ? `সব (${fmt(visibleRecipients.length)})` : `All (${visibleRecipients.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold hover:bg-slate-200 cursor-pointer"
                  >
                    {isBn ? 'বাতিল' : 'Clear'}
                  </button>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl max-h-72 overflow-y-auto divide-y divide-slate-100">
                {visibleRecipients.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    {isBn ? 'মোবাইল নম্বরসহ কোনো প্রাপক পাওয়া যায়নি।' : 'No recipients with mobile numbers found.'}
                  </div>
                ) : (
                  visibleRecipients.map((r) => {
                    const checked = selectedRecipientIds.includes(r.id);
                    const waUrl = getWhatsAppUrl(r.mobile, interpolateMessage(messageBody, r));
                    return (
                      <div
                        key={r.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 text-xs ${
                          checked ? 'bg-indigo-50/50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRecipient(r.id)}
                            className="rounded border-slate-300 text-indigo-600 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{r.name}</div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {r.subLabel} • <span className="font-mono">{r.mobile}</span>
                            </div>
                          </div>
                        </label>
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2 py-1 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold hover:bg-emerald-100 shrink-0"
                          >
                            WhatsApp
                          </a>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>

        {/* Right: Composer */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isBn ? 'দ্রুত টেমপ্লেট নির্বাচন করুন' : 'Quick Message Template'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SMS_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setSelectedTemplate(tpl.id);
                      setMessageBody(tpl.bodyBn);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                      selectedTemplate === tpl.id
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {isBn ? tpl.labelBn : tpl.labelEn}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">
                  {isBn ? 'বার্তার বিষয়বস্তু' : 'Message Content'}
                </label>
                <span className="text-[11px] font-mono text-slate-500">
                  {fmt(messageBody.length)} {isBn ? 'অক্ষর' : 'chars'} • {fmt(segmentCount)} SMS
                </span>
              </div>
              <textarea
                rows={6}
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                placeholder={isBn ? 'এখানে এসএমএস লিখুন...' : 'Type your SMS here...'}
                className="w-full rounded-xl border border-slate-300 p-3 text-xs leading-relaxed outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                {isBn
                  ? 'ভেরিয়েবল: {name}, {class}, {roll}, {date}, {institution}'
                  : 'Variables: {name}, {class}, {roll}, {date}, {institution}'}
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-700">
              {isBn
                ? `নির্বাচিত প্রাপক: ${fmt(selectedRecipients.length)} জন`
                : `Selected: ${selectedRecipients.length}`}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleLaunchDeviceSmsApp}
                disabled={selectedRecipients.length === 0 || !messageBody.trim()}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{isBn ? 'ফোন SMS অ্যাপ' : 'Phone SMS App'}</span>
              </button>
              <button
                type="button"
                disabled={isSending || selectedRecipients.length === 0 || !messageBody.trim()}
                onClick={handleDispatchSms}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {isSending
                    ? isBn
                      ? 'প্রেরণ হচ্ছে...'
                      : 'Sending...'
                    : smsConfig?.enabled
                    ? isBn
                      ? 'SMS পাঠান'
                      : 'Send SMS'
                    : isBn
                    ? 'SMS কিউতে যুক্ত করুন'
                    : 'Queue SMS'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Recent SMS Queue & Delivery History */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-800">
            {isBn
              ? `এসএমএস কিউ ও ডেলিভারি ইতিহাস (${fmt(messageLogs.length)}টি)`
              : `SMS Queue & History (${messageLogs.length})`}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRetryQueue}
              disabled={isSending}
              className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSending ? 'animate-spin' : ''}`} />
              <span>{isBn ? 'কিউ পাঠান' : 'Process Queue'}</span>
            </button>
            {messageLogs.length > 0 && (
              <button
                type="button"
                onClick={handleClearLogs}
                className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-100 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isBn ? 'মুছুন' : 'Clear'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2 text-left">{isBn ? 'নম্বর' : 'Mobile'}</th>
                <th className="px-4 py-2 text-left">{isBn ? 'বার্তা' : 'Message'}</th>
                <th className="px-4 py-2 text-center">{isBn ? 'অবস্থা' : 'Status'}</th>
                <th className="px-4 py-2 text-left">{isBn ? 'সময়' : 'Time'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {messageLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                    {isBn ? 'এখনো কোনো এসএমএস ইতিহাস নেই।' : 'No SMS history yet.'}
                  </td>
                </tr>
              ) : (
                messageLogs.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2 font-mono font-semibold text-slate-800 whitespace-nowrap">
                      {m.contactNumber}
                    </td>
                    <td className="px-4 py-2 text-slate-700 max-w-md truncate">{m.messageText}</td>
                    <td className="px-4 py-2 text-center whitespace-nowrap">
                      {m.status === 'provider-accepted' || m.status === 'delivered' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          {isBn ? 'প্রেরিত' : 'Sent'}
                        </span>
                      ) : m.status === 'failed' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold">
                          <XCircle className="w-3 h-3" />
                          {isBn ? 'ব্যর্থ' : 'Failed'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                          <Clock className="w-3 h-3" />
                          {isBn ? 'কিউতে আছে' : 'Queued'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(m.createdAt).toLocaleString(isBn ? 'bn-BD' : 'en-US')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
