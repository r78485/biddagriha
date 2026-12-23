# Biddalok (বিদ্যালোক) — Permanent Project Memory & Module Handover Guide

> **Last Consolidated:** 2026-12-23
> **Canonical Version:** `1.1.1` (Official GitHub Release `v1.1.1` · License: `Apache-2.0`)
> **Repository:** `https://github.com/AhammadAnsar/Biddalok`
> **Purpose:** Consolidated institutional memory synthesized from all 32 workspace sessions (21 main conversations + 11 subagent/auxiliary runs, Oct–Dec 2026). Use this document alongside [`AGENTS.md`](../AGENTS.md) when starting fresh, module-focused conversations.

---

## 1. Project Identity, Stack & Health Baseline

- **Product:** Biddalok (বিদ্যালোক) by SoftDows — Offline-First Education Institution Management ERP for Bangladesh.
- **Tech Stack:**
  - Frontend: React 19 (TypeScript), Vite, Tailwind CSS, Zustand, React Router v7, Lucide React, Motion, QRCodeSVG.
  - Persistence: Offline-first dual-engine — **Dexie (IndexedDB)** in browser/PWA + **Electron `better-sqlite3`** (`electron/database.cjs`) on desktop, orchestrated by `src/db/startupOrchestrator.ts` and `src/db/DatabaseProvider.ts`.
  - Backend / Optional Server: Express (`server.ts`, bundled to `dist/server.cjs`), `pg`, `multer`.
  - Documents & Printing: Unified Bengali PDF engine with `@fontsource/noto-serif-bengali`, `jspdf`, `jspdf-autotable`, `html-to-image`, `html2canvas`, `docx`, `@e965/xlsx`.
- **Verified Production Baseline (`v1.1.1`):**
  - `npm run typecheck`: 0 errors
  - `npm run lint`: 0 errors, 0 warnings
  - `npm test` (Vitest): 373 / 373 tests passing across 51+ test suites
  - `npm audit`: 0 vulnerabilities (production & dev)
  - Gitleaks secret scan: 0 leaks
  - Release Pipeline: `Biddalok Reproducible Release Pipeline` (`Biddalok.by.SoftDows.Setup.1.1.1.exe`, `CHECKSUMS.sha256`, `SBOM.json`, `release-manifest.json`, `BUILD_PROVENANCE.json`).

---

## 2. Owner Standing Preferences & Engineering Standards

1. **Zero AI Slop / Zero Dummy Policy:** Every screen, form, table, and report must be connected to real Zustand/DB state and relational IDs. Never add placeholder cards, fake metrics, or hardcoded subject/student lists.
2. **Relational Integrity First:** Always resolve classes, sections, groups, shifts, staff, designations, addresses, and students by ID.
3. **Human-Like, Clean UX/UI:** Minimal, uncluttered, non-tech-user-friendly workspaces in natural Bengali & English. Preserve existing design language (Kestrel-inspired system-wide polish, split-card auth/onboarding shells).
4. **Unified Bengali PDF Engine:** All printable documents across modules (Exam, Committee, CCAM, Admission Register, TC, Scholarships) must use the project's existing PDF/letterhead architecture with **`Noto Serif Bengali`** so Bengali conjuncts never break.
5. **Mobile-First Uniform Controls:** Below `768px`, single-line action buttons follow `--mobile-btn-h: 2.5rem` (`40px`) in `src/index.css`.
6. **Backward Compatibility:** Database schema updates must be additive/non-breaking so existing users never lose data or get forced to re-onboard.
7. **Automatic GitHub Sync & Push:** After every verified change (`typecheck`, `lint`, `test`), sync cleanly to `Biddalok - GitHub Ready` via `node scripts/sync-github-ready.cjs "<commit-message>"` and push to `origin/main` without ever deleting `.git` or rewriting pushed history.

---

## 3. Module-by-Module Status & File Map

Use this map when opening a dedicated conversation for a specific module.

