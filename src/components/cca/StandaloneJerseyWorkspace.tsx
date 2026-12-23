import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Shirt,
  Users,
  Search,
  Plus,
  Trash2,
  FileDown,
  RotateCcw,
  CheckCircle2,
  Calendar,
  Layers,
  Sparkles,
  Trophy,
  Filter,
  Check,
  Package,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { ccaService } from '../../services/ccaService';
import {
  CcaItemMaster,
  AcademicClass,
  AcademicSection,
  Student,
  StaffMember,
  CcaJerseySize,
  HydratedCcaJerseyAssignment,
  CcaEventCalendar,
} from '../../types';
import { toBengaliNumber } from '../../utils/numberUtils';
import {
  generateJerseyPrintingListPdf,
  generateJerseyDistributionRegisterPdf,
} from '../../utils/ccaPdfGenerator';
import { CcaStudentSearchSelect } from './CcaStudentSearchSelect';
import { toast } from '../../utils/toast';

interface StandaloneJerseyWorkspaceProps {
  selectedSessionId: string;
  classes: AcademicClass[];
  sections: AcademicSection[];
  students: Student[];
  staff: StaffMember[];
  onRefresh?: () => Promise<void>;
}

export const StandaloneJerseyWorkspace: React.FC<StandaloneJerseyWorkspaceProps> = ({
  selectedSessionId,
  classes,
  sections,
  students,
  staff,
}) => {
  const { institution, academicSessions } = useAppStore();

  const [loading, setLoading] = useState(true);
  const [activeEvent, setActiveEvent] = useState<CcaEventCalendar | null>(null);
  const [sportsItems, setSportsItems] = useState<CcaItemMaster[]>([]);
  const [assignments, setAssignments] = useState<HydratedCcaJerseyAssignment[]>([]);
  const [selectedAssignmentIds, setSelectedAssignmentIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DISTRIBUTED' | 'RETURNED' | 'PENDING'>('ALL');
  const [sportFilter, setSportFilter] = useState<string>('ALL');

  // Issue Form State
  const [issueSportItemId, setIssueSportItemId] = useState<string>('');
  const [issueClassId, setIssueClassId] = useState<string>('');
  const [issueSectionId, setIssueSectionId] = useState<string>('');
  const [issueStudentIds, setIssueStudentIds] = useState<string[]>([]);
  const [issueJerseyNo, setIssueJerseyNo] = useState<string>('');
  const [issueShortName, setIssueShortName] = useState<string>('');
  const [issueSize, setIssueSize] = useState<CcaJerseySize>('M');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sessionName = useMemo(() => {
    const s = academicSessions.find((x) => x.id === selectedSessionId);
    return s?.name || selectedSessionId.replace('session-', '');
  }, [academicSessions, selectedSessionId]);

  // Load sports items, jersey assignments, and active sports event
  const loadWorkspaceData = useCallback(async () => {
    if (!selectedSessionId) return;
    setLoading(true);
    try {
      await ccaService.ensureInitialized(selectedSessionId);
      const [allSports, list, ev] = await Promise.all([
        ccaService.getMasterItems({ category: 'SPORTS' }),
        ccaService.getJerseyAssignments({ sessionId: selectedSessionId }),
        ccaService.ensureEventForCategory(selectedSessionId, 'SPORTS'),
      ]);

      setSportsItems(allSports);
      setAssignments(list);
      setActiveEvent(ev);
      setSelectedAssignmentIds([]);

      if (allSports.length > 0 && !issueSportItemId) {
        setIssueSportItemId(allSports[0].id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'জার্সি তথ্য লোড করতে সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  }, [selectedSessionId, issueSportItemId]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  // Filtered Students for quick issue
  const eligibleStudents = useMemo(() => {
    let pool = students.filter((s) => !s.status || s.status === 'active');
    if (issueClassId) {
      pool = pool.filter((s) => s.classId === issueClassId);
    }
    if (issueSectionId) {
      pool = pool.filter((s) => s.sectionId === issueSectionId);
    }
    return pool;
  }, [students, issueClassId, issueSectionId]);

  // Summary Metrics
  const metrics = useMemo(() => {
    const total = assignments.length;
    const distributed = assignments.filter((a) => a.distributionStatus === 'DISTRIBUTED').length;
    const returned = assignments.filter((a) => a.distributionStatus === 'RETURNED').length;
    const pending = assignments.filter((a) => a.distributionStatus === 'PENDING').length;
    return { total, distributed, returned, pending };
  }, [assignments]);

  // Filtered Assignments List
  const filteredAssignments = useMemo(() => {
    let list = assignments;
    if (statusFilter !== 'ALL') {
      list = list.filter((a) => a.distributionStatus === statusFilter);
    }
    if (sportFilter !== 'ALL') {
      list = list.filter((a) => a.itemId === sportFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (a) =>
          a.jerseyNo.toLowerCase().includes(q) ||
          a.studentNameBn.toLowerCase().includes(q) ||
          a.studentName.toLowerCase().includes(q) ||
          a.historicalRoll.includes(q) ||
          (a.jerseyShortName && a.jerseyShortName.toLowerCase().includes(q))
      );
    }
    return list;
  }, [assignments, statusFilter, sportFilter, searchQuery]);

  // Handle Quick / Batch Issue Jersey
  const handleIssueJersey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueSportItemId) {
      toast.error('অনুগ্রহ করে খেলার নাম নির্বাচন করুন।');
      return;
    }
    if (issueStudentIds.length === 0) {
      toast.error('অনুগ্রহ করে অন্তত একজন শিক্ষার্থী নির্বাচন করুন।');
      return;
    }
    if (!issueJerseyNo.trim()) {
      toast.error('জার্সি নম্বর প্রদান করা আবশ্যক।');
      return;
    }

    setIsSubmitting(true);
    try {
      if (issueStudentIds.length === 1) {
        await ccaService.assignJerseyDirectly({
          sessionId: selectedSessionId,
          itemId: issueSportItemId,
          studentId: issueStudentIds[0],
          jerseyNo: issueJerseyNo.trim(),
          jerseyShortName: issueShortName.trim().toUpperCase() || undefined,
          jerseySize: issueSize,
        });
        toast.success('খেলোয়াড়কে জার্সি সফলভাবে বরাদ্দ করা হয়েছে।');
      } else {
        const startNo = parseInt(issueJerseyNo.trim(), 10) || 1;
        const isPadded = issueJerseyNo.trim().startsWith('0') && issueJerseyNo.trim().length > 1;
        const itemsPayload = issueStudentIds.map((stId, idx) => {
          const val = startNo + idx;
          const noStr = isPadded ? String(val).padStart(2, '0') : String(val);
          return {
            studentId: stId,
            jerseyNo: noStr,
            jerseySize: issueSize,
          };
        });

        await ccaService.assignJerseysDirectlyBulk({
          sessionId: selectedSessionId,
          itemId: issueSportItemId,
          items: itemsPayload,
        });
        toast.success(
          `${toBengaliNumber(itemsPayload.length)} জন খেলোয়াড়ের জার্সি সফলভাবে বরাদ্দ করা হয়েছে।`
        );
      }

      setIssueJerseyNo('');
      setIssueShortName('');
      setIssueStudentIds([]);
      await loadWorkspaceData();
    } catch (err: any) {
      toast.error(err?.message || 'জার্সি বরাদ্দ করতে ব্যর্থ হয়েছে।');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Single Return Jersey
  const handleMarkReturned = async (assignmentId: string) => {
    try {
      await ccaService.markJerseyReturned(assignmentId);
      toast.success('জার্সি ফেরত গ্রহণ সম্পন্ন হয়েছে। এটি এখন পরবর্তী খেলায় ব্যবহারের জন্য মজুত আছে।');
      await loadWorkspaceData();
    } catch (err: any) {
      toast.error(err?.message || 'ফেরত গ্রহণে ত্রুটি হয়েছে।');
    }
  };

  // Handle Re-Issue
  const handleMarkIssued = async (assignmentId: string) => {
    try {
      await ccaService.markJerseyIssued(assignmentId);
      toast.success('জার্সিটি পুনরায় খেলোয়াড়ের কাছে মাঠে বিতরণ হিসেবে চিহ্নিত হয়েছে।');
      await loadWorkspaceData();
    } catch (err: any) {
      toast.error(err?.message || 'বরাদ্দ করতে ত্রুটি হয়েছে।');
    }
  };

  // Handle Delete Single Assignment
  const handleDeleteAssignment = async (assignmentId: string, jerseyNo: string) => {
    const confirmed = window.confirm(`আপনি কি #${jerseyNo} জার্সির রেকর্ডটি মুছে ফেলতে চান?`);
    if (!confirmed) return;
    try {
      await ccaService.deleteJerseyAssignment(assignmentId);
      toast.success('জার্সির বরাদ্দ রেকর্ড সফলভাবে মুছে ফেলা হয়েছে।');
      await loadWorkspaceData();
    } catch (err: any) {
      toast.error(err?.message || 'রেকর্ড মুছতে ত্রুটি হয়েছে।');
    }
  };

  // Handle Bulk Delete
  const handleBulkDelete = async () => {
    if (selectedAssignmentIds.length === 0) return;
    const confirmed = window.confirm(
      `আপনি কি নির্বাচিত ${toBengaliNumber(selectedAssignmentIds.length)} টি জার্সির রেকর্ড মুছে ফেলতে চান?`
    );
    if (!confirmed) return;
    try {
      await ccaService.deleteJerseyAssignmentsBulk(selectedAssignmentIds);
      toast.success(`${toBengaliNumber(selectedAssignmentIds.length)} টি রেকর্ড মুছে ফেলা হয়েছে।`);
      await loadWorkspaceData();
    } catch (err: any) {
      toast.error(err?.message || 'বাল্ক ডিলিট ব্যর্থ হয়েছে।');
    }
  };

  // Handle Bulk Return
  const handleBulkReturn = async () => {
    if (selectedAssignmentIds.length === 0) return;
    try {
      await ccaService.updateJerseyDistributionBulk({
        assignmentIds: selectedAssignmentIds,
        distributionStatus: 'RETURNED',
      });
      toast.success(`${toBengaliNumber(selectedAssignmentIds.length)} টি জার্সি একসাথে ফেরত গ্রহণ সম্পন্ন হয়েছে।`);
      await loadWorkspaceData();
    } catch (err: any) {
      toast.error(err?.message || 'বাল্ক ফেরত গ্রহণ ব্যর্থ হয়েছে।');
    }
  };

  // Toggle Select All
  const handleToggleSelectAll = () => {
    if (selectedAssignmentIds.length === filteredAssignments.length) {
      setSelectedAssignmentIds([]);
    } else {
      setSelectedAssignmentIds(filteredAssignments.map((a) => a.id));
    }
  };

  // PDF Report Handlers
  const handleDownloadDistributionPdf = async () => {
    try {
      const selectedItem = sportsItems.find((s) => s.id === sportFilter);
      await generateJerseyDistributionRegisterPdf({
        institution,
        sessionName,
        event: activeEvent || undefined,
        item: selectedItem,
        assignments: filteredAssignments,
        staff,
      });
      toast.success('জার্সি বিতরণ ও গ্রহণ রেজিস্টার PDF ডাউনলোড সম্পন্ন হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'PDF তৈরিতে সমস্যা হয়েছে।');
    }
  };

  const handleDownloadPrintingPdf = async () => {
    try {
      const selectedItem = sportsItems.find((s) => s.id === sportFilter);
      await generateJerseyPrintingListPdf({
        institution,
        sessionName,
        event: activeEvent || undefined,
        item: selectedItem,
        assignments: filteredAssignments,
        staff,
      });
      toast.success('জার্সি সাইজ ও মুদ্রণ তালিকা PDF ডাউনলোড সম্পন্ন হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'PDF তৈরিতে সমস্যা হয়েছে।');
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50/70 overflow-hidden">
      {/* Top Banner & Quick Metrics */}
      <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
            <Shirt className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                আউটডোর খেলার জার্সি ব্যবস্থাপনা (Jersey Management)
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                স্বতন্ত্র মডিউল
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              ফুটবল, ভলিবল, কাবাডি ইত্যাদি আউটডোর খেলার জার্সি স্টক, বরাদ্দ ও ফেরত ট্র্যাকিং
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadDistributionPdf}
            className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
            title="বিতরণ ও ফেরত রেজিস্টার PDF"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>বিতরণ ও ফেরত রেজিস্টার PDF</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPrintingPdf}
            className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
            title="সাইজ ও মুদ্রণ তালিকা PDF"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>সাইজ ও প্রিন্ট তালিকা PDF</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Metric Cards */}
      <div className="px-3 sm:px-4 py-2 bg-slate-100/70 border-b border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 shrink-0">
        <div className="bg-white rounded-xl p-2.5 border border-slate-200/80 shadow-2xs flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 truncate">মোট জার্সি রেকর্ড</div>
            <div className="text-base font-bold text-slate-900 mt-0.5">{toBengaliNumber(metrics.total)} টি</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
            <Shirt className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-2.5 border border-amber-200 shadow-2xs flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-amber-700 truncate">মাঠে রয়েছে (বিতরণকৃত)</div>
            <div className="text-base font-bold text-amber-900 mt-0.5">{toBengaliNumber(metrics.distributed)} টি</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-2.5 border border-emerald-200 shadow-2xs flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-emerald-700 truncate">ফেরত এসেছে (মজুত)</div>
            <div className="text-base font-bold text-emerald-900 mt-0.5">{toBengaliNumber(metrics.returned)} টি</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <RotateCcw className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-2.5 border border-blue-200 shadow-2xs flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-blue-700 truncate">প্রস্তুতিধীন / অপেক্ষমাণ</div>
            <div className="text-base font-bold text-blue-900 mt-0.5">{toBengaliNumber(metrics.pending)} টি</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <Package className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Main Workspace Body: Left Issue Form + Right Active Table */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0 lg:overflow-hidden p-2.5 sm:p-3">
        {/* LEFT PANEL: Quick Issue Form (খেলোয়াড়কে জার্সি বরাদ্দ) */}
        <form
          onSubmit={handleIssueJersey}
          className="lg:col-span-4 bg-white rounded-xl border border-slate-200 flex flex-col min-h-0 shadow-2xs"
        >
          <div className="p-3 border-b border-slate-100 shrink-0">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Shirt className="w-4 h-4 text-indigo-600" />
              <span>খেলোয়াড়কে জার্সি বরাদ্দ দিন</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              খেলার নাম ও শিক্ষার্থী বেছে নিয়ে জার্সি নম্বর বরাদ্দ করুন
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {/* Sport/Activity Selector */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                খেলার নাম <span className="text-rose-500">*</span>
              </label>
              <select
                value={issueSportItemId}
                onChange={(e) => setIssueSportItemId(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:bg-white focus:outline-none"
              >
                {sportsItems.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.nameBn} {sp.nameEn ? `(${sp.nameEn})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Class & Section */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">শ্রেণি</label>
                <select
                  value={issueClassId}
                  onChange={(e) => {
                    setIssueClassId(e.target.value);
                    setIssueStudentIds([]);
                  }}
                  className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none"
                >
                  <option value="">সকল শ্রেণি</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameBn || c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">শাখা</label>
                <select
                  value={issueSectionId}
                  onChange={(e) => {
                    setIssueSectionId(e.target.value);
                    setIssueStudentIds([]);
                  }}
                  className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none"
                >
                  <option value="">সকল শাখা</option>
                  {sections
                    .filter((s) => !issueClassId || s.classId === issueClassId)
                    .map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.nameBn || sec.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Student Search & Select (Single or Multi-select) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-700">
                  শিক্ষার্থী / খেলোয়াড় <span className="text-rose-500">*</span>
                </label>
                {issueStudentIds.length > 0 && (
                  <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                    {toBengaliNumber(issueStudentIds.length)} জন নির্বাচিত
                  </span>
                )}
              </div>
              <CcaStudentSearchSelect
                students={students}
                classes={classes}
                sections={sections}
                selectedClassId={issueClassId}
                selectedSectionId={issueSectionId}
                selectedStudentIds={issueStudentIds}
                onSelectStudentIds={setIssueStudentIds}
                multiple={true}
                placeholder="খেলোয়াড় খুঁজুন বা নির্বাচন করুন (নাম বা রোল)..."
              />
            </div>

            {/* Jersey Number & Size */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {issueStudentIds.length > 1 ? 'শুরুর জার্সি নম্বর *' : 'জার্সি নম্বর *'}
                </label>
                <input
                  type="text"
                  placeholder={issueStudentIds.length > 1 ? 'যেমন: ০১ (পরপর বরাদ্দ)' : 'যেমন: ০১ বা ৭'}
                  value={issueJerseyNo}
                  onChange={(e) => setIssueJerseyNo(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">সাইজ</label>
                <select
                  value={issueSize}
                  onChange={(e) => setIssueSize(e.target.value as CcaJerseySize)}
                  className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none"
                >
                  <option value="S">S (Small)</option>
                  <option value="M">M (Medium)</option>
                  <option value="L">L (Large)</option>
                  <option value="XL">XL (Extra Large)</option>
                  <option value="XXL">XXL</option>
                </select>
              </div>
            </div>

            {/* Short Name Printed on Back (Optional) */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                জার্সির পেছনে নাম {issueStudentIds.length > 1 ? '(একক খেলোয়াড়ের জন্য)' : '(ঐচ্ছিক)'}
              </label>
              <input
                type="text"
                disabled={issueStudentIds.length > 1}
                placeholder={issueStudentIds.length > 1 ? 'একাধিক শিক্ষার্থীর ক্ষেত্রে প্রযোজ্য নয়' : 'যেমন: RAHIM, MAMUN'}
                value={issueShortName}
                onChange={(e) => setIssueShortName(e.target.value.toUpperCase())}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold uppercase text-slate-800 focus:bg-white focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
              />
            </div>
          </div>

          <div className="p-3 border-t border-slate-100 shrink-0 bg-slate-50/50">
            <button
              type="submit"
              disabled={isSubmitting || issueStudentIds.length === 0 || !issueJerseyNo.trim()}
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {issueStudentIds.length > 1
                  ? `একসাথে ${toBengaliNumber(issueStudentIds.length)} টি জার্সি বরাদ্দ করুন`
                  : 'জার্সি বরাদ্দ সম্পন্ন করুন'}
              </span>
            </button>
          </div>
        </form>

        {/* RIGHT PANEL: Jersey Tracking Table & Return Action */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 flex flex-col min-h-0 shadow-2xs overflow-hidden">
          {/* Filters & Bulk Action Header */}
          <div className="p-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0 bg-slate-50/50">
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={
                    filteredAssignments.length > 0 &&
                    selectedAssignmentIds.length === filteredAssignments.length
                  }
                  onChange={handleToggleSelectAll}
                  className="rounded text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5"
                />
                <span>সব ({toBengaliNumber(selectedAssignmentIds.length)})</span>
              </label>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-[11px] font-bold text-slate-700 focus:outline-none"
              >
                <option value="ALL">সকল স্ট্যাটাস</option>
                <option value="DISTRIBUTED">মাঠে রয়েছে (বিতরণকৃত)</option>
                <option value="RETURNED">ফেরত এসেছে (মজুত)</option>
                <option value="PENDING">অপেক্ষমাণ</option>
              </select>

              {/* Sport Filter */}
              <select
                value={sportFilter}
                onChange={(e) => setSportFilter(e.target.value)}
                className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-[11px] font-bold text-slate-700 focus:outline-none"
              >
                <option value="ALL">সকল খেলা</option>
                {sportsItems.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.nameBn}
                  </option>
                ))}
              </select>
            </div>

            {/* Bulk Return & Delete Buttons */}
            {selectedAssignmentIds.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleBulkReturn}
                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>ফেরত গ্রহণ ({toBengaliNumber(selectedAssignmentIds.length)})</span>
                </button>

                <button
                  type="button"
                  onClick={handleBulkDelete}
                  className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>মুছুন ({toBengaliNumber(selectedAssignmentIds.length)})</span>
                </button>
              </div>
            )}
          </div>

          {/* Table List */}
          <div className="flex-1 overflow-y-auto min-h-0">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 w-10 text-center">#</th>
                  <th className="py-2.5 px-3 w-20">জার্সি নং</th>
                  <th className="py-2.5 px-3">খেলোয়াড়ের নাম</th>
                  <th className="py-2.5 px-3">শ্রেণি ও শাখা</th>
                  <th className="py-2.5 px-3 text-center w-14">রোল</th>
                  <th className="py-2.5 px-3">খেলার নাম</th>
                  <th className="py-2.5 px-3 text-center w-14">সাইজ</th>
                  <th className="py-2.5 px-3 text-center">স্ট্যাটাস</th>
                  <th className="py-2.5 px-3 text-right">ফেরত ও অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredAssignments.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      কোনো জার্সি বরাদ্দ রেকর্ড পাওয়া যায়নি। বাম পাশের ফরম থেকে খেলোয়াড়কে জার্সি প্রদান করুন।
                    </td>
                  </tr>
                ) : (
                  filteredAssignments.map((a) => {
                    const isChecked = selectedAssignmentIds.includes(a.id);
                    const isDistributed = a.distributionStatus === 'DISTRIBUTED';
                    const isReturned = a.distributionStatus === 'RETURNED';

                    return (
                      <tr
                        key={a.id}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          isChecked ? 'bg-indigo-50/40' : ''
                        }`}
                      >
                        <td className="py-2 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              if (isChecked) {
                                setSelectedAssignmentIds((prev) =>
                                  prev.filter((id) => id !== a.id)
                                );
                              } else {
                                setSelectedAssignmentIds((prev) => [...prev, a.id]);
                              }
                            }}
                            className="rounded text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <span className="inline-block px-2.5 py-0.5 rounded-md bg-indigo-100 text-indigo-900 font-extrabold text-xs border border-indigo-200">
                            #{toBengaliNumber(a.jerseyNo)}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-bold text-slate-800">
                            {a.studentNameBn || a.studentName}
                          </div>
                          {a.jerseyShortName && (
                            <div className="text-[10px] text-slate-400 font-mono uppercase">
                              প্রিন্ট: {a.jerseyShortName}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {a.historicalClassNameBn}
                          {a.historicalSectionNameBn && ` (${a.historicalSectionNameBn})`}
                        </td>
                        <td className="py-2 px-3 text-center font-bold text-slate-700">
                          {toBengaliNumber(a.historicalRoll)}
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-800">
                          {a.itemNameBn}
                        </td>
                        <td className="py-2 px-3 text-center font-bold text-slate-700">
                          {a.jerseySize || 'M'}
                        </td>
                        <td className="py-2 px-3 text-center">
                          {isDistributed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              <span>মাঠে রয়েছে</span>
                            </span>
                          ) : isReturned ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <Check className="w-3 h-3" />
                              <span>ফেরত এসেছে</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                              <span>অপেক্ষমাণ</span>
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {isDistributed ? (
                              <button
                                type="button"
                                onClick={() => handleMarkReturned(a.id)}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[11px] font-bold flex items-center gap-1 transition-colors shadow-2xs"
                                title="খেলোয়াড়ের কাছ থেকে জার্সিটি ফেরত গ্রহণ করুন"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>ফেরত নিন</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleMarkIssued(a.id)}
                                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-colors border border-slate-200"
                                title="পুনরায় মাঠে বিতরণ চিহ্নিত করুন"
                              >
                                <span>পুনরায় প্রদান</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleDeleteAssignment(a.id, a.jerseyNo)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                              title="জার্সি বরাদ্দ রেকর্ড মুছুন"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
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
      </div>
    </div>
  );
};
