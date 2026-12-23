import { PublicWebsiteBundle, WebsitePageKey } from '../types/website';
import { verifyNoPrivateDataLeakage, WEBSITE_PAGE_LABELS_BN } from './websitePublicProjector';

export interface StaticBuildArtifact {
  files: Record<string, string>;
  contentHash: string;
  generatedAt: string;
  pageCount: number;
  totalBytes: number;
}

function escapeHtml(raw?: string): string {
  return (raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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

function normalizeBaseUrl(raw?: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function pageSlugPath(page: WebsitePageKey): string {
  return page === 'home' ? '/' : `/${page}/`;
}

function buildEducationalOrgJsonLd(bundle: PublicWebsiteBundle): string {
  const siteUrl = normalizeBaseUrl(bundle.seo.siteUrl || bundle.institution.officialWebsite);
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'School',
    name: bundle.institution.nameBn || bundle.institution.name,
    alternateName: bundle.institution.name || undefined,
    url: siteUrl || undefined,
    telephone: bundle.institution.officialPhone || undefined,
    email: bundle.institution.officialEmail || undefined,
    identifier: bundle.institution.eiin ? `EIIN-${bundle.institution.eiin}` : undefined,
    foundingDate: bundle.institution.established || undefined,
    address: bundle.institution.addressBn
      ? {
          '@type': 'PostalAddress',
          streetAddress: bundle.institution.addressBn,
          addressCountry: 'BD',
        }
      : undefined,
  };
  // Strip undefined properties cleanly
  const clean = JSON.parse(JSON.stringify(schema));
  return JSON.stringify(clean, null, 2);
}

function buildSiteCss(bundle: PublicWebsiteBundle): string {
  const primary = bundle.appearance.primaryColor || '#0f4c5c';
  const accent = bundle.appearance.accentColor || '#047857';
  const fontFamily = `'${bundle.appearance.bengaliFont || 'Noto Serif Bengali'}', 'Hind Siliguri', system-ui, -apple-system, sans-serif`;

  return `:root {
  --site-primary: ${primary};
  --site-accent: ${accent};
  --site-bg: #f8fafc;
  --site-surface: #ffffff;
  --site-border: #e2e8f0;
  --site-text: #0f172a;
  --site-muted: #475569;
  --site-font: ${fontFamily};
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  font-family: var(--site-font);
  background: var(--site-bg);
  color: var(--site-text);
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--site-primary); text-decoration: none; }
a:hover { text-decoration: underline; }
.skip-link {
  position: absolute; left: -9999px; top: 0;
  background: var(--site-primary); color: #fff; padding: 8px 14px; z-index: 100;
}
.skip-link:focus { left: 8px; top: 8px; border-radius: 6px; }
.container { max-width: 1120px; margin: 0 auto; padding: 0 18px; }
.site-header {
  background: var(--site-surface);
  border-bottom: 1px solid var(--site-border);
}
.header-top {
  display: flex; align-items: center; justify-content: space-between;
  gap: 16px; padding: 16px 0;
}
.brand { display: flex; align-items: center; gap: 14px; }
.brand-logo {
  width: 56px; height: 56px; object-fit: contain;
  border-radius: 10px; border: 1px solid var(--site-border); padding: 4px; background: #fff;
}
.brand h1 { margin: 0; font-size: 1.35rem; color: var(--site-text); line-height: 1.25; }
.brand-meta { font-size: 0.82rem; color: var(--site-muted); margin-top: 2px; }
.site-nav {
  background: var(--site-primary);
  color: #fff;
}
.nav-inner {
  display: flex; align-items: center; flex-wrap: wrap; gap: 2px; padding: 4px 0;
}
.nav-link {
  color: rgba(255,255,255,0.92);
  padding: 9px 13px; font-size: 0.9rem; font-weight: 600; border-radius: 6px;
}
.nav-link:hover, .nav-link[aria-current="page"] {
  background: rgba(255,255,255,0.16); color: #fff; text-decoration: none;
}
.notice-ticker {
  background: #f1f5f9; border-bottom: 1px solid var(--site-border);
  padding: 8px 0; font-size: 0.86rem;
}
.ticker-row { display: flex; align-items: center; gap: 10px; overflow-x: auto; white-space: nowrap; }
.ticker-label {
  background: var(--site-accent); color: #fff; font-weight: 700;
  padding: 2px 10px; border-radius: 4px; font-size: 0.78rem; flex-shrink: 0;
}
main { padding: 28px 0 48px; min-height: 62vh; }
.section { margin-bottom: 32px; }
.section-title {
  font-size: 1.25rem; font-weight: 700; margin: 0 0 14px;
  padding-bottom: 8px; border-bottom: 2px solid var(--site-border);
  color: var(--site-text);
}
.hero-box {
  background: var(--site-surface); border: 1px solid var(--site-border);
  border-radius: 12px; padding: 28px; display: grid; gap: 16px;
}
.hero-box h2 { margin: 0; font-size: 1.6rem; color: var(--site-primary); }
.grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 18px; }
.grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
.grid-4 { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }
.card {
  background: var(--site-surface); border: 1px solid var(--site-border);
  border-radius: 10px; padding: 18px;
}
.stat-num { font-size: 1.65rem; font-weight: 800; color: var(--site-primary); }
.stat-label { font-size: 0.85rem; color: var(--site-muted); }
.person-row { display: flex; gap: 14px; align-items: flex-start; }
.avatar {
  width: 64px; height: 64px; border-radius: 8px; object-fit: cover;
  border: 1px solid var(--site-border); background: #f1f5f9; flex-shrink: 0;
}
.muted { color: var(--site-muted); font-size: 0.88rem; }
.badge {
  display: inline-block; padding: 2px 8px; border-radius: 4px;
  font-size: 0.76rem; font-weight: 600; background: #e2e8f0; color: #1e293b;
}
table { width: 100%; border-collapse: collapse; background: #fff; font-size: 0.9rem; }
th, td { padding: 10px 12px; border: 1px solid var(--site-border); text-align: left; }
th { background: #f1f5f9; font-weight: 700; }
.gallery-img { width: 100%; height: 200px; object-fit: cover; border-radius: 8px; display: block; }
.site-footer {
  background: #0f172a; color: #cbd5e1; padding: 32px 0 24px; font-size: 0.86rem;
}
.site-footer a { color: #e2e8f0; }
.footer-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 24px; }
.footer-bottom {
  margin-top: 22px; padding-top: 16px; border-top: 1px solid #1e293b;
  display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px;
}
@media (max-width: 640px) {
  .header-top { flex-direction: column; align-items: flex-start; }
  .brand h1 { font-size: 1.15rem; }
}
`;
}

function buildSiteJs(): string {
  return `document.addEventListener('DOMContentLoaded', function () {
  var filter = document.getElementById('notice-search');
  if (filter) {
    filter.addEventListener('input', function () {
      var q = filter.value.toLowerCase();
      document.querySelectorAll('[data-notice-item]').forEach(function (el) {
        var txt = (el.textContent || '').toLowerCase();
        el.style.display = !q || txt.indexOf(q) !== -1 ? '' : 'none';
      });
    });
  }
});
`;
}

function renderPageBody(bundle: PublicWebsiteBundle, page: WebsitePageKey): string {
  const inst = bundle.institution;
  const nar = bundle.narratives;

  if (page === 'home') {
    const sections = bundle.homeSections
      .filter((s) => s.visible)
      .sort((a, b) => a.order - b.order);

    const htmlParts: string[] = [];

    for (const sec of sections) {
      if (sec.key === 'hero') {
        const primarySlide = bundle.heroSlides[0];
        htmlParts.push(`<section class="section">
          <div class="hero-box">
            <h2>${escapeHtml(primarySlide?.titleBn || inst.nameBn)}</h2>
            ${(primarySlide?.subtitleBn || nar.taglineBn || nar.aboutSummaryBn)
              ? `<p class="muted">${escapeHtml(primarySlide?.subtitleBn || nar.taglineBn || nar.aboutSummaryBn)}</p>`
              : ''}
            ${primarySlide?.imageUrl
              ? `<img src="${escapeHtml(primarySlide.imageUrl)}" alt="${escapeHtml(inst.nameBn)}" style="width:100%;max-height:360px;object-fit:cover;border-radius:8px;" />`
              : ''}
          </div>
        </section>`);
      }

      if (sec.key === 'stats' && (bundle.studentStats.totalStudents > 0 || bundle.teachers.length > 0 || bundle.academics.classes.length > 0)) {
        htmlParts.push(`<section class="section">
          <div class="grid-4">
            ${bundle.studentStats.totalStudents > 0 ? `<div class="card"><div class="stat-num">${toBnDigits(bundle.studentStats.totalStudents)}</div><div class="stat-label">মোট শিক্ষার্থী</div></div>` : ''}
            ${bundle.teachers.length > 0 ? `<div class="card"><div class="stat-num">${toBnDigits(bundle.teachers.length)}</div><div class="stat-label">শিক্ষক ও কর্মচারী</div></div>` : ''}
            ${bundle.academics.classes.length > 0 ? `<div class="card"><div class="stat-num">${toBnDigits(bundle.academics.classes.length)}</div><div class="stat-label">চালু শ্রেণি</div></div>` : ''}
            ${inst.established ? `<div class="card"><div class="stat-num">${escapeHtml(toBnDigits(inst.established))}</div><div class="stat-label">স্থাপিত</div></div>` : ''}
          </div>
        </section>`);
      }

      if (sec.key === 'messages' && (bundle.headOfInstitution?.messageBn || bundle.chairman?.messageBn)) {
        htmlParts.push(`<section class="section">
          <h2 class="section-title">প্রাতিষ্ঠানিক বাণী</h2>
          <div class="grid-2">
            ${bundle.headOfInstitution?.messageBn ? `<article class="card">
              <div class="person-row">
                ${bundle.headOfInstitution.photoUrl ? `<img class="avatar" src="${escapeHtml(bundle.headOfInstitution.photoUrl)}" alt="${escapeHtml(bundle.headOfInstitution.nameBn)}" />` : ''}
                <div>
                  <h3 style="margin:0 0 2px;">${escapeHtml(bundle.headOfInstitution.nameBn)}</h3>
                  <div class="muted">${escapeHtml(bundle.headOfInstitution.designationBn)}</div>
                </div>
              </div>
              <p style="margin-top:12px;">${escapeHtml(bundle.headOfInstitution.messageBn)}</p>
            </article>` : ''}
            ${bundle.chairman?.messageBn ? `<article class="card">
              <div class="person-row">
                ${bundle.chairman.photoUrl ? `<img class="avatar" src="${escapeHtml(bundle.chairman.photoUrl)}" alt="${escapeHtml(bundle.chairman.nameBn)}" />` : ''}
                <div>
                  <h3 style="margin:0 0 2px;">${escapeHtml(bundle.chairman.nameBn)}</h3>
                  <div class="muted">${escapeHtml(bundle.chairman.roleLabelBn)}</div>
                </div>
              </div>
              <p style="margin-top:12px;">${escapeHtml(bundle.chairman.messageBn)}</p>
            </article>` : ''}
          </div>
        </section>`);
      }

      if (sec.key === 'notices_preview' && bundle.notices.length > 0) {
        htmlParts.push(`<section class="section">
          <h2 class="section-title">সাম্প্রতিক নোটিশ</h2>
          <div class="grid-2">
            ${bundle.notices.slice(0, 6).map((n) => `<article class="card">
              <div class="muted">${escapeHtml(toBnDigits(n.publishDate))}</div>
              <h3 style="margin:4px 0 6px;font-size:1rem;">${escapeHtml(n.titleBn)}</h3>
              <p class="muted" style="margin:0;">${escapeHtml(n.summaryBn || n.bodyBn.slice(0, 140))}</p>
            </article>`).join('')}
          </div>
          <p style="margin-top:12px;"><a href="/notices/">সকল নোটিশ দেখুন →</a></p>
        </section>`);
      }

      if (sec.key === 'teachers_preview' && bundle.teachers.length > 0) {
        htmlParts.push(`<section class="section">
          <h2 class="section-title">শিক্ষক মণ্ডলী</h2>
          <div class="grid-3">
            ${bundle.teachers.slice(0, 6).map((t) => `<article class="card person-row">
              ${t.photoUrl ? `<img class="avatar" src="${escapeHtml(t.photoUrl)}" alt="${escapeHtml(t.nameBn)}" />` : ''}
              <div>
                <h3 style="margin:0;font-size:0.98rem;">${escapeHtml(t.nameBn)}</h3>
                <div class="muted">${escapeHtml(t.designationBn)}</div>
                ${t.departmentOrSubject ? `<div class="muted">${escapeHtml(t.departmentOrSubject)}</div>` : ''}
              </div>
            </article>`).join('')}
          </div>
          <p style="margin-top:12px;"><a href="/teachers/">সকল শিক্ষক ও কর্মচারী →</a></p>
        </section>`);
      }

      if (sec.key === 'activities_preview' && (bundle.coCurricular.clubs.length > 0 || bundle.coCurricular.events.length > 0)) {
        htmlParts.push(`<section class="section">
          <h2 class="section-title">সহ-পাঠক্রমিক কার্যক্রম</h2>
          <div class="grid-3">
            ${bundle.coCurricular.clubs.slice(0, 6).map((c) => `<article class="card">
              <h3 style="margin:0 0 4px;font-size:1rem;">${escapeHtml(c.nameBn)}</h3>
              ${c.motto ? `<div class="muted">${escapeHtml(c.motto)}</div>` : ''}
              ${c.moderatorNameBn ? `<div class="muted">দায়িত্বপ্রাপ্ত: ${escapeHtml(c.moderatorNameBn)}</div>` : ''}
            </article>`).join('')}
          </div>
        </section>`);
      }

      if (sec.key === 'achievements_preview' && bundle.achievements.length > 0) {
        htmlParts.push(`<section class="section">
          <h2 class="section-title">উল্লেখযোগ্য অর্জন</h2>
          <div class="grid-3">
            ${bundle.achievements.slice(0, 6).map((a) => `<article class="card">
              <span class="badge">${escapeHtml(toBnDigits(a.year))}</span>
              <h3 style="margin:6px 0 4px;font-size:1rem;">${escapeHtml(a.titleBn)}</h3>
              <p class="muted" style="margin:0;">${escapeHtml(a.descriptionBn)}</p>
            </article>`).join('')}
          </div>
        </section>`);
      }

      if (sec.key === 'gallery_preview' && bundle.gallery.length > 0) {
        htmlParts.push(`<section class="section">
          <h2 class="section-title">ফটো গ্যালারি</h2>
          <div class="grid-3">
            ${bundle.gallery.slice(0, 6).map((g) => `<figure class="card" style="margin:0;padding:10px;">
              <img class="gallery-img" src="${escapeHtml(g.imageUrl)}" alt="${escapeHtml(g.titleBn)}" />
              <figcaption style="margin-top:8px;font-weight:600;font-size:0.9rem;">${escapeHtml(g.titleBn)}</figcaption>
            </figure>`).join('')}
          </div>
        </section>`);
      }
    }

    return htmlParts.join('\n');
  }

  if (page === 'about') {
    return `<section class="section card">
      <h2 class="section-title">প্রতিষ্ঠান পরিচিতি ও ইতিহাস</h2>
      ${nar.aboutSummaryBn ? `<p>${escapeHtml(nar.aboutSummaryBn)}</p>` : ''}
      ${nar.historyBn ? `<h3>ইতিহাস</h3><p>${escapeHtml(nar.historyBn)}</p>` : ''}
      ${nar.missionBn ? `<h3>লক্ষ্য (Mission)</h3><p>${escapeHtml(nar.missionBn)}</p>` : ''}
      ${nar.visionBn ? `<h3>উদ্দেশ্য (Vision)</h3><p>${escapeHtml(nar.visionBn)}</p>` : ''}
      <table style="margin-top:16px;">
        <tbody>
          <tr><th>প্রতিষ্ঠানের নাম</th><td>${escapeHtml(inst.nameBn)}</td></tr>
          ${inst.eiin ? `<tr><th>EIIN</th><td>${escapeHtml(toBnDigits(inst.eiin))}</td></tr>` : ''}
          ${inst.mpoCode ? `<tr><th>MPO কোড</th><td>${escapeHtml(toBnDigits(inst.mpoCode))}</td></tr>` : ''}
          ${inst.established ? `<tr><th>স্থাপিত</th><td>${escapeHtml(toBnDigits(inst.established))}</td></tr>` : ''}
          ${inst.board ? `<tr><th>শিক্ষা বোর্ড</th><td>${escapeHtml(inst.board)}</td></tr>` : ''}
          ${inst.addressBn ? `<tr><th>ঠিকানা</th><td>${escapeHtml(inst.addressBn)}</td></tr>` : ''}
        </tbody>
      </table>
    </section>`;
  }

  if (page === 'teachers') {
    return `<section class="section">
      <h2 class="section-title">কর্মরত শিক্ষক ও কর্মচারী (${toBnDigits(bundle.teachers.length)} জন)</h2>
      <div class="grid-3">
        ${bundle.teachers.map((t) => `<article class="card person-row">
          ${t.photoUrl ? `<img class="avatar" src="${escapeHtml(t.photoUrl)}" alt="${escapeHtml(t.nameBn)}" />` : ''}
          <div>
            <h3 style="margin:0;font-size:1rem;">${escapeHtml(t.nameBn)}</h3>
            <div class="muted">${escapeHtml(t.designationBn)}</div>
            ${t.departmentOrSubject ? `<div class="muted">বিষয়: ${escapeHtml(t.departmentOrSubject)}</div>` : ''}
            ${t.qualificationSummary ? `<div class="muted">${escapeHtml(t.qualificationSummary)}</div>` : ''}
            ${t.publicContactPhone ? `<div class="muted">যোগাযোগ: ${escapeHtml(t.publicContactPhone)}</div>` : ''}
          </div>
        </article>`).join('')}
      </div>
      ${bundle.formerTeachers.length > 0 ? `<h2 class="section-title" style="margin-top:28px;">প্রাক্তন শিক্ষকবৃন্দ</h2>
        <div class="grid-3">
          ${bundle.formerTeachers.map((t) => `<article class="card">
            <h3 style="margin:0;font-size:0.96rem;">${escapeHtml(t.nameBn)}</h3>
            <div class="muted">${escapeHtml(t.designationBn)}</div>
          </article>`).join('')}
        </div>` : ''}
    </section>`;
  }

  if (page === 'committee') {
    return `<section class="section">
      <h2 class="section-title">${escapeHtml(bundle.activeCommittee?.titleBn || 'পরিচালনা পর্ষদ')}</h2>
      ${bundle.activeCommittee ? `<div class="grid-3">
        ${bundle.activeCommittee.members.map((m) => `<article class="card person-row">
          ${m.photoUrl ? `<img class="avatar" src="${escapeHtml(m.photoUrl)}" alt="${escapeHtml(m.nameBn)}" />` : ''}
          <div>
            <h3 style="margin:0;font-size:1rem;">${escapeHtml(m.nameBn)}</h3>
            <div class="muted">${escapeHtml(m.roleLabelBn)}</div>
            ${m.profession ? `<div class="muted">${escapeHtml(m.profession)}</div>` : ''}
            ${m.publicContactPhone ? `<div class="muted">${escapeHtml(m.publicContactPhone)}</div>` : ''}
          </div>
        </article>`).join('')}
      </div>` : `<p class="muted">সক্রিয় পরিচালনা পর্ষদের তথ্য প্রকাশের জন্য অপেক্ষমাণ।</p>`}
    </section>`;
  }

  if (page === 'academics') {
    return `<section class="section">
      <h2 class="section-title">একাডেমিক শ্রেণি ও পাঠ্যক্রম</h2>
      <div class="grid-2">
        ${bundle.academics.classes.map((c) => `<article class="card">
          <h3 style="margin:0 0 6px;">${escapeHtml(c.nameBn)}</h3>
          ${c.sectionsBn.length > 0 ? `<div class="muted">শাখা: ${escapeHtml(c.sectionsBn.join(', '))}</div>` : ''}
          ${c.subjectsBn.length > 0 ? `<div class="muted" style="margin-top:6px;">বিষয়সমূহ: ${escapeHtml(c.subjectsBn.join(', '))}</div>` : ''}
        </article>`).join('')}
      </div>
      ${bundle.studentStats.byClass.length > 0 ? `<h2 class="section-title" style="margin-top:28px;">শ্রেণিভিত্তিক শিক্ষার্থী পরিসংখ্যান</h2>
        <table>
          <thead><tr><th>শ্রেণি</th><th>ছাত্র</th><th>ছাত্রী</th><th>মোট</th></tr></thead>
          <tbody>
            ${bundle.studentStats.byClass.map((s) => `<tr><td>${escapeHtml(s.classNameBn)}</td><td>${toBnDigits(s.maleCount)}</td><td>${toBnDigits(s.femaleCount)}</td><td><strong>${toBnDigits(s.totalStudents)}</strong></td></tr>`).join('')}
          </tbody>
        </table>` : ''}
    </section>`;
  }

  if (page === 'routines') {
    return `<section class="section">
      <h2 class="section-title">পরীক্ষার রুটিন</h2>
      ${bundle.examRoutines.length > 0 ? `<table>
        <thead><tr><th>পরীক্ষা</th><th>শ্রেণি</th><th>বিষয়</th><th>তারিখ</th><th>সময়</th></tr></thead>
        <tbody>
          ${bundle.examRoutines.map((r) => `<tr>
            <td>${escapeHtml(r.examNameBn)}</td>
            <td>${escapeHtml(r.classNameBn)}</td>
            <td>${escapeHtml(r.subjectNameBn)}</td>
            <td>${escapeHtml(toBnDigits(r.examDate))}</td>
            <td>${escapeHtml([r.startTime, r.endTime].filter(Boolean).join(' - ') || '—')}</td>
          </tr>`).join('')}
        </tbody>
      </table>` : `<p class="muted">বর্তমানে কোনো প্রকাশিত পরীক্ষার রুটিন নেই।</p>`}
    </section>`;
  }

  if (page === 'notices') {
    return `<section class="section">
      <h2 class="section-title">নোটিশ বোর্ড</h2>
      <input id="notice-search" type="search" placeholder="নোটিশ খুঁজুন..." style="width:100%;max-width:360px;padding:9px 12px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:16px;" />
      <div class="grid-2">
        ${bundle.notices.map((n) => `<article class="card" data-notice-item>
          <div class="muted">${escapeHtml(toBnDigits(n.publishDate))} ${n.pinned ? '• পিনকৃত' : ''}</div>
          <h3 style="margin:4px 0 8px;">${escapeHtml(n.titleBn)}</h3>
          <p style="margin:0;white-space:pre-line;">${escapeHtml(n.bodyBn)}</p>
        </article>`).join('')}
      </div>
    </section>`;
  }

  if (page === 'results') {
    return `<section class="section">
      <h2 class="section-title">প্রকাশিত ফলাফল সারসংক্ষেপ</h2>
      ${bundle.publishedResults.length > 0 ? `<table>
        <thead><tr><th>পরীক্ষা</th><th>শিক্ষাবর্ষ</th><th>মোট পরীক্ষার্থী</th><th>উত্তীর্ণ</th><th>পাশের হার</th><th>জিপিএ-৫</th></tr></thead>
        <tbody>
          ${bundle.publishedResults.map((r) => `<tr>
            <td>${escapeHtml(r.examNameBn)}</td>
            <td>${escapeHtml(toBnDigits(r.year))}</td>
            <td>${toBnDigits(r.totalExaminees)}</td>
            <td>${toBnDigits(r.totalPassed)}</td>
            <td><strong>${toBnDigits(r.passRatePercent)}%</strong></td>
            <td>${toBnDigits(r.gpa5Count)}</td>
          </tr>`).join('')}
        </tbody>
      </table>` : `<p class="muted">এখনো কোনো অনুমোদিত ফলাফল প্রকাশ করা হয়নি।</p>`}
    </section>`;
  }

  if (page === 'admission') {
    return `<section class="section card">
      <h2 class="section-title">ভর্তি তথ্য</h2>
      ${nar.admissionCircularBn ? `<p style="white-space:pre-line;">${escapeHtml(nar.admissionCircularBn)}</p>` : '<p class="muted">ভর্তি বিজ্ঞপ্তি প্রকাশের অপেক্ষায় রয়েছে।</p>'}
      ${nar.admissionSeatInfoBn ? `<h3 style="margin-top:16px;">আসন ও যোগ্যতা</h3><p style="white-space:pre-line;">${escapeHtml(nar.admissionSeatInfoBn)}</p>` : ''}
      ${bundle.fees.length > 0 ? `<h3 style="margin-top:16px;">নির্ধারিত ফি কাঠামো</h3>
        <table><thead><tr><th>খাত</th><th>পরিমাণ (টাকা)</th></tr></thead><tbody>
          ${bundle.fees.map((f) => `<tr><td>${escapeHtml(f.nameBn)}</td><td>${toBnDigits(f.amountBdt)}</td></tr>`).join('')}
        </tbody></table>` : ''}
    </section>`;
  }

  if (page === 'calendar') {
    return `<section class="section">
      <h2 class="section-title">একাডেমিক ক্যালেন্ডার ও ছুটি</h2>
      ${bundle.calendar.length > 0 ? `<table>
        <thead><tr><th>তারিখ</th><th>বিবরণ</th><th>ধরণ</th></tr></thead>
        <tbody>
          ${bundle.calendar.map((c) => `<tr>
            <td>${escapeHtml(toBnDigits(c.date))}</td>
            <td>${escapeHtml(c.titleBn)}</td>
            <td>${c.category === 'holiday' ? 'ছুটি' : c.category === 'exam' ? 'পরীক্ষা' : 'সহ-পাঠক্রমিক'}</td>
          </tr>`).join('')}
        </tbody>
      </table>` : `<p class="muted">ক্যালেন্ডার তথ্য হালনাগাদ করা হচ্ছে।</p>`}
    </section>`;
  }

  if (page === 'activities') {
    return `<section class="section">
      <h2 class="section-title">সহ-পাঠক্রমিক ক্লাব ও কার্যক্রম</h2>
      <div class="grid-3">
        ${bundle.coCurricular.clubs.map((c) => `<article class="card">
          <h3 style="margin:0 0 4px;">${escapeHtml(c.nameBn)}</h3>
          ${c.motto ? `<div class="muted">${escapeHtml(c.motto)}</div>` : ''}
          ${c.descriptionBn ? `<p class="muted">${escapeHtml(c.descriptionBn)}</p>` : ''}
        </article>`).join('')}
      </div>
    </section>`;
  }

  if (page === 'gallery') {
    return `<section class="section">
      <h2 class="section-title">ফটো গ্যালারি</h2>
      <div class="grid-3">
        ${bundle.gallery.map((g) => `<figure class="card" style="margin:0;padding:10px;">
          <img class="gallery-img" src="${escapeHtml(g.imageUrl)}" alt="${escapeHtml(g.titleBn)}" />
          <figcaption style="margin-top:8px;font-weight:600;">${escapeHtml(g.titleBn)}</figcaption>
          ${g.captionBn ? `<div class="muted">${escapeHtml(g.captionBn)}</div>` : ''}
        </figure>`).join('')}
      </div>
    </section>`;
  }

  if (page === 'achievements') {
    return `<section class="section">
      <h2 class="section-title">প্রাতিষ্ঠানিক অর্জনসমূহ</h2>
      <div class="grid-2">
        ${bundle.achievements.map((a) => `<article class="card">
          <span class="badge">${escapeHtml(toBnDigits(a.year))}</span>
          <h3 style="margin:6px 0;">${escapeHtml(a.titleBn)}</h3>
          <p class="muted" style="margin:0;">${escapeHtml(a.descriptionBn)}</p>
        </article>`).join('')}
      </div>
    </section>`;
  }

  if (page === 'contact') {
    return `<section class="section card">
      <h2 class="section-title">যোগাযোগ</h2>
      <p><strong>${escapeHtml(inst.nameBn)}</strong></p>
      ${inst.addressBn ? `<p>ঠিকানা: ${escapeHtml(inst.addressBn)}</p>` : ''}
      ${inst.officialPhone ? `<p>অফিশিয়াল ফোন: ${escapeHtml(inst.officialPhone)}</p>` : ''}
      ${inst.officialEmail ? `<p>ইমেইল: ${escapeHtml(inst.officialEmail)}</p>` : ''}
      ${nar.contactHoursBn ? `<p>অফিস সময়: ${escapeHtml(nar.contactHoursBn)}</p>` : ''}
    </section>`;
  }

  if (page === 'privacy') {
    return `<section class="section card">
      <h2 class="section-title">গোপনীয়তা নীতি (Privacy Policy)</h2>
      <p style="white-space:pre-line;">${escapeHtml(nar.privacyPolicyBn)}</p>
    </section>`;
  }

  if (page === 'accessibility') {
    return `<section class="section card">
      <h2 class="section-title">প্রবেশগম্যতা ঘোষণা (Accessibility)</h2>
      <p style="white-space:pre-line;">${escapeHtml(nar.accessibilityStatementBn)}</p>
    </section>`;
  }

  return `<section class="section card"><p>${escapeHtml(inst.nameBn)}</p></section>`;
}

function buildHtmlDocument(bundle: PublicWebsiteBundle, page: WebsitePageKey): string {
  const inst = bundle.institution;
  const pageTitle = page === 'home'
    ? (bundle.seo.metaTitleBn || inst.nameBn)
    : `${WEBSITE_PAGE_LABELS_BN[page]} — ${inst.nameBn}`;
  const description = bundle.seo.metaDescriptionBn || `${inst.nameBn}${inst.addressBn ? ` - ${inst.addressBn}` : ''}`;
  const siteUrl = normalizeBaseUrl(bundle.seo.siteUrl || inst.officialWebsite);
  const canonicalUrl = siteUrl ? `${siteUrl}${pageSlugPath(page)}` : '';
  const visibleNav = bundle.navigation
    .filter((n) => n.visible && bundle.enabledPages[n.pageKey])
    .sort((a, b) => a.order - b.order);

  const tickerHtml =
    bundle.appearance.showNoticeTicker && bundle.notices.length > 0
      ? `<div class="notice-ticker">
          <div class="container ticker-row">
            <span class="ticker-label">নোটিশ</span>
            ${bundle.notices
              .slice(0, 5)
              .map((n) => `<a href="/notices/">${escapeHtml(n.titleBn)}</a>`)
              .join(' <span aria-hidden="true">•</span> ')}
          </div>
        </div>`
      : '';

  return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="robots" content="${bundle.seo.robotsAllowIndex ? 'index,follow' : 'noindex,nofollow'}" />
  ${canonicalUrl ? `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />` : ''}
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="bn_BD" />
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  ${bundle.seo.ogImageUrl ? `<meta property="og:image" content="${escapeHtml(bundle.seo.ogImageUrl)}" />` : ''}
  <link rel="stylesheet" href="/assets/site.css" />
  <script type="application/ld+json">
${buildEducationalOrgJsonLd(bundle)}
  </script>
</head>
<body>
  <a class="skip-link" href="#main-content">মূল অংশে যান</a>
  <header class="site-header">
    <div class="container header-top">
      <div class="brand">
        ${inst.logoUrl ? `<img class="brand-logo" src="${escapeHtml(inst.logoUrl)}" alt="${escapeHtml(inst.nameBn)}" />` : ''}
        <div>
          <h1>${escapeHtml(inst.nameBn)}</h1>
          <div class="brand-meta">
            ${bundle.appearance.showAddressInHeader && inst.addressBn ? escapeHtml(inst.addressBn) : ''}
            ${bundle.appearance.showEiinInHeader && inst.eiin ? ` • EIIN: ${escapeHtml(toBnDigits(inst.eiin))}` : ''}
          </div>
        </div>
      </div>
    </div>
    <nav class="site-nav" aria-label="প্রধান নেভিগেশন">
      <div class="container nav-inner">
        ${visibleNav
          .map(
            (item) =>
              `<a class="nav-link" href="${pageSlugPath(item.pageKey)}"${
                item.pageKey === page ? ' aria-current="page"' : ''
              }>${escapeHtml(item.labelBn)}</a>`
          )
          .join('\n        ')}
      </div>
    </nav>
    ${tickerHtml}
  </header>

  <main id="main-content" class="container">
    ${renderPageBody(bundle, page)}
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div>
          <strong style="color:#fff;">${escapeHtml(inst.nameBn)}</strong>
          ${inst.addressBn ? `<p>${escapeHtml(inst.addressBn)}</p>` : ''}
          ${inst.officialPhone ? `<p>ফোন: ${escapeHtml(inst.officialPhone)}</p>` : ''}
          ${inst.officialEmail ? `<p>ইমেইল: ${escapeHtml(inst.officialEmail)}</p>` : ''}
        </div>
        <div>
          <strong style="color:#fff;">প্রয়োজনীয় লিংক</strong>
          <ul style="list-style:none;padding:0;margin:8px 0 0;line-height:1.9;">
            <li><a href="/notices/">নোটিশ বোর্ড</a></li>
            <li><a href="/teachers/">শিক্ষক ও কর্মচারী</a></li>
            <li><a href="/privacy/">গোপনীয়তা নীতি</a></li>
            <li><a href="/accessibility/">প্রবেশগম্যতা</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© ${toBnDigits(new Date().getFullYear())} ${escapeHtml(inst.nameBn)}</span>
        <span>${escapeHtml(bundle.appearance.footerNoteBn || 'Biddalok Institutional Publication')}</span>
      </div>
    </div>
  </footer>
  <script src="/assets/site.js" defer></script>
</body>
</html>`;
}

/**
 * Mode A Static Website Generator (GitHub -> Cloudflare Pages).
 * Produces standalone deployable HTML, CSS, minimal JS, sanitized JSON, sitemap.xml,
 * robots.txt, 404.html, and _redirects with ZERO private DB or backend dependency.
 * Refuses to build if ANY private data leakage violation is detected!
 */
export function buildStaticWebsiteArtifacts(
  bundle: PublicWebsiteBundle,
  extraForbiddenValues: string[] = []
): StaticBuildArtifact {
  const preCheck = verifyNoPrivateDataLeakage(bundle, extraForbiddenValues);
  if (!preCheck.safe) {
    throw new Error(
      `Public export blocked due to privacy boundary violation: ${preCheck.violations.join('; ')}`
    );
  }

  const files: Record<string, string> = {};
  const enabledPages = (Object.keys(bundle.enabledPages) as WebsitePageKey[]).filter(
    (k) => bundle.enabledPages[k]
  );

  // Ensure home is always generated
  if (!enabledPages.includes('home')) enabledPages.unshift('home');

  for (const page of enabledPages) {
    const filePath = page === 'home' ? 'index.html' : `${page}/index.html`;
    files[filePath] = buildHtmlDocument(bundle, page);
  }

  files['assets/site.css'] = buildSiteCss(bundle);
  files['assets/site.js'] = buildSiteJs();
  files['assets/site-data.json'] = JSON.stringify(bundle, null, 2);

  // Sitemap.xml
  const baseUrl = normalizeBaseUrl(bundle.seo.siteUrl || bundle.institution.officialWebsite);
  const lastMod = bundle.generatedAt.slice(0, 10);
  const sitemapEntries = enabledPages
    .map((p) => {
      const loc = baseUrl ? `${baseUrl}${pageSlugPath(p)}` : pageSlugPath(p);
      return `  <url>\n    <loc>${escapeHtml(loc)}</loc>\n    <lastmod>${lastMod}</lastmod>\n  </url>`;
    })
    .join('\n');

  files['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries}\n</urlset>\n`;

  files['robots.txt'] = bundle.seo.robotsAllowIndex
    ? `User-agent: *\nAllow: /\n${baseUrl ? `Sitemap: ${baseUrl}/sitemap.xml\n` : ''}`
    : `User-agent: *\nDisallow: /\n`;

  files['404.html'] = `<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>পৃষ্ঠা পাওয়া যায়নি — ${escapeHtml(bundle.institution.nameBn)}</title>
  <link rel="stylesheet" href="/assets/site.css" />
</head>
<body>
  <main class="container" style="padding:64px 18px;text-align:center;">
    <h1>৪০৪ — অনুরোধকৃত পৃষ্ঠাটি পাওয়া যায়নি</h1>
    <p class="muted">${escapeHtml(bundle.institution.nameBn)}</p>
    <p><a href="/">মূল পৃষ্ঠায় ফিরে যান</a></p>
  </main>
</body>
</html>`;

  // Cloudflare Pages clean route fallback
  files['_redirects'] = enabledPages
    .filter((p) => p !== 'home')
    .map((p) => `/${p} /${p}/index.html 200`)
    .join('\n') + '\n';

  // Final post-build verification across every generated file
  const postCheck = verifyNoPrivateDataLeakage(files, extraForbiddenValues);
  if (!postCheck.safe) {
    throw new Error(
      `Static build artifact blocked by security scanner: ${postCheck.violations.join('; ')}`
    );
  }

  let totalBytes = 0;
  Object.values(files).forEach((content) => {
    totalBytes += new TextEncoder().encode(content).byteLength;
  });

  return {
    files,
    contentHash: bundle.contentHash,
    generatedAt: bundle.generatedAt,
    pageCount: enabledPages.length,
    totalBytes,
  };
}

// Minimal CRC-32 + Store ZIP generator (zero external dependency, works 100% offline in browser)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function createStaticSiteZipBlob(files: Record<string, string>): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;
  let count = 0;

  for (const [name, content] of Object.entries(files)) {
    const nameBytes = encoder.encode(name);
    const dataBytes = encoder.encode(content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // store
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, dataBytes);
    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
    count++;
  }

  let centralSize = 0;
  centralParts.forEach((p) => {
    centralSize += p.length;
  });

  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, count, true);
  ev.setUint16(10, count, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  return new Blob([...localParts, ...centralParts, endRecord], {
    type: 'application/zip',
  });
}
