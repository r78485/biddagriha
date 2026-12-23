import path from 'path';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  validateFilename,
  validateMimeType,
  validateMagicBytes,
  scanForMaliciousPayloads,
  isPathContained,
  sanitizeEntityId,
} from '../security/uploadGuard';
import { validatePassword } from '../security/passwordPolicy';
import { isOriginTrusted } from '../security/serverSecurity';
import {
  encryptBackupPayload,
  decryptBackupPayload,
  validateBackupPassphrase,
} from '../security/backupCrypto';
import { useAuthStore } from '../store/useAuthStore';
import { SyncService } from '../services/SyncService';
import { requireEnrollmentAdminAuth } from '../server/routes/api';

const memoryStorage = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => {
      store[k] = String(v);
    },
    removeItem: (k: string) => {
      delete store[k];
    },
    clear: () => {
      store = {};
    },
  };
})();

describe('Phase 03 & Final Security Remediation Controls', () => {
  beforeEach(() => {
    memoryStorage.clear();
    (globalThis as any).localStorage = memoryStorage;
    if (typeof (globalThis as any).window !== 'undefined') {
      delete (globalThis as any).window.desktopApi;
    }
    useAuthStore.setState({
      _hasHydrated: true,
      isOnboarded: false,
      isAuthenticated: false,
      sessionToken: null,
      currentUser: null,
      activeRole: null,
      users: [],
    });
  });

  describe('uploadGuard: path containment', () => {
    const baseDir = path.resolve('Media/Students');

    it('allows files strictly inside the allowed parent directory', () => {
      const safeFile = path.join(baseDir, 'STD001', 'photo.png');
      expect(isPathContained(safeFile, baseDir)).toBe(true);
    });

    it('blocks parent directory traversal and sibling directory escape', () => {
      const parentEscape = path.resolve(baseDir, '..');
      const siblingEscape = path.resolve(baseDir, '..', 'Staff', 'secret.png');
      expect(isPathContained(parentEscape, baseDir)).toBe(false);
      expect(isPathContained(siblingEscape, baseDir)).toBe(false);
    });
  });

  describe('uploadGuard: filename, MIME, magic bytes, and payload heuristics', () => {
    it('rejects disallowed extensions and traversal filenames', () => {
      expect(validateFilename('shell.php').valid).toBe(false);
      expect(validateFilename('.hidden.png').valid).toBe(false);
      expect(validateFilename('photo.png').valid).toBe(true);
    });

    it('enforces MIME-to-extension matching', () => {
      expect(validateMimeType('image/png', '.png')).toBe(true);
      expect(validateMimeType('image/png', '.pdf')).toBe(false);
      expect(validateMimeType('text/html', '.html')).toBe(false);
    });

    it('validates real PNG, JPEG, PDF, and WebP magic bytes and rejects spoofed files', () => {
      const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
      const jpegBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
      const pdfBytes = Buffer.from('%PDF-1.7\n');
      const webpBytes = Buffer.from('RIFF\x24\x00\x00\x00WEBP');
      const spoofedBytes = Buffer.from('<script>alert(1)</script>');

      expect(validateMagicBytes(pngBytes, '.png')).toBe(true);
      expect(validateMagicBytes(jpegBytes, '.jpg')).toBe(true);
      expect(validateMagicBytes(pdfBytes, '.pdf')).toBe(true);
      expect(validateMagicBytes(webpBytes, '.webp')).toBe(true);
      expect(validateMagicBytes(spoofedBytes, '.png')).toBe(false);
      expect(validateMagicBytes(pngBytes, '.pdf')).toBe(false);
    });

    it('detects embedded script or PHP payloads', () => {
      const cleanPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02]);
      const polyglotPng = Buffer.concat([cleanPng, Buffer.from('<script>alert(1)</script>')]);

      expect(scanForMaliciousPayloads(cleanPng).clean).toBe(true);
      expect(scanForMaliciousPayloads(polyglotPng).clean).toBe(false);
    });

    it('sanitizes entity IDs to prevent path injection', () => {
      expect(sanitizeEntityId('../../etc/passwd')).toBe('etcpasswd');
      expect(sanitizeEntityId('STD_2026-001')).toBe('STD_2026-001');
    });
  });

  describe('useAuthStore: PBKDF2 hashing, legacy migration, and zero fallback credentials', () => {
    it('stores salted PBKDF2-SHA-256 hash on onboarding instead of Base64', async () => {
      await useAuthStore.getState().setOnboarded('inst_admin', 'Padma-Meghna-2026!');
      const raw = JSON.parse(memoryStorage.getItem('localAdminAuth') || '{}');

      expect(raw.username).toBe('inst_admin');
      expect(raw.salt).toBeTruthy();
      expect(raw.passHash).toMatch(/^pbkdf2:100000:[a-f0-9]{64}$/);
      expect(raw.passHash).not.toBe(btoa('Padma-Meghna-2026!'));
    });

    it('rejects hardcoded legacy fallback credentials when not configured', async () => {
      expect(await useAuthStore.getState().login('admin', 'admin123')).toBe(false);
      expect(await useAuthStore.getState().login('106103', 'Admin123456!')).toBe(false);
    });

    it('transparently migrates legacy Base64 localAdminAuth to PBKDF2-SHA-256 on login', async () => {
      memoryStorage.setItem(
        'localAdminAuth',
        JSON.stringify({ username: 'legacy_admin', passHash: btoa('OldSchoolPass123!') })
      );

      const ok = await useAuthStore.getState().login('legacy_admin', 'OldSchoolPass123!');
      expect(ok).toBe(true);

      const upgraded = JSON.parse(memoryStorage.getItem('localAdminAuth') || '{}');
      expect(upgraded.salt).toBeTruthy();
      expect(upgraded.passHash).toMatch(/^pbkdf2:100000:[a-f0-9]{64}$/);
    });

    it('requires current password verification and enforces policy in changePassword', async () => {
      await useAuthStore.getState().setOnboarded('inst_admin', 'Padma-Meghna-2026!');

      const wrongCur = await useAuthStore.getState().changePassword!('WrongCurrentPass1!', 'Jamuna-Surma-2026!');
      expect(wrongCur.success).toBe(false);

      const weakNew = await useAuthStore.getState().changePassword!('Padma-Meghna-2026!', 'admin123');
      expect(weakNew.success).toBe(false);

      const validChange = await useAuthStore.getState().changePassword!('Padma-Meghna-2026!', 'Jamuna-Surma-2026!');
      expect(validChange.success).toBe(true);

      await useAuthStore.getState().logout();
      expect(await useAuthStore.getState().login('inst_admin', 'Padma-Meghna-2026!')).toBe(false);
      expect(await useAuthStore.getState().login('inst_admin', 'Jamuna-Surma-2026!')).toBe(true);
    });
  });

  describe('backupCrypto: mandatory user encryption credentials', () => {
    const sampleManifest: any = {
      manifestVersion: 1,
      appVersion: '1.1.0',
      schemaVersion: 5,
      createdAtUTC: new Date().toISOString(),
      institutionIdentifier: '000000',
      institutionName: 'Synthetic Test School',
      tableCounts: { students: 1 },
      totalRecords: 1,
      snapshotMarker: { snapshotId: 'snap1', timestampUTC: new Date().toISOString(), isConsistent: true },
      featureFlags: { hasFinance: false, hasFollowup: false, hasTestimonials: false, hasAuthUsers: false },
    };
    const samplePayload: any = { students: [{ id: 's1', name: 'Synthetic Student' }] };

    it('rejects empty, short, or static default backup passphrases on export', async () => {
      expect(validateBackupPassphrase('').valid).toBe(false);
      expect(validateBackupPassphrase('short').valid).toBe(false);
      expect(validateBackupPassphrase('BIDDALOK-ERP-CANONICAL-2026-SYSTEM-KEY').valid).toBe(false);

      await expect(encryptBackupPayload(samplePayload, sampleManifest, '')).rejects.toThrow(/BACKUP_PASSPHRASE_REQUIRED/);
    });

    it('encrypts with AES-256-GCM and requires the passphrase to decrypt', async () => {
      const { serialized } = await encryptBackupPayload(samplePayload, sampleManifest, 'Strong-School-Backup-2026!');
      await expect(decryptBackupPayload(serialized, '')).rejects.toThrow(/BACKUP_PASSPHRASE_REQUIRED/);

      const decrypted = await decryptBackupPayload(serialized, 'Strong-School-Backup-2026!');
      expect(decrypted.isLegacy).toBe(false);
      expect(decrypted.payload.students[0].id).toBe('s1');
    });
  });

  describe('SyncService & PostgreSQL server security gates', () => {
    it('keeps unfinished cloud synchronization disabled by default without calling fetch', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      expect(SyncService.isEnabled()).toBe(false);
      const res = await SyncService.triggerSync();
      expect(res.skipped).toBe(true);
      expect(fetchSpy).not.toHaveBeenCalled();
      fetchSpy.mockRestore();
    });

    it('blocks /api/pg/enroll unless BIDDALOK_ENROLL_ADMIN_TOKEN is configured and matched', () => {
      const prev = process.env.BIDDALOK_ENROLL_ADMIN_TOKEN;
      delete process.env.BIDDALOK_ENROLL_ADMIN_TOKEN;

      const makeRes = () => {
        const res: any = { statusCode: 200, body: null };
        res.status = (code: number) => {
          res.statusCode = code;
          return res;
        };
        res.json = (payload: any) => {
          res.body = payload;
          return res;
        };
        return res;
      };

      const next1 = vi.fn();
      const res1 = makeRes();
      requireEnrollmentAdminAuth({ headers: {} } as any, res1, next1);
      expect(res1.statusCode).toBe(503);
      expect(next1).not.toHaveBeenCalled();

      process.env.BIDDALOK_ENROLL_ADMIN_TOKEN = 'test-admin-provisioning-secret-token-32ch';
      const next2 = vi.fn();
      const res2 = makeRes();
      requireEnrollmentAdminAuth({ headers: { 'x-biddalok-admin-token': 'wrong-token' } } as any, res2, next2);
      expect(res2.statusCode).toBe(401);
      expect(next2).not.toHaveBeenCalled();

      const next3 = vi.fn();
      const res3 = makeRes();
      requireEnrollmentAdminAuth(
        { headers: { 'x-biddalok-admin-token': 'test-admin-provisioning-secret-token-32ch' } } as any,
        res3,
        next3
      );
      expect(next3).toHaveBeenCalledTimes(1);

      if (prev === undefined) delete process.env.BIDDALOK_ENROLL_ADMIN_TOKEN;
      else process.env.BIDDALOK_ENROLL_ADMIN_TOKEN = prev;
    });
  });

  describe('passwordPolicy & serverSecurity', () => {
    it('rejects weak/banned passwords and accepts strong passphrases', () => {
      expect(validatePassword('admin123').valid).toBe(false);
      expect(validatePassword('short').valid).toBe(false);
      expect(validatePassword('Padma-Meghna-Shikkha-2026').valid).toBe(true);
    });

    it('accepts only explicitly trusted origins', () => {
      expect(isOriginTrusted('http://localhost:3000')).toBe(true);
      expect(isOriginTrusted('http://127.0.0.1:3000')).toBe(true);
      expect(isOriginTrusted('https://evil.example.com')).toBe(false);
    });
  });
});