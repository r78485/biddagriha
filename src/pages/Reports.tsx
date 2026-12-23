import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  BarChart3,
  Building2,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Search,
  Users,
  Wallet,
} from 'lucide-react';
import { db } from '../db/database';
import { useAppStore } from '../store/useAppStore';
import { ModulePageHeader } from '../components/common/ModulePageHeader';
import { KpiStrip } from '../components/ui/KpiStrip';
import { generateReport, ReportColumn } from '../services/exportService';
import { isClassMatch } from '../utils/academicRelations';
import { toBengaliNumber } from '../utils/bengaliUtils';
import { exportInstitutionalTablePdf } from '../utils/institutionalPrintPdf';
import { isActiveStudent } from '../utils/studentStatus';
import { toast } from '../utils/toast';

type ReportDomain =
  | 'students'
  | 'staff'
  | 'finance'
  | 'committee'
  | 'scholarships'
  | 'alumni'
  | 'hostel'
  | 'discipline';

const Reports: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'generator' ? 'generator' : 'executive';
  const [activeTab, setActiveTab] = useState<'executive' | 'generator'>(initialTab);

  const language = useAppStore((s) => s.language);
  const institution = useAppStore((s) => s.institution);
  const students = useAppStore((s) => s.students);
  const staff = useAppStore((s) => s.staff);
  const academicClasses = useAppStore((s) => s.academicClasses);
  const financialTransactions = useAppStore((s) => s.financialTransactions);
  const managingCommittee = useAppStore((s) => s.managingCommittee);
  const scholarships = useAppStore((s) => s.scholarships);
  const hspStipends = useAppStore((s) => s.hspStipends);
  const issuedTestimonials = useAppStore((s) => s.issuedTestimonials);

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? toBengaliNumber(v) : String(v));

  const alumniList = useLiveQuery(() => db.alumniRecords.toArray(), []) || [];
  const hostelAllocations = useLiveQuery(() => db.hostelAllocations.toArray(), []) || [];
  const hostelBuildings = useLiveQuery(() => db.hostelBuildings.toArray(), []) || [];
  const hostelRooms = useLiveQuery(() => db.hostelRooms.toArray(), []) || [];
  const disciplineRecords = useLiveQuery(() => db.disciplineRecords.toArray(), []) || [];
  const tcRecords = useLiveQuery(() => db.transferCertificates.toArray(), []) || [];

  const activeStudents = useMemo(
    () => (students || []).filter((s) => isActiveStudent(s)),
    [students]
  );

  const maleCount = useMemo(
    () => activeStudents.filter((s) => s.gender === 'Male').length,
    [activeStudents]
  );
  const femaleCount = useMemo(
    () => activeStudents.filter((s) => s.gender === 'Female').length,
    [activeStudents]
  );

  const financeSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    (financialTransactions || []).forEach((tx) => {
      if (tx.status === 'cancelled') return;
      if (tx.type === 'income') income += Number(tx.amount) || 0;
      else expense += Number(tx.amount) || 0;
    });
    return { income, expense, balance: income - expense };
  }, [financialTransactions]);

  const classDistribution = useMemo(() => {
    return (academicClasses || []).map((cls) => {
      const cohort = activeStudents.filter((s) => isClassMatch(s, cls.id, academicClasses));
      const boys = cohort.filter((s) => s.gender === 'Male').length;
      const girls = cohort.filter((s) => s.gender === 'Female').length;
      return {
        id: cls.id,
        className: isBn ? cls.nameBn || cls.name : cls.name,
        boys,
        girls,
        total: cohort.length,
      };
    });
  }, [academicClasses, activeStudents, isBn]);

  const handleSwitchTab = (next: 'executive' | 'generator') => {
    setActiveTab(next);
    setSearchParams({ tab: next }, { replace: true });
  };

  const handleExportExecutivePdf = async () => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      title: isBn
        ? 'প্রাতিষ্ঠানিক সামগ্রিক পরিসংখ্যান ও শ্রেণিভিত্তিক শিক্ষার্থী বিবরণী'
        : 'Executive Institutional Enrollment & Operations Summary',
      subtitle: isBn
        ? `সক্রিয় শিক্ষার্থী: ${fmt(activeStudents.length)} • শিক্ষক/স্টাফ: ${fmt(staff.length)} • নিট তহবিল: ৳${fmt(financeSummary.balance.toLocaleString())}`
        : `Active Students: ${activeStudents.length} • Staff: ${staff.length} • Net Balance: BDT ${financeSummary.balance.toLocaleString()}`,
      columns: [
        { header: isBn ? 'ক্রম' : 'SL', align: 'center', width: '48px' },
        { header: isBn ? 'শ্রেণির নাম' : 'Class Name' },
        { header: isBn ? 'ছাত্র' : 'Boys', align: 'center', width: '95px' },
        { header: isBn ? 'ছাত্রী' : 'Girls', align: 'center', width: '95px' },
        { header: isBn ? 'মোট শিক্ষার্থী' : 'Total Students', align: 'center', width: '115px' },
      ],
      rows: [
        ...classDistribution.map((row, idx) => [
          fmt(idx + 1),
          row.className,
          fmt(row.boys),
          fmt(row.girls),
          fmt(row.total),
        ]),
        [
          '',
          isBn ? 'সর্বমোট' : 'Grand Total',
          fmt(maleCount),
          fmt(femaleCount),
          fmt(activeStudents.length),
        ],
      ],
      filename: 'Executive_Institutional_Summary.pdf',
    });
  };

  // ==================== REPORT GENERATOR STATE ====================
  const [domain, setDomain] = useState<ReportDomain>('students');
  const [genClassId, setGenClassId] = useState<string>('all');
  const [genGender, setGenGender] = useState<string>('all');
  const [genTxType, setGenTxType] = useState<string>('all');
  const [genSearch, setGenSearch] = useState<string>('');
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const generatedDataset = useMemo((): {
    title: string;
    columns: ReportColumn[];
    rows: Record<string, string | number>[];
  } => {
    const q = genSearch.trim().toLowerCase();

    if (domain === 'students') {
      const list = activeStudents
        .filter((s) => (genClassId === 'all' ? true : isClassMatch(s, genClassId, academicClasses)))
        .filter((s) => (genGender === 'all' ? true : s.gender === genGender))
        .filter(
          (s) =>
            !q ||
            s.name.toLowerCase().includes(q) ||
            (s.nameBn && s.nameBn.includes(q)) ||
            s.studentId.toLowerCase().includes(q)
        );
      return {
        title: isBn ? 'সক্রিয় শিক্ষার্থী তালিকা প্রতিবেদন' : 'Active Student Roster Report',
        columns: [
          { key: 'sl', header: isBn ? 'ক্রম' : 'SL' },
          { key: 'studentId', header: isBn ? 'আইডি' : 'Student ID' },
          { key: 'name', header: isBn ? 'শিক্ষার্থীর নাম' : 'Student Name' },
          { key: 'class', header: isBn ? 'শ্রেণি ও শাখা' : 'Class & Section' },
          { key: 'roll', header: isBn ? 'রোল' : 'Roll' },
          { key: 'guardian', header: isBn ? 'পিতা / অভিভাবক' : 'Father / Guardian' },
          { key: 'mobile', header: isBn ? 'মোবাইল' : 'Mobile' },
        ],
        rows: list.map((s, i) => ({
          sl: fmt(i + 1),
          studentId: s.studentId,
          name: isBn ? s.nameBn || s.name : s.name,
          class: `${s.class}${s.section ? ` (${s.section})` : ''}`,
          roll: fmt(s.roll || '-'),
          guardian: isBn ? s.fatherNameBn || s.fatherName : s.fatherName,
          mobile: s.guardianMobile || s.fatherMobile || s.mobile || '-',
        })),
      };
    }

    if (domain === 'staff') {
      const list = (staff || []).filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          (s.nameBn && s.nameBn.includes(q)) ||
          (s.designation && s.designation.toLowerCase().includes(q))
      );
      return {
        title: isBn ? 'শিক্ষক ও কর্মচারী তালিকা প্রতিবেদন' : 'Teachers & Staff Directory Report',
        columns: [
          { key: 'sl', header: isBn ? 'ক্রম' : 'SL' },
          { key: 'code', header: isBn ? 'আইডি / ইনডেক্স' : 'ID / Index' },
          { key: 'name', header: isBn ? 'নাম' : 'Name' },
          { key: 'designation', header: isBn ? 'পদবি' : 'Designation' },
          { key: 'subject', header: isBn ? 'বিষয়' : 'Subject' },
          { key: 'mobile', header: isBn ? 'মোবাইল' : 'Mobile' },
        ],
        rows: list.map((s, i) => ({
          sl: fmt(i + 1),
          code: s.pdsId || s.customStaffId || s.id,
          name: isBn ? s.nameBn || s.name : s.name,
          designation: isBn ? s.designationBn || s.designation : s.designation,
          subject: s.subject || '-',
          mobile: s.mobile || '-',
        })),
      };
    }

    if (domain === 'finance') {
      const list = (financialTransactions || [])
        .filter((tx) => (genTxType === 'all' ? true : tx.type === genTxType))
        .filter(
          (tx) =>
            !q ||
            tx.voucherNo.toLowerCase().includes(q) ||
            tx.title.toLowerCase().includes(q)
        );
      return {
        title: isBn ? 'আর্থিক আয়-ব্যয় ভাউচার প্রতিবেদন' : 'Financial Income & Expense Report',
        columns: [
          { key: 'sl', header: isBn ? 'ক্রম' : 'SL' },
          { key: 'voucherNo', header: isBn ? 'ভাউচার নং' : 'Voucher No' },
          { key: 'date', header: isBn ? 'তারিখ' : 'Date' },
          { key: 'type', header: isBn ? 'ধরন' : 'Type' },
          { key: 'title', header: isBn ? 'বিবরণ' : 'Description' },
          { key: 'method', header: isBn ? 'মাধ্যম' : 'Method' },
          { key: 'amount', header: isBn ? 'পরিমাণ (৳)' : 'Amount (BDT)' },
        ],
        rows: list.map((tx, i) => ({
          sl: fmt(i + 1),
          voucherNo: tx.voucherNo,
          date: fmt(tx.date),
          type:
            tx.type === 'income'
              ? isBn
                ? 'আয়'
                : 'Income'
              : isBn
              ? 'ব্যয়'
              : 'Expense',
          title: isBn ? tx.titleBn || tx.title : tx.title,
          method: tx.paymentMethod,
          amount: fmt(tx.amount),
        })),
      };
    }

    if (domain === 'committee') {
      const members = (managingCommittee?.members || []).filter(
        (m) =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          (m.nameBn && m.nameBn.includes(q))
      );
      return {
        title: isBn ? 'পরিচালনা পর্ষদ সদস্য তালিকা' : 'Managing Committee Roster',
        columns: [
          { key: 'sl', header: isBn ? 'ক্রম' : 'SL' },
          { key: 'name', header: isBn ? 'সদস্যের নাম' : 'Member Name' },
          { key: 'designation', header: isBn ? 'পর্ষদে পদবি' : 'Committee Role' },
          { key: 'mobile', header: isBn ? 'মোবাইল' : 'Mobile' },
        ],
        rows: members.map((m, i) => ({
          sl: fmt(i + 1),
          name: isBn ? m.nameBn || m.name : m.name,
          designation: isBn
            ? m.roleTitleBn || m.roleBn || m.designation || m.role
            : m.roleTitleEn || m.designation || m.role,
          mobile: m.mobile || '-',
        })),
      };
    }

    if (domain === 'scholarships') {
      const studentById = new Map((students || []).map((st) => [st.id, st]));
      const resolveName = (studentId: string) => {
        const st = studentById.get(studentId);
        return st ? (isBn ? st.nameBn || st.name : st.name) : studentId;
      };
      const resolveClass = (studentId: string, classId?: string) => {
        const cls = (academicClasses || []).find(
          (c) => c.id === (classId || studentById.get(studentId)?.classId)
        );
        return cls ? (isBn ? cls.nameBn || cls.name : cls.name) : studentById.get(studentId)?.class || '-';
      };
      const combined = [
        ...(scholarships || []).map((sc) => ({
          type: isBn ? 'রাজস্ব বৃত্তি' : 'Revenue Scholarship',
          name: resolveName(sc.studentId),
          cls: resolveClass(sc.studentId, sc.currentClassId),
          bank: sc.bankName || '-',
          account: sc.accountNumber || '-',
        })),
        ...(hspStipends || []).map((hs) => ({
          type: isBn ? 'HSP উপবৃত্তি' : 'HSP Stipend',
          name: (isBn ? hs.nameBn : hs.nameEn) || resolveName(hs.studentId),
          cls: hs.className || resolveClass(hs.studentId, hs.classId),
          bank: hs.mfsProvider || hs.bankName || '-',
          account: hs.mfsMobileNumber || hs.accountNumber || '-',
        })),
      ].filter((r) => !q || String(r.name).toLowerCase().includes(q));

      return {
        title: isBn ? 'বৃত্তি ও উপবৃত্তি সুবিধাভোগী তালিকা' : 'Scholarship & Stipend Beneficiaries',
        columns: [
          { key: 'sl', header: isBn ? 'ক্রম' : 'SL' },
          { key: 'type', header: isBn ? 'কর্মসূচি' : 'Program' },
          { key: 'name', header: isBn ? 'শিক্ষার্থী' : 'Student' },
          { key: 'cls', header: isBn ? 'শ্রেণি' : 'Class' },
          { key: 'bank', header: isBn ? 'ব্যাংক / পেমেন্ট মাধ্যম' : 'Provider' },
          { key: 'account', header: isBn ? 'হিসাব নম্বর' : 'Account No' },
        ],
        rows: combined.map((r, i) => ({ sl: fmt(i + 1), ...r })),
      };
    }

    if (domain === 'alumni') {
      const list = alumniList.filter(
        (a) =>
          !q ||
          a.name.toLowerCase().includes(q) ||
          (a.nameBn && a.nameBn.includes(q)) ||
          a.graduationYear.includes(q)
      );
      return {
        title: isBn ? 'প্রাক্তন শিক্ষার্থী (অ্যালামনাই) তালিকা' : 'Alumni Directory Report',
        columns: [
          { key: 'sl', header: isBn ? 'ক্রম' : 'SL' },
          { key: 'membership', header: isBn ? 'সদস্য নং' : 'Membership No' },
          { key: 'name', header: isBn ? 'নাম' : 'Name' },
          { key: 'batch', header: isBn ? 'ব্যাচ ও পরীক্ষা' : 'Batch & Exam' },
          { key: 'gpa', header: isBn ? 'জিপিএ' : 'GPA' },
          { key: 'career', header: isBn ? 'উচ্চশিক্ষা / পেশা' : 'Higher Ed / Career' },
          { key: 'mobile', header: isBn ? 'মোবাইল' : 'Mobile' },
        ],
        rows: list.map((a, i) => ({
          sl: fmt(i + 1),
          membership: a.membershipNo || '-',
          name: isBn ? a.nameBn || a.name : a.name,
          batch: `${fmt(a.graduationYear)} (${a.passingExam})`,
          gpa: a.gpa ? fmt(a.gpa) : '-',
          career:
            a.currentOccupation ||
            a.higherEducationInstitute ||
            '-',
          mobile: a.mobile || '-',
        })),
      };
    }

    if (domain === 'hostel') {
      const bMap = new Map(hostelBuildings.map((b) => [b.id, b]));
      const rMap = new Map(hostelRooms.map((r) => [r.id, r]));
      const sMap = new Map((students || []).map((s) => [s.id, s]));
      const list = hostelAllocations.filter((a) => a.status === 'active');
      return {
        title: isBn ? 'হোস্টেল আবাসিক শিক্ষার্থী তালিকা' : 'Active Hostel Residents Report',
        columns: [
          { key: 'sl', header: isBn ? 'ক্রম' : 'SL' },
          { key: 'allocNo', header: isBn ? 'বরাদ্দ নং' : 'Alloc No' },
          { key: 'student', header: isBn ? 'শিক্ষার্থী' : 'Student' },
          { key: 'building', header: isBn ? 'ভবন' : 'Building' },
          { key: 'roomBed', header: isBn ? 'কক্ষ ও সিট' : 'Room & Bed' },
          { key: 'fee', header: isBn ? 'মাসিক ফি' : 'Monthly Fee' },
        ],
        rows: list.map((a, i) => {
          const st = sMap.get(a.studentId);
          const bld = bMap.get(a.buildingId);
          const rm = rMap.get(a.roomId);
          return {
            sl: fmt(i + 1),
            allocNo: a.allocationNo,
            student: isBn ? st?.nameBn || st?.name || '-' : st?.name || '-',
            building: isBn ? bld?.nameBn || bld?.name || '-' : bld?.name || '-',
            roomBed: `${rm?.roomNumber || '-'} / ${a.bedNo}`,
            fee: `৳${fmt(a.monthlyFee)}`,
          };
        }),
      };
    }

    // discipline
    const sMap = new Map((students || []).map((s) => [s.id, s]));
    return {
      title: isBn ? 'শৃঙ্খলা ও কাউন্সেলিং কেস প্রতিবেদন' : 'Student Discipline Cases Report',
      columns: [
        { key: 'sl', header: isBn ? 'ক্রম' : 'SL' },
        { key: 'caseNo', header: isBn ? 'কেস নং' : 'Case No' },
        { key: 'date', header: isBn ? 'তারিখ' : 'Date' },
        { key: 'student', header: isBn ? 'শিক্ষার্থী' : 'Student' },
        { key: 'title', header: isBn ? 'বিষয়' : 'Subject' },
        { key: 'status', header: isBn ? 'অবস্থা' : 'Status' },
      ],
      rows: disciplineRecords.map((d, i) => {
        const st = sMap.get(d.studentId);
        return {
          sl: fmt(i + 1),
          caseNo: d.caseNo,
          date: fmt(d.incidentDate),
          student: isBn ? st?.nameBn || st?.name || '-' : st?.name || '-',
          title: d.title,
          status: d.status,
        };
      }),
    };
  }, [
    domain,
    genClassId,
    genGender,
    genTxType,
    genSearch,
    activeStudents,
    academicClasses,
    staff,
    financialTransactions,
    managingCommittee,
    scholarships,
    hspStipends,
    alumniList,
    hostelAllocations,
    hostelBuildings,
    hostelRooms,
    disciplineRecords,
    students,
    isBn,
  ]);

  const handleExportCustom = async (format: 'pdf' | 'xlsx' | 'docx') => {
    if (generatedDataset.rows.length === 0) {
      toast.error(isBn ? 'এক্সপোর্ট করার মতো কোনো ডাটা নেই।' : 'No rows to export.');
      return;
    }
    setIsExporting(true);
    try {
      if (format === 'pdf') {
        await exportInstitutionalTablePdf({
          institution,
          staff,
          isBn,
          orientation: generatedDataset.columns.length > 5 ? 'landscape' : 'portrait',
          title: generatedDataset.title,
          columns: generatedDataset.columns.map((c) => ({ header: c.header })),
          rows: generatedDataset.rows.map((r) =>
            generatedDataset.columns.map((c) => r[c.key] ?? '')
          ),
          filename: `Report_${domain}.pdf`,
        });
      } else {
        await generateReport(
          {
            title: generatedDataset.title,
            columns: generatedDataset.columns,
            data: generatedDataset.rows,
            filename: `Report_${domain}`,
            orientation: 'landscape',
          },
          format
        );
      }
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={isBn ? 'রিপোর্ট, পরিসংখ্যান ও অ্যানালিটিক্স' : 'Reports & Executive Analytics'}
        subtitle={
          isBn
            ? 'প্রতিষ্ঠানের রিয়েল-টাইম কেপিআই পরিসংখ্যান এবং PDF, Excel ও Word ফরম্যাটে মাল্টি-ডোমেইন রিপোর্ট জেনারেটর'
            : 'Real-time institutional KPI analytics and multi-domain PDF, Excel, and Word report generator'
        }
        icon={<BarChart3 className="w-4 h-4" />}
        tabs={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSwitchTab('executive')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'executive'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{isBn ? 'এক্সিকিউটিভ ড্যাশবোর্ড' : 'Executive Analytics'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTab('generator')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'generator'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isBn ? 'কাস্টম রিপোর্ট জেনারেটর' : 'Report Generator'}</span>
            </button>
          </div>
        }
        actions={
          activeTab === 'executive' ? (
            <button
              type="button"
              onClick={handleExportExecutivePdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isBn ? 'সামগ্রিক প্রতিবেদন PDF' : 'Executive PDF'}</span>
            </button>
          ) : undefined
        }
      />

      <KpiStrip
        items={[
          {
            id: 'students',
            label: isBn ? 'সক্রিয় শিক্ষার্থী' : 'Active Students',
            value: fmt(activeStudents.length),
            sublabel: isBn
              ? `ছাত্র: ${fmt(maleCount)} • ছাত্রী: ${fmt(femaleCount)}`
              : `Boys: ${maleCount} • Girls: ${femaleCount}`,
            icon: Users,
            accentClass: 'bg-indigo-50 text-indigo-700',
          },
          {
            id: 'staff',
            label: isBn ? 'শিক্ষক ও কর্মচারী' : 'Teachers & Staff',
            value: fmt((staff || []).length),
            icon: GraduationCap,
            accentClass: 'bg-emerald-50 text-emerald-700',
          },
          {
            id: 'finance',
            label: isBn ? 'নিট আর্থিক স্থিতি' : 'Net Fund Balance',
            value: `৳${fmt(financeSummary.balance.toLocaleString())}`,
            sublabel: isBn
              ? `আয়: ৳${fmt(financeSummary.income.toLocaleString())}`
              : `Income: BDT ${financeSummary.income.toLocaleString()}`,
            icon: Wallet,
            accentClass: 'bg-amber-50 text-amber-700',
          },
          {
            id: 'alumni_hostel',
            label: isBn ? 'অ্যালামনাই ও আবাসিক শিক্ষার্থী' : 'Alumni & Hostel',
            value: `${fmt(alumniList.length)} / ${fmt(
              hostelAllocations.filter((a) => a.status === 'active').length
            )}`,
            icon: Building2,
            accentClass: 'bg-slate-100 text-slate-700',
          },
        ]}
      />

      {activeTab === 'executive' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Class-wise Gender Breakdown */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-800">
              {isBn
                ? 'শ্রেণিভিত্তিক ছাত্র-ছাত্রী পরিসংখ্যান'
                : 'Class-wise Gender & Enrollment Distribution'}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/70 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">{isBn ? 'শ্রেণি' : 'Class'}</th>
                    <th className="py-2.5 px-3 text-center">{isBn ? 'ছাত্র' : 'Boys'}</th>
                    <th className="py-2.5 px-3 text-center">{isBn ? 'ছাত্রী' : 'Girls'}</th>
                    <th className="py-2.5 px-3 text-center">{isBn ? 'মোট' : 'Total'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classDistribution.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className="py-2 px-3 font-semibold text-slate-800">{row.className}</td>
                      <td className="py-2 px-3 text-center font-mono">{fmt(row.boys)}</td>
                      <td className="py-2 px-3 text-center font-mono">{fmt(row.girls)}</td>
                      <td className="py-2 px-3 text-center font-mono font-bold text-indigo-700">
                        {fmt(row.total)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold text-slate-900">
                    <td className="py-2.5 px-3">{isBn ? 'সর্বমোট' : 'Grand Total'}</td>
                    <td className="py-2.5 px-3 text-center font-mono">{fmt(maleCount)}</td>
                    <td className="py-2.5 px-3 text-center font-mono">{fmt(femaleCount)}</td>
                    <td className="py-2.5 px-3 text-center font-mono">
                      {fmt(activeStudents.length)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Institutional Operational Metrics */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="text-xs font-bold text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-indigo-600" />
              <span>
                {isBn ? 'প্রাতিষ্ঠানিক কার্যক্রম সারসংক্ষেপ' : 'Institutional Operations Snapshot'}
              </span>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {[
                [
                  isBn ? 'মোট সংগৃহীত আর্থিক আয়' : 'Total Recorded Income',
                  `৳${fmt(financeSummary.income.toLocaleString())}`,
                ],
                [
                  isBn ? 'মোট পরিশোধিত ব্যয়' : 'Total Recorded Expense',
                  `৳${fmt(financeSummary.expense.toLocaleString())}`,
                ],
                [
                  isBn ? 'রাজস্ব বৃত্তি ও HSP উপবৃত্তি সুবিধাভোগী' : 'Scholarship & Stipend Beneficiaries',
                  fmt((scholarships?.length || 0) + (hspStipends?.length || 0)),
                ],
                [
                  isBn ? 'ইস্যুকৃত প্রশংসাপত্র (Testimonials)' : 'Issued Testimonials',
                  fmt((issuedTestimonials || []).length),
                ],
                [
                  isBn ? 'ইস্যুকৃত ছাড়পত্র / টিসি (TC)' : 'Issued Transfer Certificates',
                  fmt(tcRecords.length),
                ],
                [
                  isBn ? 'পরিচালনা পর্ষদ সদস্য সংখ্যা' : 'Managing Committee Members',
                  fmt((managingCommittee?.members || []).length),
                ],
                [
                  isBn ? 'আচরণ ও কাউন্সেলিং নিষ্পত্তিকৃত / মোট কেস' : 'Discipline Cases (Resolved / Total)',
                  `${fmt(disciplineRecords.filter((d) => d.status === 'resolved').length)} / ${fmt(
                    disciplineRecords.length
                  )}`,
                ],
              ].map(([label, val], idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-600 font-medium">{label}</span>
                  <span className="font-mono font-bold text-slate-900">{val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'generator' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {/* Controls */}
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={domain}
                onChange={(e) => setDomain(e.target.value as ReportDomain)}
                className="bg-white border border-indigo-300 rounded-lg px-3 py-1.5 text-xs font-bold text-indigo-950 outline-none"
              >
                <option value="students">{isBn ? 'শিক্ষার্থী তালিকা' : 'Student Roster'}</option>
                <option value="staff">{isBn ? 'শিক্ষক ও কর্মচারী' : 'Teachers & Staff'}</option>
                <option value="finance">{isBn ? 'আয়-ব্যয় ভাউচার' : 'Finance Ledger'}</option>
                <option value="committee">
                  {isBn ? 'পরিচালনা পর্ষদ' : 'Managing Committee'}
                </option>
                <option value="scholarships">
                  {isBn ? 'বৃত্তি ও উপবৃত্তি' : 'Scholarships & Stipends'}
                </option>
                <option value="alumni">{isBn ? 'অ্যালামনাই ডিরেক্টরি' : 'Alumni Directory'}</option>
                <option value="hostel">{isBn ? 'হোস্টেল আবাসিক তালিকা' : 'Hostel Residents'}</option>
                <option value="discipline">
                  {isBn ? 'শৃঙ্খলা ও কাউন্সেলিং' : 'Discipline Register'}
                </option>
              </select>

              {domain === 'students' && (
                <>
                  <select
                    value={genClassId}
                    onChange={(e) => setGenClassId(e.target.value)}
                    className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="all">{isBn ? 'সকল শ্রেণি' : 'All Classes'}</option>
                    {academicClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isBn ? c.nameBn || c.name : c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={genGender}
                    onChange={(e) => setGenGender(e.target.value)}
                    className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="all">{isBn ? 'সকল লিঙ্গ' : 'All Genders'}</option>
                    <option value="Male">{isBn ? 'ছাত্র' : 'Male'}</option>
                    <option value="Female">{isBn ? 'ছাত্রী' : 'Female'}</option>
                  </select>
                </>
              )}

              {domain === 'finance' && (
                <select
                  value={genTxType}
                  onChange={(e) => setGenTxType(e.target.value)}
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="all">{isBn ? 'আয় ও ব্যয় উভয়' : 'All Transactions'}</option>
                  <option value="income">{isBn ? 'শুধু আয়' : 'Income Only'}</option>
                  <option value="expense">{isBn ? 'শুধু ব্যয়' : 'Expense Only'}</option>
                </select>
              )}

              <div className="relative w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={genSearch}
                  onChange={(e) => setGenSearch(e.target.value)}
                  placeholder={isBn ? 'তালিকায় খুঁজুন...' : 'Filter rows...'}
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isExporting || generatedDataset.rows.length === 0}
                onClick={() => handleExportCustom('pdf')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                disabled={isExporting || generatedDataset.rows.length === 0}
                onClick={() => handleExportCustom('xlsx')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                disabled={isExporting || generatedDataset.rows.length === 0}
                onClick={() => handleExportCustom('docx')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-300 bg-blue-50 text-blue-800 text-xs font-semibold hover:bg-blue-100 disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Word (.docx)</span>
              </button>
            </div>
          </div>

          {/* Preview Table */}
          <div className="px-4 py-2 bg-white border-b border-slate-100 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800">{generatedDataset.title}</span>
            <span className="text-slate-500">
              {isBn
                ? `মোট রেকর্ড: ${fmt(generatedDataset.rows.length)}টি`
                : `Total Records: ${generatedDataset.rows.length}`}
            </span>
          </div>

          {generatedDataset.rows.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              {isBn ? 'নির্বাচিত ফিল্টারে কোনো তথ্য পাওয়া যায়নি।' : 'No records match current filters.'}
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[520px]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 sticky top-0">
                  <tr>
                    {generatedDataset.columns.map((col) => (
                      <th key={col.key} className="py-2.5 px-3">
                        {col.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {generatedDataset.rows.slice(0, 200).map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      {generatedDataset.columns.map((col) => (
                        <td key={col.key} className="py-2 px-3 text-slate-700">
                          {row[col.key]}
                        </td>
                      ))}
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

export default Reports;
