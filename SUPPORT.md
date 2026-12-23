# Support Guide

Need help installing, running, or contributing to **Biddalok (বিদ্যালোক)**? Use the resources below to find answers safely and efficiently.

> **Important Privacy Reminder:** Never post real student records, guardian phone numbers, National IDs (NID), Birth Registration Numbers (BRN), MFS/bank account numbers, school database files (`*.sqlite`, `*.db`), or unredacted screenshots in public issues, forums, or chat groups.

---

## 1. Check Documentation First

- **Getting Started (English):** [README.md](./README.md)
- **শুরু করার নির্দেশিকা (বাংলা):** [README.bn.md](./README.bn.md)
- **Technical Architecture, Storage & Modules:** [docs/TECHNICAL_DOCUMENTATION.md](./docs/TECHNICAL_DOCUMENTATION.md)
- **Desktop Setup (Bengali):** [README-DESKTOP.md](./README-DESKTOP.md)
- **Self-Hosted Deployment Runbook:** [docs/runbooks/oracle_deployment_guide.md](./docs/runbooks/oracle_deployment_guide.md)
- **Known Limitations & Audit Findings:** [docs/AUDIT_AND_REMEDIATION_REPORT.md](./docs/AUDIT_AND_REMEDIATION_REPORT.md)

---

## 2. Reporting Bugs & Requesting Features

- **Bug Reports:** Open an issue using the **Bug Report** template (`.github/ISSUE_TEMPLATE/bug_report.yml`) with reproduction steps using synthetic test data.
- **Feature Requests:** Open an issue using the **Feature Request** template (`.github/ISSUE_TEMPLATE/feature_request.yml`).
- **Questions & Community Help:** Once GitHub Discussions is enabled on the repository, use the **Q&A** category for setup, usage, and localization questions.

---

## 3. Security & Privacy Issues

**Do not report security vulnerabilities or exposed data publicly.** Follow the responsible disclosure process in [SECURITY.md](./SECURITY.md).

---

## 4. Common Troubleshooting Checks

1. **Node.js Version Mismatch:** Run `node --version` and ensure you are using Node.js `>= 20.0.0`.
2. **Clean Dependency Install:** Run `npm ci` (avoid mixing `bun.lock` and `package-lock.json`).
3. **Port 3000 Already in Use:** Set `BIDDALOK_PORT=3001` in `.env` or stop the conflicting process.
4. **Electron Native SQLite Build Issues:** Ensure platform C++ build tools are installed if rebuilding `better-sqlite3` from source on your OS.
5. **Backup Restore Password Errors:** Backups encrypted with a custom passphrase require the exact passphrase used at export time; test restores in a separate test directory before overwriting live institutional data.

---

## 5. Support Expectations

Biddalok is maintained as an open-source education project. Community support via GitHub is provided on a best-effort basis by maintainers and volunteers. No commercial SLA is implied unless separately agreed with the maintainer.
