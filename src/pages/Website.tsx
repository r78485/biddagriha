import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Globe,
  FileText,
  Palette,
  Search,
  Eye,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  RotateCcw,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Download,
  ExternalLink,
  Monitor,
  Tablet,
  Smartphone,
  Loader2,
  Lock,
  Image as ImageIcon,
  Award,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { hasRolePermission } from '../security/permissions';
import { recordAuditEvent } from '../security/auditLog';
import { db } from '../db/database';
import { CcaClub, CcaEventCalendar } from '../types/cca';
import { FeeHead } from '../types/finance';
import { Holiday } from '../types/staffHr';
import {
  WebsiteAchievementItem,
  WebsiteGalleryItem,
  WebsiteNotice,
  WebsitePageKey,
} from '../types/website';
import {
  createDefaultWebsiteConfig,
  projectPublicWebsiteBundle,
  verifyNoPrivateDataLeakage,
  WEBSITE_PAGE_LABELS_BN,
} from '../services/websitePublicProjector';
import {
  buildStaticWebsiteArtifacts,
  createStaticSiteZipBlob,
} from '../services/websiteStaticBuilder';
import {
  deployStaticFilesToGithub,
  verifyGithubRepositoryAccess,
} from '../services/websiteGithubDeployer';
import { PublicWebsiteRenderer } from '../components/website/PublicWebsiteRenderer';
import { ModulePageHeader } from '../components/common/ModulePageHeader';
import { compressImageBase64 } from '../utils/imageUtils';
import { toast } from 'react-hot-toast';

type WebsiteTab = 'overview' | 'content' | 'appearance' | 'seo' | 'preview' | 'deploy';
type ContentSubTab = 'narratives' | 'notices' | 'gallery' | 'achievements' | 'visibility';

const HOME_SECTION_LABELS_BN: Record<string, string> = {
  notice_ticker: 'নোটিশ টিকার',
  hero: 'প্রধান ব্যানার (Hero)',
  stats: 'প্রাতিষ্ঠানিক পরিসংখ্যান',
  messages: 'প্রধান শিক্ষক ও সভাপতির বাণী',
  notices_preview: 'সাম্প্রতিক নোটিশ',
  teachers_preview: 'শিক্ষক মণ্ডলী',
  activities_preview: 'সহ-পাঠক্রমিক ক্লাব',
  achievements_preview: 'উল্লেখযোগ্য অর্জন',
  gallery_preview: 'ফটো গ্যালারি',
  contact_banner: 'যোগাযোগ তথ্য',
};

const COLOR_PRESETS = [
  { name: 'প্রাতিষ্ঠানিক টিল', primary: '#0f4c5c', accent: '#047857' },
  { name: 'একাডেমিক নেভি', primary: '#1e3a5f', accent: '#0f766e' },
  { name: 'ক্লাসিক এমারেল্ড', primary: '#065f46', accent: '#b45309' },
  { name: 'স্লেট গ্রাফাইট', primary: '#1e293b', accent: '#2563eb' },
];

