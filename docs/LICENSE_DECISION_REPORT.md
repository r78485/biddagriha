# Biddalok (বিদ্যালোক) — Open Source License Compliance & Decision Report

**Repository:** `https://github.com/AhammadAnsar/Biddalok`  
**Version Audited:** `1.1.1`  
**Copyright Holder / Founder:** Ansar Ahammad (SoftDows)  
**Status:** **APPROVED & FINALIZED (`Apache-2.0`, 2026-12-22)** — Official root `LICENSE` (`Apache-2.0`) and `NOTICE` added, `package.json` updated with `"license": "Apache-2.0"` while retaining `"private": true`, `README-DESKTOP.md` reconciled, and binary WOFF2 `name`-table inspection verified `Kalpurush.woff2` (`OFL-1.0`) and `SolaimanLipi.woff2` (`OFL-1.1`) with verbatim license texts bundled under `public/fonts/LICENSES/`.

---

## 1. Executive Summary

An exhaustive audit of first-party source code, direct and transitive npm dependencies (`node_modules/`), bundled Bengali/Latin fonts (`public/fonts/`), SVG artwork (`public/designs/`, `public/icon.svg`), and file-level copyright headers identified **three concrete compliance items** that require explicit owner resolution before publishing an official open-source release:

1. **Missing Root `LICENSE` File & Conflicting Declarations:**
   - GitHub reports `license: null` because no root `LICENSE` file exists.
   - `package.json` omits `"license"` and retains `"private": true` (appropriate since npm registry publication is not intended).
   - **14 first-party source files** already carry `SPDX-License-Identifier: Apache-2.0` headers, while `README-DESKTOP.md` carries `Copyright © 2026 SoftDows. Developed by Ansar Ahammad. All rights reserved.`
2. **Bundled Bengali Fonts Licensing Risk (`public/fonts/`):**
   - `public/fonts/Kalpurush.woff2` (112,968 bytes) and `public/fonts/SolaimanLipi.woff2` (83,116 bytes) are third-party Bengali fonts historically distributed under **GNU GPLv2+ with Font Exception** (OmicronLab / Ekushey), with **no upstream license or attribution notice bundled** in `public/fonts/`.
   - Shipping these two fonts without verified upstream license texts or replacing them with verified **SIL OFL-1.1** fonts (`Noto Sans Bengali`, `Noto Serif Bengali`, `Hind Siliguri`, `Tiro Bangla`) creates an attribution and copyleft notice gap regardless of whether Biddalok adopts `Apache-2.0` or `AGPL-3.0-or-later`.
3. **Unused Third-Party Dependency:**
   - `@google/genai` (`^2.4.0`, `Apache-2.0`) is listed in `package.json` `dependencies` with zero source imports (`0` references in `src/` or `electron/`). Removing it simplifies the runtime SBOM and supply-chain surface.

---

## 2. First-Party Ownership & Conflicting Header Inventory

### 2.1 Files Carrying `SPDX-License-Identifier: Apache-2.0` (14 files)

| File | Declaration Found |
| :--- | :--- |
| `scripts/generate-release-artifacts.cjs` | `SPDX-License-Identifier: Apache-2.0` |
| `src/App.tsx` | `SPDX-License-Identifier: Apache-2.0` |
| `src/components/UniversalUpdateModal.tsx` | `SPDX-License-Identifier: Apache-2.0` |
| `src/fixtures/testimonialFixtures.ts` | `SPDX-License-Identifier: Apache-2.0` |
| `src/pages/TestimonialVerificationPage.tsx` | `SPDX-License-Identifier: Apache-2.0` |
| `src/services/rollbackService.ts` | `SPDX-License-Identifier: Apache-2.0` |
| `src/services/testimonialService.ts` | `SPDX-License-Identifier: Apache-2.0` |
| `src/services/updateManifestService.ts` | `SPDX-License-Identifier: Apache-2.0` |
| `src/services/updatePreflightService.ts` | `SPDX-License-Identifier: Apache-2.0` |
| `src/store/useUpdateStore.ts` | `SPDX-License-Identifier: Apache-2.0` |
| `src/tests/updateRelease.test.ts` | `SPDX-License-Identifier: Apache-2.0` |
| `src/types/update.ts` | `SPDX-License-Identifier: Apache-2.0` |
| `src/utils/updateService.ts` | `SPDX-License-Identifier: Apache-2.0` |
| `src/version.ts` | `SPDX-License-Identifier: Apache-2.0` |

