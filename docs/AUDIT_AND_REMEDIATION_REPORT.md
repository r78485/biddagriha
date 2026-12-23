# Biddalok (বিদ্যালোক) — Open Source Repository Audit, Security & Remediation Report

**Audit Date:** 2026-12-01  
**Audited Version:** `1.1.0` (`package.json`)  
**Audited Git Baseline:** Commit `a0bdb0e` (`master`, tag `pre-ux-audit-baseline`) + uncommitted working tree changes  
**Audit Scope:** Full repository structure, Git history, architecture, schemas, security, student privacy, dependency licenses, build/CI/test verification, and open-source readiness.

---

## 1. Executive Summary

Biddalok is a substantial, genuine offline-first education ERP (647+ files, React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, Electron 43, Dexie v17, SQLite v6, 37 Vitest test suites) with deep domain alignment for educational institutions in Bangladesh (NCTB curriculum, Bangladesh secondary GPA rules, CR-80 ID cards, PMEAT HSP stipends, DSHE 36 co-curricular activities, Managing Committee governance, double-entry finance, HR/payroll, and Bengali typography).

However, **the repository is NOT yet ready to be switched to Public visibility** until several concrete **licensing, Git-history privacy, and authentication/dependency blockers** are resolved by the project owner. All safe working-tree hardening, open-source foundation files, CI/security workflows, ESLint fixes, and technical documentation have been completed and verified; destructive or owner-authority actions (assigning a license, rewriting Git history, publishing the repo, or deleting `archive/`) were intentionally withheld pending owner approval.

---

## 2. Phase 1 — Repository & Engineering Audit (Verified Evidence)

### 2.1 Git & Repository Structure Findings
- **Single Baseline Commit + Large Uncommitted Delta:** Git history contains only one commit (`a0bdb0e`, 647 files, `2026-11-10`) plus ~85 modified/untracked files (including the complete CCAM and HSP Stipend modules). No Git remote is configured locally.
- **Branch Name Mismatch:** Local branch is `master`, whereas previous `.github/workflows/ci.yml` only triggered on `["main", "develop"]`. *(Fixed in `ci.yml`, `codeql.yml`, `secret-scan.yml` to cover `main`, `master`, and `develop`.)*
- **Duplicate Lockfile:** Both `package-lock.json` (canonical per README) and `bun.lock` (101 KB) are tracked in Git.
- **Unused Production Dependency:** `@google/genai` (`^2.4.0`) is listed in `package.json` `dependencies`, yet zero imports exist anywhere in `src/`, `server.ts`, or `electron/`.
- **Legacy Clutter (`archive/`):** Contains 269 legacy patch scripts, previous audit notes, a 0-byte `archive/legacy_patches/biddalok.sqlite`, and a corrupted `archive/legacy_patches/test.xlsx` (UTF-8 re-encoded ZIP).
- **Stale Documentation:** Prior `README.md` listed Electron `33.2.1` (actual: `43.7.9`); `OPERATOR_RUNBOOK.md` lists Version `2.5.0`, React 18, Dexie v6 (actual: `1.1.0`, React 19, Dexie v17); `AGENTS.md` lists React 18.
- **UTF-8 Mojibake Bug:** `src/pages/Website.tsx` lines 8 and 10 contain corrupted Bengali strings (`titleBn`, `descriptionBn`).
- **Deployment Config Drift:**
  - `deployment/Dockerfile` uses `node:18-alpine`, incompatible with Node `>= 20` requirement.
  - `deployment/docker-compose.yml` injects `DATABASE_URL` and `JWT_SECRET`, whereas `src/server/db.ts` reads `PG_HOST`/`PG_PORT`/`PG_USER`/`PG_PASSWORD`/`PG_DATABASE` and never reads `DATABASE_URL` or `JWT_SECRET`.
  - `src/server/migrations.ts` line 59 defines `FOREIGN KEY (class_id, institution_id) REFERENCES academic_classes(id, institution_id)` without a matching `UNIQUE(id, institution_id)` on `academic_classes`.
  - `src/services/SyncService.ts` posts to `/api/sync/students` instead of `/api/pg/sync/students`, and pull sync is commented out.