### A. Core Persistence, Database & Backup/Restore
- **Key Files:** `src/db/database.ts`, `src/db/DatabaseProvider.ts`, `src/db/startupOrchestrator.ts`, `src/db/repositories.ts`, `src/db/resetService.ts`, `electron/database.cjs`, `src/services/backupService.ts`, `src/components/system/OnboardingBackupRestoreModal.tsx`, `src/pages/SystemAdmin.tsx`.
- **Completed Work:**
  - Fixed full DB persistence across app restarts (added missing `BiddalokDB` table declarations, fixed desktop SQLite + Dexie synchronization, upgraded desktop DB schema to v8 with 8 new tables).
  - Re-architected Backup & Restore for **both Web/IndexedDB and Electron SQLite** (`.bdlk` bundles).
  - Fixed Electron `EISDIR` crash by reading `biddalok_media/` recursively (`Students/`, `Staff/`, `Committee/`, `Institution/`).
  - Included all institutional tables, `DocumentService` binary PDFs with `SHA-256` verification, 3 merge policies, monotonic `DocumentSequenceCounter` protection, safety-snapshot rollback, and first-run disaster recovery from `OnboardingWizard.tsx`.
  - Fixed password persistence bug across PC restarts.

### B. Authentication, Onboarding & Universal Institution Support
- **Key Files:** `src/pages/Login.tsx`, `src/pages/OnboardingWizard.tsx`, `src/components/ui/biddalok-onboarding-shell.tsx`, `src/components/system/InstitutionProfileConfirmBanner.tsx`, `src/pages/InstitutionSettings.tsx`.
- **Completed Work:**
  - Redesigned Login and Onboarding into a clean, AI-slop-free split-card layout preserving all validators and sanitizers.
  - Implemented 4-step adaptive onboarding with compact searchable dependent dropdowns for Institution Type & Subtype (Bangladesh Education Policy Master).
  - Added non-blocking `InstitutionProfileConfirmBanner` in `Layout.tsx` for existing users so legacy data stays intact.
  - Resolved P0 fresh-browser production startup crash (`Minified React error #130`).

### C. Academic, Curriculum & Subject Management
- **Key Files:** `src/pages/Academic.tsx`, `src/pages/ClassAndSection.tsx`, `src/services/curriculumActivationService.ts`, `src/services/masterActivationService.ts`.
- **Completed Work:**
  - Database-driven, institution-specific automatic curriculum initialization across 7 education tiers (eliminated hardcoded exam subjects).
  - Fixed P0 fresh-browser empty class-wise subject list after onboarding.
  - Implemented student-wise optional & 4th-subject selection, mutual exclusion rules, and dynamic integration with tabulation sheets.

### D. Student Management (Enrollment, ID Cards, Lifecycle & Withdrawal/TC)
- **Key Files:**
  - Enrollment & Register: `src/pages/AdmissionEnrollment.tsx`, `src/components/AdmissionRegister.tsx`.
  - ID Cards: `src/pages/StudentIdCard.tsx`, `src/components/idcard/Format1StudentCard.tsx`, `src/components/idcard/StudentIdCardSettingsPanel.tsx`, `src/components/idcard/Format1IdCardPrintView.tsx`.
  - Follow-up: `src/pages/students/StudentFollowup.tsx` (fixed unrendered 5th Sync Queue tab).
  - Newly Activated Modules (Zero "planned" modules remain in `src/data/capabilityRegistry.ts`):
    - **Student Promotion** (`/students/promotion`) — merit/roll-based promotion, auto-alumni graduation, batch undo.
    - **Internal Transfer** (`/students/transfer`) — auto-numbered section/group/class transfers with session history sync.
    - **Discipline** (`/students/discipline`) — unique case-numbered incident tracking to resolution.
    - **Alumni** (`/students/alumni`) — deduplicated auto-build from graduates, board results, and testimonials without overwriting manual edits.
  - **Withdrawal & Transfer Certificate (TC)** (`/students/withdrawal`): `src/pages/students/withdrawal/StudentWithdrawalPage.tsx`, `src/services/withdrawalService.ts`, `src/services/withdrawalResolvers.ts`, `src/pages/PublicTransferApplicationPage.tsx` (`#/public/tc-apply`), `src/pages/TransferCertificateVerificationPage.tsx` (`#/verify/tc/:token`).
- **Completed Work:**
  - Enrollment form: default institution address pre-fill, clearable para/moholla/holding fields, reversible parent-deceased NID sync.
  - Admission Register: smart height-measured pagination with 3-column official signature footer (no cut-off rows).
  - TC Module: 4 document templates (TC Certificate, Official Letter, Acknowledgement Receipt, 8-column Dynamic Distribution Register) + public intake & QR verification endpoints.

