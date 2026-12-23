import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, CloudUpload, RefreshCw } from 'lucide-react';
import { SyncService } from '../../services/SyncService';
import { useAppStore } from '../../store/useAppStore';

export const SyncIndicator: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const isBn = language === 'bn';
  const [syncState, setSyncState] = useState<'synced' | 'syncing' | 'failed' | 'offline'>('synced');
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const checkSync = async () => {
      if (!navigator.onLine) {
        setSyncState('offline');
        return;
      }
      try {
        if ((window as unknown as { desktopApi?: { db?: { invoke?: (cmd: string) => Promise<{ data?: { count?: number } }> } } }).desktopApi?.db?.invoke) {
          const outboxCount = await (
            window as unknown as { desktopApi: { db: { invoke: (cmd: string) => Promise<{ data?: { count?: number } }> } } }
          ).desktopApi.db.invoke('getPendingSyncCount');
          if (outboxCount?.data?.count && outboxCount.data.count > 0) {
            setSyncState('syncing');
            try {
              await SyncService.triggerSync();
              setSyncState('synced');
            } catch {
              setSyncState('failed');
            }
          } else {
            setSyncState('synced');
          }
        } else {
          setSyncState('synced');
        }
      } catch {
        setSyncState('failed');
      }
    };

    const interval = setInterval(checkSync, 10000);
    checkSync();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  if (!isOnline) {
    return (
      <div
        className="inline-flex items-center justify-center gap-1.5 h-9 sm:h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold"
        title={isBn ? 'অফলাইন মোড — স্থানীয় ডাটাবেজ সক্রিয়' : 'Offline — local database active'}
      >
        <CloudOff className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden md:inline">{isBn ? 'অফলাইন' : 'Offline'}</span>
      </div>
    );
  }

  if (syncState === 'syncing') {
    return (
      <div
        className="inline-flex items-center justify-center gap-1.5 h-9 sm:h-8 px-2 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold"
        title={isBn ? 'ডাটা সিঙ্ক হচ্ছে...' : 'Syncing changes...'}
      >
        <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
        <span className="hidden md:inline">{isBn ? 'সিঙ্ক হচ্ছে' : 'Syncing'}</span>
      </div>
    );
  }

  if (syncState === 'failed') {
    return (
      <div
        className="inline-flex items-center justify-center gap-1.5 h-9 sm:h-8 px-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-semibold"
        title={isBn ? 'সিঙ্ক ব্যর্থ হয়েছে — স্বয়ংক্রিয়ভাবে পুনরায় চেষ্টা করবে' : 'Sync failed — will retry automatically'}
      >
        <CloudUpload className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden md:inline">{isBn ? 'সিঙ্ক ব্যর্থ' : 'Sync Failed'}</span>
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center justify-center gap-1.5 h-9 sm:h-8 px-2 rounded-lg border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold"
      title={isBn ? 'সকল তথ্য নিরাপদে সংরক্ষিত' : 'All changes saved and synced'}
    >
      <Cloud className="w-3.5 h-3.5 shrink-0" />
      <span className="hidden xl:inline">{isBn ? 'সংরক্ষিত' : 'Synced'}</span>
    </div>
  );
};
