# Biddalok (বিদ্যালোক) — System Architecture, Business Logic & Agent Context

This file is automatically loaded at the start of every new session to guarantee 100% architectural continuity, relational data consistency, and exact module understanding across fresh module-focused conversations.

> **Deep Historical Context & Module File Map:** See [`docs/PROJECT_MEMORY.md`](./docs/PROJECT_MEMORY.md) for the full consolidated history across all development sessions, module-by-module file maps, and open follow-ups.

---

## 1. Project Overview & Core Philosophy
- **Application Name**: বিদ্যালোক (Biddalok) Education Management Software (`v1.1.1`, `Apache-2.0`, by SoftDows)
- **Tech Stack**: React 19 (TypeScript), Vite, Tailwind CSS, Zustand, React Router v7, Dexie (IndexedDB), Electron + `better-sqlite3`, Express (`server.ts`), Lucide React, QRCodeSVG, `@fontsource/noto-serif-bengali`, `jspdf`.
- **Core Directives & Non-Negotiable Rules**:
  1. **Strict No-Dummy / No-AI-Slop Policy**: Never generate dummy placeholder data, hardcoded subject/student lists, or simulated non-functional UI modules. Everything must connect to real Zustand + database state and relational models.
  2. **Relational Mapping**: Student records, classes, sections, shifts, groups, subjects, addresses, staff, and designations must always be relationally mapped using their unique IDs (e.g., `classId`, `sectionId`, `groupId`, `designationId`).
  3. **Localization & Number Formatting**: Native support for Bengali script and numerals using `toBengaliNumber()` helper, natural Bengali & English labels, and Bangladesh education board conventions (EIIN, MPO, Board Roll, Registration).
  4. **Unified Bengali PDF Engine**: All printable documents (Exam, Committee, CCAM, Admission Register, TC, Scholarships) must reuse the project's existing PDF/letterhead architecture with **`Noto Serif Bengali`** so Bengali conjuncts render crisply without breaking.
  5. **Strict Physical Dimensions**: Print cards (Student ID, Admit Cards) adhere strictly to standard CR-80 physical dimensions (`54mm` x `85.6mm`, `3.18mm` corner radius).
  6. **Backward Compatibility**: All database/state migrations must be additive and non-breaking so existing users never lose data or get forced to re-onboard.

---

## 2. Directory Structure & Key Subsystems
- `/src/types/index.ts`: Global TypeScript models (`Student`, `StaffMember`, `Institution`, `AcademicClass`, `Section`, `Group`, `Session`, `StudentIdCardSettings`, Exam/TC/Backup/CCAM models).
- `/src/store/useAppStore.ts`: Central Zustand store with relational lookup selectors (`getClassById`, `getSectionById`, `getGroupById`, `getStaffByDesignation`) and persistence mutations.
- `/src/db/`: Dual offline-first persistence layer (`database.ts`, `DatabaseProvider.ts`, `startupOrchestrator.ts`, `repositories.ts`, `resetService.ts`) paired with desktop SQLite in `/electron/database.cjs`.
- `/src/services/`: Domain services — `backupService.ts` (`.bdlk` Web + Electron + recursive `biddalok_media`), `curriculumActivationService.ts` (7-tier institution-specific auto-curriculum), `withdrawalService.ts` (TC & public verification), `hspStipendService.ts`, `ccaService.ts`, `committeeElectionService.ts`, `financeService.ts`, `hrService.ts`, `payrollService.ts`, `testimonialService.ts`.
- `/src/pages/`: All modules are **live** (zero planned modules remain in `src/data/capabilityRegistry.ts`) — including Onboarding/Login, Academic & Curriculum, Exam (Internal/Public/Other), Students (Enrollment, ID Cards, Follow-up, Promotion, Internal Transfer, Discipline, Alumni, Withdrawal/TC), Scholarships (Revenue & HSP/PMEAT), Committee Hub, CCAM, Address Management, Hostel, HR, Finance, Reports, Website, and System Admin.
- `/src/components/idcard/Format1StudentCard.tsx`, `StudentIdCardSettingsPanel.tsx`, `Format1IdCardPrintView.tsx`: Master CR-80 Format-1 Student ID Card renderer, scrollbar-free settings panel, and A4 multi-card print engine.

---

## 3. Relational Mapping & Domain Rules
1. **Academic Class, Section & Curriculum Mapping**:
   - `student.classId` -> resolves `className` / `classNameBn` from `classes[]`.
   - `student.sectionId` -> resolves `sectionName` / `sectionNameBn` from `sections[]`.
   - `student.groupId` -> resolves `groupName` from `groups[]`.
   - Subjects are 100% database-driven per institution type/tier with student-wise optional/4th-subject selection and mutual exclusion rules.
