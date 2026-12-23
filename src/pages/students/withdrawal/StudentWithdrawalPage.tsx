/**
 * Unified Student Withdrawal & Transfer Certificate Workspace
 * Route: /students/withdrawal (শিক্ষার্থী → শিক্ষার্থী প্রত্যাহার)
 *
 * Strictly follows Biddalok's clean, compact, task-oriented workspace architecture:
 * - Tab 1: আবেদনসমূহ (Applications + contextual Review & Decision)
 * - Tab 2: ইস্যুকৃত সনদ (Issued Certificates + Archive/Letter/Acknowledgement/Delivery)
 * - Tab 3: বিতরণ রেজিস্টার (Confirmed Deliveries Distribution Register + Dynamic PDF/Print/Excel)
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  LogOut,
  Plus,
  Search,
  Settings,
  FileText,
  Send,
  Printer,
  Download,
  FileSpreadsheet,
  Eye,
  Inbox,
} from 'lucide-react';
import { db } from '../../../db/database';
import { useAppStore } from '../../../store/useAppStore';
import { ModulePageHeader } from '../../../components/common/ModulePageHeader';
import { checkPermission } from '../../../security/guard';
import {
  PublicTcIntakeSubmission,
  RegisterPaperSize,
  TransferApplication,
  TransferApplicationStatus,
  TransferCertificateRecord,
  TransferDeliveryRecord,
  WithdrawalModuleSettings,
} from '../../../types/withdrawal';
import {
  APPLICATION_STATUS_LABELS_BN,
  DEFAULT_WITHDRAWAL_SETTINGS,
  loadWithdrawalSettings,
} from '../../../services/withdrawalDefaults';
import { formatDateLongBn } from '../../../services/withdrawalResolvers';
import { importPublicIntakeAsApplication } from '../../../services/withdrawalService';
import { findClass, findSection } from '../../../utils/academicRelations';
import { toBengaliNumber } from '../../../utils/bengaliUtils';
import { recordAuditEvent } from '../../../security/auditLog';
import { useAuthStore } from '../../../store/useAuthStore';
import { NewApplicationModal } from './modals/NewApplicationModal';
import { ApplicationReviewModal } from './modals/ApplicationReviewModal';
import { CertificateArchiveModal } from './modals/CertificateArchiveModal';
import { DeliveryConfirmModal } from './modals/DeliveryConfirmModal';
import { WithdrawalSettingsModal } from './modals/WithdrawalSettingsModal';
import { DistributionRegisterDocument } from './documents/DistributionRegisterDocument';
import { paginateDistributionRegister } from './utils/registerPagination';
import {
  downloadDistributionRegisterPdf,
  exportDistributionRegisterExcel,
  triggerIsolatedPrint,
} from './utils/withdrawalPdfExporter';
import { toast } from '../../../utils/toast';

type WorkspaceTab = 'applications' | 'certificates' | 'register';

function getStatusBadgeClass(status: TransferApplicationStatus | string): string {
  switch (status) {
    case 'approved':
    case 'delivered':
    case 'completed':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'issued':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'under_review':
    case 'submitted':
      return 'bg-slate-100 text-slate-800 border-slate-300';
    case 'correction_required':
    case 'draft':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'rejected':
    case 'revoked':
    case 'cancelled':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export const StudentWithdrawalPage: React.FC = () => {
  const {
    students,
    institution,
    academicClasses,
    academicSections,
    academicSessions,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('applications');
  const [settings, setSettings] = useState<WithdrawalModuleSettings>(DEFAULT_WITHDRAWAL_SETTINGS);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [regSessionId, setRegSessionId] = useState('');
  const [regClassId, setRegClassId] = useState('');
  const [regSectionId, setRegSectionId] = useState('');
  const [regDateFrom, setRegDateFrom] = useState('');
  const [regDateTo, setRegDateTo] = useState('');
  const [regPaperSize, setRegPaperSize] = useState<RegisterPaperSize>('a4');
  const [showRegisterSheetPreview, setShowRegisterSheetPreview] = useState(false);

  // Modals
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [reviewAppId, setReviewAppId] = useState<string | null>(null);
  const [archiveCertId, setArchiveCertId] = useState<string | null>(null);
  const [deliverCert, setDeliverCert] = useState<TransferCertificateRecord | null>(null);
  const [exporting, setExporting] = useState(false);

  // Public Website Intake queue (only shown when integrated backend has pending online submissions)
  const [publicIntakes, setPublicIntakes] = useState<PublicTcIntakeSubmission[]>([]);
  const [intakeMatchStudent, setIntakeMatchStudent] = useState<Record<string, string>>({});

  const registerPrintRef = useRef<HTMLDivElement>(null);

  const canCreate = checkPermission('withdrawal:create');
  const canDeliver = checkPermission('withdrawal:deliver');
  const canExportRegister = checkPermission('withdrawal:export_register');
  const canManageSettings = checkPermission('withdrawal:manage_settings');

  useEffect(() => {
    loadWithdrawalSettings().then((loaded) => {
      setSettings(loaded);
      setRegPaperSize(loaded.registerPaperSize || 'a4');
    });
  }, []);

  // Best-effort check for online intake queue when integrated Express backend is active
  useEffect(() => {
    let active = true;
    const token = typeof window !== 'undefined' ? window.localStorage.getItem('sessionToken') : '';
    const role = useAuthStore.getState().activeRole || '';
    fetch('/api/withdrawal/public-intake', {
      headers: {
        'X-Requested-With': 'BiddalokApp',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(role ? { 'x-biddalok-role': role } : {}),
      },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.items)) {
          setPublicIntakes(
            data.items.filter((i: PublicTcIntakeSubmission) => i.status === 'pending_verification')
          );
        }
      })
      .catch(() => {
        // Offline-first: ignore silently when backend isn't running
      });
    return () => {
      active = false;
    };
  }, []);

  const applications = useLiveQuery(
    () =>
      db.tcApplications
        .toArray()
        .then((rows) => rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))),
    [],
    [] as TransferApplication[]
  );

  const certificates = useLiveQuery(
    () =>
      db.transferCertificates
        .toArray()
        .then((rows) => rows.sort((a, b) => (b.issuedAt || '').localeCompare(a.issuedAt || ''))),
    [],
    [] as TransferCertificateRecord[]
  );

  const deliveries = useLiveQuery(
    () =>
      db.transferDeliveries
        .where('confirmationStatus')
        .equals('confirmed')
        .toArray()
        .then((rows) =>
          rows.sort((a, b) => {
            const d = a.deliveryDate.localeCompare(b.deliveryDate);
            return d !== 0 ? d : a.confirmedAt.localeCompare(b.confirmedAt);
          })
        ),
    [],
    [] as TransferDeliveryRecord[]
  );

  const studentById = useMemo(() => {
    const map = new Map(students.map((s) => [s.id, s]));
    return map;
  }, [students]);

  const deliveryByCertId = useMemo(() => {
    const map = new Map<string, TransferDeliveryRecord>();
    for (const d of deliveries) {
      map.set(d.certificateId, d);
    }
    return map;
  }, [deliveries]);

  const appById = useMemo(() => {
    const map = new Map<string, TransferApplication>();
    for (const a of applications) {
      map.set(a.id, a);
    }
    return map;
  }, [applications]);

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (statusFilter !== 'all' && app.status !== statusFilter) return false;
      if (!q) return true;
      const st = studentById.get(app.studentId);
      const hay = [
        app.applicationNo,
        app.applicantName,
        app.applicantMobile,
        st?.name,
        st?.nameBn,
        st?.studentId,
        st?.fatherName,
        st?.fatherNameBn,
        st?.motherName,
        st?.motherNameBn,
        st?.roll,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [applications, statusFilter, searchQuery, studentById]);

  const filteredCertificates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return certificates.filter((cert) => {
      if (!q) return true;
      const s = cert.snapshot.student;
      const hay = [
        cert.tcNumber,
        cert.memoNo,
        s.nameBn,
        s.nameEn,
        s.studentId,
        s.fatherNameBn,
        s.motherNameBn,
        cert.snapshot.withdrawal.applicationNo,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [certificates, searchQuery]);

  const filteredRegisterEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deliveries.filter((rec) => {
      const s = rec.registerSnapshot;
      if (regSessionId && s.academicSessionId !== regSessionId) return false;
      if (regClassId && s.classId !== regClassId) return false;
      if (regSectionId && s.sectionId !== regSectionId) return false;
      if (regDateFrom && s.deliveryDateIso < regDateFrom) return false;
      if (regDateTo && s.deliveryDateIso > regDateTo) return false;
      if (!q) return true;
      const hay = [
        s.studentNameBn,
        s.fatherNameBn,
        s.motherNameBn,
        s.tcNumber,
        s.applicationNo,
        s.boardRegistrationNo,
        rec.studentId,
        rec.recipientName,
        s.contactMobile,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [deliveries, regSessionId, regClassId, regSectionId, regDateFrom, regDateTo, searchQuery]);

  const registerPages = useMemo(
    () => paginateDistributionRegister(filteredRegisterEntries, { paperSize: regPaperSize }),
    [filteredRegisterEntries, regPaperSize]
  );

  const activeReviewApp = reviewAppId ? applications.find((a) => a.id === reviewAppId) || null : null;
  const activeArchiveCert = archiveCertId
    ? certificates.find((c) => c.id === archiveCertId) || null
    : null;

  const handleExportRegisterPdf = async () => {
    if (!canExportRegister) {
      toast.error('বিতরণ রেজিস্টার এক্সপোর্ট করার অনুমতি নেই।');
      return;
    }
    setExporting(true);
    try {
      await downloadDistributionRegisterPdf(institution, filteredRegisterEntries, regPaperSize);
      const actor = useAuthStore.getState();
      recordAuditEvent({
        eventType: 'WITHDRAWAL_REGISTER_EXPORTED',
        userId: actor.currentUser?.id,
        username: actor.currentUser?.username,
        role: actor.activeRole || undefined,
        action: 'EXPORT_TC_REGISTER_PDF',
        status: 'SUCCESS',
        severity: 'LOW',
        details: { rowCount: filteredRegisterEntries.length, paperSize: regPaperSize },
      });
      toast.success('বিতরণ রেজিস্টার PDF ডাউনলোড সম্পন্ন হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'PDF এক্সপোর্ট ব্যর্থ হয়েছে।');
    } finally {
      setExporting(false);
    }
  };

  const handleExportRegisterExcel = async () => {
    if (!canExportRegister) {
      toast.error('বিতরণ রেজিস্টার এক্সপোর্ট করার অনুমতি নেই।');
      return;
    }
    setExporting(true);
    try {
      await exportDistributionRegisterExcel(filteredRegisterEntries);
      const actor = useAuthStore.getState();
      recordAuditEvent({
        eventType: 'WITHDRAWAL_REGISTER_EXPORTED',
        userId: actor.currentUser?.id,
        username: actor.currentUser?.username,
        role: actor.activeRole || undefined,
        action: 'EXPORT_TC_REGISTER_EXCEL',
        status: 'SUCCESS',
        severity: 'LOW',
        details: { rowCount: filteredRegisterEntries.length },
      });
      toast.success('বিতরণ রেজিস্টার Excel ডাউনলোড সম্পন্ন হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'Excel এক্সপোর্ট ব্যর্থ হয়েছে।');
    } finally {
      setExporting(false);
    }
  };

  const handleImportPublicIntake = async (intake: PublicTcIntakeSubmission) => {
    const matchedStudentId = intakeMatchStudent[intake.id];
    if (!matchedStudentId) {
      toast.error('প্রথমে সংশ্লিষ্ট শিক্ষার্থী নির্বাচন করুন।');
      return;
    }
    try {
      const app = await importPublicIntakeAsApplication(intake, matchedStudentId);
      setPublicIntakes((prev) => prev.filter((i) => i.id !== intake.id));
      // Best-effort server acknowledgement so imported public intake is not re-queued
      try {
        const token = typeof window !== 'undefined' ? window.localStorage.getItem('sessionToken') : '';
        const role = useAuthStore.getState().activeRole || '';
        await fetch(`/api/withdrawal/public-intake/${encodeURIComponent(intake.id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'BiddalokApp',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(role ? { 'x-biddalok-role': role } : {}),
          },
          body: JSON.stringify({
            status: 'imported',
            linkedApplicationId: app.id,
            linkedApplicationNo: app.applicationNo,
            publicStatusMessageBn: `আপনার আবেদন (${app.applicationNo}) প্রতিষ্ঠানের যাচাই প্রক্রিয়ায় যুক্ত হয়েছে।`,
          }),
        });
      } catch {
        // Offline-first: local import already succeeded
      }
      toast.success(`অনলাইন আবেদন (${intake.trackingRef}) মূল কর্মপ্রবাহে যুক্ত হয়েছে: ${app.applicationNo}`);
      setReviewAppId(app.id);
    } catch (err: any) {
      toast.error(err?.message || 'অনলাইন আবেদন যুক্ত করা যায়নি।');
    }
  };

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title="শিক্ষার্থী প্রত্যাহার ও বিদ্যালয় পরিত্যাগপত্র (টিসি)"
        subtitle="আবেদন যাচাই, সনদ ইস্যু, দাপ্তরিক পত্র, প্রাপ্তি স্বীকারপত্র ও বিতরণ রেজিস্টার ব্যবস্থাপনা"
        icon={<LogOut className="w-5 h-5" />}
        breadcrumbs={[
          { label: 'শিক্ষার্থী', to: '/students' },
          { label: 'শিক্ষার্থী প্রত্যাহার' },
        ]}
        tabs={
          <div className="flex items-center gap-1.5">
            {[
              {
                id: 'applications' as const,
                label: `আবেদনসমূহ (${toBengaliNumber(applications.length)})`,
              },
              {
                id: 'certificates' as const,
                label: `ইস্যুকৃত সনদ (${toBengaliNumber(certificates.length)})`,
              },
              {
                id: 'register' as const,
                label: `বিতরণ রেজিস্টার (${toBengaliNumber(deliveries.length)})`,
              },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        }
        actions={
          <div className="flex items-center gap-2">
            {canManageSettings && (
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                নীতিমালা
              </button>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={() => setIsNewModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                নতুন আবেদন
              </button>
            )}
          </div>
        }
      />

      {/* Pending Public Website Intake Banner (only shown when genuine submissions exist) */}
      {activeTab === 'applications' && publicIntakes.length > 0 && canCreate && (
        <div className="bg-sky-50 border border-sky-200 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
            <Inbox className="w-4 h-4 text-sky-700" />
            অনলাইন ওয়েবসাইট থেকে প্রাপ্ত যাচাইযোগ্য আবেদন ({toBengaliNumber(publicIntakes.length)})
          </div>
          <div className="space-y-2">
            {publicIntakes.map((intake) => (
              <div
                key={intake.id}
                className="bg-white border border-sky-200 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-sky-800">{intake.trackingRef}</span> —{' '}
                  <strong>{intake.studentNameInput}</strong> ({intake.classInput}, রোল:{' '}
                  {intake.rollInput || '—'}) • আবেদনকারী: {intake.applicantName} (
                  {intake.applicantMobile})
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={intakeMatchStudent[intake.id] || ''}
                    onChange={(e) =>
                      setIntakeMatchStudent((prev) => ({ ...prev, [intake.id]: e.target.value }))
                    }
                    className="border border-slate-300 rounded px-2 py-1 text-xs bg-white max-w-[220px]"
                  >
                    <option value="">মূল শিক্ষার্থী নির্বাচন করুন...</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.nameBn || st.name} ({st.studentId})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleImportPublicIntake(intake)}
                    className="px-3 py-1 bg-sky-700 text-white font-semibold rounded hover:bg-sky-800 cursor-pointer"
                  >
                    কর্মপ্রবাহে যুক্ত করুন
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Single Unified Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'applications'
                  ? 'আবেদন নং, শিক্ষার্থীর নাম, আইডি, পিতা/মাতার নাম...'
                  : activeTab === 'certificates'
                    ? 'টিসি নং, স্মারক নং, শিক্ষার্থীর নাম বা আইডি...'
                    : 'নাম, পিতা/মাতা, টিসি নং, আবেদন নং, রেজিস্ট্রেশন...'
              }
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          {activeTab === 'applications' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">সকল অবস্থা</option>
              {(Object.keys(APPLICATION_STATUS_LABELS_BN) as TransferApplicationStatus[]).map((st) => (
                <option key={st} value={st}>
                  {APPLICATION_STATUS_LABELS_BN[st]}
                </option>
              ))}
            </select>
          )}

          {activeTab === 'register' && (
            <>
              <select
                value={regSessionId}
                onChange={(e) => setRegSessionId(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="">সকল শিক্ষাবর্ষ</option>
                {academicSessions.map((ses) => (
                  <option key={ses.id} value={ses.id}>
                    {ses.nameBn || ses.name}
                  </option>
                ))}
              </select>

              <select
                value={regClassId}
                onChange={(e) => setRegClassId(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="">সকল শ্রেণি</option>
                {academicClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.nameBn || cls.name}
                  </option>
                ))}
              </select>

              <select
                value={regSectionId}
                onChange={(e) => setRegSectionId(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="">সকল শাখা</option>
                {academicSections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.nameBn || sec.name}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={regDateFrom}
                onChange={(e) => setRegDateFrom(e.target.value)}
                title="বিতরণের তারিখ (হতে)"
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="date"
                value={regDateTo}
                onChange={(e) => setRegDateTo(e.target.value)}
                title="বিতরণের তারিখ (পর্যন্ত)"
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              />
            </>
          )}
        </div>

        {/* Register-specific Print & Export Actions */}
        {activeTab === 'register' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={regPaperSize}
              onChange={(e) => setRegPaperSize(e.target.value as RegisterPaperSize)}
              className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              title="রেজিস্টার কাগজের মাপ"
            >
              <option value="a4">A4 Landscape</option>
              <option value="letter">Letter Landscape</option>
              <option value="legal">Legal Landscape</option>
            </select>

            <button
              type="button"
              onClick={() => setShowRegisterSheetPreview((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                showRegisterSheetPreview
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {showRegisterSheetPreview ? 'তালিকা ভিউ' : 'প্রিন্ট প্রিভিউ'}
            </button>

            {canExportRegister && (
              <>
                <button
                  type="button"
                  disabled={exporting || filteredRegisterEntries.length === 0}
                  onClick={() => {
                    if (showRegisterSheetPreview && registerPrintRef.current) {
                      triggerIsolatedPrint(
                        registerPrintRef.current,
                        'TC Distribution Register',
                        'landscape',
                        regPaperSize
                      );
                    } else {
                      setShowRegisterSheetPreview(true);
                      setTimeout(() => {
                        if (registerPrintRef.current) {
                          triggerIsolatedPrint(
                            registerPrintRef.current,
                            'TC Distribution Register',
                            'landscape',
                            regPaperSize
                          );
                        }
                      }, 250);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  প্রিন্ট
                </button>

                <button
                  type="button"
                  disabled={exporting || filteredRegisterEntries.length === 0}
                  onClick={handleExportRegisterExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Excel
                </button>

                <button
                  type="button"
                  disabled={exporting || filteredRegisterEntries.length === 0}
                  onClick={handleExportRegisterPdf}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exporting ? 'তৈরি হচ্ছে...' : 'রেজিস্টার PDF'}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* VIEW 1: APPLICATIONS TABLE */}
      {activeTab === 'applications' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="px-4 py-2.5">আবেদন রেফারেন্স</th>
                  <th className="px-4 py-2.5">শিক্ষার্থীর পরিচয়</th>
                  <th className="px-4 py-2.5">শ্রেণি ও রোল</th>
                  <th className="px-4 py-2.5">আবেদনের তারিখ</th>
                  <th className="px-4 py-2.5">অবস্থা</th>
                  <th className="px-4 py-2.5 text-right">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredApplications.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      কোনো প্রত্যাহারের আবেদন পাওয়া যায়নি। নতুন আবেদন তৈরি করতে উপরে{' '}
                      <strong>“নতুন আবেদন”</strong> বাটনে ক্লিক করুন।
                    </td>
                  </tr>
                ) : (
                  filteredApplications.map((app) => {
                    const st = studentById.get(app.studentId);
                    const cls = findClass(app.classId || st?.class, academicClasses);
                    const sec = findSection(app.sectionId || st?.section, academicSections);
                    return (
                      <tr key={app.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <div className="font-mono font-semibold text-slate-900">
                            {app.applicationNo}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {app.source === 'public_website' ? 'অনলাইন ওয়েবসাইট' : 'অভ্যন্তরীণ'}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">
                            {st?.nameBn || st?.name || 'শিক্ষার্থী'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            পিতা: {st?.fatherNameBn || st?.fatherName || '—'} • আইডি:{' '}
                            <span className="font-mono">{st?.studentId || app.studentId}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-800">
                          {cls?.nameBn || app.academicAssessment?.classNameBn || st?.class || '—'}
                          {sec?.nameBn ? ` (${sec.nameBn})` : ''} • রোল{' '}
                          {toBengaliNumber(st?.roll || app.academicAssessment?.classRoll || '—')}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">
                          {formatDateLongBn(app.applicationDate)}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold ${getStatusBadgeClass(
                              app.status
                            )}`}
                          >
                            {APPLICATION_STATUS_LABELS_BN[app.status]}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setReviewAppId(app.id)}
                              className="px-2.5 py-1 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                            >
                              {app.status === 'submitted' || app.status === 'under_review'
                                ? 'পর্যালোচনা'
                                : app.status === 'approved'
                                  ? 'সনদ ইস্যু'
                                  : 'বিস্তারিত'}
                            </button>
                            {app.certificateId && (
                              <button
                                type="button"
                                onClick={() => setArchiveCertId(app.certificateId!)}
                                className="px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 cursor-pointer"
                              >
                                সনদ
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: ISSUED CERTIFICATES TABLE */}
      {activeTab === 'certificates' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="px-4 py-2.5">টিসি নম্বর ও স্মারক</th>
                  <th className="px-4 py-2.5">শিক্ষার্থীর পরিচয়</th>
                  <th className="px-4 py-2.5">শ্রেণি ও রোল</th>
                  <th className="px-4 py-2.5">ইস্যুর তারিখ</th>
                  <th className="px-4 py-2.5">অবস্থা</th>
                  <th className="px-4 py-2.5 text-right">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCertificates.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      এখনো কোনো বিদ্যালয় পরিত্যাগপত্র ইস্যু করা হয়নি।
                    </td>
                  </tr>
                ) : (
                  filteredCertificates.map((cert) => {
                    const s = cert.snapshot.student;
                    const delivery = deliveryByCertId.get(cert.id);
                    return (
                      <tr key={cert.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <div className="font-mono font-bold text-slate-900">{cert.tcNumber}</div>
                          <div className="text-[11px] text-slate-500">{cert.memoNo}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">{s.nameBn}</div>
                          <div className="text-[11px] text-slate-500">
                            পিতা: {s.fatherNameBn} • আইডি:{' '}
                            <span className="font-mono">{s.studentId}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-800">
                          {s.classNameBn}
                          {s.sectionNameBn ? ` (${s.sectionNameBn})` : ''} • রোল{' '}
                          {toBengaliNumber(s.classRoll || '—')}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">
                          {formatDateLongBn(cert.issueDate)}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold ${getStatusBadgeClass(
                              cert.status
                            )}`}
                          >
                            {cert.status === 'delivered'
                              ? 'বিতরণকৃত'
                              : cert.status === 'issued'
                                ? 'ইস্যুকৃত (বিতরণ বাকি)'
                                : cert.status === 'revoked'
                                  ? 'বাতিলকৃত'
                                  : 'প্রতিস্থাপিত'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setArchiveCertId(cert.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              সনদ ও নথি
                            </button>
                            {cert.status === 'issued' && !delivery && canDeliver && (
                              <button
                                type="button"
                                onClick={() => setDeliverCert(cert)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" />
                                বিতরণ করুন
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: DISTRIBUTION REGISTER (CONFIRMED DELIVERIES ONLY) */}
      {activeTab === 'register' && (
        <>
          {showRegisterSheetPreview ? (
            <div className="bg-slate-100 border border-slate-200 rounded-xl p-4 overflow-x-auto">
              <div ref={registerPrintRef}>
                <DistributionRegisterDocument
                  institution={institution}
                  pages={registerPages}
                  paperSize={regPaperSize}
                />
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <th className="px-3 py-2.5 w-12">ক্রম</th>
                      <th className="px-3 py-2.5">শিক্ষার্থী, পিতা ও মাতার নাম</th>
                      <th className="px-3 py-2.5">শ্রেণি, রোল ও জন্ম তারিখ</th>
                      <th className="px-3 py-2.5">বর্তমান ঠিকানা</th>
                      <th className="px-3 py-2.5">আবেদনের তারিখ ও বোর্ড রেজি.</th>
                      <th className="px-3 py-2.5">টিসি নং, গ্রহণ ও মোবাইল</th>
                      <th className="px-3 py-2.5 text-right">নথি</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRegisterEntries.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                          কোনো নিশ্চিতকৃত সনদ বিতরণ রেকর্ড পাওয়া যায়নি। সনদ বিতরণ নিশ্চিত হলেই তা
                          স্বয়ংক্রিয়ভাবে বিতরণ রেজিস্টারে যুক্ত হবে।
                        </td>
                      </tr>
                    ) : (
                      filteredRegisterEntries.map((rec, idx) => {
                        const s = rec.registerSnapshot;
                        return (
                          <tr key={rec.id} className="hover:bg-slate-50/70 align-top">
                            <td className="px-3 py-2.5 font-semibold text-slate-700">
                              {toBengaliNumber(String(idx + 1).padStart(2, '0'))}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-slate-900">{s.studentNameBn}</div>
                              <div className="text-[11px] text-slate-600">{s.fatherNameBn}</div>
                              <div className="text-[11px] text-slate-600">{s.motherNameBn}</div>
                            </td>
                            <td className="px-3 py-2.5 text-slate-800">
                              <div>{s.classSectionGroupBn}</div>
                              <div>রোল: {s.rollBn}</div>
                              <div className="text-[11px] text-slate-600">{s.dobBn}</div>
                            </td>
                            <td className="px-3 py-2.5 text-slate-700">
                              <div>{s.villageBn}</div>
                              <div className="text-[11px]">
                                {s.postOfficeBn}, {s.upazilaDistrictBn}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-slate-700">
                              <div>{s.applicationDateBn}</div>
                              <div className="font-mono text-[11px] text-slate-600">
                                {s.boardRegistrationNo}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-mono font-bold text-slate-900">{s.tcNumber}</div>
                              <div className="text-slate-700">{s.deliveryDateBn}</div>
                              <div className="font-mono text-[11px] text-slate-600">
                                {s.contactMobile}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => setArchiveCertId(rec.certificateId)}
                                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                              >
                                সংরক্ষণাগার
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {filteredRegisterEntries.length > 0 && (
                <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-600 flex items-center justify-between">
                  <span>
                    মোট নিশ্চিতকৃত বিতরণ: <strong>{toBengaliNumber(filteredRegisterEntries.length)}</strong>{' '}
                    জন
                  </span>
                  <span>
                    প্রিন্ট পাতা ({regPaperSize.toUpperCase()} Landscape):{' '}
                    <strong>{toBengaliNumber(registerPages.length)}</strong> পাতা
                  </span>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Modals */}
      <NewApplicationModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        settings={settings}
        onCreated={(app) => {
          setActiveTab('applications');
          setReviewAppId(app.id);
        }}
      />

      <ApplicationReviewModal
        application={activeReviewApp}
        settings={settings}
        onClose={() => setReviewAppId(null)}
        onUpdated={() => {
          // Dexie useLiveQuery auto-refreshes
        }}
        onCertificateIssued={(cert) => {
          setReviewAppId(null);
          setActiveTab('certificates');
          setArchiveCertId(cert.id);
        }}
        onOpenCertificate={(certId) => {
          setReviewAppId(null);
          setArchiveCertId(certId);
        }}
      />

      <CertificateArchiveModal
        certificate={activeArchiveCert}
        application={activeArchiveCert ? appById.get(activeArchiveCert.applicationId) : null}
        delivery={activeArchiveCert ? deliveryByCertId.get(activeArchiveCert.id) : null}
        onClose={() => setArchiveCertId(null)}
        onCertificateUpdated={(updated) => {
          setArchiveCertId(updated.id);
        }}
        onDeliveryUpdated={() => {
          // Dexie useLiveQuery auto-refreshes
        }}
        onRequestDeliver={(cert) => {
          setArchiveCertId(null);
          setDeliverCert(cert);
        }}
      />

      <DeliveryConfirmModal
        certificate={deliverCert}
        application={deliverCert ? appById.get(deliverCert.applicationId) : null}
        onClose={() => setDeliverCert(null)}
        onDelivered={() => {
          setActiveTab('register');
        }}
      />

      <WithdrawalSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSaved={(saved) => {
          setSettings(saved);
          setRegPaperSize(saved.registerPaperSize);
        }}
      />
    </div>
  );
};

export default StudentWithdrawalPage;
