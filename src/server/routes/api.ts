import { Router, Request, Response, NextFunction } from 'express';
import { query, transaction } from '../db';
import crypto from 'crypto';
import { APP_VERSION } from '../../version';

const router = Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_SYNC_BATCH_SIZE = 200;
const MAX_QUERY_LIMIT = 200;

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Middleware: Authenticate provisioning administrator for tenant enrollment.
 * Requires BIDDALOK_ENROLL_ADMIN_TOKEN to be explicitly configured on the server.
 */
export function requireEnrollmentAdminAuth(req: Request, res: Response, next: NextFunction) {
  const configuredToken = (process.env.BIDDALOK_ENROLL_ADMIN_TOKEN || '').trim();
  if (!configuredToken || configuredToken.length < 24) {
    res.status(503).json({
      error: 'Institution enrollment is disabled until BIDDALOK_ENROLL_ADMIN_TOKEN (>= 24 chars) is configured on the server.',
    });
    return;
  }

  const suppliedToken = String(req.headers['x-biddalok-admin-token'] || '').trim();
  if (!suppliedToken || !timingSafeStringEqual(suppliedToken, configuredToken)) {
    res.status(401).json({ error: 'Unauthorized: Valid administrator enrollment token required.' });
    return;
  }

  next();
}

/**
 * Middleware: Authenticate enrolled device/institution via SHA-256 hashed Bearer device key.
 */
async function requireInstitutionAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || token.length < 32) {
    res.status(401).json({ error: 'Missing or invalid authorization token' });
    return;
  }

  try {
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    const { rows } = await query(
      'SELECT institution_id, is_revoked FROM auth_devices WHERE device_key_hash = $1',
      [hash]
    );

    if (rows.length === 0 || rows[0].is_revoked) {
      res.status(401).json({ error: 'Invalid or revoked device token' });
      return;
    }

    (req as any).institutionId = rows[0].institution_id;
    next();
  } catch {
    res.status(500).json({ error: 'Auth failed' });
  }
}

// Health & Readiness (Redacted logs)
router.get('/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    res.json({
      status: 'ok',
      version: APP_VERSION,
      api_compatibility: ['v1'],
      migration_readiness: true,
    });
  } catch {
    console.error('[HealthCheck] Database connection failed');
    res.status(503).json({ status: 'error', error: 'Service Unavailable' });
  }
});

// Enroll an institution/device (Protected by server-side provisioning admin token)
router.post('/enroll', requireEnrollmentAdminAuth, async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const eiin = typeof req.body?.eiin === 'string' ? req.body.eiin.trim() : null;

  if (!name || name.length > 255) {
    res.status(400).json({ error: 'Valid institution name (1-255 chars) required' });
    return;
  }
  if (eiin && (eiin.length > 50 || !/^[a-zA-Z0-9_-]+$/.test(eiin))) {
    res.status(400).json({ error: 'Invalid EIIN format' });
    return;
  }

  try {
    await transaction(async (client) => {
      const instId = crypto.randomUUID();
      await client.query('INSERT INTO institutions (id, name, eiin) VALUES ($1, $2, $3)', [instId, name, eiin]);

      const rawToken = crypto.randomBytes(32).toString('hex');
      const hash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const deviceId = crypto.randomUUID();

      await client.query(
        'INSERT INTO auth_devices (id, institution_id, device_key_hash) VALUES ($1, $2, $3)',
        [deviceId, instId, hash]
      );

      res.status(201).json({ success: true, institutionId: instId, deviceToken: rawToken });
    });
  } catch {
    res.status(500).json({ error: 'Enrollment failed' });
  }
});

