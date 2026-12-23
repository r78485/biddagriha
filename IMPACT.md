# Educational & Social Impact Assessment

This document provides an evidence-based assessment of the educational problems Biddalok (বিদ্যালোক) is designed to address, its architectural accessibility properties, and the current verification status of adoption and outcomes.

**Transparency Standard:** Claims supported directly by the codebase are marked as **Verified in Codebase**. Unverified adoption claims are explicitly marked **Unverified**, and outcomes without field measurement data are marked **Not Yet Measured**.

---

## 1. Educational & Administrative Problems Addressed

Educational institutions in Bangladesh — especially rural, semi-urban, and non-government MPO/private secondary schools and madrasahs — commonly face structural administrative bottlenecks:
- **High Recurring Software Costs:** Commercial cloud school ERPs typically charge per-student monthly fees that strain school budgets.
- **Unreliable Internet Connectivity:** Rural and upazila-level schools frequently experience intermittent broadband or mobile data outages, making cloud-only portals impractical during peak admission, examination, and stipend entry windows.
- **Language & Workflow Mismatch:** Generic international school ERPs lack native Bengali UI/numerals, Bangladesh secondary grading rules (CQ/MCQ/Practical component pass thresholds, GPA 5.00 scale), NCTB subject structures, PMEAT Harmonized Stipend Program (HSP) 30-question form workflows, DSHE co-curricular registers, and managing committee documentation.
- **Manual Paperwork Burden on Teachers:** Teachers and office clerks often spend substantial instructional and administrative hours preparing hand-tabulated mark sheets, ID cards, admit cards, seat plans, testimonials, and government stipend registers.
- **Student Data Sovereignty Risks:** Sharing student Birth Registration Numbers (BRN), parent NIDs, and MFS/bank stipend numbers with unvetted third-party SaaS platforms raises privacy concerns.

---

## 2. Target Beneficiaries

- **Primary Institutional Users:** Secondary schools, madrasahs, and colleges across Bangladesh (headmasters/principals, assistant teachers, office assistants, accountants, and managing committees).
- **Indirect Beneficiaries:** Students and guardians who benefit from accurate exam transcripts, verifiable testimonials, organized stipend applications, and structured student follow-up outreach.
- **Open-Source Community & Civic Technologists:** Local developers, education NGOs, and institutional IT staff who can inspect, audit, localize, and extend the software without vendor lock-in.

---

## 3. Verified Architectural Accessibility Properties

### Offline Accessibility — **Verified in Codebase**
- Runs locally without mandatory internet access or external database servers via Electron + SQLite (`electron/database.cjs`) and browser/PWA IndexedDB via Dexie.js (`src/db/database.ts`) with Workbox service-worker asset precaching (`vite.config.ts`).
- Offline-bundled Bengali fonts (`public/fonts/`, `@fontsource/noto-serif-bengali`) ensure PDFs and printable sheets render without requiring Google Fonts internet access.
- Supports offline AES-256-GCM encrypted backup export and restore on desktop (`src/security/backupCrypto.ts`, `src/services/backupService.ts`).

### Bengali Language & Bangladesh Education Alignment — **Verified in Codebase**
- Dual-language (Bengali & English) interface across all core modules, plus native Bengali numeral utilities (`src/utils/bengaliUtils.ts`, `src/utils/dateInWords.ts`).
- Complete Bangladesh administrative geography lookup (Division → District → Upazila → Union in `src/constants/bdLocations.ts`, `src/constants/bdUnions.json`).
- NCTB curriculum master data (`src/data/defaultCurriculumData.ts`), Bangladesh secondary GPA/component pass calculation (`src/utils/examCalculations.ts`), Bangladesh National Pay Scale grades (`src/data/sampleStaff.ts`), DSHE 36 co-curricular activity catalog (`src/data/defaultCcaData.ts`), and PMEAT HSP 30-question stipend schema (`src/pages/scholarships/hsp/hspFormDefinition.ts`).

### Administrative Efficiency Capabilities — **Verified in Codebase (Field Time Savings: Not Yet Measured)**
The codebase implements automated workflows intended to reduce manual clerical effort:
- Bulk Excel/CSV student import and indexed search (`src/db/database.ts`, `src/utils/secureSpreadsheet.ts`).
- Automated mark entry evaluation, GPA/grade computation, merit ranking, tabulation sheets, and printable mark sheets (`src/utils/examCalculations.ts`, `src/components/exam/`).
- Batch CR-80 ID card generation, admit cards, seat plans, and QR-verifiable testimonials (`src/components/idcard/`, `src/pages/exam/`, `src/pages/Testimonial.tsx`).
- Transactional HSP stipend validation, committee review logs, and printable stipend registers (`src/services/hspStipendService.ts`).
- Student follow-up campaign assignment and visit tracking to monitor absenteeism or at-risk learners (`src/pages/students/followup/`).

---

## 4. Institutional Adoption & Measured Outcomes

| Metric / Area | Status | Evidence / Notes |
| :--- | :--- | :--- |
| **Number of Active Schools** | **Unverified / Not Yet Documented** | Codebase contains an acknowledgement to an educational advisor from a secondary school in `src/pages/SystemAdmin.tsx`, but no verified public adoption registry or deployment count exists in the repository. |
| **Number of Students Managed** | **Not Yet Measured** | No verified field telemetry or published institutional case study exists. |
| **Administrative Time Saved** | **Not Yet Measured** | Potential workflow efficiencies are architecturally present, but no controlled before/after timing study has been conducted. |
| **Cost Savings per Institution** | **Not Yet Measured** | Eliminating recurring cloud SaaS fees is a structural advantage of local open-source software, but real total cost of ownership (hardware, training, maintenance) has not yet been formally measured. |
| **Exam Error Reduction** | **Not Yet Measured** | Automated GPA/component-pass logic is covered by automated unit tests (`src/tests/exam.test.ts`, `src/tests/phase8Grading.test.ts`), but real-world clerical error reduction has not yet been measured in schools. |
| **Stipend / Dropout Follow-up Impact** | **Not Yet Measured** | HSP stipend validation and student follow-up modules are implemented, but longitudinal student retention outcomes are not yet measured. |

---

## 5. Recommended Impact Measurement Framework (For Future Verification)

A structured, privacy-preserving 12-week institutional evaluation protocol and PII-free submission template is published in [docs/PILOT_FEEDBACK_FRAMEWORK.md](./docs/PILOT_FEEDBACK_FRAMEWORK.md). When Biddalok is formally piloted or adopted by partner institutions (with consent and privacy safeguards), the community can measure real impact through:
1. **Verified Pilot Case Studies (Opt-In):** Document anonymized institutional profiles (school type, approximate student band, hardware profile) with written institutional consent.
2. **Operational Benchmarks:** Measure time required to process term exam results, generate ID cards, and compile HSP stipend registers before vs. after adoption.
3. **Reliability & Accessibility Audits:** Track offline uptime, backup/restore success rates on low-spec school PCs (4 GB RAM), and Bengali print fidelity on standard office printers.
4. **Community Sustainability Indicators:** Track independent contributors, resolved issues, localized documentation coverage, and security remediation turnaround.

---

## 6. Long-Term Public Benefit

If released under an OSI-approved open-source license and maintained transparently:
- Public and low-budget schools gain a **free, inspectable, offline-capable digital infrastructure** without recurring SaaS lock-in.
- Student and guardian data remains **locally owned by the school**, reducing systemic risks of centralized student data breaches.
- Educators, developers, and education researchers in Bangladesh can collaboratively maintain compliance as NCTB, DSHE, and PMEAT policies evolve.
