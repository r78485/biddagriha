import React, { useState, useMemo } from 'react';
import {
  Phone,
  Mail,
  MapPin,
  Menu,
  X,
  Calendar,
  FileText,
  Users,
  Award,
  BookOpen,
  Shield,
  ExternalLink,
  Search,
  Lock,
  Clock,
  Download,
  Facebook,
} from 'lucide-react';
import { PublicWebsiteBundle, WebsitePageKey } from '../../types/website';
import { WEBSITE_PAGE_LABELS_BN } from '../../services/websitePublicProjector';
import { exportPublicClassRoutinePdf } from '../../utils/classRoutinePdf';
import { BRANDING } from '../../constants/branding';

interface PublicWebsiteRendererProps {
  bundle: PublicWebsiteBundle;
  initialPage?: WebsitePageKey;
  mode?: 'preview' | 'public';
  onRequestAdminLogin?: () => void;
}

function toBnDigits(val: string | number): string {
  const map: Record<string, string> = {
    '0': '০',
    '1': '১',
    '2': '২',
    '3': '৩',
    '4': '৪',
    '5': '৫',
    '6': '৬',
    '7': '৭',
    '8': '৮',
    '9': '৯',
  };
  return String(val).replace(/[0-9]/g, (d) => map[d] || d);
}

/**
 * Unified Public Institutional Website Renderer.
 * Reused identically by:
 * 1) In-app CMS Live Preview (Desktop/Tablet/Mobile)
 * 2) Unauthenticated Mode B Public Route (#/site)
 * Consumes ONLY the strictly sanitized, deny-by-default PublicWebsiteBundle.
 */
