import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Database,
  Download,
  Upload,
  RefreshCw,
  CheckCircle2,
  Lock,
  Key,
  Copy,
  Check,
  ShieldAlert,
  Shield,
  Trash2,
  FolderOpen,
  HardDrive,
  FolderCheck,
  GitMerge,
  Layers,
  Eye,
  EyeOff,
  AlertTriangle,
  History,
  RotateCcw,
  Sparkles,
  FileArchive,
  Clock,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import {
  createFullInstitutionBackup,
  previewBackupEnvelope,
  validateBackupArchive,
  restoreInstitutionFromBackup,
  listSafetySnapshots,
  createLocalSafetySnapshot,
  restoreFromSafetySnapshot,
  deleteSafetySnapshot,
  getBackupHistory,
  recordBackupHistoryEntry,
} from '../../services/backupService';
import { generateStrongReadablePassphrase } from '../../security/backupCrypto';
import {
  BackupEnvelopeInspection,
  BackupHistoryEntry,
  BackupManifest,
  BackupMergePolicy,
  DryRunValidationResult,
  RestoreResult,
  SafetySnapshotMeta,
} from '../../types/backup';
import {
  getDatabaseLocationInfo,
  selectCustomDatabaseLocation,
  openDatabaseFolder,
  isDesktopApp,
  DbLocationInfo,
} from '../../store/sqliteBridge';
import {
  getDatabaseManifest,
  executeControlledReset,
  DataDomainManifest,
} from '../../db/resetService';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { notifyBackupSaved, notifyBackupRestored, toast } from '../../utils/toast';

export const DOMAIN_LABELS: Record<string, { bn: string; en: string }> = {
  students: { bn: 'শিক্ষার্থী তালিকা', en: 'Students' },
  staff: { bn: 'শিক্ষক ও কর্মচারী', en: 'Teachers & Staff' },
  academicClasses: { bn: 'শ্রেণি কাঠামো', en: 'Academic Classes' },
  academicSections: { bn: 'শাখা তালিকা', en: 'Sections' },
  academicGroups: { bn: 'বিভাগ / গ্রুপ', en: 'Academic Groups' },
  academicSessions: { bn: 'শিক্ষাবর্ষ / সেশন', en: 'Academic Sessions' },
  admissionYears: { bn: 'ভর্তি বর্ষ', en: 'Admission Years' },
  enrollments: { bn: 'সেশন এনরোলমেন্ট', en: 'Session Enrollments' },
  examResults: { bn: 'পরীক্ষার ফলাফল', en: 'Exam Results' },
  examRoutines: { bn: 'পরীক্ষার রুটিন', en: 'Exam Routines' },
  issuedTestimonials: { bn: 'প্রশংসাপত্র রেকর্ড', en: 'Issued Testimonials' },
  tcApplications: { bn: 'ছাড়পত্র (TC) আবেদন', en: 'TC Applications' },
  transferCertificates: { bn: 'ইস্যুকৃত ছাড়পত্র (TC)', en: 'Transfer Certificates' },
  transferDeliveries: { bn: 'ছাড়পত্র বিতরণ রেকর্ড', en: 'TC Deliveries' },
  documentSequences: { bn: 'সনদ সিরিয়াল কাউন্টার', en: 'Document Sequences' },
  financialTransactions: { bn: 'আর্থিক ভাউচার ও লেনদেন', en: 'Financial Transactions' },
  accounts: { bn: 'হিসাব খাত', en: 'Chart of Accounts' },
  invoices: { bn: 'ফি ইনভয়েস', en: 'Fee Invoices' },
  receipts: { bn: 'ফি রসিদ', en: 'Fee Receipts' },
  journals: { bn: 'হিসাব জার্নাল', en: 'Accounting Journals' },
  journalLines: { bn: 'জার্নাল এন্ট্রি', en: 'Journal Lines' },
  payrollMonthlySheets: { bn: 'মাসিক বেতন শিট', en: 'Monthly Payroll Sheets' },
  payrollRuns: { bn: 'পে-রোল রান', en: 'Payroll Runs' },
  payrollSlips: { bn: 'পে-রোল স্লিপ', en: 'Payroll Slips' },
  payrollDisbursements: { bn: 'বেতন পরিশোধ রেকর্ড', en: 'Payroll Disbursements' },
  studentAttendance: { bn: 'শিক্ষার্থী হাজিরা', en: 'Student Attendance' },
  staffAttendance: { bn: 'শিক্ষক-কর্মচারী হাজিরা', en: 'Staff Attendance' },
  guardians: { bn: 'অভিভাবক তথ্য', en: 'Guardians' },
  student_guardians: { bn: 'শিক্ষার্থী-অভিভাবক সংযোগ', en: 'Guardian Links' },
  hspStipendApplications: { bn: 'HSP উপবৃত্তি আবেদন', en: 'HSP Stipend Applications' },
  hspStipendEvidences: { bn: 'HSP প্রমাণক সংযুক্তি', en: 'HSP Evidences' },
  scholarships: { bn: 'রাজস্ব বৃত্তি', en: 'Revenue Scholarships' },
  hspStipends: { bn: 'HSP উপবৃত্তি তালিকা', en: 'HSP Stipends' },
  otherScholarships: { bn: 'অন্যান্য ও ট্রাস্ট বৃত্তি', en: 'Other Scholarships' },
  managingCommitteesList: { bn: 'ম্যানেজিং কমিটি', en: 'Managing Committees' },
  subCommittees: { bn: 'উপ-কমিটি', en: 'Sub-Committees' },
  followupCampaigns: { bn: 'ফলো-আপ ক্যাম্পেইন', en: 'Follow-up Campaigns' },
  followupTeams: { bn: 'ফলো-আপ টিম', en: 'Follow-up Teams' },
  followupAssignments: { bn: 'ফলো-আপ অ্যাসাইনমেন্ট', en: 'Follow-up Assignments' },
  followupVisits: { bn: 'হোম ভিজিট রিপোর্ট', en: 'Home Visit Logs' },
  ccaItemsMaster: { bn: 'সহশিক্ষা ইভেন্ট মাস্টার', en: 'CCA Master Items' },
  ccaClubs: { bn: 'সহশিক্ষা ক্লাব', en: 'CCA Clubs' },
  ccaClubMembers: { bn: 'ক্লাব সদস্য', en: 'CCA Club Members' },
  ccaEventsCalendar: { bn: 'সহশিক্ষা ইভেন্ট ক্যালেন্ডার', en: 'CCA Events' },
  ccaEventParticipants: { bn: 'ইভেন্ট অংশগ্রহণকারী', en: 'CCA Participants' },
  ccaDailyAssemblyLogs: { bn: 'দৈনিক অ্যাসেম্বলি লগ', en: 'Daily Assembly Logs' },
  ccaJerseyAssignments: { bn: 'স্পোর্টস জার্সি বণ্টন', en: 'Sports Jerseys' },
  curriculums: { bn: 'কারিকুলাম ফ্রেমওয়ার্ক', en: 'Curriculums' },
  curriculumMappings: { bn: 'বিষয় ও নম্বর বণ্টন', en: 'Curriculum Mappings' },
  masterSubjects: { bn: 'মাস্টার বিষয় তালিকা', en: 'Master Subjects' },
  classTeacherAssignments: { bn: 'শ্রেণি শিক্ষক বণ্টন', en: 'Class Teachers' },
  subjectTeacherAssignments: { bn: 'বিষয় শিক্ষক বণ্টন', en: 'Subject Teachers' },
  documents: { bn: 'সংরক্ষিত ফাইল ও ডকুমেন্ট', en: 'Stored Documents' },
};

function formatBytes(bytes: number, isBn: boolean): string {
  const num = Number(bytes) || 0;
  if (num <= 0) return isBn ? '০ KB' : '0 KB';
  if (num < 1024) {
    const val = String(num);
    return isBn ? `${toBengaliNumber(val)} B` : `${val} B`;
  }
  if (num < 1024 * 1024) {
    const kb = (num / 1024).toFixed(1);
    return isBn ? `${toBengaliNumber(kb)} KB` : `${kb} KB`;
  }
  const mb = (num / (1024 * 1024)).toFixed(2);
  return isBn ? `${toBengaliNumber(mb)} MB` : `${mb} MB`;
}

function fmtNum(n: number | string | undefined, isBn: boolean): string {
  const val = String(n ?? 0);
  return isBn ? toBengaliNumber(val) : val;
}