### E. Scholarships & Stipends
- **Key Files:** `src/pages/scholarships/`, `src/services/hspStipendService.ts`, `src/pages/scholarships/hsp/hspRegisterPagination.ts`.
- **Completed Work:**
  - **Rajoshwo (Revenue) Scholarship:** Relational auto-fill from student DB, government business rules, improved PDF table row heights, vertical centering, and configurable fonts.
  - **HSP / PMEAT Stipend:** Aligned with official HSP/PMEAT format; added relational guardian mobile number in English format inside the student name column of the stipend register (`resolveGuardianMobileEn`).

### F. Examination & Result Engine
- **Key Files:** `src/pages/exam/`, `src/utils/examCalculations.ts`, `src/components/exam/TabulationSheetView.tsx`, `src/components/exam/MarkEntryGrid.tsx`.
- **Completed Work:**
  - Redesigned into 3 structured sub-modules: **Internal Exam (অভ্যন্তরীণ পরীক্ষা)**, **Public Exam (পাবলিক পরীক্ষা)**, **Other Exam (অন্যান্য পরীক্ষা)** with A4 institutional letterhead Overview PDF download.
  - **Tabulation Sheet:** Institution logo centered above name/address, summary & GPA distribution pie charts, content-aware column widths, readable non-mono numerals.
  - **Student Marksheet:** Continuous assessment columns aligned with criteria (`MCQ`, `CW`, `Prac`, `CT`, etc.).
  - **Critical Result Engine Fixes:**
    - Merit ranking sorts failed students by `failedSubjectCount ASC` before `totalObtained DESC`.
    - Separated absent subjects from written failures cleanly in both draft and final modes.
    - Fixed marks deletion resurrection bug using durable `examResultTombstones` persisted across Zustand, Dexie, and SQLite.

### G. Committee & Co-Curricular Activities (CCAM)
- **Key Files:** `src/pages/committee/`, `src/components/committee/CommitteeLetterhead.tsx`, `src/services/committeeElectionService.ts`, `src/pages/Activities.tsx`, `src/services/ccaService.ts`, `src/components/cca/CcaStudentSearchSelect.tsx`.
- **Completed Work:**
  - **Smart Committee Hub:** Upgraded Managing Committee + Sub-committees, fixed `Minified React error #310` in Sub-committee Hub, added universal `CommitteeLetterhead.tsx` for sharp Bengali PDFs.
  - **CCAM:** Sports, Cultural, Daily Assembly, and separate Jersey Management; unified Bengali PDF engine; full delete support; fast searchable multi-select student picker (`CcaStudentSearchSelect.tsx`).

### H. Address & Location Master Data
- **Key Files:** `src/pages/AddressManagement.tsx`, `src/pages/MasterDataSettings.tsx`.
- **Completed Work:**
  - Seeded & persisted complete Bangladesh administrative hierarchy: **8 Divisions, 64 Districts, 494 Upazilas, 4,540 Unions** (fixed old 5-upazila/3-union partial initial-state bug). Connected relationally across Enrollment, Institution, and Staff modules.

### I. Institution Operations, Hostel, HR, Finance, Website & Packaging
- **Key Files:** `src/pages/institution/`, `src/pages/HumanResources.tsx`, `src/pages/Finance.tsx`, `src/pages/Reports.tsx`, `src/pages/Website.tsx`, `src/security/permissions.ts`, `scripts/verify-electron-package.cjs`, `scripts/sync-github-ready.cjs`.
- **Completed Work:**
  - **Hostel Module** (`/institution/hostel`): Buildings, rooms, overfill prevention, idempotent monthly accounting billing.
  - **RBAC Alignment:** Synced `App.tsx` routes, `Dashboard.tsx` tiles, and `permissions.ts`.
  - **Electron Blank Screen Fix:** Fixed build race condition where `app.asar` missed `dist/index.html` & assets; added `afterPack` hook (`scripts/verify-electron-package.cjs`).
  - **Security & OSS Compliance:** Removed unused `@google/genai`, resolved all 42 `npm audit` vulnerabilities, fixed GitHub Actions `better-sqlite3` CI build, configured `Apache-2.0`, `CHANGELOG.md`, `RELEASE_NOTES_v1.1.1.md`, and `Biddalok - GitHub Ready` sync pipeline.

---

## 4. Consolidated Session History (Oct–Dec 2026)

