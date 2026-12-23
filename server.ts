import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import type { ViteDevServer } from 'vite';
import {
  validateOriginAndCsrf,
  applyRateLimit,
  requireApiPermission,
} from './src/security/serverSecurity';
import {
  validateFilename,
  validateMimeType,
  validateMagicBytes,
  isPathContained,
  sanitizeEntityId,
  scanForMaliciousPayloads,
  MAX_UPLOAD_SIZE_BYTES,
} from './src/security/uploadGuard';
import { recordSecurityEvent } from './src/security/auditLog';
import apiRouter from './src/server/routes/api';

const isProd = process.env.NODE_ENV === 'production';
const projectRoot = process.cwd();

// Environment & Network Configuration
// Loopback (127.0.0.1) is enforced by default. LAN exposure (0.0.0.0) is only enabled if explicitly configured.
const isLanExplicitlyEnabled = process.env.BIDDALOK_ENABLE_LAN === 'true';
const isCloudContainer = Boolean(process.env.K_SERVICE || process.env.AIS_ENV);
const HOST = process.env.BIDDALOK_HOST || process.env.HOST || ((isLanExplicitlyEnabled || isCloudContainer) ? '0.0.0.0' : '127.0.0.1');
const PORT = parseInt(process.env.BIDDALOK_PORT || process.env.PORT || '3000');

if (isLanExplicitlyEnabled) {
  console.warn('[SECURITY NOTICE] LAN Access is ENABLED. Ensure firewall and strict password policy are configured.');
}

export const app = express();
app.set('trust proxy', 1);
let serverInstance: any = null;
let viteServer: ViteDevServer | null = null;

// Basic body parser with reasonable limits
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Global Security Middleware
// Mount rate limiting specifically on /api routes (with /api/health exempted inside or via path)
app.use('/api', (req, res, next) => {
  if (req.path === '/health') {
    return next();
  }
  return applyRateLimit(req, res, next);
});
app.use('/api', validateOriginAndCsrf);
const isPgSyncEnabled = process.env.BIDDALOK_ENABLE_PG_SYNC === 'true';
if (isPgSyncEnabled) {
  app.use('/api/pg', apiRouter);
} else {
  app.use('/api/pg', (_req: Request, res: Response) => {
    res.status(503).json({
      success: false,
      error: 'PostgreSQL sync API is disabled by default. Set BIDDALOK_ENABLE_PG_SYNC=true only for hardened self-hosted deployments.',
    });
  });
}
app.use('/Media', validateOriginAndCsrf);

// Media Storage Directories
const mediaDir = path.join(projectRoot, 'Media');
const studentsMediaDir = path.join(mediaDir, 'Students');
const staffMediaDir = path.join(mediaDir, 'Staff');
const committeeMediaDir = path.join(mediaDir, 'Committee');
const instMediaDir = path.join(mediaDir, 'Institution');

[studentsMediaDir, staffMediaDir, committeeMediaDir, instMediaDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Use in-memory buffer storage so files are thoroughly scanned before writing to disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_SIZE_BYTES, // 10MB
    files: 1,
  },
});

// 1. Health Status API
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    host: HOST,
    port: PORT,
    lanEnabled: isLanExplicitlyEnabled,
    version: '1.1.0',
    timestamp: new Date().toISOString(),
  });
});

// 1b. Mode B Public Institutional Website Snapshot (Unauthenticated Read-Only, Sanitized Allowlist Only)
const websitePublicDir = path.join(mediaDir, 'Website');
const websitePublicFile = path.join(websitePublicDir, 'public-site.json');

app.get('/api/public/website', (_req: Request, res: Response) => {
  try {
    if (!fs.existsSync(websitePublicFile)) {
      return res.status(404).json({ error: 'Public website has not been published yet.' });
    }
    const raw = fs.readFileSync(websitePublicFile, 'utf-8');
    const parsed = JSON.parse(raw);
    res.setHeader('Cache-Control', 'public, max-age=60');
    return res.json(parsed);
  } catch (err) {
    console.error('Public Website Read Error:', err);
    return res.status(500).json({ error: 'Failed to load published website snapshot.' });
  }
});