interface BackupRestoreWorkspaceProps {
  isExportModalOpen: boolean;
  setIsExportModalOpen: (open: boolean) => void;
  onFeedback?: (type: 'success' | 'error' | 'idle', msg: string) => void;
}

export const BackupRestoreWorkspace: React.FC<BackupRestoreWorkspaceProps> = ({
  isExportModalOpen,
  setIsExportModalOpen,
  onFeedback,
}) => {
  const {
    language,
    students,
    staff,
    academicClasses,
    institution,
    scholarships,
    hspStipends,
    otherScholarships,
    resetToDefaults,
  } = useAppStore();

  const isBn = language === 'bn';
  const isDesktop = isDesktopApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const emitFeedback = useCallback(
    (type: 'success' | 'error' | 'idle', msg: string) => {
      if (onFeedback) onFeedback(type, msg);
    },
    [onFeedback]
  );

  // Live Database Manifest & Storage Info
  const [liveManifest, setLiveManifest] = useState<DataDomainManifest | null>(null);
  const [dbInfo, setDbInfo] = useState<DbLocationInfo>({
    path: '',
    directory: '',
    isCustom: false,
    exists: true,
    sizeBytes: 0,
    engine: isDesktop ? 'DESKTOP_FS' : 'INDEXED_DB',
  });
  const [isChangingDbLocation, setIsChangingDbLocation] = useState(false);

  // Safety Snapshots & Backup History
  const [safetySnapshots, setSafetySnapshots] = useState<SafetySnapshotMeta[]>([]);
  const [backupHistory, setBackupHistory] = useState<BackupHistoryEntry[]>([]);
  const [isCreatingCheckpoint, setIsCreatingCheckpoint] = useState(false);
  const [rollingBackId, setRollingBackId] = useState<string | null>(null);

  // Export Modal State
  const [exportPassword, setExportPassword] = useState('');
  const [exportPasswordConfirm, setExportPasswordConfirm] = useState('');
  const [showExportPassword, setShowExportPassword] = useState(false);
  const [copiedPassphrase, setCopiedPassphrase] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportReceipt, setExportReceipt] = useState<{
    manifest: BackupManifest;
    fileName: string;
    byteSize: number;
  } | null>(null);

  // Restore Modal State
  const [isRestoreModalOpen, setIsRestoreModalOpen] = useState(false);
  const [isDragOverRestore, setIsDragOverRestore] = useState(false);
  const [restoreFileContent, setRestoreFileContent] = useState('');
  const [restoreFileName, setRestoreFileName] = useState('');
  const [restoreFileSize, setRestoreFileSize] = useState(0);
  const [envelopeInspection, setEnvelopeInspection] = useState<BackupEnvelopeInspection | null>(null);
  const [restorePassword, setRestorePassword] = useState('');
  const [showRestorePassword, setShowRestorePassword] = useState(false);
  const [unlockError, setUnlockError] = useState('');
  const [restoreValidation, setRestoreValidation] = useState<DryRunValidationResult | null>(null);
  const [isValidatingRestore, setIsValidatingRestore] = useState(false);
  const [restorePolicy, setRestorePolicy] = useState<BackupMergePolicy>('merge_keep_current');
  const [confirmReplaceChecked, setConfirmReplaceChecked] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreResultSummary, setRestoreResultSummary] = useState<RestoreResult | null>(null);

  // Controlled Factory Reset State
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [resetManifest, setResetManifest] = useState<DataDomainManifest | null>(null);
  const [createBackupBeforeReset, setCreateBackupBeforeReset] = useState(true);
  const [isResetting, setIsResetting] = useState(false);

  const refreshDiagnostics = useCallback(async () => {
    try {
      const [info, manifest, snaps] = await Promise.all([
        getDatabaseLocationInfo(),
        getDatabaseManifest(),
        listSafetySnapshots(),
      ]);
      setDbInfo(info);
      setLiveManifest(manifest);
      setSafetySnapshots(snaps);
      setBackupHistory(getBackupHistory());
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    refreshDiagnostics();
  }, [refreshDiagnostics, students?.length, staff?.length]);

  // Reset export receipt whenever modal opens fresh
  useEffect(() => {
    if (isExportModalOpen) {
      setExportReceipt(null);
      setCopiedPassphrase(false);
    }
  }, [isExportModalOpen]);

  // --- Database Location Handlers ---
  const handleSelectDbLocation = async () => {
    setIsChangingDbLocation(true);
    try {
      const res = await selectCustomDatabaseLocation();
      if (res.success && res.path) {
        await refreshDiagnostics();
        const msg = isBn
          ? `ডাটাবেজ সংরক্ষণ লোকেশন সফলভাবে পরিবর্তিত হয়েছে: ${res.directory || res.path}`
          : `Database storage location updated to: ${res.directory || res.path}`;
        toast.success(msg);
        emitFeedback('success', msg);
      } else if (!res.canceled && res.error) {
        toast.error(res.error);
        emitFeedback('error', res.error);
      }
    } catch {
      const msg = isBn
        ? 'ডাটাবেজ লোকেশন পরিবর্তন করা সম্ভব হয়নি।'
        : 'Failed to change database storage location.';
      toast.error(msg);
      emitFeedback('error', msg);
    } finally {
      setIsChangingDbLocation(false);
    }
  };

  const handleOpenFolder = async () => {
    const res = await openDatabaseFolder();
    if (!res.success && res.error) {
      toast.error(res.error);
      emitFeedback('error', res.error);
    }
  };

  // --- Export Backup Handlers ---
  const handleGeneratePassphrase = () => {
    const generated = generateStrongReadablePassphrase();
    setExportPassword(generated);
    setExportPasswordConfirm(generated);
    setShowExportPassword(true);
  };

  const handleCopyPassphrase = () => {
    if (!exportPassword) return;
    try {
      navigator.clipboard.writeText(exportPassword);
      setCopiedPassphrase(true);
      setTimeout(() => setCopiedPassphrase(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleExecuteExport = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanPass = (exportPassword || '').trim();
    const cleanConfirm = (exportPasswordConfirm || '').trim();

    if (cleanPass.length < 8) {
      const msg = isBn
        ? 'ব্যাকআপ এনক্রিপশনের জন্য কমপক্ষে ৮ অক্ষরের একটি শক্তিশালী পাসফ্রেজ দিন।'
        : 'Please enter a backup encryption passphrase of at least 8 characters.';
      toast.error(msg);
      return;
    }

    if (cleanPass !== cleanConfirm) {
      const msg = isBn
        ? 'উভয় ঘরে দেওয়া পাসফ্রেজ মেলেনি। অনুগ্রহ করে যাচাই করুন।'
        : 'Backup passphrases do not match. Please verify both fields.';
      toast.error(msg);
      return;
    }

    setIsExporting(true);
    try {
      const { serialized, manifest } = await createFullInstitutionBackup(cleanPass);
      const dateStr = new Date().toISOString().split('T')[0];
      const cleanEiin = (institution?.eiin || institution?.schoolCode || 'LOCAL').replace(
        /[^a-zA-Z0-9_-]/g,
        ''
      );
      const fileName = `Biddalok_Backup_${cleanEiin}_${dateStr}.bdlk`;

      const desktopApi = typeof window !== 'undefined' ? (window as any).desktopApi : null;
      if (isDesktop && desktopApi?.db?.saveBackupFile) {
        const token = typeof localStorage !== 'undefined' ? localStorage.getItem('sessionToken') || '' : '';
        const saveRes = await desktopApi.db.saveBackupFile(token, fileName, serialized);
        if (saveRes?.canceled) {
          setIsExporting(false);
          return;
        }
        if (!saveRes?.success) {
          throw new Error(saveRes?.error || 'Failed to write backup file to disk.');
        }
        const byteSize = Number(saveRes.byteSize) || serialized.length;

        recordBackupHistoryEntry({
          createdAtUTC: manifest.createdAtUTC,
          fileName,
          institutionName: manifest.institutionName,
          institutionIdentifier: manifest.institutionIdentifier,
          totalRecords: manifest.totalRecords,
          mediaFileCount: manifest.mediaFileCount || 0,
          checksumPrefix: (manifest.checksumSha256 || '').slice(0, 16),
          byteSize,
        });

        setExportReceipt({ manifest, fileName, byteSize });
        setExportPassword('');
        setExportPasswordConfirm('');
        await refreshDiagnostics();
        notifyBackupSaved();

        const successMsg = isBn
          ? `যাচাইকৃত এনক্রিপ্টেড ব্যাকআপ (${fmtNum(manifest.totalRecords, true)} টি রেকর্ড) সফলভাবে সংরক্ষিত হয়েছে।`
          : `Verified encrypted backup (${manifest.totalRecords} records, SHA-256 authentic) saved.`;
        emitFeedback('success', successMsg);
        return;
      }

      const blob = new Blob([serialized], { type: 'application/octet-stream' });
      const byteSize = blob.size;

      let savedViaPicker = false;
      if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
        try {
          const handle = await (window as any).showSaveFilePicker({
            suggestedName: fileName,
            types: [
              {
                description: 'Biddalok Encrypted Archive (.bdlk)',
                accept: {
                  'application/octet-stream': ['.bdlk', '.bak'],
                },
              },
            ],
          });
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
          savedViaPicker = true;
        } catch (pickerErr: any) {
          if (pickerErr?.name === 'AbortError') {
            setIsExporting(false);
            return;
          }
        }
      }

      if (!savedViaPicker) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }

      recordBackupHistoryEntry({
        createdAtUTC: manifest.createdAtUTC,
        fileName,
        institutionName: manifest.institutionName,
        institutionIdentifier: manifest.institutionIdentifier,
        totalRecords: manifest.totalRecords,
        mediaFileCount: manifest.mediaFileCount || 0,
        checksumPrefix: (manifest.checksumSha256 || '').slice(0, 16),
        byteSize,
      });

      setExportReceipt({ manifest, fileName, byteSize });
      setExportPassword('');
      setExportPasswordConfirm('');
      await refreshDiagnostics();
      notifyBackupSaved();

      const successMsg = isBn
        ? `যাচাইকৃত এনক্রিপ্টেড ব্যাকআপ (${fmtNum(manifest.totalRecords, true)} টি রেকর্ড) সফলভাবে সংরক্ষিত হয়েছে।`
        : `Verified encrypted backup (${manifest.totalRecords} records, SHA-256 authentic) saved.`;
      emitFeedback('success', successMsg);
    } catch (err: any) {
      const msg =
        err?.message ||
        (isBn ? 'ব্যাকআপ তৈরি করতে সমস্যা হয়েছে।' : 'Failed to create encrypted backup.');
      toast.error(msg);
      emitFeedback('error', msg);
    } finally {
      setIsExporting(false);
    }
  };

  // --- Restore File Inspection & Execution Handlers ---
  const processSelectedBackupFile = useCallback(
    async (file: File) => {
      try {
        const content = await file.text();
        setRestoreFileContent(content);
        setRestoreFileName(file.name);
        setRestoreFileSize(file.size);
        setRestorePassword('');
        setUnlockError('');
        setRestoreValidation(null);
        setRestoreResultSummary(null);
        setRestorePolicy('merge_keep_current');
        setConfirmReplaceChecked(false);

        const inspection = previewBackupEnvelope(content);
        setEnvelopeInspection(inspection);
        setIsRestoreModalOpen(true);

        // If archive does not require a password (legacy migration archive), run dry-run validation immediately
        if (inspection.isValidEnvelope && !inspection.requiresPassword) {
          setIsValidatingRestore(true);
          try {
            const val = await validateBackupArchive(content, '');
            setRestoreValidation(val);
            if (!val.isValid) {
              setUnlockError(val.errors?.[0] || 'Archive validation failed.');
            }
          } finally {
            setIsValidatingRestore(false);
          }
        }
      } catch (err: any) {
        toast.error(
          err?.message ||
            (isBn ? 'ব্যাকআপ ফাইল পড়তে সমস্যা হয়েছে।' : 'Could not read selected backup file.')
        );
      }
    },
    [isBn]
  );

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file) return;
    await processSelectedBackupFile(file);
  };

  const handleDropBackupFile = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverRestore(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processSelectedBackupFile(file);
  };

  const handleUnlockAndValidate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!restoreFileContent) return;

    const cleanPass = restorePassword.trim();
    if (envelopeInspection?.requiresPassword && !cleanPass) {
      setUnlockError(
        isBn
          ? 'আর্কাইভটি আনলক করতে ব্যাকআপ এনক্রিপশন পাসফ্রেজ লিখুন।'
          : 'Enter the backup encryption passphrase to unlock and verify this archive.'
      );
      return;
    }

    setIsValidatingRestore(true);
    setUnlockError('');
    try {
      const validation = await validateBackupArchive(restoreFileContent, cleanPass);
      if (validation.isValid) {
        setRestoreValidation(validation);
        setUnlockError('');
      } else {
        setRestoreValidation(null);
        const rawErr = validation.errors?.[0] || '';
        setUnlockError(
          rawErr.includes('Decryption failed')
            ? isBn
              ? 'পাসফ্রেজ সঠিক নয় অথবা ব্যাকআপ ফাইলটি ক্ষতিগ্রস্ত হয়েছে। সঠিক পাসফ্রেজ দিয়ে পুনরায় চেষ্টা করুন।'
              : 'Incorrect backup passphrase or tampered archive. Please verify your passphrase.'
            : rawErr || (isBn ? 'ব্যাকআপ ফাইল যাচাই ব্যর্থ হয়েছে।' : 'Backup verification failed.')
        );
      }
    } catch (err: any) {
      setUnlockError(
        err?.message || (isBn ? 'ডিক্রিপশন যাচাই ব্যর্থ হয়েছে।' : 'Decryption verification failed.')
      );
    } finally {
      setIsValidatingRestore(false);
    }
  };

  const handleExecuteRestore = async () => {
    if (!restoreValidation?.isValid) return;
    if (restorePolicy === 'replace' && !confirmReplaceChecked) {
      toast.error(
        isBn
          ? 'সম্পূর্ণ প্রতিস্থাপন নিশ্চিত করতে নিচের চেকবক্সে টিক দিন।'
          : 'Please tick the confirmation checkbox before executing a complete replace.'
      );
      return;
    }

    setIsRestoring(true);
    try {
      const result = await restoreInstitutionFromBackup(restoreValidation, {
        mergePolicy: restorePolicy,
        createEmergencyBackupFirst: true,
      });

      if (result.success) {
        setRestoreResultSummary(result);
        await refreshDiagnostics();
        notifyBackupRestored();
        const totalDone = result.restoredCount ?? 0;
        const msg = isBn
          ? `ডাটাবেজ রিস্টোর সফলভাবে সম্পন্ন হয়েছে (মোট ${fmtNum(totalDone, true)} টি রেকর্ড প্রসেসকৃত)।`
          : `Database restore completed successfully (${totalDone} records processed).`;
        emitFeedback('success', msg);
      } else {
        const errMsg =
          result.error || (isBn ? 'ডাটাবেজ রিস্টোর ব্যর্থ হয়েছে।' : 'Database restore failed.');
        toast.error(errMsg);
        emitFeedback('error', errMsg);
      }
    } catch (err: any) {
      const errMsg =
        err?.message || (isBn ? 'রিস্টোর চলাকালীন ত্রুটি ঘটেছে।' : 'Error during restore.');
      toast.error(errMsg);
      emitFeedback('error', errMsg);
    } finally {
      setIsRestoring(false);
    }
  };

  // --- Safety Snapshots Handlers ---
  const handleCreateManualCheckpoint = async () => {
    setIsCreatingCheckpoint(true);
    try {
      const snap = await createLocalSafetySnapshot('MANUAL_CHECKPOINT');
      if (snap) {
        await refreshDiagnostics();
        toast.success(
          isBn
            ? `লোকাল সেফটি চেকপয়েন্ট সংরক্ষিত হয়েছে (${fmtNum(snap.totalRecords, true)} টি রেকর্ড)।`
            : `Local safety checkpoint saved (${snap.totalRecords} records).`
        );
      } else {
        toast.error(isBn ? 'চেকপয়েন্ট তৈরি করা যায়নি।' : 'Could not create safety checkpoint.');
      }
    } finally {
      setIsCreatingCheckpoint(false);
    }
  };

  const handleRollbackSnapshot = async (snap: SafetySnapshotMeta) => {
    const confirmMsg = isBn
      ? `আপনি কি নিশ্চিত যে "${new Date(snap.createdAtUTC).toLocaleString()}" সময়ের সেফটি স্ন্যাপশটে (${fmtNum(snap.totalRecords, true)} টি রেকর্ড) সম্পূর্ণ ডাটাবেজ ফিরিয়ে নিতে চান?`
      : `Restore entire database back to safety snapshot from ${new Date(snap.createdAtUTC).toLocaleString()} (${snap.totalRecords} records)?`;
    if (!window.confirm(confirmMsg)) return;

    setRollingBackId(snap.id);
    try {
      const res = await restoreFromSafetySnapshot(snap.id);
      if (res.success) {
        await refreshDiagnostics();
        notifyBackupRestored();
        const msg = isBn
          ? `সেফটি স্ন্যাপশট সফলভাবে পুনরুদ্ধার করা হয়েছে (${fmtNum(res.restoredCount || 0, true)} টি রেকর্ড)।`
          : `Safety snapshot restored (${res.restoredCount || 0} records).`;
        emitFeedback('success', msg);
      } else {
        toast.error(res.error || (isBn ? 'পুনরুদ্ধার ব্যর্থ হয়েছে।' : 'Rollback failed.'));
      }
    } finally {
      setRollingBackId(null);
    }
  };

  const handleDeleteSnapshot = async (snapId: string) => {
    await deleteSafetySnapshot(snapId);
    await refreshDiagnostics();
  };

  // --- Factory Reset Handler ---
  const handleExecuteFactoryReset = async () => {
    setIsResetting(true);
    try {
      const res = await executeControlledReset({ createBackupFirst: createBackupBeforeReset });
      if (res.success) {
        try {
          sessionStorage.clear();
          localStorage.removeItem('isOnboarded');
        } catch {}
        const msg = isBn
          ? `ডাটাবেজ সফলভাবে রিসেট ও যাচাই সম্পন্ন হয়েছে। মোট ${fmtNum(res.preResetManifest.totalRecords, true)} টি রেকর্ড পরিচ্ছন্ন করা হয়েছে।`
          : `Database reset and verified. Cleaned ${res.preResetManifest.totalRecords} records across all domains.`;
        emitFeedback('success', msg);
        setTimeout(() => {
          window.location.reload();
        }, 700);
      } else {
        const msg = isBn
          ? `রিসেট সতর্কীকরণ: ${res.error || 'কিছু ডাটা অবশিষ্ট রয়েছে'}`
          : `Reset warning: ${res.error || 'Residual records remained'}`;
        toast.error(msg);
        emitFeedback('error', msg);
        setIsResetting(false);
      }
    } catch (err: any) {
      const msg =
        err?.message ||
        (isBn ? 'ফ্যাক্টরি রিসেট চলাকালীন ত্রুটি ঘটেছে।' : 'Factory reset encountered an error.');
      toast.error(msg);
      emitFeedback('error', msg);
      setIsResetting(false);
    }
  };

  const lastBackup = backupHistory[0] || null;
  const totalScholarshipRecords =
    (scholarships?.length || 0) +
    (hspStipends?.length || 0) +
    (otherScholarships?.length || 0) +
    (liveManifest?.stipendApplicationsCount || 0);
  const totalFinanceRecords =
    (liveManifest?.financialTransactionsCount || 0) + (liveManifest?.accountingEntriesCount || 0);
  const totalCertRecords =
    (liveManifest?.testimonialsCount || 0) + (liveManifest?.transferCertificatesCount || 0);

  // Domain conflict rows that have incoming or existing records
  const breakdownEntries = Object.entries(restoreValidation?.conflictSummary?.domainBreakdown || {})
    .filter(([, stat]) => stat.incoming > 0 || stat.overlappingIds > 0)
    .sort((a, b) => b[1].incoming - a[1].incoming);

  return (
    <div className="space-y-6">
      {/* 1. Authoritative Domain Inventory & Backup Health Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Database className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>
                {isBn
                  ? 'লাইভ প্রাতিষ্ঠানিক ডাটাবেজ ইনভেন্টরি'
                  : 'Live Institutional Database Inventory'}
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {institution?.nameBn || institution?.name || (isBn ? 'বিদ্যালোক ইআরপি' : 'Biddalok ERP')}
              {institution?.eiin ? ` • EIIN: ${fmtNum(institution.eiin, isBn)}` : ''}
            </p>
          </div>

          {/* Last Backup Health Indicator */}
          <div
            className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-2 ${
              lastBackup
                ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300'
                : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300'
            }`}
          >
            {lastBackup ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <span className="font-bold block">
                    {isBn ? 'সর্বশেষ যাচাইকৃত ব্যাকআপ' : 'Last Verified Backup'}
                  </span>
                  <span className="text-[11px] opacity-85">
                    {new Date(lastBackup.createdAtUTC).toLocaleString()} •{' '}
                    {fmtNum(lastBackup.totalRecords, isBn)} {isBn ? 'রেকর্ড' : 'records'}
                  </span>
                </div>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <div>
                  <span className="font-bold block">
                    {isBn ? 'ব্যাকআপ অনুস্মারক' : 'Backup Reminder'}
                  </span>
                  <span className="text-[11px] opacity-90">
                    {isBn
                      ? 'এখনো কোনো এনক্রিপ্টেড (.bdlk) ব্যাকআপ ডাউনলোড করা হয়নি'
                      : 'No encrypted (.bdlk) backup exported on this browser/device yet'}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 block">
              {isBn ? 'শিক্ষার্থী' : 'Students'}
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
              {fmtNum(liveManifest?.studentsCount ?? students?.length ?? 0, isBn)}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 block">
              {isBn ? 'শিক্ষক ও স্টাফ' : 'Teachers & Staff'}
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
              {fmtNum(liveManifest?.staffCount ?? staff?.length ?? 0, isBn)}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 block">
              {isBn ? 'পরীক্ষার ফলাফল' : 'Exam Results'}
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
              {fmtNum(liveManifest?.examResultsCount ?? 0, isBn)}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 block">
              {isBn ? 'আর্থিক ও জার্নাল' : 'Finance & Ledger'}
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
              {fmtNum(totalFinanceRecords, isBn)}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 block">
              {isBn ? 'প্রশংসাপত্র ও TC' : 'Testimonials & TC'}
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
              {fmtNum(totalCertRecords, isBn)}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 block">
              {isBn ? 'উপবৃত্তি ও বৃত্তি' : 'Stipends & Grants'}
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
              {fmtNum(totalScholarshipRecords, isBn)}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Core Operations: Full Encrypted Backup (.bdlk) & Staged Transactional Restore */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Export Backup Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs flex flex-col justify-between space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/80 flex items-center justify-center">
                <Download className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-lg">
                AES-256-GCM • .bdlk
              </span>
            </div>

            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {isBn
                ? 'সম্পূর্ণ প্রাতিষ্ঠানিক ব্যাকআপ তৈরি করুন'
                : 'Export Full Encrypted Institution Backup'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {isBn
                ? 'শিক্ষার্থী, শিক্ষক, পরীক্ষার ফলাফল, আর্থিক লেজার, প্রশংসাপত্র, ছাড়পত্র (TC), HSP উপবৃত্তি, সহশিক্ষা কার্যক্রম, লোগো, নথিপত্র এবং সকল প্রিন্ট সেটিংস একক এনক্রিপ্টেড (.bdlk) ফাইলে সংরক্ষণ করুন।'
                : 'Packages all 60+ relational tables, accounting journals, certificates, HSP stipends, uploaded documents/logos, and print studio settings into a single SHA-256 verified .bdlk archive.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsExportModalOpen(true)}
            className="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {isBn ? 'এনক্রিপ্টেড ব্যাকআপ ডাউনলোড করুন (.bdlk)' : 'Create & Download Backup (.bdlk)'}
            </span>
          </button>
        </div>

        {/* Restore Backup Card (Click or Drag & Drop) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOverRestore(true);
          }}
          onDragLeave={() => setIsDragOverRestore(false)}
          onDrop={handleDropBackupFile}
          className={`bg-white dark:bg-slate-900 rounded-2xl border p-6 shadow-xs flex flex-col justify-between space-y-5 transition-all ${
            isDragOverRestore
              ? 'border-indigo-500 ring-2 ring-indigo-500/30 bg-indigo-50/30 dark:bg-indigo-950/20'
              : 'border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/80 flex items-center justify-center">
                <Upload className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-mono font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 px-2.5 py-1 rounded-lg">
                .bdlk • .bak • .json
              </span>
            </div>

            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {isBn
                ? 'ব্যাকআপ যাচাই ও ডাটাবেজ রিস্টোর'
                : 'Verify Archive & Restore Database'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {isBn
                ? 'পূর্বে সংরক্ষিত ব্যাকআপ ফাইল নির্বাচন বা ড্র্যাগ-অ্যান্ড-ড্রপ করুন। রিস্টোরের পূর্বে স্বয়ংক্রিয়ভাবে SHA-256 চেকসাম ও কনফ্লিক্ট রিপোর্ট দেখানো হবে এবং বর্তমান ডাটার একটি সেফটি স্ন্যাপশট সংরক্ষিত থাকবে।'
                : 'Select or drag-and-drop a backup archive. Runs non-destructive dry-run checksum & conflict analysis first, and saves an automatic local safety snapshot before committing.'}
            </p>
          </div>

          <div>
            <input
              type="file"
              ref={fileInputRef}
              accept=".bdlk,.bak,.json"
              onChange={handleFileInputChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>
                {isBn
                  ? 'ব্যাকআপ ফাইল নির্বাচন করুন (.bdlk / .bak)'
                  : 'Select Backup Archive (.bdlk / .bak)'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Automatic Local Safety Snapshots & Quick Rollback Vault */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/70 flex items-center justify-center shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                {isBn
                  ? 'লোকাল সেফটি স্ন্যাপশট ভল্ট (তাৎক্ষণিক রোলব্যাক)'
                  : 'Local Safety Snapshots (Instant Rollback Vault)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isBn
                  ? 'যেকোনো রিস্টোর বা রিসেটের পূর্বে স্বয়ংক্রিয়ভাবে সর্বশেষ ৫টি সেফটি স্ন্যাপশট সংরক্ষিত থাকে।'
                  : 'Automatically retains the 5 most recent pre-restore, pre-reset, or manual checkpoints on this device.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isCreatingCheckpoint}
            onClick={handleCreateManualCheckpoint}
            className="px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 shrink-0"
          >
            {isCreatingCheckpoint ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Shield className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            )}
            <span>{isBn ? 'তাৎক্ষণিক চেকপয়েন্ট রাখুন' : 'Save Quick Checkpoint'}</span>
          </button>
        </div>

        {safetySnapshots.length === 0 ? (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
            {isBn
              ? 'বর্তমানে কোনো লোকাল সেফটি স্ন্যাপশট নেই। রিস্টোর বা রিসেট করার সময় এটি স্বয়ংক্রিয়ভাবে তৈরি হবে।'
              : 'No local safety snapshots yet. Snapshots are created automatically prior to any restore or reset.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/70 dark:border-slate-800 rounded-xl overflow-hidden">
            {safetySnapshots.map((snap) => {
              const reasonLabel =
                snap.reason === 'PRE_RESTORE'
                  ? isBn
                    ? 'রিস্টোর-পূর্ব সেফটি ব্যাকআপ'
                    : 'Pre-Restore Safety Snapshot'
                  : snap.reason === 'PRE_RESET'
                    ? isBn
                      ? 'রিসেট-পূর্ব সেফটি ব্যাকআপ'
                      : 'Pre-Reset Safety Snapshot'
                    : isBn
                      ? 'ম্যানুয়াল চেকপয়েন্ট'
                      : 'Manual Checkpoint';
              const isBusy = rollingBackId === snap.id;
              return (
                <div
                  key={snap.id}
                  className="p-3 sm:px-4 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        {reasonLabel}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {fmtNum(snap.totalRecords, isBn)} {isBn ? 'রেকর্ড' : 'records'}
                      </span>
                      {snap.mediaCount > 0 && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                          {fmtNum(snap.mediaCount, isBn)} {isBn ? 'ফাইল' : 'files'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-2">
                      <Clock className="w-3 h-3" />
                      <span>{new Date(snap.createdAtUTC).toLocaleString()}</span>
                      <span>•</span>
                      <span>{snap.institutionName}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRollbackSnapshot(snap)}
                      className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {isBusy ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" />
                      )}
                      <span>{isBn ? 'এই অবস্থায় ফিরুন' : 'Rollback'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteSnapshot(snap.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      title={isBn ? 'মুছুন' : 'Delete'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Database Storage Engine & Physical Location Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/80 flex items-center justify-center shrink-0">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span>{isBn ? 'ডাটাবেজ স্টোরেজ ইঞ্জিন ও লোকেশন' : 'Database Storage Engine & Location'}</span>
                <span className="bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold px-2 py-0.5 rounded-md">
                  {isDesktop
                    ? isBn
                      ? 'ডেস্কটপ মোড (SQLite + IndexedDB)'
                      : 'Desktop Hybrid (SQLite + IndexedDB)'
                    : isBn
                      ? 'ব্রাউজার অফলাইন মোড (IndexedDB)'
                      : 'Offline Web Mode (IndexedDB)'}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isDesktop
                  ? isBn
                    ? 'আপনার কম্পিউটারের নিরাপদ লোকাল ড্রাইভে ডাটাবেজ সংরক্ষিত হচ্ছে।'
                    : 'Institutional SQLite database is stored durably on your local drive with WAL journaling.'
                  : isBn
                    ? 'ব্রাউজারের স্থায়ী অফলাইন স্টোরেজে (IndexedDB) সকল ডাটা নিরাপদে সংরক্ষিত রয়েছে।'
                    : 'All institutional data is persisted in browser IndexedDB storage.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isDesktop ? (
              <>
                <button
                  type="button"
                  onClick={handleOpenFolder}
                  className="px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>{isBn ? 'ফোল্ডার খুলুন' : 'Open Folder'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSelectDbLocation}
                  disabled={isChangingDbLocation}
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  <FolderCheck className="w-3.5 h-3.5" />
                  <span>
                    {isChangingDbLocation
                      ? isBn
                        ? 'নির্বাচন হচ্ছে...'
                        : 'Selecting...'
                      : isBn
                        ? 'ড্রাইভ/ফোল্ডার পরিবর্তন'
                        : 'Change Drive/Folder'}
                  </span>
                </button>
              </>
            ) : (
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
                {isBn ? 'ব্যবহৃত স্টোরেজ: ' : 'Storage Used: '}
                {formatBytes(dbInfo.sizeBytes, isBn)}
              </span>
            )}
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-950/60 rounded-xl p-3 border border-slate-200/60 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="font-semibold text-slate-400 uppercase tracking-wider shrink-0">
              {isBn ? 'স্টোরেজ পাথ:' : 'Active Path:'}
            </span>
            <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400 truncate select-all">
              {dbInfo.path || 'indexeddb://biddalok/BiddalokDB'}
            </span>
          </div>
          {dbInfo.sizeBytes > 0 && (
            <span className="text-[11px] font-mono text-slate-500 shrink-0">
              {formatBytes(dbInfo.sizeBytes, isBn)}
            </span>
          )}
        </div>
      </div>

      {/* 5. Controlled Danger Zone: Re-run Onboarding / Sample Reset / Factory Wipe */}
      <div className="bg-rose-50/40 dark:bg-rose-950/20 rounded-2xl border border-rose-200/70 dark:border-rose-900/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-bold text-rose-900 dark:text-rose-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-600" />
            <span>{isBn ? 'ডাটা রিসেট ও ফ্যাক্টরি ওয়াইপ' : 'Controlled Data Reset & Factory Wipe'}</span>
          </h4>
          <p className="text-xs text-rose-700/80 dark:text-rose-400/80 mt-0.5">
            {isBn
              ? 'সতর্কতা: ফ্যাক্টরি ওয়াইপ বর্তমান ডিভাইসের লোকাল ডাটাবেজ সম্পূর্ণ মুছে ফেলবে (ঐচ্ছিক সেফটি স্ন্যাপশটসহ)।'
              : 'Warning: Factory wipe clears all local institutional records (with optional pre-reset safety snapshot).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  isBn
                    ? 'আপনি কি প্রতিষ্ঠান সেটআপ উইজার্ড পুনরায় চালু করতে চান?'
                    : 'Do you want to re-run the institution onboarding wizard?'
                )
              ) {
                useAuthStore.getState().setIsOnboarded(false);
              }
            }}
            className="px-3.5 py-2 text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800 rounded-xl transition-all cursor-pointer"
          >
            {isBn ? 'অনবোর্ডিং উইজার্ড' : 'Run Onboarding'}
          </button>

          <button
            type="button"
            onClick={async () => {
              if (
                window.confirm(
                  isBn
                    ? 'ডাটাবেজটি কি ডিফল্ট প্রাথমিক অবস্থায় রিসেট করতে চান? (পূর্বে একটি সেফটি চেকপয়েন্ট রাখা হবে)'
                    : 'Reset database to clean initial defaults? (A safety checkpoint will be saved first)'
                )
              ) {
                await createLocalSafetySnapshot('PRE_RESET');
                resetToDefaults();
                await refreshDiagnostics();
                emitFeedback(
                  'success',
                  isBn ? 'ডাটাবেজ প্রাথমিক অবস্থায় রিসেট হয়েছে।' : 'Database reset to clean defaults.'
                );
              }
            }}
            className="px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl transition-all cursor-pointer"
          >
            {isBn ? 'ডিফল্ট রিসেট' : 'Default Reset'}
          </button>

          <button
            type="button"
            onClick={async () => {
              const manifest = await getDatabaseManifest();
              setResetManifest(manifest);
              setIsResetConfirmOpen(true);
            }}
            className="px-3.5 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-all cursor-pointer"
          >
            {isBn ? 'ফ্যাক্টরি ওয়াইপ' : 'Factory Wipe'}
          </button>
        </div>
      </div>

      {/* =====================================================================
          MODAL 1: AUTHENTICATED ENCRYPTED BACKUP EXPORT (.bdlk)
      ===================================================================== */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 rounded-xl text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {isBn
                    ? 'অথেনটিকেটেড এনক্রিপ্টেড ব্যাকআপ (.bdlk)'
                    : 'Authenticated Encrypted Institution Backup (.bdlk)'}
                </h3>
                <span className="text-[11px] text-slate-500 font-medium">
                  AES-256-GCM • PBKDF2-SHA-256 (100,000 Iterations) • SHA-256 Verified
                </span>
              </div>
            </div>

            {!exportReceipt ? (
              <form onSubmit={handleExecuteExport} className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isBn
                    ? 'আপনার প্রতিষ্ঠানের সকল গোপনীয় তথ্য (শিক্ষার্থী, NID/জন্মনিবন্ধন, আর্থিক হিসাব ও ফলাফল) সামরিক মানের AES-256-GCM এনক্রিপশনে সুরক্ষিত থাকবে। পরবর্তীতে রিস্টোর করার জন্য এই পাসফ্রেজটি যত্নসহকারে সংরক্ষণ করুন।'
                    : 'Your entire institutional database and binary documents will be encrypted with AES-256-GCM. Store this passphrase safely — it is required whenever you restore this archive.'}
                </p>

                <div className="space-y-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-indigo-600" />
                      <span>
                        {isBn
                          ? 'ব্যাকআপ এনক্রিপশন পাসফ্রেজ (ন্যূনতম ৮ অক্ষর) *'
                          : 'Backup Encryption Passphrase (Min. 8 chars) *'}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={handleGeneratePassphrase}
                      className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isBn ? 'শক্তিশালী কী তৈরি করুন' : 'Generate Key'}</span>
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showExportPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={exportPassword}
                        onChange={(e) => setExportPassword(e.target.value)}
                        placeholder={
                          isBn ? 'কমপক্ষে ৮ অক্ষরের পাসফ্রেজ লিখুন...' : 'Enter strong passphrase...'
                        }
                        className="w-full text-xs px-3 py-2.5 pr-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowExportPassword(!showExportPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showExportPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    {exportPassword.length >= 8 && (
                      <button
                        type="button"
                        onClick={handleCopyPassphrase}
                        className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        title={isBn ? 'কপি করুন' : 'Copy'}
                      >
                        {copiedPassphrase ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block mb-1">
                      {isBn ? 'পাসফ্রেজ পুনরায় নিশ্চিত করুন *' : 'Confirm Backup Passphrase *'}
                    </label>
                    <input
                      type={showExportPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={exportPasswordConfirm}
                      onChange={(e) => setExportPasswordConfirm(e.target.value)}
                      placeholder={
                        isBn ? 'একই পাসফ্রেজ পুনরায় লিখুন...' : 'Re-enter passphrase to confirm...'
                      }
                      className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-[11px]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>
                    {isBn
                      ? 'ডাউনলোডের পূর্বেই ফাইলটি মেমোরিতে ডিক্রিপ্ট ও SHA-256 চেকসাম মিলিয়ে স্বয়ংক্রিয়ভাবে যাচাই করা হবে।'
                      : 'Archive undergoes an automatic decrypt & SHA-256 integrity dry-run before saving to disk.'}
                  </span>
                </div>

                <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => setIsExportModalOpen(false)}
                    className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isBn ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={isExporting}
                    className="px-4 py-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isExporting ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>{isBn ? 'এনক্রিপ্ট ও যাচাই হচ্ছে...' : 'Encrypting & Verifying...'}</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>{isBn ? 'ব্যাকআপ তৈরি ও ডাউনলোড' : 'Generate & Download .bdlk'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>
                      {isBn
                        ? 'ব্যাকআপ সফলভাবে যাচাই ও সংরক্ষিত হয়েছে!'
                        : 'Backup Verified & Saved Successfully!'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slate-700 dark:text-slate-300">
                    <div>
                      <span className="text-slate-400 block">{isBn ? 'ফাইলের নাম' : 'File Name'}</span>
                      <strong className="font-mono break-all">{exportReceipt.fileName}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isBn ? 'ফাইলের আকার' : 'Archive Size'}</span>
                      <strong>{formatBytes(exportReceipt.byteSize, isBn)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isBn ? 'মোট রেকর্ড' : 'Total Records'}</span>
                      <strong>{fmtNum(exportReceipt.manifest.totalRecords, isBn)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">
                        {isBn ? 'সংযুক্ত মিডিয়া/নথি' : 'Attached Documents'}
                      </span>
                      <strong>{fmtNum(exportReceipt.manifest.mediaFileCount || 0, isBn)}</strong>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400 block">SHA-256 Digest</span>
                      <code className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 break-all">
                        {exportReceipt.manifest.checksumSha256}
                      </code>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setIsExportModalOpen(false)}
                    className="px-5 py-2 text-xs font-bold bg-slate-900 dark:bg-indigo-600 text-white rounded-xl cursor-pointer"
                  >
                    {isBn ? 'সম্পন্ন' : 'Done'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: TWO-STAGE DRY-RUN VALIDATION & TRANSACTIONAL RESTORE
      ===================================================================== */}
      {isRestoreModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/50 rounded-xl text-indigo-600 dark:text-indigo-400">
                  <FileArchive className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {isBn
                      ? 'ব্যাকআপ যাচাই ও রিস্টোর উইজার্ড'
                      : 'Backup Integrity Verification & Restore'}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {restoreFileName} ({formatBytes(restoreFileSize, isBn)})
                  </p>
                </div>
              </div>
            </div>

            {/* Invalid Archive Envelope */}
            {envelopeInspection && !envelopeInspection.isValidEnvelope && (
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">
                    {isBn ? 'অবৈধ বা ক্ষতিগ্রস্ত ব্যাকআপ ফাইল' : 'Invalid or Corrupt Backup File'}
                  </p>
                  <p>{envelopeInspection.error}</p>
                </div>
              </div>
            )}

            {/* STAGE 1: Envelope Header Preview + Passphrase Unlock (Before Decryption) */}
            {envelopeInspection?.isValidEnvelope && !restoreValidation?.isValid && (
              <div className="space-y-4">
                {envelopeInspection.manifest && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        <Shield className="w-4 h-4 text-indigo-600" />
                        {isBn ? 'আর্কাইভ ম্যানিফেস্ট প্রিভিউ' : 'Archive Manifest Preview'}
                      </span>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold">
                        {envelopeInspection.manifest.encryptionMetadata?.algorithm || 'AES-256-GCM'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                      <div>
                        <span className="text-slate-400 block">{isBn ? 'প্রতিষ্ঠান' : 'Institution'}</span>
                        <strong className="text-slate-800 dark:text-slate-100">
                          {envelopeInspection.manifest.institutionName || 'Biddalok'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">EIIN / ID</span>
                        <strong className="text-slate-800 dark:text-slate-100 font-mono">
                          {envelopeInspection.manifest.institutionIdentifier || 'N/A'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">{isBn ? 'মোট রেকর্ড' : 'Total Records'}</span>
                        <strong className="text-slate-800 dark:text-slate-100">
                          {fmtNum(envelopeInspection.manifest.totalRecords, isBn)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">{isBn ? 'তৈরির সময়' : 'Created At'}</span>
                        <strong className="text-slate-800 dark:text-slate-100">
                          {envelopeInspection.manifest.createdAtUTC
                            ? new Date(envelopeInspection.manifest.createdAtUTC).toLocaleDateString()
                            : 'N/A'}
                        </strong>
                      </div>
                    </div>
                  </div>
                )}

                {envelopeInspection.requiresPassword && (
                  <form
                    onSubmit={handleUnlockAndValidate}
                    className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/70 space-y-3"
                  >
                    <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Key className="w-4 h-4 text-indigo-600" />
                      <span>
                        {isBn
                          ? 'আর্কাইভ আনলক ও চেকসাম যাচাই করতে ব্যাকআপ পাসফ্রেজ দিন'
                          : 'Enter Backup Passphrase to Decrypt & Run Dry-Run Check'}
                      </span>
                    </label>

                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <input
                          type={showRestorePassword ? 'text' : 'password'}
                          autoFocus
                          value={restorePassword}
                          onChange={(e) => setRestorePassword(e.target.value)}
                          placeholder={isBn ? 'ব্যাকআপ পাসফ্রেজ লিখুন...' : 'Enter backup passphrase...'}
                          className="w-full text-xs px-3 py-2.5 pr-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRestorePassword(!showRestorePassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          {showRestorePassword ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <button
                        type="submit"
                        disabled={isValidatingRestore}
                        className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg cursor-pointer transition-all flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {isValidatingRestore ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>{isBn ? 'যাচাই হচ্ছে...' : 'Verifying...'}</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{isBn ? 'আনলক ও যাচাই করুন' : 'Unlock & Verify'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {unlockError && (
                      <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{unlockError}</span>
                      </div>
                    )}
                  </form>
                )}

                {isValidatingRestore && !envelopeInspection.requiresPassword && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                    <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
                    <span>{isBn ? 'ব্যাকআপ ফাইল যাচাই করা হচ্ছে...' : 'Validating backup archive...'}</span>
                  </div>
                )}
              </div>
            )}

            {/* STAGE 2: Verified Dry-Run Conflict Breakdown & 3-Policy Selection */}
            {restoreValidation?.isValid && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-200">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      {restoreValidation.isLegacy
                        ? isBn
                          ? 'লিগ্যাসি ব্যাকআপ যাচাইকৃত (স্বয়ংক্রিয় মাইগ্রেশন প্রস্তুত)'
                          : 'Legacy Archive Verified (Ready for Migration)'
                        : isBn
                          ? 'ক্রিপ্টোগ্রাফিক SHA-256 চেকসাম ও অথেনটিসিটি যাচাইকৃত'
                          : 'Cryptographic AES-256-GCM & SHA-256 Integrity Verified'}
                    </span>
                    <span className="font-mono text-[10px] bg-emerald-100 dark:bg-emerald-900 px-2 py-0.5 rounded">
                      v{restoreValidation.manifest?.appVersion || '1.1.0'} • Schema{' '}
                      {restoreValidation.manifest?.schemaVersion || 6}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-700 dark:text-slate-300 pt-1">
                    <div>
                      <span className="text-slate-400 block">{isBn ? 'প্রতিষ্ঠান' : 'Institution'}</span>
                      <strong>{restoreValidation.manifest?.institutionName || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isBn ? 'আর্কাইভ রেকর্ড' : 'Archive Records'}</span>
                      <strong>{fmtNum(restoreValidation.manifest?.totalRecords || 0, isBn)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isBn ? 'নতুন রেকর্ড' : 'Net New Records'}</span>
                      <strong className="text-indigo-700 dark:text-indigo-300">
                        {fmtNum(restoreValidation.conflictSummary?.newRecordCount || 0, isBn)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isBn ? 'মিলে যাওয়া আইডি' : 'Matching IDs'}</span>
                      <strong className="text-amber-700 dark:text-amber-300">
                        {fmtNum(restoreValidation.conflictSummary?.overwriteCount || 0, isBn)}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Domain Breakdown Table */}
                {breakdownEntries.length > 0 && (
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    <div className="bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span>{isBn ? 'ডোমেইন ভিত্তিক ড্রাই-রান বিশ্লেষণ' : 'Domain-by-Domain Dry-Run Diff'}</span>
                      <span>
                        {fmtNum(breakdownEntries.length, isBn)} {isBn ? 'টি সক্রিয় ডোমেইন' : 'active domains'}
                      </span>
                    </div>
                    <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                      {breakdownEntries.map(([domainKey, stat]) => {
                        const label = DOMAIN_LABELS[domainKey]
                          ? isBn
                            ? DOMAIN_LABELS[domainKey].bn
                            : DOMAIN_LABELS[domainKey].en
                          : domainKey;
                        return (
                          <div
                            key={domainKey}
                            className="px-3.5 py-2 flex items-center justify-between gap-2 bg-white dark:bg-slate-900"
                          >
                            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {label}
                            </span>
                            <div className="flex items-center gap-3 shrink-0 font-mono">
                              <span className="text-slate-600 dark:text-slate-400">
                                {isBn ? 'ব্যাকআপ:' : 'In:'} <strong>{fmtNum(stat.incoming, isBn)}</strong>
                              </span>
                              <span className="text-emerald-700 dark:text-emerald-400">
                                {isBn ? 'নতুন:' : 'New:'} <strong>+{fmtNum(stat.newRecords, isBn)}</strong>
                              </span>
                              {stat.overlappingIds > 0 && (
                                <span className="text-amber-700 dark:text-amber-400">
                                  {isBn ? 'মিল:' : 'Match:'} <strong>{fmtNum(stat.overlappingIds, isBn)}</strong>
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3 Explicit Restore Policy Options */}
                {!restoreResultSummary && (
                  <div className="space-y-2.5">
                    <label className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                      {isBn ? 'রিস্টোর পলিসি নির্বাচন করুন' : 'Select Transactional Restore Policy'}
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {/* Policy 1: merge_keep_current */}
                      <label
                        className={`p-3 rounded-xl border cursor-pointer flex flex-col justify-between transition-all ${
                          restorePolicy === 'merge_keep_current'
                            ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30 ring-1 ring-emerald-500'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="restorePolicy"
                              checked={restorePolicy === 'merge_keep_current'}
                              onChange={() => setRestorePolicy('merge_keep_current')}
                              className="text-emerald-600 cursor-pointer"
                            />
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                              <Shield className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              {isBn ? 'নিরাপদ মার্জ (বর্তমান অক্ষত)' : 'Safe Merge (Keep Current)'}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                            {isBn
                              ? 'বর্তমানের কোনো রেকর্ড পরিবর্তন করবে না; শুধু অনুপস্থিত নতুন রেকর্ডগুলো যোগ করবে।'
                              : 'Never overwrites existing records; inserts only missing records from backup.'}
                          </p>
                        </div>
                      </label>

                      {/* Policy 2: merge_overwrite */}
                      <label
                        className={`p-3 rounded-xl border cursor-pointer flex flex-col justify-between transition-all ${
                          restorePolicy === 'merge_overwrite'
                            ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 ring-1 ring-indigo-500'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="restorePolicy"
                              checked={restorePolicy === 'merge_overwrite'}
                              onChange={() => setRestorePolicy('merge_overwrite')}
                              className="text-indigo-600 cursor-pointer"
                            />
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                              <GitMerge className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                              {isBn ? 'আপডেট মার্জ (ব্যাকআপ অগ্রাধিকার)' : 'Update Merge (Overwrite)'}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                            {isBn
                              ? 'বর্তমানের অতিরিক্ত রেকর্ড রেখে মিল থাকা রেকর্ডগুলো ব্যাকআপ দিয়ে আপডেট করবে।'
                              : 'Preserves extra live records while updating matching IDs with backup values.'}
                          </p>
                        </div>
                      </label>

                      {/* Policy 3: replace */}
                      <label
                        className={`p-3 rounded-xl border cursor-pointer flex flex-col justify-between transition-all ${
                          restorePolicy === 'replace'
                            ? 'border-rose-600 bg-rose-50/50 dark:bg-rose-950/30 ring-1 ring-rose-500'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="restorePolicy"
                              checked={restorePolicy === 'replace'}
                              onChange={() => setRestorePolicy('replace')}
                              className="text-rose-600 cursor-pointer"
                            />
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                              <Layers className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                              {isBn ? 'সম্পূর্ণ প্রতিস্থাপন' : 'Complete Replace'}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                            {isBn
                              ? 'বর্তমান ডাটা মুছে হুবহু ব্যাকআপ ফাইলের অবস্থায় প্রতিস্থাপন করবে।'
                              : 'Replaces live database completely with the exact backup snapshot.'}
                          </p>
                        </div>
                      </label>
                    </div>

                    {restorePolicy === 'replace' && (
                      <label className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={confirmReplaceChecked}
                          onChange={(e) => setConfirmReplaceChecked(e.target.checked)}
                          className="mt-0.5 rounded text-rose-600 cursor-pointer"
                        />
                        <span>
                          {isBn
                            ? 'আমি নিশ্চিত করছি যে বর্তমান ডাটাবেজের একটি স্বয়ংক্রিয় সেফটি স্ন্যাপশট সংরক্ষণ করে সম্পূর্ণ ডাটাবেজ এই ব্যাকআপ দিয়ে প্রতিস্থাপন করা হোক।'
                            : 'I confirm replacing the current live database with this archive (an automatic pre-restore safety snapshot will be saved first).'}
                        </span>
                      </label>
                    )}

                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-2">
                      <History className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>
                        {isBn
                          ? 'নিরাপত্তা গ্যারান্টি: রিস্টোর শুরুর পূর্বে বর্তমান ডাটার একটি লোকাল সেফটি স্ন্যাপশট স্বয়ংক্রিয়ভাবে ভল্টে সংরক্ষিত হবে।'
                          : 'Safety Guarantee: Your current live database is automatically snapshotted to the Local Rollback Vault before restore begins.'}
                      </span>
                    </div>
                  </div>
                )}

                {/* Post-Restore Completion Receipt */}
                {restoreResultSummary && (
                  <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 text-xs space-y-2">
                    <p className="font-bold text-sm flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <span>
                        {isBn
                          ? 'ডাটাবেজ রিস্টোর সফলভাবে সম্পন্ন হয়েছে!'
                          : 'Database Restore Completed Successfully!'}
                      </span>
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                      <div>
                        <span className="opacity-70 block">{isBn ? 'সংযোজিত রেকর্ড' : 'Inserted'}</span>
                        <strong>{fmtNum(restoreResultSummary.insertedCount ?? 0, isBn)}</strong>
                      </div>
                      <div>
                        <span className="opacity-70 block">{isBn ? 'আপডেটকৃত রেকর্ড' : 'Updated'}</span>
                        <strong>{fmtNum(restoreResultSummary.updatedCount ?? 0, isBn)}</strong>
                      </div>
                      <div>
                        <span className="opacity-70 block">{isBn ? 'অপরিবর্তিত (স্কিপড)' : 'Kept Existing'}</span>
                        <strong>{fmtNum(restoreResultSummary.skippedCount ?? 0, isBn)}</strong>
                      </div>
                      <div>
                        <span className="opacity-70 block">{isBn ? 'পুনরুদ্ধারকৃত ফাইল' : 'Media Restored'}</span>
                        <strong>{fmtNum(restoreResultSummary.mediaRestoredCount ?? 0, isBn)}</strong>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={isRestoring}
                onClick={() => setIsRestoreModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                {restoreResultSummary ? (isBn ? 'সম্পন্ন' : 'Done') : isBn ? 'বন্ধ করুন' : 'Close'}
              </button>

              {restoreValidation?.isValid && !restoreResultSummary && (
                <button
                  type="button"
                  disabled={isRestoring || (restorePolicy === 'replace' && !confirmReplaceChecked)}
                  onClick={handleExecuteRestore}
                  className="px-4 py-2.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isRestoring ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>{isBn ? 'রিস্টোর কার্যকর হচ্ছে...' : 'Committing Restore...'}</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>{isBn ? 'রিস্টোর নিশ্চিত ও কার্যকর করুন' : 'Confirm & Execute Restore'}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: CONTROLLED FACTORY RESET WITH DOMAIN MANIFEST
      ===================================================================== */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {isBn
                    ? 'নিয়ন্ত্রিত ফ্যাক্টরি রিসেট ও ডাটাবেজ ওয়াইপ'
                    : 'Controlled Factory Reset & Multi-Engine Wipe'}
                </h3>
                <span className="text-[11px] text-slate-500 font-medium">
                  {isBn
                    ? 'ডোমেইন ম্যানিফেস্ট যাচাই ও রিসেট-পূর্ব সেফটি ব্যাকআপ'
                    : 'Domain manifest verification & pre-reset safety snapshot'}
                </span>
              </div>
            </div>

            {resetManifest && (
              <div className="bg-slate-50 dark:bg-slate-950/60 rounded-xl p-3.5 border border-slate-200/80 dark:border-slate-800 space-y-2">
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center justify-between border-b border-slate-200/60 dark:border-slate-800/80 pb-1.5">
                  <span>{isBn ? 'মুছে ফেলার ডোমেইন সারসংক্ষেপ' : 'Domain Manifest'}</span>
                  <span className="text-rose-600 dark:text-rose-400 font-mono">
                    {isBn
                      ? `মোট রেকর্ড: ${fmtNum(resetManifest.totalRecords, true)}`
                      : `Total Records: ${resetManifest.totalRecords}`}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/60 dark:border-slate-800">
                    <span className="text-slate-400 block">{isBn ? 'শিক্ষার্থী' : 'Students'}</span>
                    <strong>{fmtNum(resetManifest.studentsCount, isBn)}</strong>
                  </div>
                  <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/60 dark:border-slate-800">
                    <span className="text-slate-400 block">{isBn ? 'শিক্ষক ও স্টাফ' : 'Staff'}</span>
                    <strong>{fmtNum(resetManifest.staffCount, isBn)}</strong>
                  </div>
                  <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/60 dark:border-slate-800">
                    <span className="text-slate-400 block">{isBn ? 'পরীক্ষার ফলাফল' : 'Exam Results'}</span>
                    <strong>{fmtNum(resetManifest.examResultsCount, isBn)}</strong>
                  </div>
                  <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/60 dark:border-slate-800">
                    <span className="text-slate-400 block">{isBn ? 'আর্থিক ও জার্নাল' : 'Finance'}</span>
                    <strong>
                      {fmtNum(
                        resetManifest.financialTransactionsCount + resetManifest.accountingEntriesCount,
                        isBn
                      )}
                    </strong>
                  </div>
                  <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/60 dark:border-slate-800">
                    <span className="text-slate-400 block">{isBn ? 'প্রশংসাপত্র ও TC' : 'Certificates'}</span>
                    <strong>
                      {fmtNum(
                        resetManifest.testimonialsCount + resetManifest.transferCertificatesCount,
                        isBn
                      )}
                    </strong>
                  </div>
                  <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/60 dark:border-slate-800">
                    <span className="text-slate-400 block">{isBn ? 'শ্রেণি ও শাখা' : 'Classes & Sec'}</span>
                    <strong>
                      {fmtNum(resetManifest.classesCount + resetManifest.sectionsCount, isBn)}
                    </strong>
                  </div>
                </div>
              </div>
            )}

            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/60 cursor-pointer">
              <input
                type="checkbox"
                checked={createBackupBeforeReset}
                onChange={(e) => setCreateBackupBeforeReset(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
              />
              <span className="text-xs text-indigo-900 dark:text-indigo-200 font-medium">
                {isBn
                  ? 'রিসেটের পূর্বে লোকাল সেফটি ভল্টে একটি রিকভারি স্ন্যাপশট সংরক্ষণ করুন (সুপারিশকৃত)'
                  : 'Save an emergency recovery snapshot to the Local Safety Vault first (Recommended)'}
              </span>
            </label>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isResetting}
                onClick={() => setIsResetConfirmOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isResetting}
                onClick={handleExecuteFactoryReset}
                className="px-4 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {isResetting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{isBn ? 'রিসেট ও যাচাই হচ্ছে...' : 'Wiping & Verifying...'}</span>
                  </>
                ) : (
                  <span>{isBn ? 'হ্যাঁ, সম্পূর্ণ ডাটাবেজ মুছে ফেলুন' : 'Yes, Wipe Everything'}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
