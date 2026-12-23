# Project Governance

This document describes how **Biddalok (বিদ্যালোক)** is governed, how decisions are made, and how contributors can grow into maintainer roles.

---

## 1. Guiding Principles

- **Public-Interest Education Focus:** Decisions prioritize reliability, offline usability, Bengali accessibility, affordability, and student data privacy for educational institutions in Bangladesh.
- **Transparency:** Architectural changes, security advisories, and roadmap priorities are documented openly in this repository.
- **Meritocratic Stewardship:** Maintainer responsibilities are earned through sustained, trustworthy, and respectful contributions.

---

## 2. Project Roles

### Founder & Lead Maintainer (Project Owner)
- Holds final decision authority on licensing, trademark/branding (`Biddalok` / `SoftDows`), release signing certificates, repository administration, and unresolved governance disputes.
- Currently: **Ansar Ahammad** (see [MAINTAINERS.md](./MAINTAINERS.md)).

### Core Maintainers (Open for Community Growth)
- Have merge privileges on pull requests after required CI checks pass.
- Responsible for reviewing PRs, triaging issues, maintaining schema/migration integrity, and upholding security and privacy standards.
- Appointed by consensus of existing maintainers (with Founder approval) after a track record of quality contributions.

### Reviewers / Domain Stewards
- Contributors with deep expertise in a specific area (e.g., Examination grading, PMEAT HSP stipends, CCAM, Electron/SQLite security, Bengali localization, documentation) who review PRs and advise maintainers.

### Contributors
- Anyone who reports bugs, proposes improvements, translates/improves documentation, reviews issues, or submits pull requests.

---

## 3. Decision-Making Process

- **Routine Changes (Bug fixes, docs, tests, minor UI improvements):** Decided via standard Pull Request review (at least one maintainer approval + passing CI).
- **Significant Architectural or Schema Changes (Database migrations, breaking API changes, new modules, security/cryptography changes):** Require an **Architecture Decision Record (ADR)** or GitHub issue discussion before implementation (see `docs/architecture/adr-001-canonical-storage.md` as a reference).
- **Licensing, Governance, and Release Policy Changes:** Require explicit approval from the Project Owner and public announcement in `CHANGELOG.md`.

---

## 4. Release & Security Stewardship

- Official releases follow Semantic Versioning (`vMAJOR.MINOR.PATCH`) and are built reproducibly via `.github/workflows/build-release.yml` with SHA-256 checksums (`CHECKSUMS.sha256`), build provenance (`BUILD_PROVENANCE.json`), and CycloneDX SBOM (`SBOM.json`).
- Security reports are handled privately by maintainers under [SECURITY.md](./SECURITY.md) prior to public disclosure.

---

## 5. Amending Governance

Proposals to update this governance model may be submitted via Pull Request and require review and approval by the Lead Maintainer and a majority of active Core Maintainers.
