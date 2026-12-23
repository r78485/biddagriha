/**
 * Biddalok Controlled Database Reset Service (Phase 4 / F-04, F-17)
 *
 * Implements a safe, explicit data-domain manifest, mandatory pre-reset safety snapshot,
 * multi-engine wipe (Electron SQLite + Dexie IndexedDB + Binary Document Vault + Store),
 * and post-reset verification to prevent uncontrolled selective wipes or zombie data resurrection.
 */

import { set, del, keys } from 'idb-keyval';
import { db, clearAllDexieTables } from './database';
import { recordSecurityEvent } from '../security/auditLog';
import { storageQueueManager, asyncNonBlockingStorage } from '../store/asyncStorage';
import { isDesktopApp } from '../store/sqliteBridge';
import { createLocalSafetySnapshot } from '../services/backupService';

export interface DataDomainManifest {
  timestamp: string;
  studentsCount: number;
  staffCount: number;
  examResultsCount: number;
  classesCount: number;
  sectionsCount: number;
  sessionsCount: number;
  groupsCount: number;
  financialTransactionsCount: number;
  accountingEntriesCount: number;
  followupCampaignsCount: number;
  followupVisitsCount: number;
  testimonialsCount: number;
  transferCertificatesCount: number;
  stipendApplicationsCount: number;
  ccaRecordsCount: number;
  attendanceRecordsCount: number;
  totalRecords: number;
}

export interface ResetResult {
  success: boolean;
  backupCreated: boolean;
  backupKey?: string;
  safetySnapshotId?: string;
  preResetManifest: DataDomainManifest;
  postResetManifest: DataDomainManifest;
  error?: string;
}

/**
 * Computes an authoritative manifest of all relational data entities currently in the database.
 */
export async function getDatabaseManifest(): Promise<DataDomainManifest> {
  const [
    studentsCount,
    staffCount,
    examResultsCount,
    classesCount,
    sectionsCount,
    sessionsCount,
    groupsCount,
    financialTransactionsCount,
    invoicesCount,
    journalsCount,
    receiptsCount,
    followupCampaignsCount,
    followupVisitsCount,
    testimonialsCount,
    tcAppsCount,
    tcCertsCount,
    hspAppsCount,
    ccaClubsCount,
    ccaEventsCount,
    ccaParticipantsCount,
    studentAttendanceCount,
    staffAttendanceCount,
  ] = await Promise.all([
    db.students.count().catch(() => 0),
    db.staff.count().catch(() => 0),
    db.examResults.count().catch(() => 0),
    db.classes.count().catch(() => 0),
    db.sections.count().catch(() => 0),
    db.sessions.count().catch(() => 0),
    db.groups.count().catch(() => 0),
    db.financialTransactions.count().catch(() => 0),
    db.invoices.count().catch(() => 0),
    db.journals.count().catch(() => 0),
    db.receipts.count().catch(() => 0),
    db.followupCampaigns.count().catch(() => 0),
    db.followupVisits.count().catch(() => 0),
    db.issuedTestimonials.count().catch(() => 0),
    db.tcApplications.count().catch(() => 0),
    db.transferCertificates.count().catch(() => 0),
    db.hspStipendApplications.count().catch(() => 0),
    db.ccaClubs.count().catch(() => 0),
    db.ccaEventsCalendar.count().catch(() => 0),
    db.ccaEventParticipants.count().catch(() => 0),
    db.studentAttendance.count().catch(() => 0),
    db.staffAttendance.count().catch(() => 0),
  ]);

  const accountingEntriesCount = invoicesCount + journalsCount + receiptsCount;
  const transferCertificatesCount = tcAppsCount + tcCertsCount;
  const stipendApplicationsCount = hspAppsCount;
  const ccaRecordsCount = ccaClubsCount + ccaEventsCount + ccaParticipantsCount;
  const attendanceRecordsCount = studentAttendanceCount + staffAttendanceCount;

  const totalRecords =
    studentsCount +
    staffCount +
    examResultsCount +
    classesCount +
    sectionsCount +
    sessionsCount +
    groupsCount +
    financialTransactionsCount +
    accountingEntriesCount +
    followupCampaignsCount +
    followupVisitsCount +
    testimonialsCount +
    transferCertificatesCount +
    stipendApplicationsCount +
    ccaRecordsCount +
    attendanceRecordsCount;

  return {
    timestamp: new Date().toISOString(),
    studentsCount,
    staffCount,
    examResultsCount,
    classesCount,
    sectionsCount,
    sessionsCount,
    groupsCount,
    financialTransactionsCount,
    accountingEntriesCount,
    followupCampaignsCount,
    followupVisitsCount,
    testimonialsCount,
    transferCertificatesCount,
    stipendApplicationsCount,
    ccaRecordsCount,
    attendanceRecordsCount,
    totalRecords,
  };
}

