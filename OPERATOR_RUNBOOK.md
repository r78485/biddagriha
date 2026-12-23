# Bidyalok (বিদ্যালোক) — System Operator Runbook & Administration Guide

**System Version**: 2.5.0 (Phase 10 Enterprise Release)  
**Target Environment**: Linux, Windows, macOS, Electron Desktop, Local LAN Ingress  
**Framework**: React 18, Vite, TypeScript, Zustand, Dexie IndexedDB, Tailwind CSS  

---

## 1. System Requirements & Architecture Overview

### Supported Operating Systems:
- **Desktop Application**: Windows 10/11 (64-bit), macOS 12+ (Apple Silicon & Intel), Ubuntu LTS 20.04+.
- **Web Browser Clients**: Google Chrome 100+, Microsoft Edge 100+, Mozilla Firefox 100+, Safari 15+.
- **Hardware Profile**: 
  - Minimal: Dual-core CPU, 4 GB RAM, 2 GB free disk space.
  - Recommended for multi-client LAN host: Quad-core CPU, 8 GB RAM, NVMe SSD storage.

### Client-Side Storage & Offline-First Engine:
Bidyalok uses a multi-tier local storage architecture:
1. **Primary Operational Store**: Dexie.js (IndexedDB) with schema versioning (`v6`).
2. **Session & Preference Cache**: LocalStorage with automatic fallback and in-memory mock adapters for non-browser / test environments.
3. **Relational In-Memory Store**: Zustand store with optimistic updates and persistence listeners.

---

## 2. Installation & Quick Start

### Standard Installation:
```bash
# 1. Clone repository or extract release archive
git clone <repo-url> bidyalok-app
cd bidyalok-app

# 2. Install production dependencies
npm install

# 3. Launch development server (Port 3000)
npm run dev

# 4. Production Build & Static Bundling
npm run build
```

---

## 3. Local Area Network (LAN) Opt-In Configuration

Bidyalok is engineered to operate safely within an institution's private local network (e.g. computer lab, principal office, teacher room) without leaking records to external cloud servers.

### Enabling LAN Multi-Device Access:
1. Ensure the host machine is assigned a static IP on the school router (e.g., `192.168.1.100`).
2. Verify Vite host binding in `vite.config.ts` or run:
   ```bash
   npm run dev -- --host 0.0.0.0 --port 3000
   ```
3. Allow incoming TCP connections on Port 3000 in the host firewall:
   - **Windows**: Windows Defender Firewall -> Advanced Settings -> Inbound Rules -> New Rule -> Port 3000 (Allow).
   - **Linux (UFW)**: `sudo ufw allow 3000/tcp`
4. Client workstations can connect via: `http://192.168.1.100:3000`.

---

## 4. Backup, Restore & Data Migration Runbook

Data safety is critical for educational institutions. Operators must institute weekly and term-end backups.

### Automated Export (Backup):
1. Navigate to **সেটিংস্ (Settings)** -> **সিস্টেম ব্যাকআপ (System Backup & Restore)**.
2. Click **"সম্পূর্ণ ব্যাকআপ ডাউনলোড (Export Complete JSON Backup)"**.
3. The encrypted backup file (`bidyalok_backup_YYYY-MM-DD.json`) contains:
   - Student records & enrollment details
   - Examination terms, grading rules & mark ledgers
   - Accounting transactions, fee categories & payment slips
   - Staff directory & designation bindings
   - Institution branding & identity card configurations

### Disaster Recovery (Restore):
1. On a fresh installation or recovered machine, open **সেটিংস্ (Settings)** -> **সিস্টেম ব্যাকআপ**.
2. Select **"ব্যাকআপ ফাইল রিস্টোর করুন (Restore from JSON File)"**.
3. Choose the verified `.json` backup file.
4. Review the snapshot summary dialog (student count, class count, financial transaction count).
5. Click **"নিশ্চিত করুন এবং রিস্টোর সম্পন্ন করুন (Confirm & Restore)"**.
6. The system automatically migrates legacy schema versions up to v6 and refreshes the application state.

---

## 5. Software Updates & Safe Rollback Procedures

### Performing Updates:
1. **Always export a complete backup** before initiating any software update.
2. Pull latest release or install updated package:
   ```bash
   git fetch origin
   git checkout tags/v2.5.0
   npm install
   npm test
   npm run build
   ```
3. Launch the app and inspect the console logs for database migration status (`[DexieSync] Database upgraded to v6`).

### Rollback Strategy:
If an update encounters environment issues:
1. Revert Git tag: `git checkout tags/v2.4.x`.
2. Clear local browser cache if UI assets are stale.
3. Import the pre-update backup snapshot via the Restore interface.

---

## 6. Audit Logging, Retention & Privacy Redaction Policy

### Audit Logging Architecture:
- All critical mutations (mark adjustments, payment deletions, student record updates, permission overrides) emit structured audit events.
- Audit logs capture:
  - Timestamp (ISO 8601 UTC)
  - Operator Username & Role
  - Domain / Subsystem (e.g., `exam`, `accounts`, `student`, `rbac`)
  - Action & Relational Entity ID
  - Old vs. New Value Differential

### Retention Policy:
- **Operational Logs**: Maintained in local storage for a rolling window of **365 days** (1 academic calendar year).
- **Log Export**: Administrators can export audit trail logs to CSV/Excel at the end of each academic year for institutional compliance.

### Privacy Redaction Rules (PII Protection):
When exporting system logs, diagnostics, or error reports for external technical assistance:
1. **Student Personal Identifiable Information (PII)**:
   - National Identification Numbers (NID), Birth Certificate Numbers (BRN), and Mother/Father Phone Numbers are automatically redacted (`***-REDACTED-***`).
2. **Financial Information**:
   - Bank Account numbers and staff salary slips are masked.
3. **No Unencrypted Cloud Telemetry**:
   - Diagnostic reports are generated locally for operator inspection before sharing.