// Authenticated domain sync with strict input validation and tenant isolation
router.post('/sync/:domain', requireInstitutionAuth, async (req, res) => {
  const institutionId = (req as any).institutionId;
  const domain = req.params.domain;
  const { operations } = req.body || {};

  if (domain !== 'students') {
    res.status(400).json({ error: 'Unsupported domain for PostgreSQL sync (currently limited to students).' });
    return;
  }

  if (!Array.isArray(operations) || operations.length === 0 || operations.length > MAX_SYNC_BATCH_SIZE) {
    res.status(400).json({ error: `operations must be a non-empty array of at most ${MAX_SYNC_BATCH_SIZE} items.` });
    return;
  }

  for (const op of operations) {
    if (!op || !['upsert', 'delete'].includes(op.action) || !op.data || typeof op.data !== 'object') {
      res.status(400).json({ error: 'Malformed sync operation entry.' });
      return;
    }
    if (typeof op.data.id !== 'string' || !UUID_REGEX.test(op.data.id)) {
      res.status(400).json({ error: 'Each sync operation requires a valid UUID data.id.' });
      return;
    }
  }

  try {
    await transaction(async (client) => {
      for (const op of operations) {
        if (op.action === 'upsert') {
          const id = op.data.id;
          const classId = typeof op.data.classId === 'string' && UUID_REGEX.test(op.data.classId) ? op.data.classId : null;
          await client.query(
            `
              INSERT INTO students (id, institution_id, class_id, student_id, name, name_bn, raw_json)
              VALUES ($1, $2, $3, $4, $5, $6, $7)
              ON CONFLICT (id) DO UPDATE SET
                class_id = EXCLUDED.class_id,
                name = EXCLUDED.name,
                name_bn = EXCLUDED.name_bn,
                raw_json = EXCLUDED.raw_json,
                updated_at = CURRENT_TIMESTAMP
              WHERE students.institution_id = $2
            `,
            [
              id,
              institutionId,
              classId,
              String(op.data.studentId || '').slice(0, 100),
              String(op.data.name || '').slice(0, 255),
              op.data.nameBn ? String(op.data.nameBn).slice(0, 255) : null,
              op.data,
            ]
          );
        } else if (op.action === 'delete') {
          await client.query('DELETE FROM students WHERE id = $1 AND institution_id = $2', [
            op.data.id,
            institutionId,
          ]);
        }
      }
    });
    res.json({ success: true, syncedAt: new Date().toISOString() });
  } catch (err: any) {
    console.error('[Sync Error] Domain:', domain, 'Msg:', err.message);
    res.status(500).json({ error: 'Sync failed: foreign key or validation error' });
  }
});

router.get('/query/:domain', requireInstitutionAuth, async (req, res) => {
  const institutionId = (req as any).institutionId;
  const domain = req.params.domain;
  const parsedLimit = parseInt(String(req.query.limit || '50'), 10);
  const parsedOffset = parseInt(String(req.query.offset || '0'), 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), MAX_QUERY_LIMIT) : 50;
  const offset = Number.isFinite(parsedOffset) ? Math.max(parsedOffset, 0) : 0;

  if (domain === 'students') {
    const { rows } = await query(
      'SELECT raw_json FROM students WHERE institution_id = $1 ORDER BY updated_at DESC LIMIT $2 OFFSET $3',
      [institutionId, limit, offset]
    );
    res.json({ data: rows.map((r) => r.raw_json), limit, offset });
    return;
  }
  res.status(400).json({ error: 'Unsupported domain' });
});

// Private document streaming is not implemented in the PG proxy layer yet
router.get('/media/private/:documentId', requireInstitutionAuth, async (req, res) => {
  const docId = req.params.documentId;
  if (!UUID_REGEX.test(docId)) {
    res.status(400).json({ error: 'Invalid document identifier' });
    return;
  }
  res.status(501).json({ error: 'Private blob streaming is not implemented in the PostgreSQL sync proxy.' });
});

// Unauthenticated certificate verification endpoint (returns ONLY public verification metadata)
router.get('/verify/certificate/:token', async (req, res) => {
  const token = String(req.params.token || '').trim();
  if (!token || token.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(token)) {
    res.status(400).json({ status: 'invalid-token' });
    return;
  }
  try {
    const { rows } = await query(
      'SELECT is_revoked, raw_json FROM issued_testimonials WHERE serial_no = $1',
      [token]
    );
    if (rows.length === 0) {
      res.status(404).json({ status: 'not-found' });
      return;
    }

    if (rows[0].is_revoked) {
      res.status(403).json({ status: 'revoked' });
      return;
    }

    const fullData = rows[0].raw_json || {};
    res.json({
      status: 'issued',
      data: {
        studentName: fullData.studentName,
        passingYear: fullData.passingYear,
        examName: fullData.examName,
        issueDate: fullData.issueDate,
      },
    });
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Expose only deliberately published notices
router.get('/public/notices/:institutionId', async (req, res) => {
  const instId = req.params.institutionId;
  if (!UUID_REGEX.test(instId)) {
    res.status(400).json({ error: 'Invalid institution identifier' });
    return;
  }
  try {
    const { rows } = await query(
      "SELECT raw_json FROM documents WHERE institution_id = $1 AND is_published = true AND owner_type = 'notice' ORDER BY created_at DESC LIMIT 50",
      [instId]
    );
    res.json({ success: true, data: rows.map((r) => r.raw_json) });
  } catch {
    res.status(500).json({ error: 'Failed to fetch public notices' });
  }
});

// Revoke current device token
router.post('/auth/revoke', requireInstitutionAuth, async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  await query('UPDATE auth_devices SET is_revoked = true WHERE device_key_hash = $1', [hash]);
  res.json({ success: true });
});

export default router;
