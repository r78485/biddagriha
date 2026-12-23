# Biddalok Website Management — Deployment Modes & Security Architecture

Biddalok supports **two unified institutional website deployment modes** powered by one shared relational projection layer (`src/services/websitePublicProjector.ts`) and strict deny-by-default privacy verification (`verifyNoPrivateDataLeakage`).

---

## Security & Public Data Boundary (Both Modes)

- **Single Source of Truth**: Institution profile, branding/logos, active/former teachers (HR), active/former governing body (Committee Management), classes/curriculum, exam routines, published exam results, holidays, CCA clubs/events, and fee heads are projected directly from Biddalok's authoritative stores.
- **Deny by Default**: Student/guardian NIDs, birth registration numbers, bank/MFS account numbers, stipend records, private contact numbers, salaries/payroll, credentials, tokens, sessions, and unapproved drafts are **never** included in `PublicWebsiteBundle`, static builds, GitHub commits, or `/api/public/website`.
- **Automated Gate**: Both static export (`buildStaticWebsiteArtifacts`) and server-side publication (`PUT /api/website/public-snapshot`) execute `verifyNoPrivateDataLeakage()` and block output on any violation.

---

## Deployment Mode A — GitHub → Cloudflare Pages (Static Website)

Recommended for institutions wanting fast, globally cached, zero-server public websites completely decoupled from private ERP databases.

### Pipeline
`Authoritative Biddalok DB` → `projectPublicWebsiteBundle()` → `verifyNoPrivateDataLeakage()` → `buildStaticWebsiteArtifacts()` → `GitHub Repository` → `Cloudflare Pages`

### Generated Static Artifacts
- Clean pre-rendered HTML per enabled page (`index.html`, `about/index.html`, `teachers/index.html`, `committee/index.html`, `academics/index.html`, `notices/index.html`, `results/index.html`, `admission/index.html`, `activities/index.html`, `gallery/index.html`, `contact/index.html`, `privacy/index.html`, `accessibility/index.html`)
- `assets/site.css` & `assets/site.js` (zero external runtime dependencies)
- `assets/site-data.json` (sanitized `PublicWebsiteBundle`)
- `sitemap.xml`, `robots.txt`, `404.html`, `_redirects` (Cloudflare Pages clean URLs)
- Embedded `School` / `EducationalOrganization` JSON-LD structured data using verified institutional facts only

### Setup Steps (GitHub + Cloudflare Pages)
1. Create a GitHub repository (e.g., `your-org/school-website`) with an initial commit on `main`.
2. Create a **Fine-Grained Personal Access Token** scoped ONLY to that repository with `Contents: Read and Write`.
3. In Biddalok → **ওয়েবসাইট ম্যানেজমেন্ট → ডিপ্লয়মেন্ট**:
   - Enter `Owner`, `Repository`, and `Branch`.
   - Paste the PAT at deploy time (it is kept in session memory only and **never** stored in the database or committed to Git).
   - Click **সংযোগ যাচাই** and then **গিটহাবে ডিপ্লয় করুন** (uses Git blob SHA-1 diffing to commit only changed files).
4. In Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**:
   - Select the repository and branch.
   - Framework preset: `None`, Build command: *(empty)*, Build output directory: `/`.
   - Attach your custom domain (e.g., `school.edu.bd`) via Cloudflare DNS.
5. **Offline / Manual Fallback**: Click **স্ট্যাটিক সাইট ZIP ডাউনলোড** to generate a standalone ZIP archive usable with Cloudflare Direct Upload or any static host (including conventional shared hosting for the static site only).

---

## Deployment Mode B — Full Biddalok on Compatible Custom Hosting

Runs both the unauthenticated public website and the protected ERP application from one Node.js deployment.

### Route & Authorization Separation
- **Public (Unauthenticated)**:
  - Frontend: `#/site` (`src/pages/PublicWebsitePage.tsx` using unified `PublicWebsiteRenderer`)
  - Backend: `GET /api/public/website` (read-only sanitized `Media/Website/public-site.json`, rate-limited, zero private DB queries)
  - Public QR Verification: `#/verify/testimonial`
- **Protected (Authenticated + RBAC)**:
  - All ERP routes require authentication (`useAuthStore`) and role/module authorization (`RequireRole`, `permissions.ts`).
  - Publishing endpoint `PUT /api/website/public-snapshot` requires `website:publish` permission, CSRF header (`X-Requested-With: BiddalokApp`), and server-side privacy scanning.

### Compatible Hosting Profiles
- **Supported**:
  - Linux VPS / Cloud VM with **Node.js 20+** behind Nginx/Caddy TLS reverse proxy
  - Docker container using `deployment/Dockerfile` (`PORT=3000`, `BIDDALOK_ENABLE_LAN=true`, persistent volume for `Media/` and optional PostgreSQL via `BIDDALOK_ENABLE_PG_SYNC=true`)
- **Not Supported for Full Mode B**:
  - Conventional PHP-only cPanel shared hosting without persistent Node.js runtime support. For PHP/static-only hosts, use **Deployment Mode A** static export.