### 2.2 Verification Baseline vs. Post-Optimization Results

| Verification Check | Baseline (Before Audit) | After Optimization |
| :--- | :--- | :--- |
| `npm run typecheck` (`tsc --noEmit`) | PASS (0 errors) | **PASS (0 errors)** |
| `npm run lint` (`eslint .`) | **FAIL (31 errors, 10 warnings)** | **PASS (0 errors, 10 `prefer-const` warnings)** |
| `npm test` (`vitest run`) | 37 files, 194 tests passed (included 1 no-op test in `phase3Security.test.ts` + IndexedDB stderr noise) | **37 files, 202 tests passed** (`phase3Security.test.ts` now runs 9 real security tests) |
| `npm run build` | PASS (`dist/index.html`, PWA SW, icons, `dist/server.cjs`) | **Verified after all changes** |
| `npm audit` | 34 vulnerabilities (1 critical, 8 high, 23 moderate, 2 low) | **Unchanged** (no package upgrades performed without owner decision; Dependabot + CI audit workflow added) |

---

## 3. Phase 2 — Security & Privacy Assessment (Working Tree & Git History)

### 3.1 Sensitive Data & PII Scan Results

| Severity | Finding | Location | Working Tree Status | Git History Status (`a0bdb0e`) | Recommended Action |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CRITICAL (Privacy)** | Potential real minor student & guardian PII in unit test (student/parent names, 17-digit BRN `20111191873410576`, 17-digit Father NID `19850005121122740`, 10-digit Mother NID `3274565104`, DOBs, mobile `01890882904`, Comilla village/post office) | `src/tests/scholarship.test.ts:366-426` | **FIXED (Sanitized with synthetic data)** | **STILL PRESENT in commit `a0bdb0e`** | **BLOCKER before public repo:** Owner must verify if real and rewrite history (`git filter-repo` or fresh initial open-source commit) before pushing publicly. |
| **HIGH (Privacy)** | Third-party individual's personal phone (`01822801957`), full name, and school name hardcoded in UI | `src/pages/SystemAdmin.tsx:1103-1163` | Preserved (owner decision needed) | Present in `a0bdb0e` | Obtain explicit written consent before public release or remove personal phone number. |
| **HIGH (Security/Spam)** | Live WhatsApp group invite URL (`https://chat.whatsapp.com/HCpCjSpDapk2fipq1BB9zi`) hardcoded in UI | `src/pages/SystemAdmin.tsx:1082` | Preserved (owner decision needed) | Present in `a0bdb0e` | Revoke/rotate invite link or replace with moderated GitHub Discussions / official website community page. |
| **MEDIUM (Privacy)** | Hardcoded real-looking phone number (`01840385567` / `০১৮৪০৩৮৫৫৬৭`) in default ID card text | `src/store/useAppStore.ts:961-962`, `src/locales/autoGenerated.ts:3579` | **FIXED (Replaced with generic placeholder)** | Present in `a0bdb0e` | Clean via fresh open-source commit or history scrub if sensitive. |
| **MEDIUM (Privacy)** | Founder's personal mobile (`01813011052`) and Gmail (`ahammadansar75@gmail.com`) across UI/docs (`src/version.ts`, `electron/main.cjs`, `Support.tsx`, `SystemAdmin.tsx`, `package.json`) | Multiple files | Removed from new `README.md`/`README.bn.md`; code files preserved | Present in `a0bdb0e` | Owner decision: confirm public disclosure or migrate to dedicated project email (e.g., `support@softdows.com`). |
| **LOW (Info)** | No live cloud API keys, private keys (`-----BEGIN ... PRIVATE KEY-----`), AWS/GCP/GitHub tokens, or real `.sqlite` school databases found | Full repo & commit `a0bdb0e` | Verified clean (`.gitignore` hardened) | Verified clean (`biddalok.sqlite` in `archive/` is 0 bytes) | No external API keys require rotation; keep Gitleaks CI active. |

