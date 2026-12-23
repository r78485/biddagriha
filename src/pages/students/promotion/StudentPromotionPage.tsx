import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowUpCircle,
  CheckCircle2,
  CheckSquare,
  Download,
  Eye,
  FileSpreadsheet,
  GraduationCap,
  History,
  RotateCcw,
  Search,
  Square,
  Users,
  X,
} from 'lucide-react';
import { db } from '../../../db/database';
import { useAppStore } from '../../../store/useAppStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { hasRolePermission } from '../../../security/permissions';
import { ModulePageHeader } from '../../../components/common/ModulePageHeader';
import { KpiStrip } from '../../../components/ui/KpiStrip';
import {
  evaluatePromotionCandidates,
  executePromotionBatch,
  recalculatePromotionRolls,
  rollbackPromotionBatch,
} from '../../../services/institutionalOperationsService';
import {
  PromotionBatchRecord,
  PromotionOutcome,
  PromotionRollStrategy,
  PromotionStudentItem,
} from '../../../types';
import { toBengaliNumber } from '../../../utils/bengaliUtils';
import { toBengaliRank } from '../../../utils/examCalculations';
import { exportInstitutionalTablePdf } from '../../../utils/institutionalPrintPdf';
import { exportSecureSpreadsheet } from '../../../utils/secureSpreadsheet';
import { isActiveStudent } from '../../../utils/studentStatus';
import { toast } from '../../../utils/toast';

