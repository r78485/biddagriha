# Contributing to Biddalok (বিদ্যালোক)

Thank you for your interest in contributing to **Biddalok (বিদ্যালোক)** — an offline-first education management system for educational institutions in Bangladesh. Every contribution — whether a bug fix, Bengali translation improvement, test case, documentation update, or architectural hardening — helps schools operate more reliably.

Please read our [Code of Conduct](./CODE_OF_CONDUCT.md) and [Privacy Policy](./PRIVACY.md) before contributing.

---

## Non-Negotiable Engineering Rules

1. **Zero Real PII:** Never commit real student names, Birth Registration Numbers (BRN), parent NIDs, real mobile numbers, MFS/bank numbers, institutional databases, or screenshots containing real people. Always use clearly synthetic data (e.g., `Test Student`, `01700000001`, `20110000000000001`).
2. **Offline-First Resilience:** Core workflows must function without internet connectivity. Do not introduce mandatory third-party cloud API dependencies for local school operations.
3. **Relational Integrity:** Always link records by canonical IDs (`classId`, `sectionId`, `groupId`, `sessionId`, `studentId`, `staffId`, `designationId`) rather than fragile string matching. Preserve Dexie (`src/db/database.ts`) and SQLite (`electron/database.cjs`) schema migration order.
4. **No Dummy UI or Fabricated Tests:** Every interactive module must connect to real state/persistence, and every unit test must verify real production logic (no no-op `expect(true).toBe(true)` placeholders).
5. **Dual-Language & Print Accuracy:** Maintain Bengali (`bn`) and English (`en`) support, use `toBengaliNumber()` for Bengali numeral display, and preserve CR-80 (`54mm × 85.6mm`) and A4 print dimensions.
6. **Dependency Discipline:** Do not add unnecessary npm packages. Any new dependency must have an OSI-compatible license and clear justification.

---

## Development Setup

### Prerequisites
- Node.js `>= 22.0.0 < 25` (matches `package.json` `engines.node`)
- npm (use `package-lock.json` — do not commit Yarn/Bun/pnpm lockfile changes)
- Git

### Initial Setup
```bash
# 1. Fork and clone the repository
git clone <your-fork-url>
cd Biddalok

# 2. Install exact dependencies cleanly
npm ci

# 3. Copy environment template if testing Express server features
cp .env.example .env

# 4. Run baseline verification
npm run typecheck
npm run lint
npm test
```

### Running Locally
```bash
# Local Web + Express Server (http://127.0.0.1:3000)
npm run dev

# Electron Desktop Dev Mode
npm run electron:dev
```

---

## Contribution Workflow

1. **Find or Open an Issue:** Check existing issues or [docs/GOOD_FIRST_ISSUES.md](./docs/GOOD_FIRST_ISSUES.md). For substantial features or schema changes, open an issue first to align on design.
2. **Create a Focused Branch:**
   ```bash
   git checkout -b fix/short-description
   # or
   git checkout -b feat/short-description
   ```
3. **Inspect Core Contracts First:** Before modifying state or schemas, inspect:
   - `src/types/index.ts` (and domain type files in `src/types/`)
   - `src/db/database.ts` (Dexie IndexedDB schema)
   - `electron/database.cjs` (Electron SQLite schema & IPC handlers)
   - `src/store/useAppStore.ts` and domain stores
4. **Write Real Tests:** Add or update Vitest tests under `src/tests/` covering your change, including edge cases (missing fields, Bengali digits, unauthorized roles, offline state).
5. **Run All Verification Checks Before Opening a PR:**
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   npm run smoke:prod
   ```
6. **Open a Pull Request:** Fill out `.github/PULL_REQUEST_TEMPLATE.md` completely, referencing the related issue number and summarizing how you verified the change.

---

## Coding Conventions

- **TypeScript:** Prefer explicit interfaces and domain types over implicit `any`. Keep helper functions pure and testable.
- **Formatting & Linting:** Follow `eslint.config.js`. New code should introduce zero ESLint errors and zero new warnings.
- **Database Migrations:** Schema upgrades in `src/db/database.ts` and `electron/database.cjs` must be additive and backward-compatible with prior versions. Never silently drop institutional data during migration.
- **Security:** Route privileged actions through `src/security/permissions.ts` and `src/security/guard.ts`, and log privileged mutations via `src/security/auditLog.ts`.
- **Commits:** Use clear, descriptive commit messages (Conventional Commits recommended, e.g., `fix(exam): handle absent practical mark in GPA calculation`, `docs: update offline backup runbook`).

---

## Pull Request Review Process

1. Automated GitHub Actions checks (`CI`, `CodeQL`, `Secret Detection`) must pass.
2. A maintainer reviews code correctness, relational integrity, offline behavior, security/privacy impact, and localization quality.
3. Reviewers may request targeted revisions or additional tests before merging.
4. Security-sensitive changes (auth, IPC, crypto, uploads, database reset/restore) require explicit maintainer sign-off.

---

## Where Beginners Can Start

See [docs/GOOD_FIRST_ISSUES.md](./docs/GOOD_FIRST_ISSUES.md) for curated, real, self-contained tasks derived directly from the codebase audit (including localization fixes, test improvements, lint cleanup, and documentation enhancements).