### 3.2 Application Security Findings

| Severity | Finding | Location | Status |
| :--- | :--- | :--- | :--- |
| **CRITICAL** | `validateMagicBytes()` and `scanForMaliciousPayloads()` were no-op stubs always returning `true`/`clean`, and `isPathContained()` used symmetric `||` logic allowing parent directory bypass | `src/security/uploadGuard.ts` | **FIXED & unit-tested** (`src/tests/phase3Security.test.ts`) |
| **HIGH** | Browser-mode auth stores passwords via plaintext Base64 (`btoa(pass)`) in `localStorage` and accepts hardcoded fallback credentials (`admin`/`admin123`, `106103`/`Admin123456!`) | `src/store/useAuthStore.ts:67,78,99,159,171` | **Open (Prioritized P0 Remediation)** |
| **HIGH** | Unauthenticated `POST /api/pg/enroll` allows arbitrary tenant creation and ignores `initialAdminPassword`; `src/server/db.ts` falls back to `PG_PASSWORD \|\| 'secret'` | `src/server/routes/api.ts:49`, `src/server/db.ts:9` | **Open (Prioritized P1 Remediation — do not expose `/api/pg/*` publicly)** |
| **HIGH** | Fresh Electron SQLite DB bootstraps `admin` with fixed password `'admin123'` (`mustChangePassword = 1`) | `electron/database.cjs:281` | **Open (Prioritized P1 Remediation)** |
| **HIGH** | 34 npm audit advisories (1 critical `cross-spawn` transitive; 8 high including direct `electron`, `multer`, `vite`) | `package.json`, `package-lock.json` | **Open (Prioritized P1 Remediation; Dependabot enabled)** |
| **MEDIUM** | Passwordless backup exports silently encrypt with hardcoded `DEFAULT_SYSTEM_BACKUP_PHRASE = 'BIDDALOK-ERP-CANONICAL-2026-SYSTEM-KEY'` | `src/security/backupCrypto.ts:14,146,270` | **Open (Prioritized P1 Remediation; documented in `SECURITY.md` & `PRIVACY.md`)** |
| **LOW** | Hardcoded EIIN `'106103'` as default parameter in `generateSupportChallengeCode()` and Login placeholder | `src/utils/security.ts:185`, `src/pages/Login.tsx:110` | **Open (Prioritized P2 Cleanup)** |

---

## 4. Dependency License Audit & Licensing Options

### 4.1 Verified Dependency License Distribution (`node_modules`)

- **Direct Production Dependencies (29 packages):** `MIT`, `Apache-2.0`, `ISC`, `BSD-2-Clause`, and `OFL-1.1` (`@fontsource/noto-serif-bengali`, font license allowing bundling/redistribution). **Zero GPL/AGPL-only production dependencies.**
- **Direct Dev Dependencies (24 packages):** `MIT`, `Apache-2.0`, and `MPL-2.0` (`@resvg/resvg-js`, build-time SVG-to-PNG icon tool only).
- **Transitive Copyleft / Dual-Licensed Packages Inspected:**
  - `lightningcss` (`MPL-2.0` — build-time CSS bundler via Tailwind CSS; file-level weak copyleft)
  - `dompurify` (`MPL-2.0 OR Apache-2.0` — can be used under `Apache-2.0`)
  - `jszip` (`MIT OR GPL-3.0-or-later` — can be used under `MIT`)
  - `rgbcolor` (`MIT OR SEE LICENSE IN FEEL-FREE.md` — can be used under `MIT`)
  - Remaining ~950 transitive packages: `MIT`, `ISC`, `BSD-2-Clause`, `BSD-3-Clause`, `Apache-2.0`, `BlueOak-1.0.0`, `CC-BY-4.0`, `Python-2.0`, `0BSD`, `Zlib`, `WTFPL`.

### 4.2 Existing Internal Licensing Contradiction (Must Be Resolved by Owner)