### 2.2 Files Carrying Conflicting Proprietary / Unspecified Declarations

| File | Declaration Found | Conflict |
| :--- | :--- | :--- |
| `README-DESKTOP.md` | `&copy; 2026 SoftDows. Developed by Ansar Ahammad. All rights reserved.` | Contradicts `SPDX-License-Identifier: Apache-2.0` headers and open-source release intent. |
| `package.json` | `"private": true`, no `"license"` field | `"private": true` should be **kept** (prevents accidental npm publication), while `"license"` must match the owner's chosen SPDX identifier once approved. |
| Root repository | No `LICENSE` file | Legally defaults to "All rights reserved" under copyright law until the owner adds an official license text. |

---

## 3. Third-Party Dependency License Audit

### 3.1 Direct Runtime Dependencies (`package.json` `dependencies` — 29 packages)

| Package | Version Range | License | Compatible with `Apache-2.0`? | Compatible with `AGPL-3.0-or-later`? |
| :--- | :--- | :--- | :---: | :---: |
| `@fontsource/noto-serif-bengali` | `^5.3.0` | `OFL-1.1` | Yes (separate font asset) | Yes (separate font asset) |
| `@google/genai` *(unused)* | `^2.4.0` | `Apache-2.0` | Yes | Yes |
| `@tailwindcss/vite` | `^4.1.14` | `MIT` | Yes | Yes |
| `@vitejs/plugin-react` | `^5.0.4` | `MIT` | Yes | Yes |
| `better-sqlite3` | `^13.0.3` | `MIT` | Yes | Yes |
| `dexie` | `^4.4.5` | `Apache-2.0` | Yes | Yes |
| `dexie-react-hooks` | `^4.4.0` | `Apache-2.0` | Yes | Yes |
| `docx` | `^9.8.1` | `MIT` | Yes | Yes |
| `dotenv` | `^17.2.3` | `BSD-2-Clause` | Yes | Yes |
| `express` | `^4.21.2` | `MIT` | Yes | Yes |
| `html-to-image` | `^1.11.13` | `MIT` | Yes | Yes |
| `html2canvas` | `^1.4.1` | `MIT` | Yes | Yes |
| `idb-keyval` | `^6.3.0` | `Apache-2.0` | Yes | Yes |
| `jspdf` | `^4.2.1` | `MIT` | Yes | Yes |
| `jspdf-autotable` | `^5.0.8` | `MIT` | Yes | Yes |
| `lucide-react` | `^0.546.0` | `ISC` | Yes | Yes |
| `motion` | `^12.23.24` | `MIT` | Yes | Yes |
| `multer` | `^2.3.0` | `MIT` | Yes | Yes |
| `pg` | `^8.23.1` | `MIT` | Yes | Yes |
| `qrcode.react` | `^4.2.0` | `ISC` | Yes | Yes |
| `react` | `^19.0.1` | `MIT` | Yes | Yes |
| `react-dom` | `^19.0.1` | `MIT` | Yes | Yes |
| `react-hot-toast` | `^2.6.0` | `MIT` | Yes | Yes |
| `react-qr-code` | `^2.2.0` | `MIT` | Yes | Yes |
| `react-router-dom` | `^7.18.2` | `MIT` | Yes | Yes |
| `tesseract.js` | `^7.0.0` | `Apache-2.0` | Yes | Yes |
| `vite` | `^6.2.3` | `MIT` | Yes | Yes |
| `xlsx` (`npm:@e965/xlsx`) | `^0.20.3` | `Apache-2.0` | Yes | Yes |
| `zustand` | `^5.0.15` | `MIT` | Yes | Yes |

### 3.2 Direct Dev/Build Dependencies (`package.json` `devDependencies` — 26 packages)

All 26 devDependencies are permissive (`MIT`, `Apache-2.0`) except `@resvg/resvg-js` (`MPL-2.0`), which is **only invoked at build time** by `scripts/generate-icons.cjs` to rasterize `public/icon.svg` into PNG/ICO icons and is not bundled into the application runtime.

### 3.3 Full Transitive Dependency Graph Summary (`node_modules/` — 809 packages scanned)

