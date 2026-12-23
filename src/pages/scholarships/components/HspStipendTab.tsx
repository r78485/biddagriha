import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Search,
  Plus,
  Printer,
  Edit3,
  Trash2,
  ShieldCheck,
  FileText,
  Lock,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { hasRolePermission } from '../../../security/permissions';
import { HspStipendApplication } from '../hsp/hspTypes';
import { getMfsProviderLabelBn } from '../hsp/hspFormDefinition';
import { resolveInstitutionId } from '../hsp/hspDataResolver';
import {
  maskSensitiveIdentifier,
  toBengaliDigitsPreserveLeadingZeros,
} from '../hsp/hspValidation';
import {
  HspStipendService,
  isProtectedFinalizedHspApplication,
} from '../../../services/hspStipendService';
import { runHspStipendMigration } from '../../../db/migrations/hspStipendMigration';
import { HspStipendWorkspace, HspWorkspaceStep } from '../modals/HspStipendWorkspace';
import { HspStipendPrintView } from './HspStipendPrintView';
import { HspStipendRegisterModal } from './HspStipendRegisterModal';
import { toast } from 'react-hot-toast';

export const HSP_RETURN_CONTEXT_STORAGE_KEY = 'biddalok_hsp_return_context';

interface DeleteConfirmState {
  mode: 'single' | 'bulk';
  applications: HspStipendApplication[];
}

