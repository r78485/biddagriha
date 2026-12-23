# Third-Party Notices & Attributions

**Biddalok (বিদ্যালোক) v1.1.1** incorporates open-source software libraries and bundled font assets. Each third-party component remains subject to its own copyright and license terms.

For the complete machine-readable dependency inventory, generate a CycloneDX SBOM via:

```bash
npm sbom --sbom-format=cyclonedx > sbom.cdx.json
```

---

## 1. Bundled Fonts (`public/fonts/` & npm)

| Asset / Package | License | Attribution & Compliance Notes |
| :--- | :--- | :--- |
| `public/fonts/inter-{400,600,700}.woff2` | `OFL-1.1` | Inter font family — Copyright © The Inter Project Authors. Licensed under the SIL Open Font License, Version 1.1. |
| `public/fonts/noto-sans-bengali-{400,700}.woff2`, `NotoSansBengali-Regular.ttf` | `OFL-1.1` | Noto Sans Bengali — Copyright © Google LLC / The Noto Project Authors. Licensed under the SIL Open Font License, Version 1.1. |
| `public/fonts/noto-serif-bengali-{400,600,700}.woff2` & `@fontsource/noto-serif-bengali` | `OFL-1.1` | Noto Serif Bengali — Copyright © Google LLC / The Noto Project Authors, packaged by Fontsource. Licensed under the SIL Open Font License, Version 1.1. |
| `public/fonts/Kalpurush.woff2` | `OFL-1.0` | Kalpurush Version `0.258` — Developer: Md. Tanbin Islam Siyam (Avro Font Development Project, `http://www.omicronlab.com`); Latin glyphs from Gentium (SIL International). Verified from embedded WOFF2 `name` table (`SIL Open Font License, Version 1.0`). Full text: [public/fonts/LICENSES/OFL-1.0.txt](./public/fonts/LICENSES/OFL-1.0.txt). |
| `public/fonts/SolaimanLipi.woff2` | `OFL-1.1` | SolaimanLipi Normal Version `2.002` — Copyright © 2022 Ekushey (`https://ekushey.org`), Designed by Solaiman Karim, Developed by Al Mamun Hossen. Verified from embedded WOFF2 `name` table (`SIL Open Font License, Version 1.1`). Full text: [public/fonts/LICENSES/OFL-1.1.txt](./public/fonts/LICENSES/OFL-1.1.txt). |

Full verbatim font license texts and attributions are bundled in [public/fonts/LICENSES/](./public/fonts/LICENSES/README.md).

---

## 2. Direct Runtime Dependencies (`package.json`)

| Package | License |
| :--- | :--- |
| `@fontsource/noto-serif-bengali` | `OFL-1.1` |
| `better-sqlite3` | `MIT` |
| `dexie`, `dexie-react-hooks` | `Apache-2.0` |
| `docx` | `MIT` |
| `dotenv` | `BSD-2-Clause` |
| `express` | `MIT` |
| `html-to-image`, `html2canvas` | `MIT` |
| `idb-keyval` | `Apache-2.0` |
| `jspdf`, `jspdf-autotable` | `MIT` |
| `lucide-react` | `ISC` |
| `motion` | `MIT` |
| `multer` | `MIT` |
| `pg` | `MIT` |
| `qrcode.react` | `ISC` |
| `react`, `react-dom`, `react-hot-toast`, `react-qr-code`, `react-router-dom` | `MIT` |
| `tesseract.js` | `Apache-2.0` |
| `xlsx` (`npm:@e965/xlsx`) | `Apache-2.0` |
| `zustand` | `MIT` |

## 3. Dual-Licensed & Build-Time Weak-Copyleft Transitive Dependencies

- `dompurify` (`(MPL-2.0 OR Apache-2.0)`): Used under `Apache-2.0`.
- `jszip` (`(MIT OR GPL-3.0-or-later)`): Used under `MIT`.
- `@resvg/resvg-js`, `lightningcss` (`MPL-2.0`): Build-time tooling only; unmodified upstream packages not redistributed in source form.
- `caniuse-lite` (`CC-BY-4.0`): Build-time browser compatibility data only.

Zero strict-copyleft (`GPL`-only or `AGPL`-only) or proprietary npm packages are present in the runtime or development dependency tree.
