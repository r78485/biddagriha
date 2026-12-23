import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { inferRoleFromDesignation } from '../../data/accessControlDefaults';
import {
  buildDeviceSmsLink,
  enqueueMessage,
  normalizeBdMobileNumber,
  processMessageQueue,
} from '../../services/messagingAdapter';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { StaffMember, User } from '../../types';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { getWhatsAppUrl } from '../../utils/whatsapp';
import { toast } from '../../utils/toast';

interface GeneratedCredential {
  staffId: string;
  username: string;
  password: string;
  generatedAt: string;
}

interface TeacherLoginManagerTabProps {
  focusedStaffId?: string | null;
}

function generateAutoUsername(member: StaffMember, existingUsers: User[]): string {
  const candidates: string[] = [];
  const rawCustom = (member.customStaffId || '').trim().replace(/[^a-zA-Z0-9._-]/g, '');
  const rawPds = (member.pdsId || '').trim().replace(/[^a-zA-Z0-9._-]/g, '');
  const asciiName = (member.name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8);

  if (rawCustom) candidates.push(rawCustom);
  if (rawPds) candidates.push(rawPds);
  if (asciiName) candidates.push(`${asciiName}${String(Math.floor(100 + Math.random() * 899))}`);

  const takenByOther = (uname: string) =>
    existingUsers.some(
      (u) => u.username.toLowerCase() === uname.toLowerCase() && u.staffId !== member.id
    );

  for (const cand of candidates) {
    if (cand.length >= 3 && !takenByOther(cand)) {
      return cand;
    }
  }

  let suffix = 101;
  while (takenByOther(`teacher${suffix}`)) {
    suffix += 1;
  }
  return `teacher${suffix}`;
}

function generateReadableStrongPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const digits = '23456789';
  let body = '';
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(8);
    window.crypto.getRandomValues(arr);
    for (let i = 0; i < 6; i += 1) {
      body += chars[arr[i] % chars.length];
    }
    body += digits[arr[6] % digits.length];
    body += digits[arr[7] % digits.length];
  } else {
    for (let i = 0; i < 8; i += 1) {
      body += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  // Always >= 11 chars to satisfy MIN_PASSWORD_LENGTH (10)
  return `Bg@${body}`;
}

export const TeacherLoginManagerTab: React.FC<TeacherLoginManagerTabProps> = ({
  focusedStaffId,
}) => {
  const { language, staff, institution, smsConfig } = useAppStore();
  const { users, upsertStaffLoginAccount } = useAuthStore();
  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? toBengaliNumber(v) : String(v));

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'teaching' | 'no_login'>('teaching');
  // Session-only generated plaintext credentials (never persisted in plaintext!)
  const [sessionCreds, setSessionCreds] = useState<Record<string, GeneratedCredential>>({});
  const [customUsernameMap, setCustomUsernameMap] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const staffList = useMemo(() => staff || [], [staff]);

  const userByStaffId = useMemo(() => {
    const map = new Map<string, User>();
    (users || []).forEach((u) => {
      if (u.staffId) map.set(u.staffId, u);
    });
    return map;
  }, [users]);

  const filteredStaff = useMemo(() => {
    return staffList
      .filter((m) => {
        if (m.status === 'retired') return false;
        if (filterMode === 'teaching' && m.staffType !== 'teaching') return false;
        if (filterMode === 'no_login' && userByStaffId.has(m.id)) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            (m.nameBn || m.name).toLowerCase().includes(q) ||
            (m.customStaffId || '').toLowerCase().includes(q) ||
            (m.mobile || m.contact || '').includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (focusedStaffId && a.id === focusedStaffId) return -1;
        if (focusedStaffId && b.id === focusedStaffId) return 1;
        return 0;
      });
  }, [staffList, filterMode, searchQuery, userByStaffId, focusedStaffId]);

  const buildCredentialMessage = (member: StaffMember, cred: GeneratedCredential): string => {
    const instName = institution?.nameBn || institution?.name || 'বিদ্যাগৃহ';
    const portalUrl =
      typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:3000';
    return [
      `আসসালামু আলাইকুম, ${member.nameBn || member.name}।`,
      `${instName}-এর শিক্ষক প্যানেলে লগইন তথ্য:`,
      `লিংক: ${portalUrl}`,
      `ইউজার আইডি: ${cred.username}`,
      `পাসওয়ার্ড: ${cred.password}`,
      `অনুগ্রহ করে লগইন করে প্রোফাইল, রুটিন, সিলেবাস, নম্বর এন্ট্রি ও ১ম পিরিয়ড হাজিরা সম্পন্ন করুন।`,
    ].join('\n');
  };

  const handleGenerateForMember = async (member: StaffMember) => {
    const existing = userByStaffId.get(member.id);
    const username =
      (customUsernameMap[member.id] || '').trim() ||
      existing?.username ||
      generateAutoUsername(member, users);
    const password = generateReadableStrongPassword();
    const role =
      existing?.role ||
      inferRoleFromDesignation(
        member.designationBn || member.designation,
        member.staffType === 'teaching'
      );

    setIsBusy(true);
    try {
      const res = await upsertStaffLoginAccount({
        staffId: member.id,
        name: member.name,
        nameBn: member.nameBn,
        username,
        password,
        role,
        designationId: member.designationId,
        designationName: member.designationBn || member.designation,
      });

      if (!res.success) {
        toast.error(res.message || (isBn ? 'লগইন তৈরি ব্যর্থ হয়েছে।' : 'Failed to create login.'));
        return;
      }

      setSessionCreds((prev) => ({
        ...prev,
        [member.id]: {
          staffId: member.id,
          username: res.username,
          password,
          generatedAt: new Date().toISOString(),
        },
      }));
      toast.success(
        isBn
          ? `${member.nameBn || member.name}-এর লগইন আইডি ও পাসওয়ার্ড তৈরি হয়েছে!`
          : `Login credentials generated for ${member.name}!`
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleBulkGenerateMissingTeachers = async () => {
    const targets = staffList.filter(
      (m) => m.staffType === 'teaching' && m.status !== 'retired' && !userByStaffId.has(m.id)
    );
    if (targets.length === 0) {
      toast.success(
        isBn
          ? 'সকল সক্রিয় শিক্ষকের লগইন অ্যাকাউন্ট আগে থেকেই তৈরি আছে!'
          : 'All active teachers already have login accounts.'
      );
      return;
    }

    setIsBusy(true);
    let createdCount = 0;
    try {
      const generatedBatch: Record<string, GeneratedCredential> = {};
      for (const member of targets) {
        const currentUsers = useAuthStore.getState().users;
        const username = generateAutoUsername(member, currentUsers);
        const password = generateReadableStrongPassword();
        const role = inferRoleFromDesignation(member.designationBn || member.designation, true);
        const res = await upsertStaffLoginAccount({
          staffId: member.id,
          name: member.name,
          nameBn: member.nameBn,
          username,
          password,
          role,
          designationId: member.designationId,
          designationName: member.designationBn || member.designation,
        });
        if (res.success) {
          createdCount += 1;
          generatedBatch[member.id] = {
            staffId: member.id,
            username: res.username,
            password,
            generatedAt: new Date().toISOString(),
          };
        }
      }
      setSessionCreds((prev) => ({ ...prev, ...generatedBatch }));
      toast.success(
        isBn
          ? `${fmt(createdCount)} জন শিক্ষকের জন্য অটো লগইন আইডি ও পাসওয়ার্ড তৈরি সম্পন্ন!`
          : `Generated login credentials for ${createdCount} teachers!`
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleSendCredentialSms = async (member: StaffMember, cred: GeneratedCredential) => {
    const mobile = normalizeBdMobileNumber(member.mobile || member.contact);
    if (!mobile) {
      toast.error(
        isBn
          ? `${member.nameBn || member.name}-এর মোবাইল নম্বর প্রোফাইলে যুক্ত নেই।`
          : 'Teacher mobile number is not configured.'
      );
      return;
    }

    const msg = buildCredentialMessage(member, cred);
    setIsBusy(true);
    try {
      await enqueueMessage(member.id, mobile, msg, 'teacher_login_credentials');
      if (smsConfig?.enabled && smsConfig?.apiUrl?.trim()) {
        const res = await processMessageQueue(smsConfig);
        if (res.sent > 0) {
          toast.success(
            isBn
              ? `${member.nameBn || member.name} (${mobile})-এ আইডি ও পাসওয়ার্ড SMS পাঠানো হয়েছে!`
              : `Credentials sent via SMS to ${mobile}!`
          );
        } else {
          toast.error(
            isBn
              ? 'SMS গেটওয়ে থেকে পাঠানো যায়নি — কিউতে সংরক্ষিত আছে; ফোন SMS বা WhatsApp ব্যবহার করুন।'
              : 'SMS Gateway failed — queued locally; use Phone SMS or WhatsApp.'
          );
        }
      } else {
        toast.success(
          isBn
            ? `${mobile}-এর জন্য SMS কিউতে যুক্ত হয়েছে। সরাসরি পাঠাতে ফোন SMS বা WhatsApp বাটন চাপুন অথবা সিস্টেম অ্যাডমিনে SMS গেটওয়ে চালু করুন।`
            : `SMS queued for ${mobile}. Use Phone SMS or WhatsApp button, or configure SMS Gateway.`
        );
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleBulkSendGeneratedSms = async () => {
    const entries = Object.values(sessionCreds)
      .map((cred) => ({
        cred,
        member: staffList.find((s) => s.id === cred.staffId),
      }))
      .filter((item): item is { cred: GeneratedCredential; member: StaffMember } => {
        if (!item.member) return false;
        return Boolean(normalizeBdMobileNumber(item.member.mobile || item.member.contact));
      });

    if (entries.length === 0) {
      toast.error(
        isBn
          ? 'মোবাইল নম্বরসহ কোনো সদ্য-তৈরি লগইন পাওয়া যায়নি।'
          : 'No newly generated credentials with mobile numbers.'
      );
      return;
    }

    setIsBusy(true);
    try {
      for (const { member, cred } of entries) {
        const mobile = normalizeBdMobileNumber(member.mobile || member.contact);
        await enqueueMessage(
          member.id,
          mobile,
          buildCredentialMessage(member, cred),
          'teacher_login_credentials'
        );
      }
      if (smsConfig?.enabled && smsConfig?.apiUrl?.trim()) {
        const res = await processMessageQueue(smsConfig);
        toast.success(
          isBn
            ? `বাল্ক লগইন SMS: প্রেরিত ${fmt(res.sent)}, ব্যর্থ ${fmt(res.failed)}`
            : `Bulk credential SMS: ${res.sent} sent, ${res.failed} failed`
        );
      } else {
        toast.success(
          isBn
            ? `${fmt(entries.length)} জন শিক্ষকের লগইন SMS কিউতে সংরক্ষিত হয়েছে।`
            : `Queued ${entries.length} teacher login SMS messages.`
        );
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyCred = (member: StaffMember, cred: GeneratedCredential) => {
    try {
      navigator.clipboard.writeText(buildCredentialMessage(member, cred));
      setCopiedId(member.id);
      setTimeout(() => setCopiedId(null), 2000);
      toast.success(isBn ? 'আইডি ও পাসওয়ার্ড কপি হয়েছে!' : 'Copied to clipboard!');
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Action Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-indigo-600" />
            <span>
              {isBn
                ? 'শিক্ষকদের অটো লগইন আইডি-পাসওয়ার্ড তৈরি ও মোবাইলে প্রেরণ'
                : 'Teacher Auto-Login Generator & Mobile Dispatch'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isBn
              ? 'প্রত্যেক শিক্ষকের জন্য স্বয়ংক্রিয় ইউজার আইডি ও নিরাপদ পাসওয়ার্ড তৈরি করে সরাসরি মোবাইল SMS বা হোয়াটসঅ্যাপে পাঠান।'
              : 'Auto-generate secure teacher login IDs and passwords and send directly to their mobile via SMS or WhatsApp.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={handleBulkGenerateMissingTeachers}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {isBn
                ? 'সকল শিক্ষকের অটো লগইন তৈরি'
                : 'Auto-Create All Teacher Logins'}
            </span>
          </button>

          {Object.keys(sessionCreds).length > 0 && (
            <button
              type="button"
              disabled={isBusy}
              onClick={handleBulkSendGeneratedSms}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {isBn
                  ? `সবাইকে SMS পাঠান (${fmt(Object.keys(sessionCreds).length)})`
                  : `Send All via SMS (${Object.keys(sessionCreds).length})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'teaching', label: isBn ? 'শিক্ষক মণ্ডলী' : 'Teachers' },
            { id: 'all', label: isBn ? 'সকল স্টাফ' : 'All Staff' },
            { id: 'no_login', label: isBn ? 'লগইন তৈরি হয়নি' : 'Without Login' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                filterMode === f.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isBn ? 'নাম, আইডি বা মোবাইল...' : 'Name, ID or mobile...'}
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300"
          />
        </div>
      </div>

      {/* Staff Credential Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filteredStaff.length === 0 ? (
          <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-400">
            {isBn ? 'কোনো শিক্ষক/কর্মচারী পাওয়া যায়নি।' : 'No matching staff found.'}
          </div>
        ) : (
          filteredStaff.map((member) => {
            const linkedUser = userByStaffId.get(member.id);
            const cred = sessionCreds[member.id];
            const mobile = normalizeBdMobileNumber(member.mobile || member.contact);
            const isFocused = focusedStaffId === member.id;
            const waUrl =
              cred && mobile ? getWhatsAppUrl(mobile, buildCredentialMessage(member, cred)) : null;

            return (
              <div
                key={member.id}
                className={`bg-white rounded-2xl border p-4 space-y-3 transition-all ${
                  isFocused
                    ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {member.nameBn || member.name}
                      </h3>
                      {linkedUser ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                          <ShieldCheck className="w-3 h-3" />
                          {isBn ? 'লগইন সক্রিয়' : 'Active Login'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                          {isBn ? 'লগইন নেই' : 'No Login'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {member.designationBn || member.designation}
                      {member.subject ? ` • ${member.subject}` : ''}
                    </p>
                    <div className="text-[11px] text-slate-500 font-mono mt-1 flex flex-wrap gap-2">
                      <span>ID: {member.customStaffId || member.id}</span>
                      {mobile && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <Phone className="w-3 h-3" />
                          {mobile}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Username input & Generate/Reset Button */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={
                      customUsernameMap[member.id] ??
                      cred?.username ??
                      linkedUser?.username ??
                      member.customStaffId ??
                      ''
                    }
                    onChange={(e) =>
                      setCustomUsernameMap((prev) => ({
                        ...prev,
                        [member.id]: e.target.value,
                      }))
                    }
                    placeholder={isBn ? 'ইউজার আইডি' : 'Username'}
                    className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleGenerateForMember(member)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {linkedUser
                        ? isBn
                          ? 'পাসওয়ার্ড রিসেট ও তৈরি'
                          : 'Reset Password'
                        : isBn
                        ? 'অটো আইডি-পাসওয়ার্ড তৈরি'
                        : 'Auto-Generate Login'}
                    </span>
                  </button>
                </div>

                {/* Newly Generated Credential Box + Send Buttons */}
                {cred && (
                  <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5 font-mono">
                        <div>
                          <span className="text-slate-500">User ID:</span>{' '}
                          <strong className="text-indigo-900">{cred.username}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Password:</span>{' '}
                          <strong className="text-rose-700">{cred.password}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyCred(member, cred)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === member.id ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedId === member.id ? (isBn ? 'কপি' : 'Copied') : (isBn ? 'কপি' : 'Copy')}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1 border-t border-indigo-200/70">
                      <button
                        type="button"
                        disabled={!mobile || isBusy}
                        onClick={() => handleSendCredentialSms(member, cred)}
                        className="flex-1 min-w-[110px] px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3 h-3" />
                        <span>{isBn ? 'SMS পাঠান' : 'Send SMS'}</span>
                      </button>
                      {mobile && (
                        <a
                          href={buildDeviceSmsLink([mobile], buildCredentialMessage(member, cred))}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <Smartphone className="w-3 h-3" />
                          <span>{isBn ? 'ফোন SMS' : 'Phone SMS'}</span>
                        </a>
                      )}
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {!cred && linkedUser && (
                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      {isBn
                        ? `ইউজারনেম "${linkedUser.username}" সংযুক্ত আছে। মোবাইলে পাঠাতে নতুন পাসওয়ার্ড রিসেট করুন।`
                        : `Linked username "${linkedUser.username}". Click Reset Password to generate & send.`}
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