app.put(
  '/api/website/public-snapshot',
  requireApiPermission('website:publish'),
  async (req: Request, res: Response) => {
    try {
      const bundle = req.body;
      if (!bundle || bundle.schemaVersion !== '1.0' || !bundle.institution) {
        return res.status(400).json({ success: false, message: 'Invalid public website bundle schema.' });
      }
      const { verifyNoPrivateDataLeakage } = await import('./src/services/websitePublicProjector');
      const scan = verifyNoPrivateDataLeakage(bundle);
      if (!scan.safe) {
        recordSecurityEvent({
          eventType: 'PERMISSION_DENIED_MUTATION',
          severity: 'CRITICAL',
          action: 'WEBSITE_PUBLIC_SNAPSHOT_PRIVACY_VIOLATION',
          details: { violationsCount: scan.violations.length },
        });
        return res.status(422).json({
          success: false,
          message: 'Public website publication rejected due to privacy boundary violation.',
          violations: scan.violations,
        });
      }
      if (!fs.existsSync(websitePublicDir)) {
        fs.mkdirSync(websitePublicDir, { recursive: true });
      }
      fs.writeFileSync(websitePublicFile, JSON.stringify(bundle, null, 2), 'utf-8');
      return res.json({ success: true, contentHash: bundle.contentHash });
    } catch (err) {
      console.error('Public Website Publish Error:', err);
      return res.status(500).json({ success: false, message: 'Failed to persist public website snapshot.' });
    }
  }
);

// 1c. Student Withdrawal / Transfer Certificate Public Verification & Intake APIs
const withdrawalMediaDir = path.join(mediaDir, 'Withdrawal');
const tcVerifyIndexFile = path.join(withdrawalMediaDir, 'tc-verify-index.json');
const tcPublicIntakeFile = path.join(withdrawalMediaDir, 'tc-public-intake.json');

const readJsonSafe = <T,>(filePath: string, fallback: T): T => {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
  } catch {
    return fallback;
  }
};

const writeJsonAtomic = (filePath: string, data: unknown) => {
  if (!fs.existsSync(withdrawalMediaDir)) {
    fs.mkdirSync(withdrawalMediaDir, { recursive: true });
  }
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
};

// Public read-only TC verification lookup (strictly minimal allowlisted fields, zero PII)
app.get('/api/public/verify/tc/:token', (req: Request, res: Response) => {
  try {
    const rawToken = String(req.params.token || '').trim();
    if (!/^[A-Za-z0-9_-]{6,128}$/.test(rawToken)) {
      return res.status(400).json({ found: false, message: 'Invalid verification token format.' });
    }
    const indexMap = readJsonSafe<Record<string, any>>(tcVerifyIndexFile, {});
    const record = indexMap[rawToken];
    if (!record) {
      return res.status(404).json({ found: false, message: 'Transfer certificate record not found.' });
    }
    res.setHeader('Cache-Control', 'public, max-age=30');
    return res.json({ found: true, record });
  } catch (err) {
    console.error('Public TC Verify Read Error:', err);
    return res.status(500).json({ found: false, message: 'Verification service error.' });
  }
});

// Internal index synchronization (guarded by withdrawal:issue RBAC + strict privacy allowlist)
app.put(
  '/api/withdrawal/public-verify-index',
  requireApiPermission('withdrawal:issue'),
  (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const token = String(body.verificationToken || '').trim();
      const tcNumber = String(body.tcNumber || '').trim();
      const status = body.status;
      if (!/^[A-Za-z0-9_-]{6,128}$/.test(token) || !tcNumber) {
        return res.status(400).json({ success: false, message: 'Invalid verification record payload.' });
      }
      if (!['valid', 'revoked', 'superseded'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid verification status.' });
      }
      // Strictly allowlist public fields ONLY (never store DOB, address, mobile, financials, or notes)
      const sanitized = {
        verificationToken: token,
        tcNumber,
        status,
        issueDate: String(body.issueDate || ''),
        institutionNameBn: String(body.institutionNameBn || ''),
        institutionEiin: String(body.institutionEiin || ''),
        studentNameBn: String(body.studentNameBn || ''),
        classNameBn: String(body.classNameBn || ''),
        sessionName: String(body.sessionName || ''),
        ...(body.revokedAt ? { revokedAt: String(body.revokedAt) } : {}),
      };
      const indexMap = readJsonSafe<Record<string, any>>(tcVerifyIndexFile, {});
      indexMap[token] = sanitized;
      writeJsonAtomic(tcVerifyIndexFile, indexMap);
      return res.json({ success: true, verificationToken: token });
    } catch (err) {
      console.error('TC Verify Index Write Error:', err);
      return res.status(500).json({ success: false, message: 'Failed to update verification index.' });
    }
  }
);

