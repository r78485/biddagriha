import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  HeartHandshake,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { db } from '../../../db/database';
import { useAppStore } from '../../../store/useAppStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { hasRolePermission } from '../../../security/permissions';
import { ModulePageHeader } from '../../../components/common/ModulePageHeader';
import { KpiStrip } from '../../../components/ui/KpiStrip';
import {
  createDisciplineIncident,
  deleteDisciplineIncident,
  updateDisciplineIncident,
} from '../../../services/institutionalOperationsService';
import {
  DisciplineActionType,
  DisciplineCategory,
  DisciplineIncidentRecord,
  DisciplineSeverity,
  DisciplineStatus,
} from '../../../types';
import { findClass, isClassMatch } from '../../../utils/academicRelations';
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

export const StudentDisciplinePage: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const institution = useAppStore((s) => s.institution);
  const staff = useAppStore((s) => s.staff);
  const students = useAppStore((s) => s.students);
  const academicClasses = useAppStore((s) => s.academicClasses);

  const activeRole = useAuthStore((s) => s.activeRole);
  const currentUser = useAuthStore((s) => s.currentUser);
  const canManage = hasRolePermission(
    activeRole,
    'students:discipline',
    currentUser?.allowedModules
  );

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? toBengaliNumber(v) : String(v));

  const [activeTab, setActiveTab] = useState<'register' | 'summary'>('register');

  const records =
    useLiveQuery(async () => {
      const all = await db.disciplineRecords.toArray();
      return all.sort((a, b) => b.incidentDate.localeCompare(a.incidentDate));
    }, []) || [];

  const studentMap = useMemo(() => {
    const map = new Map<string, (typeof students)[number]>();
    (students || []).forEach((s) => map.set(s.id, s));
    return map;
  }, [students]);

  const staffMap = useMemo(() => {
    const map = new Map<string, (typeof staff)[number]>();
    (staff || []).forEach((s) => map.set(s.id, s));
    return map;
  }, [staff]);

  // Filters
  const [filterClassId, setFilterClassId] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterSeverity, setFilterSeverity] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Summary lookup
  const [summaryClassId, setSummaryClassId] = useState<string>('all');
  const [summaryStudentId, setSummaryStudentId] = useState<string>('');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modalClassFilter, setModalClassFilter] = useState<string>('all');
  const [formStudentId, setFormStudentId] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [formCategory, setFormCategory] = useState<DisciplineCategory>('classroom_conduct');
  const [formSeverity, setFormSeverity] = useState<DisciplineSeverity>('minor');
  const [formTitle, setFormTitle] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formReportedBy, setFormReportedBy] = useState<string>('');
  const [formAction, setFormAction] = useState<DisciplineActionType>('counseling');
  const [formCounselor, setFormCounselor] = useState<string>('');
  const [formGuardianNotified, setFormGuardianNotified] = useState<boolean>(false);
  const [formMeetingDate, setFormMeetingDate] = useState<string>('');
  const [formFollowUpDate, setFormFollowUpDate] = useState<string>('');
  const [formResolutionNote, setFormResolutionNote] = useState<string>('');
  const [formStatus, setFormStatus] = useState<DisciplineStatus>('open');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const categoryLabel = (c: DisciplineCategory) => {
    const map: Record<DisciplineCategory, [string, string]> = {
      attendance_truancy: ['অনুপস্থিতি / ক্লাস ফাঁকি', 'Attendance / Truancy'],
      uniform_code: ['ইউনিফর্ম ও শৃঙ্খলা বিধি', 'Uniform & Dress Code'],
      classroom_conduct: ['শ্রেণিকক্ষের আচরণ', 'Classroom Conduct'],
      exam_misconduct: ['পরীক্ষার অসদুপায়', 'Exam Misconduct'],
      property_damage: ['প্রতিষ্ঠানের সম্পদ ক্ষতি', 'Property Damage'],
      bullying_harassment: ['অসদাচরণ / বুলিং', 'Bullying / Harassment'],
      other: ['অন্যান্য', 'Other'],
    };
    return isBn ? map[c][0] : map[c][1];
  };

  const severityLabel = (s: DisciplineSeverity) => {
    const map: Record<DisciplineSeverity, [string, string]> = {
      minor: ['সাধারণ', 'Minor'],
      moderate: ['মাঝারি', 'Moderate'],
      major: ['গুরুতর', 'Major'],
      critical: ['অতি গুরুতর', 'Critical'],
    };
    return isBn ? map[s][0] : map[s][1];
  };

  const actionLabel = (a: DisciplineActionType) => {
    const map: Record<DisciplineActionType, [string, string]> = {
      verbal_warning: ['মৌখিক সতর্কীকরণ', 'Verbal Warning'],
      written_warning: ['লিখিত সতর্কীকরণ', 'Written Warning'],
      guardian_summon: ['অভিভাবক তলব', 'Guardian Summon'],
      counseling: ['কাউন্সেলিং ও পরামর্শ', 'Counseling Session'],
      probation: ['আচরণ পর্যবেক্ষণ (প্রোবেশন)', 'Behavioral Probation'],
      fine_restitution: ['ক্ষতিপূরণ আদায়', 'Restitution'],
      suspension: ['সাময়িক বহিষ্কার', 'Temporary Suspension'],
    };
    return isBn ? map[a][0] : map[a][1];
  };

  const statusLabel = (st: DisciplineStatus) => {
    const map: Record<DisciplineStatus, [string, string]> = {
      open: ['চলমান', 'Open'],
      counseling: ['কাউন্সেলিং চলছে', 'In Counseling'],
      monitoring: ['পর্যবেক্ষণাধীন', 'Monitoring'],
      resolved: ['নিষ্পত্তিকৃত', 'Resolved'],
    };
    return isBn ? map[st][0] : map[st][1];
  };

  const openCreateModal = () => {
    setEditingId(null);
    setModalClassFilter('all');
    setFormStudentId('');
    setFormDate(new Date().toISOString().split('T')[0]);
    setFormCategory('classroom_conduct');
    setFormSeverity('minor');
    setFormTitle('');
    setFormDescription('');
    setFormReportedBy('');
    setFormAction('counseling');
    setFormCounselor('');
    setFormGuardianNotified(false);
    setFormMeetingDate('');
    setFormFollowUpDate('');
    setFormResolutionNote('');
    setFormStatus('open');
    setIsModalOpen(true);
  };

  const openEditModal = (rec: DisciplineIncidentRecord) => {
    setEditingId(rec.id);
    setModalClassFilter('all');
    setFormStudentId(rec.studentId);
    setFormDate(rec.incidentDate);
    setFormCategory(rec.category);
    setFormSeverity(rec.severity);
    setFormTitle(rec.title);
    setFormDescription(rec.description);
    setFormReportedBy(rec.reportedByStaffId || '');
    setFormAction(rec.actionTaken);
    setFormCounselor(rec.counselorStaffId || '');
    setFormGuardianNotified(rec.guardianNotified);
    setFormMeetingDate(rec.guardianMeetingDate || '');
    setFormFollowUpDate(rec.followUpDate || '');
    setFormResolutionNote(rec.resolutionNote || '');
    setFormStatus(rec.status);
    setIsModalOpen(true);
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    if (!formStudentId || !formTitle.trim()) {
      toast.error(
        isBn ? 'শিক্ষার্থী এবং ঘটনার শিরোনাম প্রদান করুন।' : 'Student and title are required.'
      );
      return;
    }

    setIsSaving(true);
    try {
      if (editingId) {
        await updateDisciplineIncident(editingId, {
          studentId: formStudentId,
          incidentDate: formDate,
          category: formCategory,
          severity: formSeverity,
          title: formTitle.trim(),
          description: formDescription.trim(),
          reportedByStaffId: formReportedBy || undefined,
          actionTaken: formAction,
          counselorStaffId: formCounselor || undefined,
          guardianNotified: formGuardianNotified,
          guardianMeetingDate: formMeetingDate || undefined,
          followUpDate: formFollowUpDate || undefined,
          resolutionNote: formResolutionNote.trim() || undefined,
          status: formStatus,
        });
        toast.success(isBn ? 'রেকর্ড হালনাগাদ হয়েছে।' : 'Record updated.');
      } else {
        await createDisciplineIncident({
          studentId: formStudentId,
          incidentDate: formDate,
          category: formCategory,
          severity: formSeverity,
          title: formTitle.trim(),
          description: formDescription.trim(),
          reportedByStaffId: formReportedBy || undefined,
          actionTaken: formAction,
          counselorStaffId: formCounselor || undefined,
          guardianNotified: formGuardianNotified,
          guardianMeetingDate: formMeetingDate || undefined,
          followUpDate: formFollowUpDate || undefined,
          resolutionNote: formResolutionNote.trim() || undefined,
          status: formStatus,
        });
        toast.success(isBn ? 'নতুন আচরণ ও কাউন্সেলিং কেস সংরক্ষিত হয়েছে।' : 'Case recorded.');
      }
      setIsModalOpen(false);
    } catch (err) {
      toast.error((err as Error).message || 'Save failed');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (filterClassId !== 'all' && !isClassMatch({ classId: r.classId }, filterClassId, academicClasses)) {
        return false;
      }
      if (filterStatus !== 'all' && r.status !== filterStatus) return false;
      if (filterSeverity !== 'all' && r.severity !== filterSeverity) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const st = studentMap.get(r.studentId);
      return (
        r.caseNo.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        (st?.name && st.name.toLowerCase().includes(q)) ||
        (st?.nameBn && st.nameBn.includes(q)) ||
        (st?.studentId && st.studentId.toLowerCase().includes(q))
      );
    });
  }, [records, filterClassId, filterStatus, filterSeverity, searchQuery, academicClasses, studentMap]);

  const handlePrintGuardianLetter = async (rec: DisciplineIncidentRecord) => {
    const st = studentMap.get(rec.studentId);
    const cls = findClass(rec.classId || st?.classId || st?.class, academicClasses);
    const head = resolveHeadmasterSignatory(institution, staff, isBn);
    const counselor = rec.counselorStaffId ? staffMap.get(rec.counselorStaffId) : undefined;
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
          padding: '48px 56px',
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
            <div style={{ fontSize: '22px', fontWeight: 800 }}>{instName}</div>
            {addr && <div style={{ fontSize: '12.5px', color: '#334155' }}>{addr}</div>}
            {institution?.eiin && (
              <div style={{ fontSize: '11.5px', color: '#475569' }}>
                EIIN: {fmt(institution.eiin)}
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '12px',
              fontWeight: 600,
              marginBottom: '22px',
            }}
          >
            <div>
              {isBn ? 'কেস নং: ' : 'Case No: '}
              {rec.caseNo}
            </div>
            <div>
              {isBn ? 'তারিখ: ' : 'Date: '}
              {fmt(rec.incidentDate)}
            </div>
          </div>

          <div style={{ fontSize: '13px', marginBottom: '18px', lineHeight: 1.6 }}>
            <div>{isBn ? 'বরাবর,' : 'To,'}</div>
            <div style={{ fontWeight: 700 }}>
              {st?.guardianName || st?.fatherNameBn || st?.fatherName || (isBn ? 'সম্মানিত অভিভাবক' : 'Respected Guardian')}
            </div>
            <div>
              {isBn ? 'শিক্ষার্থী:' : 'Student:'}{' '}
              <strong>{isBn ? st?.nameBn || st?.name : st?.name}</strong> (ID:{' '}
              {st?.studentId || '-'}, {isBn ? 'শ্রেণি:' : 'Class:'}{' '}
              {isBn ? cls?.nameBn || cls?.name || st?.class : cls?.name || st?.class},{' '}
              {isBn ? 'রোল:' : 'Roll:'} {fmt(st?.roll || '-')})
            </div>
          </div>

          <div style={{ fontSize: '14px', fontWeight: 700, marginBottom: '14px' }}>
            {isBn
              ? `বিষয়: শিক্ষার্থীর আচরণ ও কাউন্সেলিং সংক্রান্ত অবহিতকরণ (${rec.title})`
              : `Subject: Student Conduct & Counseling Notification (${rec.title})`}
          </div>

          <p style={{ fontSize: '13px', lineHeight: 1.75, marginBottom: '14px' }}>
            {isBn
              ? `জনাব/মহোদয়, আপনার সদয় অবগতির জন্য জানানো যাচ্ছে যে, গত ${fmt(rec.incidentDate)} তারিখে "${categoryLabel(rec.category)}" সংক্রান্ত একটি বিষয় বিদ্যালয় কর্তৃপক্ষের নজরে এসেছে।`
              : `Dear Guardian, this is to inform you that on ${rec.incidentDate}, a matter concerning "${categoryLabel(rec.category)}" was recorded regarding your ward.`}
          </p>

          <div
            style={{
              border: '1px solid #cbd5e1',
              backgroundColor: '#f8fafc',
              borderRadius: '8px',
              padding: '14px',
              fontSize: '12.5px',
              lineHeight: 1.65,
              marginBottom: '16px',
            }}
          >
            <div>
              <strong>{isBn ? 'ঘটনার বিবরণ:' : 'Details:'}</strong> {rec.description || rec.title}
            </div>
            <div style={{ marginTop: '6px' }}>
              <strong>{isBn ? 'গৃহীত পদক্ষেপ:' : 'Action Taken:'}</strong>{' '}
              {actionLabel(rec.actionTaken)} ({severityLabel(rec.severity)})
            </div>
            {rec.guardianMeetingDate && (
              <div style={{ marginTop: '6px' }}>
                <strong>{isBn ? 'অভিভাবক সাক্ষাতের তারিখ:' : 'Guardian Meeting Date:'}</strong>{' '}
                {fmt(rec.guardianMeetingDate)}
              </div>
            )}
            {rec.resolutionNote && (
              <div style={{ marginTop: '6px' }}>
                <strong>{isBn ? 'পরামর্শ / মন্তব্য:' : 'Counseling Note:'}</strong>{' '}
                {rec.resolutionNote}
              </div>
            )}
          </div>

          <p style={{ fontSize: '13px', lineHeight: 1.7 }}>
            {isBn
              ? 'শিক্ষার্থীর ইতিবাচক মানসিক বিকাশ ও সুশৃঙ্খল শিক্ষাজীবন নিশ্চিতকল্পে আপনার আন্তরিক সহযোগিতা একান্ত কাম্য।'
              : 'We sincerely appreciate your cooperation in guiding the student toward positive academic and personal growth.'}
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            paddingTop: '40px',
            fontSize: '12px',
          }}
        >
          <div style={{ borderTop: '1px solid #475569', paddingTop: '4px', minWidth: '155px', textAlign: 'center' }}>
            {counselor
              ? isBn
                ? `${counselor.nameBn || counselor.name} (কাউন্সেলর)`
                : `${counselor.name} (Counselor)`
              : isBn
              ? 'শ্রেণি শিক্ষক / কাউন্সেলর'
              : 'Class Teacher / Counselor'}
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

    await exportReactElementToPdf(doc, `Guardian_Notice_${rec.caseNo}.pdf`);
  };

  const handleExportRegisterPdf = async () => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      orientation: 'landscape',
      title: isBn
        ? 'শিক্ষার্থী শৃঙ্খলা, আচরণ ও কাউন্সেলিং রেজিস্টার'
        : 'Student Discipline & Counseling Register',
      columns: [
        { header: isBn ? 'কেস নং' : 'Case No', width: '95px' },
        { header: isBn ? 'তারিখ' : 'Date', align: 'center', width: '80px' },
        { header: isBn ? 'শিক্ষার্থী ও শ্রেণি' : 'Student & Class' },
        { header: isBn ? 'বিভাগ ও শিরোনাম' : 'Category & Title' },
        { header: isBn ? 'মাত্রা' : 'Severity', align: 'center', width: '75px' },
        { header: isBn ? 'গৃহীত পদক্ষেপ' : 'Action Taken', width: '120px' },
        { header: isBn ? 'অবস্থা' : 'Status', align: 'center', width: '85px' },
      ],
      rows: filteredRecords.map((r) => {
        const st = studentMap.get(r.studentId);
        const cls = findClass(r.classId, academicClasses);
        return [
          r.caseNo,
          fmt(r.incidentDate),
          `${isBn ? st?.nameBn || st?.name || '-' : st?.name || '-'} (${
            isBn ? cls?.nameBn || cls?.name || st?.class || '' : cls?.name || st?.class || ''
          })`,
          `${categoryLabel(r.category)}: ${r.title}`,
          severityLabel(r.severity),
          actionLabel(r.actionTaken),
          statusLabel(r.status),
        ];
      }),
      filename: 'Student_Discipline_Register.pdf',
      leftSignLabel: isBn ? 'শৃঙ্খলা কমিটির আহ্বায়ক' : 'Discipline Convener',
    });
  };

  const handleExportExcel = () => {
    const header = [
      'Case No',
      'Date',
      'Student ID',
      'Student Name',
      'Class',
      'Category',
      'Severity',
      'Title',
      'Action Taken',
      'Guardian Notified',
      'Status',
      'Resolution Note',
    ];
    const rows = filteredRecords.map((r) => {
      const st = studentMap.get(r.studentId);
      const cls = findClass(r.classId, academicClasses);
      return [
        r.caseNo,
        r.incidentDate,
        st?.studentId || '',
        st?.nameBn || st?.name || '',
        cls?.name || st?.class || '',
        categoryLabel(r.category),
        r.severity,
        r.title,
        actionLabel(r.actionTaken),
        r.guardianNotified ? 'Yes' : 'No',
        r.status,
        r.resolutionNote || '',
      ];
    });
    exportSecureSpreadsheet([header, ...rows], 'Discipline', 'Student_Discipline_Register.xlsx');
  };

  const modalStudents = useMemo(() => {
    return (students || []).filter(
      (s) =>
        isActiveStudent(s) &&
        (modalClassFilter === 'all' || isClassMatch(s, modalClassFilter, academicClasses))
    );
  }, [students, modalClassFilter, academicClasses]);

  const summaryCandidates = useMemo(() => {
    return (students || []).filter(
      (s) =>
        summaryClassId === 'all' || isClassMatch(s, summaryClassId, academicClasses)
    );
  }, [students, summaryClassId, academicClasses]);

  const selectedSummaryStudent = summaryStudentId ? studentMap.get(summaryStudentId) : undefined;
  const studentCases = useMemo(
    () => records.filter((r) => r.studentId === summaryStudentId),
    [records, summaryStudentId]
  );

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={isBn ? 'শৃঙ্খলা, আচরণ ও কাউন্সেলিং ব্যবস্থাপনা' : 'Discipline & Counseling'}
        subtitle={
          isBn
            ? 'শিক্ষার্থীদের আচরণগত রেকর্ড, কাউন্সেলিং সেশন, অভিভাবক অবহিতকরণ পত্র এবং নিষ্পত্তি রেজিস্টার'
            : 'Track behavioral incidents, counseling interventions, guardian notifications, and student conduct standing'
        }
        icon={<ShieldAlert className="w-4 h-4" />}
        breadcrumbs={[
          { label: isBn ? 'শিক্ষার্থী' : 'Students', to: '/students' },
          { label: isBn ? 'শৃঙ্খলা ও আচরণ' : 'Discipline' },
        ]}
        actions={
          canManage ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBn ? 'নতুন কেস / কাউন্সেলিং' : 'New Case'}</span>
            </button>
          ) : undefined
        }
        tabs={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('register')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'register'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>
                {isBn
                  ? `ঘটনা ও কাউন্সেলিং রেজিস্টার (${fmt(records.length)})`
                  : `Incident Register (${records.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'summary'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>{isBn ? 'শিক্ষার্থী আচরণ প্রোফাইল' : 'Student Conduct Lookup'}</span>
            </button>
          </div>
        }
      />

      <KpiStrip
        items={[
          {
            id: 'total',
            label: isBn ? 'মোট নথিভুক্ত কেস' : 'Total Cases',
            value: fmt(records.length),
            icon: ShieldAlert,
            accentClass: 'bg-slate-100 text-slate-700',
          },
          {
            id: 'open',
            label: isBn ? 'চলমান / পর্যবেক্ষণাধীন' : 'Open / Monitoring',
            value: fmt(records.filter((r) => r.status !== 'resolved').length),
            icon: AlertTriangle,
            accentClass: 'bg-amber-50 text-amber-700',
          },
          {
            id: 'counseling',
            label: isBn ? 'কাউন্সেলিং সেশন' : 'In Counseling',
            value: fmt(
              records.filter(
                (r) => r.status === 'counseling' || r.actionTaken === 'counseling'
              ).length
            ),
            icon: HeartHandshake,
            accentClass: 'bg-indigo-50 text-indigo-700',
          },
          {
            id: 'resolved',
            label: isBn ? 'নিষ্পত্তিকৃত' : 'Resolved',
            value: fmt(records.filter((r) => r.status === 'resolved').length),
            icon: CheckCircle2,
            accentClass: 'bg-emerald-50 text-emerald-700',
          },
        ]}
      />

      {activeTab === 'register' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterClassId}
                onChange={(e) => setFilterClassId(e.target.value)}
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
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="all">{isBn ? 'সকল অবস্থা' : 'All Statuses'}</option>
                <option value="open">{statusLabel('open')}</option>
                <option value="counseling">{statusLabel('counseling')}</option>
                <option value="monitoring">{statusLabel('monitoring')}</option>
                <option value="resolved">{statusLabel('resolved')}</option>
              </select>

              <select
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e.target.value)}
                className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="all">{isBn ? 'সকল মাত্রা' : 'All Severities'}</option>
                <option value="minor">{severityLabel('minor')}</option>
                <option value="moderate">{severityLabel('moderate')}</option>
                <option value="major">{severityLabel('major')}</option>
                <option value="critical">{severityLabel('critical')}</option>
              </select>

              <div className="relative w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isBn ? 'কেস নং বা নাম খুঁজুন...' : 'Search case or student...'}
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={filteredRecords.length === 0}
                onClick={handleExportRegisterPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                disabled={filteredRecords.length === 0}
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {isBn
                ? 'কোনো আচরণ বা কাউন্সেলিং রেকর্ড পাওয়া যায়নি।'
                : 'No discipline or counseling records found.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">{isBn ? 'কেস নং ও তারিখ' : 'Case & Date'}</th>
                    <th className="py-2.5 px-3">{isBn ? 'শিক্ষার্থী ও শ্রেণি' : 'Student'}</th>
                    <th className="py-2.5 px-3">{isBn ? 'বিষয় ও বিবরণ' : 'Incident'}</th>
                    <th className="py-2.5 px-3 text-center">{isBn ? 'মাত্রা' : 'Severity'}</th>
                    <th className="py-2.5 px-3">{isBn ? 'গৃহীত পদক্ষেপ' : 'Action'}</th>
                    <th className="py-2.5 px-3 text-center">{isBn ? 'অবস্থা' : 'Status'}</th>
                    <th className="py-2.5 px-3 text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.map((rec) => {
                    const st = studentMap.get(rec.studentId);
                    const cls = findClass(rec.classId, academicClasses);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-bold text-slate-800">{rec.caseNo}</div>
                          <div className="text-[11px] text-slate-500">{fmt(rec.incidentDate)}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-800">
                            {isBn ? st?.nameBn || st?.name || '-' : st?.name || '-'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {st?.studentId} •{' '}
                            {isBn ? cls?.nameBn || cls?.name || st?.class : cls?.name || st?.class}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 max-w-[230px]">
                          <div className="font-semibold text-slate-800 truncate">{rec.title}</div>
                          <div className="text-[11px] text-slate-500">{categoryLabel(rec.category)}</div>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                              rec.severity === 'critical' || rec.severity === 'major'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : rec.severity === 'moderate'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {severityLabel(rec.severity)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-700">
                          {actionLabel(rec.actionTaken)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {canManage ? (
                            <select
                              value={rec.status}
                              onChange={async (e) => {
                                await updateDisciplineIncident(rec.id, {
                                  status: e.target.value as DisciplineStatus,
                                });
                                toast.success(
                                  isBn ? 'অবস্থা হালনাগাদ হয়েছে' : 'Status updated'
                                );
                              }}
                              className={`border rounded-md px-2 py-1 text-[11px] font-semibold outline-none ${
                                rec.status === 'resolved'
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : 'bg-amber-50 border-amber-200 text-amber-800'
                              }`}
                            >
                              <option value="open">{statusLabel('open')}</option>
                              <option value="counseling">{statusLabel('counseling')}</option>
                              <option value="monitoring">{statusLabel('monitoring')}</option>
                              <option value="resolved">{statusLabel('resolved')}</option>
                            </select>
                          ) : (
                            <span>{statusLabel(rec.status)}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handlePrintGuardianLetter(rec)}
                              title={isBn ? 'অভিভাবক অবহিতকরণ পত্র PDF' : 'Guardian Letter PDF'}
                              className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(rec)}
                                  title={isBn ? 'সম্পাদনা' : 'Edit'}
                                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deleteDisciplineIncident(rec.id);
                                    toast.success(isBn ? 'মুছে ফেলা হয়েছে' : 'Deleted');
                                  }}
                                  title={isBn ? 'মুছুন' : 'Delete'}
                                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'summary' && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {isBn ? 'শ্রেণি ফিল্টার' : 'Filter Class'}
              </label>
              <select
                value={summaryClassId}
                onChange={(e) => {
                  setSummaryClassId(e.target.value);
                  setSummaryStudentId('');
                }}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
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
                {isBn ? 'শিক্ষার্থী নির্বাচন করুন' : 'Select Student'}
              </label>
              <select
                value={summaryStudentId}
                onChange={(e) => setSummaryStudentId(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
              >
                <option value="">
                  {isBn ? '-- শিক্ষার্থী নির্বাচন করুন --' : '-- Choose Student --'}
                </option>
                {summaryCandidates.map((s) => (
                  <option key={s.id} value={s.id}>
                    {isBn ? s.nameBn || s.name : s.name} ({s.studentId}) — {s.class}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedSummaryStudent && (
            <div className="border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {isBn
                      ? selectedSummaryStudent.nameBn || selectedSummaryStudent.name
                      : selectedSummaryStudent.name}{' '}
                    ({selectedSummaryStudent.studentId})
                  </div>
                  <div className="text-xs text-slate-500">
                    {selectedSummaryStudent.class} • {isBn ? 'রোল:' : 'Roll:'}{' '}
                    {fmt(selectedSummaryStudent.roll)}
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    studentCases.some((c) => c.status !== 'resolved')
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}
                >
                  {studentCases.some((c) => c.status !== 'resolved')
                    ? isBn
                      ? 'পর্যবেক্ষণাধীন / চলমান কেস রয়েছে'
                      : 'Active Counseling / Monitoring'
                    : isBn
                    ? 'সন্তোষজনক আচরণ (Good Standing)'
                    : 'Satisfactory Conduct (Good Standing)'}
                </span>
              </div>

              {studentCases.length === 0 ? (
                <div className="text-xs text-emerald-700 font-medium py-4 text-center">
                  {isBn
                    ? 'এই শিক্ষার্থীর বিরুদ্ধে কোনো শৃঙ্খলাভঙ্গের রেকর্ড নেই।'
                    : 'No disciplinary incidents recorded for this student.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {studentCases.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-800">
                          {c.caseNo} — {c.title} ({fmt(c.incidentDate)})
                        </div>
                        <div className="text-slate-600 mt-0.5">{c.description}</div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          {categoryLabel(c.category)} • {actionLabel(c.actionTaken)} •{' '}
                          {statusLabel(c.status)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePrintGuardianLetter(c)}
                        className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 shrink-0"
                      >
                        PDF
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingId
                  ? isBn
                    ? 'আচরণ ও কাউন্সেলিং রেকর্ড সম্পাদনা'
                    : 'Edit Discipline & Counseling Case'
                  : isBn
                  ? 'নতুন আচরণ ও কাউন্সেলিং কেস নথিভুক্তকরণ'
                  : 'New Discipline & Counseling Case'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRecord} className="flex-1 overflow-y-auto p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'শ্রেণি ফিল্টার' : 'Class Filter'}
                  </label>
                  <select
                    value={modalClassFilter}
                    onChange={(e) => setModalClassFilter(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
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
                    required
                    value={formStudentId}
                    onChange={(e) => setFormStudentId(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="">
                      {isBn ? '-- শিক্ষার্থী নির্বাচন করুন --' : '-- Choose Student --'}
                    </option>
                    {modalStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isBn ? s.nameBn || s.name : s.name} ({s.studentId}) — {s.class}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'ঘটনার তারিখ *' : 'Incident Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'ধরন / ক্যাটাগরি' : 'Category'}
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as DisciplineCategory)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="classroom_conduct">{categoryLabel('classroom_conduct')}</option>
                    <option value="attendance_truancy">{categoryLabel('attendance_truancy')}</option>
                    <option value="uniform_code">{categoryLabel('uniform_code')}</option>
                    <option value="exam_misconduct">{categoryLabel('exam_misconduct')}</option>
                    <option value="bullying_harassment">{categoryLabel('bullying_harassment')}</option>
                    <option value="property_damage">{categoryLabel('property_damage')}</option>
                    <option value="other">{categoryLabel('other')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'গুরুত্বের মাত্রা' : 'Severity'}
                  </label>
                  <select
                    value={formSeverity}
                    onChange={(e) => setFormSeverity(e.target.value as DisciplineSeverity)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="minor">{severityLabel('minor')}</option>
                    <option value="moderate">{severityLabel('moderate')}</option>
                    <option value="major">{severityLabel('major')}</option>
                    <option value="critical">{severityLabel('critical')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'গৃহীত পদক্ষেপ' : 'Action Taken'}
                  </label>
                  <select
                    value={formAction}
                    onChange={(e) => setFormAction(e.target.value as DisciplineActionType)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="counseling">{actionLabel('counseling')}</option>
                    <option value="verbal_warning">{actionLabel('verbal_warning')}</option>
                    <option value="written_warning">{actionLabel('written_warning')}</option>
                    <option value="guardian_summon">{actionLabel('guardian_summon')}</option>
                    <option value="probation">{actionLabel('probation')}</option>
                    <option value="fine_restitution">{actionLabel('fine_restitution')}</option>
                    <option value="suspension">{actionLabel('suspension')}</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'শিরোনাম *' : 'Summary Title *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder={
                      isBn
                        ? 'সংক্ষেপে বিষয় লিখুন...'
                        : 'Brief incident or counseling topic...'
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'বিস্তারিত বিবরণ' : 'Detailed Description'}
                  </label>
                  <textarea
                    rows={2}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'রিপোর্টকারী শিক্ষক' : 'Reported By'}
                  </label>
                  <select
                    value={formReportedBy}
                    onChange={(e) => setFormReportedBy(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  >
                    <option value="">{isBn ? '-- নির্বাচন করুন --' : '-- Optional --'}</option>
                    {staff.map((stf) => (
                      <option key={stf.id} value={stf.id}>
                        {isBn ? stf.nameBn || stf.name : stf.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'দায়িত্বপ্রাপ্ত কাউন্সেলর' : 'Assigned Counselor'}
                  </label>
                  <select
                    value={formCounselor}
                    onChange={(e) => setFormCounselor(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  >
                    <option value="">{isBn ? '-- নির্বাচন করুন --' : '-- Optional --'}</option>
                    {staff.map((stf) => (
                      <option key={stf.id} value={stf.id}>
                        {isBn ? stf.nameBn || stf.name : stf.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'অভিভাবক সাক্ষাতের তারিখ' : 'Guardian Meeting Date'}
                  </label>
                  <input
                    type="date"
                    value={formMeetingDate}
                    onChange={(e) => setFormMeetingDate(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'পরবর্তী ফলো-আপ তারিখ' : 'Follow-up Date'}
                  </label>
                  <input
                    type="date"
                    value={formFollowUpDate}
                    onChange={(e) => setFormFollowUpDate(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input
                    id="guardian-notified-chk"
                    type="checkbox"
                    checked={formGuardianNotified}
                    onChange={(e) => setFormGuardianNotified(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                  <label htmlFor="guardian-notified-chk" className="text-xs font-semibold text-slate-700">
                    {isBn ? 'অভিভাবককে অবহিত করা হয়েছে' : 'Guardian Notified'}
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'কেসের অবস্থা' : 'Status'}
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as DisciplineStatus)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="open">{statusLabel('open')}</option>
                    <option value="counseling">{statusLabel('counseling')}</option>
                    <option value="monitoring">{statusLabel('monitoring')}</option>
                    <option value="resolved">{statusLabel('resolved')}</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'কাউন্সেলিং পরামর্শ / নিষ্পত্তি নোট' : 'Counseling / Resolution Note'}
                  </label>
                  <textarea
                    rows={2}
                    value={formResolutionNote}
                    onChange={(e) => setFormResolutionNote(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {isSaving
                    ? isBn
                      ? 'সংরক্ষণ হচ্ছে...'
                      : 'Saving...'
                    : isBn
                    ? 'সংরক্ষণ করুন'
                    : 'Save Case'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentDisciplinePage;