| SPDX / Declared License | Package Count | Compliance Notes |
| :--- | ---: | :--- |
| `MIT` | 659 | Permissive; preserve copyright & license notices in `THIRD_PARTY_NOTICES.md` / SBOM. |
| `Apache-2.0` | 38 | Permissive with patent grant; preserve `NOTICE` files where present. |
| `ISC` | 38 | Permissive (MIT-equivalent). |
| `BSD-3-Clause` / `BSD-2-Clause` | 47 | Permissive; preserve copyright notices. |
| `BlueOak-1.0.0` | 10 | Permissive. |
| `MPL-2.0` | 4 | Build-time only (`@resvg/resvg-js`, `lightningcss` + Win32 binaries); weak file-level copyleft, unmodified upstream packages. |
| `(MPL-2.0 OR Apache-2.0)` | 1 | `dompurify@3.4.16` — dual-licensed; may be elected under `Apache-2.0`. |
| `(MIT OR GPL-3.0-or-later)` | 1 | `jszip@3.10.2` — dual-licensed; may be elected under `MIT`. |
| `OFL-1.1` | 1 | `@fontsource/noto-serif-bengali` — font license; do not sell font files standalone; include OFL notice. |
| `MIT` (legacy `licenses` array) | 2 | `busboy@1.6.0`, `streamsearch@1.1.0` — declared via legacy `licenses: [{ type: 'MIT' }]`. |
| Other Permissive (`0BSD`, `Python-2.0`, `CC-BY-4.0`, `WTFPL`, `Zlib`, `CC0-1.0`) | 8 | Permissive; verify `CC-BY-4.0` attribution (`caniuse-lite` build-time only). |

**Result:** **Zero** strict-copyleft (`GPL`/`AGPL`-only) or proprietary npm packages exist in the runtime or dev dependency tree. Both `Apache-2.0` and `AGPL-3.0-or-later` are 100% compatible with the entire npm dependency graph.

---

## 4. Bundled Assets, Fonts & Icons Audit (`public/`)

| Asset Path | Size | Provenance / License | Risk & Required Action |
| :--- | ---: | :--- | :--- |
| `public/fonts/inter-{400,600,700}.woff2` | 72 KB | Inter Font Family — `OFL-1.1` | Low. Add `OFL-1.1` license notice in `THIRD_PARTY_NOTICES.md`. |
| `public/fonts/noto-sans-bengali-{400,700}.woff2` | 92 KB | Google Noto Sans Bengali — `OFL-1.1` | Low. Add `OFL-1.1` license notice in `THIRD_PARTY_NOTICES.md`. |
| `public/fonts/NotoSansBengali-Regular.ttf` | 200 KB | Google Noto Sans Bengali — `OFL-1.1` | Low. Add `OFL-1.1` license notice in `THIRD_PARTY_NOTICES.md`. |
| `public/fonts/Kalpurush.woff2` | 113 KB | OmicronLab / Siyam Rupali lineage — historically **GPLv2+ with Font Exception** | **HIGH (Notice / Compliance Gap).** No upstream license text is bundled. **Recommended:** either replace with `OFL-1.1` Bengali fonts (e.g., `Hind Siliguri` / `Tiro Bangla`) or verify exact upstream provenance and bundle the GPLv2 + Font Exception license text in `public/fonts/LICENSES/`. |
| `public/fonts/SolaimanLipi.woff2` | 83 KB | Ekushey / OmicronLab — historically **GPLv2+ with Font Exception** | **HIGH (Notice / Compliance Gap).** Same remediation options as `Kalpurush.woff2` above. |
| `public/designs/design-*.svg` (5 files) | 8.5 KB | First-party Biddalok ID/certificate border SVGs | None — governed by Biddalok's chosen license. |
| `public/icon.svg`, `icon.ico`, `icon.png`, `icon-256.png` | 330 KB | First-party Biddalok branding (SoftDows) | Note: Open-source code license does **not** transfer trademark rights to the "Biddalok" or "SoftDows" name/logo. |
| UI Icons (`lucide-react`) | npm pkg | `ISC` license | None — permissive, included in SBOM. |

---

## 5. License Comparison: `AGPL-3.0-or-later` vs. `Apache-2.0`