// 1d. Institutional SMS Gateway Relay (Protected by communication:send_sms + SSRF validation)
app.post(
  '/api/sms/send',
  requireApiPermission('communication:send_sms'),
  async (req: Request, res: Response) => {
    try {
      const { apiUrl, httpMethod = 'POST', payload } = req.body || {};
      if (!apiUrl || typeof apiUrl !== 'string') {
        return res.status(400).json({ success: false, error: 'SMS Gateway URL is required.' });
      }
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(apiUrl);
      } catch {
        return res.status(400).json({ success: false, error: 'Invalid SMS Gateway URL.' });
      }
      if (!['https:', 'http:'].includes(parsedUrl.protocol)) {
        return res.status(400).json({ success: false, error: 'Unsupported URL protocol.' });
      }
      const hostname = parsedUrl.hostname.toLowerCase();
      if (
        hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname === '::1' ||
        hostname.startsWith('169.254.') ||
        hostname.startsWith('10.') ||
        hostname.startsWith('192.168.') ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(hostname)
      ) {
        return res.status(403).json({ success: false, error: 'Private/loopback SMS gateway targets are blocked.' });
      }

      const paramsObj: Record<string, string> = {};
      if (payload && typeof payload === 'object') {
        for (const [k, v] of Object.entries(payload)) {
          if (v !== undefined && v !== null) paramsObj[k] = String(v);
        }
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      let gatewayResponse: globalThis.Response;
      try {
        if (String(httpMethod).toUpperCase() === 'GET') {
          Object.entries(paramsObj).forEach(([k, v]) => parsedUrl.searchParams.set(k, v));
          gatewayResponse = await fetch(parsedUrl.toString(), {
            method: 'GET',
            signal: controller.signal,
          });
        } else {
          gatewayResponse = await fetch(parsedUrl.toString(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(paramsObj),
            signal: controller.signal,
          });
        }
      } finally {
        clearTimeout(timeout);
      }

      const text = await gatewayResponse.text().catch(() => '');
      return res.status(gatewayResponse.ok ? 200 : 502).json({
        success: gatewayResponse.ok,
        status: gatewayResponse.status,
        providerResponse: text.slice(0, 500),
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'SMS gateway dispatch failed.',
      });
    }
  }
);