export const PublicWebsiteRenderer: React.FC<PublicWebsiteRendererProps> = ({
  bundle,
  initialPage = 'home',
  mode = 'preview',
  onRequestAdminLogin,
}) => {
  const [activePage, setActivePage] = useState<WebsitePageKey>(initialPage);
  const [activeCustomSlug, setActiveCustomSlug] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [noticeQuery, setNoticeQuery] = useState('');
  const [selectedNoticeId, setSelectedNoticeId] = useState<string | null>(null);
  const [routineViewTab, setRoutineViewTab] = useState<'student' | 'master' | 'exam'>('student');
  const [selectedRoutineClassId, setSelectedRoutineClassId] = useState<string>(() => {
    return (
      bundle.academics.classes?.[0]?.id ||
      bundle.classRoutine?.entries?.[0]?.classId ||
      ''
    );
  });
  const [selectedRoutineSection, setSelectedRoutineSection] = useState<string>('all');

  const primary = bundle.appearance.primaryColor || '#0f4c5c';
  const accent = bundle.appearance.accentColor || '#047857';
  const fontFamily = `'${bundle.appearance.bengaliFont || 'Noto Serif Bengali'}', 'Hind Siliguri', sans-serif`;

  const visibleNav = useMemo(
    () =>
      (bundle.navigation || [])
        .filter((n) => n.visible && bundle.enabledPages[n.pageKey])
        .sort((a, b) => a.order - b.order),
    [bundle.navigation, bundle.enabledPages]
  );

  const filteredNotices = useMemo(() => {
    const q = noticeQuery.trim().toLowerCase();
    if (!q) return bundle.notices;
    return bundle.notices.filter(
      (n) =>
        n.titleBn.toLowerCase().includes(q) ||
        (n.summaryBn || '').toLowerCase().includes(q) ||
        n.bodyBn.toLowerCase().includes(q)
    );
  }, [bundle.notices, noticeQuery]);

  const navigatePage = (page: WebsitePageKey) => {
    setActiveCustomSlug(null);
    setActivePage(page);
    setMobileNavOpen(false);
    setSelectedNoticeId(null);
  };

  const inst = bundle.institution;
  const nar = bundle.narratives;

  const renderHomeSections = () => {
    const ordered = [...(bundle.homeSections || [])]
      .filter((s) => s.visible)
      .sort((a, b) => a.order - b.order);

    const primarySlide = bundle.heroSlides?.[0];

    return (
      <div className="space-y-8">
        {ordered.map((sec) => {
          if (sec.key === 'hero') {
            return (
              <section
                key="hero"
                className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4"
              >
                <div className="max-w-3xl space-y-2">
                  <h2
                    className="text-xl sm:text-2xl font-bold leading-snug"
                    style={{ color: primary }}
                  >
                    {primarySlide?.titleBn || inst.nameBn || 'প্রাতিষ্ঠানিক ওয়েবসাইট'}
                  </h2>
                  {(primarySlide?.subtitleBn || nar.taglineBn || nar.aboutSummaryBn) && (
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {primarySlide?.subtitleBn || nar.taglineBn || nar.aboutSummaryBn}
                    </p>
                  )}
                </div>
                {primarySlide?.imageUrl && (
                  <img
                    src={primarySlide.imageUrl}
                    alt={inst.nameBn}
                    className="w-full max-h-80 object-cover rounded-lg border border-slate-200"
                  />
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {bundle.enabledPages.notices && (
                    <button
                      type="button"
                      onClick={() => navigatePage('notices')}
                      className="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
                      style={{ backgroundColor: primary }}
                    >
                      নোটিশ বোর্ড
                    </button>
                  )}
                  {bundle.enabledPages.admission && (
                    <button
                      type="button"
                      onClick={() => navigatePage('admission')}
                      className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      ভর্তি তথ্য
                    </button>
                  )}
                </div>
              </section>
            );
          }

          if (sec.key === 'stats') {
            const items = [
              bundle.studentStats.totalStudents > 0 && {
                label: 'মোট শিক্ষার্থী',
                value: toBnDigits(bundle.studentStats.totalStudents),
              },
              bundle.teachers.length > 0 && {
                label: 'কর্মরত শিক্ষক ও কর্মচারী',
                value: toBnDigits(bundle.teachers.length),
              },
              bundle.academics.classes.length > 0 && {
                label: 'চালু শ্রেণি',
                value: toBnDigits(bundle.academics.classes.length),
              },
              inst.established && {
                label: 'স্থাপিত',
                value: toBnDigits(inst.established),
              },
            ].filter(Boolean) as Array<{ label: string; value: string }>;

            if (items.length === 0) return null;

            return (
              <section key="stats" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {items.map((st) => (
                  <div
                    key={st.label}
                    className="bg-white border border-slate-200 rounded-xl p-4"
                  >
                    <div className="text-2xl font-bold" style={{ color: primary }}>
                      {st.value}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">{st.label}</div>
                  </div>
                ))}
              </section>
            );
          }

          if (sec.key === 'messages') {
            const hasHeadMsg = Boolean(bundle.headOfInstitution?.messageBn);
            const hasChairMsg = Boolean(bundle.chairman?.messageBn);
            if (!hasHeadMsg && !hasChairMsg) return null;

            return (
              <section key="messages" className="space-y-3">
                <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-2">
                  প্রাতিষ্ঠানিক বাণী
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {hasHeadMsg && bundle.headOfInstitution && (
                    <article className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                      <div className="flex items-center gap-3">
                        {bundle.headOfInstitution.photoUrl && (
                          <img
                            src={bundle.headOfInstitution.photoUrl}
                            alt={bundle.headOfInstitution.nameBn}
                            className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        )}
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {bundle.headOfInstitution.nameBn}
                          </h3>
                          <div className="text-xs text-slate-500">
                            {bundle.headOfInstitution.designationBn}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {bundle.headOfInstitution.messageBn}
                      </p>
                    </article>
                  )}
                  {hasChairMsg && bundle.chairman && (
                    <article className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                      <div className="flex items-center gap-3">
                        {bundle.chairman.photoUrl && (
                          <img
                            src={bundle.chairman.photoUrl}
                            alt={bundle.chairman.nameBn}
                            className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        )}
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {bundle.chairman.nameBn}
                          </h3>
                          <div className="text-xs text-slate-500">
                            {bundle.chairman.roleLabelBn}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {bundle.chairman.messageBn}
                      </p>
                    </article>
                  )}
                </div>
              </section>
            );
          }

          if (sec.key === 'notices_preview' && bundle.notices.length > 0) {
            return (
              <section key="notices_preview" className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h2 className="text-base font-bold text-slate-900">সাম্প্রতিক নোটিশ</h2>
                  <button
                    type="button"
                    onClick={() => navigatePage('notices')}
                    className="text-xs font-semibold hover:underline cursor-pointer"
                    style={{ color: primary }}
                  >
                    সকল নোটিশ →
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {bundle.notices.slice(0, 4).map((n) => (
                    <article
                      key={n.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 space-y-1"
                    >
                      <div className="text-[11px] text-slate-500 flex items-center gap-2">
                        <span>{toBnDigits(n.publishDate)}</span>
                        {n.pinned && (
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-semibold text-white"
                            style={{ backgroundColor: accent }}
                          >
                            জরুরি
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">{n.titleBn}</h3>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {n.summaryBn || n.bodyBn}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            );
          }

          if (sec.key === 'teachers_preview' && bundle.teachers.length > 0) {
            return (
              <section key="teachers_preview" className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h2 className="text-base font-bold text-slate-900">শিক্ষক মণ্ডলী</h2>
                  <button
                    type="button"
                    onClick={() => navigatePage('teachers')}
                    className="text-xs font-semibold hover:underline cursor-pointer"
                    style={{ color: primary }}
                  >
                    সকল শিক্ষক ও কর্মচারী →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {bundle.teachers.slice(0, 6).map((t) => (
                    <article
                      key={t.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3"
                    >
                      {t.photoUrl ? (
                        <img
                          src={t.photoUrl}
                          alt={t.nameBn}
                          className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                          <Users className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 truncate">{t.nameBn}</h3>
                        <div className="text-xs text-slate-600">{t.designationBn}</div>
                        {t.departmentOrSubject && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {t.departmentOrSubject}
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          }

          if (sec.key === 'activities_preview' && bundle.coCurricular.clubs.length > 0) {
            return (
              <section key="activities_preview" className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h2 className="text-base font-bold text-slate-900">সহ-পাঠক্রমিক ক্লাব ও কার্যক্রম</h2>
                  <button
                    type="button"
                    onClick={() => navigatePage('activities')}
                    className="text-xs font-semibold hover:underline cursor-pointer"
                    style={{ color: primary }}
                  >
                    বিস্তারিত →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {bundle.coCurricular.clubs.slice(0, 6).map((c) => (
                    <article
                      key={c.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 space-y-1"
                    >
                      <h3 className="text-sm font-bold text-slate-900">{c.nameBn}</h3>
                      {c.motto && <div className="text-xs text-slate-600">{c.motto}</div>}
                      {c.moderatorNameBn && (
                        <div className="text-[11px] text-slate-500">
                          দায়িত্বপ্রাপ্ত: {c.moderatorNameBn}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            );
          }

          if (sec.key === 'achievements_preview' && bundle.achievements.length > 0) {
            return (
              <section key="achievements_preview" className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h2 className="text-base font-bold text-slate-900">উল্লেখযোগ্য অর্জন</h2>
                  <button
                    type="button"
                    onClick={() => navigatePage('achievements')}
                    className="text-xs font-semibold hover:underline cursor-pointer"
                    style={{ color: primary }}
                  >
                    সকল অর্জন →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {bundle.achievements.slice(0, 3).map((a) => (
                    <article
                      key={a.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5"
                    >
                      <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">
                        {toBnDigits(a.year)}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">{a.titleBn}</h3>
                      <p className="text-xs text-slate-600">{a.descriptionBn}</p>
                    </article>
                  ))}
                </div>
              </section>
            );
          }

          if (sec.key === 'gallery_preview' && bundle.gallery.length > 0) {
            return (
              <section key="gallery_preview" className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h2 className="text-base font-bold text-slate-900">ফটো গ্যালারি</h2>
                  <button
                    type="button"
                    onClick={() => navigatePage('gallery')}
                    className="text-xs font-semibold hover:underline cursor-pointer"
                    style={{ color: primary }}
                  >
                    সম্পূর্ণ গ্যালারি →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {bundle.gallery.slice(0, 6).map((g) => (
                    <figure
                      key={g.id}
                      className="bg-white border border-slate-200 rounded-xl p-2 space-y-1.5"
                    >
                      <img
                        src={g.imageUrl}
                        alt={g.titleBn}
                        className="w-full h-40 object-cover rounded-lg"
                      />
                      <figcaption className="text-xs font-semibold text-slate-800 px-1">
                        {g.titleBn}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            );
          }

          return null;
        })}
      </div>
    );
  };

  const renderPageContent = () => {
    if (activeCustomSlug) {
      const cp = bundle.customPages.find((p) => p.slug === activeCustomSlug);
      if (cp) {
        return (
          <article className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-slate-900">{cp.titleBn}</h2>
            <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
              {cp.bodyBn}
            </p>
          </article>
        );
      }
    }

    switch (activePage) {
      case 'home':
        return renderHomeSections();

      case 'about':
        return (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-lg font-bold text-slate-900 border-b border-slate-200 pb-2">
              প্রতিষ্ঠান পরিচিতি ও ইতিহাস
            </h2>
            {nar.aboutSummaryBn && (
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {nar.aboutSummaryBn}
              </p>
            )}
            {nar.historyBn && (
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900">ইতিহাস</h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {nar.historyBn}
                </p>
              </div>
            )}
            {(nar.missionBn || nar.visionBn) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {nar.missionBn && (
                  <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <h3 className="text-sm font-bold text-slate-900">লক্ষ্য (Mission)</h3>
                    <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line">
                      {nar.missionBn}
                    </p>
                  </div>
                )}
                {nar.visionBn && (
                  <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <h3 className="text-sm font-bold text-slate-900">উদ্দেশ্য (Vision)</h3>
                    <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line">
                      {nar.visionBn}
                    </p>
                  </div>
                )}
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm border-collapse">
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <th className="py-2 px-3 bg-slate-50 text-left font-semibold text-slate-700 w-44">
                      প্রতিষ্ঠানের নাম
                    </th>
                    <td className="py-2 px-3 text-slate-900">{inst.nameBn}</td>
                  </tr>
                  {inst.eiin && (
                    <tr>
                      <th className="py-2 px-3 bg-slate-50 text-left font-semibold text-slate-700">
                        EIIN নম্বর
                      </th>
                      <td className="py-2 px-3 text-slate-900">{toBnDigits(inst.eiin)}</td>
                    </tr>
                  )}
                  {inst.mpoCode && (
                    <tr>
                      <th className="py-2 px-3 bg-slate-50 text-left font-semibold text-slate-700">
                        MPO কোড
                      </th>
                      <td className="py-2 px-3 text-slate-900">{toBnDigits(inst.mpoCode)}</td>
                    </tr>
                  )}
                  {inst.established && (
                    <tr>
                      <th className="py-2 px-3 bg-slate-50 text-left font-semibold text-slate-700">
                        স্থাপিত
                      </th>
                      <td className="py-2 px-3 text-slate-900">{toBnDigits(inst.established)}</td>
                    </tr>
                  )}
                  {inst.board && (
                    <tr>
                      <th className="py-2 px-3 bg-slate-50 text-left font-semibold text-slate-700">
                        শিক্ষা বোর্ড
                      </th>
                      <td className="py-2 px-3 text-slate-900">{inst.board}</td>
                    </tr>
                  )}
                  {inst.addressBn && (
                    <tr>
                      <th className="py-2 px-3 bg-slate-50 text-left font-semibold text-slate-700">
                        ঠিকানা
                      </th>
                      <td className="py-2 px-3 text-slate-900">{inst.addressBn}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );

      case 'messages':
        return (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">প্রাতিষ্ঠানিক বাণী</h2>
            {!bundle.headOfInstitution?.messageBn && !bundle.chairman?.messageBn ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                কোনো বাণী এখনো যুক্ত করা হয়নি।
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bundle.headOfInstitution?.messageBn && (
                  <article className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      {bundle.headOfInstitution.nameBn} — {bundle.headOfInstitution.designationBn}
                    </h3>
                    <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {bundle.headOfInstitution.messageBn}
                    </p>
                  </article>
                )}
                {bundle.chairman?.messageBn && (
                  <article className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      {bundle.chairman.nameBn} — {bundle.chairman.roleLabelBn}
                    </h3>
                    <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {bundle.chairman.messageBn}
                    </p>
                  </article>
                )}
              </div>
            )}
          </div>
        );

      case 'teachers':
        return (
          <div className="space-y-6">
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">
                কর্মরত শিক্ষক ও কর্মচারী ({toBnDigits(bundle.teachers.length)} জন)
              </h2>
              {bundle.teachers.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                  মানবসম্পদ ডাটাবেজে কোনো সক্রিয় শিক্ষক/কর্মচারী নেই।
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {bundle.teachers.map((t) => (
                    <article
                      key={t.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3"
                    >
                      {t.photoUrl ? (
                        <img
                          src={t.photoUrl}
                          alt={t.nameBn}
                          className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                          <Users className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <h3 className="text-sm font-bold text-slate-900">{t.nameBn}</h3>
                        <div className="text-xs font-medium text-slate-700">{t.designationBn}</div>
                        {t.departmentOrSubject && (
                          <div className="text-[11px] text-slate-500">
                            বিষয়/বিভাগ: {t.departmentOrSubject}
                          </div>
                        )}
                        {t.qualificationSummary && (
                          <div className="text-[11px] text-slate-500">
                            শিক্ষাগত যোগ্যতা: {t.qualificationSummary}
                          </div>
                        )}
                        {t.publicContactPhone && (
                          <div className="text-[11px] text-slate-600 pt-1">
                            ফোন: {t.publicContactPhone}
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {bundle.formerTeachers.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-base font-bold text-slate-900">প্রাক্তন শিক্ষক ও কর্মচারী</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {bundle.formerTeachers.map((t) => (
                    <div
                      key={t.id}
                      className="bg-white border border-slate-200 rounded-xl p-3.5"
                    >
                      <div className="text-sm font-bold text-slate-900">{t.nameBn}</div>
                      <div className="text-xs text-slate-500">{t.designationBn}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );

      case 'committee':
        return (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-slate-900">
              {bundle.activeCommittee?.titleBn || 'বিদ্যালয় পরিচালনা পর্ষদ'}
              {bundle.activeCommittee?.year ? ` (${toBnDigits(bundle.activeCommittee.year)})` : ''}
            </h2>
            {!bundle.activeCommittee ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                কমিটি ব্যবস্থাপনায় কোনো সক্রিয় পরিচালনা পর্ষদ যুক্ত নেই।
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {bundle.activeCommittee.members.map((m) => (
                  <article
                    key={m.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3"
                  >
                    {m.photoUrl ? (
                      <img
                        src={m.photoUrl}
                        alt={m.nameBn}
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                        <Shield className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900">{m.nameBn}</h3>
                      <div className="text-xs font-medium text-slate-700">{m.roleLabelBn}</div>
                      {m.profession && (
                        <div className="text-[11px] text-slate-500">{m.profession}</div>
                      )}
                      {m.publicContactPhone && (
                        <div className="text-[11px] text-slate-600 mt-1">
                          ফোন: {m.publicContactPhone}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        );

      case 'academics':
        return (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-slate-900">একাডেমিক শ্রেণি ও পাঠ্যক্রম</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {bundle.academics.classes.map((c) => (
                <article
                  key={c.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5"
                >
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-slate-500" />
                    <span>{c.nameBn}</span>
                  </h3>
                  {c.sectionsBn.length > 0 && (
                    <div className="text-xs text-slate-600">
                      শাখা: {c.sectionsBn.join(', ')}
                    </div>
                  )}
                  {c.subjectsBn.length > 0 && (
                    <div className="text-xs text-slate-600">
                      পাঠ্যবিষয়: {c.subjectsBn.join(', ')}
                    </div>
                  )}
                </article>
              ))}
            </div>

            {bundle.studentStats.byClass.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-sm font-bold text-slate-900">
                  শ্রেণিভিত্তিক শিক্ষার্থী পরিসংখ্যান (মোট: {toBnDigits(bundle.studentStats.totalStudents)} জন)
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="py-2.5 px-4 text-left">শ্রেণি</th>
                        <th className="py-2.5 px-4 text-right">ছাত্র</th>
                        <th className="py-2.5 px-4 text-right">ছাত্রী</th>
                        <th className="py-2.5 px-4 text-right">মোট</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bundle.studentStats.byClass.map((s) => (
                        <tr key={s.classId}>
                          <td className="py-2 px-4 font-semibold text-slate-900">{s.classNameBn}</td>
                          <td className="py-2 px-4 text-right">{toBnDigits(s.maleCount)}</td>
                          <td className="py-2 px-4 text-right">{toBnDigits(s.femaleCount)}</td>
                          <td className="py-2 px-4 text-right font-bold">{toBnDigits(s.totalStudents)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        );

      case 'routines': {
        const classRoutine = bundle.classRoutine;
        const routineEntries = (classRoutine?.entries || []).filter(
          (e) => e.dayOfWeek === 'all' || !e.dayOfWeek
        );
        const allEntries =
          routineEntries.length > 0 ? routineEntries : classRoutine?.entries || [];
        const periods = [...(classRoutine?.config?.periods || [])].sort(
          (a, b) => a.order - b.order
        );
        const breakAfterOrder = classRoutine?.config?.breakAfterPeriodOrder ?? 5;
        const beforeBreak = periods.filter((p) => p.order <= breakAfterOrder);
        const afterBreak = periods.filter((p) => p.order > breakAfterOrder);

        // Derive classes from bundle.academics.classes or routine entries
        const routineClassOptions =
          bundle.academics.classes.length > 0
            ? bundle.academics.classes.map((c) => ({ id: c.id, nameBn: c.nameBn }))
            : Array.from(
                new Map(allEntries.map((e) => [e.classId, { id: e.classId, nameBn: e.classNameBn }])).values()
              );

        const activeClassId =
          routineClassOptions.find((c) => c.id === selectedRoutineClassId)?.id ||
          routineClassOptions[0]?.id ||
          '';

        const classEntries = allEntries.filter((e) => e.classId === activeClassId);
        const sectionNamesForClass = Array.from(
          new Set(classEntries.map((e) => e.sectionNameBn).filter(Boolean) as string[])
        );

        const uniqueTeachers = Array.from(
          new Map(allEntries.map((e) => [e.teacherId, e.teacherNameBn])).entries()
        );

        return (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">ক্লাস ও পরীক্ষার রুটিন</h2>
                {classRoutine?.config?.titleBn && (
                  <p className="text-xs text-slate-500 mt-0.5">{classRoutine.config.titleBn}</p>
                )}
              </div>

              {allEntries.length > 0 && classRoutine?.config && (
                <button
                  type="button"
                  onClick={() =>
                    exportPublicClassRoutinePdf({
                      institutionName: inst.nameBn || inst.name,
                      institutionLogo: inst.logoUrl,
                      established: inst.established,
                      addressLine: inst.addressBn,
                      headmasterName: bundle.headOfInstitution?.nameBn,
                      headmasterTitle: bundle.headOfInstitution?.designationBn,
                      config: classRoutine.config,
                      entries: allEntries,
                    })
                  }
                  className="px-3.5 py-2 rounded-lg text-xs font-bold text-white inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                  style={{ backgroundColor: accent }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ক্লাস রুটিন PDF</span>
                </button>
              )}
            </div>

            {/* Clean Sub-tabs */}
            <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setRoutineViewTab('student')}
                className={`flex-1 min-w-[140px] py-2 px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  routineViewTab === 'student'
                    ? 'text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
                style={routineViewTab === 'student' ? { backgroundColor: primary } : undefined}
              >
                ক্লাস অনুযায়ী রুটিন (শিক্ষার্থীদের জন্য)
              </button>
              <button
                type="button"
                onClick={() => setRoutineViewTab('master')}
                className={`flex-1 min-w-[140px] py-2 px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  routineViewTab === 'master'
                    ? 'text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
                style={routineViewTab === 'master' ? { backgroundColor: primary } : undefined}
              >
                শিক্ষকভিত্তিক মাস্টার রুটিন
              </button>
              <button
                type="button"
                onClick={() => setRoutineViewTab('exam')}
                className={`flex-1 min-w-[120px] py-2 px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  routineViewTab === 'exam'
                    ? 'text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
                style={routineViewTab === 'exam' ? { backgroundColor: primary } : undefined}
              >
                পরীক্ষার রুটিন
              </button>
            </div>

            {/* TAB 1: STUDENT-FRIENDLY CLASS ROUTINE */}
            {routineViewTab === 'student' && (
              <div className="space-y-4">
                {allEntries.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                    বর্তমানে কোনো ক্লাস রুটিন প্রকাশিত নেই।
                  </div>
                ) : (
                  <>
                    {/* Easy Class Pills */}
                    <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                      <div className="text-xs font-bold text-slate-700">
                        তোমার শ্রেণি নির্বাচন করো:
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {routineClassOptions.map((cls) => {
                          const isSelected = cls.id === activeClassId;
                          return (
                            <button
                              key={cls.id}
                              type="button"
                              onClick={() => {
                                setSelectedRoutineClassId(cls.id);
                                setSelectedRoutineSection('all');
                              }}
                              className={`px-3.5 py-2 rounded-lg text-xs font-bold border cursor-pointer transition-all ${
                                isSelected
                                  ? 'text-white border-transparent shadow-xs'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                              style={isSelected ? { backgroundColor: accent } : undefined}
                            >
                              {cls.nameBn}
                            </button>
                          );
                        })}
                      </div>

                      {sectionNamesForClass.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="text-[11px] font-semibold text-slate-500">শাখা:</span>
                          <button
                            type="button"
                            onClick={() => setSelectedRoutineSection('all')}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                              selectedRoutineSection === 'all'
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            সকল শাখা
                          </button>
                          {sectionNamesForClass.map((sec) => (
                            <button
                              key={sec}
                              type="button"
                              onClick={() => setSelectedRoutineSection(sec)}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                                selectedRoutineSection === sec
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {sec}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Period-by-Period Cards (Mobile & PC Easy Reading) */}
                    <div className="space-y-2.5">
                      {periods.map((p) => {
                        const slotMatches = classEntries.filter(
                          (e) =>
                            e.periodId === p.id &&
                            (selectedRoutineSection === 'all' ||
                              !e.sectionNameBn ||
                              e.sectionNameBn === selectedRoutineSection)
                        );
                        return (
                          <React.Fragment key={p.id}>
                            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <span
                                  className="px-3 py-1.5 rounded-lg text-xs font-extrabold text-white shrink-0"
                                  style={{ backgroundColor: primary }}
                                >
                                  {p.labelBn} পিরিয়ড
                                </span>
                                <span className="text-xs font-semibold text-slate-600 inline-flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                                  {toBnDigits(p.startTime)} - {toBnDigits(p.endTime)}
                                </span>
                              </div>

                              <div className="flex flex-wrap gap-2">
                                {slotMatches.length === 0 ? (
                                  <span className="text-xs text-slate-400">বিরতি / নির্ধারিত ক্লাস নেই</span>
                                ) : (
                                  slotMatches.map((m) => (
                                    <div
                                      key={m.id}
                                      className="px-3.5 py-2 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs"
                                    >
                                      <div className="font-bold text-slate-900">
                                        {m.subjectNameBn}
                                        {m.sectionNameBn ? ` (${m.sectionNameBn})` : ''}
                                      </div>
                                      <div className="text-[11px] text-emerald-800 mt-0.5">
                                        শিক্ষক: {m.teacherNameBn}
                                        {m.roomNo ? ` • কক্ষ: ${toBnDigits(m.roomNo)}` : ''}
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>

                            {p.order === breakAfterOrder && (
                              <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-center text-xs font-bold text-amber-900">
                                ☕ {classRoutine?.config?.breakLabelBn || 'বিরতি'} (
                                {toBnDigits(classRoutine?.config?.breakTimeBn || '')})
                              </div>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 2: MASTER TEACHER MATRIX (PDF STRUCTURE) */}
            {routineViewTab === 'master' && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                {allEntries.length === 0 ? (
                  <div className="p-6 text-sm text-slate-500">
                    বর্তমানে কোনো মাস্টার ক্লাস রুটিন প্রকাশিত নেই।
                  </div>
                ) : (
                  <table className="min-w-[820px] w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-emerald-50 text-emerald-900">
                        <th className="border border-slate-200 px-2 py-2.5 text-center w-10">ক্রম</th>
                        <th className="border border-slate-200 px-3 py-2.5 text-left sticky left-0 bg-emerald-50 z-10">
                          শিক্ষকগণের নাম
                        </th>
                        {beforeBreak.map((p) => (
                          <th key={p.id} className="border border-slate-200 px-2 py-2 text-center">
                            <div className="font-bold">{p.labelBn}</div>
                            <div className="text-[10px] text-emerald-700 font-normal">
                              {toBnDigits(p.startTime)}-{toBnDigits(p.endTime)}
                            </div>
                          </th>
                        ))}
                        <th className="border border-slate-200 px-1.5 py-2 w-9 bg-amber-100 text-amber-900 text-center">
                          {classRoutine?.config?.breakLabelBn || 'বিরতি'}
                        </th>
                        {afterBreak.map((p) => (
                          <th key={p.id} className="border border-slate-200 px-2 py-2 text-center">
                            <div className="font-bold">{p.labelBn}</div>
                            <div className="text-[10px] text-emerald-700 font-normal">
                              {toBnDigits(p.startTime)}-{toBnDigits(p.endTime)}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {uniqueTeachers.map(([teacherId, teacherName], idx) => (
                        <tr key={teacherId} className={idx % 2 === 1 ? 'bg-slate-50/50' : 'bg-white'}>
                          <td className="border border-slate-200 px-2 py-2 text-center font-semibold">
                            {toBnDigits(idx + 1)}
                          </td>
                          <td className="border border-slate-200 px-3 py-2 font-bold text-slate-900 sticky left-0 bg-inherit z-10">
                            {teacherName}
                          </td>
                          {beforeBreak.map((p) => {
                            const entry = allEntries.find(
                              (e) => e.teacherId === teacherId && e.periodId === p.id
                            );
                            return (
                              <td key={p.id} className="border border-slate-200 px-2 py-2 text-center">
                                {entry ? (
                                  <div>
                                    <div className="font-bold text-slate-900">{entry.subjectNameBn}</div>
                                    <div className="text-[10px] text-slate-500">
                                      {entry.classNameBn}
                                      {entry.sectionNameBn ? ` (${entry.sectionNameBn})` : ''}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            );
                          })}
                          {idx === 0 && (
                            <td
                              rowSpan={uniqueTeachers.length}
                              className="border border-slate-200 bg-amber-50 text-amber-800 text-center align-middle px-1"
                            >
                              <div
                                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                                className="mx-auto font-bold text-[10.5px] whitespace-nowrap"
                              >
                                {classRoutine?.config?.breakLabelBn || 'বিরতি'}{' '}
                                {toBnDigits(classRoutine?.config?.breakTimeBn || '')}
                              </div>
                            </td>
                          )}
                          {afterBreak.map((p) => {
                            const entry = allEntries.find(
                              (e) => e.teacherId === teacherId && e.periodId === p.id
                            );
                            return (
                              <td key={p.id} className="border border-slate-200 px-2 py-2 text-center">
                                {entry ? (
                                  <div>
                                    <div className="font-bold text-slate-900">{entry.subjectNameBn}</div>
                                    <div className="text-[10px] text-slate-500">
                                      {entry.classNameBn}
                                      {entry.sectionNameBn ? ` (${entry.sectionNameBn})` : ''}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* TAB 3: EXAM ROUTINE */}
            {routineViewTab === 'exam' && (
              <>
                {bundle.examRoutines.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                    বর্তমানে কোনো পরীক্ষার রুটিন প্রকাশিত নেই।
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-xs sm:text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-2.5 px-3 text-left">পরীক্ষা</th>
                          <th className="py-2.5 px-3 text-left">শ্রেণি</th>
                          <th className="py-2.5 px-3 text-left">বিষয়</th>
                          <th className="py-2.5 px-3 text-left">তারিখ</th>
                          <th className="py-2.5 px-3 text-left">সময়</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {bundle.examRoutines.map((r) => (
                          <tr key={r.id}>
                            <td className="py-2 px-3">{r.examNameBn}</td>
                            <td className="py-2 px-3 font-medium">{r.classNameBn}</td>
                            <td className="py-2 px-3">{r.subjectNameBn}</td>
                            <td className="py-2 px-3">{toBnDigits(r.examDate)}</td>
                            <td className="py-2 px-3">
                              {[r.startTime, r.endTime].filter(Boolean).join(' - ') || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        );
      }

      case 'notices':
        return (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">নোটিশ বোর্ড</h2>
              <div className="relative max-w-xs w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={noticeQuery}
                  onChange={(e) => setNoticeQuery(e.target.value)}
                  placeholder="নোটিশ খুঁজুন..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>
            {filteredNotices.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                কোনো প্রকাশিত নোটিশ পাওয়া যায়নি।
              </div>
            ) : (
              <div className="space-y-3">
                {filteredNotices.map((n) => {
                  const expanded = selectedNoticeId === n.id;
                  return (
                    <article
                      key={n.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5" />
                          <span>{toBnDigits(n.publishDate)}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedNoticeId(expanded ? null : n.id)}
                          className="text-xs font-semibold cursor-pointer"
                          style={{ color: primary }}
                        >
                          {expanded ? 'সংক্ষিপ্ত করুন' : 'বিস্তারিত পড়ুন'}
                        </button>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">{n.titleBn}</h3>
                      <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line">
                        {expanded ? n.bodyBn : n.summaryBn || n.bodyBn.slice(0, 180)}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        );

      case 'results':
        return (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">প্রকাশিত ফলাফল সারসংক্ষেপ</h2>
            {bundle.publishedResults.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                অনুমোদিত ও প্রকাশিত পরীক্ষার ফলাফল এখনো যুক্ত হয়নি।
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3 text-left">পরীক্ষা</th>
                      <th className="py-2.5 px-3 text-left">শিক্ষাবর্ষ</th>
                      <th className="py-2.5 px-3 text-right">পরীক্ষার্থী</th>
                      <th className="py-2.5 px-3 text-right">উত্তীর্ণ</th>
                      <th className="py-2.5 px-3 text-right">পাশের হার</th>
                      <th className="py-2.5 px-3 text-right">জিপিএ-৫</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bundle.publishedResults.map((r) => (
                      <tr key={r.examId}>
                        <td className="py-2 px-3 font-semibold text-slate-900">{r.examNameBn}</td>
                        <td className="py-2 px-3">{toBnDigits(r.year)}</td>
                        <td className="py-2 px-3 text-right">{toBnDigits(r.totalExaminees)}</td>
                        <td className="py-2 px-3 text-right">{toBnDigits(r.totalPassed)}</td>
                        <td className="py-2 px-3 text-right font-bold">
                          {toBnDigits(r.passRatePercent)}%
                        </td>
                        <td className="py-2 px-3 text-right">{toBnDigits(r.gpa5Count)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );

      case 'admission':
        return (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 border-b border-slate-200 pb-2">
              ভর্তি তথ্য ও নির্দেশিকা
            </h2>
            {nar.admissionCircularBn ? (
              <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                {nar.admissionCircularBn}
              </p>
            ) : (
              <p className="text-sm text-slate-500">ভর্তি বিজ্ঞপ্তি প্রকাশের অপেক্ষায় রয়েছে।</p>
            )}
            {nar.admissionSeatInfoBn && (
              <div className="space-y-1 pt-2">
                <h3 className="text-sm font-bold text-slate-900">আসন ও যোগ্যতা</h3>
                <p className="text-sm text-slate-700 whitespace-pre-line">
                  {nar.admissionSeatInfoBn}
                </p>
              </div>
            )}
            {bundle.fees.length > 0 && (
              <div className="pt-2 space-y-2">
                <h3 className="text-sm font-bold text-slate-900">নির্ধারিত ফি কাঠামো</h3>
                <table className="w-full text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="py-2 px-3 text-left">ফি খাত</th>
                      <th className="py-2 px-3 text-right">পরিমাণ (টাকা)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bundle.fees.map((f) => (
                      <tr key={f.id}>
                        <td className="py-2 px-3">{f.nameBn}</td>
                        <td className="py-2 px-3 text-right font-semibold">
                          {toBnDigits(f.amountBdt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );

      case 'calendar':
        return (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-slate-500" />
              <span>একাডেমিক ক্যালেন্ডার ও ছুটি</span>
            </h2>
            {bundle.calendar.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                ক্যালেন্ডার তথ্য হালনাগাদ করা হচ্ছে।
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3 text-left">তারিখ</th>
                      <th className="py-2.5 px-3 text-left">বিবরণ</th>
                      <th className="py-2.5 px-3 text-left">ধরণ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bundle.calendar.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2 px-3 font-medium">{toBnDigits(c.date)}</td>
                        <td className="py-2 px-3">{c.titleBn}</td>
                        <td className="py-2 px-3 text-xs text-slate-600">
                          {c.category === 'holiday'
                            ? 'ছুটি'
                            : c.category === 'exam'
                            ? 'পরীক্ষা'
                            : 'সহ-পাঠক্রমিক'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );

      case 'activities':
        return (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">সহ-পাঠক্রমিক ক্লাব ও কার্যক্রম</h2>
            {bundle.coCurricular.clubs.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                সক্রিয় সহ-পাঠক্রমিক ক্লাবের তথ্য এখনো যুক্ত হয়নি।
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {bundle.coCurricular.clubs.map((c) => (
                  <article
                    key={c.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5"
                  >
                    <h3 className="text-sm font-bold text-slate-900">{c.nameBn}</h3>
                    {c.motto && <div className="text-xs font-medium text-slate-600">{c.motto}</div>}
                    {c.descriptionBn && (
                      <p className="text-xs text-slate-600">{c.descriptionBn}</p>
                    )}
                    {c.moderatorNameBn && (
                      <div className="text-[11px] text-slate-500">
                        দায়িত্বপ্রাপ্ত শিক্ষক: {c.moderatorNameBn}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        );

      case 'gallery':
        return (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">ফটো গ্যালারি</h2>
            {bundle.gallery.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                অনুমোদিত কোনো ছবি এখনো প্রকাশিত হয়নি।
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {bundle.gallery.map((g) => (
                  <figure
                    key={g.id}
                    className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5"
                  >
                    <img
                      src={g.imageUrl}
                      alt={g.titleBn}
                      className="w-full h-44 object-cover rounded-lg"
                    />
                    <figcaption className="text-sm font-bold text-slate-900 px-1">
                      {g.titleBn}
                    </figcaption>
                    {g.captionBn && (
                      <div className="text-xs text-slate-600 px-1">{g.captionBn}</div>
                    )}
                  </figure>
                ))}
              </div>
            )}
          </div>
        );

      case 'achievements':
        return (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-slate-500" />
              <span>প্রাতিষ্ঠানিক অর্জনসমূহ</span>
            </h2>
            {bundle.achievements.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                প্রাতিষ্ঠানিক অর্জনের তথ্য এখনো যুক্ত হয়নি।
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {bundle.achievements.map((a) => (
                  <article
                    key={a.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5"
                  >
                    <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">
                      {toBnDigits(a.year)}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">{a.titleBn}</h3>
                    <p className="text-xs sm:text-sm text-slate-600">{a.descriptionBn}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        );

      case 'contact':
        return (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-slate-900 border-b border-slate-200 pb-2">
              যোগাযোগ
            </h2>
            <p className="text-sm font-bold text-slate-900">{inst.nameBn}</p>
            {inst.addressBn && (
              <p className="text-xs sm:text-sm text-slate-700 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
                <span>{inst.addressBn}</span>
              </p>
            )}
            {inst.officialPhone && (
              <p className="text-xs sm:text-sm text-slate-700 flex items-center gap-2">
                <Phone className="w-4 h-4 text-slate-500 shrink-0" />
                <span>{inst.officialPhone}</span>
              </p>
            )}
            {inst.officialEmail && (
              <p className="text-xs sm:text-sm text-slate-700 flex items-center gap-2">
                <Mail className="w-4 h-4 text-slate-500 shrink-0" />
                <span>{inst.officialEmail}</span>
              </p>
            )}
            {nar.contactHoursBn && (
              <p className="text-xs text-slate-600 pt-1">অফিস সময়: {nar.contactHoursBn}</p>
            )}
            <div className="pt-2 flex flex-wrap gap-2">
              <a
                href={nar.socialFacebookUrl || BRANDING.facebookPage}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold hover:bg-blue-100"
              >
                <Facebook className="w-3.5 h-3.5" />
                <span>ফেইসবুক পেইজ</span>
              </a>
              <a
                href={nar.socialFacebookGroupUrl || BRANDING.facebookGroup}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold hover:bg-indigo-100"
              >
                <Users className="w-3.5 h-3.5" />
                <span>ফেইসবুক গ্রুপ</span>
              </a>
            </div>
          </div>
        );

      case 'privacy':
        return (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-slate-900">গোপনীয়তা নীতি (Privacy Policy)</h2>
            <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
              {nar.privacyPolicyBn}
            </p>
          </div>
        );

      case 'accessibility':
        return (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-slate-900">
              প্রবেশগম্যতা ঘোষণা (Accessibility)
            </h2>
            <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
              {nar.accessibilityStatementBn}
            </p>
          </div>
        );

      default:
        return renderHomeSections();
    }
  };

  return (
    <div
      className="min-h-full bg-slate-50 text-slate-900 flex flex-col"
      style={{ fontFamily }}
    >
      {/* Institutional Header */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {inst.logoUrl && (
              <img
                src={inst.logoUrl}
                alt={inst.nameBn}
                className="w-12 h-12 sm:w-14 sm:h-14 object-contain rounded-lg border border-slate-200 p-1 bg-white shrink-0"
              />
            )}
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-bold text-slate-900 leading-tight truncate">
                {inst.nameBn || inst.name || 'প্রতিষ্ঠানের নাম'}
              </h1>
              <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                {bundle.appearance.showAddressInHeader && inst.addressBn && (
                  <span>{inst.addressBn}</span>
                )}
                {bundle.appearance.showEiinInHeader && inst.eiin && (
                  <span className="font-semibold text-slate-700">
                    EIIN: {toBnDigits(inst.eiin)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
            aria-label="Toggle navigation"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Navigation Bar */}
        <nav aria-label="প্রাতিষ্ঠানিক ওয়েবসাইট নেভিগেশন" style={{ backgroundColor: primary }}>
          <div className="max-w-6xl mx-auto px-4">
            <div
              className={`${
                mobileNavOpen ? 'flex' : 'hidden'
              } md:flex flex-col md:flex-row md:flex-wrap md:items-center gap-0.5 py-1.5`}
            >
              {visibleNav.map((item) => {
                const isActive = !activeCustomSlug && activePage === item.pageKey;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => navigatePage(item.pageKey)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'text-white/90 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {item.labelBn}
                  </button>
                );
              })}
              {bundle.customPages.map((cp) => (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => {
                    setActiveCustomSlug(cp.slug);
                    setMobileNavOpen(false);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold text-left transition-colors cursor-pointer ${
                    activeCustomSlug === cp.slug
                      ? 'bg-white/20 text-white'
                      : 'text-white/90 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {cp.titleBn}
                </button>
              ))}
            </div>
          </div>
        </nav>

        {/* Notice Ticker (Only rendered when enabled & real published notices exist) */}
        {bundle.appearance.showNoticeTicker && bundle.notices.length > 0 && (
          <div className="bg-slate-100 border-b border-slate-200">
            <div className="max-w-6xl mx-auto px-4 py-2 flex items-center gap-3 overflow-x-auto whitespace-nowrap text-xs">
              <span
                className="px-2 py-0.5 rounded text-[11px] font-bold text-white shrink-0"
                style={{ backgroundColor: accent }}
              >
                নোটিশ
              </span>
              {bundle.notices.slice(0, 5).map((n, idx) => (
                <React.Fragment key={n.id}>
                  {idx > 0 && <span className="text-slate-300">•</span>}
                  <button
                    type="button"
                    onClick={() => navigatePage('notices')}
                    className="text-slate-800 hover:underline font-medium cursor-pointer"
                  >
                    {n.titleBn}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-7">
        {activePage !== 'home' && !activeCustomSlug && (
          <div className="text-[11px] text-slate-500 mb-3">
            <button
              type="button"
              onClick={() => navigatePage('home')}
              className="hover:underline cursor-pointer"
            >
              প্রচ্ছদ
            </button>{' '}
            › <span className="font-semibold text-slate-700">{WEBSITE_PAGE_LABELS_BN[activePage]}</span>
          </div>
        )}
        {renderPageContent()}
      </main>

      {/* Institutional Footer */}
      <footer className="bg-slate-900 text-slate-300 text-xs mt-8">
        <div className="max-w-6xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-1.5">
            <div className="font-bold text-white text-sm">{inst.nameBn}</div>
            {inst.addressBn && <p className="text-slate-400">{inst.addressBn}</p>}
            {inst.officialPhone && <p>ফোন: {inst.officialPhone}</p>}
            {inst.officialEmail && <p>ইমেইল: {inst.officialEmail}</p>}
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-white">গুরুত্বপূর্ণ লিংক</div>
            <div className="flex flex-col items-start gap-1">
              {(['notices', 'teachers', 'academics', 'calendar', 'routines'] as WebsitePageKey[])
                .filter((k) => bundle.enabledPages[k])
                .map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => navigatePage(k)}
                    className="text-slate-300 hover:text-white hover:underline cursor-pointer"
                  >
                    {WEBSITE_PAGE_LABELS_BN[k]}
                  </button>
                ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-white">নীতিমালা ও পোর্টাল</div>
            <div className="flex flex-col items-start gap-1">
              <a
                href={nar.socialFacebookUrl || BRANDING.facebookPage}
                target="_blank"
                rel="noreferrer"
                className="text-slate-300 hover:text-white hover:underline inline-flex items-center gap-1"
              >
                <Facebook className="w-3 h-3" />
                <span>ফেইসবুক পেইজ</span>
              </a>
              <a
                href={nar.socialFacebookGroupUrl || BRANDING.facebookGroup}
                target="_blank"
                rel="noreferrer"
                className="text-slate-300 hover:text-white hover:underline inline-flex items-center gap-1"
              >
                <Users className="w-3 h-3" />
                <span>ফেইসবুক গ্রুপ</span>
              </a>
              <button
                type="button"
                onClick={() => navigatePage('privacy')}
                className="text-slate-300 hover:text-white hover:underline cursor-pointer"
              >
                গোপনীয়তা নীতি
              </button>
              <button
                type="button"
                onClick={() => navigatePage('accessibility')}
                className="text-slate-300 hover:text-white hover:underline cursor-pointer"
              >
                প্রবেশগম্যতা ঘোষণা
              </button>
              {mode === 'public' && onRequestAdminLogin && (
                <button
                  type="button"
                  onClick={onRequestAdminLogin}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-white mt-2 cursor-pointer"
                >
                  <Lock className="w-3 h-3" />
                  <span>বিদ্যাগৃহ অ্যাডমিন লগইন</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-800">
          <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>
              © {toBnDigits(new Date().getFullYear())} {inst.nameBn}
            </span>
            <span>{bundle.appearance.footerNoteBn || 'বিদ্যাগৃহ প্রাতিষ্ঠানিক ওয়েব পোর্টাল'}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