| Dimension | `Apache-2.0` (Permissive) | `AGPL-3.0-or-later` (Strong Network Copyleft) |
| :--- | :--- | :--- |
| **Institutional & Government Adoption (Bangladesh)** | **Highest.** Government agencies (DSHE, BANBEIS, a2i), NGOs, and school districts routinely approve Apache-2.0 without legal review delays. | **Moderate / Friction.** Some public-sector procurement teams and NGOs flag AGPL-3.0 for legal counsel review before deployment or integration. |
| **Protection Against Proprietary SaaS Enclosure** | **Low.** Commercial vendors can fork Biddalok, rebrand it, and sell closed-source hosted school ERP services without contributing fixes back. | **Strong.** Anyone modifying Biddalok and offering it as a hosted/network service (or distributing modified desktop installers) must release their source code under AGPL-3.0. |
| **Patent Protection** | Explicit mutual patent grant + patent retaliation clause (Section 3). | Explicit patent grant + anti-tivoization provisions (Section 11). |
| **Alignment with Existing Repo** | **Matches 14 files** already containing `SPDX-License-Identifier: Apache-2.0`. | Requires updating all 14 existing `SPDX-License-Identifier` headers from `Apache-2.0` to `AGPL-3.0-or-later`. |
| **Commercial Dual-Licensing Option** | Not needed for proprietary forks (already permitted), though support/hosting remains monetizable. | **Strongest** if SoftDows (sole copyright holder) wishes to offer paid commercial/enterprise licenses alongside free AGPL-3.0 community editions. |
| **Dependency Compatibility** | 100% compatible with all npm dependencies (`MIT`, `ISC`, `BSD`, `Apache-2.0`, `OFL-1.1`). | 100% compatible with all npm dependencies (Apache-2.0 is one-way compatible into GPLv3/AGPLv3). |
| **Font Asset Note (`Kalpurush` / `SolaimanLipi`)** | Must either replace with `OFL-1.1` fonts or bundle upstream GPLv2+Font-Exception text + attribution. | Still requires bundling upstream GPLv2+Font-Exception attribution (or replacing with `OFL-1.1` fonts for cleanest licensing). |

### Recommendation Summary for Owner

- **Choose `Apache-2.0`** if your primary goal is **maximum institutional, NGO, and government adoption** across Bangladesh with zero legal procurement friction and minimal friction with existing `SPDX-License-Identifier: Apache-2.0` headers.
- **Choose `AGPL-3.0-or-later`** if your primary goal is **ensuring Biddalok remains permanently open-source** and preventing third-party commercial SaaS vendors from enclosing community improvements into closed-source paid school ERP platforms (while preserving SoftDows' ability to offer commercial support or dual-licensing as copyright holder).

---

## 6. Post-Approval Implementation Checklist (Do NOT Execute Until Owner Approves)

Once the owner explicitly confirms either `Apache-2.0` or `AGPL-3.0-or-later`, execute the following exact steps:

1. **Add Official Root `LICENSE` File:**
   - Copy the exact unmodified official OSI text for the chosen license (`Apache-2.0` or `AGPL-3.0-or-later`) into `/LICENSE`.
   - If `Apache-2.0` is selected, also add a root `NOTICE` file attributing `Biddalok (বিদ্যালোক) — Copyright 2026 Ansar Ahammad / SoftDows`.
2. **Update `package.json` Metadata:**
   - Add `"license": "Apache-2.0"` OR `"license": "AGPL-3.0-or-later"`.
   - **Retain `"private": true`** because npm registry publication is not intended.
3. **Normalize Conflicting Headers & Documentation:**
   - Update `README-DESKTOP.md` to remove `"All rights reserved"` and reference the root `LICENSE` file.
   - Update `README.md` and `README.bn.md` license sections and badges to cite the exact approved SPDX identifier.
   - If `AGPL-3.0-or-later` is chosen, update the 14 files currently carrying `SPDX-License-Identifier: Apache-2.0` to `SPDX-License-Identifier: AGPL-3.0-or-later`.
4. **Resolve Third-Party Font Notices:**
   - Create `THIRD_PARTY_NOTICES.md` covering `OFL-1.1` (`Inter`, `Noto Sans Bengali`, `Noto Serif Bengali`) and key runtime libraries.
   - Replace `public/fonts/Kalpurush.woff2` and `public/fonts/SolaimanLipi.woff2` with verified `OFL-1.1` Bengali fonts **or** add their verified upstream GPLv2 + Font Exception license notices under `public/fonts/LICENSES/`.
5. **Do Not Relicense Third-Party Code:**
   - Never overwrite upstream license headers inside `node_modules/` or vendored third-party assets.
