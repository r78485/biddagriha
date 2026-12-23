# Biddalok (বিদ্যালোক) — Technical Documentation

This document describes the **verified real implementation** of Biddalok (`v1.1.0`) as inspected directly in the source codebase. Every subsystem is explicitly marked as **Implemented**, **Partially Implemented**, or **Planned**.

---

## 1. System Architecture (**Implemented**)

Biddalok is a hybrid **offline-first** React/TypeScript application supporting two primary local execution modes plus an optional Express/PostgreSQL server mode:

1. **Electron Desktop Application (Primary Institutional Mode):**
   - Main process (`electron/main.cjs`) spawns a sandboxed Chromium `BrowserWindow` (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`).
   - Preload bridge (`electron/preload.cjs`) exposes an allowlisted `window.desktopApi` IPC surface (`db`, `auth`, `server`, `media`, `app`).
   - Main-process persistence (`electron/database.cjs`) stores canonical records in local SQLite (`better-sqlite3`, `PRAGMA foreign_keys = ON`, schema v6) and media files via `electron/ipcMedia.cjs`.
2. **Local Web / Progressive Web App (Browser Mode):**
   - Built with Vite 6 + `vite-plugin-pwa` (Workbox precaching of JS/CSS/HTML/SVG/PNG/ICO/WOFF2/TTF offline fonts; `/api/*` configured as `NetworkOnly`).
   - Browser persistence uses Dexie.js over IndexedDB (`BiddalokDB`, schema v17) for relational entities and `idb-keyval` for institution/system settings.
3. **Optional Express + PostgreSQL Server (`server.ts`, `src/server/*`):**
   - Express 4 server binds to `127.0.0.1:3000` by default (`0.0.0.0` only when `BIDDALOK_ENABLE_LAN=true`).
   - Serves Vite dev middleware (dev) or static `dist/` SPA (prod), local path-contained media endpoints (`/api/upload-document`, `/Media/...`), and optional PostgreSQL sync endpoints (`/api/pg/*`, **Partially Implemented**).

### Startup & Hydration Flow (`src/db/startupOrchestrator.ts`)

```mermaid
sequenceDiagram
  participant App as App.tsx
  participant Orch as startupOrchestrator
  participant Mig as Domain Migrations
  participant SQLite as Electron SQLite (Desktop)
  participant Dexie as Dexie IndexedDB
  participant Store as Zustand (useAppStore)

  App->>Orch: runStartupSequence()
  Note over Orch: Stage: open -> migrate
  Orch->>Mig: migratePhase09Finance()
  Orch->>Mig: runCcaPhase1MigrationAndSeed() (DSHE 36 items)
  Orch->>Mig: runHspStipendMigration()
  Note over Orch: Stage: reconcile
  Orch->>Dexie: Migrate legacy idb-keyval blob (if present)
  Note over Orch: Stage: hydrate
  alt Desktop App (window.desktopApi present)
    Orch->>SQLite: Read institution settings, students, staff
    SQLite-->>Dexie: Mirror to Dexie cache
  else Browser / PWA Mode
    Orch->>Dexie: hydrateAllDexieData()
  end
  Dexie-->>Store: Hydrate Zustand UI cache
  Note over Orch: Stage: ready
```

---

## 2. Technology Stack (**Implemented**)

Verified directly from `package.json` and installed lockfile (`package-lock.json`):

| Category | Packages & Versions | Purpose |
| :--- | :--- | :--- |
| **Core UI & Routing** | `react` (`19.2.8`), `react-dom`, `react-router-dom` (`7.18.2`), `lucide-react`, `motion`, `react-hot-toast` | SPA UI with HashRouter, route-level lazy loading (`lazyWithRetry`), notifications |
| **Styling & Fonts** | `tailwindcss` (`4.3.3`), `@tailwindcss/vite`, `@fontsource/noto-serif-bengali`, bundled `public/fonts/*.woff2/.ttf` | Offline Bengali & English typography (`Noto Serif Bengali`, `Noto Sans Bengali`, `Kalpurush`, `SolaimanLipi`, `Inter`) |
| **State & Local DB** | `zustand` (`5.0.15`), `dexie` (`4.4.5`), `dexie-react-hooks`, `idb-keyval`, `better-sqlite3` (`13.0.3`) | In-memory cache + IndexedDB relational tables + Electron SQLite canonical store |
| **Desktop Packaging** | `electron` (`43.7.9`), `electron-builder` (`26.17.0`), `electron/installer.nsh` | Windows x64 NSIS installer & portable builds |
| **Server & Optional Cloud DB** | `express` (`4.22.2`), `multer` (`2.4.0`), `pg` (`8.23.1`), `dotenv`, `esbuild` | Local server, media upload pipeline, optional PostgreSQL backend |
| **Documents, Print & OCR** | `jspdf`, `jspdf-autotable`, `html-to-image`, `html2canvas`, `docx`, `xlsx` (`@e965/xlsx`), `qrcode.react`, `react-qr-code`, `tesseract.js` | PDF/DOCX/XLSX generation, CR-80 ID cards, QR codes, OCR support |
| **Quality & Testing** | `typescript` (`5.8.3`), `vitest` (`5.0.1`), `fake-indexeddb`, `eslint` (`10.10.0`), `typescript-eslint` | Type checking, 37 test suites (202 tests), static linting |

*Audit note:* `@google/genai` is present in `package.json` dependencies from an earlier template, but is **not imported or invoked anywhere** in `src/`, `server.ts`, or `electron/`.

---

## 3. Database Schema & Relationships (**Implemented**)

Biddalok maintains three storage schemas aligned around canonical entity IDs (`id`, `studentId`, `classId`, `sectionId`, `groupId`, `sessionId`, `staffId`, `institutionId`). See `src/db/domainSourceMatrix.ts` for domain-by-domain source-of-truth rules.

### 3.1 Dexie IndexedDB Schema (`src/db/database.ts`, Version 17)

| Domain | Tables | Key Indexes / Uniqueness Constraints |
| :--- | :--- | :--- |
| **Core Student & Guardian** | `students`, `guardians`, `student_guardians`, `studentAttendance`, `enrollments` | Compound indexes `[class+session+year]`, `[class+roll]`, `[studentId+date]`, `[classId+sectionId+date]`; unique `&[studentId+sessionId]` on `enrollments` |
| **Academic Master Data** | `classes`, `groups`, `sections`, `sessions`, `admissionYears`, `curriculums`, `curriculumMappings`, `masterSubjects` | `[curriculumId+className]`, `[curriculumId+subjectCode]` |
| **Examination & Certificates** | `examResults`, `examRoutines`, `issuedTestimonials` | `[examName+passingYear]`, `[studentId+examName]`, `[boardRollNo+passingYear]`, `[examId+className]`, `[studentId+format]` |
| **HR, Attendance & Payroll** | `staff`, `classTeacherAssignments`, `subjectTeacherAssignments`, `employmentTerms`, `staffAttendance`, `holidays`, `leaveEntitlements`, `leaveRequests`, `payPolicies`, `payrollRuns`, `payrollSlips`, `payrollDisbursements`, `payrollMonthlySheets` | `[staffId+date]`, `[month+runScope]`, `[runId+staffId]`, `idempotencyKey` |
| **Finance (Double-Entry)** | `accounts`, `fiscalPeriods`, `feeHeads`, `invoices`, `invoiceLines`, `receipts`, `receiptAllocations`, `journals`, `journalLines`, `concessions`, `refunds`, `financialTransactions` | `voucherNo`, `invoiceNo`, `receiptNo`, `[type+date]`, `[type+category]` |
| **Scholarships (PMEAT HSP)** | `hspStipendApplications`, `hspStipendEvidences` | Unique `&[institutionId+studentId+admissionSession]`, `[applicationId+evidenceType]`, `sha256` |
| **Co-Curricular (CCAM)** | `ccaItemsMaster`, `ccaClubs`, `ccaClubMembers`, `ccaEventsCalendar`, `ccaCompetitionGroups`, `ccaEventItems`, `ccaTeamEntries`, `ccaEventParticipants`, `ccaJudgeScores`, `ccaDailyAssemblyLogs`, `ccaJerseyAssignments` | Unique `&[clubId+sessionId+studentId]`, `&[eventId+itemId+competitionGroupId]`, `&[eventId+chestNo]`, `&[participantId+judgeStaffId]`, `&[sessionId+date]` |
| **Follow-up & Messaging** | `followupCampaigns`, `followupTeams`, `followupAssignments`, `followupVisits`, `communicationDrafts`, `messageQueue`, `syncQueue` | `[academicYear+status]`, `[teamId+status]`, `[campaignId+studentId]` |
| **System Metadata** | `schemaMigrations`, `quarantineRecords` | `version`, `sourceKeyOrTable` |

### 3.2 Electron SQLite Schema (`electron/database.cjs`, Version 6)

Runs with `PRAGMA foreign_keys = ON`. Includes:
- Auth & Audit: `auth_users`, `auth_sessions`, `audit_logs`, `system_settings`, `schema_version`
- Core Entities: `students`, `staff`, `studentAttendance`, `guardians`, `student_guardians`, `enrollments`
- Sync Metadata: `sync_outbox`, `sync_metadata`
- CCAM & HSP Tables: `ccaItemsMaster`, `ccaClubs`, `ccaClubMembers`, `ccaEventsCalendar`, `ccaCompetitionGroups`, `ccaEventItems`, `ccaEventParticipants`, `ccaJudgeScores`, `ccaDailyAssemblyLogs`, `hsp_stipend_applications`, `hsp_stipend_evidences`

### 3.3 Optional PostgreSQL Schema (`src/server/migrations.ts`, Version 3 — **Partially Implemented**)

Multi-tenant schema scoped by `institution_id`: `institutions`, `auth_devices`, `academic_classes`, `students`, `documents`, `issued_testimonials`, CCAM tables (v2), and HSP stipend tables (v3).
*Known migration bug identified in audit:* `students` defines `FOREIGN KEY (class_id, institution_id) REFERENCES academic_classes(id, institution_id)` without a matching `UNIQUE(id, institution_id)` constraint on `academic_classes`, and `runMigrations()` is not wired into `server.ts` startup.

### Entity Relationship Overview

```mermaid
erDiagram
  INSTITUTION ||--o{ ACADEMIC_CLASS : defines
  ACADEMIC_CLASS ||--o{ STUDENT : enrolls
  ACADEMIC_SECTION ||--o{ STUDENT : groups
  ACADEMIC_GROUP ||--o{ STUDENT : tracks
  ACADEMIC_SESSION ||--o{ ENROLLMENT : scopes
  STUDENT ||--o{ ENROLLMENT : has_historical
  STUDENT ||--o{ STUDENT_GUARDIAN : linked_to
  GUARDIAN ||--o{ STUDENT_GUARDIAN : cares_for
  STUDENT ||--o{ STUDENT_ATTENDANCE : records
  STUDENT ||--o{ EXAM_RESULT : earns
  STUDENT ||--o{ ISSUED_TESTIMONIAL : receives
  STUDENT ||--o{ HSP_STIPEND_APPLICATION : applies
  HSP_STIPEND_APPLICATION ||--o{ HSP_STIPEND_EVIDENCE : attaches
  STUDENT ||--o{ FOLLOWUP_ASSIGNMENT : assigned
  STUDENT ||--o{ INVOICE : billed
  INVOICE ||--o{ RECEIPT_ALLOCATION : paid_by
  STAFF ||--o{ PAYROLL_SLIP : compensated
  STAFF ||--o{ STAFF_ATTENDANCE : logs
  CCA_EVENT ||--o{ CCA_PARTICIPANT : includes
  STUDENT ||--o{ CCA_PARTICIPANT : competes
```

---

## 4. Installation & Configuration (**Implemented**)

- **Dependencies:** `npm ci` using canonical `package-lock.json` on Node.js `>= 20.0.0`.
- **Environment variables (`.env.example`):**
  - `BIDDALOK_HOST` (default `127.0.0.1`), `BIDDALOK_PORT` (default `3000`), `BIDDALOK_ENABLE_LAN` (`false` by default)
  - `BIDDALOK_INTERNAL_TOKEN` (shared secret for desktop-to-Express internal IPC authorization)
  - `PG_HOST`, `PG_PORT`, `PG_USER`, `PG_PASSWORD`, `PG_DATABASE` (optional PostgreSQL backend)
  - `SUPPORT_SECRET_SALT` (optional offline recovery OTP salt; disabled when unset)
  - `BIDDALOK_DEVTOOLS` (`false` in packaged builds), `DISABLE_HMR`
- **Build pipeline (`package.json`):** `npm run build` executes `vite build`, generates `.ico`/`.png` icons (`scripts/generate-icons.cjs`), fixes `crossorigin` attributes for local `file://` Electron loading (`scripts/post-build-fix.cjs`), and bundles `server.ts` via `esbuild` to `dist/server.cjs`.

---

## 5. Offline-First Architecture (**Implemented**)

- **Zero External Runtime Dependencies:** All core UI, fonts, district/upazila/union geography (`src/constants/bdUnions.json`), NCTB curriculum (`src/data/defaultCurriculumData.ts`), DSHE 36 co-curricular items (`src/data/defaultCcaData.ts`), and PDF/DOCX/XLSX generation run 100% locally.
- **PWA Asset Caching (`vite.config.ts`):** Workbox precaches 96 static assets (~7.6 MiB including offline Bengali fonts) while keeping `/api/*` requests strictly `NetworkOnly`.
- **Network Status Detection:** `src/utils/networkStatus.ts` detects connectivity transitions without blocking offline workflows.
- **Custom Local Data Folder (Desktop):** `electron/database.cjs` + `src/store/sqliteBridge.ts` allow institutions to inspect, open, or select a local storage directory on disk.

---

## 6. Data Synchronization (**Partially Implemented**)

What **is** implemented:
- Local outbox tables exist in SQLite (`sync_outbox`, `sync_metadata` in `electron/database.cjs`) and Dexie (`syncQueue` in `src/db/database.ts`).
- `src/services/hspStipendService.ts` enqueues idempotent revisioned operations into `db.syncQueue` and detects version conflicts (`HspSyncConflictException`).
- `src/pages/students/followup/components/SyncQueueTab.tsx` surfaces queued follow-up sync records in the UI.
- `src/server/routes/api.ts` exposes `/api/pg/health`, `/api/pg/enroll`, `/api/pg/sync/:domain`, `/api/pg/query/:domain`, `/api/pg/verify/certificate/:token`, `/api/pg/public/notices/:institutionId`, and `/api/pg/auth/revoke`.

What is **not yet complete** (tracked in `ROADMAP.md` v1.2):
- `src/services/SyncService.ts` posts to `/api/sync/students`, whereas `server.ts` mounts `apiRouter` at `/api/pg` (`/api/pg/sync/:domain`).
- Pull synchronization (`getSyncCursor` / `/api/query/...`) is commented out in `SyncService.ts`.
- `/api/pg/sync/:domain` only implements `upsert` for `students` (not `delete`, nor `academic_classes`, `documents`, `issued_testimonials`, or `syncId` idempotency).
- `/api/pg/media/private/:documentId` currently returns a placeholder path (`/internal/blob/...`) rather than streaming authenticated bytes.

---

## 7. Backup and Recovery (**Implemented in Desktop Mode**)

- **Cryptographic Engine (`src/security/backupCrypto.ts`):**
  - Encrypts JSON backup payloads with **AES-256-GCM** (128-bit auth tag), **PBKDF2-SHA-256** (100,000 iterations), random 16-byte salt, and random 12-byte IV.
  - Computes plaintext **SHA-256 checksum** stored in the manifest and performs an **immediate decrypt-and-verify dry run** before returning the serialized archive.
  - Retains backward-compatible readers for legacy XOR-encoded and plaintext JSON archives.
- **Backup & Restore Service (`src/services/backupService.ts`):**
  - Strips `passHash` and `salt` from exported `authData.users`.
  - Provides `validateBackupArchive()` dry-run validation with schema version compatibility checks and per-domain overlapping-ID conflict breakdown.
  - Supports optional emergency pre-restore snapshot creation (`createEmergencyBackupFirst`) and transactional SQLite restore (`electron/database.cjs`), plus audit trail logging (`recordAuditEvent`).
- **Docker / PostgreSQL Scripts (`deployment/backup.sh`, `deployment/restore.sh`):** Shell scripts for `pg_dump` + media volume tar + OpenSSL AES-256-CBC PBKDF2 encryption (requires `BACKUP_ENCRYPTION_KEY` in `deployment/.env`).
- **Known Limitation:** `createFullInstitutionBackup()` requires Electron Desktop mode (`window.desktopApi`); browser-only mode does not run the SQLite IPC backup command. Also, omitting a password falls back to `DEFAULT_SYSTEM_BACKUP_PHRASE` (flagged in `SECURITY.md` for hardening).

---

## 8. Authentication and Authorization (**Implemented — Hardening Backlog Documented**)

- **Desktop Auth (`electron/database.cjs`):** PBKDF2-SHA-512 (`100,000` iterations, 16-byte random salt), 512-bit base64url session tokens in `auth_sessions` with expiry validation, and IPC sender origin/frame checks.
- **Role-Based Access Control (`src/security/permissions.ts`, `src/security/guard.ts`, `src/App.tsx`):**
  - Default-deny role model across `super_admin`, `admin`, `teacher`, `accountant`, `staff`, and `student`.
  - Over 60 granular `ViewPermission` and `ActionPermission` keys, plus optional per-user or per-designation module allowlists (`designationPermissions`).
- **Password Policy (`src/security/passwordPolicy.ts`):** Minimum 10-character passphrase policy with a banned weak-password list and passphrase generator (`generateSecurePassphrase`).
- **Server Security (`src/security/serverSecurity.ts`, `src/security/uploadGuard.ts`):** Origin allowlist, `X-Requested-With: BiddalokApp` CSRF check, in-memory IP rate limiter (600 req/min), real magic-byte & polyglot upload checks, and strict one-way path containment.
- **Known Gaps (See Audit Report):** Browser-only `useAuthStore.ts` uses `btoa(pass)` and hardcoded dev fallback credentials; SQLite v2 bootstrap seeds `admin`/`admin123` (`mustChangePassword = 1`); Express `requireApiPermission` denies external network callers by default unless `x-biddalok-internal-auth` matches `BIDDALOK_INTERNAL_TOKEN`.

---

## 9. Student Management (**Implemented Core; Extensions Planned**)

- **Implemented:**
  - Admission & enrollment (`src/pages/AdmissionEnrollment.tsx`), Student directory & profile modal (`src/pages/Students.tsx`, `src/components/StudentProfileModal.tsx`), compound-indexed search (`queryStudentsIndexed` in `src/db/database.ts`), completeness scoring (`src/utils/studentCompletion.ts`).
  - Guardian & family workspace (`src/pages/students/GuardianWorkspace.tsx`, `src/store/useGuardianStore.ts`).
  - Daily student attendance workspace (`src/pages/students/StudentAttendanceWorkspace.tsx`, `src/store/useStudentAttendanceStore.ts`).
  - CR-80 Student ID card designer & batch A4 print view (`src/pages/StudentIdCard.tsx`, `src/components/idcard/Format1StudentCard.tsx`, `src/utils/idCardPdfExporter.tsx`).
  - Student Follow-up outreach module (`src/pages/students/followup/`): campaigns, teacher teams, assignments, home visit logs with canvas signature pad, official register printing & PDF export.
  - Secure Excel/CSV import/export (`src/utils/secureSpreadsheet.ts`).
- **Planned (`v1.2+` in `src/data/capabilityRegistry.ts`):** Student Promotion, Student Transfer, Student Withdrawal, Student Discipline, Student Documents Vault, Alumni.

---

## 10. Examination and Result Processing (**Implemented**)

- **Unified Exam Hub (`src/pages/exam/ExamHome.tsx`):** Exam settings, routines (`ExamRoutine.tsx`), admit cards (`AdmitCard.tsx`), seat planning (`SeatPlanning.tsx`), internal exam activities/attendance/overview/reports (`src/components/exam/internal/`), public exam module (`PublicExamModule.tsx`), other exam module (`OtherExamModule.tsx`), and certificates (`Certificates.tsx`).
- **Grading & Evaluation Engine (`src/utils/examCalculations.ts`, `src/utils/examOverviewCalculations.ts`):**
  - Supports CQ, MCQ, Practical, and Continuous assessment score breakdowns, plus Absent (`A`) and Withheld (`W`) markers.
  - Supports both aggregate pass (`33%` default or subject `passMarks`) and separate component pass rules (`individual_separator` / `component_33` / `separate`).
  - Implements Bangladesh secondary grading scale (`A+` 5.00 down to `F` 0.00) with contiguous rounding boundaries (`Math.round(percentage)`), verified by `src/tests/exam.test.ts` and `src/tests/phase8Grading.test.ts`.
  - Produces subject mark entry grids (`MarkEntryGrid.tsx`), tabulation sheets (`TabulationSheetView.tsx`), merit lists (`MeritListView.tsx`), and individual student mark sheets (`StudentMarksheetCard.tsx`).

---

## 11. Scholarship and Stipend Management (**Implemented**)

- **PMEAT Harmonized Stipend Program — HSP (`src/pages/scholarships/hsp/`, `src/services/hspStipendService.ts`):**
  - Versioned 30-question HSP application schema (`hspFormDefinition.ts`) with relational auto-resolution from student/guardian/institution records (`hspDataResolver.ts`).
  - Validation engine (`hspValidation.ts`) enforcing payment-channel sanitization (MFS vs Banking), Bengali digit preservation, and finalization rules.
  - Evidence attachment tracking (`hspStipendEvidences` with SHA-256 hashes via `DocumentService`), committee decision audit trail, immutable finalized snapshots, revision conflict detection, printable forms & registers (`HspStipendFormDocument.tsx`, `HspStipendRegisterDocument.tsx`, `hspStipendPdfExporter.tsx`).
- **DSHE Revenue & Other Scholarships (`src/pages/scholarships/components/RevenueScholarshipTab.tsx`, `OtherScholarshipTab.tsx`):** Application entry, custom institution/ministry logo renderer, register modal, and PDF export (`revenueScholarshipPdfExporter.tsx`).

---

## 12. Teacher, Staff & Governance Management (**Implemented**)

- **Human Resources & Payroll (`src/pages/HumanResources.tsx`, `src/services/hrService.ts`, `src/services/payrollService.ts`, `src/data/sampleStaff.ts`):**
  - Teaching and non-teaching designations mapped to Bangladesh National Pay Scale grades (Grade 6 through Grade 20).
  - Class teacher and subject teacher assignments (`classTeacherAssignments`, `subjectTeacherAssignments`).
  - Employment terms, dated staff attendance, holiday calendar, leave entitlements/requests.
  - Payroll runs, pay policies, individual salary slips, idempotent disbursements, and printable Staff ID cards (`src/utils/staffIdCardPdfExporter.tsx`).
  - Headmaster/Principal signature resolution from HR staff designation (`des_head_teacher` / `প্রধান শিক্ষক`) into student ID cards and official documents.
- **Managing Committee (`src/pages/committee/`, `src/services/committeeElectionService.ts`):**
  - Governing body member roster, election workflow, meetings and digital resolution drawer, sub-committees hub, social/member cards, and inspection print kit (`committeePdfExporter.ts`).

---

## 13. Co-Curricular Activities — CCAM (**Implemented**)

- **Master Registry & Seeding (`src/data/defaultCcaData.ts`, `src/db/migrations/ccaSchemaMigration.ts`):**
  - Idempotent, version-aware seeding of the official **DSHE 36 co-curricular activities** (15 Sports, 13 Co-Curricular, 8 Cultural) while preserving institution customizations.
- **Operations (`src/pages/Activities.tsx`, `src/components/cca/`, `src/services/ccaService.ts`):**
  - Clubs & Scouts/Guides with normalized session memberships (preventing duplicate active membership).
  - Annual event calendar, competition division groups (class eligibility rules), team & individual entries, transactional event chest number assignment, and historical session enrollment preservation (`enrollments` table).
  - Multi-judge scoring engine (`ccaJudgeScores`) with tie detection and merit ranking.
  - Sports jersey assignment & distribution tracking (`ccaJerseyAssignments`).
  - Daily Assembly logs (`ccaDailyAssemblyLogs`) with headmaster verification workflow.
  - Offline Bengali PDF document engine (`src/utils/ccaDocumentEngine.ts`, `src/utils/ccaPdfGenerator.ts`).

---

## 14. Reporting, Printing & Communication (**Implemented Core; Live SMS Gateway Planned**)

- **Reports Hub (`src/pages/Reports.tsx`, `src/services/reportRegistry.ts`, `src/services/exportService.ts`):** Executive summary metrics and student/academic/financial exports (PDF, DOCX, XLSX).
- **Printing Engine (`src/utils/pdfGenerator.ts`, `src/utils/fontLoader.ts`, `src/utils/idCardPdfExporter.tsx`):**
  - Strict physical dimensions for CR-80 cards (`54mm × 85.6mm`, `3.18mm` radius) with A4 multi-card imposition grids and cut marks.
  - Embedded offline Bengali font loading and grapheme-safe text shaping (`Intl.Segmenter`) to avoid broken conjuncts (যুক্তবর্ণ) in exported PDFs.
- **Testimonials (`src/pages/Testimonial.tsx`, `src/services/testimonialService.ts`, `src/pages/TestimonialVerificationPage.tsx`):** Serialized certificate generation with printable designs (`public/designs/*.svg`) and QR verification route.
- **Communication (`src/pages/communication/Communication.tsx`, `src/services/messagingAdapter.ts`):** Notice drafts, invitation wizard, WhatsApp URL formatting (`src/utils/whatsapp.ts`), and local `messageQueue` (**Implemented**). Automated SMS delivery currently uses `TestMessagingAdapter` (**Partially Implemented** — live SMS gateway integration planned).