- `README.md` (prior) and `README-DESKTOP.md` state: `Copyright © 2026 SoftDows. Developed by Ansar Ahammad. All rights reserved.`
- `package.json` sets `"private": true` with no `"license"` field.
- No `LICENSE` file exists in the repository root.
- **3 source files** (`src/App.tsx`, `src/version.ts`, `scripts/generate-release-artifacts.cjs`) carry `SPDX-License-Identifier: Apache-2.0` headers.

### 4.3 Compatible Open-Source License Recommendations (Owner Decision Required)

All audited dependencies are compatible with each of the following OSI-approved options:

| Option | Best Fit For | Trade-Offs |
| :--- | :--- | :--- |
| **1. GNU AGPLv3 (`AGPL-3.0-or-later`)** *(Recommended if protecting against closed-source SaaS reselling)* | Public-interest school ERPs where you want schools and contributors to freely use, inspect, and modify the software, while preventing commercial vendors from rebranding Biddalok as a proprietary SaaS without sharing improvements. | Stronger copyleft; enterprises preferring permissive embedding may ask for dual licensing. Requires keeping trademark (`Biddalok` / `SoftDows`) clearly separate from code license. |
| **2. Apache License 2.0 (`Apache-2.0`)** *(Recommended for maximum institutional/NGO/government adoption)* | Broadest adoption by government education boards, NGOs, and commercial integrators; includes explicit patent grant and matches existing `SPDX-License-Identifier: Apache-2.0` headers already present in 3 files. | Allows proprietary closed-source forks/rebranding (mitigated only by trademark policy). |
| **3. MIT License (`MIT`)** | Simplest permissive adoption with minimal legal friction. | No explicit patent grant; allows proprietary closed-source rebranding without sharing back fixes. |

*Action taken:* Per non-negotiable instructions, **no `LICENSE` file was created and `package.json` `"license"` was not modified.** Owner approval is required to finalize.

---

## 5. Prioritized Remediation Plan

### P0 — Mandatory Before Making Repository Public
1. **Select and commit an OSI-approved `LICENSE`** (update `package.json`, `README.md`, `README.bn.md`, `README-DESKTOP.md`, and normalize SPDX headers).
2. **Scrub or start a clean public Git history** so commit `a0bdb0e`'s real-looking student/guardian PII in `src/tests/scholarship.test.ts` (already sanitized in the working tree) is never published to GitHub.
3. **Owner Privacy Sign-Off on Contact Details:** Confirm consent for third-party advisor phone (`01822801957` in `SystemAdmin.tsx`), revoke/replace hardcoded WhatsApp invite link, and decide whether founder phone/Gmail should remain in source files.
4. **Harden Browser Authentication (`src/store/useAuthStore.ts`):** Replace `btoa(pass)` with `hashPassword()`/`verifyPassword()` from `src/utils/security.ts` and remove hardcoded `admin123` / `Admin123456!` / `106103` fallback logins.

### P1 — High-Priority Security & Dependency Hardening (Before v1.2)
5. **Eliminate fixed default SQLite bootstrap password (`electron/database.cjs:281`):** Create the initial `super_admin` exclusively via interactive `OnboardingWizard` (`auth:setup`) rather than seeding `admin123`.
6. **Enforce user-chosen backup passphrases (`src/security/backupCrypto.ts`):** Warn or block passwordless exports instead of silently using `DEFAULT_SYSTEM_BACKUP_PHRASE`.
7. **Upgrade vulnerable dependencies (`npm audit`):** Patch `electron`, `multer`, `vite`, `react-router-dom`, and transitive `cross-spawn`/`body-parser`/`undici`, and remove unused `@google/genai` and duplicate `bun.lock`.
8. **Harden optional PostgreSQL server (`src/server/db.ts`, `src/server/migrations.ts`, `src/server/routes/api.ts`):** Remove `'secret'` DB password default, authenticate `/api/pg/enroll`, fix `academic_classes` `UNIQUE(id, institution_id)` constraint, and align `deployment/Dockerfile` to Node 20.

