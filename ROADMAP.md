# Biddalok (বিদ্যালোক) Project Roadmap

This roadmap transparently distinguishes between **verified implemented capabilities**, **in-progress / partial subsystems**, **pre-public-release security & licensing blockers**, and **planned future milestones** (`v1.2+`).

---

## Current Status — v1.1.0 (Implemented & Verified)

- **Offline-First Local Core:** Electron Desktop (`better-sqlite3` v7) + Web/PWA (`Dexie.js` IndexedDB v18) with offline-bundled Bengali fonts and zero mandatory cloud dependency.
- **Student Lifecycle (Core):** Admission & enrollment, student directory & profile modal, guardian workspace, daily student attendance, CR-80 student ID cards (front/back), student follow-up campaigns & home visit registers, bulk Excel import/export, and PDF student reports.
- **Student Withdrawal & Transfer Certificate (TC):** Public (`#/public/tc-apply`) and office TC application intake, review/clearance workflow, atomic certificate numbering, Transfer Certificate, Acknowledgement Receipt, Official Letter, and paginated Distribution Register PDFs, delivery tracking, certificate archive, and public QR verification (`#/verify/tc/:token`).
- **Academic & Curriculum:** Class, section, group, session, admission year management; NCTB curriculum and subject mapping; Bangladesh Division → Union administrative geography.
- **Examination & Result Engine:** Internal & public exam workspaces, exam terms/settings, routine builder, admit cards, seat planning, examinee attendance, CQ/MCQ/Practical/Continuous mark entry grid, Bangladesh secondary GPA/grade computation, tabulation sheets, merit lists, mark sheets, and certificates.
- **Scholarships & Stipends:** PMEAT Harmonized Stipend Program (HSP) 30-question form workflow, evidence attachments, committee decisions, Parent NID Certificate issuance, paginated registers, DSHE revenue & other scholarships, and Relational Authority Logo Manager.
- **Institutional Website Management & Publishing:** Single-source public website projection (`websitePublicProjector.ts`) with automated `verifyNoPrivateDataLeakage()` gate; Mode A static HTML/CSS/JS ZIP & GitHub → Cloudflare Pages deployment; Mode B integrated Node.js public site (`#/site`, `/api/public/website`).
- **HR, Staff & Payroll:** Staff profiles, designations, Bangladesh pay scale grades, teacher assignments, attendance, leave requests, payroll calculation/slips, staff ID cards.
- **Managing Committee Governance:** Roster, election workflow, meetings & digital resolutions, sub-committees, inspection print kit.
- **Co-Curricular Activities (CCAM):** Official DSHE 36-activity catalog, clubs/scouts, event calendar, competition groups, chest numbers, multi-judge scoring, jersey assignments, daily assembly logs.
- **Finance & Accounting:** Chart of accounts, fiscal periods, fee heads, student invoices, receipts, double-entry journals, concessions, refunds.
- **Testimonials & Verification:** Testimonial issuance with serial tracking and QR verification view (`#/verify/testimonial/:token`).
- **Desktop Encrypted Backup & Restore:** AES-256-GCM + PBKDF2-SHA-256 backup export (mandatory user passphrase), dry-run validation, conflict detection, restore, and emergency rollback.

---

## Immediate Priority — Owner Governance & Final Release Gate

Most critical Phase 1 security remediations (PBKDF2 browser auth, removal of hardcoded credentials & default `admin123`, mandatory backup passphrases, Electron IPC hardening, PostgreSQL/Sync gating, Gitleaks false-positive config, UTF-8 mojibake fix, and zero-warning ESLint) are now **implemented and verified**. Remaining owner-gated items before publishing an official open-source release:

1. **Owner Licensing Decision:** Choose between `Apache-2.0` and `AGPL-3.0-or-later` (see [docs/LICENSE_DECISION_REPORT.md](./docs/LICENSE_DECISION_REPORT.md)), add root `LICENSE`, set `package.json` `"license"` (retaining `"private": true`), and reconcile `README-DESKTOP.md` (`"All rights reserved"`) and bundled Bengali font notices (`Kalpurush.woff2`, `SolaimanLipi.woff2`).
2. **Dependency Security Updates:** Merge vetted Dependabot security updates (`multer`, `react-router-dom`, safe patch bumps) and test major `vite` upgrade in isolation.
3. **Contact & Support Privacy Review:** Owner decision on replacing personal phone numbers / WhatsApp invite links in UI support screens (`SystemAdmin.tsx`, `Support.tsx`) with dedicated community support channels.
4. **Code Signing Certificate (Optional for Community Release):** Configure Authenticode certificate (`CSC_LINK` / `CSC_KEY_PASSWORD`) in GitHub Secrets when available, or publish transparently as SHA-256 verified unsigned community builds.

---

## Short-Term Milestone — v1.2 (Sync Completion, QA & Remaining Domain Modules)

### Stabilize Partially Implemented Subsystems
- **Optional PostgreSQL Sync Server (`src/server/routes/api.ts`, `src/services/SyncService.ts`):**
  - Complete cursor-based pull sync, conflict resolution UI, idempotency keys (`syncId`), and multi-domain sync beyond `students` (currently gated off by default via `BIDDALOK_ENABLE_PG_SYNC=false` and `ENABLE_CLOUD_SYNC=false`).
- **Modular SMS / Messaging Provider Interface (`src/services/messagingAdapter.ts`):** Replace the hardcoded `TestMessagingAdapter` with a pluggable provider configuration interface for institutional SMS gateways while preserving full offline queueing.
- **Test Infrastructure & Cleanup:** Add global `fake-indexeddb` setup in Vitest to eliminate `MissingAPIError` stderr noise; remove unused `@google/genai` dependency.

### Planned Domain Modules (from `src/data/capabilityRegistry.ts`)
- **Student Promotion:** End-of-year batch class promotion preserving historical session enrollments (`enrollments` table).
- **Student Inter-Section / Inter-Class Transfer Workflows:** Dedicated academic transfer screen beyond withdrawal/TC.
- **Student Discipline:** Incident and conduct log linked to student profiles and guardian notices.
- **Alumni Registry:** Graduated student archive linked to past board exam results and testimonials.
- **Hostel & Dormitory Management:** Room allocation, resident tracking, and hostel fee integration.

---

## Medium-Term Milestone — v1.3+ (Ecosystem & Cross-Platform)

- **Cross-Platform Desktop Packaging:** Verify Linux (AppImage/`.deb`) and macOS builds alongside Windows NSIS installers.
- **Automated End-to-End (E2E) Testing:** Add Playwright E2E workflows covering onboarding, admission, exam grading, and backup/restore using synthetic test data.
- **Accessibility (WCAG) Audit:** Systematic keyboard navigation, focus states, ARIA labels, and contrast improvements across Bengali/English forms.
- **Verified Pilot Impact Studies:** Publish opt-in, privacy-preserving pilot evaluations from real adopting schools in `IMPACT.md`.

---

*Timeline note: Milestones are organized by engineering readiness rather than fixed calendar dates, reflecting realistic open-source maintainer capacity.*