| Period | Focus Area | Key Outcome |
|---|---|---|
| 2026-10-12 to 10-26 | Initial Audit, Persistence Fix, Revenue Scholarship & 5-Phase Audit | Zero TS errors, DB persistence fixed, Revenue Scholarship PDF upgraded, 5-phase audit completed. |
| 2026-10-27 to 12-10 | Exam Audit, Curriculum Subject Link, HSP/PMEAT Stipend, Password Fix | Eliminated hardcoded exam subjects, built HSP/PMEAT stipend module + guardian mobile in register, fixed PC restart password bug. |
| 2026-10-28 to 12-22 | Exam Redesign, Production Result Fixes & Universal Institution Support | 3-submodule exam architecture, merit ranking + absent/fail + deletion tombstone fixes, adaptive 4-step onboarding. |
| 2026-10-29 | Address & Location Master Data | Full Bangladesh dataset (8 / 64 / 494 / 4,540) persisted and linked app-wide. |
| 2026-11-09 to 11-11 | Smart Committee Hub | Sub-committee React #310 crash fixed; `CommitteeLetterhead.tsx` Bengali PDF engine added. |
| 2026-11-10 to 11-11 | Co-Curricular Activities (CCAM) | Sports, Cultural, Assembly, Jersey Management, unified Bengali PDFs, multi-select student picker. |
| 2026-11-10 | System-Wide UX/UI Audit | Fixed unrendered Follow-up Sync Queue tab and UX/UI consistency issues. |
| 2026-12-01 to 12-12 | Open-Source Audit, `Biddalok - GitHub Ready` & Auto-Sync Rule | Clean repo sync script (`sync-github-ready.cjs`), security hardening, permanent Section 6 rule in `AGENTS.md`. |
| 2026-12-03 to 12-06 | Student Withdrawal & TC Module | Full `/students/withdrawal` workflow, 4 PDF templates, public TC intake & verification pages. |
| 2026-12-10 to 12-12 | Student Enrollment & Admission Register | Smart address defaults/clearables, reversible deceased parent sync, height-measured register pagination + 3-column signatures. |
| 2026-12-12 | Electron Blank Screen, Auth Redesign, Mobile UX, Tabulation & NPM Audit | Fixed `app.asar` build race, split-card Login/Onboarding, 40px mobile buttons, centered Tabulation header + pie charts, 0 `npm audit` vulns. |
| 2026-12-14 to 12-15 | Backup/Restore Re-Architecture & 5 Planned Modules Activated | Full `.bdlk` backup/restore (Web + Electron + recursive media), Promotion/Transfer/Discipline/Alumni/Hostel live. |
| 2026-12-22 | P0 Startup/Curriculum Fixes, Dynamic Subjects & `v1.1.1` Official Release | Fixed React #130 & empty fresh curriculum, student optional/4th subjects + mutual exclusion, published clean `v1.1.1` GitHub release. |

---

## 5. Known Follow-Ups & Watchlist for Future Module Chats

1. **Manual Desktop & Mobile Visual Pass:** Automated tests cover the 5 newly activated modules (`Promotion`, `Internal Transfer`, `Discipline`, `Alumni`, `Hostel`), but a quick visual click-through on desktop + mobile is still recommended.
2. **TC / Withdrawal PDF Fine-Tuning:** If printed margins or typography on `TC Out` or `Withdrawal Register` need pixel-level adjustments after physical printing, provide a PNG screenshot in a Withdrawal module chat.
3. **Server-Side Auth Containment (Online TC Sync):** Protected server sync endpoints in `server.ts` (`PUT /api/withdrawal/public-verify-index`, `GET/PATCH /api/withdrawal/public-intake`) remain gated under Phase 01 server auth containment; offline/local Dexie workflows are 100% active.
4. **Desktop SQLite Parity Check for TC Tables:** Verify whether the 4 TC tables (`tcApplications`, `transferCertificates`, `transferDeliveries`, `documentSequences`) require any additional Electron SQLite migration hooks when updating the Withdrawal module.

---

## 6. How to Start a Fresh Module-Based Conversation

When opening a new chat for any module, keep your prompt short and focused — `AGENTS.md` loads automatically, and you can reference this file:

> *"Read `docs/PROJECT_MEMORY.md` (Section 3 — [Module Name]) and inspect the listed files. Today we are working on [specific task/bug/feature]. Follow all Biddalok relational, Bengali PDF, and verification rules."*