### P2 — Maintainability, Testing & Polish
9. **Disposition of `archive/`:** Move historical audit/patch scripts out of the public repo (or separate archival branch) so contributors aren't confused by 269 legacy files.
10. **Fix `src/pages/Website.tsx` Bengali UTF-8 mojibake** and replace `src/tests/phase6Media.test.ts` mock-only assertions with real `DocumentService` tests.
11. **Global `fake-indexeddb` Vitest setup** to eliminate `MissingAPIError` stderr noise across characterization tests.
12. **Complete `SyncService.ts`** endpoint alignment (`/api/pg/sync/:domain`) and pull cursor implementation.
13. **Capture real privacy-safe screenshots** using synthetic test data under `docs/screenshots/`.

---

## 6. Recommended GitHub Repository & Branch Protection Settings

*Note: These settings live in GitHub Repository Settings and **have NOT been activated** (no GitHub remote is connected locally). Configure them manually once pushed to GitHub:*

1. **Default Branch:** Standardize on `main` (or keep `master` and align `.github/ISSUE_TEMPLATE/config.yml` URLs).
2. **Branch Protection Rule on `main`/`master`:**
   - Require a pull request before merging (at least 1 approving review).
   - Dismiss stale pull request approvals when new commits are pushed.
   - Require status checks to pass before merging: `Typecheck, Lint & Unit Tests`, `Build Web/Server & Generate SBOM`, `Analyze (JavaScript / TypeScript)`, and `Gitleaks Secret Scan`.
   - Require conversation resolution before merging.
   - Block force pushes and branch deletions.
3. **GitHub Security & Analysis Settings (Settings → Code security):**
   - Enable **Dependency graph**.
   - Enable **Dependabot alerts** and **Dependabot security updates** (pairs with `.github/dependabot.yml`).
   - Enable **Secret scanning** and **Push protection**.
   - Enable **Private vulnerability reporting** (pairs with `SECURITY.md`).
4. **Community Features:**
   - Enable **GitHub Discussions** (categories: Announcements, Q&A, Ideas, Bangladesh Education Workflows).
   - Configure **Signed Releases** (`CSC_LINK` & `CSC_KEY_PASSWORD` secrets) when ready for code-signed Windows installers.

---

## 7. Recommended GitHub Repository Presentation Metadata (Phase 8)

- **Repository Description (158 chars):**
  `Offline-first school management & education ERP for Bangladesh (Electron + React + SQLite/Dexie) with Bengali support, exams, HSP stipends, ID cards & CCAM.`
- **Suggested GitHub Topics:**
  `education`, `school-management`, `offline-first`, `bangladesh`, `bengali`, `edtech`, `erp`, `electron`, `react`, `typescript`, `sqlite`, `indexeddb`, `dexie`, `pwa`, `open-source-education`

---

## 8. Open-Source Readiness Scorecard

| Dimension | Score / Status | Summary |
| :--- | :--- | :--- |
| **Core Software Substance** | **Strong** | Real, comprehensive offline-first ERP with 37 passing test suites and verified production build. |
| **Documentation & Bilingual Access** | **Ready** | Complete English & Bengali READMEs, technical reference, roadmap, impact assessment, governance, contributing, privacy, and security docs. |
| **CI / Security Automation** | **Ready (Pending GitHub Activation)** | CI, SBOM, CodeQL, Gitleaks, Dependabot, PR & Issue templates configured and aligned with actual scripts. |
| **Licensing Clarity** | **Blocked (Owner Action)** | No `LICENSE` file yet; conflicting headers exist. |
| **Public Privacy Hygiene** | **Blocked (Owner Action on History)** | Working tree PII sanitized, but commit `a0bdb0e` retains original test PII; advisor phone & WhatsApp link require owner decision. |
| **Security Posture** | **Needs P0/P1 Hardening** | Upload guard & Electron hardening strong; browser auth `btoa`/fallback creds and npm advisories remain open. |