// Public Website Channel A: Submit transfer application intake (rate-limited, validated, duplicate-guarded)
app.post('/api/public/tc-intake', (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const studentNameInput = String(body.studentNameInput || '').trim().slice(0, 120);
    const studentIdInput = String(body.studentIdInput || '').trim().slice(0, 40);
    const classInput = String(body.classInput || '').trim().slice(0, 60);
    const rollInput = String(body.rollInput || '').trim().slice(0, 20);
    const applicantName = String(body.applicantName || '').trim().slice(0, 120);
    const applicantRelation = String(body.applicantRelation || 'guardian').trim();
    const applicantMobile = String(body.applicantMobile || '').replace(/[^\d+]/g, '').slice(0, 20);
    const reasonId = String(body.reasonId || '').trim().slice(0, 60);
    const reasonNote = String(body.reasonNote || '').trim().slice(0, 400);

    if (!studentNameInput || !classInput || !applicantName || !applicantMobile || !reasonId) {
      return res.status(400).json({
        success: false,
        message: 'শিক্ষার্থীর নাম, শ্রেণি, আবেদনকারীর নাম, মোবাইল নম্বর এবং কারণ আবশ্যক।',
      });
    }
    if (applicantMobile.length < 10) {
      return res.status(400).json({
        success: false,
        message: 'সঠিক মোবাইল নম্বর প্রদান করুন।',
      });
    }
    if (!['father', 'mother', 'guardian', 'self', 'authorized_representative'].includes(applicantRelation)) {
      return res.status(400).json({ success: false, message: 'Invalid applicant relation.' });
    }

    const items = readJsonSafe<any[]>(tcPublicIntakeFile, []);
    const duplicate = items.find(
      (i) =>
        i.status === 'pending_verification' &&
        i.applicantMobile === applicantMobile &&
        String(i.studentNameInput || '').toLowerCase() === studentNameInput.toLowerCase()
    );
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'এই শিক্ষার্থীর জন্য ইতিমধ্যে একটি আবেদন যাচাইয়ের অপেক্ষায় রয়েছে।',
        trackingRef: duplicate.trackingRef,
      });
    }

    const year = new Date().getFullYear();
    const seq = items.length + 1;
    const trackingRef = `TC-PUB-${year}-${String(seq).padStart(4, '0')}`;
    const now = new Date().toISOString();
    const entry = {
      id: `tc_pub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      trackingRef,
      submittedAt: now,
      studentNameInput,
      ...(studentIdInput ? { studentIdInput } : {}),
      classInput,
      ...(rollInput ? { rollInput } : {}),
      applicantName,
      applicantRelation,
      applicantMobile,
      reasonId,
      ...(reasonNote ? { reasonNote } : {}),
      status: 'pending_verification',
      publicStatusMessageBn: 'আপনার আবেদন গৃহীত হয়েছে এবং প্রতিষ্ঠান কর্তৃক যাচাইয়ের অপেক্ষায় রয়েছে।',
      updatedAt: now,
    };

    items.push(entry);
    writeJsonAtomic(tcPublicIntakeFile, items);

    return res.status(201).json({
      success: true,
      trackingRef: entry.trackingRef,
      submittedAt: entry.submittedAt,
      publicStatusMessageBn: entry.publicStatusMessageBn,
    });
  } catch (err) {
    console.error('Public TC Intake Submit Error:', err);
    return res.status(500).json({ success: false, message: 'আবেদন জমা দেওয়া যায়নি।' });
  }
});

// Public status tracking by trackingRef + matching applicant mobile (zero sensitive data exposure)
app.get('/api/public/tc-intake/status/:trackingRef', (req: Request, res: Response) => {
  try {
    const ref = String(req.params.trackingRef || '').trim();
    const mobile = String(req.query.mobile || '').replace(/[^\d+]/g, '');
    if (!ref || mobile.length < 10) {
      return res.status(400).json({ found: false, message: 'ট্র্যাকিং নম্বর এবং নিবন্ধিত মোবাইল নম্বর দিন।' });
    }
    const items = readJsonSafe<any[]>(tcPublicIntakeFile, []);
    const match = items.find((i) => i.trackingRef === ref && i.applicantMobile === mobile);
    if (!match) {
      return res.status(404).json({ found: false, message: 'কোনো মিল পাওয়া যায়নি।' });
    }
    return res.json({
      found: true,
      trackingRef: match.trackingRef,
      status: match.status,
      linkedApplicationNo: match.linkedApplicationNo || undefined,
      publicStatusMessageBn: match.publicStatusMessageBn,
      submittedAt: match.submittedAt,
      updatedAt: match.updatedAt,
    });
  } catch (err) {
    console.error('Public TC Intake Status Error:', err);
    return res.status(500).json({ found: false, message: 'স্ট্যাটাস যাচাই ব্যর্থ হয়েছে।' });
  }
});

// Internal review queue fetch for Channel A submissions
app.get(
  '/api/withdrawal/public-intake',
  requireApiPermission('withdrawal:view'),
  (_req: Request, res: Response) => {
    try {
      const items = readJsonSafe<any[]>(tcPublicIntakeFile, []);
      return res.json({ success: true, items });
    } catch (err) {
      console.error('Withdrawal Public Intake Read Error:', err);
      return res.status(500).json({ success: false, items: [] });
    }
  }
);

// Internal acknowledgement after importing a public intake submission into unified tcApplications
app.patch(
  '/api/withdrawal/public-intake/:id',
  requireApiPermission('withdrawal:create'),
  (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '').trim();
      const { status, linkedApplicationId, linkedApplicationNo, publicStatusMessageBn } = req.body || {};
      if (!['pending_verification', 'imported', 'rejected'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid intake status.' });
      }
      const items = readJsonSafe<any[]>(tcPublicIntakeFile, []);
      const idx = items.findIndex((i) => i.id === id);
      if (idx < 0) {
        return res.status(404).json({ success: false, message: 'Intake submission not found.' });
      }
      items[idx] = {
        ...items[idx],
        status,
        ...(linkedApplicationId ? { linkedApplicationId: String(linkedApplicationId) } : {}),
        ...(linkedApplicationNo ? { linkedApplicationNo: String(linkedApplicationNo) } : {}),
        ...(publicStatusMessageBn ? { publicStatusMessageBn: String(publicStatusMessageBn) } : {}),
        updatedAt: new Date().toISOString(),
      };
      writeJsonAtomic(tcPublicIntakeFile, items);
      return res.json({ success: true, item: items[idx] });
    } catch (err) {
      console.error('Withdrawal Public Intake Update Error:', err);
      return res.status(500).json({ success: false, message: 'Failed to update intake record.' });
    }
  }
);

// 2. Scan for orphaned files (Super Admin / Reset Permission)
app.post(
  '/api/scan-orphaned-files',
  requireApiPermission('database:reset'),
  (req: Request, res: Response) => {
    try {
      const { validStudentIds } = req.body;
      if (!Array.isArray(validStudentIds)) {
        return res.status(400).json({ success: false, message: 'validStudentIds array is required' });
      }

      if (!fs.existsSync(studentsMediaDir)) {
        return res.json({ success: true, orphanedFolders: [], totalSize: 0 });
      }

      const orphanedFolders: { id: string; size: number; count: number }[] = [];
      let totalSize = 0;

      const folders = fs.readdirSync(studentsMediaDir);
      for (const folder of folders) {
        const folderPath = path.join(studentsMediaDir, folder);
        if (!isPathContained(folderPath, studentsMediaDir)) continue;

        const stat = fs.statSync(folderPath);
        if (stat.isDirectory()) {
          if (!validStudentIds.includes(folder)) {
            let size = 0;
            let count = 0;
            const files = fs.readdirSync(folderPath);
            for (const file of files) {
              const filePath = path.join(folderPath, file);
              if (isPathContained(filePath, folderPath)) {
                const fileStat = fs.statSync(filePath);
                if (fileStat.isFile()) {
                  size += fileStat.size;
                  count++;
                }
              }
            }
            orphanedFolders.push({ id: folder, size, count });
            totalSize += size;
          }
        }
      }

      recordSecurityEvent({
        eventType: 'ORPHAN_SCAN',
        severity: 'LOW',
        details: { orphanedCount: orphanedFolders.length, totalSize },
      });

      res.json({ success: true, orphanedFolders, totalSize });
    } catch (error: any) {
      console.error('Scan Error:', error);
      res.status(500).json({ success: false, message: 'Server error during scan' });
    }
  }
);

// 3. Delete orphaned files (Super Admin / Reset Permission)
app.post(
  '/api/delete-orphaned-files',
  requireApiPermission('database:reset'),
  (req: Request, res: Response) => {
    try {
      const { orphanedIds } = req.body;
      if (!Array.isArray(orphanedIds)) {
        return res.status(400).json({ success: false, message: 'orphanedIds array is required' });
      }

      let deletedFoldersCount = 0;
      let deletedFilesCount = 0;

      for (const id of orphanedIds) {
        const safeId = sanitizeEntityId(id);
        if (!safeId) continue;

        const folderPath = path.join(studentsMediaDir, safeId);
        if (!isPathContained(folderPath, studentsMediaDir)) {
          recordSecurityEvent({
            eventType: 'PATH_TRAVERSAL_BLOCKED',
            severity: 'HIGH',
            details: { action: 'delete-orphaned-files', folderPath },
          });
          continue;
        }

        if (fs.existsSync(folderPath)) {
          const files = fs.readdirSync(folderPath);
          for (const file of files) {
            const filePath = path.join(folderPath, file);
            if (isPathContained(filePath, folderPath)) {
              fs.unlinkSync(filePath);
              deletedFilesCount++;
            }
          }
          fs.rmdirSync(folderPath);
          deletedFoldersCount++;
        }
      }

      recordSecurityEvent({
        eventType: 'ORPHAN_DELETE',
        severity: 'MEDIUM',
        details: { deletedFoldersCount, deletedFilesCount },
      });

      res.json({
        success: true,
        message: `Deleted ${deletedFoldersCount} folders and ${deletedFilesCount} files.`,
      });
    } catch (error: any) {
      console.error('Delete Error:', error);
      res.status(500).json({ success: false, message: 'Server error during deletion' });
    }
  }
);

// 4. File Upload API with Defense-in-Depth Validation (Requires media:upload permission)
app.post(
  '/api/upload-document',
  requireApiPermission('media:upload'),
  upload.single('file'),
  (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const type = (req.body.type || 'student').toLowerCase();
    const rawDocType = req.body.docType || 'Document';
    const rawEntityId = req.body.id || req.body.studentId || req.body.staffId || req.body.memberId || '';

    // Filename validation & extension check
    const filenameValidation = validateFilename(req.file.originalname);
    if (!filenameValidation.valid || !filenameValidation.sanitizedFilename) {
      recordSecurityEvent({
        eventType: 'MALICIOUS_UPLOAD_BLOCKED',
        severity: 'HIGH',
        details: { error: filenameValidation.error, originalname: req.file.originalname },
      });
      return res.status(400).json({ success: false, message: filenameValidation.error });
    }

    const ext = path.extname(filenameValidation.sanitizedFilename).toLowerCase();

    // MIME type allowlist check
    if (!validateMimeType(req.file.mimetype, ext)) {
      recordSecurityEvent({
        eventType: 'MALICIOUS_UPLOAD_BLOCKED',
        severity: 'HIGH',
        details: { error: 'MIME type mismatch or disallowed', mimetype: req.file.mimetype, ext },
      });
      return res.status(400).json({ success: false, message: 'MIME type does not match file extension or is not allowed.' });
    }

    // Magic bytes verification (file signature)
    if (!validateMagicBytes(req.file.buffer, ext)) {
      recordSecurityEvent({
        eventType: 'MALICIOUS_UPLOAD_BLOCKED',
        severity: 'HIGH',
        details: { error: 'Magic bytes mismatch (file spoofing detected)', ext },
      });
      return res.status(400).json({ success: false, message: 'File contents do not match the expected file signature.' });
    }

    // Malware heuristic scan
    const scanResult = scanForMaliciousPayloads(req.file.buffer);
    if (!scanResult.clean) {
      recordSecurityEvent({
        eventType: 'MALWARE_DETECTED',
        severity: 'CRITICAL',
        details: { reason: scanResult.reason },
      });
      return res.status(400).json({ success: false, message: 'Upload rejected: Security heuristic scan failed.' });
    }

    const safeDocType = sanitizeEntityId(rawDocType) || 'Doc';
    const safeEntityId = sanitizeEntityId(rawEntityId);

    let targetDir = studentsMediaDir;
    let folderCategory = 'Students';
    let safeFilename = '';

    if (type === 'institution') {
      targetDir = instMediaDir;
      folderCategory = 'Institution';
      safeFilename = `${safeDocType}${ext}`;
    } else {
      if (type === 'staff' || type === 'teacher') {
        targetDir = staffMediaDir;
        folderCategory = 'Staff';
      } else if (type === 'committee' || type === 'managing_committee') {
        targetDir = committeeMediaDir;
        folderCategory = 'Committee';
      } else {
        targetDir = studentsMediaDir;
        folderCategory = 'Students';
      }

      if (!safeEntityId) {
        return res.status(400).json({ success: false, message: 'Valid entity ID is required for non-institution uploads.' });
      }

      targetDir = path.join(targetDir, safeEntityId);
      safeFilename = `${safeEntityId}_${safeDocType}${ext}`;
    }

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const finalFilePath = path.join(targetDir, safeFilename);

    // Path containment assertion
    if (!isPathContained(finalFilePath, mediaDir)) {
      recordSecurityEvent({
        eventType: 'PATH_TRAVERSAL_BLOCKED',
        severity: 'CRITICAL',
        details: { finalFilePath, mediaDir },
      });
      return res.status(403).json({ success: false, message: 'Path traversal detected.' });
    }

    // Write file securely to disk
    fs.writeFileSync(finalFilePath, req.file.buffer);

    const relativeUrl = type === 'institution'
      ? `/Media/Institution/${safeFilename}`
      : `/Media/${folderCategory}/${safeEntityId}/${safeFilename}`;

    recordSecurityEvent({
      eventType: 'FILE_UPLOADED',
      severity: 'LOW',
      details: { relativeUrl, size: req.file.buffer.length },
    });

    res.json({
      success: true,
      message: 'File uploaded successfully',
      filepath: relativeUrl,
    });
  } catch (error: any) {
    console.error('Upload Error:', error);
    res.status(500).json({ success: false, message: 'Server error during upload' });
  }
});

// 5. Path-Contained Media Serving (Guarded against Traversal)
app.get('/Media/Institution/:filename', (req: Request, res: Response) => {
  const filename = req.params.filename;
  if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return res.status(403).json({ success: false, message: 'Invalid media path' });
  }

  const filePath = path.join(instMediaDir, filename);
  if (!isPathContained(filePath, instMediaDir) || !fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, message: 'Media file not found' });
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(filePath);
});

app.get('/Media/:category/:entityId/:filename', requireApiPermission('media:read'), (req: Request, res: Response) => {
  const { category, entityId, filename } = req.params;

  if (
    !category || !entityId || !filename ||
    category.includes('..') || entityId.includes('..') || filename.includes('..')
  ) {
    return res.status(403).json({ success: false, message: 'Invalid media path' });
  }

  const safeCategory = sanitizeEntityId(category);
  const safeEntityId = sanitizeEntityId(entityId);
  const safeFilename = path.basename(filename);

  const filePath = path.join(mediaDir, safeCategory, safeEntityId, safeFilename);
  if (!isPathContained(filePath, mediaDir) || !fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, message: 'Media file not found' });
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(filePath);
});

// 6. Vite / Static Frontend Handling
export async function setupFrontendMiddleware() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    viteServer = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(viteServer.middlewares);
  } else {
    const distPath = path.join(projectRoot, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
}

// 7. Deterministic Server Lifecycle Management
export async function startServer(port = PORT, host = '127.0.0.1'): Promise<any> {
  await setupFrontendMiddleware();

  return new Promise((resolve, reject) => {
    serverInstance = app.listen(port, host, () => {
      console.log(`[Biddalok Server] Running on http://${host}:${port}`);
      resolve(serverInstance);
    });

    serverInstance.on('error', (err: any) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`[Biddalok Server] Port ${port} is already in use by another process.`);
      } else {
        console.error('[Biddalok Server] Startup error:', err);
      }
      reject(err);
    });
  });
}

export async function stopServer(): Promise<void> {
  if (viteServer) {
    await viteServer.close();
    viteServer = null;
  }
  if (serverInstance) {
    await new Promise<void>((resolve) => {
      serverInstance.close(() => resolve());
    });
    serverInstance = null;
  }
}

// Graceful process termination hooks
process.on('SIGTERM', async () => {
  await stopServer();
  process.exit(0);
});

process.on('SIGINT', async () => {
  await stopServer();
  process.exit(0);
});

// Self-start if invoked directly
if (process.env.NODE_ENV !== 'test') {
  startServer().catch((err) => {
    console.error('Server failed to start:', err);
  });
}
