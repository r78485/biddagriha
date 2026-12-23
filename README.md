# Biddalok (বিদ্যালোক)

**Offline-first school and educational institution management system built for secondary schools, madrasahs, and colleges in Bangladesh.**

[বাংলা সংস্করণ (README.bn.md)](./README.bn.md) · [Technical Architecture](./docs/TECHNICAL_DOCUMENTATION.md) · [Website Deployment Guide](./docs/WEBSITE_DEPLOYMENT_GUIDE.md) · [Readiness Report](./docs/FINAL_OSS_READINESS_REPORT.md) · [License Review](./docs/LICENSE_DECISION_REPORT.md) · [Roadmap](./ROADMAP.md) · [Security](./SECURITY.md) · [Privacy](./PRIVACY.md)

[![CI](https://github.com/AhammadAnsar/Biddalok/actions/workflows/ci.yml/badge.svg)](https://github.com/AhammadAnsar/Biddalok/actions/workflows/ci.yml)
[![CodeQL Static Analysis](https://github.com/AhammadAnsar/Biddalok/actions/workflows/codeql.yml/badge.svg)](https://github.com/AhammadAnsar/Biddalok/actions/workflows/codeql.yml)
[![Secret Detection](https://github.com/AhammadAnsar/Biddalok/actions/workflows/secret-scan.yml/badge.svg)](https://github.com/AhammadAnsar/Biddalok/actions/workflows/secret-scan.yml)

---

## Overview

Biddalok is a local-first education ERP designed to operate without continuous internet access or paid cloud hosting. Institutions can run it as a Windows desktop application (Electron + SQLite) or in a local browser/PWA (React + IndexedDB) while keeping student, guardian, academic, financial, and administrative records under direct institutional custody.

Key engineering properties verified in this codebase:

- **Offline-First Storage:** Canonical local persistence via SQLite (`better-sqlite3`, schema `v9`, WAL + `FULL` sync durability) on Windows desktop and IndexedDB (`Dexie.js`, schema `v19`) + `idb-keyval` in browser/PWA mode, with Workbox service-worker asset precaching.
- **Bangladesh Education Standards:** Dual Bengali/English interface, native Bengali numerals (`toBengaliNumber`), offline-bundled Bengali fonts, EIIN/MPO/School Code metadata, NCTB curriculum mappings, Bangladesh Division-to-Union address hierarchy, Bangladesh secondary GPA 5.00 grading logic, PMEAT Harmonized Stipend Program (HSP) 30-question workflows, and DSHE 36-activity co-curricular registers.
- **Relational Data Integrity:** Entities resolve dynamically by normalized IDs (`classId`, `sectionId`, `groupId`, `sessionId`, `designationId`, `authorityLogoCode`) across students, staff, committees, exams, stipends, transfer certificates, and institutional documents.
- **Print-Ready Institutional Outputs:** ISO/IEC 7810 ID-1 (CR-80: `54mm × 85.6mm`) student and staff ID cards, A4 mark sheets, tabulation sheets, admit cards, seat plans, testimonials, transfer certificates, paginated stipend/withdrawal registers, and committee inspection kits.
- **Security by Default:** Fresh installations ship with zero default or hardcoded passwords, enforce interactive first-run administrator setup (`>= 10` characters), hash credentials with salted PBKDF2, require user-supplied passphrases (`>= 8` characters) for AES-256-GCM backups, and keep external cloud sync disabled by default.

> **License:** First-party Biddalok source code is licensed under the **Apache License, Version 2.0** ([LICENSE](./LICENSE) · [NOTICE](./NOTICE)); `package.json` retains `"private": true` as npm registry publication is not intended. Third-party dependencies and bundled SIL OFL fonts (`Noto Serif Bengali` default, `Noto Sans Bengali`, `Inter`, `SolaimanLipi` v2.002 `OFL-1.1`, `Kalpurush` v0.258 `OFL-1.0`) retain their respective licenses ([THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) · [public/fonts/LICENSES/](./public/fonts/LICENSES/README.md)).

---

## Application Preview

All screenshots below were captured from the production build using synthetic demo data (`Adarsha Model High School (Synthetic Demo)`, EIIN `000000`, fictional students — zero real personal or school records).

| First-Run Institution Onboarding | Executive Dashboard |
| :---: | :---: |
| ![First-Run Onboarding Wizard](./docs/screenshots/01-onboarding.png) | ![Executive Dashboard](./docs/screenshots/03-dashboard.png) |

| Student Directory & Profiles | CR-80 Student ID Card Studio (Front & Back) |
| :---: | :---: |
| ![Student Directory](./docs/screenshots/04-students.png) | ![CR-80 Student ID Card Studio](./docs/screenshots/05-id-card.png) |

| Examination & GPA Overview | Co-Curricular Activities (DSHE 36-Item Catalog) |
| :---: | :---: |
| ![Examination Overview](./docs/screenshots/06-exam.png) | ![Co-Curricular Activities Management](./docs/screenshots/08-activities.png) |

Additional screenshots ([Login](./docs/screenshots/02-login.png), [Scholarships & Stipends](./docs/screenshots/07-scholarships.png)) and privacy rules are in [docs/screenshots/README.md](./docs/screenshots/README.md).

---

## Core Modules & Implementation Status

Status reflects verified code in `src/data/capabilityRegistry.ts` and automated tests (`51` test files, `356` tests).

| Module | Status | Verified Capabilities |
| :--- | :--- | :--- |
| **Student Management** | Implemented | Admission & enrollment, virtualized directory & profile modal, bulk edit, guardian workspace, daily attendance, CR-80 ID cards, follow-up campaigns & home visits, Excel/CSV import/export, student report PDFs |
| **Student Lifecycle & Hostel** | Implemented | Batch student promotion, inter-class/section transfer workflow, student discipline log, alumni registry, and hostel/dormitory management |
| **Student Withdrawal & Transfer Certificate (TC)** | Implemented | Office and public (`#/public/tc-apply`) TC application intake, review & financial clearance, atomic sequence numbering, printable Transfer Certificate, Acknowledgement Receipt, Official Letter, paginated Distribution Register, delivery confirmation, certificate archive, QR verification (`#/verify/tc/:token`) |
| **Academic & Curriculum** | Implemented | Classes, sections, groups, sessions, admission years, NCTB subject & curriculum mappings, Bangladesh Division → District → Upazila → Union address dataset |
| **Examination & Results** | Implemented | Internal and public exam workspaces, exam terms, routines, admit cards, seat planning, examinee attendance, CQ/MCQ/Practical/Continuous mark entry, Bangladesh secondary GPA/grade calculation, pass-first & failed-count merit ranking, tabulation sheets, mark sheets, certificates |
| **Scholarships & Stipends** | Implemented | PMEAT Harmonized Stipend Program (HSP) 30-question form, Parent NID Certificate issuance, evidence attachments, validation, committee approval trail, paginated HSP registers, DSHE revenue & other scholarships, Bank/MFS resolution, Relational Authority Logo Manager |
| **Institutional Website Management** | Implemented | CMS for institutional pages, notices, and gallery projected directly from authoritative ERP data with automated `verifyNoPrivateDataLeakage()` privacy gate; Mode A static build (ZIP download + GitHub → Cloudflare Pages deployer); Mode B integrated Node.js public site (`#/site`, `/api/public/website`) |
| **Human Resources & Payroll** | Implemented | Teacher and staff profiles, designations, Bangladesh pay scale grades, class/subject teacher allocation, staff attendance, leave management, monthly payroll calculation & pay slips, staff ID cards |
| **Managing Committee Governance** | Implemented | Governing body roster, committee election workflow, meetings & digital resolutions, sub-committees, printable inspection kit |
| **Co-Curricular Activities (CCAM)** | Implemented | Official DSHE 36-activity catalog, clubs & scouts, event calendar, competition groups, transactional chest numbers, multi-judge scoring, sports jersey tracking, daily assembly logs |
| **Finance & Accounting** | Implemented | Chart of accounts, fiscal periods, fee heads, student invoices, receipts, double-entry journal postings, concessions, refunds |
| **Testimonials & QR Verification** | Implemented | Official testimonial generation with serial tracking and unauthenticated public QR verification (`#/verify/testimonial/:token`) |
| **Encrypted Backup & Recovery** | Implemented (Desktop) | AES-256-GCM + PBKDF2-SHA-256 encrypted archives (`.bdlk`) requiring user passphrases (`>= 8` chars), SHA-256 checksum verification, dry-run inspection, restore, and pre-restore emergency snapshot |
| **PostgreSQL Multi-Device Sync** | Partial (Disabled by Default) | Local `sync_outbox` / `syncQueue` and hardened `/api/pg/*` enrollment & push endpoints exist; pull sync and multi-domain conflict resolution remain incomplete (`BIDDALOK_ENABLE_PG_SYNC=false`, `ENABLE_CLOUD_SYNC=false`) |
| **SMS Gateway Integration** | Partial (Simulated) | Notice drafts, invitation wizard, and offline `messageQueue` exist; `src/services/messagingAdapter.ts` currently uses `TestMessagingAdapter` |

---

## Core Operational Workflows

### 1. First-Run Setup & Daily Access
1. On an empty database (`0` users), Biddalok opens the **4-step Onboarding Wizard** (`Institution Type & Profile → Institution Identity → Address & Head of Institution → Administrator Account`), automatically adapting identifiers, boards, and default academic classes for Primary, Secondary, College, Madrasah, and School & College profiles.
2. The initial administrator sets a strong password (`>= 10` characters; weak/common passwords rejected). Once a `super_admin` account exists, unauthenticated onboarding (`auth:setup`) is locked permanently.
3. Subsequent staff accounts receive role-based and designation-based module permissions (`super_admin`, `admin`, `teacher`, `accountant`, `staff`) enforced by default-deny guards.

### 2. Student Withdrawal & Transfer Certificate (TC) Workflow
Withdrawal transitions a student's lifecycle state while preserving historical enrollment, attendance, exam, and financial records (never hard-deleting institutional history).

```mermaid
flowchart LR
  A["Intake: Office Modal or Public Form (#/public/tc-apply)"] --> B["Application Review & Auto Financial Clearance"]
  B --> C["Approve & Atomic Sequence Allocation"]
  C --> D["Issue Official TC + Snapshot Hash + QR Token"]
  D --> E["Print TC, Acknowledgement, Official Letter & Register"]
  E --> F["Confirm Delivery & Archive"]
  D -.-> G["Public QR Verification (#/verify/tc/:token)"]
```

### 3. Examination & Result Processing Workflow
1. **Configure:** Define exam term, grading rules, and class-subject NCTB mappings (`Curriculum` → `Exam Settings`).
2. **Prepare:** Generate exam routines, printable Admit Cards, room-wise Seat Plans, and Examinee Attendance sheets.
3. **Evaluate:** Enter CQ, MCQ, Practical, and Continuous Assessment marks in `MarkEntryGrid`. Component pass rules, rounding, letter grades, and GPA (5.00 scale) compute deterministically via `examCalculations.ts`.
4. **Publish:** Export A4 Tabulation Sheets, Merit Lists, individual Mark Sheets, and Exam Overview PDFs.

### 4. PMEAT HSP Stipend & Authority Document Workflow
1. **Configure Authority Logos (Once):** Upload official authority logos (Government of Bangladesh, PMEAT, DSHE, Education Boards, Ministry of Education) in **System Settings → Authority Logos** (`AuthorityLogoManager`). Forms resolve them relationally by code.
2. **Collect & Validate:** Complete the 30-question HSP stipend form (`hspFormDefinition.ts`) with separate admission/current session tracking, Bank/MFS validation (`bankMfsResolver.ts`), and conditional evidence checks.
3. **Committee Review & Printing:** Record committee decisions with masked audit logs; print 5-page HSP application forms, Parent NID Certificates, and paginated Stipend Registers.

### 5. Institutional Website Publishing & Privacy Gate
Biddalok generates public institutional websites from the same authoritative ERP data without exposing private records:

```mermaid
flowchart LR
  DB["Authoritative ERP Stores (Institution, HR, Committee, Academic, Exam, CCA)"] --> Proj["projectPublicWebsiteBundle()"]
  Proj --> Gate{"verifyNoPrivateDataLeakage()"}
  Gate -->|Violation Detected| Block["Publication Blocked"]
  Gate -->|Verified Clean| ModeA["Mode A: Static HTML/CSS/JS ZIP or GitHub -> Cloudflare Pages"]
  Gate -->|Verified Clean| ModeB["Mode B: Integrated Node.js Public Site (#/site + /api/public/website)"]
```

Private fields (student/guardian NIDs, BRNs, bank/MFS numbers, stipend records, payroll, credentials, sessions, and unapproved drafts) are excluded by default and verified by automated leakage tests (`websiteManagement.test.ts`). See [docs/WEBSITE_DEPLOYMENT_GUIDE.md](./docs/WEBSITE_DEPLOYMENT_GUIDE.md).

---

## System Architecture

```mermaid
flowchart TB
  subgraph Client["Client Application (React 19 + TypeScript 5.8 + Tailwind CSS v4)"]
    UI["ERP Workspaces & Public Routes (#/site, #/verify/testimonial, #/verify/tc, #/public/tc-apply)"]
    Store["Zustand 5 State & Domain Registry"]
    Export["Offline Document & PDF Engine (jsPDF, docx, xlsx, QRCode)"]
  end

  subgraph LocalStorage["Offline-First Local Persistence"]
    Dexie["Browser/PWA: Dexie.js (IndexedDB, Schema v19)"]
    Keyval["Settings & Audit Ledger: idb-keyval"]
    SQLite["Electron Desktop: better-sqlite3 (SQLite, Schema v9)"]
    Media["Local Media Vault (AppData or /Media)"]
  end

  subgraph Server["Optional Local / Self-Hosted Express 4 Server (server.ts)"]
    LocalAPI["Loopback Default (127.0.0.1) — Media Upload Guard & /api/public/website"]
    PGSync["Optional PostgreSQL Sync (/api/pg/*, Disabled by Default)"]
  end

  UI --> Store
  Store --> Dexie
  Store --> Keyval
  Store -->|Authenticated Electron IPC| SQLite
  UI --> Export
  SQLite --> Media
  LocalAPI --> Media
  LocalAPI -.->|Opt-in: BIDDALOK_ENABLE_PG_SYNC=true| PGSync
```

---

## Technology Stack

| Layer | Technologies (`package.json`) |
| :--- | :--- |
| **Runtime & Desktop** | Node.js `>=22 <25`, Electron `^43.9.2` (Windows x64 NSIS) |
| **Frontend** | React `19.x`, TypeScript `~5.8.2`, Vite `6.x`, React Router `7.x`, Tailwind CSS `4.x` |
| **State & Local Databases** | Zustand `5.x`, Dexie.js `4.4.x` (IndexedDB v19), `idb-keyval`, `better-sqlite3` `13.x` (SQLite v9) |
| **Optional Server** | Express `4.22.x`, Multer `2.5.x`, PostgreSQL (`pg` `8.x`, gated off by default) |
| **Document & Print Generation** | `jsPDF`, `jspdf-autotable`, `html-to-image`, `html2canvas`, `docx`, `xlsx` (`@e965/xlsx`), `qrcode.react` |
| **Verification Tooling** | Vitest `5.x`, ESLint `10.x`, TypeScript (`tsc --noEmit`), `fake-indexeddb`, Headless Chromium CDP Smoke Test, Gitleaks, GitHub CodeQL `v4` |

---

## Security & Privacy Summary

- **Electron Hardening:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, allowlisted preload bridge (`electron/preload.cjs`), main-frame origin checks, and session-authenticated database/document IPC handlers (`electron/database.cjs`).
- **Authentication:** PBKDF2-SHA-512 with `crypto.timingSafeEqual` and 512-bit session tokens on desktop; salted WebCrypto PBKDF2-SHA-256 in browser mode (with transparent one-time migration from legacy Base64 browser records).
- **Backup Protection:** AES-256-GCM authenticated encryption with PBKDF2-SHA-256 key derivation (`100,000` iterations) and mandatory user passphrases (`>= 8` characters).
- **File Upload Guard (`src/security/uploadGuard.ts`):** Extension allowlist, MIME-to-extension matching, JPEG/PNG/PDF/WebP magic-byte verification, polyglot payload scanning, 10 MB limit, and path containment.
- **No Unsolicited Data Transmission:** Student records remain strictly on the local machine unless an administrator explicitly configures opt-in sync or initiates a manual export. Report security issues privately via [SECURITY.md](./SECURITY.md).

---

## Installation & Development

### Prerequisites
- **Node.js** `22.x` – `24.x` (`>=22 <25` in `package.json`)
- **npm** (lockfile: `package-lock.json`)
- **Windows 10/11 (x64)** for building the Electron NSIS installer

### 1. Clone and Install
```bash
git clone https://github.com/AhammadAnsar/Biddalok.git
cd Biddalok
npm ci
```

### 2. Optional Environment File
Local web and desktop operation requires no `.env` file. For custom server ports, LAN binding (`BIDDALOK_ENABLE_LAN=true`), or opt-in PostgreSQL sync:
```bash
cp .env.example .env
```

### 3. Run Locally
```bash
# Local Web & Express server (loopback default: http://127.0.0.1:3000)
npm run dev

# Electron desktop development mode
npm run electron:dev
```

### 4. Quality Gates & Production Build
```bash
npm run typecheck   # TypeScript static check (0 errors)
npm run lint        # ESLint check (0 errors, 0 warnings)
npm test            # Vitest suite (51 test files, 356 tests)
npm run build       # Production web bundle + dist/server.cjs
npm run smoke:prod  # Headless Chromium production startup, onboarding, login & offline smoke test
```

### 5. Build Windows NSIS Installer & Release Checksums
```bash
npm run electron:build:win
node scripts/generate-release-artifacts.cjs
```
Outputs are written to `release/` (`Setup .exe`, `CHECKSUMS.sha256`, `release-manifest.json`, `SBOM.json`, `BUILD_PROVENANCE.json`). Community Windows builds are currently **unsigned** (no Authenticode certificate configured); verify SHA-256 checksums before installation. See [docs/RELEASE_NOTES_v1.1.1.md](./docs/RELEASE_NOTES_v1.1.1.md).

---

## Known Limitations

- **Unsigned Windows Binaries:** Windows SmartScreen may warn on unsigned community installers; SHA-256 verification is documented in release notes.
- **Desktop Packaging Scope:** Verified on Windows x64 (`win32`); Linux and macOS desktop installers are planned for `v1.3+`.
- **Incomplete Sync & SMS:** Multi-device PostgreSQL pull sync and live SMS gateway adapters remain disabled/simulated until `v1.2`.

---

## Documentation Index

| Document | Scope |
| :--- | :--- |
| [README.bn.md](./README.bn.md) | Bengali overview, workflows, and setup instructions |
| [docs/TECHNICAL_DOCUMENTATION.md](./docs/TECHNICAL_DOCUMENTATION.md) | Detailed architecture, database schemas, and module internals |
| [docs/WEBSITE_DEPLOYMENT_GUIDE.md](./docs/WEBSITE_DEPLOYMENT_GUIDE.md) | Dual-mode institutional website publishing (GitHub/Cloudflare Pages & Node.js) |
| [docs/FINAL_OSS_READINESS_REPORT.md](./docs/FINAL_OSS_READINESS_REPORT.md) | Security remediation evidence, CI/CD & Dependabot PR review, verification gates |
| [docs/LICENSE_DECISION_REPORT.md](./docs/LICENSE_DECISION_REPORT.md) · [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) | Full dependency/asset license audit, third-party attributions, and `Apache-2.0` vs. `AGPL-3.0-or-later` comparison |
| [docs/RELEASE_NOTES_v1.1.1.md](./docs/RELEASE_NOTES_v1.1.1.md) | Latest v1.1.1 release notes, installer checksums, signing status, upgrade notes |
| [docs/PILOT_FEEDBACK_FRAMEWORK.md](./docs/PILOT_FEEDBACK_FRAMEWORK.md) | Privacy-preserving institutional pilot & outcome evaluation protocol |
| [CONTRIBUTING.md](./CONTRIBUTING.md) · [docs/GOOD_FIRST_ISSUES.md](./docs/GOOD_FIRST_ISSUES.md) | Contribution workflow, coding conventions, and verified open issues |
| [SECURITY.md](./SECURITY.md) · [PRIVACY.md](./PRIVACY.md) | Vulnerability reporting, security controls, and student data protection |
| [GOVERNANCE.md](./GOVERNANCE.md) · [MAINTAINERS.md](./MAINTAINERS.md) | Project stewardship and maintainer responsibilities |
| [ROADMAP.md](./ROADMAP.md) · [IMPACT.md](./IMPACT.md) · [CHANGELOG.md](./CHANGELOG.md) | Milestones, evidence-based impact assessment, and release history |

---

## Maintainer

Initiated and maintained by **Ansar Ahammad** (**SoftDows**). See [MAINTAINERS.md](./MAINTAINERS.md) and [SUPPORT.md](./SUPPORT.md).
