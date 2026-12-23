import { isDesktopApp } from '../store/sqliteBridge';
import { isFeatureEnabled } from '../constants/featureFlags';

export interface SyncOperation {
  operationId: string;
  deviceId: string;
  institutionId: string;
  actorId: string;
  domain: string;
  action: 'upsert' | 'delete';
  payload: string;
  baseServerRevision: number;
}

export class SyncService {
  private static isSyncing = false;
  private static retryBackoffMs = 1000;
  private static maxBackoffMs = 60000;

  static isEnabled(): boolean {
    return isFeatureEnabled('ENABLE_CLOUD_SYNC');
  }

  static async triggerSync(): Promise<{ skipped: boolean; reason?: string }> {
    // Unfinished synchronization is strictly disabled by default to guarantee offline-first privacy.
    if (!this.isEnabled()) {
      return { skipped: true, reason: 'Cloud synchronization is disabled by default.' };
    }
    if (this.isSyncing) return { skipped: true, reason: 'Sync already in progress.' };
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { skipped: true, reason: 'Offline.' };
    }

    this.isSyncing = true;
    try {
      if (isDesktopApp() && (window as any).desktopApi?.db?.invoke) {
        const token = localStorage.getItem('sessionToken');
        if (!token) throw new Error('Unauthorized');

        const outbox = await (window as any).desktopApi.db.invoke('getOutboxPending', undefined, undefined, token);
        if (outbox && outbox.data && outbox.data.length > 0) {
          const response = await fetch('/api/pg/sync/students', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`,
              'X-Requested-With': 'BiddalokApp',
            },
            body: JSON.stringify({ operations: outbox.data }),
          });

          if (response.status === 401) {
            throw new Error('Unauthorized or revoked account');
          }

          if (!response.ok) {
            throw new Error(`Server rejected sync (${response.status})`);
          }

          const result = await response.json();
          if (result.success) {
            await (window as any).desktopApi.db.invoke(
              'markOutboxSynced',
              undefined,
              { operationIds: outbox.data.map((o: any) => o.operationId) },
              token
            );
            this.retryBackoffMs = 1000;
          } else if (result.conflict) {
            this.handleConflict(result.conflict);
          }
        }
      }
      return { skipped: false };
    } catch (err) {
      console.error('[SyncService] Sync failed:', err);
      this.retryBackoffMs = Math.min(this.retryBackoffMs * 2, this.maxBackoffMs);
      throw err;
    } finally {
      this.isSyncing = false;
    }
  }

  static handleConflict(conflictData: any) {
    const { domain } = conflictData || {};
    console.warn('Sync conflict detected in domain:', domain);

    if (domain === 'invoices' || domain === 'journalLines') {
      console.error('Financial receipt conflict must trigger manual reconciliation workflow.');
    }
    if (domain === 'examResults') {
      console.log('Published results use amendments. Will append new revision.');
    }
    if (domain === 'students' || domain === 'staff') {
      console.log('Profile conflict requires reviewed merge.');
    }
  }
}