export const StudentPromotionPage: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const institution = useAppStore((s) => s.institution);
  const staff = useAppStore((s) => s.staff);
  const students = useAppStore((s) => s.students);
  const academicClasses = useAppStore((s) => s.academicClasses);
  const academicSections = useAppStore((s) => s.academicSections);
  const academicGroups = useAppStore((s) => s.academicGroups);
  const academicSessions = useAppStore((s) => s.academicSessions);
  const examTerms = useAppStore((s) => s.examTerms);

  const activeRole = useAuthStore((s) => s.activeRole);
  const currentUser = useAuthStore((s) => s.currentUser);
  const canPromote = hasRolePermission(
    activeRole,
    'students:promote',
    currentUser?.allowedModules
  );

  const isBn = language === 'bn';
  const fmt = (val: string | number) => (isBn ? toBengaliNumber(val) : String(val));

  const [activeTab, setActiveTab] = useState<'evaluate' | 'history'>('evaluate');

  const sessionsList = useMemo(() => {
    const set = new Set<string>();
    (academicSessions || []).forEach((s) => {
      if (s.name) set.add(s.name);
    });
    const yr = new Date().getFullYear();
    set.add(String(yr - 1));
    set.add(String(yr));
    set.add(String(yr + 1));
    (students || []).forEach((st) => {
      if (st.session) set.add(st.session);
    });
    return Array.from(set).sort();
  }, [academicSessions, students]);

  const defaultFromSession = useMemo(() => {
    const def = (academicSessions || []).find((s) => s.isDefault)?.name;
    return def || String(new Date().getFullYear());
  }, [academicSessions]);

  const defaultToSession = useMemo(() => {
    const num = parseInt(defaultFromSession, 10);
    if (!Number.isNaN(num)) return String(num + 1);
    return defaultFromSession;
  }, [defaultFromSession]);

  const [fromSession, setFromSession] = useState<string>('all');
  const [fromClassId, setFromClassId] = useState<string>('');
  const [fromSectionId, setFromSectionId] = useState<string>('all');
  const [fromGroupId, setFromGroupId] = useState<string>('all');
  const [examTermId, setExamTermId] = useState<string>('');
  const [rollStrategy, setRollStrategy] = useState<PromotionRollStrategy>('merit');

  const [toSession, setToSession] = useState<string>(defaultToSession);
  const [toClassId, setToClassId] = useState<string>('');
  const [toSectionId, setToSectionId] = useState<string>('');
  const [toGroupId, setToGroupId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [items, setItems] = useState<PromotionStudentItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);

  // Batch History & Modal
  const batches =
    useLiveQuery(async () => {
      const list = await db.promotionBatches.toArray();
      return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }, []) || [];

  const [historySearch, setHistorySearch] = useState('');
  const [inspectingBatch, setInspectingBatch] = useState<PromotionBatchRecord | null>(null);
  const [rollingBackId, setRollingBackId] = useState<string | null>(null);

  // Auto-select first class and natural next target class
  useEffect(() => {
    if (!fromClassId && academicClasses.length > 0) {
      const firstId = academicClasses[0].id;
      setFromClassId(firstId);
      const nextCls = academicClasses[1];
      setToClassId(nextCls ? nextCls.id : 'GRADUATED');
    }
  }, [academicClasses, fromClassId]);

  const handleFromClassChange = (clsId: string) => {
    setFromClassId(clsId);
    const idx = academicClasses.findIndex((c) => c.id === clsId);
    if (idx >= 0 && idx + 1 < academicClasses.length) {
      setToClassId(academicClasses[idx + 1].id);
    } else {
      setToClassId('GRADUATED');
    }
  };

  // Re-evaluate whenever cohort/exam/target parameters change
  useEffect(() => {
    if (!fromClassId || !toClassId) {
      setItems([]);
      setSelectedIds(new Set());
      return;
    }
    const evaluated = evaluatePromotionCandidates({
      fromSession,
      fromClassId,
      fromSectionId,
      fromGroupId,
      toSession,
      toClassId,
      toSectionId: toSectionId || undefined,
      toGroupId: toGroupId || undefined,
      examTermId: examTermId || undefined,
      rollStrategy,
    });
    setItems(evaluated);
    setSelectedIds(new Set(evaluated.map((i) => i.studentId)));
  }, [
    fromSession,
    fromClassId,
    fromSectionId,
    fromGroupId,
    toSession,
    toClassId,
    toSectionId,
    toGroupId,
    examTermId,
    rollStrategy,
    students,
  ]);

  const handleOutcomeChange = (studentId: string, outcome: PromotionOutcome) => {
    const targetCls =
      toClassId === 'GRADUATED'
        ? undefined
        : academicClasses.find((c) => c.id === toClassId);
    const targetSec = toSectionId
      ? academicSections.find((s) => s.id === toSectionId)
      : undefined;
    const targetGrp = toGroupId
      ? academicGroups.find((g) => g.id === toGroupId)
      : undefined;

    setItems((prev) => {
      const next = prev.map((it) => {
        if (it.studentId !== studentId) return it;
        if (outcome === 'promoted') {
          return {
            ...it,
            outcome,
            newClassId: targetCls?.id || toClassId,
            newClassName: targetCls?.name || toClassId,
            newSectionId: targetSec?.id || it.previousSectionId,
            newSectionName: targetSec?.name || it.previousSectionName,
            newGroupId: targetGrp?.id || it.previousGroupId,
            newGroupName: targetGrp?.name || it.previousGroupName,
          };
        }
        return { ...it, outcome };
      });
      return recalculatePromotionRolls(next, rollStrategy);
    });
  };

  const handleRollOverride = (studentId: string, newRoll: string) => {
    setItems((prev) =>
      prev.map((it) => (it.studentId === studentId ? { ...it, newRoll } : it))
    );
  };

  const handleRemarkChange = (studentId: string, remarks: string) => {
    setItems((prev) =>
      prev.map((it) => (it.studentId === studentId ? { ...it, remarks } : it))
    );
  };

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase();
    return items.filter(
      (i) =>
        i.studentName.toLowerCase().includes(q) ||
        (i.studentNameBn && i.studentNameBn.includes(q)) ||
        i.studentCode.toLowerCase().includes(q) ||
        i.previousRoll.includes(q)
    );
  }, [items, searchQuery]);

  const selectedItems = useMemo(
    () => items.filter((i) => selectedIds.has(i.studentId)),
    [items, selectedIds]
  );

  const counts = useMemo(() => {
    let promoted = 0;
    let retained = 0;
    let graduated = 0;
    selectedItems.forEach((i) => {
      if (i.outcome === 'promoted') promoted += 1;
      else if (i.outcome === 'graduated') graduated += 1;
      else retained += 1;
    });
    return { promoted, retained, graduated };
  }, [selectedItems]);

  const totalActiveStudents = useMemo(
    () => (students || []).filter((s) => isActiveStudent(s)).length,
    [students]
  );

  const handleToggleAll = () => {
    if (selectedIds.size === filteredItems.length && filteredItems.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredItems.map((i) => i.studentId)));
    }
  };

  const handleToggleRow = (studentId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const handleExecutePromotion = async () => {
    if (!canPromote) {
      toast.error(isBn ? 'আপনার প্রমোশন কার্যকর করার অনুমতি নেই।' : 'Permission denied.');
      return;
    }
    if (selectedItems.length === 0) {
      toast.error(
        isBn ? 'অন্তত একজন শিক্ষার্থী নির্বাচন করুন।' : 'Select at least one student.'
      );
      return;
    }
    if (!toSession.trim()) {
      toast.error(isBn ? 'গন্তব্য সেশন প্রদান করুন।' : 'Target session is required.');
      return;
    }
    if (toClassId !== 'GRADUATED' && toClassId === fromClassId && fromSession === toSession) {
      toast.error(
        isBn
          ? 'একই সেশন ও একই শ্রেণিতে প্রমোশন করা যাবে না। সেশন বা গন্তব্য শ্রেণি পরিবর্তন করুন।'
          : 'Target class or session must differ from source.'
      );
      return;
    }

    setIsExecuting(true);
    try {
      const batch = await executePromotionBatch({
        fromSession: fromSession === 'all' ? defaultFromSession : fromSession,
        toSession,
        fromClassId,
        toClassId,
        toSectionId: toSectionId || undefined,
        toGroupId: toGroupId || undefined,
        examTermId: examTermId || undefined,
        rollStrategy,
        items: selectedItems,
        notes: notes.trim() || undefined,
      });

      toast.success(
        isBn
          ? `প্রমোশন ব্যাচ (${batch.batchNo}) সফলভাবে কার্যকর হয়েছে!`
          : `Promotion batch (${batch.batchNo}) executed successfully!`
      );
      setNotes('');
      setActiveTab('history');
    } catch (err) {
      toast.error((err as Error).message || 'Promotion failed');
    } finally {
      setIsExecuting(false);
    }
  };

  const handleRollback = async (batch: PromotionBatchRecord) => {
    if (!canPromote) return;
    setRollingBackId(batch.id);
    try {
      await rollbackPromotionBatch(batch.id);
      toast.success(
        isBn
          ? `ব্যাচ ${batch.batchNo} সফলভাবে পূর্বাবস্থায় ফিরিয়ে আনা হয়েছে।`
          : `Batch ${batch.batchNo} rolled back successfully.`
      );
      if (inspectingBatch?.id === batch.id) {
        const refreshed = await db.promotionBatches.get(batch.id);
        setInspectingBatch(refreshed || null);
      }
    } catch (err) {
      toast.error((err as Error).message || 'Rollback failed');
    } finally {
      setRollingBackId(null);
    }
  };

  const getOutcomeLabel = (outcome: PromotionOutcome) => {
    if (outcome === 'promoted') return isBn ? 'উত্তীর্ণ (প্রমোটেড)' : 'Promoted';
    if (outcome === 'graduated') return isBn ? 'চূড়ান্ত উত্তীর্ণ (অ্যালামনাই)' : 'Graduated';
    return isBn ? 'অপরিবর্তিত (রিটেইনড)' : 'Retained';
  };

  const handleExportBatchPdf = async (batch: PromotionBatchRecord) => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      orientation: 'landscape',
      title: isBn
        ? `শিক্ষার্থী শ্রেণি প্রমোশন শিট — ${batch.batchNo}`
        : `Student Promotion Sheet — ${batch.batchNo}`,
      subtitle: isBn
        ? `উৎস: ${batch.fromClassName} (${fmt(batch.fromSession)}) → গন্তব্য: ${batch.toClassName} (${fmt(batch.toSession)})`
        : `From: ${batch.fromClassName} (${batch.fromSession}) → To: ${batch.toClassName} (${batch.toSession})`,
      metaRight: isBn
        ? `তারিখ: ${fmt(batch.createdAt.slice(0, 10))}`
        : `Date: ${batch.createdAt.slice(0, 10)}`,
      columns: [
        { header: isBn ? 'ক্রম' : 'SL', align: 'center', width: '44px' },
        { header: isBn ? 'আইডি' : 'ID', width: '90px' },
        { header: isBn ? 'শিক্ষার্থীর নাম' : 'Student Name' },
        { header: isBn ? 'পূর্বের রোল' : 'Prev Roll', align: 'center', width: '75px' },
        { header: isBn ? 'জিপিএ / নম্বর' : 'GPA / Marks', align: 'center', width: '105px' },
        { header: isBn ? 'মেধাক্রম' : 'Merit', align: 'center', width: '70px' },
        { header: isBn ? 'সিদ্ধান্ত' : 'Outcome', align: 'center', width: '130px' },
        { header: isBn ? 'নতুন শ্রেণি' : 'New Class', width: '115px' },
        { header: isBn ? 'নতুন রোল' : 'New Roll', align: 'center', width: '75px' },
      ],
      rows: batch.items.map((it, idx) => [
        fmt(idx + 1),
        it.studentCode,
        isBn ? it.studentNameBn || it.studentName : it.studentName,
        fmt(it.previousRoll || '-'),
        it.examGpa !== undefined
          ? `${fmt(it.examGpa.toFixed(2))} (${fmt(it.examTotalMarks || 0)})`
          : '-',
        it.meritRank ? (isBn ? toBengaliRank(it.meritRank) : `#${it.meritRank}`) : '-',
        getOutcomeLabel(it.outcome),
        it.newClassName,
        it.outcome === 'graduated' ? '-' : fmt(it.newRoll || '-'),
      ]),
      filename: `Promotion_Sheet_${batch.batchNo}.pdf`,
      leftSignLabel: isBn ? 'শ্রেণি শিক্ষকের স্বাক্ষর' : 'Class Teacher',
    });
  };

  const handleExportBatchExcel = (batch: PromotionBatchRecord) => {
    const header = [
      'Batch No',
      'Student ID',
      'Student Name',
      'Previous Session',
      'Previous Class',
      'Previous Section',
      'Previous Roll',
      'Exam GPA',
      'Exam Marks',
      'Merit Rank',
      'Outcome',
      'New Session',
      'New Class',
      'New Section',
      'New Roll',
      'Remarks',
    ];
    const rows = batch.items.map((it) => [
      batch.batchNo,
      it.studentCode,
      it.studentNameBn || it.studentName,
      it.previousSession,
      it.previousClassName,
      it.previousSectionName || '',
      it.previousRoll,
      it.examGpa !== undefined ? it.examGpa.toFixed(2) : '',
      it.examTotalMarks !== undefined ? it.examTotalMarks : '',
      it.meritRank || '',
      it.outcome,
      it.newSession,
      it.newClassName,
      it.newSectionName || '',
      it.newRoll,
      it.remarks || '',
    ]);
    exportSecureSpreadsheet([header, ...rows], 'Promotion', `Promotion_${batch.batchNo}.xlsx`);
  };

  const filteredBatches = useMemo(() => {
    if (!historySearch.trim()) return batches;
    const q = historySearch.toLowerCase();
    return batches.filter(
      (b) =>
        b.batchNo.toLowerCase().includes(q) ||
        b.fromClassName.toLowerCase().includes(q) ||
        b.toClassName.toLowerCase().includes(q) ||
        b.toSession.toLowerCase().includes(q)
    );
  }, [batches, historySearch]);

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={isBn ? 'শিক্ষার্থী প্রমোশন ও শ্রেণি উন্নয়ন' : 'Student Promotion & Progression'}
        subtitle={
          isBn
            ? 'বার্ষিক পরীক্ষার ফলাফল ও মেধাক্রম অনুযায়ী পরবর্তী শিক্ষাবর্ষে শ্রেণি উন্নয়ন, রোল নির্ধারণ এবং চূড়ান্ত উত্তীর্ণ অ্যালামনাই স্থানান্তর'
            : 'Evaluate exam merit, assign new rolls, promote cohorts across sessions, or graduate terminal classes to Alumni'
        }
        icon={<ArrowUpCircle className="w-4 h-4" />}
        breadcrumbs={[
          { label: isBn ? 'শিক্ষার্থী' : 'Students', to: '/students' },
          { label: isBn ? 'প্রমোশন' : 'Promotion' },
        ]}
        tabs={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('evaluate')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'evaluate'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
              <span>{isBn ? 'মূল্যায়ন ও প্রমোশন কার্যকর' : 'Evaluate & Execute'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'history'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>
                {isBn
                  ? `প্রমোশন রেজিস্টার (${fmt(batches.length)})`
                  : `Batch Register (${batches.length})`}
              </span>
            </button>
          </div>
        }
      />

      <KpiStrip
        items={[
          {
            id: 'active',
            label: isBn ? 'মোট সক্রিয় শিক্ষার্থী' : 'Active Students',
            value: fmt(totalActiveStudents),
            icon: Users,
            accentClass: 'bg-slate-100 text-slate-700',
          },
          {
            id: 'cohort',
            label: isBn ? 'নির্বাচিত শ্রেণির প্রার্থী' : 'Selected Cohort',
            value: fmt(items.length),
            sublabel: isBn ? `${fmt(selectedItems.length)} জন নির্বাচিত` : `${selectedItems.length} selected`,
            icon: CheckSquare,
            accentClass: 'bg-indigo-50 text-indigo-700',
          },
          {
            id: 'promoted',
            label: isBn ? 'প্রমোশন / অ্যালামনাই প্রস্তুতি' : 'Ready to Advance',
            value: fmt(counts.promoted + counts.graduated),
            sublabel:
              counts.retained > 0
                ? isBn
                  ? `অপরিবর্তিত: ${fmt(counts.retained)} জন`
                  : `Retained: ${counts.retained}`
                : isBn
                ? 'মেধাক্রম ভিত্তিক রোল প্রস্তুত'
                : 'Rolls auto-computed',
            icon: GraduationCap,
            accentClass: 'bg-emerald-50 text-emerald-700',
          },
          {
            id: 'batches',
            label: isBn ? 'সম্পন্ন প্রমোশন ব্যাচ' : 'Executed Batches',
            value: fmt(batches.filter((b) => !b.isRolledBack).length),
            icon: History,
            accentClass: 'bg-amber-50 text-amber-700',
            onClick: () => setActiveTab('history'),
          },
        ]}
      />

      {activeTab === 'evaluate' && (
        <div className="space-y-4">
          {/* Source & Target Configuration */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Source Cohort */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wide border-b border-slate-100 pb-2">
                {isBn ? '১. বর্তমান শ্রেণি ও মূল্যায়ন উৎস' : '1. Current Cohort & Exam Basis'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'বর্তমান সেশন' : 'Current Session'}
                  </label>
                  <select
                    value={fromSession}
                    onChange={(e) => setFromSession(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="all">{isBn ? 'সকল সেশন' : 'All Sessions'}</option>
                    {sessionsList.map((ses) => (
                      <option key={ses} value={ses}>
                        {fmt(ses)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'বর্তমান শ্রেণি *' : 'Current Class *'}
                  </label>
                  <select
                    value={fromClassId}
                    onChange={(e) => handleFromClassChange(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {academicClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isBn ? c.nameBn || c.name : c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'শাখা ফিল্টার' : 'Section Filter'}
                  </label>
                  <select
                    value={fromSectionId}
                    onChange={(e) => setFromSectionId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="all">{isBn ? 'সকল শাখা' : 'All Sections'}</option>
                    {academicSections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isBn ? s.nameBn || s.name : s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'বিভাগ ফিল্টার' : 'Group Filter'}
                  </label>
                  <select
                    value={fromGroupId}
                    onChange={(e) => setFromGroupId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="all">{isBn ? 'সকল বিভাগ' : 'All Groups'}</option>
                    {academicGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {isBn ? g.nameBn || g.name : g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn
                      ? 'মূল্যায়ন পরীক্ষা (মেধাক্রম ও পাস/ফেল যাচাইয়ের জন্য ঐচ্ছিক)'
                      : 'Evaluation Exam Term (Optional for Merit & Pass/Fail)'}
                  </label>
                  <select
                    value={examTermId}
                    onChange={(e) => setExamTermId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">
                      {isBn
                        ? 'পরীক্ষা ছাড়াই সরাসরি শ্রেণি উন্নয়ন'
                        : 'Direct Promotion (Without Exam Filter)'}
                    </option>
                    {examTerms.map((term) => (
                      <option key={term.id} value={term.id}>
                        {isBn ? term.nameBn || term.name : term.name}
                        {term.year ? ` (${fmt(term.year)})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Target Destination */}
            <div className="bg-white rounded-xl border border-indigo-200 p-4 space-y-3">
              <div className="text-xs font-bold text-indigo-900 uppercase tracking-wide border-b border-indigo-100 pb-2">
                {isBn ? '২. গন্তব্য শিক্ষাবর্ষ, শ্রেণি ও রোল নীতি' : '2. Target Session, Class & Roll Policy'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'নতুন শিক্ষাবর্ষ / সেশন *' : 'Target Session *'}
                  </label>
                  <input
                    type="text"
                    list="promotion-target-sessions"
                    value={toSession}
                    onChange={(e) => setToSession(e.target.value)}
                    placeholder="2027"
                    className="w-full bg-indigo-50/40 border border-indigo-300 rounded-lg px-2.5 py-2 text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <datalist id="promotion-target-sessions">
                    {sessionsList.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'গন্তব্য শ্রেণি *' : 'Target Class *'}
                  </label>
                  <select
                    value={toClassId}
                    onChange={(e) => setToClassId(e.target.value)}
                    className="w-full bg-indigo-50/40 border border-indigo-300 rounded-lg px-2.5 py-2 text-xs font-bold text-indigo-950 outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {academicClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isBn ? c.nameBn || c.name : c.name}
                      </option>
                    ))}
                    <option value="GRADUATED">
                      {isBn
                        ? '🎓 চূড়ান্ত উত্তীর্ণ (অ্যালামনাই ডিরেক্টরিতে স্থানান্তর)'
                        : '🎓 Graduated (Move to Alumni Directory)'}
                    </option>
                  </select>
                </div>

                {toClassId !== 'GRADUATED' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isBn ? 'গন্তব্য শাখা' : 'Target Section'}
                      </label>
                      <select
                        value={toSectionId}
                        onChange={(e) => setToSectionId(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="">
                          {isBn ? 'পূর্বের শাখা অপরিবর্তিত রাখুন' : 'Keep Previous Section'}
                        </option>
                        {academicSections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {isBn ? s.nameBn || s.name : s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isBn ? 'গন্তব্য বিভাগ' : 'Target Group'}
                      </label>
                      <select
                        value={toGroupId}
                        onChange={(e) => setToGroupId(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="">
                          {isBn ? 'পূর্বের বিভাগ অপরিবর্তিত রাখুন' : 'Keep Previous Group'}
                        </option>
                        {academicGroups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {isBn ? g.nameBn || g.name : g.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'নতুন রোল নির্ধারণ পদ্ধতি' : 'New Roll Assignment Strategy'}
                  </label>
                  <select
                    value={rollStrategy}
                    onChange={(e) => setRollStrategy(e.target.value as PromotionRollStrategy)}
                    disabled={toClassId === 'GRADUATED'}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                  >
                    <option value="merit">
                      {isBn ? 'মেধাক্রম অনুযায়ী (১, ২, ৩...)' : 'By Merit Rank (1, 2, 3...)'}
                    </option>
                    <option value="sequential">
                      {isBn ? 'পূর্বের রোল ক্রমানুসারে (১, ২, ৩...)' : 'Sequential by Previous Roll'}
                    </option>
                    <option value="keep">
                      {isBn ? 'পূর্বের রোল অপরিবর্তিত রাখুন' : 'Keep Existing Roll Number'}
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'অফিস নোট / মন্তব্য' : 'Batch Notes'}
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      isBn ? 'বার্ষিক পরীক্ষা ফলাফল ভিত্তিক প্রমোশন' : 'Annual progression remarks'
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Candidate Roster Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleAll}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {selectedIds.size === filteredItems.length && filteredItems.length > 0 ? (
                    <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                  ) : (
                    <Square className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>{isBn ? 'সব নির্বাচন' : 'Select All'}</span>
                </button>
                <span className="text-xs font-semibold text-slate-600">
                  {isBn
                    ? `প্রমোটেড: ${fmt(counts.promoted)} • রিটেইনড: ${fmt(counts.retained)} • অ্যালামনাই: ${fmt(counts.graduated)}`
                    : `Promoted: ${counts.promoted} • Retained: ${counts.retained} • Graduated: ${counts.graduated}`}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isBn ? 'নাম, আইডি বা রোল খুঁজুন...' : 'Search student...'}
                    className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                {canPromote && (
                  <button
                    type="button"
                    disabled={isExecuting || selectedItems.length === 0}
                    onClick={handleExecutePromotion}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {isExecuting
                        ? isBn
                          ? 'কার্যকর হচ্ছে...'
                          : 'Executing...'
                        : isBn
                        ? `প্রমোশন কার্যকর করুন (${fmt(selectedItems.length)})`
                        : `Execute (${selectedItems.length})`}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                {isBn
                  ? 'নির্বাচিত শ্রেণি ও ফিল্টারে কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।'
                  : 'No active students found matching the selected cohort filters.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 w-10 text-center">#</th>
                      <th className="py-2.5 px-3">{isBn ? 'শিক্ষার্থী ও আইডি' : 'Student & ID'}</th>
                      <th className="py-2.5 px-3 text-center">{isBn ? 'পূর্বের রোল' : 'Prev Roll'}</th>
                      <th className="py-2.5 px-3 text-center">
                        {isBn ? 'ফলাফল (জিপিএ / নম্বর)' : 'Exam Result'}
                      </th>
                      <th className="py-2.5 px-3 text-center">{isBn ? 'মেধাক্রম' : 'Merit'}</th>
                      <th className="py-2.5 px-3">{isBn ? 'প্রমোশন সিদ্ধান্ত' : 'Decision'}</th>
                      <th className="py-2.5 px-3 text-center">{isBn ? 'নতুন রোল' : 'New Roll'}</th>
                      <th className="py-2.5 px-3">{isBn ? 'মন্তব্য' : 'Remarks'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredItems.map((item) => {
                      const checked = selectedIds.has(item.studentId);
                      return (
                        <tr
                          key={item.studentId}
                          className={checked ? 'bg-white hover:bg-slate-50/70' : 'bg-slate-50/50 opacity-60'}
                        >
                          <td className="py-2 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleRow(item.studentId)}
                              className="w-3.5 h-3.5 rounded text-indigo-600 border-slate-300"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <div className="font-semibold text-slate-800">
                              {isBn ? item.studentNameBn || item.studentName : item.studentName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {item.studentCode}
                              {item.previousSectionName ? ` • ${item.previousSectionName}` : ''}
                              {item.previousGroupName ? ` • ${item.previousGroupName}` : ''}
                            </div>
                          </td>
                          <td className="py-2 px-3 text-center font-mono font-semibold text-slate-700">
                            {fmt(item.previousRoll)}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {item.examGpa !== undefined ? (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                  item.examPassed
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                }`}
                              >
                                {item.examGrade} ({fmt(item.examGpa.toFixed(2))}) •{' '}
                                {fmt(item.examTotalMarks || 0)}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center font-semibold text-indigo-700">
                            {item.meritRank
                              ? isBn
                                ? toBengaliRank(item.meritRank)
                                : `#${item.meritRank}`
                              : '—'}
                          </td>
                          <td className="py-2 px-3">
                            <select
                              value={item.outcome}
                              onChange={(e) =>
                                handleOutcomeChange(
                                  item.studentId,
                                  e.target.value as PromotionOutcome
                                )
                              }
                              className={`border rounded-lg px-2 py-1 text-xs font-semibold outline-none ${
                                item.outcome === 'promoted'
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                  : item.outcome === 'graduated'
                                  ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                                  : 'bg-amber-50 border-amber-300 text-amber-800'
                              }`}
                            >
                              {toClassId !== 'GRADUATED' && (
                                <option value="promoted">
                                  {isBn ? 'উত্তীর্ণ (প্রমোটেড)' : 'Promoted'}
                                </option>
                              )}
                              <option value="graduated">
                                {isBn ? 'চূড়ান্ত উত্তীর্ণ (অ্যালামনাই)' : 'Graduated (Alumni)'}
                              </option>
                              <option value="retained">
                                {isBn ? 'অপরিবর্তিত (রিটেইনড)' : 'Retained'}
                              </option>
                            </select>
                          </td>
                          <td className="py-2 px-3 text-center">
                            {item.outcome === 'graduated' ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              <input
                                type="text"
                                value={item.newRoll}
                                onChange={(e) =>
                                  handleRollOverride(item.studentId, e.target.value)
                                }
                                className="w-16 text-center font-mono font-bold bg-slate-50 border border-slate-300 rounded-md px-1.5 py-1 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            )}
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={item.remarks || ''}
                              onChange={(e) => handleRemarkChange(item.studentId, e.target.value)}
                              placeholder={isBn ? 'মন্তব্য...' : 'Note...'}
                              className="w-full min-w-[110px] bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-xs text-slate-700 outline-none focus:border-indigo-400"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-800">
              {isBn ? 'সম্পাদিত প্রমোশন ব্যাচ রেজিস্টার' : 'Executed Promotion Batch Register'}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder={isBn ? 'ব্যাচ নং বা শ্রেণি খুঁজুন...' : 'Search batch or class...'}
                className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {filteredBatches.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {isBn
                ? 'এখনো কোনো প্রমোশন ব্যাচ সম্পাদিত হয়নি।'
                : 'No promotion batches have been executed yet.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">{isBn ? 'ব্যাচ নং ও তারিখ' : 'Batch & Date'}</th>
                    <th className="py-2.5 px-3">{isBn ? 'উৎস শ্রেণি → গন্তব্য' : 'Cohort Transition'}</th>
                    <th className="py-2.5 px-3 text-center">{isBn ? 'রোল নীতি' : 'Roll Policy'}</th>
                    <th className="py-2.5 px-3 text-center">{isBn ? 'সারসংক্ষেপ' : 'Summary'}</th>
                    <th className="py-2.5 px-3 text-center">{isBn ? 'অবস্থা' : 'Status'}</th>
                    <th className="py-2.5 px-3 text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBatches.map((batch) => (
                    <tr key={batch.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-slate-800">{batch.batchNo}</div>
                        <div className="text-[11px] text-slate-500">
                          {fmt(batch.createdAt.slice(0, 10))} • {batch.createdBy}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800">
                          {batch.fromClassName} ({fmt(batch.fromSession)}) → {batch.toClassName} (
                          {fmt(batch.toSession)})
                        </div>
                        {batch.examTermName && (
                          <div className="text-[11px] text-slate-500">
                            {isBn ? 'পরীক্ষা:' : 'Exam:'} {batch.examTermName}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center capitalize font-medium text-slate-700">
                        {batch.rollStrategy}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
                          {isBn
                            ? `প্রমোটেড: ${fmt(batch.promotedCount)} | রিটেইনড: ${fmt(batch.retainedCount)} | অ্যালামনাই: ${fmt(batch.graduatedCount)}`
                            : `P:${batch.promotedCount} | R:${batch.retainedCount} | G:${batch.graduatedCount}`}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {batch.isRolledBack ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                            {isBn ? 'রোলব্যাককৃত' : 'Rolled Back'}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                            {isBn ? 'কার্যকর' : 'Applied'}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setInspectingBatch(batch)}
                            title={isBn ? 'বিস্তারিত দেখুন' : 'View Roster'}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportBatchPdf(batch)}
                            title={isBn ? 'প্রমোশন শিট PDF' : 'Download PDF'}
                            className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportBatchExcel(batch)}
                            title={isBn ? 'Excel এক্সপোর্ট' : 'Export Excel'}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                          </button>
                          {canPromote && !batch.isRolledBack && (
                            <button
                              type="button"
                              disabled={rollingBackId === batch.id}
                              onClick={() => handleRollback(batch)}
                              title={isBn ? 'রোলব্যাক করুন' : 'Rollback Batch'}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Batch Roster Inspection Modal */}
      {inspectingBatch && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {isBn
                    ? `প্রমোশন ব্যাচ বিবরণী — ${inspectingBatch.batchNo}`
                    : `Promotion Batch Roster — ${inspectingBatch.batchNo}`}
                </h3>
                <p className="text-xs text-slate-500">
                  {inspectingBatch.fromClassName} ({fmt(inspectingBatch.fromSession)}) →{' '}
                  {inspectingBatch.toClassName} ({fmt(inspectingBatch.toSession)})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExportBatchPdf(inspectingBatch)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectingBatch(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <table className="w-full text-xs text-left border border-slate-200">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-2.5">{isBn ? 'আইডি' : 'ID'}</th>
                    <th className="py-2 px-2.5">{isBn ? 'নাম' : 'Name'}</th>
                    <th className="py-2 px-2.5 text-center">{isBn ? 'পূর্বের রোল' : 'Prev Roll'}</th>
                    <th className="py-2 px-2.5 text-center">{isBn ? 'জিপিএ' : 'GPA'}</th>
                    <th className="py-2 px-2.5 text-center">{isBn ? 'সিদ্ধান্ত' : 'Outcome'}</th>
                    <th className="py-2 px-2.5">{isBn ? 'নতুন শ্রেণি' : 'New Class'}</th>
                    <th className="py-2 px-2.5 text-center">{isBn ? 'নতুন রোল' : 'New Roll'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inspectingBatch.items.map((it) => (
                    <tr key={it.studentId}>
                      <td className="py-1.5 px-2.5 font-mono">{it.studentCode}</td>
                      <td className="py-1.5 px-2.5 font-medium">
                        {isBn ? it.studentNameBn || it.studentName : it.studentName}
                      </td>
                      <td className="py-1.5 px-2.5 text-center">{fmt(it.previousRoll)}</td>
                      <td className="py-1.5 px-2.5 text-center">
                        {it.examGpa !== undefined ? fmt(it.examGpa.toFixed(2)) : '—'}
                      </td>
                      <td className="py-1.5 px-2.5 text-center font-semibold">
                        {getOutcomeLabel(it.outcome)}
                      </td>
                      <td className="py-1.5 px-2.5">{it.newClassName}</td>
                      <td className="py-1.5 px-2.5 text-center font-bold">
                        {it.outcome === 'graduated' ? '—' : fmt(it.newRoll)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentPromotionPage;
