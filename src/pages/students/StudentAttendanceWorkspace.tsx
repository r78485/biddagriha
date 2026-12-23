import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileSpreadsheet,
  Fingerprint,
  Link2,
  Save,
  ScanLine,
  Upload,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { ModulePageHeader } from '../../components/common/ModulePageHeader';
import { KpiStrip } from '../../components/ui/KpiStrip';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useStudentAttendanceStore } from '../../store/useStudentAttendanceStore';
import { Student, StudentAttendance } from '../../types';
import { isClassMatch, isSectionMatch } from '../../utils/academicRelations';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import {
  isPlatformBiometricAvailable,
  isWebAuthnSupported,
  parseBiometricLogText,
  playAttendanceBeep,
  registerStudentFingerprintWebAuthn,
  resolveStudentFromIdentifier,
  verifyStudentFingerprintWebAuthn,
} from '../../utils/biometricAttendance';
import { generateId } from '../../utils/generateId';
import { exportInstitutionalTablePdf } from '../../utils/institutionalPrintPdf';
import { exportSecureSpreadsheet } from '../../utils/secureSpreadsheet';
import { isActiveStudent } from '../../utils/studentStatus';
import { toast } from '../../utils/toast';

export default function StudentAttendanceWorkspace() {
  const language = useAppStore((state) => state.language);
  const institution = useAppStore((state) => state.institution);
  const staff = useAppStore((state) => state.staff);
  const academicClasses = useAppStore((state) => state.academicClasses) || [];
  const academicSections = useAppStore((state) => state.academicSections) || [];
  const students = useAppStore((state) => state.students) || [];
  const updateStudent = useAppStore((state) => state.updateStudent);
  const currentUser = useAuthStore((state) => state.currentUser);

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? toBengaliNumber(v) : String(v));

  const { loadAttendance, saveAttendance, attendanceRecords, loading } =
    useStudentAttendanceStore();

  type AttendanceMode = 'manual' | 'card' | 'fingerprint';
  const [attendanceMode, setAttendanceMode] = useState<AttendanceMode>('manual');

  const [selectedClass, setSelectedClass] = useState<string>('');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );

  const [localRecords, setLocalRecords] = useState<Record<string, StudentAttendance>>({});
  const [unsavedChanges, setUnsavedChanges] = useState(false);

  // Card & Biometric Terminal States
  const [cardInput, setCardInput] = useState('');
  const [lateCutoffTime, setLateCutoffTime] = useState('09:30');
  const [bindStudentId, setBindStudentId] = useState('');
  const [bindCardUid, setBindCardUid] = useState('');
  const [bindDeviceBioId, setBindDeviceBioId] = useState('');
  const [biometricPunchInput, setBiometricPunchInput] = useState('');
  const [biometricLogInput, setBiometricLogInput] = useState('');
  const [isBiometricBusy, setIsBiometricBusy] = useState(false);
  const [platformBioAvailable, setPlatformBioAvailable] = useState<boolean | null>(null);
  const [recentScanFeed, setRecentScanFeed] = useState<
    Array<{
      id: string;
      student: Student;
      method: 'card' | 'fingerprint';
      status: 'present' | 'late';
      inTime: string;
    }>
  >([]);

  // Camera QR scanner state
  const [isCameraActive, setIsCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cardInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    isPlatformBiometricAvailable().then(setPlatformBioAvailable);
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Auto-select first class on initial mount
  useEffect(() => {
    if (!selectedClass && academicClasses.length > 0) {
      setSelectedClass(academicClasses[0].id);
    }
  }, [academicClasses, selectedClass]);

  // Include global sections (where s.classId is undefined) as well as class-specific sections
  const availableSections = useMemo(
    () =>
      academicSections.filter(
        (s) => !(s as { classId?: string }).classId || (s as { classId?: string }).classId === selectedClass
      ),
    [academicSections, selectedClass]
  );

  const targetStudents = useMemo(() => {
    if (!selectedClass) return [];
    return students
      .filter(
        (s) =>
          isActiveStudent(s) &&
          isClassMatch(s, selectedClass, academicClasses) &&
          (selectedSection === 'all' || isSectionMatch(s, selectedSection, academicSections))
      )
      .sort((a, b) => (parseInt(a.roll, 10) || 999999) - (parseInt(b.roll, 10) || 999999));
  }, [students, selectedClass, selectedSection, academicClasses, academicSections]);

  useEffect(() => {
    if (selectedClass && selectedDate) {
      loadAttendance(selectedClass, selectedSection, selectedDate);
    }
  }, [selectedClass, selectedSection, selectedDate, loadAttendance]);

  useEffect(() => {
    const map: Record<string, StudentAttendance> = {};
    attendanceRecords.forEach((r) => {
      map[r.studentId] = r;
    });
    setLocalRecords(map);
    setUnsavedChanges(false);
  }, [attendanceRecords]);

  const actorName = currentUser?.name || currentUser?.username || 'Teacher';

  const handleStatusChange = (
    studentId: string,
    studentSectionId: string | undefined,
    status: StudentAttendance['status']
  ) => {
    const now = new Date().toISOString();
    setLocalRecords((prev) => {
      const existing = prev[studentId];
      return {
        ...prev,
        [studentId]: {
          id: existing?.id || generateId('att_'),
          studentId,
          classId: selectedClass,
          sectionId:
            selectedSection !== 'all'
              ? selectedSection
              : studentSectionId || 'all',
          date: selectedDate,
          status,
          note: existing?.note,
          createdAt: existing?.createdAt || now,
          updatedAt: now,
          recordedBy: actorName,
        },
      };
    });
    setUnsavedChanges(true);
  };

  const handleNoteChange = (studentId: string, note: string) => {
    const now = new Date().toISOString();
    setLocalRecords((prev) => {
      const existing = prev[studentId];
      if (!existing) {
        return {
          ...prev,
          [studentId]: {
            id: generateId('att_'),
            studentId,
            classId: selectedClass,
            sectionId: selectedSection,
            date: selectedDate,
            status: 'present',
            note,
            createdAt: now,
            updatedAt: now,
            recordedBy: actorName,
          },
        };
      }
      return {
        ...prev,
        [studentId]: {
          ...existing,
          note,
          updatedAt: now,
        },
      };
    });
    setUnsavedChanges(true);
  };

  const markAll = (status: StudentAttendance['status']) => {
    const now = new Date().toISOString();
    const map: Record<string, StudentAttendance> = { ...localRecords };
    targetStudents.forEach((student) => {
      const existing = map[student.id];
      map[student.id] = {
        id: existing?.id || generateId('att_'),
        studentId: student.id,
        classId: selectedClass,
        sectionId:
          selectedSection !== 'all'
            ? selectedSection
            : student.sectionId || 'all',
        date: selectedDate,
        status,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        recordedBy: actorName,
        note: existing?.note,
      };
    });
    setLocalRecords(map);
    setUnsavedChanges(true);
  };

  const handleSave = async () => {
    const relevant = targetStudents
      .map((s) => localRecords[s.id])
      .filter(Boolean);
    if (relevant.length === 0) {
      toast.error(isBn ? 'প্রথমে হাজিরা চিহ্নিত করুন।' : 'Mark attendance first.');
      return;
    }
    await saveAttendance(relevant);
    setUnsavedChanges(false);
    toast.success(
      isBn ? 'হাজিরা সফলভাবে সংরক্ষণ করা হয়েছে!' : 'Attendance saved successfully!'
    );
  };

  const activeStudentsAll = useMemo(
    () => (students || []).filter(isActiveStudent),
    [students]
  );

  const resolveCurrentTimeAndStatus = (customTime?: string): { inTime: string; status: 'present' | 'late' } => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const timeStr = customTime || `${hh}:${mm}`;
    const status: 'present' | 'late' =
      lateCutoffTime && timeStr.slice(0, 5) > lateCutoffTime ? 'late' : 'present';
    return { inTime: timeStr, status };
  };

  const recordInstantStudentPunch = async (
    student: Student,
    method: 'card' | 'fingerprint',
    customTime?: string,
    deviceLabel?: string
  ) => {
    const nowIso = new Date().toISOString();
    const { inTime, status } = resolveCurrentTimeAndStatus(customTime);
    const existing = localRecords[student.id];

    const record: StudentAttendance = {
      id: existing?.id || generateId('att_'),
      studentId: student.id,
      classId: student.classId || selectedClass || '',
      sectionId: student.sectionId || (selectedSection !== 'all' ? selectedSection : 'all'),
      date: selectedDate,
      status,
      method,
      inTime,
      deviceLabel: deviceLabel || (method === 'card' ? 'ID Card Scanner' : 'Fingerprint Reader'),
      note:
        existing?.note ||
        (method === 'card'
          ? isBn
            ? `কার্ড স্ক্যান (${inTime})`
            : `Card Scan (${inTime})`
          : isBn
          ? `ফিঙ্গারপ্রিন্ট (${inTime})`
          : `Fingerprint (${inTime})`),
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
      recordedBy: actorName,
    };

    await saveAttendance([record]);
    setLocalRecords((prev) => ({ ...prev, [student.id]: record }));
    setRecentScanFeed((prev) => [
      { id: `${student.id}_${Date.now()}`, student, method, status, inTime },
      ...prev.slice(0, 14),
    ]);
    playAttendanceBeep(true);

    const clsObj = academicClasses.find((c) => c.id === student.classId);
    const clsName = clsObj ? (isBn ? clsObj.nameBn || clsObj.name : clsObj.name) : student.class;
    toast.success(
      isBn
        ? `${student.nameBn || student.name} (${clsName}, রোল ${fmt(student.roll || '-')}) — ${
            status === 'late' ? 'বিলম্বে উপস্থিত' : 'উপস্থিত'
          } (${fmt(inTime)})`
        : `${student.name} (${clsName}, Roll ${student.roll}) — ${status} at ${inTime}`
    );
  };

  const handleCardScanSubmit = async (e?: React.FormEvent, overrideRaw?: string) => {
    if (e) e.preventDefault();
    const raw = (overrideRaw ?? cardInput).trim();
    if (!raw) return;

    const student = resolveStudentFromIdentifier(activeStudentsAll, raw);
    if (!student) {
      playAttendanceBeep(false);
      toast.error(
        isBn
          ? `কার্ড / আইডি "${raw}" এর কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।`
          : `No active student matched "${raw}".`
      );
      setCardInput('');
      cardInputRef.current?.focus();
      return;
    }

    await recordInstantStudentPunch(student, 'card');
    setCardInput('');
    cardInputRef.current?.focus();
  };

  const handleBindRfidCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bindStudentId || !bindCardUid.trim()) {
      toast.error(isBn ? 'শিক্ষার্থী এবং কার্ড নম্বর / UID দিন।' : 'Select student and enter Card UID.');
      return;
    }
    updateStudent(bindStudentId, { rfidCardUid: bindCardUid.trim() });
    toast.success(isBn ? 'শিক্ষার্থীর আইডি কার্ড নম্বর সংযুক্ত হয়েছে!' : 'Card UID linked to student.');
    setBindCardUid('');
  };

  const stopCameraScanner = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const startCameraScanner = async () => {
    const BarcodeDetectorCtor = (window as unknown as { BarcodeDetector?: any }).BarcodeDetector;
    if (!navigator.mediaDevices?.getUserMedia || !BarcodeDetectorCtor) {
      toast.error(
        isBn
          ? 'এই ব্রাউজারে ক্যামেরা QR স্ক্যানার সাপোর্ট নেই; USB বারকোড/RFID স্ক্যানার বা আইডি ইনপুট ব্যবহার করুন।'
          : 'Camera BarcodeDetector is unavailable in this browser; use USB scanner or manual ID input.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setIsCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 100);

      const detector = new BarcodeDetectorCtor({ formats: ['qr_code', 'code_128', 'code_39'] });
      let lastScanned = '';
      let lastAt = 0;

      const scanLoop = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          if (videoRef.current.readyState >= 2) {
            const codes = await detector.detect(videoRef.current);
            if (codes && codes.length > 0) {
              const rawVal = String(codes[0].rawValue || '').trim();
              const nowMs = Date.now();
              if (rawVal && (rawVal !== lastScanned || nowMs - lastAt > 3000)) {
                lastScanned = rawVal;
                lastAt = nowMs;
                await handleCardScanSubmit(undefined, rawVal);
              }
            }
          }
        } catch {
          // ignore frame detection error
        }
        if (streamRef.current) {
          requestAnimationFrame(scanLoop);
        }
      };
      requestAnimationFrame(scanLoop);
    } catch {
      toast.error(isBn ? 'ক্যামেরা চালু করা যায়নি। অনুমতি পরীক্ষা করুন।' : 'Could not access camera.');
      stopCameraScanner();
    }
  };

  const handleEnrollStudentFingerprint = async () => {
    if (!bindStudentId) {
      toast.error(isBn ? 'প্রথমে শিক্ষার্থী নির্বাচন করুন।' : 'Select a student first.');
      return;
    }
    const target = activeStudentsAll.find((s) => s.id === bindStudentId);
    if (!target) return;

    setIsBiometricBusy(true);
    try {
      const { credentialId } = await registerStudentFingerprintWebAuthn(target);
      updateStudent(target.id, {
        fingerprintCredentialId: credentialId,
        fingerprintEnrolledAt: new Date().toISOString(),
      });
      toast.success(
        isBn
          ? `${target.nameBn || target.name}-এর ফিঙ্গারপ্রিন্ট সফলভাবে নিবন্ধিত হয়েছে!`
          : `Fingerprint enrolled for ${target.name}!`
      );
    } catch (err: any) {
      toast.error(err?.message || (isBn ? 'ফিঙ্গারপ্রিন্ট নিবন্ধন ব্যর্থ হয়েছে।' : 'Enrollment failed.'));
    } finally {
      setIsBiometricBusy(false);
    }
  };

  const handleSaveDeviceBiometricId = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bindStudentId || !bindDeviceBioId.trim()) {
      toast.error(isBn ? 'শিক্ষার্থী এবং বায়োমেট্রিক ডিভাইস আইডি দিন।' : 'Select student and biometric ID.');
      return;
    }
    updateStudent(bindStudentId, {
      fingerprintDeviceId: bindDeviceBioId.trim(),
      fingerprintEnrolledAt: new Date().toISOString(),
    });
    toast.success(isBn ? 'বায়োমেট্রিক মেশিন আইডি সংযুক্ত হয়েছে!' : 'Biometric device ID linked.');
    setBindDeviceBioId('');
  };

  const handleVerifyFingerprintAttendance = async () => {
    setIsBiometricBusy(true);
    try {
      const pool = selectedClass ? targetStudents : activeStudentsAll;
      const { student } = await verifyStudentFingerprintWebAuthn(pool.length > 0 ? pool : activeStudentsAll);
      await recordInstantStudentPunch(student, 'fingerprint', undefined, 'WebAuthn Biometric');
    } catch (err: any) {
      playAttendanceBeep(false);
      toast.error(err?.message || (isBn ? 'ফিঙ্গারপ্রিন্ট যাচাই ব্যর্থ হয়েছে।' : 'Fingerprint verification failed.'));
    } finally {
      setIsBiometricBusy(false);
    }
  };

  const handleBiometricIdPunch = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = biometricPunchInput.trim();
    if (!raw) return;
    const student = resolveStudentFromIdentifier(activeStudentsAll, raw);
    if (!student) {
      playAttendanceBeep(false);
      toast.error(isBn ? `বায়োমেট্রিক আইডি "${raw}" পাওয়া যায়নি।` : `Biometric ID "${raw}" not found.`);
      setBiometricPunchInput('');
      return;
    }
    await recordInstantStudentPunch(student, 'fingerprint', undefined, 'USB Fingerprint Scanner');
    setBiometricPunchInput('');
  };

  const handleImportBiometricLog = async (rawText: string) => {
    const punches = parseBiometricLogText(rawText);
    if (punches.length === 0) {
      toast.error(isBn ? 'কোনো বৈধ বায়োমেট্রিক লগ লাইন পাওয়া যায়নি।' : 'No valid biometric log lines found.');
      return;
    }

    const matchedRecords: StudentAttendance[] = [];
    let skipped = 0;
    const nowIso = new Date().toISOString();

    for (const punch of punches) {
      const student = resolveStudentFromIdentifier(activeStudentsAll, punch.identifier);
      if (!student) {
        skipped += 1;
        continue;
      }
      const { inTime, status } = resolveCurrentTimeAndStatus(punch.inTime);
      const dateStr = punch.date || selectedDate;
      matchedRecords.push({
        id: localRecords[student.id]?.id || generateId('att_'),
        studentId: student.id,
        classId: student.classId || selectedClass || '',
        sectionId: student.sectionId || 'all',
        date: dateStr,
        status,
        method: 'fingerprint',
        inTime,
        deviceLabel: 'Biometric Device Log',
        note: isBn ? `বায়োমেট্রিক মেশিন (${inTime})` : `Biometric Log (${inTime})`,
        createdAt: localRecords[student.id]?.createdAt || nowIso,
        updatedAt: nowIso,
        recordedBy: actorName,
      });
    }

    if (matchedRecords.length > 0) {
      await saveAttendance(matchedRecords);
      await loadAttendance(selectedClass, selectedSection, selectedDate);
      toast.success(
        isBn
          ? `${fmt(matchedRecords.length)} জন শিক্ষার্থীর ফিঙ্গারপ্রিন্ট হাজিরা ইমপোর্ট সম্পন্ন (${fmt(skipped)} টি অমিল)।`
          : `Imported ${matchedRecords.length} fingerprint punches (${skipped} unmatched).`
      );
      setBiometricLogInput('');
    } else {
      toast.error(isBn ? 'লগের কোনো আইডি সক্রিয় শিক্ষার্থীর সাথে মেলেনি।' : 'No log IDs matched active students.');
    }
  };

  const stats = useMemo(() => {
    let present = 0;
    let absent = 0;
    let lateLeave = 0;
    targetStudents.forEach((s) => {
      const st = localRecords[s.id]?.status;
      if (st === 'present') present += 1;
      else if (st === 'absent') absent += 1;
      else if (st === 'late' || st === 'leave') lateLeave += 1;
    });
    return { present, absent, lateLeave, unmarked: targetStudents.length - present - absent - lateLeave };
  }, [targetStudents, localRecords]);

  const selectedClassObj = academicClasses.find((c) => c.id === selectedClass);
  const selectedSecObj = academicSections.find((s) => s.id === selectedSection);

  const statusLabel = (st?: StudentAttendance['status']) => {
    if (st === 'present') return isBn ? 'উপস্থিত' : 'Present';
    if (st === 'absent') return isBn ? 'অনুপস্থিত' : 'Absent';
    if (st === 'late') return isBn ? 'বিলম্বে' : 'Late';
    if (st === 'leave') return isBn ? 'ছুটি' : 'Leave';
    return isBn ? 'অচিহ্নিত' : 'Unmarked';
  };

  const handleExportPdf = async () => {
    const clsTitle = selectedClassObj
      ? isBn
        ? selectedClassObj.nameBn || selectedClassObj.name
        : selectedClassObj.name
      : '';
    const secTitle = selectedSecObj
      ? isBn
        ? selectedSecObj.nameBn || selectedSecObj.name
        : selectedSecObj.name
      : isBn
      ? 'সকল শাখা'
      : 'All Sections';

    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      title: isBn ? `দৈনিক শিক্ষার্থী হাজিরা শিট — ${clsTitle}` : `Daily Attendance Sheet — ${clsTitle}`,
      subtitle: `${isBn ? 'শাখা' : 'Section'}: ${secTitle} • ${
        isBn ? 'তারিখ' : 'Date'
      }: ${fmt(selectedDate)} • ${isBn ? 'উপস্থিত' : 'Present'}: ${fmt(stats.present)} / ${fmt(
        targetStudents.length
      )}`,
      columns: [
        { header: isBn ? 'রোল' : 'Roll', align: 'center', width: '65px' },
        { header: isBn ? 'আইডি' : 'Student ID', width: '95px' },
        { header: isBn ? 'শিক্ষার্থীর নাম' : 'Student Name' },
        { header: isBn ? 'শাখা' : 'Section', align: 'center', width: '85px' },
        { header: isBn ? 'হাজিরা' : 'Attendance', align: 'center', width: '95px' },
        { header: isBn ? 'মন্তব্য' : 'Remarks', width: '135px' },
      ],
      rows: targetStudents.map((st) => [
        fmt(st.roll || '-'),
        st.studentId,
        isBn ? st.nameBn || st.name : st.name,
        st.section || '-',
        statusLabel(localRecords[st.id]?.status),
        localRecords[st.id]?.note || '',
      ]),
      filename: `Student_Attendance_${selectedDate}.pdf`,
      leftSignLabel: isBn ? 'শ্রেণি শিক্ষকের স্বাক্ষর' : 'Class Teacher',
    });
  };

  const handleExportExcel = () => {
    const header = ['Date', 'Class', 'Section', 'Roll', 'Student ID', 'Student Name', 'Status', 'Note'];
    const rows = targetStudents.map((st) => [
      selectedDate,
      selectedClassObj?.name || st.class,
      st.section || '',
      st.roll || '',
      st.studentId,
      st.nameBn || st.name,
      localRecords[st.id]?.status || 'unmarked',
      localRecords[st.id]?.note || '',
    ]);
    exportSecureSpreadsheet([header, ...rows], 'Attendance', `Attendance_${selectedDate}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={isBn ? 'শিক্ষার্থী দৈনিক হাজিরা' : 'Student Daily Attendance'}
        subtitle={
          isBn
            ? 'শ্রেণি ও শাখাভিত্তিক দৈনিক উপস্থিতি নিবন্ধন ও হাজিরা শিট এক্সপোর্ট'
            : 'Class & section daily attendance register with instant summary and PDF/Excel export'
        }
        icon={<Calendar className="w-4 h-4" />}
        breadcrumbs={[
          { label: isBn ? 'শিক্ষার্থী' : 'Students', to: '/students' },
          { label: isBn ? 'দৈনিক হাজিরা' : 'Attendance' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={targetStudents.length === 0}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              disabled={targetStudents.length === 0}
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!unsavedChanges || loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isBn ? 'হাজিরা সংরক্ষণ করুন' : 'Save Attendance'}</span>
            </button>
          </div>
        }
      />

      <KpiStrip
        items={[
          {
            id: 'total',
            label: isBn ? 'মোট শিক্ষার্থী' : 'Total Cohort',
            value: fmt(targetStudents.length),
            icon: Users,
            accentClass: 'bg-slate-100 text-slate-700',
          },
          {
            id: 'present',
            label: isBn ? 'উপস্থিত' : 'Present',
            value: fmt(stats.present),
            icon: CheckCircle2,
            accentClass: 'bg-emerald-50 text-emerald-700',
          },
          {
            id: 'absent',
            label: isBn ? 'অনুপস্থিত' : 'Absent',
            value: fmt(stats.absent),
            icon: XCircle,
            accentClass: 'bg-rose-50 text-rose-700',
          },
          {
            id: 'late_leave',
            label: isBn ? 'বিলম্ব / ছুটি / অচিহ্নিত' : 'Late / Leave / Unmarked',
            value: `${fmt(stats.lateLeave)} / ${fmt(stats.unmarked)}`,
            icon: Clock,
            accentClass: 'bg-amber-50 text-amber-700',
          },
        ]}
      />

      {/* Attendance Mode Switcher: Manual / ID Card / Fingerprint */}
      <div className="bg-white rounded-xl border border-slate-200 p-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            stopCameraScanner();
            setAttendanceMode('manual');
          }}
          className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            attendanceMode === 'manual'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>{isBn ? 'ম্যানুয়াল হাজিরা শিট' : 'Manual Register'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setAttendanceMode('card');
            setTimeout(() => cardInputRef.current?.focus(), 80);
          }}
          className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            attendanceMode === 'card'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-indigo-50/70 text-indigo-800 hover:bg-indigo-100'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>{isBn ? 'আইডি কার্ড / QR / RFID স্ক্যান' : 'ID Card / QR / RFID'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            stopCameraScanner();
            setAttendanceMode('fingerprint');
          }}
          className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            attendanceMode === 'fingerprint'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100'
          }`}
        >
          <Fingerprint className="w-4 h-4" />
          <span>{isBn ? 'ফিঙ্গারপ্রিন্ট / বায়োমেট্রিক' : 'Fingerprint / Biometric'}</span>
        </button>
      </div>

      {/* CARD SCAN MODE */}
      {attendanceMode === 'card' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ScanLine className="w-4 h-4 text-indigo-600" />
                  <span>{isBn ? 'স্মার্ট আইডি কার্ড / বারকোড / RFID হাজিরা টার্মিনাল' : 'Smart ID Card Attendance Terminal'}</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isBn
                    ? 'USB RFID কার্ড রিডার, বারকোড/QR স্ক্যানার, ক্যামেরা অথবা শিক্ষার্থীর আইডি দিয়ে তাৎক্ষণিক হাজিরা নিন।'
                    : 'Scan RFID card, ID Card QR/barcode, or enter Student ID to record instant attendance.'}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-medium">{isBn ? 'বিলম্ব সীমা:' : 'Late After:'}</span>
                <input
                  type="time"
                  value={lateCutoffTime}
                  onChange={(e) => setLateCutoffTime(e.target.value)}
                  className="border border-slate-300 rounded-lg px-2 py-1 text-xs font-mono"
                />
              </div>
            </div>

            <form onSubmit={(e) => handleCardScanSubmit(e)} className="flex flex-col sm:flex-row gap-2">
              <input
                ref={cardInputRef}
                type="text"
                value={cardInput}
                onChange={(e) => setCardInput(e.target.value)}
                placeholder={
                  isBn
                    ? 'কার্ড স্ক্যান করুন বা Student ID / RFID UID লিখে Enter চাপুন...'
                    : 'Scan card or type Student ID / RFID UID and press Enter...'
                }
                className="flex-1 rounded-xl border-2 border-indigo-200 focus:border-indigo-600 bg-indigo-50/30 px-3.5 py-2.5 text-sm font-mono outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isBn ? 'হাজিরা নিন' : 'Mark Present'}</span>
              </button>
              <button
                type="button"
                onClick={isCameraActive ? stopCameraScanner : startCameraScanner}
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${
                  isCameraActive
                    ? 'bg-rose-50 border-rose-300 text-rose-700'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {isCameraActive ? <X className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
                <span>{isCameraActive ? (isBn ? 'ক্যামেরা বন্ধ' : 'Stop Cam') : (isBn ? 'ক্যামেরা QR' : 'Camera QR')}</span>
              </button>
            </form>

            {isCameraActive && (
              <div className="rounded-xl overflow-hidden border border-slate-300 bg-black relative max-h-64 flex items-center justify-center">
                <video ref={videoRef} className="w-full max-h-64 object-cover" muted playsInline />
                <span className="absolute bottom-2 left-2 bg-black/70 text-white text-[11px] px-2.5 py-1 rounded-md">
                  {isBn ? 'শিক্ষার্থীর আইডি কার্ডের QR কোড ক্যামেরার সামনে ধরুন' : 'Hold Student ID QR code in front of camera'}
                </span>
              </div>
            )}

            {/* Bind RFID Card to Student */}
            <form onSubmit={handleBindRfidCard} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-indigo-600" />
                <span>{isBn ? 'শিক্ষার্থীর প্রোফাইলে RFID / স্মার্ট কার্ড নম্বর যুক্ত করুন' : 'Link RFID / Smart Card UID to Student'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={bindStudentId}
                  onChange={(e) => setBindStudentId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium"
                >
                  <option value="">{isBn ? '-- শিক্ষার্থী নির্বাচন --' : '-- Select Student --'}</option>
                  {(targetStudents.length > 0 ? targetStudents : activeStudentsAll).map((s) => (
                    <option key={s.id} value={s.id}>
                      {(isBn ? s.nameBn || s.name : s.name)} ({s.studentId})
                      {s.rfidCardUid ? ` • [${s.rfidCardUid}]` : ''}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={bindCardUid}
                  onChange={(e) => setBindCardUid(e.target.value)}
                  placeholder={isBn ? 'RFID কার্ড UID স্ক্যান/লিখুন' : 'Scan or type RFID UID'}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-3 py-2 cursor-pointer"
                >
                  {isBn ? 'কার্ড সংযুক্ত করুন' : 'Bind Card'}
                </button>
              </div>
            </form>
          </div>

          {/* Recent Live Scan Log */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              {isBn ? 'সাম্প্রতিক কার্ড ও বায়োমেট্রিক স্ক্যান' : 'Recent Live Punches'}
            </h3>
            {recentScanFeed.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                {isBn ? 'এখনো কোনো কার্ড স্ক্যান করা হয়নি।' : 'No live punches recorded in this session yet.'}
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {recentScanFeed.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-100 bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {isBn ? item.student.nameBn || item.student.name : item.student.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.student.studentId} • {isBn ? 'রোল' : 'Roll'} {fmt(item.student.roll || '-')}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          item.status === 'late'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {item.status === 'late' ? (isBn ? 'বিলম্বে' : 'Late') : (isBn ? 'উপস্থিত' : 'Present')}
                      </span>
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5">{fmt(item.inTime)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* FINGERPRINT / BIOMETRIC MODE */}
      {attendanceMode === 'fingerprint' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Fingerprint className="w-4 h-4 text-emerald-600" />
                  <span>{isBn ? 'ফিঙ্গারপ্রিন্ট ও বায়োমেট্রিক হাজিরা ব্যবস্থা' : 'Fingerprint & Biometric Attendance'}</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isBn
                    ? 'ডিভাইস সেন্সর (WebAuthn), USB ফিঙ্গারপ্রিন্ট রিডার অথবা বায়োমেট্রিক মেশিনের লগ ফাইল থেকে হাজিরা নিন।'
                    : 'Use WebAuthn fingerprint sensor, USB biometric ID reader, or import biometric machine punch logs.'}
                </p>
              </div>
              <span
                className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                  platformBioAvailable
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : isWebAuthnSupported()
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {platformBioAvailable
                  ? isBn
                    ? 'বায়োমেট্রিক সেন্সর সক্রিয়'
                    : 'Biometric Sensor Ready'
                  : isWebAuthnSupported()
                  ? isBn
                    ? 'USB FIDO2 / এক্সটার্নাল সাপোর্ট'
                    : 'External FIDO2 / Device Mode'
                  : isBn
                  ? 'ডিভাইস আইডি / লগ মোড'
                  : 'Device ID / Log Mode'}
              </span>
            </div>

            {/* 1. Live WebAuthn Fingerprint Scan + USB Biometric ID Punch */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isBiometricBusy}
                onClick={handleVerifyFingerprintAttendance}
                className="p-4 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white text-left shadow-sm transition-all cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-center gap-2.5">
                  <Fingerprint className="w-7 h-7 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">
                      {isBiometricBusy
                        ? isBn
                          ? 'যাচাই চলছে...'
                          : 'Verifying...'
                        : isBn
                        ? 'ফিঙ্গারপ্রিন্ট দিয়ে হাজিরা দিন'
                        : 'Scan Fingerprint to Punch'}
                    </div>
                    <div className="text-[11px] text-emerald-100 mt-0.5">
                      {isBn
                        ? `নিবন্ধিত: ${fmt(activeStudentsAll.filter((s) => s.fingerprintCredentialId).length)} জন`
                        : `Enrolled: ${activeStudentsAll.filter((s) => s.fingerprintCredentialId).length}`}
                    </div>
                  </div>
                </div>
              </button>

              <form onSubmit={handleBiometricIdPunch} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2">
                <label className="text-[11px] font-bold text-slate-700">
                  {isBn ? 'বায়োমেট্রিক ডিভাইস / USB স্ক্যানার আইডি পাঞ্চ' : 'Biometric Device / USB Reader ID'}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={biometricPunchInput}
                    onChange={(e) => setBiometricPunchInput(e.target.value)}
                    placeholder={isBn ? 'বায়োমেট্রিক বা স্টুডেন্ট আইডি' : 'Biometric or Student ID'}
                    className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    {isBn ? 'পাঞ্চ' : 'Punch'}
                  </button>
                </div>
              </form>
            </div>

            {/* 2. Student Fingerprint Enrollment */}
            <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2.5">
              <div className="text-xs font-bold text-emerald-950">
                {isBn ? 'শিক্ষার্থীর ফিঙ্গারপ্রিন্ট / বায়োমেট্রিক নিবন্ধন' : 'Enroll Student Fingerprint / Device ID'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={bindStudentId}
                  onChange={(e) => setBindStudentId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium"
                >
                  <option value="">{isBn ? '-- শিক্ষার্থী নির্বাচন করুন --' : '-- Select Student --'}</option>
                  {(targetStudents.length > 0 ? targetStudents : activeStudentsAll).map((s) => (
                    <option key={s.id} value={s.id}>
                      {(isBn ? s.nameBn || s.name : s.name)} ({s.studentId})
                      {s.fingerprintCredentialId || s.fingerprintDeviceId ? ' ✓' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={isBiometricBusy || !bindStudentId}
                  onClick={handleEnrollStudentFingerprint}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-2 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Fingerprint className="w-4 h-4" />
                  <span>{isBn ? 'সেন্সরে ফিঙ্গারপ্রিন্ট নিবন্ধন করুন' : 'Register Fingerprint (WebAuthn)'}</span>
                </button>
              </div>
              <form onSubmit={handleSaveDeviceBiometricId} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={bindDeviceBioId}
                  onChange={(e) => setBindDeviceBioId(e.target.value)}
                  placeholder={isBn ? 'অথবা এক্সটার্নাল মেশিনের Biometric User ID লিখুন...' : 'Or enter external machine Biometric ID...'}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-50 text-xs font-bold px-3 py-1.5 cursor-pointer"
                >
                  {isBn ? 'ডিভাইস আইডি সেভ' : 'Save Device ID'}
                </button>
              </form>
            </div>
          </div>

          {/* 3. Biometric Machine Log Import */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isBn ? 'বায়োমেট্রিক মেশিন লগ ইমপোর্ট (CSV/TXT/DAT)' : 'Biometric Machine Log Import'}</span>
              </h3>
              <label className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer">
                {isBn ? 'ফাইল আপলোড' : 'Upload File'}
                <input
                  type="file"
                  accept=".csv,.txt,.dat,.log"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setBiometricLogInput(String(reader.result || ''));
                    reader.readAsText(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <textarea
              rows={5}
              value={biometricLogInput}
              onChange={(e) => setBiometricLogInput(e.target.value)}
              placeholder={
                isBn
                  ? 'প্রতি লাইনে: StudentID/BiometricID, YYYY-MM-DD HH:MM\nযেমন:\nSTD-2026-001, 2026-12-23 09:12'
                  : 'Each line: StudentID/BiometricID, YYYY-MM-DD HH:MM'
              }
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="button"
              disabled={!biometricLogInput.trim()}
              onClick={() => handleImportBiometricLog(biometricLogInput)}
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2.5 cursor-pointer disabled:opacity-50"
            >
              {isBn ? 'লগ থেকে হাজিরা যুক্ত করুন' : 'Import Punches to Attendance'}
            </button>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isBn ? 'শ্রেণি *' : 'Class *'}
            </label>
            <select
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setSelectedSection('all');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">{isBn ? '-- শ্রেণি নির্বাচন করুন --' : '-- Select Class --'}</option>
              {academicClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {isBn ? c.nameBn || c.name : c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isBn ? 'শাখা' : 'Section'}
            </label>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              disabled={!selectedClass}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 disabled:bg-slate-50 outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">{isBn ? 'সকল শাখা' : 'All Sections'}</option>
              {availableSections.map((s) => (
                <option key={s.id} value={s.id}>
                  {isBn ? s.nameBn || s.name : s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isBn ? 'তারিখ' : 'Date'}
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>
      </div>

      {!selectedClass ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          {isBn
            ? 'হাজিরা খাতা লোড করতে উপরের তালিকা থেকে শ্রেণি নির্বাচন করুন।'
            : 'Select a class above to load the attendance register.'}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50">
            <h2 className="text-xs font-bold text-slate-800">
              {isBn
                ? `${fmt(targetStudents.length)} জন সক্রিয় শিক্ষার্থী`
                : `${targetStudents.length} Active Students`}
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => markAll('present')}
                className="text-xs font-semibold px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer"
              >
                {isBn ? 'সবাইকে উপস্থিত দিন' : 'Mark All Present'}
              </button>
              <button
                type="button"
                onClick={() => markAll('absent')}
                className="text-xs font-semibold px-3 py-1.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-100 cursor-pointer"
              >
                {isBn ? 'সবাইকে অনুপস্থিত দিন' : 'Mark All Absent'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-2.5 text-left w-20">{isBn ? 'রোল' : 'Roll'}</th>
                  <th className="px-4 py-2.5 text-left">{isBn ? 'শিক্ষার্থীর নাম ও আইডি' : 'Student'}</th>
                  <th className="px-4 py-2.5 text-center">{isBn ? 'হাজিরা অবস্থা' : 'Status'}</th>
                  <th className="px-4 py-2.5 text-left">{isBn ? 'মন্তব্য' : 'Note'}</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-100">
                {targetStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-10 text-center text-xs text-slate-500">
                      {isBn
                        ? 'নির্বাচিত শ্রেণি ও শাখায় কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।'
                        : 'No active students found in this class/section.'}
                    </td>
                  </tr>
                ) : (
                  targetStudents.map((student) => {
                    const record = localRecords[student.id];
                    return (
                      <tr key={student.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-2.5 whitespace-nowrap font-mono font-bold text-slate-700">
                          {fmt(student.roll || '-')}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-slate-900">
                              {isBn ? student.nameBn || student.name : student.name}
                            </span>
                            {record?.method === 'card' && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                                {isBn ? 'কার্ড' : 'Card'}
                              </span>
                            )}
                            {record?.method === 'fingerprint' && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                {isBn ? 'ফিঙ্গারপ্রিন্ট' : 'Fingerprint'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {student.studentId}
                            {student.section ? ` • ${student.section}` : ''}
                            {record?.inTime ? ` • ${fmt(record.inTime)}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap text-center">
                          <div className="inline-flex rounded-lg overflow-hidden border border-slate-200">
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(student.id, student.sectionId, 'present')
                              }
                              className={`px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                                record?.status === 'present'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {isBn ? 'উপস্থিত' : 'Present'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(student.id, student.sectionId, 'absent')
                              }
                              className={`px-2.5 py-1 text-xs font-semibold border-l border-slate-200 transition-colors cursor-pointer ${
                                record?.status === 'absent'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {isBn ? 'অনুপস্থিত' : 'Absent'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(student.id, student.sectionId, 'late')
                              }
                              className={`px-2.5 py-1 text-xs font-semibold border-l border-slate-200 transition-colors cursor-pointer ${
                                record?.status === 'late'
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {isBn ? 'বিলম্বে' : 'Late'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(student.id, student.sectionId, 'leave')
                              }
                              className={`px-2.5 py-1 text-xs font-semibold border-l border-slate-200 transition-colors cursor-pointer ${
                                record?.status === 'leave'
                                  ? 'bg-sky-600 text-white'
                                  : 'bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {isBn ? 'ছুটি' : 'Leave'}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <input
                            type="text"
                            value={record?.note || ''}
                            onChange={(e) => handleNoteChange(student.id, e.target.value)}
                            placeholder={isBn ? 'মন্তব্য...' : 'Note...'}
                            className="w-full min-w-[120px] text-xs border-slate-200 rounded-lg px-2.5 py-1 border outline-none focus:border-indigo-500"
                          />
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
    </div>
  );
}
