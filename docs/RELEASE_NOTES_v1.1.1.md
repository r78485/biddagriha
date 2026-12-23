# Biddalok ERP — v1.1.1 Official Release

**Release Date:** December 22, 2026  
**Version:** `v1.1.1` (Stable)  
**Platform:** Windows Desktop (`x64` — NSIS Installer & Portable) · Web / Offline PWA  
**Database Schema:** SQLite `v10` (Desktop) · Dexie IndexedDB `v20` (Web/PWA) — *100% backward-compatible*  
**License:** Apache-2.0 (First-Party Code) · Verified SIL OFL 1.0/1.1 Font Notices Bundled  
**Full Changelog:** [`v1.1.0...v1.1.1`](https://github.com/AhammadAnsar/Biddalok/compare/v1.1.0...v1.1.1)

---

## Welcome to Biddalok ERP v1.1.1

**v1.1.1** is our biggest stability, curriculum, examination-accuracy, and institutional-operations milestone since `v1.1.0`. Every change in this release comes directly from real school, college, and madrasah workflows—preventing mark-entry data loss during sudden power cuts, automating Bangladesh NCTB/BMEB multi-level curricula and student-wise subject selection, keeping merit lists and dynamic tabulation sheets mathematically accurate, and making encrypted disaster recovery effortless.

> **সংক্ষেপে (বাংলায়):** **বিদ্যালোক ERP v1.1.1** সংস্করণে যুক্ত হয়েছে ক্র্যাশ-সেফ SQLite v10 / Dexie v20 ডাটাবেজ সুরক্ষা, বাংলাদেশ শিক্ষা নীতিমালা ভিত্তিক সার্চেবল অনবোর্ডিং ও পদবি মাস্টার, প্রাথমিক/মাধ্যমিক/উচ্চমাধ্যমিক/স্কুল অ্যান্ড কলেজ/ইবতেদায়ী/দাখিল/আলিম স্বয়ংক্রিয় কারিকুলাম ও বিষয় ব্যবস্থাপনা, শিক্ষার্থীভিত্তিক ঐচ্ছিক ও ৪র্থ বিষয় নির্বাচন (মিউচুয়াল এক্সক্লুশন ও ডুপ্লিকেট প্রতিরোধসহ), ডাইনামিক ট্যাবুলেশন শিট, কেন্দ্রীয় পাস-ফার্স্ট মেধাক্রম নীতিমালা, মূল্যায়ন কাঠামো অটো-ফিক্স, এনক্রিপ্টেড ব্যাকআপ সেফটি ভল্ট এবং Apache-2.0 ওপেন-সোর্স কমপ্লায়েন্স।

---

## What's New & Improved

### 1. Universal Bangladesh Education Policy Master & Optimized Onboarding (SQLite v10 / Dexie v20)
- **Compact Searchable Dependent Dropdowns:** Instant institution type & subtype selection across Primary, Secondary, School & College, College, and Madrasah (Ebtedayi, Dakhil, Alim) with multi-wing academic support and profile-aware placeholders.
- **Verified Designation Master & Profile-Driven Activation:** Official NCTB/DPE/DSHE/DME/BMEB designations, policy references, and idempotent activation with profile-change impact preview and centralized examination centre resolution.

### 2. Database-Driven Multi-Level Curriculum & Automatic Class-Subject Initialization
- **Complete 7-Level Curriculum Catalog:** Primary (Class 1–5; Pre-Primary/Play/Nursery/KG kept institution-defined), Secondary (Class 6–10), Higher Secondary / College (Class 11–12 with individual Paper 1 & 2 records and gated specialized groups), School & College (multi-wing reuse with zero duplicates), Ebtedayi (Class 1–5 with split Class 5 Arabic papers), Dakhil (General, Science, Mujabbid, Hifzul Quran), and Alim (General, Science, Mujabbid Mahir).
- **Canonical Class-Subject Binding & Startup Recovery:** Fresh browser onboarding awaits full Dexie/SQLite persistence of classes, curriculums, master subjects, and canonical `classId`-bound mappings before completion, while existing installations safely self-repair missing assignments without ever altering existing marks distributions, pass marks, or historical results.

### 3. Student-Wise Subject Selection, Mutual Exclusion & Dynamic Tabulation Slots
- **Centralized Student Subject Selection Manager (`Academic > Curriculum & Subjects`):** Assign per-student Class 6–8 continuous-assessment electives (select 1), Science/Humanities alternative compulsory subjects (Biology vs Higher Math, Economics vs Civics), and 4th subjects with live pending-selection reminders, duplicate prevention, and an explicit confirmation guard whenever existing marks are present.
- **Unified Single-Source Result Engine & Dynamic Tabulation Sheet:** Mark Entry, Result Processing, Merit List, Tabulation Sheet, Marksheet, and Progress Reports all consume each student's actual assigned subjects—never counting unassigned subjects as absent or failed. Cohort-divergent 4th subjects, selective CA subjects, and alternative compulsory subjects consolidate into clean shared logical tabulation slots showing each student's actual Subject Master short code.

### 4. Crash-Safe SQLite Durability & Zero-Data-Loss Mark Entry
Power outages and abrupt restarts are a daily reality in many institutions. We hardened the desktop persistence layer so entered exam marks stay safe:
- **SQLite `examResults` Durability:** Dedicated crash-safe persistence for exam results with automatic WAL checkpoint flushes (`PRAGMA wal_checkpoint`).
- **Mark-Entry Unload Flush:** Unsaved edits in the Mark Entry Grid are automatically flushed before page navigation or window unload.
- **Post-Login Hydration:** Clean, deterministic hydration right after authentication guarantees desktop views always reflect the latest committed SQLite state.

### 5. Smarter Examination Engine & Assessment Reconciliation
- **Assessment Config Versioning & Reconciliation:** Subject mappings are versioned (`assessmentConfigVersion`, `assessmentSchemaSignature`) with user-approved reconciliation strategies (*Clear Obsolete*, *Map & Merge*, *Reset for Re-entry*, or *Keep Untouched*).
- **Actionable Conflict Quick-Nav & 1-Click Auto-Fix:** Jump straight to affected subjects or resolve conflicts in one click—while protecting published/approved exams from silent edits.
- **Scoped Bulk Marks Deletion + 1-Click Undo:** Safely clear marks for a single `(Session, Exam, Class, Section, Subject)` with exact student-count preview, RBAC guardrails, audit logging, and 1-click **Recovery Snapshot Restore**.

### 6. Pass-First Merit Ranking & 5-State Mark Precision
- **Centralized Merit Ranking Policy:** Configure **Total Obtained Marks Based** or **GPA Based** ranking with deterministic tie-breakers (`GPA`, `Total Marks`, `Failed Count`, `Class Roll`).
- **Mandatory 3-Tier Pass-First Hierarchy:** Across Merit List, Tabulation Sheet, Marksheet Studio, Promotion Report, Dashboard, PDF, and Excel exports, students who pass all compulsory subjects **always** rank ahead of students with failed subjects, followed by absent/withheld records (`rank: 0`).
- **5-State Mark Distinction (`entered | zero | absent | not_entered | not_applicable`):** Unentered marks stay blank (`''`), genuine zeros render as `0`/`০`, and absences render cleanly as `A`/`অনু.`.

### 7. Fixed-A4 Marksheet Studio, Core ERP Modules & Encrypted Safety Vault
- **Marksheet Studio & Public QR Verification:** Fixed-A4 print precision, configurable QR payload modes, public Progress Report & Transfer Certificate verification, Promotion Report Studio, and Blank Marks Entry Sheets.
- **Activated Institutional ERP Modules:** Student Promotion, Transfer, Discipline, Alumni, Hostel Management, Student Fee Collection Workspace, Chart of Accounts, Official Correspondence Workspace, CCAM, and HSP Stipend.
- **Multi-Engine AES-256-GCM Encrypted Backup & Safety Vault:** Onboarding disaster-recovery restore modal and large-archive OOM fixes.

### 8. Production Reliability, Apache-2.0 OSS Compliance & Security Hardening
- **Production Startup Fix & Real Browser Smoke Test:** Resolved fresh-browser `Minified React error #130` startup crash and added an automated headless Chromium production smoke test (`npm run smoke:prod`) to CI and Release pipelines.
- **Apache-2.0 Open-Source Licensing:** Added official `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`, and bundled authentic SIL OFL 1.0/1.1 font notices for Kalpurush and SolaimanLipi (keeping Noto Serif Bengali as default).
- **Zero `npm audit` Vulnerabilities & Build Integrity:** Node.js 22 CI/Docker, CodeQL v4, hardened Gitleaks scanning, `53` test files (`373` passing tests), and automated packaged `app.asar` integrity verification (`scripts/verify-electron-package.cjs`).

---

## Downloads & Integrity Verification (`win32` / `x64`)

Choose the installer that fits your setup:
- **Recommended (`Setup`):** Full Windows installer with Start Menu & Desktop shortcuts and safe uninstaller (`deleteAppDataOnUninstall: false`).
- **Portable:** Single standalone `.exe`—run directly from a folder or USB drive without installation.

| File | Type | Size | SHA-256 Checksum |
| :--- | :--- | ---: | :--- |
| `Biddalok by SoftDows Setup 1.1.1.exe` | Windows Installer (NSIS) | `122.1 MB` (`127,994,704` B) | `f592789594900cfe15eb0a0fef1d9981e5b616534f2e76875106ff10ee5761bc` |
| `Biddalok by SoftDows 1.1.1.exe` | Windows Portable | `121.9 MB` (`127,772,738` B) | `00c8eab8db30d8adee81fd9d2e4362a7bb6825d857f4fc06ebde30b8c91a5b0d` |
| `CHECKSUMS.sha256` | Verification Hashes | — | Official SHA-256 manifest for `v1.1.1` binaries |
| `release-manifest.json` | Release Metadata | — | Version, channel, compatibility & signing status |
| `SBOM.json` | CycloneDX 1.4 SBOM | — | Complete dependency bill of materials |
| `BUILD_PROVENANCE.json` | Build Provenance | — | Platform, Node runtime & signing attestation |

### Verify Download Integrity (Windows PowerShell)
```powershell
Get-FileHash ".\Biddalok by SoftDows Setup 1.1.1.exe" -Algorithm SHA256
```
Confirm the output matches `f592789594900cfe15eb0a0fef1d9981e5b616534f2e76875106ff10ee5761bc` (or `00c8eab8db30d8adee81fd9d2e4362a7bb6825d857f4fc06ebde30b8c91a5b0d` for the Portable build).

> **Important Disclosure — Unsigned Community Build:**  
> This release does not currently include a paid Windows Authenticode code-signing certificate (`codeSigned: false`, `signingStatus: "unsigned"`). On first launch, Windows Defender SmartScreen may show *"Windows protected your PC"*. Verify the SHA-256 checksum above, then click **More info → Run anyway** to proceed safely.

---

## Upgrading from v1.1.0 (Zero Data Loss)

1. **Take a Quick Safety Backup (Recommended):** Before upgrading a live school computer, go to **System Admin → Backup & Restore** and export a password-protected `.bdlk` backup.
2. **Run the `v1.1.1` Installer:** Close Biddalok, then run `Biddalok by SoftDows Setup 1.1.1.exe`.
3. **Automatic Schema Upgrade:** On first launch, your existing SQLite database upgrades transparently to schema `v9` with all students, staff, exams, marks, accounts, and credentials preserved intact—and you'll see the new **v1.1.1 Upgrade Welcome Modal** confirming everything is ready.

---

## Need Help or Found a Bug?
- **Bug Reports & Feature Requests:** [GitHub Issues](https://github.com/AhammadAnsar/Biddalok/issues)
- **Security Disclosures:** See [`SECURITY.md`](../SECURITY.md)
- **Maintainer:** Ansar Ahammad · SoftDows (`https://softdows.com/biddalok`)
