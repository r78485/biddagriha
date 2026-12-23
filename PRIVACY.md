# Privacy & Student Data Protection Policy

Biddalok (বিদ্যালোক) is designed for educational institutions that process sensitive personal data of children (students), parents/guardians, teachers, staff, and governing committee members.

## 1. Core Privacy Principle: Local-First Data Sovereignty

By design, Biddalok stores institutional data **locally on the school's own device**:
- **Desktop Mode (Electron):** Records are stored in a local SQLite database (`biddalok.sqlite`) and local media directory under the institution's chosen storage folder or OS user data directory.
- **Browser / PWA Mode:** Records are stored locally inside the browser's IndexedDB (`BiddalokDB` via Dexie.js and `idb-keyval`).
- **No Built-In Telemetry or Tracking:** Biddalok does not include Google Analytics, advertising SDKs, or silent cloud telemetry. The application does not automatically transmit student records to SoftDows or any third-party cloud service.

## 2. Categories of Sensitive Data Handled by Institutions

When deployed by a school, Biddalok stores sensitive institutional records locally, including:
- Student identity records: Full names (Bengali/English), photos, dates of birth, Birth Registration Numbers (BRN), blood group, religion, gender, class/roll, addresses.
- Guardian records: Father/mother/guardian names, National ID (NID) numbers, mobile numbers, occupations, addresses.
- Scholarship & stipend records (PMEAT HSP / DSHE Revenue): Socioeconomic indicators, Mobile Financial Service (MFS: bKash/Nagad/Rocket/Upay) or bank account details, supporting evidence documents.
- Staff & payroll records: Teacher/staff NIDs, index numbers, bank details, salary ledgers, attendance, leave history.
- Academic & governance records: Exam marks, grades, board rolls, testimonials, managing committee minutes.

**The adopting educational institution is the sole Data Controller** for all data entered into its local installation of Biddalok.

## 3. Data Protection Practices for Institutions & Operators

Institutions deploying Biddalok should enforce the following operational safeguards:
1. **Use Strong Backup Passphrases:** Biddalok enforces user-supplied passphrases (`>= 8` characters; static/blank default keys are rejected for all new backups). Institutions should use strong passphrases of at least 12 characters and store recovery credentials securely offline.
2. **Restrict Physical & OS Access:** Use password-protected Windows/OS accounts and full-disk encryption (e.g., BitLocker or LUKS) on school office computers.
3. **Keep Loopback-Only Unless LAN Is Secured:** By default, the local Express server binds to `127.0.0.1`. Only enable `BIDDALOK_ENABLE_LAN=true` on a private, firewalled school network, and never expose an unhardened local server directly to the public internet.
4. **Secure Backup Storage:** Store encrypted backup files on access-controlled offline media (e.g., locked USB/external drive) or encrypted institutional storage, and test restores periodically.
5. **Redact PII Before Seeking Technical Support:** Never send raw database files, unencrypted backups, or screenshots containing student/guardian NIDs, birth registration numbers, mobile numbers, or MFS/bank numbers when requesting help.

## 4. Public Verification Routes

The testimonial verification feature (`#/verify/testimonial/:token` and optional `/api/pg/verify/certificate/:token`) is designed to expose only minimal verification metadata (`studentName`, `passingYear`, `examName`, `issueDate`, and issuance/revocation status) using unpredictable tokens rather than sensitive guardian or identity numbers.

## 5. Strict Contributor & Repository Privacy Rules

To protect children and families in open-source collaboration:
- **Zero Real PII in Code, Tests, Docs, or Screenshots:** All test fixtures, demo datasets, documentation examples, and screenshots **must** use clearly synthetic values (e.g., `Test Student`, `01700000001`, `20110000000000001`).
- **Zero Real Institutional Databases:** `.gitignore` explicitly blocks `*.sqlite`, `*.db`, `Media/`, `biddalok_media/`, `*.enc`, `*backup*.json`, and `.env` files.
- **Immediate Escalation:** If real personal data is ever discovered in a pull request, issue, or commit, report it immediately via [SECURITY.md](./SECURITY.md).

## 6. Legal & Regulatory Context

Institutions operating in Bangladesh should align their internal data handling with applicable national regulations, Ministry of Education / DSHE / PMEAT directives on student and stipend data protection, and institutional child-safeguarding policies. This document is technical and operational guidance and does not constitute legal advice.
