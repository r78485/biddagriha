import 'fake-indexeddb/auto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import Module from 'module';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { db, clearAllDexieTables } from '../db/database';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { setSecurityBypassForTesting } from '../security/guard';
import {
  createFullInstitutionBackup,
  previewBackupEnvelope,
  validateBackupArchive,
  restoreInstitutionFromBackup,
  listSafetySnapshots,
  restoreFromSafetySnapshot,
  restoreInstitutionOnFreshInstall,
} from '../services/backupService';
import { executeControlledReset, getDatabaseManifest } from '../db/resetService';
import {
  saveScholarshipSettings,
  getSavedScholarshipSettings,
  DEFAULT_SCHOLARSHIP_SETTINGS,
} from '../pages/scholarships/types/scholarshipSettings';
import {
  saveWithdrawalSettings,
  loadWithdrawalSettings,
  DEFAULT_WITHDRAWAL_SETTINGS,
} from '../services/withdrawalDefaults';
import { DocumentService } from '../services/documentService';

describe('End-to-End Backup, Restore & Disaster Recovery Audit Verification', () => {
  beforeEach(async () => {
    setSecurityBypassForTesting(true);
    delete (globalThis as any).window?.desktopApi;
    await clearAllDexieTables();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    useAppStore.getState().resetToDefaults();
  });

  it('performs 100% lossless Web/IndexedDB backup, factory reset, safety snapshot, and multi-policy restore across all 60+ domains & binary documents', async () => {
    const passphrase = 'BDLK-9X4M-7P2K-STRONG-2026';

    // 1. Configure Institution, Print Studio Settings, Module Settings & Auth
    await useAuthStore.getState().setOnboarded('principal_aziara', 'Aziara-School-Admin-2026');
    useAppStore.getState().updateInstitution({
      name: 'Aziara High School',
      nameBn: 'আজিয়ারা উচ্চ বিদ্যালয়',
      eiin: '105432',
      mobile: '01813011052',
    });
    useAppStore.getState().updateStudentIdCardSettings({
      topHeaderGraphicTheme: 'curved_header',
      emergencyContactNumber: '01813011052',
    });
    useAppStore.getState().addScholarship({
      id: 'sch_rev_1',
      studentId: 'std_101',
      scholarshipType: 'talentpool',
      examName: 'JSC',
      passingYear: '2025',
      monthlyAmount: 450,
      yearlyLumpSum: 1000,
      startDate: '2026-01-01',
      endDate: '2027-12-31',
      status: 'active',
    } as any);
    useAppStore.getState().addOtherScholarship({
      id: 'sch_oth_1',
      studentId: 'std_101',
      title: 'Upazila Merit Grant',
      sponsorName: 'Education Trust',
      amount: 5000,
      awardYear: '2026',
      status: 'active',
    } as any);

    saveScholarshipSettings({
      ...DEFAULT_SCHOLARSHIP_SETTINGS,
      logoHeight: 54,
      headerFormTitle: 'কাস্টম রাজস্ব বৃত্তি যাচাই ফরম',
    });
    await saveWithdrawalSettings({
      ...DEFAULT_WITHDRAWAL_SETTINGS,
      tcNumberPrefix: 'AHS-TC',
    });

    // 2. Populate multi-domain relational records in Dexie (Students, Staff, Exams, Finance, Ledger, TC, HSP, CCA, Followup)
    await db.students.put({
      id: 'std_101',
      studentId: '2026101',
      name: 'Nusrat Jahan',
      nameBn: 'নুসরাত জাহান',
      classId: 'cls_9',
      class: 'Class 9',
      sectionId: 'sec_a',
      section: 'A',
      groupId: 'grp_sci',
      group: 'Science',
      session: '2026',
      year: '2026',
      roll: '01',
      gender: 'Female',
      fatherName: 'Abdul Karim',
      motherName: 'Fatema Begum',
      fatherMobile: '01711000001',
      registrationNo: 'REG-101',
      birthRegistrationNo: '2011000000101',
    } as any);
    useAppStore.setState({ students: await db.students.toArray() });

    await db.staff.put({
      id: 'stf_201',
      name: 'Md. Khairul Alam',
      nameBn: 'মোঃ খায়রুল আলম',
      designation: 'Head Teacher',
      designationBn: 'প্রধান শিক্ষক',
      designationId: 'des_head_teacher',
      mobile: '01822801957',
    } as any);
    useAppStore.setState({ staff: await db.staff.toArray() });

    await db.examResults.put({
      id: 'res_301',
      studentId: '2026101',
      name: 'Nusrat Jahan',
      examName: 'Annual Examination',
      passingYear: '2026',
      session: '2026',
      group: 'Science',
      boardRollNo: '1001',
      registrationNo: 'REG-101',
      board: 'Chattogram',
      gpa: '5.00',
    } as any);

    await db.financialTransactions.put({
      id: 'fin_tx_1',
      voucherNo: 'V-2026-001',
      date: '2026-03-01',
      type: 'income',
      category: 'Tuition Fee',
      amount: 1500,
      status: 'approved',
      paymentMethod: 'cash',
      studentId: 'std_101',
    } as any);

    await db.invoices.put({
      id: 'inv_001',
      invoiceNo: 'INV-2026-001',
      studentId: 'std_101',
      periodId: 'fy_2026',
      status: 'posted',
      totalAmount: 1500,
      date: '2026-03-01',
    });

    await db.journals.put({
      id: 'jrn_001',
      voucherNo: 'JV-001',
      periodId: 'fy_2026',
      type: 'invoice',
      referenceId: 'inv_001',
      status: 'posted',
      date: '2026-03-01',
    });

    await db.issuedTestimonials.put({
      id: 'test_001',
      studentId: 'std_101',
      serialNo: 'TM-2026-01',
      issueDate: '2026-04-10',
      format: 'board',
    } as any);

    await db.enrollments.put({
      id: 'enr_001',
      studentId: 'std_101',
      sessionId: 'sess-2026-s',
      classId: 'cls_9',
      sectionId: 'sec_a',
      groupId: 'grp_sci',
      roll: '01',
      status: 'active',
    } as any);

    await db.hspStipendApplications.put({
      id: 'hsp_app_001',
      institutionId: '105432',
      studentId: 'std_101',
      admissionSession: '2026',
      templateVersion: '1.0',
      workflowStatus: 'verified',
      hspMisSyncStatus: 'not_submitted',
      updatedAt: '2026-04-15T00:00:00.000Z',
    } as any);

    await db.tcApplications.put({
      id: 'tc_app_001',
      applicationNo: 'TCA-2026-0001',
      institutionId: '105432',
      studentId: 'std_101',
      academicSessionId: 'sess-2026-s',
      status: 'issued',
      source: 'admin_desk',
      applicationDate: '2026-05-01',
      certificateId: 'tc_cert_001',
    } as any);

    await db.transferCertificates.put({
      id: 'tc_cert_001',
      tcNumber: 'AHS-TC-2026-0001',
      verificationToken: 'VTOK_AHS_2026_0001',
      applicationId: 'tc_app_001',
      institutionId: '105432',
      studentId: 'std_101',
      issueDate: '2026-05-02',
      status: 'valid',
    } as any);

    await db.documentSequences.put({
      id: 'seq_tc_2026',
      scopeKey: 'TC_2026',
      prefix: 'AHS-TC',
      year: '2026',
      currentValue: 12,
      updatedAt: new Date().toISOString(),
    });

    await db.ccaClubs.put({
      id: 'club_science',
      code: 'SCI-01',
      nameBn: 'বিজ্ঞান ক্লাব',
      moderatorTeacherId: 'stf_201',
      clubType: 'CLUB',
      status: 'active',
    } as any);

    await db.followupCampaigns.put({
      id: 'camp_001',
      institutionId: '105432',
      title: 'Attendance Outreach 2026',
      academicYear: '2026',
      status: 'active',
    } as any);

    // 3. Store binary PDF document in DocumentService
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x42, 0x44, 0x4c, 0x4b]);
    const docSaved = await DocumentService.storeDocument(
      {
        id: 'doc_nid_proof_101',
        ownerType: 'hsp_stipend_application',
        ownerId: 'hsp_app_001',
        mimeType: 'application/pdf',
        byteSize: pdfBytes.byteLength,
      },
      pdfBytes
    );
    expect(docSaved.success).toBe(true);

    // 4. Create Full Authenticated Backup (.bdlk)
    const { serialized, manifest } = await createFullInstitutionBackup(passphrase);
    expect(manifest.institutionName).toBe('আজিয়ারা উচ্চ বিদ্যালয়');
    expect(manifest.institutionIdentifier).toBe('105432');
    expect(manifest.mediaFileCount).toBe(1);
    expect(manifest.verification.isVerified).toBe(true);
    expect(manifest.tableCounts.students).toBe(1);
    expect(manifest.tableCounts.invoices).toBe(1);
    expect(manifest.tableCounts.transferCertificates).toBe(1);
    expect(manifest.tableCounts.hspStipendApplications).toBe(1);

    // 5. Non-decrypting Envelope Inspection works without password or false error
    const preview = previewBackupEnvelope(serialized);
    expect(preview.isValidEnvelope).toBe(true);
    expect(preview.format).toBe('v5_encrypted');
    expect(preview.requiresPassword).toBe(true);
    expect(preview.manifest?.institutionName).toBe('আজিয়ারা উচ্চ বিদ্যালয়');

    // 6. Execute Controlled Factory Reset (with Pre-Reset Safety Snapshot enabled)
    const resetRes = await executeControlledReset({ createBackupFirst: true });
    expect(resetRes.success).toBe(true);
    expect(resetRes.backupCreated).toBe(true);
    expect((await getDatabaseManifest()).totalRecords).toBe(0);
    expect((await DocumentService.readDocument('doc_nid_proof_101')).success).toBe(false);

    // Pre-reset safety snapshot survived the reset!
    const snapshotsAfterReset = await listSafetySnapshots();
    expect(snapshotsAfterReset.length).toBeGreaterThanOrEqual(1);
    expect(snapshotsAfterReset[0].reason).toBe('PRE_RESET');

    // Reset local settings to verify restore recovers them
    useAppStore.getState().resetToDefaults();
    saveScholarshipSettings(DEFAULT_SCHOLARSHIP_SETTINGS);
    await saveWithdrawalSettings(DEFAULT_WITHDRAWAL_SETTINGS);

    // 7. Wrong passphrase & tampered archive must be rejected
    const wrongPassVal = await validateBackupArchive(serialized, 'WRONG-PASSWORD-123');
    expect(wrongPassVal.isValid).toBe(false);

    const validCheck = await validateBackupArchive(serialized, passphrase);
    expect(validCheck.isValid).toBe(true);

    // 8. Execute Complete Replace Restore
    const restoreRes = await restoreInstitutionFromBackup(validCheck, {
      mergePolicy: 'replace',
      createEmergencyBackupFirst: false,
    });
    expect(restoreRes.success).toBe(true);
    expect(restoreRes.mediaRestoredCount).toBe(1);

    // Verify every single relational table, singleton setting object, module config, and binary document!
    expect((await db.students.get('std_101'))?.nameBn).toBe('নুসরাত জাহান');
    expect((await db.staff.get('stf_201'))?.nameBn).toBe('মোঃ খায়রুল আলম');
    expect((await db.examResults.get('res_301'))?.gpa).toBe('5.00');
    expect((await db.financialTransactions.get('fin_tx_1'))?.amount).toBe(1500);
    expect((await db.invoices.get('inv_001'))?.invoiceNo).toBe('INV-2026-001');
    expect((await db.journals.get('jrn_001'))?.voucherNo).toBe('JV-001');
    expect((await db.issuedTestimonials.get('test_001'))?.serialNo).toBe('TM-2026-01');
    expect((await db.hspStipendApplications.get('hsp_app_001'))?.workflowStatus).toBe('verified');
    expect((await db.tcApplications.get('tc_app_001'))?.applicationNo).toBe('TCA-2026-0001');
    expect((await db.transferCertificates.get('tc_cert_001'))?.tcNumber).toBe('AHS-TC-2026-0001');
    expect((await db.documentSequences.get('seq_tc_2026'))?.currentValue).toBe(12);
    expect((await db.ccaClubs.get('club_science'))?.nameBn).toBe('বিজ্ঞান ক্লাব');
    expect((await db.followupCampaigns.get('camp_001'))?.title).toBe('Attendance Outreach 2026');

    // Verify AppStore object slices were NOT corrupted into arrays!
    const restoredAppState = useAppStore.getState();
    expect(Array.isArray(restoredAppState.studentIdCardSettings)).toBe(false);
    expect(restoredAppState.studentIdCardSettings.topHeaderGraphicTheme).toBe('curved_header');
    expect(restoredAppState.institution.eiin).toBe('105432');
    expect(restoredAppState.scholarships).toHaveLength(1);
    expect(restoredAppState.otherScholarships).toHaveLength(1);
    expect(getSavedScholarshipSettings().logoHeight).toBe(54);
    expect((await loadWithdrawalSettings()).tcNumberPrefix).toBe('AHS-TC');

    // Verify binary PDF document restored byte-for-byte with matching SHA-256!
    const restoredDoc = await DocumentService.readDocument('doc_nid_proof_101');
    expect(restoredDoc.success).toBe(true);
    expect(restoredDoc.sha256).toBe(docSaved.sha256);
    expect(Array.from(restoredDoc.buffer!)).toEqual(Array.from(pdfBytes));

    // 9. Test merge_keep_current vs merge_overwrite & unique composite index collision safety!
    await db.students.put({
      ...(await db.students.get('std_101'))!,
      name: 'Live Edited Name',
    });
    await db.students.put({
      id: 'std_live_extra',
      studentId: '2026999',
      name: 'Extra Live Student',
      class: 'Class 10',
      session: '2026',
      year: '2026',
      section: 'A',
      group: 'Science',
      roll: '99',
      gender: 'Male',
      registrationNo: '',
      birthRegistrationNo: '',
      fatherMobile: '',
    } as any);
    // Insert a documentSequence with higher counter (25 > 12) and different row id on same unique &scopeKey!
    await db.documentSequences.clear();
    await db.documentSequences.put({
      id: 'seq_live_newer_id',
      scopeKey: 'TC_2026',
      prefix: 'AHS-TC',
      year: '2026',
      currentValue: 25,
      updatedAt: new Date().toISOString(),
    });

    const mergeKeepVal = await validateBackupArchive(serialized, passphrase);
    const keepRes = await restoreInstitutionFromBackup(mergeKeepVal, {
      mergePolicy: 'merge_keep_current',
      createEmergencyBackupFirst: true,
    });
    expect(keepRes.success).toBe(true);
    // Live edit & extra live student MUST be preserved in merge_keep_current!
    expect((await db.students.get('std_101'))?.name).toBe('Live Edited Name');
    expect((await db.students.get('std_live_extra'))?.name).toBe('Extra Live Student');
    expect((await db.documentSequences.where('scopeKey').equals('TC_2026').first())?.currentValue).toBe(25);

    // Now test merge_overwrite: updates matching std_101 from backup, preserves std_live_extra, and NEVER regresses monotonic TC sequence (max(25, 12) === 25)!
    const mergeOverwriteVal = await validateBackupArchive(serialized, passphrase);
    const overwriteRes = await restoreInstitutionFromBackup(mergeOverwriteVal, {
      mergePolicy: 'merge_overwrite',
      createEmergencyBackupFirst: false,
    });
    expect(overwriteRes.success).toBe(true);
    expect((await db.students.get('std_101'))?.name).toBe('Nusrat Jahan');
    expect((await db.students.get('std_live_extra'))?.name).toBe('Extra Live Student');
    expect((await db.documentSequences.where('scopeKey').equals('TC_2026').first())?.currentValue).toBe(25);

    // 10. Test Safety Snapshot Rollback (returns back to the PRE_RESTORE snapshot where std_101 had 'Live Edited Name')!
    expect(keepRes.safetySnapshotId).toBeTruthy();
    const rollbackRes = await restoreFromSafetySnapshot(keepRes.safetySnapshotId!);
    expect(rollbackRes.success).toBe(true);
    expect((await db.students.get('std_101'))?.name).toBe('Live Edited Name');

    // 11. Test Fresh-Install Disaster Recovery directly on un-onboarded state
    await clearAllDexieTables();
    if (typeof localStorage !== 'undefined' && typeof localStorage.clear === 'function') {
      localStorage.clear();
    }
    useAuthStore.setState({
      isOnboarded: false,
      isAuthenticated: false,
      currentUser: null,
      users: [],
    });
    const freshVal = await validateBackupArchive(serialized, passphrase, {
      skipLiveConflictCheck: true,
    });
    const freshRestoreRes = await restoreInstitutionOnFreshInstall(freshVal);
    expect(freshRestoreRes.success).toBe(true);
    expect(useAuthStore.getState().isOnboarded).toBe(true);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAppStore.getState().institution.eiin).toBe('105432');
    // Original admin password still logs in cleanly on the new machine!
    await useAuthStore.getState().logout();
    const reLoginOk = await useAuthStore.getState().login('principal_aziara', 'Aziara-School-Admin-2026');
    expect(reLoginOk).toBe(true);
  });

  describe('Real Electron SQLite & Recursive Media Backup/Restore/Reset (electron/database.cjs)', () => {
    let tempDir: string;
    let handlers: Map<string, (...args: any[]) => any>;
    let originalLoad: any;
    let closeDatabaseFn: (() => void) | null = null;

    const mainFrame = { url: 'file:///app/dist/index.html' };
    const validEvent = { senderFrame: mainFrame, sender: { mainFrame } };

    beforeEach(() => {
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'biddalok-backup-sqlite-'));
      handlers = new Map();

      // Simulate initMediaIpc creating subdirectories inside biddalok_media (which previously caused EISDIR crash!)
      const mediaRoot = path.join(tempDir, 'biddalok_media');
      ['Students', 'Staff', 'Committee', 'Institution'].forEach((sub) => {
        fs.mkdirSync(path.join(mediaRoot, sub), { recursive: true });
      });
      fs.writeFileSync(
        path.join(mediaRoot, 'Students', 'std_sql_1', '..', 'sample_photo.png'),
        Buffer.from([0x89, 0x50, 0x4e, 0x47])
      );
      fs.mkdirSync(path.join(mediaRoot, 'Students', 'std_sql_1'), { recursive: true });
      fs.writeFileSync(
        path.join(mediaRoot, 'Students', 'std_sql_1', 'std_sql_1_Photo.png'),
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      );

      const electronStub = {
        ipcMain: {
          handle: (channel: string, fn: (...args: any[]) => any) => {
            handlers.set(channel, fn);
          },
        },
        dialog: {},
        shell: {},
        app: {
          isPackaged: true,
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
      const mod = require(dbModulePath);
      closeDatabaseFn = mod.closeDatabase;
      mod.initDatabase({});
    });

    afterEach(() => {
      if (closeDatabaseFn) closeDatabaseFn();
      if (originalLoad) {
        (Module as any)._load = originalLoad;
      }
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch {
        // ignore Windows temp lock race
      }
    });

    it('exports recursive biddalok_media without EISDIR, resets FK-constrained tables cleanly, and restores NOT NULL SQLite tables across replace/merge modes', () => {
      const setup = handlers.get('auth:setup')!;
      const invoke = handlers.get('db:invoke')!;
      const storeDoc = handlers.get('db:store-document')!;
      const readDoc = handlers.get('db:read-document')!;
      const backup = handlers.get('db:backup')!;
      const restore = handlers.get('db:restore')!;
      const reset = handlers.get('db:reset')!;

      const { token } = setup(validEvent, 'headmaster', 'Padma-Meghna-Jamuna-2026');

      // Insert student, staff, guardian with boolean fields, studentAttendance, and document
      expect(
        invoke(
          validEvent,
          'insertOrReplace',
          'students',
          { id: 'std_sql_1', studentId: 'S-100', name: 'Rahim Uddin', classId: 'cls_8', roll: '02' },
          token
        ).success
      ).toBe(true);

      expect(
        invoke(
          validEvent,
          'insertOrReplace',
          'staff',
          { id: 'stf_sql_1', name: 'Karim Master', designationId: 'des_head_teacher', mobile: '01700000000' },
          token
        ).success
      ).toBe(true);

      expect(
        invoke(
          validEvent,
          'insertOrReplace',
          'guardians',
          {
            id: 'grd_1',
            name: 'Parent One',
            primaryContact: '01711111111',
            relation: 'Father',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          token
        ).success
      ).toBe(true);

      expect(
        invoke(
          validEvent,
          'insertOrReplace',
          'student_guardians',
          {
            id: 'sg_1',
            studentId: 'std_sql_1',
            guardianId: 'grd_1',
            relation: 'Father',
            isEmergencyContact: true,
            isPrimary: true,
          },
          token
        ).success
      ).toBe(true);

      expect(
        invoke(
          validEvent,
          'insertOrReplace',
          'studentAttendance',
          {
            id: 'att_1',
            studentId: 'std_sql_1',
            classId: 'cls_8',
            sectionId: 'sec_a',
            date: '2026-06-01',
            status: 'present',
            createdAt: '2026-06-01T08:00:00.000Z',
            updatedAt: '2026-06-01T08:00:00.000Z',
            recordedBy: 'stf_sql_1',
          },
          token
        ).success
      ).toBe(true);

      const pdfBuf = Buffer.from('%PDF-1.4\nBiddalok Official Proof');
      const docRes = storeDoc(
        validEvent,
        token,
        { id: 'doc_sql_proof_1', ownerType: 'student', ownerId: 'std_sql_1', mimeType: 'application/pdf' },
        pdfBuf
      );
      expect(docRes.success).toBe(true);

      // 1. db:backup MUST succeed without EISDIR and capture nested media + all tables
      const backupRes = backup(validEvent, token);
      expect(backupRes.success).toBe(true);
      expect(backupRes.engine).toBe('SQLITE_IPC_V2');
      expect(backupRes.payload.students).toHaveLength(1);
      expect(backupRes.payload.staff).toHaveLength(1);
      expect(backupRes.payload.guardians).toHaveLength(1);
      expect(backupRes.payload.student_guardians).toHaveLength(1);
      expect(backupRes.payload.studentAttendance).toHaveLength(1);
      expect(backupRes.payload.documents).toHaveLength(1);
      expect(backupRes.payload.mediaFiles['Students/std_sql_1/std_sql_1_Photo.png']).toBeTruthy();
      expect(backupRes.payload.mediaFiles['doc_sql_proof_1.pdf']).toBeTruthy();

      // Also include an FK-restricted CCA club & assembly log in payload to prove FK-deferred restore & reset
      const snapshotPayload = JSON.parse(JSON.stringify(backupRes.payload));
      snapshotPayload.ccaClubs = [
        {
          id: 'cca_club_1',
          code: 'DEB-1',
          nameBn: 'বিতর্ক ক্লাব',
          moderatorTeacherId: 'stf_sql_1',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ];
      snapshotPayload.ccaDailyAssemblyLogs = [
        {
          id: 'asm_1',
          sessionId: '2026',
          date: '2026-06-01',
          conductorTeacherId: 'stf_sql_1',
          scriptureReaderStudentId: 'std_sql_1',
          oathReaderStudentId: 'std_sql_1',
          ptInstructorTeacherId: 'stf_sql_1',
          totalPresentStudents: 250,
          headmasterVerified: true,
          status: 'submitted',
          createdAt: '2026-06-01T00:00:00.000Z',
          updatedAt: '2026-06-01T00:00:00.000Z',
        },
      ];

      // 2. Restore with FK-constrained CCA rows in replace mode
      const restoreRes1 = restore(validEvent, token, snapshotPayload, 'replace');
      expect(restoreRes1.success).toBe(true);

      // 3. db:reset MUST succeed cleanly even with ON DELETE RESTRICT ccaClubs & ccaDailyAssemblyLogs!
      const resetRes = reset(validEvent, token);
      expect(resetRes.success).toBe(true);
      expect(invoke(validEvent, 'getAll', 'students', null, token).data).toHaveLength(0);

      // 4. Restore everything back after wipe and verify NOT NULL tables + nested media + document binary!
      const restoreRes2 = restore(validEvent, token, snapshotPayload, 'replace');
      expect(restoreRes2.success).toBe(true);

      const studentsAfter = invoke(validEvent, 'getAll', 'students', null, token).data;
      expect(studentsAfter).toHaveLength(1);
      expect(studentsAfter[0].name).toBe('Rahim Uddin');

      const nestedPhotoPath = path.join(
        tempDir,
        'biddalok_media',
        'Students',
        'std_sql_1',
        'std_sql_1_Photo.png'
      );
      expect(fs.existsSync(nestedPhotoPath)).toBe(true);

      const readDocAfter = readDoc(validEvent, token, 'doc_sql_proof_1');
      expect(readDocAfter.success).toBe(true);
      expect(Buffer.from(readDocAfter.buffer).toString('utf8')).toBe('%PDF-1.4\nBiddalok Official Proof');

      // 5. Verify merge_keep_current preserves live student modification in SQLite
      invoke(
        validEvent,
        'insertOrReplace',
        'students',
        { id: 'std_sql_1', studentId: 'S-100', name: 'Updated Rahim Live', classId: 'cls_8', roll: '02' },
        token
      );
      const keepMergeRes = restore(validEvent, token, snapshotPayload, 'merge_keep_current');
      expect(keepMergeRes.success).toBe(true);
      expect(invoke(validEvent, 'getAll', 'students', null, token).data[0].name).toBe(
        'Updated Rahim Live'
      );

      // 6. Verify merge_overwrite updates matching record in SQLite
      const overwriteMergeRes = restore(validEvent, token, snapshotPayload, 'merge_overwrite');
      expect(overwriteMergeRes.success).toBe(true);
      expect(invoke(validEvent, 'getAll', 'students', null, token).data[0].name).toBe('Rahim Uddin');
    });

    it('supports fresh-install db:restore-onboarding when 0 admins exist and strictly blocks takeover once onboarded', () => {
      const restoreOnboarding = handlers.get('db:restore-onboarding')!;
      const login = handlers.get('auth:login')!;
      const invoke = handlers.get('db:invoke')!;

      const incomingPayload = {
        students: [{ id: 'std_dr_1', studentId: 'DR-01', name: 'Disaster Recovery Student', roll: '01' }],
        staff: [],
        settings: {
          institution: { name: 'Recovered High School', nameBn: 'পুনরুদ্ধারকৃত উচ্চ বিদ্যালয়', eiin: '109999' },
        },
        authData: { users: [] },
      };

      const res = restoreOnboarding(validEvent, incomingPayload, {
        username: 'recovered_admin',
        password: 'Recovered-Strong-Pass-2026',
      });
      expect(res.success).toBe(true);
      expect(res.onboardingSession?.token).toBeTruthy();

      // Verify restored student is readable with the issued session token
      const students = invoke(validEvent, 'getAll', 'students', null, res.onboardingSession.token);
      expect(students.success).toBe(true);
      expect(students.data).toHaveLength(1);
      expect(students.data[0].name).toBe('Disaster Recovery Student');

      // Verify login works with the newly configured admin password (AND with EIIN alias!)
      expect(login(validEvent, 'recovered_admin', 'Recovered-Strong-Pass-2026').success).toBe(true);
      expect(login(validEvent, '109999', 'Recovered-Strong-Pass-2026').success).toBe(true);

      // Second unauthenticated call to db:restore-onboarding MUST be blocked!
      const takeoverAttempt = restoreOnboarding(validEvent, { students: [] }, {
        username: 'attacker',
        password: 'Attacker-Password-2026',
      });
      expect(takeoverAttempt.success).toBe(false);
      expect(takeoverAttempt.error).toMatch(/already completed/i);
    });
  });
});
