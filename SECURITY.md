# Security Policy

Biddalok (বিদ্যালোক) manages educational records containing personal information of students (including minors), guardians, teachers, staff, and institutional finances. Security and student privacy are foundational priorities for this project.

## Supported Versions

| Version | Supported | Notes |
| :--- | :--- | :--- |
| `1.1.x` | Yes | Active development branch |
| `< 1.1.0` | No | Upgrade to latest `1.1.x` release |

## Reporting a Vulnerability

**Do NOT open a public GitHub issue for security vulnerabilities, exposed credentials, or student data privacy risks.**

Please report security issues privately using one of the following channels:
1. **GitHub Private Vulnerability Reporting** (preferred once enabled on the repository under **Security → Advisories → Report a vulnerability**).
2. **Direct Security Contact:** Email the lead maintainer listed in [MAINTAINERS.md](./MAINTAINERS.md) with subject prefix `[SECURITY][Biddalok]`.

### What to Include in a Report
- Affected component, file path, or endpoint
- Impact assessment (e.g., authentication bypass, path traversal, data exposure, backup decryption weakness)
- Minimal reproduction steps using **synthetic data only** (never include real student or institutional records)
- Suggested remediation, if known

### Expected Response Timeline
Because Biddalok is maintained as an open-source education project with limited maintainer capacity:
- **Acknowledgment:** Within 5 business days
- **Initial triage & severity assessment:** Within 10 business days
- **Remediation & coordinated disclosure:** Prioritized by severity (Critical/High issues addressed before public disclosure)

## Security Architecture Summary (Verified)

The current codebase implements the following verified security controls:
- **Electron Process & IPC Hardening (`electron/main.cjs`, `electron/preload.cjs`, `electron/database.cjs`):** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, explicit IPC channel allowlist, navigation and `window.open` restrictions, strict main-frame origin validation, session-authenticated `db:invoke`, `db:store-document`, `db:read-document`, `db:migrate-phase5-*`, and path-contained media restoration.
- **Zero Hardcoded Credentials & Interactive Onboarding (`src/store/useAuthStore.ts`, `electron/database.cjs`):** Fresh desktop SQLite databases start with zero users and require strong interactive first-run administrator setup (`>= 10` characters, banned weak password list) via `auth:setup`, which locks permanently once a completed `super_admin` exists. Browser-only authentication stores salted PBKDF2-SHA-256 hashes (100,000 iterations) with a transparent one-time migration path for pre-1.1.0 Base64 records; all hardcoded fallback credentials have been removed.
- **Desktop Authentication (`electron/database.cjs`):** PBKDF2-SHA-512 password hashing (100,000 iterations, random 16-byte salt), constant-time verification (`crypto.timingSafeEqual`), 512-bit random session tokens stored in SQLite `auth_sessions`, and authenticated `auth:change-password` with automatic sibling-session revocation.
- **Backup Cryptography (`src/security/backupCrypto.ts`, `src/services/backupService.ts`):** AES-256-GCM authenticated encryption with PBKDF2-SHA-256 (100,000 iterations), mandatory user-provided passphrases (`>= 8` characters; static default keys rejected for new backups while retaining explicit legacy-fallback decryption for pre-1.1.0 archives), random 16-byte salt and 12-byte IV, SHA-256 integrity checksums, and dry-run verification.
- **Loopback-First Server & Disabled-by-Default Sync (`server.ts`, `src/server/routes/api.ts`, `src/constants/featureFlags.ts`):** Express binds to `127.0.0.1` by default (`BIDDALOK_ENABLE_LAN=true` required for LAN); unfinished PostgreSQL sync (`/api/pg/*`) is **disabled by default** (`BIDDALOK_ENABLE_PG_SYNC=true` + `BIDDALOK_ENROLL_ADMIN_TOKEN` >= 24 chars required when opted in; no hardcoded DB password fallback); client cloud sync (`ENABLE_CLOUD_SYNC`) is `false` by default so student data never leaves the local device.
- **Upload Defense-in-Depth (`src/security/uploadGuard.ts`, `server.ts`):** Extension allowlist, MIME-to-extension validation, magic-byte file signature checks (JPEG, PNG, PDF, WebP), polyglot script/HTML/PHP payload scanning, 10 MB upload limit, and strict one-way path containment.
- **Role-Based Access Control (`src/security/permissions.ts`, `src/App.tsx`):** Default-deny route and action permission checks across roles (`super_admin`, `admin`, `teacher`, `accountant`, `staff`, `student`).
- **Automated Secret & Static Security Scanning (`.github/workflows/secret-scan.yml`, `.github/workflows/codeql.yml`, `.gitleaks.toml`, `.gitleaksignore`):** Full-history Gitleaks secret detection using strict `condition = "AND"` file-and-line allowlists and commit-scoped fingerprint exceptions only for verified non-secret identifiers (HSP form schema keys and the exam-result tombstone LocalStorage key), plus GitHub CodeQL `v4` (`security-extended`) static analysis.

## Remaining Security Hardening Backlog (Transparent Disclosure)

Tracked items remaining for `v1.1.1` (see [docs/FINAL_OSS_READINESS_REPORT.md](./docs/FINAL_OSS_READINESS_REPORT.md) for full details):
1. **Upstream npm Advisories:** Verified at **0 vulnerabilities** (`npm audit --omit=dev` and `npm audit --audit-level=moderate` both pass cleanly on `v1.1.1`). Continue monitoring via Dependabot and CI audit gates.
2. **Windows Authenticode Code Signing:** Community release builds are currently **unsigned** (SHA-256 verified only) because no Authenticode signing certificate (`CSC_LINK`) is configured in GitHub Secrets.
3. **Cloud / PostgreSQL Pull-Sync Completion:** `/api/pg/*` remains gated off by default until full multi-domain pull sync, conflict resolution, and per-institution JWT/mTLS sessions are completed in `v1.2`.
4. **Local Database Encryption at Rest:** Local SQLite (`biddalok_offline.sqlite`) and browser IndexedDB rely on OS-level disk encryption (e.g., Windows BitLocker) and OS user isolation; backup archives (`.bdlk`) are encrypted with AES-256-GCM.

## Credential & Data Exposure Protocol

If a credential, private key, or real institutional/student record is ever accidentally committed:
1. Immediately revoke and rotate any affected tokens, passwords, or signing keys.
2. Do not leave real PII in public issue trackers or pull requests.
3. Coordinate with the repository owner before performing any Git history rewrite (`git filter-repo`) or public visibility change.