2. **Principal / Headmaster Signature**:
   - Resolved relationally from `staff[]` where `designationId === 'des_head_teacher'` or `designation === 'Head Teacher'` or `designationBn === 'প্রধান শিক্ষক'`.
   - If found and `signaturePhoto` exists, it takes precedence. Otherwise, gracefully falls back to `institution.headmasterSignature`.
3. **Emergency Contact**:
   - Uses `settings.emergencyContactNumber` if specified by the user. If left empty, relationally defaults to `institution.mobile`.
4. **Address & Location Hierarchy**:
   - Complete Bangladesh master dataset (**8 Divisions, 64 Districts, 494 Upazilas, 4,540 Unions**) linked relationally across Enrollment, Institution, and Staff forms.
5. **Exam Result Engine Integrity**:
   - Merit ranking sorts failed students by `failedSubjectCount ASC` before `totalObtained DESC`.
   - Absent subjects are tracked distinctly from written failures in both draft and final modes.
   - Clearing marks writes durable `examResultTombstones` across Zustand, Dexie, and SQLite so deleted marks never resurrect on reload.

---

## 4. ID Card Format-1 Configuration Schema
- **Top Header Graphic Themes**: `'classic_clean'` | `'curved_header'` | `'geometric_header'` | `'ribbon_header'` | `'wave_header'` | `'minimal_header'`.
- **Top Graphic Text Contrast**: If a dark/filled top header graphic is active, the institute name automatically turns `#ffffff` (pure white) with white-tinted address text to guarantee optical readability.
- **Photo Shapes**: `'rounded'` (rounded-md) | `'circle'` (rounded-full) | `'square'` (rounded-none) | `'oval'` | `'hexagon'` (clip-path).
- **Photo Frames**: `'simple'` | `'double'` | `'gold'` | `'accent'` | `'shadow'` | `'none'`.
- **Back Divider Styles**: `'solid'` | `'double'` | `'gradient'` | `'dashed'` | `'wave'`.
- **Signature Box Background**: `'white'` | `'light_tint'` | `'transparent'`.
- **Signature Text Color Mode**: `'auto'` | `'white'` | `'gold'` | `'dark'`.

---

## 5. Development, UI & Verification Guidelines
- Always inspect `/src/types/index.ts`, `/src/store/useAppStore.ts`, and the relevant module section in `docs/PROJECT_MEMORY.md` before modifying state.
- Keep UI components responsive, clean, accessible, and free of unnecessary scrollbars. Preserve the mobile uniform single-line button height (`--mobile-btn-h: 2.5rem` / `40px` under `< 768px` in `src/index.css`).
- Preserve canonical `package.json` version (`1.1.1`) unless explicitly instructed to bump.
- Never commit secrets or secret-like literals in code or docs (Gitleaks must remain at 0 leaks).
- Always run `npm run typecheck`, `npm run lint`, and `npm test` to verify zero errors before concluding a turn.

---

## 6. Mandatory Automatic Sync & Push Rule (`Biddalok - GitHub Ready`)
Owner standing instruction (approved 2026-12-12):
- **Whenever any feature update, bugfix, security remediation, or documentation edit is completed and verified** (`npm run typecheck`, `npm run lint`, `npm test` pass):
  1. Immediately synchronize all clean project updates into `g:\Vibe Projects\Biddalok\Biddalok - GitHub Ready` using `node scripts/sync-github-ready.cjs "<conventional-commit-message>"`.
  2. **Never** delete or re-initialize `Biddalok - GitHub Ready/.git` and **never** rewrite pushed history on `origin/main` (`https://github.com/AhammadAnsar/Biddalok.git`). Always fast-forward (`git pull --ff-only origin main`) before committing so pushing updates the existing repository cleanly.
  3. **Strictly exclude** `node_modules`, `dist`, `release`, `archive`, `scratch`, `biddalok_media`, `Website Demo with CMS`, `assets`, `metadata.json`, `docs/remediation`, `.env*` (except `.env.example`), and local `*.sqlite`/`*.db`/`*.bdlk`/`*.exe` files.
  4. Attempt non-interactive push (`GIT_TERMINAL_PROMPT=0`, `GCM_INTERACTIVE=never`) to `origin main`. If local Git Credential Manager has no stored token yet, clearly notify the owner to complete the one-time sign-in or click Push in GitHub Desktop.