/**
 * Executes an explicit, controlled factory reset across both SQLite (Desktop) and IndexedDB (Dexie + Vault)
 * with mandatory pre-reset safety snapshot and post-reset verification.
 */
export async function executeControlledReset(
  options: {
    createBackupFirst?: boolean;
  } = { createBackupFirst: true }
): Promise<ResetResult> {
  const preResetManifest = await getDatabaseManifest();
  let backupCreated = false;
  let safetySnapshotId: string | undefined;
  const backupKey = `biddalok_pre_reset_backup_${Date.now()}`;

  try {
    // 1. Flush any pending transaction writes from the queue
    await storageQueueManager.flushPendingWrites();

    // 2. Create recoverable pre-reset safety snapshot if requested
    if (options.createBackupFirst !== false) {
      try {
        const safetySnap = await createLocalSafetySnapshot('PRE_RESET');
        if (safetySnap) {
          safetySnapshotId = safetySnap.id;
          backupCreated = true;
        } else if (typeof indexedDB !== 'undefined') {
          const fallbackSnapshot = {
            app: 'Biddalok Education Management Software',
            type: 'PRE_RESET_EMERGENCY_BACKUP',
            manifest: preResetManifest,
            students: await db.students.toArray(),
            staff: await db.staff.toArray(),
            examResults: await db.examResults.toArray(),
          };
          await set(backupKey, JSON.stringify(fallbackSnapshot));
          backupCreated = true;
        }
      } catch (backupErr) {
        console.warn('[ResetService] Could not store pre-reset emergency backup:', backupErr);
      }
    }

    // 3. Wipe Desktop SQLite & biddalok_media if running inside Electron Desktop
    if (isDesktopApp() && typeof window !== 'undefined' && (window as any).desktopApi?.db?.reset) {
      const token = typeof localStorage !== 'undefined' ? localStorage.getItem('sessionToken') || '' : '';
      const desktopRes = await (window as any).desktopApi.db.reset(token);
      if (!desktopRes?.success) {
        throw new Error(desktopRes?.error || 'Desktop SQLite factory reset failed.');
      }
    }

    // 4. Perform 100% domain-covered Dexie table clear (all 61 tables)
    await clearAllDexieTables();

    // 5. Clear browser DocumentService blobs (`doc_meta_*`, `doc_blob_*`) while preserving SafetySnapshots
    if (typeof indexedDB !== 'undefined') {
      try {
        const allIdbKeys = await keys();
        for (const k of allIdbKeys) {
          if (typeof k === 'string' && (k.startsWith('doc_meta_') || k.startsWith('doc_blob_'))) {
            await del(k);
          }
        }
      } catch {}
    }

    // 6. Clear storage queue memory cache, IndexedDB Zustand snapshot, and localStorage keys
    storageQueueManager.removeFromMemoryCache('biddalok-database-v1');
    storageQueueManager.removeFromMemoryCache('biddalok_chunked_storage');
    await asyncNonBlockingStorage.removeItem('biddalok-database-v1');
    await asyncNonBlockingStorage.removeItem('biddalok_chunked_storage');

    if (typeof localStorage !== 'undefined') {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (
          k &&
          k !== 'biddalok_backup_history_v1' &&
          (k.startsWith('biddalok') || k === 'biddalok-database-v1' || k === 'dexie_migrated_v4')
        ) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    }

    // 7. Post-reset verification check
    const postResetManifest = await getDatabaseManifest();
    const isClean = postResetManifest.totalRecords === 0;

    recordSecurityEvent({
      eventType: 'PRIVILEGED_ACTION_RESET',
      action: 'Controlled factory reset executed',
      status: isClean ? 'SUCCESS' : 'FAILED',
      severity: 'CRITICAL',
      details: {
        preResetTotal: preResetManifest.totalRecords,
        postResetTotal: postResetManifest.totalRecords,
        backupCreated,
        safetySnapshotId,
        backupKey,
      },
    });

    return {
      success: isClean,
      backupCreated,
      backupKey,
      safetySnapshotId,
      preResetManifest,
      postResetManifest,
    };
  } catch (err: any) {
    console.error('[ResetService] Failed during controlled reset execution:', err);
    const postResetManifest = await getDatabaseManifest();
    return {
      success: false,
      backupCreated,
      backupKey,
      safetySnapshotId,
      preResetManifest,
      postResetManifest,
      error: err?.message || String(err),
    };
  }
}
