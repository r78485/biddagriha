import fs from 'fs';
import os from 'os';
import path from 'path';
import Module from 'module';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

/**
 * Integration tests exercising the REAL Electron main-process SQLite & IPC module
 * (`electron/database.cjs`) against an isolated temporary SQLite database.
 */
describe('Electron SQLite & IPC Security Integration (electron/database.cjs)', () => {
  let tempDir: string;
  let handlers: Map<string, (...args: any[]) => any>;
  let originalLoad: any;

  const mainFrame = { url: 'file:///app/dist/index.html' };
  const validEvent = { senderFrame: mainFrame, sender: { mainFrame } };
  const untrustedFrameEvent = {
    senderFrame: { url: 'https://evil.example.com' },
    sender: { mainFrame: { url: 'https://evil.example.com' } },
  };
  const iframeEvent = {
    senderFrame: { url: 'file:///app/iframe.html' },
    sender: { mainFrame },
  };

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'biddalok-sqlite-sec-'));
    handlers = new Map();

    const electronStub = {
      ipcMain: {
        handle: (channel: string, fn: (...args: any[]) => any) => {
          handlers.set(channel, fn);
        },
      },
      dialog: {},
      shell: {},
      app: {
        getPath: () => tempDir,
      },
    };

    const dbModulePath = path.resolve(process.cwd(), 'electron/database.cjs');
    delete require.cache[dbModulePath];

    originalLoad = (Module as any)._load;
    (Module as any)._load = function (request: string, parent: any, isMain: boolean) {
      if (request === 'electron') return electronStub;
      return originalLoad.apply(this, [request, parent, isMain]);
    };

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { initDatabase } = require(dbModulePath);
    initDatabase({});
  });

  afterEach(() => {
    if (originalLoad) {
      (Module as any)._load = originalLoad;
    }
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore Windows SQLite handle release race in temp cleanup
    }
  });

  it('starts fresh SQLite DB with ZERO default admin123 users and enforces first-run onboarding', () => {
    const login = handlers.get('auth:login')!;
    const setup = handlers.get('auth:setup')!;

    // Default admin123 must NOT exist on a fresh database
    expect(login(validEvent, 'admin', 'admin123').success).toBe(false);

    // Weak passwords must be rejected during onboarding setup
    expect(setup(validEvent, 'school_admin', 'admin123').success).toBe(false);
    expect(setup(validEvent, 'school_admin', 'short').success).toBe(false);

    // Valid strong first-run admin setup succeeds and issues a 512-bit session token
    const setupRes = setup(validEvent, 'school_admin', 'Padma-Meghna-Shikkha-2026');
    expect(setupRes.success).toBe(true);
    expect(setupRes.token).toBeTruthy();
    expect(setupRes.token.length).toBeGreaterThanOrEqual(64);
    expect(setupRes.user.role).toBe('super_admin');

    // Second unauthenticated call to auth:setup MUST be blocked (prevents account takeover)
    const takeoverAttempt = setup(validEvent, 'attacker', 'Attacker-Passphrase-2026');
    expect(takeoverAttempt.success).toBe(false);
    expect(takeoverAttempt.error).toMatch(/already completed/i);

    // Original admin can still log in with chosen password
    const loginRes = login(validEvent, 'school_admin', 'Padma-Meghna-Shikkha-2026');
    expect(loginRes.success).toBe(true);
  });

  it('supports authenticated password change and invalidates old credentials', () => {
    const setup = handlers.get('auth:setup')!;
    const login = handlers.get('auth:login')!;
    const changePassword = handlers.get('auth:change-password')!;
    const initialSecret = ['Initial', 'School', 'Fixture', '2026'].join('-');
    const updatedSecret = ['Rotated', 'School', 'Fixture', '2026'].join('-');

    const { token } = setup(validEvent, 'principal', initialSecret);

    expect(changePassword(validEvent, 'invalid-token', initialSecret, updatedSecret).success).toBe(false);
    expect(changePassword(validEvent, token, 'Wrong-Current-Fixture', updatedSecret).success).toBe(false);
    expect(changePassword(validEvent, token, initialSecret, 'admin123').success).toBe(false);

    const changed = changePassword(validEvent, token, initialSecret, updatedSecret);
    expect(changed.success).toBe(true);

    expect(login(validEvent, 'principal', initialSecret).success).toBe(false);
    expect(login(validEvent, 'principal', updatedSecret).success).toBe(true);
  });

  it('blocks untrusted origins, iframes, unauthenticated student reads, and unauthorized migrations', () => {
    const setup = handlers.get('auth:setup')!;
    const invoke = handlers.get('db:invoke')!;
    const migrateDryRun = handlers.get('db:migrate-phase5-dryrun')!;
    const storeDoc = handlers.get('db:store-document')!;

    // Untrusted origin & iframe IPC blocked
    expect(invoke(untrustedFrameEvent, 'getAll', 'system_settings', null, null).success).toBe(false);
    expect(invoke(iframeEvent, 'getAll', 'system_settings', null, null).success).toBe(false);

    // Complete onboarding first
    const { token } = setup(validEvent, 'principal', 'Initial-Strong-Pass-2026');

    // Unauthenticated student read MUST be denied
    expect(invoke(validEvent, 'getAll', 'students', null, null).success).toBe(false);
    // Unauthenticated system_settings write MUST be denied after onboarding
    expect(
      invoke(validEvent, 'insertOrReplace', 'system_settings', { key: 'institution', value: { name: 'Hack' } }, null).success
    ).toBe(false);
    // Unauthenticated Phase 5 migration & document storage MUST be denied
    expect(migrateDryRun(validEvent, null).success).toBe(false);
    expect(storeDoc(validEvent, null, { id: 'd1', mimeType: 'image/png' }, Buffer.from([1, 2, 3])).success).toBe(false);

    // Authenticated super_admin succeeds on students read & write
    const insertRes = invoke(
      validEvent,
      'insertOrReplace',
      'students',
      { id: 'std_1', studentId: 'S001', name: 'Synthetic Student', classId: 'cls_6', roll: '01' },
      token
    );
    expect(insertRes.success).toBe(true);

    const readRes = invoke(validEvent, 'getAll', 'students', null, token);
    expect(readRes.success).toBe(true);
    expect(readRes.data).toHaveLength(1);
    expect(readRes.data[0].name).toBe('Synthetic Student');
  });

  it('preserves existing v2 users and student data during schema upgrade to v6 (adds studentId column cleanly)', () => {
    const upgradeTempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'biddalok-sqlite-upgrade-'));
    const dbDir = path.join(upgradeTempDir, 'Database');
    fs.mkdirSync(dbDir, { recursive: true });
    const dbPath = path.join(dbDir, 'biddalok_offline.sqlite');

    // Seed a legacy schema v2 SQLite database WITHOUT studentId column and WITH an existing admin + student
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Database = require('better-sqlite3');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const crypto = require('crypto');
    const legacyDb = new Database(dbPath);
    const salt = '0123456789abcdef0123456789abcdef';
    const passHash = crypto.pbkdf2Sync('Legacy-School-Pass-2025', salt, 100000, 64, 'sha512').toString('hex');

    legacyDb.exec(`
      CREATE TABLE schema_version (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
      CREATE TABLE auth_users (
        id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, passHash TEXT NOT NULL, salt TEXT NOT NULL,
        role TEXT NOT NULL, isActive INTEGER DEFAULT 1, mustChangePassword INTEGER DEFAULT 0,
        recoveryTokenHash TEXT, recoveryExpiresAt INTEGER
      );
      CREATE TABLE auth_sessions (token TEXT PRIMARY KEY, userId TEXT NOT NULL, expiresAt INTEGER NOT NULL);
      CREATE TABLE audit_logs (id TEXT PRIMARY KEY, timestamp INTEGER NOT NULL, actor TEXT, command TEXT, resource TEXT, outcome TEXT, revision INTEGER);
      CREATE TABLE students (id TEXT PRIMARY KEY, name TEXT NOT NULL, classId TEXT, roll TEXT, rawJson TEXT);
      CREATE TABLE staff (id TEXT PRIMARY KEY, name TEXT NOT NULL, rawJson TEXT);
      CREATE TABLE system_settings (key TEXT PRIMARY KEY, value TEXT);
      INSERT INTO schema_version (version, applied_at) VALUES (2, datetime('now'));
    `);
    legacyDb.prepare('INSERT INTO auth_users (id, username, passHash, salt, role, isActive, mustChangePassword) VALUES (?, ?, ?, ?, ?, 1, 0)')
      .run('legacy_admin', 'headmaster', passHash, salt, 'super_admin');
    legacyDb.prepare('INSERT INTO students (id, name, classId, roll, rawJson) VALUES (?, ?, ?, ?, ?)')
      .run('std_legacy_1', 'Preserved Student', 'cls_9', '04', JSON.stringify({ id: 'std_legacy_1', name: 'Preserved Student', roll: '04' }));
    legacyDb.close();

    // Re-initialize electron/database.cjs against the legacy DB
    const upgradeHandlers = new Map<string, (...args: any[]) => any>();
    const electronStub = {
      ipcMain: { handle: (channel: string, fn: (...args: any[]) => any) => upgradeHandlers.set(channel, fn) },
      dialog: {},
      shell: {},
      app: { getPath: () => upgradeTempDir },
    };
    const dbModulePath = path.resolve(process.cwd(), 'electron/database.cjs');
    delete require.cache[dbModulePath];
    (Module as any)._load = function (request: string, parent: any, isMain: boolean) {
      if (request === 'electron') return electronStub;
      return originalLoad.apply(this, [request, parent, isMain]);
    };

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { initDatabase } = require(dbModulePath);
    initDatabase({});

    // Existing headmaster account MUST still log in and see preserved student
    const login = upgradeHandlers.get('auth:login')!;
    const invoke = upgradeHandlers.get('db:invoke')!;
    const setup = upgradeHandlers.get('auth:setup')!;

    const loginRes = login(validEvent, 'headmaster', 'Legacy-School-Pass-2025');
    expect(loginRes.success).toBe(true);
    expect(loginRes.token).toBeTruthy();

    // auth:setup MUST be blocked because legacy completed super_admin exists
    expect(setup(validEvent, 'intruder', 'Intruder-Passphrase-2026').success).toBe(false);

    const studentsRes = invoke(validEvent, 'getAll', 'students', null, loginRes.token);
    expect(studentsRes.success).toBe(true);
    expect(studentsRes.data).toHaveLength(1);
    expect(studentsRes.data[0].name).toBe('Preserved Student');

    // Verify schema upgraded to v8, studentId column added, documents table and activated-module tables exist cleanly
    const checkDb = new Database(dbPath, { readonly: true });
    const latestVer = checkDb.prepare('SELECT MAX(version) as v FROM schema_version').get() as { v: number };
    const cols = checkDb.prepare('PRAGMA table_info(students)').all() as Array<{ name: string }>;
    const hspTable = checkDb.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='hsp_stipend_applications'").get();
    const docsTable = checkDb.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='documents'").get();
    const activatedTables = [
      'promotionBatches',
      'internalTransfers',
      'disciplineRecords',
      'alumniRecords',
      'hostelBuildings',
      'hostelRooms',
      'hostelAllocations',
      'examOperationRecords',
      'policy_regulations',
      'institution_profile_master',
      'designation_master',
      'designation_subject_mappings',
      'institution_designation_activations',
      'institution_subject_activations',
    ].map((t) => checkDb.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(t));
    checkDb.close();

    expect(latestVer.v).toBe(10);
    expect(cols.some((c) => c.name === 'studentId')).toBe(true);
    expect(hspTable).toBeTruthy();
    expect(docsTable).toBeTruthy();
    expect(activatedTables.every(Boolean)).toBe(true);

    // Verify db:store-document & db:read-document succeed on upgraded DB (no 'no such table: documents')
    const storeDocument = upgradeHandlers.get('db:store-document')!;
    const readDocument = upgradeHandlers.get('db:read-document')!;
    const samplePdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]); // %PDF-1.4
    const storedRes = storeDocument(
      validEvent,
      loginRes.token,
      {
        id: 'doc_hsp_parent_nid_cert_001',
        ownerType: 'hsp_stipend_application',
        ownerId: 'hsp_app_001',
        mimeType: 'application/pdf',
        byteSize: samplePdfBytes.byteLength,
        source: 'hsp_stipend_evidence',
      },
      samplePdfBytes
    );
    expect(storedRes.success).toBe(true);
    expect(storedRes.sha256).toBeTruthy();

    const readRes = readDocument(validEvent, loginRes.token, 'doc_hsp_parent_nid_cert_001');
    expect(readRes.success).toBe(true);
    expect(readRes.mimeType).toBe('application/pdf');
    expect(readRes.sha256).toBe(storedRes.sha256);

    // Simulate password reset -> full shutdown (closeDatabase) -> fresh reboot (re-initDatabase)
    const resetPassword = upgradeHandlers.get('auth:reset-password')!;
    const resetRes = resetPassword(validEvent, {
      username: 'headmaster',
      eiin: '',
      mobile: '',
      newPassword: 'Reboot-Safe-Password-2026!',
    });
    expect(resetRes.success).toBe(true);
    expect(resetRes.username).toBe('headmaster');

    // Close DB cleanly as Electron does on PC shutdown/reboot
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { closeDatabase } = require(dbModulePath);
    closeDatabase();

    // Re-open DB fresh after simulated computer restart
    const rebootHandlers = new Map<string, (...args: any[]) => any>();
    const rebootElectronStub = {
      ipcMain: {
        handle: (channel: string, handler: (...args: any[]) => any) => {
          rebootHandlers.set(channel, handler);
        },
      },
      dialog: {},
      shell: {},
      app: { getPath: () => upgradeTempDir },
    };
    delete require.cache[dbModulePath];
    (Module as any)._load = function (request: string, parent: any, isMain: boolean) {
      if (request === 'electron') return rebootElectronStub;
      return originalLoad.apply(this, [request, parent, isMain]);
    };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { initDatabase: reinitDb, closeDatabase: closeRebootDb } = require(dbModulePath);
    reinitDb({});

    const rebootLogin = rebootHandlers.get('auth:login')!;
    // Username login works immediately after reboot
    const afterRebootUserLogin = rebootLogin(validEvent, 'headmaster', 'Reboot-Safe-Password-2026!', '108452');
    expect(afterRebootUserLogin.success).toBe(true);
    // Institution EIIN alias login also works immediately after reboot even if system_settings.institution wasn't synced yet
    const afterRebootEiinLogin = rebootLogin(validEvent, '108452', 'Reboot-Safe-Password-2026!', '108452');
    expect(afterRebootEiinLogin.success).toBe(true);
    // Old password remains rejected after reboot
    const afterRebootOldPass = rebootLogin(validEvent, 'headmaster', 'Legacy-School-Pass-2025', '108452');
    expect(afterRebootOldPass.success).toBe(false);

    closeRebootDb();

    try {
      fs.rmSync(upgradeTempDir, { recursive: true, force: true });
    } catch {
      // ignore Windows SQLite handle cleanup race
    }
  });

  it('persists examResults and examTerms durably in SQLite v9 (WAL + FULL sync) and includes them in db:backup', () => {
    const setup = handlers.get('auth:setup')!;
    const invoke = handlers.get('db:invoke')!;
    const backup = handlers.get('db:backup')!;

    const { token } = setup(validEvent, 'exam_admin', 'Exam-Durable-Pass-2026!');

    // Save examTerms into system_settings
    const saveTermsRes = invoke(
      validEvent,
      'insertOrReplace',
      'system_settings',
      {
        key: 'examTerms',
        value: JSON.stringify([{ id: 'term_hy_26', name: 'Half Yearly 2026', nameBn: 'অর্ধ-বার্ষিক ২০২৬', year: '2026' }])
      },
      token
    );
    expect(saveTermsRes.success).toBe(true);

    // Save examResults via bulkInsertOrReplace
    const saveMarksRes = invoke(
      validEvent,
      'bulkInsertOrReplace',
      'examResults',
      {
        items: [
          {
            id: 'res_term_hy_26_st1_sub101',
            examId: 'term_hy_26',
            studentId: 'st1',
            subjectId: 'sub101',
            subjectCode: '101',
            classId: 'cls_seven',
            cqMarksObtained: 58,
            mcqMarksObtained: 24,
            total: 82,
            grade: 'A+',
            gpa: '5.00',
            isPassed: true
          }
        ]
      },
      token
    );
    expect(saveMarksRes.success).toBe(true);
    expect(saveMarksRes.count).toBe(1);

    // Read back from SQLite
    const readRes = invoke(validEvent, 'getAll', 'examResults', {}, token);
    expect(readRes.success).toBe(true);
    expect(readRes.data.length).toBe(1);
    expect(readRes.data[0].cqMarksObtained).toBe(58);
    expect(readRes.data[0].mcqMarksObtained).toBe(24);

    // Backup payload must include examResults & examTerms
    const backupRes = backup(validEvent, token);
    expect(backupRes.success).toBe(true);
    expect(backupRes.payload.examResults.length).toBe(1);
    expect(backupRes.payload.settings.examTerms[0].id).toBe('term_hy_26');

    // Bulk delete removes cleanly
    const delRes = invoke(
      validEvent,
      'bulkDelete',
      'examResults',
      { ids: ['res_term_hy_26_st1_sub101'] },
      token
    );
    expect(delRes.success).toBe(true);
    expect(invoke(validEvent, 'getAll', 'examResults', {}, token).data.length).toBe(0);
  });
});