export const HspStipendTab: React.FC = () => {
  const { institution, academicClasses, masterBankPayments } = useAppStore();
  const { currentUser, activeRole } = useAuthStore();

  const institutionId = useMemo(() => resolveInstitutionId(institution), [institution]);
  const canManageStipend = useMemo(
    () => hasRolePermission(activeRole, 'scholarships:manage', currentUser?.allowedModules),
    [activeRole, currentUser?.allowedModules]
  );
  const canViewSensitive = useMemo(
    () => hasRolePermission(activeRole, 'scholarships:view_sensitive', currentUser?.allowedModules),
    [activeRole, currentUser?.allowedModules]
  );
  const canDecideCommittee = useMemo(
    () => hasRolePermission(activeRole, 'scholarships:committee_decide', currentUser?.allowedModules),
    [activeRole, currentUser?.allowedModules]
  );

  const [applications, setApplications] = useState<HspStipendApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showSensitiveOnScreen, setShowSensitiveOnScreen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterClassId, setFilterClassId] = useState('');
  const [filterStatus, setFilterStatus] = useState<
    'all' | 'draft' | 'finalized' | 'recommended' | 'not_recommended'
  >('all');

  // Pagination state
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Bulk selection & deletion state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmState | null>(null);
  const [includeFinalizedDelete, setIncludeFinalizedDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const headerCheckboxRef = useRef<HTMLInputElement>(null);

  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [workspaceApp, setWorkspaceApp] = useState<HspStipendApplication | null>(null);
  const [workspaceInitialStep, setWorkspaceInitialStep] = useState<HspWorkspaceStep>('select');
  const [printApp, setPrintApp] = useState<HspStipendApplication | null>(null);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);

  const loadApplications = useCallback(async () => {
    try {
      setIsLoading(true);
      // Only migrate if genuine legacy flat hspStipends records still exist in store
      const legacyRecords = useAppStore.getState().hspStipends || [];
      if (legacyRecords.length > 0) {
        await runHspStipendMigration({
          legacyRecords,
          institution,
        }).catch(() => {});
      }

      const list = await HspStipendService.listApplications(institutionId);
      setApplications(list);
    } catch (err) {
      console.warn('[HspStipendTab] Failed to load HSP applications:', err);
    } finally {
      setIsLoading(false);
    }
  }, [institutionId, institution]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  // Auto-restore workspace after contextual navigation to Teacher Allocation / Committee Management
  useEffect(() => {
    if (isLoading || applications.length === 0) return;
    try {
      const raw = sessionStorage.getItem(HSP_RETURN_CONTEXT_STORAGE_KEY);
      if (!raw) return;
      const ctx = JSON.parse(raw) as { applicationId?: string; step?: HspWorkspaceStep };
      if (!ctx?.applicationId) return;
      const found = applications.find((a) => a.id === ctx.applicationId);
      if (found) {
        sessionStorage.removeItem(HSP_RETURN_CONTEXT_STORAGE_KEY);
        setWorkspaceApp(found);
        setWorkspaceInitialStep(ctx.step || 'committee');
        setWorkspaceOpen(true);
      }
    } catch {
      // ignore malformed session storage
    }
  }, [isLoading, applications]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      const sInfo = app.finalizedSnapshot?.studentInfo || app.studentInfo;
      const matchClass = !filterClassId || sInfo.currentClassId === filterClassId;
      const matchStatus =
        filterStatus === 'all' ||
        (filterStatus === 'draft' && app.workflowStatus === 'draft') ||
        (filterStatus === 'finalized' && app.workflowStatus === 'finalized') ||
        (filterStatus === 'recommended' && app.committeeReview.decision === 'recommended') ||
        (filterStatus === 'not_recommended' && app.committeeReview.decision === 'not_recommended');

      const matchQuery =
        !q ||
        (sInfo.nameBn || '').toLowerCase().includes(q) ||
        (sInfo.nameEn || '').toLowerCase().includes(q) ||
        (sInfo.currentRoll || '').includes(q) ||
        (app.admissionSession || '').toLowerCase().includes(q);

      return matchClass && matchStatus && matchQuery;
    });
  }, [applications, filterClassId, filterStatus, searchQuery]);

  // Reset pagination to page 1 when filters/search/pageSize change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterClassId, filterStatus, pageSize]);

  // Keep selection strictly synchronized with current filtered results so hidden rows are never deleted accidentally
  useEffect(() => {
    const validIds = new Set(filteredList.map((a) => a.id));
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (validIds.has(id)) {
          next.add(id);
        } else {
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [filteredList]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const pageStartIndex = (safeCurrentPage - 1) * pageSize;

  const pagedList = useMemo(
    () => filteredList.slice(pageStartIndex, pageStartIndex + pageSize),
    [filteredList, pageStartIndex, pageSize]
  );

  // Selection metrics for current page vs all filtered records
  const pageSelectedCount = useMemo(
    () => pagedList.reduce((acc, app) => acc + (selectedIds.has(app.id) ? 1 : 0), 0),
    [pagedList, selectedIds]
  );
  const allOnPageSelected = pagedList.length > 0 && pageSelectedCount === pagedList.length;
  const someOnPageSelected = pageSelectedCount > 0 && pageSelectedCount < pagedList.length;
  const allFilteredSelected =
    filteredList.length > 0 && selectedIds.size === filteredList.length;

  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate = someOnPageSelected;
    }
  }, [someOnPageSelected]);

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectCurrentPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        pagedList.forEach((app) => next.delete(app.id));
      } else {
        pagedList.forEach((app) => next.add(app.id));
      }
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedIds(new Set(filteredList.map((a) => a.id)));
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const openSingleDeleteDialog = (app: HspStipendApplication) => {
    setIncludeFinalizedDelete(false);
    setDeleteConfirm({ mode: 'single', applications: [app] });
  };

  const openBulkDeleteDialog = () => {
    const selectedApps = filteredList.filter((a) => selectedIds.has(a.id));
    if (selectedApps.length === 0) return;
    setIncludeFinalizedDelete(false);
    setDeleteConfirm({ mode: 'bulk', applications: selectedApps });
  };

  const confirmDeleteStats = useMemo(() => {
    if (!deleteConfirm) {
      return { total: 0, finalizedCount: 0, draftCount: 0, deletableCount: 0 };
    }
    const finalizedCount = deleteConfirm.applications.filter(
      isProtectedFinalizedHspApplication
    ).length;
    const total = deleteConfirm.applications.length;
    const draftCount = total - finalizedCount;
    const deletableCount =
      canDecideCommittee && includeFinalizedDelete ? total : draftCount;
    return { total, finalizedCount, draftCount, deletableCount };
  }, [deleteConfirm, canDecideCommittee, includeFinalizedDelete]);

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm || isDeleting) return;
    const allowFinalized = canDecideCommittee && includeFinalizedDelete;
    const targetIds = deleteConfirm.applications.map((a) => a.id);

    try {
      setIsDeleting(true);
      if (deleteConfirm.mode === 'single' && targetIds.length === 1) {
        await HspStipendService.deleteApplication(targetIds[0], institutionId, {
          allowFinalizedDeletion: allowFinalized,
        });
        setSelectedIds((prev) => {
          if (!prev.has(targetIds[0])) return prev;
          const next = new Set(prev);
          next.delete(targetIds[0]);
          return next;
        });
        toast.success('উপবৃত্তির তালিকা থেকে শিক্ষার্থীকে বাদ দেওয়া হয়েছে।');
      } else {
        const res = await HspStipendService.bulkDeleteApplications({
          applicationIds: targetIds,
          institutionId,
          allowFinalizedDeletion: allowFinalized,
        });

        const deletedSet = new Set(res.deletedIds);
        setSelectedIds((prev) => {
          const next = new Set(prev);
          deletedSet.forEach((id) => next.delete(id));
          return next;
        });

        if (res.deletedIds.length > 0) {
          const msgParts = [
            `${toBengaliDigitsPreserveLeadingZeros(res.deletedIds.length)} জন শিক্ষার্থীকে উপবৃত্তির তালিকা থেকে বাদ দেওয়া হয়েছে।`,
          ];
          if (res.skippedFinalizedIds.length > 0) {
            msgParts.push(
              `${toBengaliDigitsPreserveLeadingZeros(res.skippedFinalizedIds.length)}টি চূড়ান্ত আবেদন সুরক্ষিত রাখা হয়েছে।`
            );
          }
          if (res.failedItems.length > 0) {
            msgParts.push(
              `${toBengaliDigitsPreserveLeadingZeros(res.failedItems.length)}টি আবেদন বাদ দেওয়া ব্যর্থ হয়েছে।`
            );
          }
          toast.success(msgParts.join(' '));
        } else if (res.skippedFinalizedIds.length > 0) {
          toast.error('নির্বাচিত চূড়ান্ত আবেদনগুলো সুরক্ষিত থাকায় বাদ দেওয়া হয়নি।');
        } else if (res.failedItems.length > 0) {
          toast.error(res.failedItems[0].reasonBn);
        }
      }

      setDeleteConfirm(null);
      await loadApplications();
    } catch (err: any) {
      toast.error(err?.message || 'উপবৃত্তির তালিকা থেকে বাদ দেওয়া ব্যর্থ হয়েছে।');
    } finally {
      setIsDeleting(false);
    }
  };

  if (printApp) {
    return (
      <HspStipendPrintView
        application={printApp}
        onClose={() => setPrintApp(null)}
      />
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Focused Single-Row Toolbar (No decorative bloat or redundant buttons) */}
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="নাম, রোল বা ভর্তির সেশন খুঁজুন..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-emerald-600 focus:outline-none"
            />
          </div>

          <select
            value={filterClassId}
            onChange={(e) => setFilterClassId(e.target.value)}
            className="text-xs py-2 px-3 rounded-xl border border-slate-300 bg-white text-slate-700"
          >
            <option value="">সকল শ্রেণি</option>
            {(academicClasses || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameBn || c.name}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as any)}
            className="text-xs py-2 px-3 rounded-xl border border-slate-300 bg-white text-slate-700"
          >
            <option value="all">
              সকল অবস্থা ({toBengaliDigitsPreserveLeadingZeros(applications.length)})
            </option>
            <option value="draft">খসড়া</option>
            <option value="finalized">চূড়ান্ত আবেদন</option>
            <option value="recommended">কমিটি সুপারিশযোগ্য</option>
            <option value="not_recommended">সুপারিশের অযোগ্য</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canViewSensitive && filteredList.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const next = !showSensitiveOnScreen;
                setShowSensitiveOnScreen(next);
                HspStipendService.recordSensitivePreviewToggle(
                  next,
                  'list_table',
                  filteredList.length
                );
              }}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {showSensitiveOnScreen ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span>{showSensitiveOnScreen ? 'নম্বর আড়াল করুন' : 'পূর্ণ নম্বর দেখুন'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={filteredList.length === 0}
            onClick={() => setIsRegisterModalOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            <span>তালিকা ও পিডিএফ</span>
          </button>

          {canManageStipend && (
            <button
              type="button"
              onClick={() => {
                setWorkspaceApp(null);
                setWorkspaceInitialStep('select');
                setWorkspaceOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন উপবৃত্তি আবেদন</span>
            </button>
          )}
        </div>
      </div>

      {/* Contextual Bulk Action Bar — rendered ONLY when 1 or more records are selected */}
      {canManageStipend && selectedIds.size > 0 && (
        <div
          role="region"
          aria-label="নির্বাচিত উপবৃত্তি কার্যক্রম"
          className="px-4 sm:px-5 py-2.5 bg-rose-50 border-b border-rose-200 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex flex-wrap items-center gap-2 text-slate-800">
            <span className="font-bold text-rose-900">
              {toBengaliDigitsPreserveLeadingZeros(selectedIds.size)} জন নির্বাচিত
            </span>
            {allOnPageSelected && !allFilteredSelected && filteredList.length > pagedList.length && (
              <>
                <span className="text-slate-400">•</span>
                <span className="text-slate-600">
                  এই পাতার {toBengaliDigitsPreserveLeadingZeros(pagedList.length)} জন নির্বাচিত।
                </span>
                <button
                  type="button"
                  onClick={selectAllFiltered}
                  className="font-bold text-emerald-700 hover:text-emerald-900 underline underline-offset-2 cursor-pointer"
                >
                  ফিল্টারকৃত সকল {toBengaliDigitsPreserveLeadingZeros(filteredList.length)} জন নির্বাচন করুন
                </button>
              </>
            )}
            {allFilteredSelected && filteredList.length > pagedList.length && (
              <>
                <span className="text-slate-400">•</span>
                <span className="text-slate-600">
                  ফিল্টারকৃত সকল {toBengaliDigitsPreserveLeadingZeros(filteredList.length)} জন নির্বাচিত
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openBulkDeleteDialog}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>নির্বাচিতদের বাদ দিন</span>
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
            >
              বাতিল
            </button>
          </div>
        </div>
      )}

      {/* Application List Table (Masked by default; single Show/Hide toggle for authorized users) */}
      <div className="p-4 sm:p-5 overflow-x-auto flex-1">
        <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                {canManageStipend && (
                  <th className="py-3 px-3 text-center w-10">
                    <input
                      ref={headerCheckboxRef}
                      type="checkbox"
                      checked={allOnPageSelected}
                      disabled={pagedList.length === 0}
                      onChange={toggleSelectCurrentPage}
                      aria-label="এই পাতার সকল শিক্ষার্থী নির্বাচন করুন"
                      className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 cursor-pointer disabled:opacity-40"
                    />
                  </th>
                )}
                <th className="py-3 px-3 text-center w-10">ক্রঃ</th>
                <th className="py-3 px-3">শিক্ষার্থী</th>
                <th className="py-3 px-3">শ্রেণি ও রোল</th>
                <th className="py-3 px-3">ভর্তির সেশন</th>
                <th className="py-3 px-3">
                  অভিভাবক ও হিসাব{' '}
                  {canViewSensitive && showSensitiveOnScreen ? '(পূর্ণ নম্বর)' : '(সুরক্ষিত)'}
                </th>
                <th className="py-3 px-3 text-center">আবেদন অবস্থা</th>
                <th className="py-3 px-3 text-center">কমিটির সিদ্ধান্ত</th>
                <th className="py-3 px-3 text-right">কার্যক্রম</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedList.map((app, idx) => {
                const sInfo = app.finalizedSnapshot?.studentInfo || app.studentInfo;
                const gSel = app.finalizedSnapshot?.guardianSelection || app.guardianSelection;
                const guardian = app.finalizedSnapshot?.selectedGuardian || app.selectedGuardian;
                const pay = app.finalizedSnapshot?.payment || app.payment;
                const isSelected = selectedIds.has(app.id);

                const activeAccount =
                  pay.serviceType === 'mobile_banking'
                    ? pay.mfsAccountNumber
                    : pay.serviceType === 'agent_banking'
                    ? pay.agentAccountNumber
                    : pay.accountNumber;

                const serviceLabel =
                  pay.serviceType === 'mobile_banking'
                    ? `${getMfsProviderLabelBn(pay.mfsProvider, masterBankPayments) || 'মোবাইল ব্যাংকিং'}`
                    : pay.serviceType === 'agent_banking'
                    ? 'এজেন্ট ব্যাংকিং'
                    : pay.serviceType === 'school_banking'
                    ? 'স্কুল ব্যাংকিং'
                    : pay.serviceType === 'general_banking'
                    ? 'জেনারেল ব্যাংকিং'
                    : 'অনির্ধারিত';

                return (
                  <tr
                    key={app.id}
                    className={
                      isSelected
                        ? 'bg-emerald-50/50 hover:bg-emerald-50/80'
                        : 'hover:bg-slate-50/70'
                    }
                  >
                    {canManageStipend && (
                      <td className="py-3 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectRow(app.id)}
                          aria-label={`${sInfo.nameBn || 'শিক্ষার্থী'} নির্বাচন করুন`}
                          className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="py-3 px-3 text-center text-slate-500 font-mono">
                      {toBengaliDigitsPreserveLeadingZeros(pageStartIndex + idx + 1)}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">{sInfo.nameBn || '—'}</div>
                      <div className="text-[11px] text-slate-500 uppercase">{sInfo.nameEn || ''}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800">
                        {sInfo.currentClassNameBn || '—'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        রোল: {toBengaliDigitsPreserveLeadingZeros(sInfo.currentRoll || '—')}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-slate-700">
                      {toBengaliDigitsPreserveLeadingZeros(app.admissionSession || '—')}
                      <div className="text-[10px] text-slate-400 font-sans">
                        {app.finalizedSnapshot?.templateVersion || app.templateVersion}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800">
                        {guardian.nameBn || '—'}{' '}
                        {gSel
                          ? `(${gSel === 'father' ? 'পিতা' : gSel === 'mother' ? 'মাতা' : 'অন্যান্য'})`
                          : ''}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {serviceLabel}:{' '}
                        {canViewSensitive && showSensitiveOnScreen
                          ? toBengaliDigitsPreserveLeadingZeros(activeAccount || '—')
                          : maskSensitiveIdentifier(activeAccount)}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="flex flex-col items-center gap-1">
                        {app.workflowStatus === 'finalized' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px]">
                            <Lock className="w-3 h-3" /> চূড়ান্ত
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]">
                            খসড়া
                          </span>
                        )}
                        {(app.entryMode === 'special' ||
                          app.finalizedSnapshot?.entryMode === 'special' ||
                          (app.finalizedSnapshot?.father || app.father)?.nidStatus === 'unavailable' ||
                          (app.finalizedSnapshot?.mother || app.mother)?.nidStatus === 'unavailable') && (
                          <span className="inline-block px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px]">
                            বিশেষ এন্ট্রি
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center">
                      {app.committeeReview.decision === 'recommended' ? (
                        <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold text-[11px]">
                          সুপারিশযোগ্য
                        </span>
                      ) : app.committeeReview.decision === 'not_recommended' ? (
                        <span className="inline-block px-2 py-0.5 rounded bg-rose-100 text-rose-900 font-bold text-[11px]">
                          সুপারিশের অযোগ্য
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[11px]">
                          অমীমাংসিত
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setWorkspaceApp(app);
                            setWorkspaceInitialStep(
                              app.workflowStatus === 'finalized' ? 'review' : 'fill'
                            );
                            setWorkspaceOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                          title={app.workflowStatus === 'finalized' ? 'আবেদন দেখুন' : 'সম্পাদনা করুন'}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setPrintApp(app)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                          title="৫ পৃষ্ঠা প্রিন্ট / পিডিএফ"
                        >
                          <Printer className="w-4 h-4" />
                        </button>

                        {canDecideCommittee && (
                          <button
                            type="button"
                            onClick={() => {
                              setWorkspaceApp(app);
                              setWorkspaceInitialStep('committee');
                              setWorkspaceOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-amber-50 hover:text-amber-700 cursor-pointer"
                            title="কমিটির সিদ্ধান্ত"
                          >
                            <ShieldCheck className="w-4 h-4" />
                          </button>
                        )}

                        {canManageStipend && (
                          <button
                            type="button"
                            onClick={() => openSingleDeleteDialog(app)}
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            title="বাদ দিন"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!isLoading && filteredList.length === 0 && (
                <tr>
                  <td colSpan={canManageStipend ? 9 : 8} className="py-12 text-center text-slate-500">
                    <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <div className="font-semibold text-sm">কোনো উপবৃত্তির আবেদন পাওয়া যায়নি</div>
                    <div className="text-xs text-slate-400 mt-1">
                      উপরের ‘নতুন উপবৃত্তি আবেদন’ বাটনে ক্লিক করে শিক্ষার্থী নির্বাচন করুন।
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Compact Pagination Footer */}
          {filteredList.length > 0 && (
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <div>
                মোট {toBengaliDigitsPreserveLeadingZeros(filteredList.length)} জন • দেখানো হচ্ছে{' '}
                {toBengaliDigitsPreserveLeadingZeros(pageStartIndex + 1)}–
                {toBengaliDigitsPreserveLeadingZeros(
                  Math.min(pageStartIndex + pageSize, filteredList.length)
                )}
              </div>

              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5">
                  <span>প্রতি পাতায়:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="py-1 px-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-700"
                  >
                    <option value={25}>২৫</option>
                    <option value={50}>৫০</option>
                    <option value={100}>১০০</option>
                  </select>
                </label>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safeCurrentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    aria-label="পূর্ববর্তী পাতা"
                    className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2 font-semibold text-slate-700">
                    পৃষ্ঠা {toBengaliDigitsPreserveLeadingZeros(safeCurrentPage)} /{' '}
                    {toBengaliDigitsPreserveLeadingZeros(totalPages)}
                  </span>
                  <button
                    type="button"
                    disabled={safeCurrentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="পরবর্তী পাতা"
                    className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Concise Accessible Delete Confirmation Dialog */}
      {deleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hsp-delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
        >
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-50 text-rose-600 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h4
                  id="hsp-delete-dialog-title"
                  className="text-sm font-bold text-slate-900"
                >
                  উপবৃত্তির তালিকা থেকে বাদ দিন
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {deleteConfirm.mode === 'bulk' || confirmDeleteStats.total > 1
                    ? `উপবৃত্তির তালিকা থেকে নির্বাচিত ${toBengaliDigitsPreserveLeadingZeros(confirmDeleteStats.total)} জন শিক্ষার্থীকে বাদ দিতে চান? শিক্ষার্থীদের মূল তথ্য অপরিবর্তিত থাকবে।`
                    : `উপবৃত্তির তালিকা থেকে "${
                        (deleteConfirm.applications[0].finalizedSnapshot?.studentInfo ||
                          deleteConfirm.applications[0].studentInfo).nameBn || 'নির্বাচিত'
                      }" শিক্ষার্থীকে বাদ দিতে চান? শিক্ষার্থীদের মূল তথ্য অপরিবর্তিত থাকবে।`}
                </p>
              </div>
            </div>

            {confirmDeleteStats.finalizedCount > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                <p className="font-semibold">
                  নির্বাচিত তালিকায়{' '}
                  {toBengaliDigitsPreserveLeadingZeros(confirmDeleteStats.finalizedCount)}টি চূড়ান্ত বা সুপারিশকৃত আবেদন রয়েছে।
                </p>
                {canDecideCommittee ? (
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeFinalizedDelete}
                      onChange={(e) => setIncludeFinalizedDelete(e.target.checked)}
                      className="w-4 h-4 rounded border-amber-400 text-rose-600 focus:ring-rose-500"
                    />
                    <span>চূড়ান্ত বা সুপারিশকৃত আবেদনগুলোও তালিকা থেকে বাদ দিন</span>
                  </label>
                ) : (
                  <p className="text-[11px] text-amber-800">
                    চূড়ান্ত আবেদন বাদ দেওয়ার অনুমতি আপনার নেই; কেবল খসড়া আবেদনগুলো বাদ দেওয়া যাবে।
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteConfirm(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={isDeleting || confirmDeleteStats.deletableCount === 0}
                onClick={executeConfirmedDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>
                  বাদ দিন (
                  {toBengaliDigitsPreserveLeadingZeros(confirmDeleteStats.deletableCount)} জন)
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Focused 5-Stage HSP Workspace */}
      {workspaceOpen && (
        <HspStipendWorkspace
          isOpen={workspaceOpen}
          onClose={() => {
            setWorkspaceOpen(false);
            setWorkspaceApp(null);
          }}
          initialApplication={workspaceApp}
          initialStep={workspaceInitialStep}
          onSaved={() => {
            loadApplications();
          }}
        />
      )}

      {/* Landscape Register Preview & Print Modal */}
      {isRegisterModalOpen && (
        <HspStipendRegisterModal
          isOpen={isRegisterModalOpen}
          onClose={() => setIsRegisterModalOpen(false)}
          applications={filteredList}
          institution={institution}
          canViewSensitive={canViewSensitive}
        />
      )}
    </div>
  );
};
