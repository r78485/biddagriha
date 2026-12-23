# Good First Issues & Beginner-Friendly Contributions

Every task listed below is derived directly from **verified remaining unresolved items** in the Biddalok codebase (no fabricated tasks; previously resolved items such as `Website.tsx` mojibake, ESLint `prefer-const` warnings, `phase6Media.test.ts`, `Dockerfile` Node 20, PostgreSQL composite unique constraint, PBKDF2 browser auth, and synthetic screenshots have been closed out). Maintainers can convert these directly into GitHub Issues labeled `good first issue` and `help wanted`.

---

## Issue 1: Add Global `fake-indexeddb` Setup for Vitest to Eliminate `MissingAPIError` Stderr Noise
- **Labels:** `good first issue`, `testing`, `dx`
- **Difficulty:** Beginner–Intermediate
- **Verified Problem:** `fake-indexeddb` is already installed in `devDependencies`, but several test files (`phase4Backup.test.ts`, `phase3Security.test.ts`, `academicPersistence.test.ts`, `auth.test.ts`, `onboardingPersistenceAndSidebar.test.ts`) emit `[DexieSync] MissingAPIError IndexedDB API missing` stderr warnings during `npm test`.
- **Acceptance Criteria:**
  - Add a Vitest `setupFiles` entry loading `fake-indexeddb/auto` in `vitest.config.ts`.
  - Ensure all Vitest suites pass cleanly with zero `MissingAPIError` stderr logs and strict per-test state isolation.

## Issue 2: Remove Unused `@google/genai` Dependency from `package.json`
- **Labels:** `good first issue`, `dependencies`, `chore`
- **Difficulty:** Beginner
- **Verified Location:** `package.json` (`"@google/genai": "^2.4.0"`)
- **Problem:** `@google/genai` has zero imports anywhere in `src/`, `electron/`, or `scripts/`, inflating the CycloneDX SBOM and install footprint unnecessarily.
- **Acceptance Criteria:**
  - Remove `@google/genai` from `package.json` and regenerate `package-lock.json` cleanly.
  - Verify `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` succeed.

## Issue 3: Replace or Bundle Verified Upstream Licenses for `Kalpurush.woff2` and `SolaimanLipi.woff2`
- **Labels:** `good first issue`, `licensing`, `typography`
- **Difficulty:** Beginner–Intermediate
- **Verified Location:** `public/fonts/Kalpurush.woff2`, `public/fonts/SolaimanLipi.woff2`, `docs/LICENSE_DECISION_REPORT.md`
- **Problem:** Both bundled Bengali fonts are historically distributed under GPLv2+ with Font Exception without upstream license notices bundled in `public/fonts/`.
- **Acceptance Criteria:**
  - Either replace them with verified `OFL-1.1` Bengali fonts (`Hind Siliguri`, `Tiro Bangla`) and update CSS/font selector options, **or** document verified upstream provenance and add the required license notice files under `public/fonts/LICENSES/` and `THIRD_PARTY_NOTICES.md`.

## Issue 4: Reconcile Stale Toolchain & Schema Versions in `OPERATOR_RUNBOOK.md`, `README-DESKTOP.md`, and `AGENTS.md`
- **Labels:** `good first issue`, `documentation`
- **Difficulty:** Beginner
- **Verified Locations:** `OPERATOR_RUNBOOK.md` (lists `v2.5.0`, React 18, Dexie v6), `README-DESKTOP.md` (lists Electron `33.2.1`), `AGENTS.md` (lists React 18).
- **Acceptance Criteria:**
  - Update version references to match verified `package.json` (`v1.1.0`, React 19, Electron 43, Dexie v17, SQLite v6).

## Issue 5: Add Automated Unit Tests for `src/server/routes/api.ts` (Auth, Validation & Delete Sync)
- **Labels:** `help wanted`, `testing`, `security`
- **Difficulty:** Intermediate
- **Verified Location:** `src/server/routes/api.ts`
- **Problem:** The hardened PostgreSQL sync endpoints (`/api/pg/enroll`, `/api/pg/sync/:domain`, `/api/pg/media/private/:documentId`) enforce token authentication and strict input validation, but lack dedicated Vitest route tests with mocked `pool.query`.
- **Acceptance Criteria:**
  - Add unit tests verifying `503` when `BIDDALOK_ENROLL_ADMIN_TOKEN` is missing/short, `401` on invalid token, `400` on invalid UUIDs/batch sizes, `200` on valid enrollment/sync upserts & deletes, and `501` on `/media/private/:documentId`.

## Issue 6: Implement Pluggable Institutional SMS Provider Interface (`src/services/messagingAdapter.ts`)
- **Labels:** `help wanted`, `enhancement`, `communication`
- **Difficulty:** Intermediate
- **Verified Location:** `src/services/messagingAdapter.ts`
- **Problem:** `TestMessagingAdapter` currently simulates message delivery. Schools need an opt-in adapter interface supporting local Bangladesh bulk SMS HTTP gateways while preserving offline queueing when internet is unavailable.
- **Acceptance Criteria:**
  - Define a clean `SmsGatewayConfig` interface with strict opt-in enablement (disabled by default) and no hardcoded API keys.
  - Add unit tests for offline queueing, retry backoff, and synthetic mock HTTP responses.

## Issue 7: Add Playwright End-to-End Smoke Tests with Synthetic Fixtures
- **Labels:** `help wanted`, `testing`, `qa`
- **Difficulty:** Intermediate
- **Verified Scope:** Onboarding Wizard → Login → Student Admission → Exam GPA → Encrypted Backup Export
- **Acceptance Criteria:**
  - Add an isolated E2E test suite using 100% synthetic school/student fixtures (zero real PII).
  - Verify critical flows render cleanly without console errors in both Bengali and English modes.

## Issue 8: Accessibility (WCAG 2.1 AA) Keyboard Navigation & ARIA Audit on Core Forms
- **Labels:** `good first issue`, `accessibility`, `ux`
- **Difficulty:** Beginner–Intermediate
- **Verified Scope:** `OnboardingWizard.tsx`, `Login.tsx`, `AdmissionEnrollment.tsx`, `MarkEntryGrid.tsx`
- **Acceptance Criteria:**
  - Ensure all form inputs have explicit `<label htmlFor>` / `aria-label` attributes, visible focus rings, and full keyboard Tab/Enter navigation in both Bengali and English locales.