export const Website: React.FC = () => {
  const {
    institution,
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
    classRoutineConfig,
    classRoutines,
    examResults,
    gradingRules,
    websiteConfig: rawWebsiteConfig,
    updateWebsiteConfig,
    publishWebsiteSnapshot,
    unpublishWebsite,
    rollbackWebsiteSnapshot,
  } = useAppStore();

  const { currentUser, activeRole } = useAuthStore();
  const websiteConfig = rawWebsiteConfig || createDefaultWebsiteConfig();

  const canPublish = useMemo(
    () => hasRolePermission(activeRole, 'website:publish', currentUser?.allowedModules),
    [activeRole, currentUser?.allowedModules]
  );
  const canDeploy = useMemo(
    () => hasRolePermission(activeRole, 'website:deploy', currentUser?.allowedModules),
    [activeRole, currentUser?.allowedModules]
  );

  const [activeTab, setActiveTab] = useState<WebsiteTab>('overview');
  const [contentSubTab, setContentSubTab] = useState<ContentSubTab>('narratives');
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  // Authoritative Dexie collections (Holidays, CCA Clubs/Events, Fee Heads)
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

  // Notice composer state
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<WebsiteNotice['category']>('general');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeDate, setNoticeDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [noticePinned, setNoticePinned] = useState(false);

  // Gallery composer state
  const [galleryTitle, setGalleryTitle] = useState('');
  const [galleryCategory, setGalleryCategory] = useState<WebsiteGalleryItem['category']>('campus');
  const [galleryCaption, setGalleryCaption] = useState('');
  const [galleryImageUrl, setGalleryImageUrl] = useState('');
  const [galleryConsent, setGalleryConsent] = useState(false);

  // Achievement composer state
  const [achTitle, setAchTitle] = useState('');
  const [achYear, setAchYear] = useState(() => String(new Date().getFullYear()));
  const [achCategory, setAchCategory] = useState<WebsiteAchievementItem['category']>('academic');
  const [achDesc, setAchDesc] = useState('');

  // Mode A GitHub session-only PAT (NEVER persisted in store or DB!)
  const [githubToken, setGithubToken] = useState('');
  const [isVerifyingGithub, setIsVerifyingGithub] = useState(false);
  const [isDeployingGithub, setIsDeployingGithub] = useState(false);
  const [githubVerifyMsg, setGithubVerifyMsg] = useState<string | null>(null);

  // Live strictly-allowlisted Public Website Bundle projected from authoritative ERP sources
  const liveBundle = useMemo(
    () =>
      projectPublicWebsiteBundle({
        institution,
        websiteConfig,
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
        classRoutineConfig,
        classRoutines,
        examResults,
        gradingRules,
        holidays,
        ccaClubs,
        ccaEventsCalendar: ccaEvents,
        feeHeads,
      }),
    [
      institution,
      websiteConfig,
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
      classRoutineConfig,
      classRoutines,
      examResults,
      gradingRules,
      holidays,
      ccaClubs,
      ccaEvents,
      feeHeads,
    ]
  );

  const privacyScan = useMemo(() => verifyNoPrivateDataLeakage(liveBundle), [liveBundle]);

  const isOutdated =
    websiteConfig.publicationStatus === 'published' &&
    Boolean(websiteConfig.lastPublishedHash) &&
    websiteConfig.lastPublishedHash !== liveBundle.contentHash;

  const staticPreviewArtifact = useMemo(() => {
    if (!privacyScan.safe) return null;
    try {
      return buildStaticWebsiteArtifacts(liveBundle);
    } catch {
      return null;
    }
  }, [liveBundle, privacyScan.safe]);

  // Publish approved public bundle
  const handlePublish = async () => {
    if (!canPublish) {
      toast.error('ওয়েবসাইট প্রকাশনার অনুমতি (website:publish) আপনার অ্যাকাউন্টে নেই।');
      return;
    }
    if (!privacyScan.safe) {
      toast.error(`প্রাইভেসি যাচাই ব্যর্থ: ${privacyScan.violations[0]}`);
      return;
    }
    const snap = publishWebsiteSnapshot(liveBundle, currentUser?.name || 'Admin');

    // Best-effort sync of sanitized public snapshot to Mode B server if online
    try {
      await fetch('/api/website/public-snapshot', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'BiddalokApp',
        },
        body: JSON.stringify(liveBundle),
      });
    } catch {
      // Offline or standalone browser mode — local snapshot is already saved
    }

    recordAuditEvent({
      eventType: 'WEBSITE_PUBLISHED',
      userId: currentUser?.id,
      username: currentUser?.username,
      role: activeRole || undefined,
      action: 'PUBLISH_PUBLIC_WEBSITE',
      status: 'SUCCESS',
      details: {
        snapshotId: snap.id,
        version: snap.version,
        contentHash: snap.contentHash,
      },
    });
    toast.success(`ওয়েবসাইট সংস্করণ v${snap.version} সফলভাবে প্রকাশিত হয়েছে।`);
  };

  const handleUnpublish = () => {
    if (!canPublish) return;
    unpublishWebsite();
    recordAuditEvent({
      eventType: 'WEBSITE_PUBLISHED',
      userId: currentUser?.id,
      username: currentUser?.username,
      role: activeRole || undefined,
      action: 'UNPUBLISH_PUBLIC_WEBSITE',
      status: 'SUCCESS',
    });
    toast.success('ওয়েবসাইট অপ্রকাশিত করা হয়েছে।');
  };

  const handleAddNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) {
      toast.error('নোটিশের শিরোনাম ও বিবরণ আবশ্যক।');
      return;
    }
    const now = new Date().toISOString();
    const item: WebsiteNotice = {
      id: `wnot_${Date.now()}`,
      titleBn: noticeTitle.trim(),
      category: noticeCategory,
      bodyBn: noticeBody.trim(),
      publishDate: noticeDate || now.slice(0, 10),
      pinned: noticePinned,
      status: 'published',
      createdAt: now,
      updatedAt: now,
    };
    updateWebsiteConfig((prev) => ({
      ...prev,
      notices: [item, ...(prev.notices || [])],
    }));
    setNoticeTitle('');
    setNoticeBody('');
    setNoticePinned(false);
    toast.success('নোটিশ যুক্ত হয়েছে।');
  };

  const handleGalleryFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageBase64(file, 960, 0.78);
      setGalleryImageUrl(compressed);
    } catch {
      toast.error('ছবি প্রসেস করতে সমস্যা হয়েছে।');
    }
  };

  const handleAddGalleryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!galleryTitle.trim() || !galleryImageUrl) {
      toast.error('ছবির শিরোনাম ও ফাইল আবশ্যক।');
      return;
    }
    if (!galleryConsent) {
      toast.error('পাবলিক গ্যালারিতে প্রকাশের আগে সম্মতি নিশ্চিতকরণ টিক দিন।');
      return;
    }
    const item: WebsiteGalleryItem = {
      id: `wgal_${Date.now()}`,
      titleBn: galleryTitle.trim(),
      category: galleryCategory,
      captionBn: galleryCaption.trim() || undefined,
      date: new Date().toISOString().slice(0, 10),
      imageUrl: galleryImageUrl,
      consentConfirmed: true,
      status: 'published',
      createdAt: new Date().toISOString(),
    };
    updateWebsiteConfig((prev) => ({
      ...prev,
      gallery: [item, ...(prev.gallery || [])],
    }));
    setGalleryTitle('');
    setGalleryCaption('');
    setGalleryImageUrl('');
    setGalleryConsent(false);
    toast.success('গ্যালারিতে ছবি যুক্ত হয়েছে।');
  };

  const handleAddAchievement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!achTitle.trim() || !achDesc.trim()) {
      toast.error('অর্জনের শিরোনাম ও বিবরণ আবশ্যক।');
      return;
    }
    const item: WebsiteAchievementItem = {
      id: `wach_${Date.now()}`,
      titleBn: achTitle.trim(),
      year: achYear.trim() || String(new Date().getFullYear()),
      category: achCategory,
      descriptionBn: achDesc.trim(),
      status: 'published',
      createdAt: new Date().toISOString(),
    };
    updateWebsiteConfig((prev) => ({
      ...prev,
      achievements: [item, ...(prev.achievements || [])],
    }));
    setAchTitle('');
    setAchDesc('');
    toast.success('অর্জন যুক্ত হয়েছে।');
  };

  const handleDownloadStaticZip = () => {
    try {
      const artifact = buildStaticWebsiteArtifacts(liveBundle);
      const blob = createStaticSiteZipBlob(artifact.files);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const slug = (institution.eiin || 'biddalok-site').replace(/[^a-zA-Z0-9_-]/g, '');
      a.download = `biddalok-static-website-${slug}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`স্ট্যাটিক সাইট ZIP তৈরি হয়েছে (${Object.keys(artifact.files).length}টি ফাইল)।`);
    } catch (err: any) {
      toast.error(err?.message || 'স্ট্যাটিক সাইট তৈরি ব্যর্থ হয়েছে।');
    }
  };

  const handleVerifyGithub = async () => {
    setIsVerifyingGithub(true);
    setGithubVerifyMsg(null);
    try {
      const info = await verifyGithubRepositoryAccess({
        owner: websiteConfig.githubDeploy.repoOwner,
        repo: websiteConfig.githubDeploy.repoName,
        branch: websiteConfig.githubDeploy.branch || 'main',
        token: githubToken,
      });
      setGithubVerifyMsg(
        `সংযোগ সফল: ${info.fullName} (ডিফল্ট ব্রাঞ্চ: ${info.defaultBranch}, Push অনুমতি: ${
          info.pushPermission ? 'আছে' : 'নেই'
        })`
      );
      toast.success('গিটহাব রিপোজিটরি সংযোগ যাচাই হয়েছে।');
    } catch (err: any) {
      setGithubVerifyMsg(err?.message || 'যাচাই ব্যর্থ হয়েছে।');
      toast.error(err?.message || 'গিটহাব যাচাই ব্যর্থ হয়েছে।');
    } finally {
      setIsVerifyingGithub(false);
    }
  };

  const handleDeployToGithub = async () => {
    if (!canDeploy) {
      toast.error('ডিপ্লয়মেন্টের অনুমতি (website:deploy) আপনার অ্যাকাউন্টে নেই।');
      return;
    }
    setIsDeployingGithub(true);
    try {
      const artifact = buildStaticWebsiteArtifacts(liveBundle, githubToken ? [githubToken] : []);
      const res = await deployStaticFilesToGithub({
        owner: websiteConfig.githubDeploy.repoOwner,
        repo: websiteConfig.githubDeploy.repoName,
        branch: websiteConfig.githubDeploy.branch || 'main',
        token: githubToken,
        files: artifact.files,
        commitMessage: `chore(website): publish verified static bundle (${artifact.contentHash})`,
      });
      const now = new Date().toISOString();
      updateWebsiteConfig((prev) => ({
        ...prev,
        githubDeploy: {
          ...prev.githubDeploy,
          lastDeployedAt: now,
          lastCommitSha: res.commitSha,
          lastCommitUrl: res.commitUrl,
          lastDeployedHash: artifact.contentHash,
        },
      }));
      recordAuditEvent({
        eventType: 'WEBSITE_DEPLOYED',
        userId: currentUser?.id,
        username: currentUser?.username,
        role: activeRole || undefined,
        action: 'DEPLOY_STATIC_GITHUB',
        status: 'SUCCESS',
        details: {
          commitSha: res.commitSha,
          changedFilesCount: res.changedFilesCount,
          skippedFilesCount: res.skippedFilesCount,
        },
      });
      toast.success(
        res.changedFilesCount === 0
          ? 'কোনো পরিবর্তন পাওয়া যায়নি; সাইটটি ইতিমধ্যে হালনাগাদ রয়েছে।'
          : `গিটহাবে সফলভাবে ডিপ্লয় হয়েছে (${res.changedFilesCount}টি ফাইল আপডেট)।`
      );
    } catch (err: any) {
      toast.error(err?.message || 'গিটহাব ডিপ্লয়মেন্ট ব্যর্থ হয়েছে।');
    } finally {
      setIsDeployingGithub(false);
    }
  };

  const moveItemOrder = <T extends { order: number }>(list: T[], idx: number, dir: -1 | 1): T[] => {
    const target = idx + dir;
    if (target < 0 || target >= list.length) return list;
    const copy = [...list];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    return copy.map((item, i) => ({ ...item, order: i + 1 }));
  };

  const tabs: Array<{ id: WebsiteTab; label: string; icon: React.ElementType }> = [
    { id: 'overview', label: 'সারসংক্ষেপ ও প্রকাশনা', icon: Globe },
    { id: 'content', label: 'পেজ ও কন্টেন্ট', icon: FileText },
    { id: 'appearance', label: 'ডিজাইন ও নেভিগেশন', icon: Palette },
    { id: 'seo', label: 'এসইও ও মেটাডাটা', icon: Search },
    { id: 'preview', label: 'লাইভ প্রিভিউ', icon: Eye },
    { id: 'deploy', label: 'ডিপ্লয়মেন্ট', icon: UploadCloud },
  ];

  const statusBadge =
    websiteConfig.publicationStatus === 'published' ? (
      isOutdated ? (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
          <AlertTriangle className="w-3 h-3" />
          প্রকাশিত (হালনাগাদ বাকি)
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
          <CheckCircle2 className="w-3 h-3" />
          প্রকাশিত
        </span>
      )
    ) : (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold">
        {websiteConfig.publicationStatus === 'unpublished' ? 'অপ্রকাশিত' : 'খসড়া'}
      </span>
    );

  return (
    <div className="space-y-5">
      <ModulePageHeader
        icon={<Globe className="w-5 h-5 text-emerald-700" />}
        title="ওয়েবসাইট ম্যানেজমেন্ট"
        subtitle="বিদ্যাগৃহ ডাটাবেজ থেকে অনুমোদিত ও নিরাপদ পাবলিক প্রাতিষ্ঠানিক ওয়েবসাইট ব্যবস্থাপনা, প্রিভিউ ও ডিপ্লয়মেন্ট।"
        badge={statusBadge}
        actions={
          <div className="flex items-center gap-2">
            <a
              href="#/site"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>পাবলিক লিংক</span>
            </a>
            {canPublish && (
              <button
                type="button"
                onClick={handlePublish}
                disabled={!privacyScan.safe}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isOutdated ? 'পরিবর্তন প্রকাশ করুন' : 'প্রকাশ করুন'}</span>
              </button>
            )}
          </div>
        }
        tabs={
          <div className="flex items-center gap-1.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        }
      />

      {/* TAB 1: OVERVIEW & PUBLICATION */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Privacy Boundary Verification */}
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              privacyScan.safe
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                : 'bg-rose-50 border-rose-200 text-rose-950'
            }`}
          >
            <div className="flex items-start gap-2.5 text-xs">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
              <div>
                <div className="font-bold">
                  {privacyScan.safe
                    ? 'পাবলিক ডাটা নিরাপত্তা সীমা যাচাইকৃত (Deny-by-Default Allowlist সক্রিয়)'
                    : 'প্রাইভেসি লঙ্ঘন শনাক্ত হয়েছে — প্রকাশনা স্থগিত'}
                </div>
                <p className="text-[11px] opacity-80 mt-0.5">
                  শিক্ষার্থী/অভিভাবকের এনআইডি, জন্ম নিবন্ধন, ব্যাংক/এমএফএস হিসাব, উপবৃত্তি তথ্য, বেতন-ভাতা ও লগইন তথ্য স্বয়ংক্রিয়ভাবে পাবলিক আউটপুট থেকে বাদ দেওয়া হয়েছে।
                </p>
              </div>
            </div>
            {websiteConfig.publicationStatus === 'published' && canPublish && (
              <button
                type="button"
                onClick={handleUnpublish}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer shrink-0"
              >
                অপ্রকাশিত করুন
              </button>
            )}
          </div>

          {/* Authoritative ERP Data Sources Readiness */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                ডাটাবেজ থেকে স্বয়ংক্রিয় সংযুক্তি (Single Source of Truth)
              </h2>
              <span className="text-[11px] text-slate-500 font-mono">
                Hash: {liveBundle.contentHash}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {[
                {
                  label: 'প্রতিষ্ঠানের তথ্য',
                  value: liveBundle.institution.nameBn || 'অসম্পূর্ণ',
                  ok: Boolean(liveBundle.institution.nameBn),
                  to: '/institution/settings',
                },
                {
                  label: 'শিক্ষক ও কর্মচারী (HR)',
                  value: `${liveBundle.teachers.length} জন সক্রিয়`,
                  ok: liveBundle.teachers.length > 0,
                  to: '/hr',
                },
                {
                  label: 'পরিচালনা পর্ষদ (Committee)',
                  value: liveBundle.activeCommittee
                    ? `${liveBundle.activeCommittee.members.length} জন সদস্য`
                    : 'সক্রিয় কমিটি নেই',
                  ok: Boolean(liveBundle.activeCommittee),
                  to: '/committee',
                },
                {
                  label: 'একাডেমিক শ্রেণি',
                  value: `${liveBundle.academics.classes.length}টি শ্রেণি`,
                  ok: liveBundle.academics.classes.length > 0,
                  to: '/academic/class-section',
                },
                {
                  label: 'প্রকাশিত ফলাফল',
                  value: `${liveBundle.publishedResults.length}টি পরীক্ষা`,
                  ok: liveBundle.publishedResults.length > 0,
                  to: '/exam',
                },
                {
                  label: 'সহ-পাঠক্রমিক (CCA)',
                  value: `${liveBundle.coCurricular.clubs.length}টি ক্লাব`,
                  ok: liveBundle.coCurricular.clubs.length > 0,
                  to: '/activities',
                },
                {
                  label: 'প্রকাশিত নোটিশ',
                  value: `${liveBundle.notices.length}টি নোটিশ`,
                  ok: liveBundle.notices.length > 0,
                },
                {
                  label: 'সম্মতিপ্রাপ্ত গ্যালারি ছবি',
                  value: `${liveBundle.gallery.length}টি ছবি`,
                  ok: liveBundle.gallery.length > 0,
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="text-[11px] text-slate-500">{row.label}</div>
                    <div className="font-bold text-slate-900 mt-0.5 truncate">{row.value}</div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[10px] font-semibold ${
                        row.ok ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {row.ok ? 'সংযুক্ত' : 'ডাটা নেই (অটো-লুকানো থাকবে)'}
                    </span>
                    {row.to && (
                      <Link
                        to={row.to}
                        className="text-[11px] font-semibold text-indigo-700 hover:underline"
                      >
                        সম্পাদনা →
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Publication Snapshots & Rollback */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              প্রকাশনার ইতিহাস ও পুনরুদ্ধার (Snapshots & Rollback)
            </h2>
            {(websiteConfig.snapshots || []).length === 0 ? (
              <p className="text-xs text-slate-500">
                এখনো কোনো সংস্করণ প্রকাশিত হয়নি। উপরের ‘প্রকাশ করুন’ বোতামে ক্লিক করে প্রথম অনুমোদিত সংস্করণ প্রকাশ করুন।
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
                {websiteConfig.snapshots.map((snap, idx) => (
                  <div
                    key={snap.id}
                    className="p-3 flex flex-wrap items-center justify-between gap-2 bg-white"
                  >
                    <div>
                      <span className="font-bold text-slate-900">সংস্করণ v{snap.version}</span>
                      {idx === 0 && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                          সর্বশেষ
                        </span>
                      )}
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {new Date(snap.publishedAt).toLocaleString('bn-BD')} • {snap.publishedByName} •{' '}
                        <span className="font-mono">{snap.contentHash}</span>
                      </div>
                    </div>
                    {idx > 0 && canPublish && (
                      <button
                        type="button"
                        onClick={() => {
                          if (rollbackWebsiteSnapshot(snap.id)) {
                            toast.success(`সংস্করণ v${snap.version} পুনরুদ্ধার করা হয়েছে।`);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>পুনরুদ্ধার</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PAGES & CONTENT */}
      {activeTab === 'content' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5 bg-white p-2 rounded-xl border border-slate-200">
            {(
              [
                { id: 'narratives', label: 'পরিচিতি, বাণী ও নীতিমালা' },
                { id: 'notices', label: `নোটিশ বোর্ড (${websiteConfig.notices.length})` },
                { id: 'gallery', label: `গ্যালারি (${websiteConfig.gallery.length})` },
                { id: 'achievements', label: `অর্জন (${websiteConfig.achievements.length})` },
                { id: 'visibility', label: 'পেজ ও পাবলিক অনুমতি' },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setContentSubTab(sub.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  contentSubTab === sub.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {contentSubTab === 'narratives' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {(
                [
                  { key: 'taglineBn', label: 'সংক্ষিপ্ত স্লোগান / ট্যাগলাইন', rows: 2 },
                  { key: 'aboutSummaryBn', label: 'প্রতিষ্ঠান পরিচিতি (সংক্ষিপ্ত)', rows: 3 },
                  { key: 'historyBn', label: 'প্রতিষ্ঠানের ইতিহাস', rows: 4 },
                  { key: 'missionBn', label: 'লক্ষ্য (Mission)', rows: 3 },
                  { key: 'visionBn', label: 'উদ্দেশ্য (Vision)', rows: 3 },
                  { key: 'headMessageBn', label: 'প্রতিষ্ঠান প্রধানের বাণী', rows: 4 },
                  { key: 'chairmanMessageBn', label: 'সভাপতির বাণী', rows: 4 },
                  { key: 'admissionCircularBn', label: 'ভর্তি বিজ্ঞপ্তি ও নির্দেশিকা', rows: 4 },
                  { key: 'admissionSeatInfoBn', label: 'আসন ও যোগ্যতা', rows: 3 },
                  { key: 'contactHoursBn', label: 'অফিস সময়', rows: 2 },
                  { key: 'socialFacebookUrl', label: 'ফেইসবুক পেইজ লিংক', rows: 1 },
                  { key: 'socialFacebookGroupUrl', label: 'ফেইসবুক গ্রুপ লিংক', rows: 1 },
                  { key: 'privacyPolicyBn', label: 'গোপনীয়তা নীতি (Privacy Policy)', rows: 3 },
                  { key: 'accessibilityStatementBn', label: 'প্রবেশগম্যতা ঘোষণা', rows: 3 },
                ] as const
              ).map((field) => (
                <div key={field.key} className="space-y-1">
                  <label className="block font-bold text-slate-700">{field.label}</label>
                  <textarea
                    rows={field.rows}
                    value={websiteConfig.narratives[field.key]}
                    onChange={(e) =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        narratives: { ...prev.narratives, [field.key]: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}

          {contentSubTab === 'notices' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
              <form
                onSubmit={handleAddNotice}
                className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 h-fit"
              >
                <div className="font-bold text-slate-900">নতুন নোটিশ প্রকাশ</div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">শিরোনাম *</label>
                  <input
                    type="text"
                    value={noticeTitle}
                    onChange={(e) => setNoticeTitle(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">ধরণ</label>
                    <select
                      value={noticeCategory}
                      onChange={(e) => setNoticeCategory(e.target.value as any)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="general">সাধারণ</option>
                      <option value="exam">পরীক্ষা</option>
                      <option value="admission">ভর্তি</option>
                      <option value="holiday">ছুটি</option>
                      <option value="scholarship">বৃত্তি/উপবৃত্তি</option>
                      <option value="administrative">প্রশাসনিক</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">তারিখ</label>
                    <input
                      type="date"
                      value={noticeDate}
                      onChange={(e) => setNoticeDate(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">বিবরণ *</label>
                  <textarea
                    rows={4}
                    value={noticeBody}
                    onChange={(e) => setNoticeBody(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={noticePinned}
                    onChange={(e) => setNoticePinned(e.target.checked)}
                  />
                  <span>শীর্ষে পিন করুন (জরুরি নোটিশ)</span>
                </label>
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>নোটিশ যুক্ত করুন</span>
                </button>
              </form>

              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                <div className="font-bold text-slate-900">সংরক্ষিত নোটিশ তালিকা</div>
                {websiteConfig.notices.length === 0 ? (
                  <p className="text-slate-500 py-6 text-center">কোনো নোটিশ যুক্ত করা হয়নি।</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {websiteConfig.notices.map((n) => (
                      <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900">{n.titleBn}</div>
                          <div className="text-[11px] text-slate-500">
                            {n.publishDate} • {n.status === 'published' ? 'প্রকাশিত' : 'খসড়া'}
                          </div>
                          <p className="text-slate-600 mt-1 line-clamp-2">{n.bodyBn}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateWebsiteConfig((prev) => ({
                                ...prev,
                                notices: prev.notices.map((x) =>
                                  x.id === n.id
                                    ? {
                                        ...x,
                                        status: x.status === 'published' ? 'draft' : 'published',
                                      }
                                    : x
                                ),
                              }))
                            }
                            className="px-2 py-1 rounded border border-slate-300 text-[11px] font-semibold cursor-pointer"
                          >
                            {n.status === 'published' ? 'লুকান' : 'প্রকাশ'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateWebsiteConfig((prev) => ({
                                ...prev,
                                notices: prev.notices.filter((x) => x.id !== n.id),
                              }))
                            }
                            className="p-1.5 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                            aria-label="মুছুন"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {contentSubTab === 'gallery' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
              <form
                onSubmit={handleAddGalleryItem}
                className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 h-fit"
              >
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-slate-600" />
                  <span>গ্যালারিতে ছবি যুক্ত করুন</span>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ছবির শিরোনাম *</label>
                  <input
                    type="text"
                    value={galleryTitle}
                    onChange={(e) => setGalleryTitle(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ক্যাটাগরি</label>
                  <select
                    value={galleryCategory}
                    onChange={(e) => setGalleryCategory(e.target.value as any)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="campus">ক্যাম্পাস</option>
                    <option value="academic">একাডেমিক</option>
                    <option value="sports">ক্রীড়া</option>
                    <option value="cultural">সাংস্কৃতিক</option>
                    <option value="national_days">জাতীয় দিবস</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ছবি আপলোড *</label>
                  <input type="file" accept="image/*" onChange={handleGalleryFileChange} className="text-[11px]" />
                  {galleryImageUrl && (
                    <img
                      src={galleryImageUrl}
                      alt="Preview"
                      className="mt-2 h-28 w-full object-cover rounded-lg border border-slate-200"
                    />
                  )}
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">সংক্ষিপ্ত ক্যাপশন</label>
                  <input
                    type="text"
                    value={galleryCaption}
                    onChange={(e) => setGalleryCaption(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
                <label className="flex items-start gap-2 text-[11px] text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={galleryConsent}
                    onChange={(e) => setGalleryConsent(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    এই ছবিটি পাবলিক ওয়েবসাইটে প্রকাশের জন্য প্রাতিষ্ঠানিক অনুমোদন ও সম্মতি রয়েছে।
                  </span>
                </label>
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
                >
                  গ্যালারিতে সংরক্ষণ
                </button>
              </form>

              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4">
                <div className="font-bold text-slate-900 mb-3">সংরক্ষিত গ্যালারি</div>
                {websiteConfig.gallery.length === 0 ? (
                  <p className="text-slate-500 py-6 text-center">কোনো ছবি যুক্ত করা হয়নি।</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {websiteConfig.gallery.map((g) => (
                      <div
                        key={g.id}
                        className="border border-slate-200 rounded-xl p-2.5 flex flex-col gap-2"
                      >
                        <img
                          src={g.imageUrl}
                          alt={g.titleBn}
                          className="w-full h-32 object-cover rounded-lg"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-bold text-slate-900 truncate">{g.titleBn}</div>
                          <button
                            type="button"
                            onClick={() =>
                              updateWebsiteConfig((prev) => ({
                                ...prev,
                                gallery: prev.gallery.filter((x) => x.id !== g.id),
                              }))
                            }
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {contentSubTab === 'achievements' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
              <form
                onSubmit={handleAddAchievement}
                className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 h-fit"
              >
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-slate-600" />
                  <span>নতুন অর্জন যুক্ত করুন</span>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">শিরোনাম *</label>
                  <input
                    type="text"
                    value={achTitle}
                    onChange={(e) => setAchTitle(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">সাল</label>
                    <input
                      type="text"
                      value={achYear}
                      onChange={(e) => setAchYear(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">ধরণ</label>
                    <select
                      value={achCategory}
                      onChange={(e) => setAchCategory(e.target.value as any)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="academic">একাডেমিক</option>
                      <option value="sports">ক্রীড়া</option>
                      <option value="cultural">সাংস্কৃতিক</option>
                      <option value="institutional">প্রাতিষ্ঠানিক</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">বিবরণ *</label>
                  <textarea
                    rows={3}
                    value={achDesc}
                    onChange={(e) => setAchDesc(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-slate-900 text-white font-bold cursor-pointer"
                >
                  অর্জন সংরক্ষণ
                </button>
              </form>

              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                <div className="font-bold text-slate-900">সংরক্ষিত অর্জনসমূহ</div>
                {websiteConfig.achievements.length === 0 ? (
                  <p className="text-slate-500 py-6 text-center">কোনো অর্জন যুক্ত করা হয়নি।</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {websiteConfig.achievements.map((a) => (
                      <div key={a.id} className="py-2.5 flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900">
                            {a.titleBn} ({a.year})
                          </div>
                          <p className="text-slate-600 mt-0.5">{a.descriptionBn}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateWebsiteConfig((prev) => ({
                              ...prev,
                              achievements: prev.achievements.filter((x) => x.id !== a.id),
                            }))
                          }
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {contentSubTab === 'visibility' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="font-bold text-slate-900">পাবলিক পেজ দৃশ্যমানতা</div>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(WEBSITE_PAGE_LABELS_BN) as WebsitePageKey[]).map((key) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        disabled={key === 'home'}
                        checked={Boolean(websiteConfig.enabledPages[key])}
                        onChange={(e) =>
                          updateWebsiteConfig((prev) => ({
                            ...prev,
                            enabledPages: { ...prev.enabledPages, [key]: e.target.checked },
                          }))
                        }
                      />
                      <span>{WEBSITE_PAGE_LABELS_BN[key]}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="font-bold text-slate-900">
                  ডাটা প্রকাশনা ও পেশাগত যোগাযোগ অনুমতি (Deny by Default)
                </div>
                <div className="space-y-2">
                  {(
                    [
                      { key: 'showStudentStatistics', label: 'শ্রেণিভিত্তিক মোট শিক্ষার্থী পরিসংখ্যান (ব্যক্তিগত তথ্য ছাড়া)' },
                      { key: 'showPublishedExamResults', label: 'অনুমোদিত পরীক্ষার সামগ্রিক ফলাফল সারসংক্ষেপ' },
                      { key: 'showCcaClubsAndEvents', label: 'সহ-পাঠক্রমিক ক্লাব ও অনুষ্ঠানসমূহ' },
                      { key: 'showFormerTeachers', label: 'প্রাক্তন শিক্ষক তালিকা' },
                      { key: 'showFormerCommittees', label: 'পূর্ববর্তী পরিচালনা পর্ষদ আর্কাইভ' },
                      { key: 'showFeeStructure', label: 'পাবলিক ফি কাঠামো' },
                    ] as const
                  ).map((opt) => (
                    <label key={opt.key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(websiteConfig.entityVisibility[opt.key])}
                        onChange={(e) =>
                          updateWebsiteConfig((prev) => ({
                            ...prev,
                            entityVisibility: {
                              ...prev.entityVisibility,
                              [opt.key]: e.target.checked,
                            },
                          }))
                        }
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="font-semibold text-slate-800">
                    কোন শিক্ষকদের পেশাগত ফোন/ইমেইল পাবলিক ওয়েবসাইটে দেখানো যাবে:
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                    {(staff || [])
                      .filter((s) => (s.status || 'active') === 'active')
                      .map((s) => {
                        const allowed = websiteConfig.entityVisibility.publishStaffContactIds.includes(
                          s.id
                        );
                        return (
                          <label key={s.id} className="flex items-center gap-2 text-[11px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={allowed}
                              onChange={(e) =>
                                updateWebsiteConfig((prev) => {
                                  const set = new Set(prev.entityVisibility.publishStaffContactIds);
                                  if (e.target.checked) set.add(s.id);
                                  else set.delete(s.id);
                                  return {
                                    ...prev,
                                    entityVisibility: {
                                      ...prev.entityVisibility,
                                      publishStaffContactIds: Array.from(set),
                                    },
                                  };
                                })
                              }
                            />
                            <span>
                              {s.nameBn || s.name} ({s.designationBn || s.designation})
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: APPEARANCE & NAVIGATION */}
      {activeTab === 'appearance' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="font-bold text-slate-900">ব্র্যান্ডিং, রঙ ও ফন্ট</div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {liveBundle.institution.logoUrl && (
                  <img
                    src={liveBundle.institution.logoUrl}
                    alt="Logo"
                    className="w-10 h-10 object-contain rounded border border-slate-200 bg-white p-0.5"
                  />
                )}
                <div>
                  <div className="font-semibold text-slate-800">প্রতিষ্ঠানের লোগো</div>
                  <div className="text-[11px] text-slate-500">
                    প্রতিষ্ঠান সেটিংস থেকে স্বয়ংক্রিয়ভাবে ব্যবহৃত হচ্ছে
                  </div>
                </div>
              </div>
              <Link
                to="/institution/settings"
                className="text-indigo-700 font-semibold hover:underline"
              >
                পরিবর্তন →
              </Link>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-slate-700">প্রাতিষ্ঠানিক কালার প্যালেট</div>
              <div className="grid grid-cols-2 gap-2">
                {COLOR_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        appearance: {
                          ...prev.appearance,
                          primaryColor: p.primary,
                          accentColor: p.accent,
                        },
                      }))
                    }
                    className="p-2.5 rounded-lg border border-slate-200 hover:border-slate-400 flex items-center gap-2 cursor-pointer text-left"
                  >
                    <span className="w-4 h-4 rounded-full shrink-0" style={{ background: p.primary }} />
                    <span className="w-4 h-4 rounded-full shrink-0" style={{ background: p.accent }} />
                    <span className="font-semibold text-slate-800">{p.name}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="space-y-1">
                  <span className="block font-semibold text-slate-700">প্রাইমারি রঙ</span>
                  <input
                    type="color"
                    value={websiteConfig.appearance.primaryColor}
                    onChange={(e) =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        appearance: { ...prev.appearance, primaryColor: e.target.value },
                      }))
                    }
                    className="w-full h-9 rounded border border-slate-300 cursor-pointer"
                  />
                </label>
                <label className="space-y-1">
                  <span className="block font-semibold text-slate-700">অ্যাকসেন্ট রঙ</span>
                  <input
                    type="color"
                    value={websiteConfig.appearance.accentColor}
                    onChange={(e) =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        appearance: { ...prev.appearance, accentColor: e.target.value },
                      }))
                    }
                    className="w-full h-9 rounded border border-slate-300 cursor-pointer"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">বাংলা ফন্ট</label>
              <select
                value={websiteConfig.appearance.bengaliFont}
                onChange={(e) =>
                  updateWebsiteConfig((prev) => ({
                    ...prev,
                    appearance: { ...prev.appearance, bengaliFont: e.target.value as any },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="Noto Serif Bengali">Noto Serif Bengali</option>
                <option value="Hind Siliguri">Hind Siliguri</option>
                <option value="Kalpurush">Kalpurush</option>
                <option value="SolaimanLipi">SolaimanLipi</option>
              </select>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={websiteConfig.appearance.showEiinInHeader}
                  onChange={(e) =>
                    updateWebsiteConfig((prev) => ({
                      ...prev,
                      appearance: { ...prev.appearance, showEiinInHeader: e.target.checked },
                    }))
                  }
                />
                <span>হেডারে EIIN প্রদর্শন করুন</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={websiteConfig.appearance.showAddressInHeader}
                  onChange={(e) =>
                    updateWebsiteConfig((prev) => ({
                      ...prev,
                      appearance: { ...prev.appearance, showAddressInHeader: e.target.checked },
                    }))
                  }
                />
                <span>হেডারে ঠিকানা প্রদর্শন করুন</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={websiteConfig.appearance.showNoticeTicker}
                  onChange={(e) =>
                    updateWebsiteConfig((prev) => ({
                      ...prev,
                      appearance: { ...prev.appearance, showNoticeTicker: e.target.checked },
                    }))
                  }
                />
                <span>নোটিশ টিকার চালু রাখুন (প্রকাশিত নোটিশ থাকলে)</span>
              </label>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="font-bold text-slate-900">হোমপেজ সেকশন ক্রম ও দৃশ্যমানতা</div>
              <div className="space-y-1.5">
                {[...websiteConfig.homeSections]
                  .sort((a, b) => a.order - b.order)
                  .map((sec, idx, arr) => (
                    <div
                      key={sec.key}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/70"
                    >
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sec.visible}
                          onChange={(e) =>
                            updateWebsiteConfig((prev) => ({
                              ...prev,
                              homeSections: prev.homeSections.map((s) =>
                                s.key === sec.key ? { ...s, visible: e.target.checked } : s
                              ),
                            }))
                          }
                        />
                        <span className="font-semibold text-slate-800">
                          {HOME_SECTION_LABELS_BN[sec.key] || sec.key}
                        </span>
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            updateWebsiteConfig((prev) => ({
                              ...prev,
                              homeSections: moveItemOrder(arr, idx, -1),
                            }))
                          }
                          className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === arr.length - 1}
                          onClick={() =>
                            updateWebsiteConfig((prev) => ({
                              ...prev,
                              homeSections: moveItemOrder(arr, idx, 1),
                            }))
                          }
                          className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SEO & METADATA */}
      {activeTab === 'seo' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="font-bold text-slate-900">এসইও, ক্যানোনিকাল ও সার্চ ইনডেক্সিং</div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                পাবলিক ওয়েবসাইট URL (Canonical ও Sitemap এর জন্য)
              </label>
              <input
                type="url"
                placeholder="https://school.edu.bd"
                value={websiteConfig.seo.siteUrl}
                onChange={(e) =>
                  updateWebsiteConfig((prev) => ({
                    ...prev,
                    seo: { ...prev.seo, siteUrl: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">মেটা শিরোনাম (Meta Title)</label>
              <input
                type="text"
                placeholder={liveBundle.institution.nameBn}
                value={websiteConfig.seo.metaTitleBn}
                onChange={(e) =>
                  updateWebsiteConfig((prev) => ({
                    ...prev,
                    seo: { ...prev.seo, metaTitleBn: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                মেটা বিবরণ (Meta Description)
              </label>
              <textarea
                rows={3}
                value={websiteConfig.seo.metaDescriptionBn}
                onChange={(e) =>
                  updateWebsiteConfig((prev) => ({
                    ...prev,
                    seo: { ...prev.seo, metaDescriptionBn: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={websiteConfig.seo.robotsAllowIndex}
                onChange={(e) =>
                  updateWebsiteConfig((prev) => ({
                    ...prev,
                    seo: { ...prev.seo, robotsAllowIndex: e.target.checked },
                  }))
                }
              />
              <span>সার্চ ইঞ্জিন (Google/Bing/AI) ইনডেক্সিং অনুমোদন করুন (robots: index,follow)</span>
            </label>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="font-bold text-slate-900">স্বয়ংক্রিয় robots.txt ও sitemap.xml প্রিভিউ</div>
            <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] overflow-x-auto">
              {staticPreviewArtifact?.files['robots.txt'] || '—'}
            </pre>
            <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] max-h-56 overflow-auto">
              {staticPreviewArtifact?.files['sitemap.xml'] || '—'}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 5: LIVE PREVIEW */}
      {activeTab === 'preview' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-2.5 rounded-xl border border-slate-200 text-xs">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewViewport('desktop')}
                className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 font-semibold cursor-pointer ${
                  previewViewport === 'desktop' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" /> ডেস্কটপ
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport('tablet')}
                className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 font-semibold cursor-pointer ${
                  previewViewport === 'tablet' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Tablet className="w-3.5 h-3.5" /> ট্যাবলেট
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport('mobile')}
                className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 font-semibold cursor-pointer ${
                  previewViewport === 'mobile' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" /> মোবাইল
              </button>
            </div>
            <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>ইউনিফায়েড পাবলিক রেন্ডারার (ব্যক্তিগত তথ্যমুক্ত)</span>
            </div>
          </div>

          <div className="bg-slate-200/70 rounded-2xl p-3 flex justify-center overflow-x-auto">
            <div
              className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden transition-all"
              style={{
                width:
                  previewViewport === 'mobile'
                    ? '390px'
                    : previewViewport === 'tablet'
                    ? '768px'
                    : '100%',
                minHeight: '640px',
              }}
            >
              <PublicWebsiteRenderer bundle={liveBundle} mode="preview" />
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: DEPLOYMENT (MODE A & MODE B) */}
      {activeTab === 'deploy' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          {/* Deployment Mode A: GitHub -> Cloudflare Pages Static Site */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  মোড-ক: স্ট্যাটিক ওয়েবসাইট (GitHub → Cloudflare Pages)
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  সম্পূর্ণ ব্যাকএন্ড ও ডাটাবেজমুক্ত দ্রুত ও নিরাপদ স্ট্যাটিক HTML/CSS/JSON/Sitemap বান্ডেল।
                </p>
              </div>
              {staticPreviewArtifact && (
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] shrink-0">
                  {staticPreviewArtifact.pageCount} পেজ •{' '}
                  {Math.max(1, Math.round(staticPreviewArtifact.totalBytes / 1024))} KB
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadStaticZip}
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>স্ট্যাটিক সাইট ZIP ডাউনলোড (অফলাইন)</span>
              </button>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="font-bold text-slate-800">গিটহাব রিপোজিটরি কনফিগারেশন</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Owner / Org</label>
                  <input
                    type="text"
                    placeholder="my-school-org"
                    value={websiteConfig.githubDeploy.repoOwner}
                    onChange={(e) =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        githubDeploy: { ...prev.githubDeploy, repoOwner: e.target.value },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Repository</label>
                  <input
                    type="text"
                    placeholder="school-website"
                    value={websiteConfig.githubDeploy.repoName}
                    onChange={(e) =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        githubDeploy: { ...prev.githubDeploy, repoName: e.target.value },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Branch</label>
                  <input
                    type="text"
                    placeholder="main"
                    value={websiteConfig.githubDeploy.branch}
                    onChange={(e) =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        githubDeploy: { ...prev.githubDeploy, branch: e.target.value },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  GitHub Fine-Grained Token (শুধুমাত্র বর্তমান সেশনের জন্য — ডাটাবেজে সংরক্ষিত হয় না)
                </label>
                <input
                  type="password"
                  autoComplete="off"
                  placeholder="github_pat_..."
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono"
                />
              </div>

              {githubVerifyMsg && (
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-700">
                  {githubVerifyMsg}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isVerifyingGithub}
                  onClick={handleVerifyGithub}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isVerifyingGithub && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>সংযোগ যাচাই</span>
                </button>
                {canDeploy && (
                  <button
                    type="button"
                    disabled={isDeployingGithub}
                    onClick={handleDeployToGithub}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isDeployingGithub ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <UploadCloud className="w-3.5 h-3.5" />
                    )}
                    <span>গিটহাবে ডিপ্লয় করুন</span>
                  </button>
                )}
              </div>

              {websiteConfig.githubDeploy.lastCommitSha && (
                <div className="text-[11px] text-slate-600 pt-1">
                  সর্বশেষ ডিপ্লয়: {new Date(websiteConfig.githubDeploy.lastDeployedAt || '').toLocaleString('bn-BD')}{' '}
                  •{' '}
                  <a
                    href={websiteConfig.githubDeploy.lastCommitUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-700 font-mono hover:underline"
                  >
                    {websiteConfig.githubDeploy.lastCommitSha.slice(0, 8)}
                  </a>
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 space-y-1">
                <div className="font-bold text-slate-900">Cloudflare Pages সংযোগ নির্দেশিকা:</div>
                <div>১. Cloudflare Dashboard → Workers & Pages → Create → Connect to Git।</div>
                <div>২. উপরের গিটহাব রিপোজিটরি ও ব্রাঞ্চ নির্বাচন করুন।</div>
                <div>৩. Framework preset: <code>None</code>, Build command: ফাঁকা, Build output directory: <code>/</code>।</div>
                <div>৪. প্রতিবার গিটহাবে ডিপ্লয় করলেই Cloudflare স্বয়ংক্রিয়ভাবে লাইভ আপডেট করবে।</div>
              </div>
            </div>
          </div>

          {/* Deployment Mode B: Full Biddalok Hosting */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                মোড-খ: সম্পূর্ণ বিদ্যাগৃহ কাস্টম হোস্টিং (Public + Protected App)
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                একই Node.js সার্ভারে লগইনবিহীন পাবলিক ওয়েবসাইট এবং রোল-ভিত্তিক সুরক্ষিত বিদ্যাগৃহ অ্যাপ।
              </p>
            </div>

            <div className="space-y-2 text-[11px]">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-800">পাবলিক ওয়েবসাইট রুট (লগইনমুক্ত)</div>
                  <code className="text-emerald-700">#/site</code> •{' '}
                  <code className="text-slate-600">GET /api/public/website</code>
                </div>
                <a
                  href="#/site"
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" /> খুলুন
                </a>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2">
                <Lock className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-800">প্রাইভেট অ্যাপ্লিকেশন সুরক্ষা</div>
                  <p className="text-slate-600 mt-0.5 leading-relaxed">
                    সকল প্রশাসনিক রুট বিদ্যমান <code>useAuthStore</code> ও RBAC দ্বারা সুরক্ষিত। সার্ভার-সাইড এন্ডপয়েন্ট <code>/api/public/website</code> শুধুমাত্র প্রাইভেসি-যাচাইকৃত অনুমোদিত পাবলিক স্ন্যাপশট পরিবেশন করে; কোনো শিক্ষার্থী, এনআইডি বা আর্থিক ডাটাবেজ টেবিল এতে অ্যাক্সেসযোগ্য নয়।
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 space-y-1">
                <div className="font-bold text-slate-900">সামঞ্জস্যপূর্ণ হোস্টিং প্রোফাইল:</div>
                <div>• Node.js 20+ VPS / Docker (<code>deployment/Dockerfile</code>) অথবা রিভার্স-প্রক্সি (Nginx/Caddy + TLS)।</div>
                <div>• সাধারণ PHP শেয়ার্ড হোস্টিং-এ সম্পূর্ণ বিদ্যালোক ব্যাকএন্ড চলবে না — সেক্ষেত্রে উপরের <strong>মোড-ক (স্ট্যাটিক ZIP / Cloudflare Pages)</strong> ব্যবহার করুন।</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Website;
