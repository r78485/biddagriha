# Biddalok (বিদ্যালোক) — Institutional Pilot & Educational Impact Evaluation Framework

**Purpose:** Provide a transparent, privacy-preserving methodology for schools, madrasas, NGOs, and district education offices in Bangladesh to pilot Biddalok (`v1.1.0+`) and measure real administrative and educational outcomes **without collecting or transmitting student PII**.

> **Honesty & Evidence Disclosure:** As of `v1.1.0`, Biddalok does **not** claim verified multi-school adoption counts, statistical time-savings percentages, or external endorsements. Every metric defined in this framework is marked **Not Yet Measured** until participating institutions voluntarily share aggregated, anonymized pilot results.

---

## 1. Core Privacy Principles for Institutional Pilots

1. **Zero Student PII Collection:** Pilot reports must **never** include student names, birth registration numbers (BRN), guardian NIDs, phone numbers, photographs, addresses, or individual exam/scholarship records.
2. **Offline-First Operation:** Institutions run Biddalok strictly locally on school hardware (Windows desktop SQLite or local browser IndexedDB). No telemetry, analytics beacon, or automatic cloud upload exists in Biddalok.
3. **Voluntary & Aggregated Reporting Only:** Any feedback shared with maintainers must consist exclusively of aggregate counts, workflow timings, defect reports, and UX observations approved by the Head Teacher / Principal.
4. **Reversible Adoption:** Participating institutions must retain encrypted local backups (`.bdlk`) and CSV/Excel exports so they can exit a pilot at any time with zero data lock-in.

---

## 2. Recommended 12-Week Pilot Structure

| Phase | Duration | Activities | Verification Artifact |
| :--- | :--- | :--- | :--- |
| **Phase 0: Baseline & Setup** | Weeks 1–2 | Install Biddalok on a school PC; verify SHA-256 checksum; complete first-run onboarding; configure academic sessions, classes, sections, subjects, and grading rules; record baseline paper/spreadsheet workflow time. | Baseline Workflow Log (internal to school) |
| **Phase 1: Core Registry & Operations** | Weeks 3–6 | Enter/import active student roster and staff directory; generate CR-80 Student ID cards; run daily attendance and guardian lookup workflows; test encrypted backup + restore drill. | Backup & Restore Verification Checklist |
| **Phase 2: High-Stakes Workflows** | Weeks 7–10 | Conduct one internal exam cycle (admit cards, marks entry, GPA/tabulation, progress reports) and/or one HSP stipend eligibility screening and testimonial issuance cycle. | Exam/Print Accuracy Audit |
| **Phase 3: Review & Voluntary Feedback** | Weeks 11–12 | Head Teacher and office staff complete the anonymized Pilot Feedback Scorecard and submit usability/bug issues via GitHub Discussions or Issues. | Anonymized Pilot Summary (optional public contribution) |

---

## 3. Measurable Outcome Indicators (Currently: Not Yet Measured)

| Indicator ID | Metric Description | Baseline (Pre-Biddalok) | Target Measurement Method | Current Status |
| :--- | :--- | :--- | :--- | :--- |
| `IND-01` | Time required to prepare a class tabulation sheet & progress cards (hours/class) | School's prior paper/Excel process | Self-reported stopwatch log by exam committee | *Not yet measured* |
| `IND-02` | Time required to produce CR-80 Student ID cards for 100 students | External print-shop/manual formatting | Self-reported office admin log | *Not yet measured* |
| `IND-03` | Successful offline operation during power/internet outages (% of school days) | Local uptime observation | Weekly operator log (`days_operated_offline / total_days`) | *Not yet measured* |
| `IND-04` | Backup & restore reliability (% of monthly restore drills passing checksum & row-count check) | N/A | Monthly local restore test into a verification profile | *Not yet measured* |
| `IND-05` | Bengali typography & print legibility acceptance score (1–5 scale by Head Teacher & staff) | N/A | Post-pilot anonymized rubric | *Not yet measured* |
| `IND-06` | Onboarding completion without external developer assistance (`Yes/No` + minutes taken) | N/A | First-run observation checklist | *Not yet measured* |

---

## 4. Anonymized Pilot Feedback Submission Template

Institutions wishing to contribute anonymized pilot findings may open a GitHub Issue or Discussion using the following safe, PII-free template:

```markdown
### Institutional Pilot Report (Anonymized — Zero PII)
- **Institution Category:** [e.g., Secondary High School / Dakhil Madrasa / College]
- **Region Type:** [Rural / Semi-Urban / Urban — do NOT include exact school name or EIIN unless explicitly authorized]
- **Approximate Student Band:** [<300 / 300–800 / 800–1500 / >1500]
- **Biddalok Version & Mode:** [e.g., v1.1.0 Windows Desktop NSIS / Browser PWA]
- **Modules Tested:** [e.g., Students, ID Cards, Exam GPA, HSP Stipend, CCAM, Backup/Restore]
- **Offline Stability Observations:** [Any crashes, slowdowns, or print rendering issues]
- **Bengali Language & Typography Issues:** [Any untranslated strings, clipped text, or PDF font issues]
- **Backup & Restore Drill Result:** [Pass / Fail + notes]
- **Top 3 Improvement Priorities for School Staff:**
  1. ...
  2. ...
  3. ...
```

---

## 5. Pilot Safety & Data Protection Checklist (For School Administrators)

Before enrolling real student records in a pilot:

- [ ] Verify the installer SHA-256 hash against `CHECKSUMS.sha256` from the official GitHub Release.
- [ ] Create a strong unique administrator password (`>= 10` characters) during first-run onboarding.
- [ ] Enable Windows BitLocker / OS user account password protection on the office PC.
- [ ] Perform a test encrypted backup (`.bdlk`) with a strong passphrase stored securely offline by the Head Teacher, and verify restoration before relying on Biddalok as a primary record.
- [ ] Never attach SQLite files (`.sqlite`), `.bdlk` archives, or screenshots containing real students to public GitHub Issues.
