import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRightLeft,
  CheckCircle2,
  CheckSquare,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  History,
  Printer,
  Search,
  Square,
  Trash2,
  Users,
} from 'lucide-react';
import { db } from '../../../db/database';
import { useAppStore } from '../../../store/useAppStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { hasRolePermission } from '../../../security/permissions';
import { ModulePageHeader } from '../../../components/common/ModulePageHeader';
import { KpiStrip } from '../../../components/ui/KpiStrip';
import {
  deleteInternalTransferRecord,
  executeInternalTransfer,
} from '../../../services/institutionalOperationsService';
import { InternalTransferRecord, InternalTransferType } from '../../../types';
import {
  isClassMatch,
  isGroupMatch,
  isSectionMatch,
  isSessionMatch,
} from '../../../utils/academicRelations';
import { toBengaliNumber } from '../../../utils/bengaliUtils';
import {
  exportInstitutionalTablePdf,
  exportReactElementToPdf,
  formatInstitutionAddressLine,
  resolveHeadmasterSignatory,
} from '../../../utils/institutionalPrintPdf';
import { exportSecureSpreadsheet } from '../../../utils/secureSpreadsheet';
import { isActiveStudent } from '../../../utils/studentStatus';
import { toast } from '../../../utils/toast';

export const StudentTransferPage: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const institution = useAppStore((s) => s.institution);
  const staff = useAppStore((s) => s.staff);
  const students = useAppStore((s) => s.students);
  const academicClasses = useAppStore((s) => s.academicClasses);
  const academicSections = useAppStore((s) => s.academicSections);
  const academicGroups = useAppStore((s) => s.academicGroups);
  const academicSessions = useAppStore((s) => s.academicSessions);

  const activeRole = useAuthStore((s) => s.activeRole);
  const currentUser = useAuthStore((s) => s.currentUser);
  const canTransfer = hasRolePermission(
    activeRole,
    'students:transfer',
    currentUser?.allowedModules
  );

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? toBengaliNumber(v) : String(v));

  const [activeTab, setActiveTab] = useState<'execute' | 'register'>('execute');
  const [mode, setMode] = useState<'single' | 'batch'>('single');

  const sessionsList = useMemo(() => {
    const set = new Set<string>();
    (academicSessions || []).forEach((s) => {
      if (s.name) set.add(s.name);
    });
    const yr = new Date().getFullYear();
    set.add(String(yr));
    set.add(String(yr + 1));
    (students || []).forEach((st) => {
      if (st.session) set.add(st.session);
    });
    return Array.from(set).sort();
  }, [academicSessions, students]);

  const activeStudents = useMemo(
    () => (students || []).filter((s) => isActiveStudent(s)),
    [students]
  );

  // Single mode state
  const [singleClassFilter, setSingleClassFilter] = useState<string>('all');
  const [singleStudentId, setSingleStudentId] = useState<string>('');
  const [singleToRoll, setSingleToRoll] = useState<string>('');

  // Batch mode state
  const [srcSession, setSrcSession] = useState<string>('all');
  const [srcClassId, setSrcClassId] = useState<string>('all');
  const [srcSectionId, setSrcSectionId] = useState<string>('all');
  const [srcGroupId, setSrcGroupId] = useState<string>('all');
  const [batchSearch, setBatchSearch] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [rollMode, setRollMode] = useState<'keep' | 'sequential' | 'custom_start'>('keep');
  const [customStartRoll, setCustomStartRoll] = useState<number>(1);

  // Shared destination & office order state
  const [transferType, setTransferType] = useState<InternalTransferType>('section_change');
  const [toSession, setToSession] = useState<string>(String(new Date().getFullYear()));
  const [toClassId, setToClassId] = useState<string>('');
  const [toSectionId, setToSectionId] = useState<string>('');
  const [toGroupId, setToGroupId] = useState<string>('');
  const [effectiveDate, setEffectiveDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [customOrderNo, setCustomOrderNo] = useState<string>('');
  const [approvedByStaffId, setApprovedByStaffId] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Register state
  const transfers =
    useLiveQuery(async () => {
      const list = await db.internalTransfers.toArray();
      return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }, []) || [];

  const [regSearch, setRegSearch] = useState('');
  const [regTypeFilter, setRegTypeFilter] = useState<string>('all');

  useEffect(() => {
    if (!toClassId && academicClasses.length > 0) {
      setToClassId(academicClasses[0].id);
    }
    if (!toSectionId && academicSections.length > 0) {
      setToSectionId(academicSections[0].id);
    }
    if (!toGroupId && academicGroups.length > 0) {
      setToGroupId(academicGroups[0].id);
    }
  }, [academicClasses, academicSections, academicGroups, toClassId, toSectionId, toGroupId]);

  const singleCandidates = useMemo(() => {
    return activeStudents.filter((s) =>
      singleClassFilter === 'all' ? true : isClassMatch(s, singleClassFilter, academicClasses)
    );
  }, [activeStudents, singleClassFilter, academicClasses]);

  const selectedSingleStudent = useMemo(
    () => activeStudents.find((s) => s.id === singleStudentId) || null,
    [activeStudents, singleStudentId]
  );

  useEffect(() => {
    if (selectedSingleStudent) {
      setSingleToRoll(selectedSingleStudent.roll || '1');
      if (selectedSingleStudent.session) setToSession(selectedSingleStudent.session);
      if (selectedSingleStudent.classId) setToClassId(selectedSingleStudent.classId);
      if (selectedSingleStudent.sectionId) setToSectionId(selectedSingleStudent.sectionId);
      if (selectedSingleStudent.groupId) setToGroupId(selectedSingleStudent.groupId);
    }
  }, [selectedSingleStudent]);

  const batchCandidates = useMemo(() => {
    return activeStudents.filter((s) => {
      if (srcSession !== 'all' && !isSessionMatch(s, srcSession, academicSessions)) return false;
      if (srcClassId !== 'all' && !isClassMatch(s, srcClassId, academicClasses)) return false;
      if (srcSectionId !== 'all' && !isSectionMatch(s, srcSectionId, academicSections))
        return false;
      if (srcGroupId !== 'all' && !isGroupMatch(s, srcGroupId, academicGroups)) return false;
      if (!batchSearch.trim()) return true;
      const q = batchSearch.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        (s.nameBn && s.nameBn.includes(q)) ||
        s.studentId.toLowerCase().includes(q) ||
        (s.roll && s.roll.includes(q))
      );
    });
  }, [
    activeStudents,
    srcSession,
    srcClassId,
    srcSectionId,
    srcGroupId,
    batchSearch,
    academicSessions,
    academicClasses,
    academicSections,
    academicGroups,
  ]);

  const getTransferTypeLabel = (type: InternalTransferType) => {
    switch (type) {
      case 'section_change':
        return isBn ? 'শাখা পরিবর্তন' : 'Section Change';
      case 'group_change':
        return isBn ? 'বিভাগ পরিবর্তন' : 'Group Change';
      case 'class_adjustment':
        return isBn ? 'শ্রেণি সমন্বয়' : 'Class Adjustment';
      case 'session_migration':
        return isBn ? 'সেশন স্থানান্তর' : 'Session Migration';
    }
  };

  const handleSubmitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canTransfer) {
      toast.error(isBn ? 'আপনার স্থানান্তর অনুমোদনের অনুমতি নেই।' : 'Permission denied.');
      return;
    }
    if (!toClassId) {
      toast.error(isBn ? 'গন্তব্য শ্রেণি নির্বাচন করুন।' : 'Select destination class.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'single') {
        if (!selectedSingleStudent) {
          toast.error(isBn ? 'একজন শিক্ষার্থী নির্বাচন করুন।' : 'Select a student.');
          setIsSubmitting(false);
          return;
        }
        const created = await executeInternalTransfer({
          transferType,
          effectiveDate,
          reason: reason.trim() || getTransferTypeLabel(transferType),
          approvedByStaffId: approvedByStaffId || undefined,
          customOrderNo: customOrderNo || undefined,
          items: [
            {
              studentId: selectedSingleStudent.id,
              toSession,
              toClassId,
              toSectionId: toSectionId || undefined,
              toGroupId: toGroupId || undefined,
              toRoll: singleToRoll || selectedSingleStudent.roll || '1',
            },
          ],
        });
        toast.success(
          isBn
            ? `অফিস আদেশ (${created[0]?.orderNo}) অনুযায়ী শিক্ষার্থী স্থানান্তর সম্পন্ন!`
            : `Transfer completed under order ${created[0]?.orderNo}!`
        );
        setSingleStudentId('');
      } else {
        const chosen = batchCandidates
          .filter((s) => selectedIds.has(s.id))
          .sort((a, b) => (parseInt(a.roll, 10) || 0) - (parseInt(b.roll, 10) || 0));
        if (chosen.length === 0) {
          toast.error(
            isBn ? 'অন্তত একজন শিক্ষার্থী নির্বাচন করুন।' : 'Select at least one student.'
          );
          setIsSubmitting(false);
          return;
        }
        const startRoll = rollMode === 'custom_start' ? Math.max(1, customStartRoll) : 1;
        const created = await executeInternalTransfer({
          transferType,
          effectiveDate,
          reason: reason.trim() || getTransferTypeLabel(transferType),
          approvedByStaffId: approvedByStaffId || undefined,
          customOrderNo: customOrderNo || undefined,
          items: chosen.map((st, idx) => ({
            studentId: st.id,
            toSession,
            toClassId,
            toSectionId: toSectionId || undefined,
            toGroupId: toGroupId || undefined,
            toRoll:
              rollMode === 'keep'
                ? st.roll || '1'
                : String(startRoll + idx),
          })),
        });
        toast.success(
          isBn
            ? `${fmt(created.length)} জন শিক্ষার্থীর অভ্যন্তরীণ স্থানান্তর সম্পন্ন হয়েছে!`
            : `Transferred ${created.length} students!`
        );
        setSelectedIds(new Set());
      }
      setReason('');
      setCustomOrderNo('');
      setActiveTab('register');
    } catch (err) {
      toast.error((err as Error).message || 'Transfer failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintOfficeOrder = async (rec: InternalTransferRecord) => {
    // Group all records sharing the same orderNo so batch office orders print together cleanly
    const sameOrderRecords = transfers.filter((t) => t.orderNo === rec.orderNo);
    const head = resolveHeadmasterSignatory(institution, staff, isBn);
    const instName = isBn
      ? institution?.nameBn || institution?.name || 'শিক্ষা প্রতিষ্ঠান'
      : institution?.name || 'Educational Institution';
    const addr = formatInstitutionAddressLine(institution, isBn);

    const doc = (
      <div
        data-pdf-page="true"
        style={{
          width: '794px',
          minHeight: '1123px',
          padding: '48px 54px',
          boxSizing: 'border-box',
          backgroundColor: '#ffffff',
          color: '#0f172a',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif",
        }}
      >
        <div>
          <div
            style={{
              textAlign: 'center',
              borderBottom: '2px solid #0f172a',
              paddingBottom: '12px',
              marginBottom: '18px',
            }}
          >
            <div style={{ fontSize: '23px', fontWeight: 800 }}>{instName}</div>
            {addr && <div style={{ fontSize: '12.5px', color: '#334155' }}>{addr}</div>}
            {institution?.eiin && (
              <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>
                EIIN: {fmt(institution.eiin)}
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '12.5px',
              fontWeight: 600,
              marginBottom: '20px',
            }}
          >
            <div>
              {isBn ? 'স্মারক / আদেশ নং: ' : 'Order No: '}
              {rec.orderNo}
            </div>
            <div>
              {isBn ? 'কার্যকর তারিখ: ' : 'Effective Date: '}
              {fmt(rec.effectiveDate)}
            </div>
          </div>

          <div
            style={{
              textAlign: 'center',
              fontSize: '17px',
              fontWeight: 800,
              textDecoration: 'underline',
              marginBottom: '16px',
            }}
          >
            {isBn
              ? `অফিস আদেশ — অভ্যন্তরীণ ${getTransferTypeLabel(rec.transferType)}`
              : `Office Order — Internal ${getTransferTypeLabel(rec.transferType)}`}
          </div>

          <p style={{ fontSize: '13px', lineHeight: 1.7, marginBottom: '16px' }}>
            {isBn
              ? `এতদ্বারা সংশ্লিষ্ট সকলের অবগতির জন্য জানানো যাচ্ছে যে, "${rec.reason}" কারণে নিম্নবর্ণিত শিক্ষার্থী/শিক্ষার্থীদের বর্তমান অবস্থান হতে নতুন নির্ধারিত শ্রেণি, শাখা ও রোলে স্থানান্তর অনুমোদন করা হলো:`
              : `This is to notify all concerned that due to "${rec.reason}", the following student(s) are hereby internally transferred to their newly assigned academic placement:`}
          </p>

          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '12px',
              marginBottom: '22px',
            }}
          >
            <thead>
              <tr style={{ backgroundColor: '#f1f5f9' }}>
                <th style={{ border: '1px solid #64748b', padding: '7px' }}>
                  {isBn ? 'আইডি ও নাম' : 'Student'}
                </th>
                <th style={{ border: '1px solid #64748b', padding: '7px' }}>
                  {isBn ? 'পূর্বের অবস্থান' : 'Previous Placement'}
                </th>
                <th style={{ border: '1px solid #64748b', padding: '7px' }}>
                  {isBn ? 'নতুন অবস্থান' : 'New Placement'}
                </th>
              </tr>
            </thead>
            <tbody>
              {sameOrderRecords.map((row) => (
                <tr key={row.id}>
                  <td style={{ border: '1px solid #94a3b8', padding: '6px 7px' }}>
                    <strong>{isBn ? row.studentNameBn || row.studentName : row.studentName}</strong>
                    <div style={{ fontSize: '11px', color: '#475569' }}>ID: {row.studentCode}</div>
                  </td>
                  <td style={{ border: '1px solid #94a3b8', padding: '6px 7px' }}>
                    {row.fromClassName}
                    {row.fromSectionName ? ` • ${row.fromSectionName}` : ''}
                    {row.fromGroupName ? ` • ${row.fromGroupName}` : ''} (
                    {isBn ? 'রোল' : 'Roll'}: {fmt(row.fromRoll)})
                  </td>
                  <td
                    style={{
                      border: '1px solid #94a3b8',
                      padding: '6px 7px',
                      fontWeight: 700,
                    }}
                  >
                    {row.toClassName}
                    {row.toSectionName ? ` • ${row.toSectionName}` : ''}
                    {row.toGroupName ? ` • ${row.toGroupName}` : ''} ({isBn ? 'রোল' : 'Roll'}:{' '}
                    {fmt(row.toRoll)})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ fontSize: '12px', color: '#334155' }}>
            <strong>{isBn ? 'অনুলিপি:' : 'Copy to:'}</strong>{' '}
            {isBn
              ? '১. সংশ্লিষ্ট শ্রেণি শিক্ষক  ২. একাডেমিক ও হাজিরা শাখা  ৩. অফিস নথি।'
              : '1. Class Teacher  2. Academic & Attendance Section  3. Office File.'}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            paddingTop: '36px',
            fontSize: '12px',
          }}
        >
          <div style={{ borderTop: '1px solid #475569', paddingTop: '4px', minWidth: '150px', textAlign: 'center' }}>
            {rec.approvedByName || (isBn ? 'একাডেমিক সমন্বয়কারী' : 'Academic Coordinator')}
          </div>
          <div style={{ textAlign: 'center', minWidth: '180px' }}>
            {head.signature && (
              <img
                src={head.signature}
                alt="Signature"
                style={{ height: '34px', objectFit: 'contain', margin: '0 auto 3px auto', display: 'block' }}
              />
            )}
            <div style={{ borderTop: '1px solid #0f172a', paddingTop: '4px', fontWeight: 700 }}>
              {head.name || head.title}
            </div>
            {head.name && <div style={{ fontSize: '11px', color: '#475569' }}>{head.title}</div>}
          </div>
        </div>
      </div>
    );

    await exportReactElementToPdf(doc, `Transfer_Order_${rec.orderNo}.pdf`);
  };

  const filteredTransfers = useMemo(() => {
    return transfers.filter((t) => {
      if (regTypeFilter !== 'all' && t.transferType !== regTypeFilter) return false;
      if (!regSearch.trim()) return true;
      const q = regSearch.toLowerCase();
      return (
        t.orderNo.toLowerCase().includes(q) ||
        t.studentName.toLowerCase().includes(q) ||
        (t.studentNameBn && t.studentNameBn.includes(q)) ||
        t.studentCode.toLowerCase().includes(q)
      );
    });
  }, [transfers, regSearch, regTypeFilter]);

  const handleExportRegisterPdf = async () => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      orientation: 'landscape',
      title: isBn
        ? 'অভ্যন্তরীণ শিক্ষার্থী স্থানান্তর রেজিস্টার'
        : 'Internal Student Transfer Register',
      columns: [
        { header: isBn ? 'আদেশ নং' : 'Order No', width: '105px' },
        { header: isBn ? 'তারিখ' : 'Date', align: 'center', width: '85px' },
        { header: isBn ? 'ধরন' : 'Type', width: '105px' },
        { header: isBn ? 'শিক্ষার্থী ও আইডি' : 'Student' },
        { header: isBn ? 'পূর্বের অবস্থান' : 'From' },
        { header: isBn ? 'নতুন অবস্থান' : 'To' },
        { header: isBn ? 'কারণ' : 'Reason' },
      ],
      rows: filteredTransfers.map((t) => [
        t.orderNo,
        fmt(t.effectiveDate),
        getTransferTypeLabel(t.transferType),
        `${isBn ? t.studentNameBn || t.studentName : t.studentName} (${t.studentCode})`,
        `${t.fromClassName}${t.fromSectionName ? ` / ${t.fromSectionName}` : ''} (${fmt(t.fromRoll)})`,
        `${t.toClassName}${t.toSectionName ? ` / ${t.toSectionName}` : ''} (${fmt(t.toRoll)})`,
        t.reason,
      ]),
      filename: 'Internal_Transfer_Register.pdf',
    });
  };

  const handleExportRegisterExcel = () => {
    const header = [
      'Order No',
      'Effective Date',
      'Transfer Type',
      'Student ID',
      'Student Name',
      'From Session',
      'From Class',
      'From Section',
      'From Group',
      'From Roll',
      'To Session',
      'To Class',
      'To Section',
      'To Group',
      'To Roll',
      'Reason',
      'Approved By',
    ];
    const rows = filteredTransfers.map((t) => [
      t.orderNo,
      t.effectiveDate,
      t.transferType,
      t.studentCode,
      t.studentNameBn || t.studentName,
      t.fromSession,
      t.fromClassName,
      t.fromSectionName || '',
      t.fromGroupName || '',
      t.fromRoll,
      t.toSession,
      t.toClassName,
      t.toSectionName || '',
      t.toGroupName || '',
      t.toRoll,
      t.reason,
      t.approvedByName || '',
    ]);
    exportSecureSpreadsheet([header, ...rows], 'Transfers', 'Internal_Transfer_Register.xlsx');
  };

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={isBn ? 'অভ্যন্তরীণ শাখা, বিভাগ ও শ্রেণি স্থানান্তর' : 'Internal Student Transfer'}
        subtitle={
          isBn
            ? 'প্রতিষ্ঠানের অভ্যন্তরে শিক্ষার্থীর শাখা, বিভাগ, রোল বা সেশন স্থানান্তর এবং অফিস আদেশ রেজিস্টার'
            : 'Manage intra-institution section, group, class, and roll transfers with official office orders'
        }
        icon={<ArrowRightLeft className="w-4 h-4" />}
        breadcrumbs={[
          { label: isBn ? 'শিক্ষার্থী' : 'Students', to: '/students' },
          { label: isBn ? 'অভ্যন্তরীণ স্থানান্তর' : 'Internal Transfer' },
        ]}
        actions={
          <Link
            to="/students/withdrawal"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-600" />
            <span>{isBn ? 'প্রতিষ্ঠান ত্যাগের ছাড়পত্র (TC)' : 'School-Leaving TC'}</span>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </Link>
        }
        tabs={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('execute')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'execute'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>{isBn ? 'নতুন স্থানান্তর আদেশ' : 'New Transfer'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('register')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'register'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>
                {isBn
                  ? `স্থানান্তর রেজিস্টার (${fmt(transfers.length)})`
                  : `Transfer Register (${transfers.length})`}
              </span>
            </button>
          </div>
        }
      />

      <KpiStrip
        items={[
          {
            id: 'total',
            label: isBn ? 'মোট স্থানান্তর রেকর্ড' : 'Total Transfers',
            value: fmt(transfers.length),
            icon: ArrowRightLeft,
            accentClass: 'bg-indigo-50 text-indigo-700',
          },
          {
            id: 'section',
            label: isBn ? 'শাখা পরিবর্তন' : 'Section Changes',
            value: fmt(transfers.filter((t) => t.transferType === 'section_change').length),
            icon: Users,
            accentClass: 'bg-emerald-50 text-emerald-700',
          },
          {
            id: 'group',
            label: isBn ? 'বিভাগ পরিবর্তন' : 'Group Changes',
            value: fmt(transfers.filter((t) => t.transferType === 'group_change').length),
            icon: FileText,
            accentClass: 'bg-amber-50 text-amber-700',
          },
          {
            id: 'session',
            label: isBn ? 'শ্রেণি / সেশন সমন্বয়' : 'Class / Session Adjustments',
            value: fmt(
              transfers.filter(
                (t) =>
                  t.transferType === 'class_adjustment' ||
                  t.transferType === 'session_migration'
              ).length
            ),
            icon: History,
            accentClass: 'bg-slate-100 text-slate-700',
          },
        ]}
      />

      {activeTab === 'execute' && (
        <form onSubmit={handleSubmitTransfer} className="space-y-4">
          {/* Mode Toggle */}
          <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setMode('single')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  mode === 'single' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                {isBn ? 'একক শিক্ষার্থী স্থানান্তর' : 'Individual Student'}
              </button>
              <button
                type="button"
                onClick={() => setMode('batch')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  mode === 'batch' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                {isBn ? 'ব্যাচ / দলগত স্থানান্তর' : 'Batch Section/Group Transfer'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-600">
                {isBn ? 'স্থানান্তরের ধরন:' : 'Transfer Type:'}
              </label>
              <select
                value={transferType}
                onChange={(e) => setTransferType(e.target.value as InternalTransferType)}
                className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none"
              >
                <option value="section_change">
                  {isBn ? 'শাখা পরিবর্তন' : 'Section Change'}
                </option>
                <option value="group_change">{isBn ? 'বিভাগ পরিবর্তন' : 'Group Change'}</option>
                <option value="class_adjustment">
                  {isBn ? 'শ্রেণি সমন্বয়' : 'Class Adjustment'}
                </option>
                <option value="session_migration">
                  {isBn ? 'সেশন স্থানান্তর' : 'Session Migration'}
                </option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: Student Selection */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wide border-b border-slate-100 pb-2">
                {isBn ? '১. শিক্ষার্থী নির্বাচন' : '1. Select Student(s)'}
              </div>

              {mode === 'single' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {isBn ? 'শ্রেণি ফিল্টার' : 'Filter by Class'}
                    </label>
                    <select
                      value={singleClassFilter}
                      onChange={(e) => {
                        setSingleClassFilter(e.target.value);
                        setSingleStudentId('');
                      }}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none"
                    >
                      <option value="all">{isBn ? 'সকল শ্রেণি' : 'All Classes'}</option>
                      {academicClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {isBn ? c.nameBn || c.name : c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {isBn ? 'শিক্ষার্থী *' : 'Student *'}
                    </label>
                    <select
                      value={singleStudentId}
                      onChange={(e) => setSingleStudentId(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">
                        {isBn ? '-- শিক্ষার্থী নির্বাচন করুন --' : '-- Choose Student --'}
                      </option>
                      {singleCandidates.map((s) => (
                        <option key={s.id} value={s.id}>
                          {isBn ? s.nameBn || s.name : s.name} ({s.studentId}) — {s.class}
                          {s.section ? ` / ${s.section}` : ''} • Roll: {s.roll}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedSingleStudent && (
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                      <div className="font-bold text-slate-800">
                        {isBn
                          ? selectedSingleStudent.nameBn || selectedSingleStudent.name
                          : selectedSingleStudent.name}{' '}
                        ({selectedSingleStudent.studentId})
                      </div>
                      <div className="text-slate-600">
                        {isBn ? 'বর্তমান অবস্থান:' : 'Current:'} {selectedSingleStudent.class} •{' '}
                        {selectedSingleStudent.section || '-'} •{' '}
                        {selectedSingleStudent.group || '-'} • {isBn ? 'রোল:' : 'Roll:'}{' '}
                        {fmt(selectedSingleStudent.roll)}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <select
                      value={srcSession}
                      onChange={(e) => setSrcSession(e.target.value)}
                      className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="all">{isBn ? 'সকল সেশন' : 'All Sessions'}</option>
                      {sessionsList.map((s) => (
                        <option key={s} value={s}>
                          {fmt(s)}
                        </option>
                      ))}
                    </select>
                    <select
                      value={srcClassId}
                      onChange={(e) => setSrcClassId(e.target.value)}
                      className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="all">{isBn ? 'সকল শ্রেণি' : 'All Classes'}</option>
                      {academicClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {isBn ? c.nameBn || c.name : c.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={srcSectionId}
                      onChange={(e) => setSrcSectionId(e.target.value)}
                      className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="all">{isBn ? 'সকল শাখা' : 'All Sections'}</option>
                      {academicSections.map((s) => (
                        <option key={s.id} value={s.id}>
                          {isBn ? s.nameBn || s.name : s.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={srcGroupId}
                      onChange={(e) => setSrcGroupId(e.target.value)}
                      className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="all">{isBn ? 'সকল বিভাগ' : 'All Groups'}</option>
                      {academicGroups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {isBn ? g.nameBn || g.name : g.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          selectedIds.size === batchCandidates.length &&
                          batchCandidates.length > 0
                        ) {
                          setSelectedIds(new Set());
                        } else {
                          setSelectedIds(new Set(batchCandidates.map((s) => s.id)));
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {selectedIds.size === batchCandidates.length &&
                      batchCandidates.length > 0 ? (
                        <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      <span>
                        {isBn
                          ? `${fmt(selectedIds.size)} / ${fmt(batchCandidates.length)} নির্বাচিত`
                          : `${selectedIds.size} / ${batchCandidates.length} selected`}
                      </span>
                    </button>
                    <input
                      type="text"
                      value={batchSearch}
                      onChange={(e) => setBatchSearch(e.target.value)}
                      placeholder={isBn ? 'খুঁজুন...' : 'Search...'}
                      className="w-40 bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs outline-none"
                    />
                  </div>

                  <div className="max-h-52 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                    {batchCandidates.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        {isBn ? 'কোনো শিক্ষার্থী পাওয়া যায়নি' : 'No matching students'}
                      </div>
                    ) : (
                      batchCandidates.map((st) => {
                        const checked = selectedIds.has(st.id);
                        return (
                          <label
                            key={st.id}
                            className="flex items-center justify-between px-3 py-2 text-xs cursor-pointer hover:bg-slate-50"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  setSelectedIds((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(st.id)) next.delete(st.id);
                                    else next.add(st.id);
                                    return next;
                                  });
                                }}
                                className="w-3.5 h-3.5 rounded text-indigo-600"
                              />
                              <span className="font-semibold text-slate-800">
                                {isBn ? st.nameBn || st.name : st.name}
                              </span>
                              <span className="text-slate-500">({st.studentId})</span>
                            </div>
                            <span className="font-mono text-slate-600">
                              {st.class} • {fmt(st.roll)}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Destination & Office Order Details */}
            <div className="bg-white rounded-xl border border-indigo-200 p-4 space-y-3">
              <div className="text-xs font-bold text-indigo-900 uppercase tracking-wide border-b border-indigo-100 pb-2">
                {isBn ? '২. নতুন অবস্থান ও অফিস আদেশ' : '2. Destination & Office Order'}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'গন্তব্য সেশন *' : 'Target Session *'}
                  </label>
                  <select
                    value={toSession}
                    onChange={(e) => setToSession(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                  >
                    {sessionsList.map((s) => (
                      <option key={s} value={s}>
                        {fmt(s)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'গন্তব্য শ্রেণি *' : 'Target Class *'}
                  </label>
                  <select
                    value={toClassId}
                    onChange={(e) => setToClassId(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                  >
                    {academicClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isBn ? c.nameBn || c.name : c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'গন্তব্য শাখা' : 'Target Section'}
                  </label>
                  <select
                    value={toSectionId}
                    onChange={(e) => setToSectionId(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                  >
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
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                  >
                    {academicGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {isBn ? g.nameBn || g.name : g.name}
                      </option>
                    ))}
                  </select>
                </div>

                {mode === 'single' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isBn ? 'নতুন রোল নম্বর *' : 'New Roll Number *'}
                    </label>
                    <input
                      type="text"
                      value={singleToRoll}
                      onChange={(e) => setSingleToRoll(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-bold font-mono"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isBn ? 'রোল নির্ধারণ নীতি' : 'Roll Numbering'}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={rollMode}
                        onChange={(e) =>
                          setRollMode(e.target.value as 'keep' | 'sequential' | 'custom_start')
                        }
                        className="flex-1 bg-white border border-slate-300 rounded-lg px-2 py-2 text-xs font-semibold"
                      >
                        <option value="keep">{isBn ? 'পূর্বের রোল রাখুন' : 'Keep Roll'}</option>
                        <option value="sequential">
                          {isBn ? 'ক্রমানুসারে (১, ২...)' : 'Sequential (1, 2...)'}
                        </option>
                        <option value="custom_start">
                          {isBn ? 'নির্দিষ্ট রোল থেকে' : 'Custom Start'}
                        </option>
                      </select>
                      {rollMode === 'custom_start' && (
                        <input
                          type="number"
                          min={1}
                          value={customStartRoll}
                          onChange={(e) => setCustomStartRoll(parseInt(e.target.value, 10) || 1)}
                          className="w-16 bg-white border border-slate-300 rounded-lg px-2 py-2 text-xs font-mono font-bold text-center"
                        />
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'কার্যকর তারিখ' : 'Effective Date'}
                  </label>
                  <input
                    type="date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'অনুমোদনকারী কর্মকর্তা' : 'Approved By'}
                  </label>
                  <select
                    value={approvedByStaffId}
                    onChange={(e) => setApprovedByStaffId(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="">
                      {isBn ? 'প্রধান শিক্ষক / স্বয়ংক্রিয়' : 'Head Teacher (Default)'}
                    </option>
                    {staff.map((stf) => (
                      <option key={stf.id} value={stf.id}>
                        {isBn ? stf.nameBn || stf.name : stf.name} —{' '}
                        {isBn ? stf.designationBn || stf.designation : stf.designation}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'অফিস আদেশ / স্মারক নং (ঐচ্ছিক)' : 'Order / Memo No (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={customOrderNo}
                    onChange={(e) => setCustomOrderNo(e.target.value)}
                    placeholder={isBn ? 'খালি রাখলে স্বয়ংক্রিয় তৈরি হবে' : 'Auto-generated if empty'}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isBn ? 'স্থানান্তরের কারণ *' : 'Transfer Reason *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={
                      isBn
                        ? 'যেমন: শাখায় শিক্ষার্থী সমতা বিধান / শিক্ষার্থীর আবেদনের প্রেক্ষিতে বিভাগ পরিবর্তন'
                        : 'e.g. Section balancing / Approved group change application'
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              {canTransfer && (
                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {isSubmitting
                        ? isBn
                          ? 'সংরক্ষণ হচ্ছে...'
                          : 'Processing...'
                        : isBn
                        ? 'স্থানান্তর অনুমোদন ও কার্যকর করুন'
                        : 'Approve & Execute Transfer'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </form>
      )}

      {activeTab === 'register' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={regTypeFilter}
                onChange={(e) => setRegTypeFilter(e.target.value)}
                className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="all">{isBn ? 'সকল ধরন' : 'All Types'}</option>
                <option value="section_change">{isBn ? 'শাখা পরিবর্তন' : 'Section Change'}</option>
                <option value="group_change">{isBn ? 'বিভাগ পরিবর্তন' : 'Group Change'}</option>
                <option value="class_adjustment">
                  {isBn ? 'শ্রেণি সমন্বয়' : 'Class Adjustment'}
                </option>
                <option value="session_migration">
                  {isBn ? 'সেশন স্থানান্তর' : 'Session Migration'}
                </option>
              </select>
              <div className="relative w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={regSearch}
                  onChange={(e) => setRegSearch(e.target.value)}
                  placeholder={isBn ? 'আদেশ নং বা নাম খুঁজুন...' : 'Search order or student...'}
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={filteredTransfers.length === 0}
                onClick={handleExportRegisterPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isBn ? 'রেজিস্টার PDF' : 'Register PDF'}</span>
              </button>
              <button
                type="button"
                disabled={filteredTransfers.length === 0}
                onClick={handleExportRegisterExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          {filteredTransfers.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {isBn
                ? 'কোনো অভ্যন্তরীণ স্থানান্তর রেকর্ড পাওয়া যায়নি।'
                : 'No internal transfer records found.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">{isBn ? 'আদেশ নং ও তারিখ' : 'Order & Date'}</th>
                    <th className="py-2.5 px-3">{isBn ? 'শিক্ষার্থী' : 'Student'}</th>
                    <th className="py-2.5 px-3">{isBn ? 'ধরন' : 'Type'}</th>
                    <th className="py-2.5 px-3">{isBn ? 'পূর্বের অবস্থান' : 'Previous'}</th>
                    <th className="py-2.5 px-3">{isBn ? 'নতুন অবস্থান' : 'New'}</th>
                    <th className="py-2.5 px-3">{isBn ? 'কারণ' : 'Reason'}</th>
                    <th className="py-2.5 px-3 text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTransfers.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-slate-800">{rec.orderNo}</div>
                        <div className="text-[11px] text-slate-500">{fmt(rec.effectiveDate)}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800">
                          {isBn ? rec.studentNameBn || rec.studentName : rec.studentName}
                        </div>
                        <div className="text-[11px] text-slate-500">{rec.studentCode}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                          {getTransferTypeLabel(rec.transferType)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {rec.fromClassName}
                        {rec.fromSectionName ? ` • ${rec.fromSectionName}` : ''} (
                        {fmt(rec.fromRoll)})
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {rec.toClassName}
                        {rec.toSectionName ? ` • ${rec.toSectionName}` : ''} ({fmt(rec.toRoll)})
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-[180px] truncate">
                        {rec.reason}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handlePrintOfficeOrder(rec)}
                            title={isBn ? 'অফিস আদেশ PDF' : 'Print Office Order'}
                            className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          {canTransfer && (
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteInternalTransferRecord(rec.id);
                                toast.success(
                                  isBn ? 'রেকর্ড মুছে ফেলা হয়েছে' : 'Record removed'
                                );
                              }}
                              title={isBn ? 'মুছুন' : 'Delete log'}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
    </div>
  );
};

export default StudentTransferPage;
