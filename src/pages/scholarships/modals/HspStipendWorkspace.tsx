import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Search,
  Save,
  CheckCircle2,
  AlertTriangle,
  Upload,
  Trash2,
  Printer,
  FileDown,
  Loader2,
  Lock,
  ShieldCheck,
  FileText,
  ArrowRight,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { useGuardianStore } from '../../../store/useGuardianStore';
import { useMasterData } from '../../../hooks/useMasterData';
import {
  isClassMatch,
  isSectionMatch,
  isGroupMatch,
  isSessionMatch,
} from '../../../utils/academicRelations';
import { isActiveStudent } from '../../../utils/studentStatus';
import { hasRolePermission } from '../../../security/permissions';
import { db } from '../../../db/database';
import {
  getBranchesForMasterBank,
  getMasterBanksList,
  getMasterMfsProvidersList,
} from '../../../utils/bankMfsResolver';
import { ParentNidStatus, ParentNidUnavailableReason, Student } from '../../../types';
import { StudentEnrollmentRecord } from '../../../types/cca';
import {
  buildHspFamilyContextPreset,
  getHspFormDefinition,
  HSP_ALLOWED_OTHER_GUARDIAN_RELATIONS,
  HSP_PARENT_NID_UNAVAILABLE_REASONS,
  HspEvidenceType,
  HspMfsProviderValue,
} from '../hsp/hspFormDefinition';
import {
  HspAccountOwnerType,
  HspCommitteeDecision,
  HspEvidenceAttachment,
  HspExternalPortalStatus,
  HspGuardianSelectionType,
  HspOtherGuardianRelation,
  HspPaymentServiceType,
  HspStipendApplication,
  HspSyncConflictError,
} from '../hsp/hspTypes';
import {
  getRequiredEvidenceTypes,
  HspValidationIssue,
  normalizeDigitsPreserveLeadingZeros,
  sanitizePaymentForActiveChannel,
  toBengaliDigitsPreserveLeadingZeros,
  toggleMultiSelectWithExclusiveNone,
  validateHspApplicationForFinalization,
} from '../hsp/hspValidation';
import {
  buildParentNidSyncPatch,
  buildStudentParentsMap,
  buildStudentProfileSyncPatch,
  deriveHspSpecialEntryInfo,
  HspResolvedFieldProvenance,
  matchesStudentSelectionQuery,
  MISSING_CLASS_TEACHER_MESSAGE_BN,
  resolveClassTeacherForStudent,
  resolveEligibleCommitteeRepresentatives,
  resolveHspApplicationFromSources,
  resolveInstitutionId,
} from '../hsp/hspDataResolver';
import {
  getOrCreateLocalDeviceId,
  HspStipendService,
  HspSyncConflictException,
} from '../../../services/hspStipendService';
import { HspStipendFormDocument } from '../components/HspStipendFormDocument';
import { HspParentNidCertificateModal } from './HspParentNidCertificateModal';
import { downloadHspStipendFivePagePdf } from '../utils/hspStipendPdfExporter';
import { HSP_RETURN_CONTEXT_STORAGE_KEY } from '../components/HspStipendTab';
import { toast } from 'react-hot-toast';

export type HspWorkspaceStep = 'select' | 'review' | 'fill' | 'print' | 'committee';
type FillSubTab = 'identity' | 'payment' | 'address' | 'family_evidence';

interface HspStipendWorkspaceProps {
  isOpen: boolean;
  onClose: () => void;
  initialApplication?: HspStipendApplication | null;
  initialStep?: HspWorkspaceStep;
  onSaved?: (app: HspStipendApplication) => void;
}

export const HspStipendWorkspace: React.FC<HspStipendWorkspaceProps> = ({
  isOpen,
  onClose,
  initialApplication = null,
  initialStep,
  onSaved,
}) => {
  const navigate = useNavigate();
  const {
    students,
    staff,
    institution,
    academicClasses,
    academicSections,
    academicGroups,
    academicSessions,
    admissionYears,
    examResults,
    learnedLocations,
    masterBanks,
    classTeacherAssignments,
    managingCommittee,
    managingCommitteesList,
    subCommittees,
    updateStudent,
  } = useAppStore();

  const { currentUser, activeRole } = useAuthStore();
  const { guardians, studentGuardians, loadGuardians } = useGuardianStore();
  const masterData = useMasterData();

  const institutionId = useMemo(() => resolveInstitutionId(institution), [institution]);
  const canDecideCommittee = useMemo(
    () => hasRolePermission(activeRole, 'scholarships:committee_decide', currentUser?.allowedModules),
    [activeRole, currentUser?.allowedModules]
  );
  const canNavigateToHr = useMemo(
    () => hasRolePermission(activeRole, 'view:hr', currentUser?.allowedModules),
    [activeRole, currentUser?.allowedModules]
  );
  const canNavigateToCommittee = useMemo(
    () => hasRolePermission(activeRole, 'view:committee', currentUser?.allowedModules),
    [activeRole, currentUser?.allowedModules]
  );
  const canEditStudents = useMemo(
    () => hasRolePermission(activeRole, 'students:edit', currentUser?.allowedModules),
    [activeRole, currentUser?.allowedModules]
  );

  const banksList = useMemo(
    () => getMasterBanksList(masterData.bankPayments, masterBanks),
    [masterData.bankPayments, masterBanks]
  );

  const mfsProvidersList = useMemo(
    () => getMasterMfsProvidersList(masterData.bankPayments),
    [masterData.bankPayments]
  );

  // Strictly DB-driven Admission Years / Sessions (ZERO hardcoded years!)
  const availableAdmissionSessions = useMemo(() => {
    const map = new Map<string, string>();
    (admissionYears || []).forEach((y) => {
      if (y?.year?.trim()) {
        map.set(y.year.trim(), y.yearBn || y.year.trim());
      }
    });
    (academicSessions || []).forEach((sess) => {
      if (sess?.name?.trim() && !map.has(sess.name.trim())) {
        map.set(sess.name.trim(), sess.nameBn || sess.name.trim());
      }
    });
    (students || []).forEach((st) => {
      const yr = (st.admissionYear || st.year || '').trim();
      if (yr && !map.has(yr)) {
        map.set(yr, toBengaliDigitsPreserveLeadingZeros(yr));
      }
    });
    return Array.from(map.entries()).map(([value, labelBn]) => ({ value, labelBn }));
  }, [admissionYears, academicSessions, students]);

  const [step, setStep] = useState<HspWorkspaceStep>(
    initialStep || (initialApplication ? 'review' : 'select')
  );
  const [fillTab, setFillTab] = useState<FillSubTab>('identity');

  // Step 1: Student Selection & Rich Relational Filter state
  const [studentSearch, setStudentSearch] = useState('');
  const [filterClassId, setFilterClassId] = useState('');
  const [filterSectionId, setFilterSectionId] = useState('');
  const [filterGroupId, setFilterGroupId] = useState('');
  const [filterSessionId, setFilterSessionId] = useState('');
  const [filterGender, setFilterGender] = useState('');
  const [selectedAdmissionSession, setSelectedAdmissionSession] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [existingApplications, setExistingApplications] = useState<HspStipendApplication[]>([]);
  const [isBulkSaving, setIsBulkSaving] = useState(false);

  // Active application + evidences + provenance
  const [app, setApp] = useState<HspStipendApplication | null>(initialApplication);
  const [loadedRevision, setLoadedRevision] = useState<number>(initialApplication?.revision ?? 0);
  const [evidences, setEvidences] = useState<HspEvidenceAttachment[]>([]);
  const [provenance, setProvenance] = useState<HspResolvedFieldProvenance[]>([]);
  const [syncProfileBack, setSyncProfileBack] = useState<boolean>(false);

  // Validation, conflicts, busy states
  const [validationErrors, setValidationErrors] = useState<HspValidationIssue[]>([]);
  const [validationWarnings, setValidationWarnings] = useState<HspValidationIssue[]>([]);
  const [syncConflict, setSyncConflict] = useState<HspSyncConflictError | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [uploadingEvidenceType, setUploadingEvidenceType] = useState<string | null>(null);
  const [presetOnlyEmpty, setPresetOnlyEmpty] = useState(false);
  const [isNidCertModalOpen, setIsNidCertModalOpen] = useState(false);

  // Committee decision form state (strictly relational IDs)
  const [committeeDecisionChoice, setCommitteeDecisionChoice] =
    useState<HspCommitteeDecision>('pending');
  const [committeeRemarks, setCommitteeRemarks] = useState('');
  const [committeeMemberRefId, setCommitteeMemberRefId] = useState('');
  const [committeeMemberName, setCommitteeMemberName] = useState('');
  const [committeeSecretaryStaffId, setCommitteeSecretaryStaffId] = useState('');
  const [committeeSecretaryName, setCommitteeSecretaryName] = useState('');

  // Load guardians, enrollments, and already-registered HSP applications on open
  const [enrollments, setEnrollments] = useState<StudentEnrollmentRecord[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    loadGuardians().catch(() => {});
    db.enrollments.toArray().then(setEnrollments).catch(() => setEnrollments([]));
    HspStipendService.listApplications(institutionId)
      .then((list) => setExistingApplications(list))
      .catch(() => setExistingApplications([]));
  }, [isOpen, loadGuardians, institutionId]);

  // Session-aware duplicate prevention: student is marked already enrolled for the active session
  const registeredStudentIds = useMemo(() => {
    const activeSession = selectedAdmissionSession.trim();
    const set = new Set<string>();
    for (const existing of existingApplications) {
      if (!activeSession || !existing.admissionSession || existing.admissionSession.trim() === activeSession) {
        set.add(existing.studentId);
      }
    }
    return set;
  }, [existingApplications, selectedAdmissionSession]);

  // Default selectedAdmissionSession strictly to DB default (never hardcoded!)
  useEffect(() => {
    if (!isOpen) return;
    if (!selectedAdmissionSession && availableAdmissionSessions.length > 0) {
      const defYear =
        (admissionYears || []).find((y) => y.isDefault)?.year ||
        (academicSessions || []).find((s) => s.isDefault)?.name ||
        availableAdmissionSessions[0].value;
      setSelectedAdmissionSession(defYear);
    }
  }, [isOpen, selectedAdmissionSession, availableAdmissionSessions, admissionYears, academicSessions]);

  // Hydrate initialApplication when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setSyncConflict(null);
    setValidationErrors([]);
    setValidationWarnings([]);
    setSelectedStudentIds(new Set());

    if (initialApplication) {
      setApp(initialApplication);
      setLoadedRevision(initialApplication.revision);
      setStep(initialStep || (initialApplication.workflowStatus === 'finalized' ? 'print' : 'review'));
      setCommitteeDecisionChoice(initialApplication.committeeReview.decision);
      setCommitteeRemarks(initialApplication.committeeReview.remarks || '');
      setCommitteeMemberRefId(initialApplication.committeeReview.memberRefId || '');
      setCommitteeMemberName(initialApplication.committeeReview.memberNameBn || '');
      setCommitteeSecretaryStaffId(initialApplication.committeeReview.memberSecretaryStaffId || '');
      setCommitteeSecretaryName(initialApplication.committeeReview.memberSecretaryNameBn || '');

      HspStipendService.listEvidences(initialApplication.id, institutionId)
        .then(setEvidences)
        .catch(() => setEvidences([]));
    } else {
      setApp(null);
      setLoadedRevision(0);
      setEvidences([]);
      setProvenance([]);
      setCommitteeMemberRefId('');
      setStep('select');
    }
  }, [isOpen, initialApplication, initialStep, institutionId]);

  const selectedStudent = useMemo(
    () => (app ? (students || []).find((s) => s.id === app.studentId) : undefined),
    [app, students]
  );

  const formDef = useMemo(
    () => getHspFormDefinition(app?.finalizedSnapshot?.templateVersion || app?.templateVersion),
    [app?.finalizedSnapshot?.templateVersion, app?.templateVersion]
  );

  const isReadOnlyFinalized = app?.workflowStatus === 'finalized';

  // Authoritative Head of Institution (President) from HR -> Institution Settings
  const resolvedHeadTeacher = useMemo(() => {
    const activeHead = (staff || []).find(
      (s) =>
        (s.status || 'active') === 'active' &&
        (s.id === institution.headmasterStaffId ||
          s.designationId === 'des_head_teacher' ||
          s.designation === 'Head Teacher' ||
          s.designation === 'প্রধান শিক্ষক' ||
          s.designationBn === 'প্রধান শিক্ষক')
    );
    return {
      staffId: activeHead?.id,
      nameBn:
        activeHead?.nameBn ||
        activeHead?.name ||
        institution.headmasterNameBn ||
        institution.headmasterName ||
        '',
      designationBn: activeHead?.designationBn || activeHead?.designation || 'প্রধান শিক্ষক',
    };
  }, [staff, institution]);

  // Authoritative Member Secretary (Class Teacher) strictly from HR -> Teacher Allocation
  const classTeacherResolution = useMemo(() => {
    if (!app) return null;
    const sInfo = app.finalizedSnapshot?.studentInfo || app.studentInfo;
    return resolveClassTeacherForStudent({
      classId: sInfo.currentClassId || selectedStudent?.classId,
      className: sInfo.currentClassNameBn || selectedStudent?.class,
      sectionId: sInfo.currentSectionId || selectedStudent?.sectionId,
      sectionName: sInfo.currentSectionNameBn || selectedStudent?.section,
      sessionId: sInfo.currentSessionId || app.currentSessionId,
      sessionName: sInfo.currentSessionName || app.admissionSession,
      classTeacherAssignments,
      staff,
      academicClasses,
      academicSections,
    });
  }, [app, selectedStudent, classTeacherAssignments, staff, academicClasses, academicSections]);

  // Authoritative Eligible Committee Members (Guardian / Teacher Representatives) from Committee Management
  const eligibleCommitteeMembers = useMemo(
    () =>
      resolveEligibleCommitteeRepresentatives({
        managingCommittee,
        managingCommitteesList,
        subCommittees,
      }),
    [managingCommittee, managingCommitteesList, subCommittees]
  );

  // Live-sync Member Secretary & valid Committee Member on Drafts (never mutate finalized historical records!)
  useEffect(() => {
    if (!app || app.workflowStatus === 'finalized') return;

    if (classTeacherResolution?.status === 'resolved') {
      const tId =
        classTeacherResolution.teacher?.id || classTeacherResolution.assignment?.teacherId || '';
      const tName =
        classTeacherResolution.teacher?.nameBn ||
        classTeacherResolution.teacher?.name ||
        classTeacherResolution.assignment?.teacherNameBn ||
        classTeacherResolution.assignment?.teacherName ||
        '';
      if (tId && (committeeSecretaryStaffId !== tId || committeeSecretaryName !== tName)) {
        setCommitteeSecretaryStaffId(tId);
        setCommitteeSecretaryName(tName);
      }
    } else if (classTeacherResolution) {
      if (committeeSecretaryStaffId || committeeSecretaryName) {
        setCommitteeSecretaryStaffId('');
        setCommitteeSecretaryName('');
      }
    }

    // If current committeeMemberRefId is valid in active committee, keep its synced name; if empty and exactly 1 eligible member exists, auto-select
    if (committeeMemberRefId) {
      const matched = eligibleCommitteeMembers.find((m) => m.id === committeeMemberRefId);
      if (matched && matched.nameBn !== committeeMemberName) {
        setCommitteeMemberName(matched.nameBn);
      } else if (!matched) {
        setCommitteeMemberRefId('');
        setCommitteeMemberName('');
      }
    } else if (eligibleCommitteeMembers.length === 1 && !committeeMemberName) {
      setCommitteeMemberRefId(eligibleCommitteeMembers[0].id);
      setCommitteeMemberName(eligibleCommitteeMembers[0].nameBn);
    }
  }, [
    app,
    classTeacherResolution,
    eligibleCommitteeMembers,
    committeeMemberRefId,
    committeeMemberName,
    committeeSecretaryStaffId,
    committeeSecretaryName,
  ]);

  // Sections cascaded by selected class if class-bound
  const availableSections = useMemo(() => {
    const all = academicSections || [];
    if (!filterClassId) return all;
    const bound = all.filter((s) => !s.classId || s.classId === filterClassId);
    return bound.length > 0 ? bound : all;
  }, [academicSections, filterClassId]);

  // Batched O(1) relational parent lookup (zero per-row DB queries, zero duplicate storage)
  const studentParentsMap = useMemo(
    () => buildStudentParentsMap(students || [], studentGuardians || [], guardians || []),
    [students, studentGuardians, guardians]
  );

  // FULL filtered active student list (NO arbitrary 25-student slice!)
  const filteredCandidates = useMemo(() => {
    return (students || []).filter((s) => {
      if (!isActiveStudent(s)) return false;
      if (filterClassId && !isClassMatch(s, filterClassId, academicClasses || [])) return false;
      if (filterSectionId && !isSectionMatch(s, filterSectionId, academicSections || [])) return false;
      if (filterGroupId && !isGroupMatch(s, filterGroupId, academicGroups || [])) return false;
      if (filterSessionId && !isSessionMatch(s, filterSessionId, academicSessions || [])) return false;
      if (filterGender) {
        const gTarget = filterGender.toLowerCase();
        const matchedGender = (masterData.genders || []).find(
          (g) => g.id === filterGender || g.name.toLowerCase() === gTarget || g.nameBn === filterGender
        );
        const sGender = (s.gender || '').toLowerCase();
        const matchG =
          s.genderId === filterGender ||
          sGender === gTarget ||
          (matchedGender && (s.genderId === matchedGender.id || sGender === matchedGender.name.toLowerCase()));
        if (!matchG) return false;
      }
      if (studentSearch.trim()) {
        if (!matchesStudentSelectionQuery(s, studentParentsMap.get(s.id), studentSearch)) {
          return false;
        }
      }
      return true;
    });
  }, [
    students,
    studentParentsMap,
    filterClassId,
    filterSectionId,
    filterGroupId,
    filterSessionId,
    filterGender,
    studentSearch,
    academicClasses,
    academicSections,
    academicGroups,
    academicSessions,
    masterData.genders,
  ]);

  // Exclude students already enrolled in the active stipend session from bulk re-enrollment
  const selectableFilteredCandidates = useMemo(
    () => filteredCandidates.filter((s) => !registeredStudentIds.has(s.id)),
    [filteredCandidates, registeredStudentIds]
  );

  const allFilteredSelected =
    selectableFilteredCandidates.length > 0 &&
    selectableFilteredCandidates.every((s) => selectedStudentIds.has(s.id));

  const toggleSelectAllFiltered = () => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        selectableFilteredCandidates.forEach((s) => next.delete(s.id));
      } else {
        selectableFilteredCandidates.forEach((s) => next.add(s.id));
      }
      return next;
    });
  };

  const toggleSelectOneStudent = (studentId: string) => {
    if (registeredStudentIds.has(studentId)) return;
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  // Prune any selected student ID that becomes registered when session changes
  useEffect(() => {
    setSelectedStudentIds((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (!registeredStudentIds.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [registeredStudentIds]);

  // Bulk save selected students into HSP Stipend Register (editable from register table afterwards)
  const handleBulkRegisterSelected = async () => {
    const selectedList = (students || []).filter(
      (s) => selectedStudentIds.has(s.id) && !registeredStudentIds.has(s.id)
    );
    if (selectedList.length === 0) return;

    try {
      setIsBulkSaving(true);
      const res = await HspStipendService.bulkRegisterStudents({
        students: selectedList,
        institution,
        explicitAdmissionSession: selectedAdmissionSession || undefined,
        enrollments,
        guardians,
        studentGuardians,
        masterFacilities: masterData.facilities,
      });

      const createdCount = res.created.length;
      const skippedCount = res.skippedExistingCount;

      if (res.created[0]) {
        onSaved?.(res.created[0]);
      } else {
        // Trigger parent reload even if all were already registered
        const refreshed = await HspStipendService.listApplications(institutionId);
        if (refreshed[0]) onSaved?.(refreshed[0]);
      }

      toast.success(
        createdCount > 0
          ? `${toBengaliDigitsPreserveLeadingZeros(createdCount)} জন শিক্ষার্থী উপবৃত্তি রেজিস্টারে যুক্ত হয়েছে${skippedCount > 0 ? ` (${toBengaliDigitsPreserveLeadingZeros(skippedCount)} জন পূর্ব থেকেই ছিল)` : ''}। তালিকা থেকে সম্পাদনা করতে পারবেন।`
          : `নির্বাচিত সকল শিক্ষার্থী (${toBengaliDigitsPreserveLeadingZeros(skippedCount)} জন) পূর্ব থেকেই উপবৃত্তি রেজিস্টারে যুক্ত আছে।`
      );
      setSelectedStudentIds(new Set());
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'বাল্ক উপবৃত্তি নিবন্ধন ব্যর্থ হয়েছে।');
    } finally {
      setIsBulkSaving(false);
    }
  };

  // Location cascades from learnedLocations
  const divisions = useMemo(
    () => (learnedLocations || []).filter((l) => l.type === 'division'),
    [learnedLocations]
  );
  const getDistrictsFor = (divId?: string) =>
    (learnedLocations || []).filter((l) => l.type === 'district' && (!divId || l.parentId === divId));
  const getUpazilasFor = (distId?: string) =>
    (learnedLocations || []).filter((l) => l.type === 'upazila' && (!distId || l.parentId === distId));
  const getUnionsFor = (upzId?: string) =>
    (learnedLocations || []).filter((l) => l.type === 'union' && (!upzId || l.parentId === upzId));

  // Selecting a student: loads existing application if present, otherwise resolves all sources
  const handleSelectStudent = async (st: Student) => {
    const admissionSess = (st.admissionYear || st.year || selectedAdmissionSession || '').trim();
    try {
      // 1. Check if an application already exists for (institutionId, studentId, admissionSession)
      if (admissionSess) {
        const existing = await HspStipendService.findByCompositeKey(
          institutionId,
          st.id,
          admissionSess
        );
        if (existing) {
          setApp(existing);
          setLoadedRevision(existing.revision);
          setCommitteeDecisionChoice(existing.committeeReview.decision);
          setCommitteeRemarks(existing.committeeReview.remarks || '');
          setCommitteeMemberRefId(existing.committeeReview.memberRefId || '');
          setCommitteeMemberName(existing.committeeReview.memberNameBn || '');
          setCommitteeSecretaryStaffId(existing.committeeReview.memberSecretaryStaffId || '');
          setCommitteeSecretaryName(existing.committeeReview.memberSecretaryNameBn || '');
          const evs = await HspStipendService.listEvidences(existing.id, institutionId);
          setEvidences(evs);
          toast.success('এই শিক্ষার্থীর বিদ্যমান আবেদন খোলা হয়েছে।');
          setStep(existing.workflowStatus === 'finalized' ? 'print' : 'review');
          return;
        }
      }

      // 2. Otherwise resolve from canonical relational records
      const priorApps = await HspStipendService.listApplicationsByStudent(institutionId, st.id);
      const resolved = resolveHspApplicationFromSources({
        institution,
        student: st,
        enrollments,
        guardians,
        studentGuardians,
        examResults,
        academicClasses,
        academicSections,
        academicGroups,
        academicSessions,
        learnedLocations,
        staff,
        classTeacherAssignments,
        managingCommittee,
        managingCommitteesList,
        subCommittees,
        priorApplications: priorApps,
        explicitAdmissionSession: admissionSess,
        deviceId: getOrCreateLocalDeviceId(),
        currentUserId: currentUser?.id,
      });

      setApp(resolved.draft);
      setLoadedRevision(0);
      setProvenance(resolved.provenance);
      setEvidences([]);
      setCommitteeDecisionChoice('pending');
      setCommitteeRemarks('');
      setCommitteeMemberRefId(resolved.draft.committeeReview.memberRefId || '');
      setCommitteeMemberName(resolved.draft.committeeReview.memberNameBn || '');
      setCommitteeSecretaryStaffId(resolved.draft.committeeReview.memberSecretaryStaffId || '');
      setCommitteeSecretaryName(resolved.draft.committeeReview.memberSecretaryNameBn || '');
      setStep('review');
    } catch (err: any) {
      toast.error(err?.message || 'শিক্ষার্থীর তথ্য লোড করতে সমস্যা হয়েছে।');
    }
  };

  // Resolve a source conflict explicitly
  const handleResolveConflict = (conflictId: string, choice: 'sourceA' | 'sourceB') => {
    if (!app) return;
    const target = app.unresolvedConflicts.find((c) => c.id === conflictId);
    if (!target) return;
    const chosenVal = choice === 'sourceA' ? target.sourceAValue : target.sourceBValue;

    const nextApp: HspStipendApplication = {
      ...app,
      unresolvedConflicts: app.unresolvedConflicts.map((c) =>
        c.id === conflictId ? { ...c, resolvedChoice: choice, resolvedValue: chosenVal } : c
      ),
    };

    if (target.fieldPath === 'studentInfo.boardRegistrationNo') {
      nextApp.studentInfo = { ...nextApp.studentInfo, boardRegistrationNo: chosenVal };
    } else if (target.fieldPath === 'father.nid') {
      nextApp.father = { ...nextApp.father, nid: normalizeDigitsPreserveLeadingZeros(chosenVal) };
    } else if (target.fieldPath === 'father.mobile') {
      nextApp.father = { ...nextApp.father, mobile: normalizeDigitsPreserveLeadingZeros(chosenVal) };
    } else if (target.fieldPath === 'mother.nid') {
      nextApp.mother = { ...nextApp.mother, nid: normalizeDigitsPreserveLeadingZeros(chosenVal) };
    } else if (target.fieldPath === 'mother.mobile') {
      nextApp.mother = { ...nextApp.mother, mobile: normalizeDigitsPreserveLeadingZeros(chosenVal) };
    }

    setApp(nextApp);
  };

  // Toggle Father or Mother NID availability & keep special entry mode + guardian aligned
  const handleParentNidStatusChange = (
    parent: 'father' | 'mother',
    nextStatus: ParentNidStatus
  ) => {
    if (!app || isReadOnlyFinalized) return;

    const updatedParent: typeof app.father = {
      ...app[parent],
      nidStatus: nextStatus,
      nid: nextStatus === 'unavailable' ? '' : app[parent].nid,
      nidUnavailableReason:
        nextStatus === 'unavailable' ? app[parent].nidUnavailableReason || '' : '',
      birthRegistrationNo:
        nextStatus === 'unavailable' && app[parent].nidUnavailableReason !== 'deceased'
          ? app[parent].birthRegistrationNo || ''
          : '',
      deathRegistrationNo:
        nextStatus === 'unavailable' && app[parent].nidUnavailableReason === 'deceased'
          ? app[parent].deathRegistrationNo || ''
          : '',
    };

    const nextFather = parent === 'father' ? updatedParent : app.father;
    const nextMother = parent === 'mother' ? updatedParent : app.mother;
    const nextSpecial = deriveHspSpecialEntryInfo(nextFather, nextMother);

    let nextGuardianSel = app.guardianSelection;
    let nextOtherRel: typeof app.otherGuardianRelation = app.otherGuardianRelation || '';
    let nextSelectedGuardian = app.selectedGuardian;
    let nextPayment = app.payment;

    if (nextSpecial.bothUnavailable) {
      if (nextGuardianSel === 'father' || nextGuardianSel === 'mother') {
        nextGuardianSel = 'other';
        nextSelectedGuardian = {
          nameBn: '',
          nameEn: '',
          nid: '',
          dob: '',
          mobile: '',
          occupation: '',
        };
        nextPayment = sanitizePaymentForActiveChannel(
          { ...app.payment, serviceType: 'school_banking', accountOwner: 'student' },
          'other'
        );
      }
    } else if (nextSpecial.fatherUnavailable && nextGuardianSel === 'father') {
      nextGuardianSel = 'mother';
      nextOtherRel = '';
      nextSelectedGuardian = { ...nextMother };
      nextPayment = sanitizePaymentForActiveChannel(app.payment, 'mother');
    } else if (nextSpecial.motherUnavailable && nextGuardianSel === 'mother') {
      nextGuardianSel = 'father';
      nextOtherRel = '';
      nextSelectedGuardian = { ...nextFather };
      nextPayment = sanitizePaymentForActiveChannel(app.payment, 'father');
    } else if (nextGuardianSel === parent) {
      nextSelectedGuardian = { ...updatedParent };
    }

    setApp({
      ...app,
      entryMode: nextSpecial.entryMode,
      father: nextFather,
      mother: nextMother,
      guardianSelection: nextGuardianSel,
      otherGuardianRelation: nextOtherRel,
      selectedGuardian: nextSelectedGuardian,
      payment: nextPayment,
    });
  };

  // Switch guardian selection cleanly & sanitize payment channel
  const handleGuardianChange = (nextSel: HspGuardianSelectionType) => {
    if (!app || isReadOnlyFinalized) return;

    let nextSelectedGuardian = { ...app.selectedGuardian };
    if (nextSel === 'father') {
      nextSelectedGuardian = { ...app.father };
    } else if (nextSel === 'mother') {
      nextSelectedGuardian = { ...app.mother };
    } else {
      nextSelectedGuardian = {
        nameBn: '',
        nameEn: '',
        nid: '',
        dob: '',
        mobile: '',
        occupation: '',
      };
    }

    const nextPayment = sanitizePaymentForActiveChannel(app.payment, nextSel);

    setApp({
      ...app,
      guardianSelection: nextSel,
      otherGuardianRelation: nextSel === 'other' ? app.otherGuardianRelation || '' : '',
      selectedGuardian: nextSelectedGuardian,
      payment: nextPayment,
    });
  };

  // Switch payment service channel cleanly (clearing inactive branch values!)
  const handlePaymentServiceChange = (serviceType: HspPaymentServiceType) => {
    if (!app || isReadOnlyFinalized) return;

    let nextOwner: HspAccountOwnerType | null = app.payment.accountOwner;
    if (serviceType === 'school_banking') {
      nextOwner = 'student';
    } else if (serviceType === 'general_banking' || serviceType === 'mobile_banking') {
      nextOwner =
        app.guardianSelection === 'father' || app.guardianSelection === 'mother'
          ? app.guardianSelection
          : nextOwner === 'student'
          ? null
          : nextOwner;
    }

    const nextPay = sanitizePaymentForActiveChannel(
      { ...app.payment, serviceType, accountOwner: nextOwner },
      app.guardianSelection
    );

    setApp({ ...app, payment: nextPay });
  };

  // Jump directly to a validation error field
  const jumpToIssue = (issue: HspValidationIssue) => {
    if (issue.section === 'conflicts') {
      setStep('review');
      return;
    }
    setStep('fill');
    if (issue.section === 'student' || issue.section === 'parents_guardian') {
      setFillTab('identity');
    } else if (issue.section === 'payment') {
      setFillTab('payment');
    } else if (issue.section === 'address') {
      setFillTab('address');
    } else {
      setFillTab('family_evidence');
    }
    setTimeout(() => {
      const el = document.getElementById(issue.fieldId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus?.();
      }
    }, 120);
  };

  // Save draft (incomplete fields allowed!)
  const handleSaveDraft = async () => {
    if (!app) return;
    try {
      setIsSaving(true);
      setSyncConflict(null);
      const saved = await HspStipendService.saveDraft(app, loadedRevision);
      setApp(saved);
      setLoadedRevision(saved.revision);

      if (selectedStudent) {
        // Keep parent NID availability/reason bidirectionally synced with Student Enrollment;
        // full profile write-back runs when explicitly approved via syncProfileBack.
        const patch = syncProfileBack
          ? buildStudentProfileSyncPatch(saved, selectedStudent)
          : buildParentNidSyncPatch(saved, selectedStudent);
        if (Object.keys(patch).length > 0) {
          updateStudent(selectedStudent.id, patch);
        }
      }

      onSaved?.(saved);
      toast.success('আবেদনের খসড়া সংরক্ষিত হয়েছে।');
    } catch (err: any) {
      if (err instanceof HspSyncConflictException) {
        setSyncConflict(err.conflict);
        toast.error('অন্য ডিভাইসে পরিবর্তন হয়েছে; সংঘাত সমাধান করুন।');
      } else {
        toast.error(err?.message || 'খসড়া সংরক্ষণ ব্যর্থ হয়েছে।');
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Finalize application (strict validation + immutable snapshot)
  const handleFinalize = async () => {
    if (!app) return;
    const val = validateHspApplicationForFinalization(app, evidences, masterData.bankPayments);
    setValidationErrors(val.errors);
    setValidationWarnings(val.warnings);

    if (!val.isValid) {
      toast.error(`${toBengaliDigitsPreserveLeadingZeros(val.errors.length)}টি আবশ্যক তথ্য বা প্রমাণপত্র অসম্পূর্ণ রয়েছে।`);
      return;
    }

    try {
      setIsSaving(true);
      setSyncConflict(null);
      const finalized = await HspStipendService.finalizeApplication(app, loadedRevision);
      setApp(finalized);
      setLoadedRevision(finalized.revision);

      if (selectedStudent) {
        const patch = syncProfileBack
          ? buildStudentProfileSyncPatch(finalized, selectedStudent)
          : buildParentNidSyncPatch(finalized, selectedStudent);
        if (Object.keys(patch).length > 0) {
          updateStudent(selectedStudent.id, patch);
        }
      }

      onSaved?.(finalized);
      toast.success('চূড়ান্ত আবেদন তৈরি ও স্থির সংস্করণ সংরক্ষিত হয়েছে।');
      setStep('print');
    } catch (err: any) {
      if (err instanceof HspSyncConflictException) {
        setSyncConflict(err.conflict);
        toast.error('অন্য ডিভাইসে পরিবর্তন হয়েছে; সংঘাত সমাধান করুন।');
      } else {
        toast.error(err?.message || 'চূড়ান্ত আবেদন তৈরি ব্যর্থ হয়েছে।');
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Evidence file upload via DocumentService
  const handleUploadEvidence = async (
    evidenceType: HspEvidenceType,
    labelBn: string,
    file: File | undefined
  ) => {
    if (!app || !file) return;
    try {
      setUploadingEvidenceType(evidenceType);
      // Ensure draft exists in Dexie before attaching evidence
      let activeApp = app;
      if (loadedRevision === 0) {
        activeApp = await HspStipendService.saveDraft(app, 0);
        setApp(activeApp);
        setLoadedRevision(activeApp.revision);
      }

      const attached = await HspStipendService.attachEvidenceFile({
        applicationId: activeApp.id,
        institutionId: activeApp.institutionId,
        studentId: activeApp.studentId,
        evidenceType,
        labelBn,
        file,
      });

      setEvidences((prev) => {
        const exists = prev.some((e) => e.id === attached.id);
        return exists ? prev : [...prev, attached];
      });
      toast.success(`প্রমাণপত্র সংযুক্ত হয়েছে: ${file.name}`);
    } catch (err: any) {
      toast.error(err?.message || 'প্রমাণপত্র সংযুক্ত করতে সমস্যা হয়েছে।');
    } finally {
      setUploadingEvidenceType(null);
    }
  };

  const handleRemoveEvidence = async (evidenceId: string) => {
    if (!app || isReadOnlyFinalized) return;
    try {
      await HspStipendService.removeEvidence(evidenceId, app.institutionId);
      setEvidences((prev) => prev.filter((e) => e.id !== evidenceId));
      toast.success('প্রমাণপত্র অপসারণ করা হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'প্রমাণপত্র অপসারণ ব্যর্থ হয়েছে।');
    }
  };

  // Contextual navigation to Teacher Allocation / Committee Management without losing unsaved work
  const handleNavigateWithDraftPreservation = async (targetPath: string) => {
    if (app) {
      try {
        let targetAppId = app.id;
        if (app.workflowStatus !== 'finalized') {
          const saved = await HspStipendService.saveDraft(app, loadedRevision);
          targetAppId = saved.id;
          setApp(saved);
          setLoadedRevision(saved.revision);
          onSaved?.(saved);
        }
        sessionStorage.setItem(
          HSP_RETURN_CONTEXT_STORAGE_KEY,
          JSON.stringify({ applicationId: targetAppId, step })
        );
      } catch {
        // Still allow navigation even if draft save encounters no changes
      }
    }
    onClose();
    navigate(targetPath);
  };

  // Save Institutional Committee Decision (permission-gated & strictly relational!)
  const handleSaveCommitteeDecision = async () => {
    if (!app) return;

    // Enforce valid Teacher Allocation for Member Secretary before approving/deciding
    if (committeeDecisionChoice !== 'pending' && app.workflowStatus !== 'finalized') {
      if (!classTeacherResolution || classTeacherResolution.status === 'missing') {
        toast.error(MISSING_CLASS_TEACHER_MESSAGE_BN);
        return;
      }
      if (classTeacherResolution.status === 'conflict') {
        toast.error(
          classTeacherResolution.messageBn ||
            'এই শ্রেণি/শাখার জন্য একাধিক শ্রেণি শিক্ষক নির্ধারিত রয়েছে। শিক্ষক বণ্টন থেকে বিরোধ নিষ্পত্তি করুন।'
        );
        return;
      }
    }

    const selectedRep = committeeMemberRefId
      ? eligibleCommitteeMembers.find((m) => m.id === committeeMemberRefId)
      : undefined;

    if (committeeDecisionChoice !== 'pending' && eligibleCommitteeMembers.length > 0 && !selectedRep) {
      toast.error('কমিটি ব্যবস্থাপনা থেকে একজন বৈধ অভিভাবক/শিক্ষক প্রতিনিধি নির্বাচন করুন।');
      return;
    }

    const resolvedTeacher =
      classTeacherResolution?.status === 'resolved' ? classTeacherResolution.teacher : undefined;
    const resolvedAssignment =
      classTeacherResolution?.status === 'resolved' ? classTeacherResolution.assignment : undefined;

    try {
      setIsSaving(true);
      const updated = await HspStipendService.recordCommitteeDecision({
        applicationId: app.id,
        institutionId: app.institutionId,
        decision: committeeDecisionChoice,
        presidentStaffId: resolvedHeadTeacher.staffId,
        presidentNameBn: resolvedHeadTeacher.nameBn || app.committeeReview.presidentNameBn,
        memberSourceType: selectedRep?.sourceType ?? app.committeeReview.memberSourceType,
        memberCommitteeId: selectedRep?.committeeId ?? app.committeeReview.memberCommitteeId,
        memberRefId: selectedRep?.id ?? app.committeeReview.memberRefId,
        memberRoleLabelBn: selectedRep?.roleLabelBn ?? app.committeeReview.memberRoleLabelBn,
        memberNameBn: selectedRep?.nameBn ?? committeeMemberName,
        memberSecretaryAssignmentId:
          resolvedAssignment?.id ?? app.committeeReview.memberSecretaryAssignmentId,
        memberSecretaryStaffId:
          resolvedTeacher?.id ||
          resolvedAssignment?.teacherId ||
          committeeSecretaryStaffId ||
          undefined,
        memberSecretaryDesignationBn:
          resolvedTeacher?.designationBn ||
          resolvedTeacher?.designation ||
          resolvedAssignment?.teacherDesignation ||
          app.committeeReview.memberSecretaryDesignationBn,
        memberSecretaryNameBn:
          resolvedTeacher?.nameBn ||
          resolvedTeacher?.name ||
          resolvedAssignment?.teacherNameBn ||
          resolvedAssignment?.teacherName ||
          committeeSecretaryName,
        remarks: committeeRemarks,
        expectedRevision: loadedRevision,
      });
      setApp(updated);
      setLoadedRevision(updated.revision);
      onSaved?.(updated);
      toast.success('যাচাই-বাছাই কমিটির সিদ্ধান্ত সংরক্ষিত হয়েছে।');
    } catch (err: any) {
      if (err instanceof HspSyncConflictException) {
        setSyncConflict(err.conflict);
      } else {
        toast.error(err?.message || 'কমিটির সিদ্ধান্ত সংরক্ষণ ব্যর্থ হয়েছে।');
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Manual external HSP-MIS portal tracking status
  const handleUpdatePortalStatus = async (status: HspExternalPortalStatus) => {
    if (!app) return;
    try {
      setIsSaving(true);
      const updated = await HspStipendService.updateExternalPortalStatus(
        app.id,
        app.institutionId,
        status,
        loadedRevision
      );
      setApp(updated);
      setLoadedRevision(updated.revision);
      onSaved?.(updated);
      toast.success('HSP-MIS পোর্টাল স্ট্যাটাস হালনাগাদ হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'পোর্টাল স্ট্যাটাস হালনাগাদ ব্যর্থ হয়েছে।');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadFivePagePdf = async () => {
    if (!app) return;
    try {
      setIsDownloadingPdf(true);
      toast.loading('৫ পৃষ্ঠার আবেদন পিডিএফ তৈরি হচ্ছে...', { id: 'ws-hsp-pdf' });
      await downloadHspStipendFivePagePdf(app, selectedStudent, institution);
      toast.success('৫ পৃষ্ঠার আবেদন পিডিএফ ডাউনলোড হয়েছে', { id: 'ws-hsp-pdf' });
    } catch (err: any) {
      toast.error(err?.message || 'পিডিএফ তৈরি ব্যর্থ হয়েছে', { id: 'ws-hsp-pdf' });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const requiredEvidences = useMemo(
    () => (app ? getRequiredEvidenceTypes(app) : []),
    [app]
  );

  const specialEntryInfo = useMemo(
    () => (app ? deriveHspSpecialEntryInfo(app.father, app.mother) : null),
    [app?.father, app?.mother]
  );

  const isNidCertAttached = useMemo(
    () => evidences.some((e) => e.evidenceType === 'parent_nid_unavailable_cert'),
    [evidences]
  );

  // Live summary of missing items for Review step
  const liveValidation = useMemo(
    () => (app ? validateHspApplicationForFinalization(app, evidences, masterData.bankPayments) : null),
    [app, evidences, masterData.bankPayments]
  );

  if (!isOpen) return null;

  const steps: Array<{ id: HspWorkspaceStep; label: string; disabled: boolean }> = [
    { id: 'select', label: '১. শিক্ষার্থী নির্বাচন', disabled: Boolean(initialApplication) },
    { id: 'review', label: '২. পাওয়া তথ্য পর্যালোচনা', disabled: !app },
    { id: 'fill', label: '৩. তথ্য ও প্রমাণপত্র', disabled: !app },
    { id: 'print', label: '৪. আবেদন প্রিন্ট (৫ পৃষ্ঠা)', disabled: !app },
    { id: 'committee', label: '৫. কমিটির সিদ্ধান্ত', disabled: !app || loadedRevision === 0 },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-5xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[94vh]">
        {/* Clean Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50 shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              সমন্বিত উপবৃত্তির আবেদন (HSP-PMEAT)
            </h2>
            {app && (
              <p className="text-xs text-slate-600 mt-0.5">
                {app.studentInfo.nameBn || app.studentInfo.nameEn} • শ্রেণি: {app.studentInfo.currentClassNameBn || '—'} •
                রোল: {toBengaliDigitsPreserveLeadingZeros(app.studentInfo.currentRoll || '—')} •
                ভর্তির সেশন: {toBengaliDigitsPreserveLeadingZeros(app.studentInfo.admissionSession || '—')}
                {app.workflowStatus === 'finalized' && (
                  <span className="ml-2 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                    <Lock className="w-3 h-3" /> চূড়ান্ত সংস্করণ
                  </span>
                )}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 5-Stage Direct Navigation Bar */}
        <div className="px-4 py-2 border-b border-slate-200 bg-white flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
          {steps.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={s.disabled}
              onClick={() => setStep(s.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                step === s.id
                  ? 'bg-emerald-700 text-white'
                  : s.disabled
                  ? 'text-slate-300 cursor-not-allowed'
                  : 'text-slate-600 hover:bg-slate-100 cursor-pointer'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Optimistic Concurrency Conflict Banner (Never silently overwrites!) */}
        {syncConflict && (
          <div className="mx-5 mt-3 p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">অন্য ডিভাইস/সেশনে এই আবেদনটি ইতিমধ্যে পরিবর্তিত হয়েছে।</div>
                <div>
                  আপনার খসড়া সংস্করণ: {toBengaliDigitsPreserveLeadingZeros(syncConflict.expectedRevision)}, সর্বশেষ সংরক্ষিত সংস্করণ:{' '}
                  {toBengaliDigitsPreserveLeadingZeros(syncConflict.actualRevision)}। নীরবে ওভাররাইট করা হয়নি।
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setApp(syncConflict.remoteRecord);
                setLoadedRevision(syncConflict.remoteRecord.revision);
                setSyncConflict(null);
                toast.success('সর্বশেষ সংরক্ষিত তথ্য লোড করা হয়েছে।');
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-700 text-white font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>সর্বশেষ তথ্য লোড করুন</span>
            </button>
          </div>
        )}

        {/* Clickable Validation Error Drawer */}
        {validationErrors.length > 0 && step === 'fill' && (
          <div className="mx-5 mt-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 max-h-36 overflow-y-auto shrink-0">
            <div className="font-bold mb-1.5 flex items-center justify-between">
              <span>চূড়ান্ত করার আগে নিচের ঘরগুলো পূরণ/সংশোধন করুন (ক্লিক করলে সরাসরি ঘরে যাবে):</span>
              <button
                type="button"
                onClick={() => setValidationErrors([])}
                className="text-amber-700 underline cursor-pointer"
              >
                লুকান
              </button>
            </div>
            <ul className="space-y-1">
              {validationErrors.map((err, i) => (
                <li key={`${err.fieldId}-${i}`}>
                  <button
                    type="button"
                    onClick={() => jumpToIssue(err)}
                    className="text-left hover:underline text-rose-800 font-medium cursor-pointer"
                  >
                    • {err.messageBn}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* ============ STEP 1: শিক্ষার্থী নির্বাচন ============ */}
          {step === 'select' && (
            <div className="space-y-3.5">
              {/* Rich Relational Filter Bar (Zero Hardcoded Values) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    ভর্তির শিক্ষাবর্ষ/সেশন
                  </label>
                  <select
                    value={selectedAdmissionSession}
                    onChange={(e) => setSelectedAdmissionSession(e.target.value)}
                    className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                  >
                    {availableAdmissionSessions.length === 0 ? (
                      <option value="">ডাটাবেজে কোনো শিক্ষাবর্ষ নেই</option>
                    ) : (
                      <>
                        <option value="">শিক্ষার্থীর প্রোফাইল অনুযায়ী</option>
                        {availableAdmissionSessions.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.labelBn}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">শ্রেণি</label>
                  <select
                    value={filterClassId}
                    onChange={(e) => {
                      setFilterClassId(e.target.value);
                      setFilterSectionId('');
                    }}
                    className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">সকল শ্রেণি</option>
                    {(academicClasses || []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameBn || c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">শাখা</label>
                  <select
                    value={filterSectionId}
                    onChange={(e) => setFilterSectionId(e.target.value)}
                    className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">সকল শাখা</option>
                    {availableSections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.nameBn || sec.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">বিভাগ</label>
                  <select
                    value={filterGroupId}
                    onChange={(e) => setFilterGroupId(e.target.value)}
                    className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">সকল বিভাগ</option>
                    {(academicGroups || []).map((grp) => (
                      <option key={grp.id} value={grp.id}>
                        {grp.nameBn || grp.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">সেশন</label>
                  <select
                    value={filterSessionId}
                    onChange={(e) => setFilterSessionId(e.target.value)}
                    className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">সকল সেশন</option>
                    {(academicSessions || []).map((sess) => (
                      <option key={sess.id} value={sess.id}>
                        {sess.nameBn || sess.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">লিঙ্গ</label>
                  <select
                    value={filterGender}
                    onChange={(e) => setFilterGender(e.target.value)}
                    className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">সকল লিঙ্গ</option>
                    {(masterData.genders || []).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.nameBn || g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="শিক্ষার্থী, পিতা বা মাতার নাম, রোল বা আইডি দিয়ে খুঁজুন..."
                      className="w-full text-xs pl-8 pr-3 py-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setFilterClassId('');
                      setFilterSectionId('');
                      setFilterGroupId('');
                      setFilterSessionId('');
                      setFilterGender('');
                      setStudentSearch('');
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    ফিল্টার মুছুন
                  </button>
                </div>
              </div>

              {/* Bulk Selection Summary & Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <div className="flex items-center gap-3 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-2 font-bold cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      disabled={selectableFilteredCandidates.length === 0}
                      onChange={toggleSelectAllFiltered}
                      className="w-4 h-4 rounded border-slate-400 text-emerald-700 focus:ring-emerald-600 cursor-pointer disabled:opacity-40"
                    />
                    <span>তালিকার সকল নির্বাচন</span>
                  </label>
                  <span className="text-slate-500">
                    মোট শিক্ষার্থী:{' '}
                    <strong className="text-slate-900">
                      {toBengaliDigitsPreserveLeadingZeros(filteredCandidates.length)} জন
                    </strong>
                  </span>
                  {selectedStudentIds.size > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white font-bold text-[11px]">
                      নির্বাচিত: {toBengaliDigitsPreserveLeadingZeros(selectedStudentIds.size)} জন
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {selectedStudentIds.size > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedStudentIds(new Set())}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold cursor-pointer"
                    >
                      নির্বাচন বাতিল
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={selectedStudentIds.size === 0 || isBulkSaving}
                    onClick={handleBulkRegisterSelected}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {isBulkSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      নির্বাচিত {toBengaliDigitsPreserveLeadingZeros(selectedStudentIds.size)} জনকে উপবৃত্তি রেজিস্টারে যুক্ত করুন
                    </span>
                  </button>
                </div>
              </div>

              {/* Full Scrollable Student List (Desktop Table + Responsive Mobile List) */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                <div className="max-h-[48vh] overflow-y-auto overflow-x-auto">
                  {/* Desktop Table: নির্বাচন | শিক্ষার্থীর নাম | পিতার নাম | মাতার নাম | শ্রেণি | রোল | কার্যক্রম */}
                  <table className="hidden md:table w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                      <tr>
                        <th className="py-2.5 px-3 w-10 text-center">
                          <input
                            type="checkbox"
                            checked={allFilteredSelected}
                            disabled={selectableFilteredCandidates.length === 0}
                            onChange={toggleSelectAllFiltered}
                            aria-label="সকল যোগ্য শিক্ষার্থী নির্বাচন করুন"
                            className="w-4 h-4 rounded border-slate-400 text-emerald-700 cursor-pointer disabled:opacity-40"
                          />
                        </th>
                        <th className="py-2.5 px-3">শিক্ষার্থীর নাম</th>
                        <th className="py-2.5 px-3">পিতার নাম</th>
                        <th className="py-2.5 px-3">মাতার নাম</th>
                        <th className="py-2.5 px-3">শ্রেণি</th>
                        <th className="py-2.5 px-3 text-center">রোল</th>
                        <th className="py-2.5 px-3 text-right">কার্যক্রম</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredCandidates.map((st) => {
                        const isChecked = selectedStudentIds.has(st.id);
                        const isRegistered = registeredStudentIds.has(st.id);
                        const parents = studentParentsMap.get(st.id);
                        const clsObj = (academicClasses || []).find(
                          (c) => c.id === st.classId || c.name === st.class || c.nameBn === st.class
                        );
                        const secObj = (academicSections || []).find(
                          (s) => s.id === st.sectionId || s.name === st.section || s.nameBn === st.section
                        );
                        const grpObj = (academicGroups || []).find(
                          (g) => g.id === st.groupId || g.name === st.group || g.nameBn === st.group
                        );
                        const missingParent =
                          Boolean(parents?.isFatherMissing) || Boolean(parents?.isMotherMissing);

                        return (
                          <tr
                            key={st.id}
                            className={`${
                              isChecked
                                ? 'bg-emerald-50/50'
                                : isRegistered
                                ? 'bg-slate-50/60'
                                : 'hover:bg-slate-50'
                            } transition-colors`}
                          >
                            <td className="py-2.5 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                disabled={isRegistered}
                                onChange={() => toggleSelectOneStudent(st.id)}
                                title={
                                  isRegistered
                                    ? 'এই সেশনে ইতিমধ্যে উপবৃত্তি রেজিস্টারে যুক্ত আছে'
                                    : 'নির্বাচন করুন'
                                }
                                aria-label={`${st.nameBn || st.name} নির্বাচন করুন`}
                                className="w-4 h-4 rounded border-slate-400 text-emerald-700 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              />
                            </td>
                            <td className="py-2.5 px-3 min-w-[175px]">
                              <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                                <span>{st.nameBn || st.name}</span>
                                {isRegistered && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                    রেজিস্টারে আছে
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1.5 flex-wrap">
                                {st.nameBn && st.name && <span className="uppercase">{st.name}</span>}
                                {st.studentId && (
                                  <span className="font-mono text-slate-400">
                                    আইডি: {toBengaliDigitsPreserveLeadingZeros(st.studentId)}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 min-w-[140px]">
                              {parents?.fatherDisplay ? (
                                <>
                                  <div className="font-medium text-slate-800">{parents.fatherDisplay}</div>
                                  {parents.fatherNameBn &&
                                    parents.fatherNameEn &&
                                    parents.fatherNameBn !== parents.fatherNameEn && (
                                      <div className="text-[10px] text-slate-400 uppercase">
                                        {parents.fatherNameEn}
                                      </div>
                                    )}
                                </>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 min-w-[140px]">
                              {parents?.motherDisplay ? (
                                <>
                                  <div className="font-medium text-slate-800">{parents.motherDisplay}</div>
                                  {parents.motherNameBn &&
                                    parents.motherNameEn &&
                                    parents.motherNameBn !== parents.motherNameEn && (
                                      <div className="text-[10px] text-slate-400 uppercase">
                                        {parents.motherNameEn}
                                      </div>
                                    )}
                                </>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                              {missingParent && canEditStudents && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    navigate('/students/list');
                                  }}
                                  className="mt-0.5 text-[10px] text-emerald-700 hover:text-emerald-900 underline underline-offset-2 flex items-center gap-0.5 cursor-pointer"
                                >
                                  <span>প্রোফাইল সংশোধন</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">
                              <div className="font-semibold">
                                {clsObj?.nameBn || clsObj?.name || st.class || '—'}
                              </div>
                              {(secObj || st.section || grpObj || st.group) && (
                                <div className="text-[11px] text-slate-500">
                                  {[
                                    secObj?.nameBn || secObj?.name || st.section,
                                    grpObj?.nameBn || grpObj?.name || st.group,
                                  ]
                                    .filter(Boolean)
                                    .join(' • ')}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-800">
                              {toBengaliDigitsPreserveLeadingZeros(st.roll || '—')}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleSelectStudent(st)}
                                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-emerald-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span>{isRegistered ? 'সম্পাদনা' : 'খুলুন'}</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredCandidates.length === 0 && (
                        <tr>
                          <td colSpan={7} className="p-8 text-center text-xs text-slate-500">
                            ফিল্টার অনুযায়ী কোনো শিক্ষার্থী পাওয়া যায়নি।
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>

                  {/* Responsive Mobile View (md:hidden) inside the exact same workflow */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {filteredCandidates.map((st) => {
                      const isChecked = selectedStudentIds.has(st.id);
                      const isRegistered = registeredStudentIds.has(st.id);
                      const parents = studentParentsMap.get(st.id);
                      const clsObj = (academicClasses || []).find(
                        (c) => c.id === st.classId || c.name === st.class || c.nameBn === st.class
                      );
                      const secObj = (academicSections || []).find(
                        (s) => s.id === st.sectionId || s.name === st.section || s.nameBn === st.section
                      );
                      const missingParent =
                        Boolean(parents?.isFatherMissing) || Boolean(parents?.isMotherMissing);

                      return (
                        <div
                          key={st.id}
                          className={`p-3 flex items-start gap-2.5 text-xs ${
                            isChecked ? 'bg-emerald-50/50' : ''
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={isRegistered}
                            onChange={() => toggleSelectOneStudent(st.id)}
                            aria-label={`${st.nameBn || st.name} নির্বাচন করুন`}
                            className="w-4 h-4 mt-0.5 rounded border-slate-400 text-emerald-700 cursor-pointer disabled:opacity-40"
                          />
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-bold text-slate-900 truncate">
                                {st.nameBn || st.name}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleSelectStudent(st)}
                                className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                              >
                                {isRegistered ? 'সম্পাদনা' : 'খুলুন'}
                              </button>
                            </div>
                            <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span>
                                শ্রেণি: <strong>{clsObj?.nameBn || clsObj?.name || st.class || '—'}</strong>
                                {(secObj || st.section) ? ` (${secObj?.nameBn || secObj?.name || st.section})` : ''}
                              </span>
                              <span>•</span>
                              <span>
                                রোল: <strong>{toBengaliDigitsPreserveLeadingZeros(st.roll || '—')}</strong>
                              </span>
                              {isRegistered && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  রেজিস্টারে আছে
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-600 grid grid-cols-1 gap-0.5">
                              <div>
                                <span className="text-slate-400">পিতা:</span>{' '}
                                <span className="text-slate-800 font-medium">
                                  {parents?.fatherDisplay || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-400">মাতা:</span>{' '}
                                <span className="text-slate-800 font-medium">
                                  {parents?.motherDisplay || '—'}
                                </span>
                              </div>
                            </div>
                            {missingParent && canEditStudents && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  navigate('/students/list');
                                }}
                                className="text-[10px] text-emerald-700 underline underline-offset-2 inline-flex items-center gap-0.5 cursor-pointer"
                              >
                                <span>প্রোফাইল সংশোধন</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {filteredCandidates.length === 0 && (
                      <div className="p-8 text-center text-xs text-slate-500">
                        ফিল্টার অনুযায়ী কোনো শিক্ষার্থী পাওয়া যায়নি।
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============ STEP 2: পাওয়া তথ্য পর্যালোচনা ============ */}
          {step === 'review' && app && (
            <div className="space-y-4">
              {/* Source Conflicts Resolver */}
              {app.unresolvedConflicts.length > 0 && (
                <div id="section-conflicts" className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-3">
                  <div className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-700" />
                    <span>দুটি উৎসে ভিন্ন তথ্য পাওয়া গেছে — সঠিকটি নির্বাচন করুন</span>
                  </div>
                  {app.unresolvedConflicts.map((c) => (
                    <div key={c.id} className="bg-white p-3 rounded-lg border border-amber-200 text-xs space-y-2">
                      <div className="font-bold text-slate-800">{c.fieldLabelBn}</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleResolveConflict(c.id, 'sourceA')}
                          className={`p-2 rounded-lg border text-left cursor-pointer ${
                            c.resolvedChoice === 'sourceA'
                              ? 'border-emerald-600 bg-emerald-50 font-bold'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-[10px] text-slate-500">{c.sourceALabelBn}</div>
                          <div className="font-mono mt-0.5">{c.sourceAValue}</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveConflict(c.id, 'sourceB')}
                          className={`p-2 rounded-lg border text-left cursor-pointer ${
                            c.resolvedChoice === 'sourceB'
                              ? 'border-emerald-600 bg-emerald-50 font-bold'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-[10px] text-slate-500">{c.sourceBLabelBn}</div>
                          <div className="font-mono mt-0.5">{c.sourceBValue}</div>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Nationality mismatch check */}
              {app.studentInfo.nationalityProfileValue &&
                !['বাংলাদেশী', 'বাংলাদেশি', 'bangladeshi'].includes(
                  app.studentInfo.nationalityProfileValue.trim().toLowerCase()
                ) && (
                  <div id="field-nationality-mismatch" className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs flex items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-amber-950">জাতীয়তা অমিল:</span> প্রোফাইলে ‘
                      {app.studentInfo.nationalityProfileValue}’ রয়েছে, কিন্তু সরকারি ফরমে মুদ্রিত মান ‘বাংলাদেশী’।
                    </div>
                    <label className="flex items-center gap-1.5 font-bold shrink-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(app.studentInfo.nationalityMismatchConfirmed)}
                        onChange={(e) =>
                          setApp({
                            ...app,
                            studentInfo: {
                              ...app.studentInfo,
                              nationalityMismatchConfirmed: e.target.checked,
                            },
                          })
                        }
                      />
                      <span>যাচাই করেছি</span>
                    </label>
                  </div>
                )}

              {/* Compact Summary of Resolved Data */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <div className="font-bold text-slate-900 border-b border-slate-100 pb-1.5 mb-2">
                    শিক্ষার্থী ও ভর্তি তথ্য (স্বয়ংক্রিয়ভাবে প্রাপ্ত)
                  </div>
                  <div>নাম (বাংলা): <span className="font-semibold">{app.studentInfo.nameBn || 'অনুপস্থিত'}</span></div>
                  <div>নাম (ইংরেজি): <span className="font-semibold uppercase">{app.studentInfo.nameEn || 'অনুপস্থিত'}</span></div>
                  <div>জন্মসনদ (১৭ অঙ্ক): <span className="font-mono font-semibold">{app.studentInfo.birthRegistrationNo || 'অনুপস্থিত'}</span></div>
                  <div>জন্মতারিখ: <span className="font-semibold">{app.studentInfo.dateOfBirth || 'অনুপস্থিত'}</span></div>
                  <div>ভর্তির শিক্ষাবর্ষ/সেশন: <span className="font-semibold">{app.studentInfo.admissionSession || 'অনুপস্থিত'}</span></div>
                  <div>বর্তমান শ্রেণি/রোল: <span className="font-semibold">{app.studentInfo.currentClassNameBn || '—'} / রোল {toBengaliDigitsPreserveLeadingZeros(app.studentInfo.currentRoll || '—')}</span></div>
                  <div>বোর্ড রেজিস্ট্রেশন: <span className="font-mono font-semibold">{app.studentInfo.boardRegistrationNo || 'নেই (প্রযোজ্য হলে লিখুন)'}</span></div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <div className="font-bold text-slate-900 border-b border-slate-100 pb-1.5 mb-2">
                    পিতা, মাতা ও ঠিকানা (প্রাপ্ত রেকর্ড)
                  </div>
                  <div>পিতা: <span className="font-semibold">{app.father.nameBn || app.father.nameEn || 'অনুপস্থিত'}</span> {app.father.nid ? `(NID: ${app.father.nid})` : '(NID অনুপস্থিত)'}</div>
                  <div>মাতা: <span className="font-semibold">{app.mother.nameBn || app.mother.nameEn || 'অনুপস্থিত'}</span> {app.mother.nid ? `(NID: ${app.mother.nid})` : '(NID অনুপস্থিত)'}</div>
                  <div>স্থায়ী ঠিকানা: <span className="font-semibold">{[app.permanentAddress.villageOrHouseBn, app.permanentAddress.unionOrPourashavaBn, app.permanentAddress.upazilaBn, app.permanentAddress.districtBn].filter(Boolean).join(', ') || 'অনুপস্থিত'}</span></div>
                  <div>প্রতিষ্ঠান: <span className="font-semibold">{app.institutionInfo.nameBn} (EIIN: {toBengaliDigitsPreserveLeadingZeros(app.institutionInfo.eiin)})</span></div>
                </div>
              </div>

              {/* Missing / Remaining Checklist with Direct Jump */}
              {liveValidation && !liveValidation.isValid && (
                <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-bold text-slate-800">
                    আবেদন চূড়ান্ত করতে এখনো {toBengaliDigitsPreserveLeadingZeros(liveValidation.errors.length)}টি তথ্য/প্রমাণপত্র বাকি আছে:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {liveValidation.errors.slice(0, 8).map((err, idx) => (
                      <button
                        key={`${err.fieldId}-${idx}`}
                        type="button"
                        onClick={() => jumpToIssue(err)}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 cursor-pointer text-left"
                      >
                        {err.messageBn}
                      </button>
                    ))}
                    {liveValidation.errors.length > 8 && (
                      <button
                        type="button"
                        onClick={() => setStep('fill')}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold cursor-pointer"
                      >
                        + আরও {toBengaliDigitsPreserveLeadingZeros(liveValidation.errors.length - 8)}টি দেখুন
                      </button>
                    )}
                  </div>
                </div>
              )}

              {provenance.length > 0 && (
                <div className="text-[11px] text-slate-500">
                  তথ্যের উৎস: {provenance.map((p) => `${p.labelBn} (${p.sourceLabelBn})`).join(' • ')}
                </div>
              )}

              {!isReadOnlyFinalized && (
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncProfileBack}
                    onChange={(e) => setSyncProfileBack(e.target.checked)}
                  />
                  <span>সংশোধিত শিক্ষার্থী, পিতা-মাতা ও ঠিকানার তথ্য মূল শিক্ষার্থী প্রোফাইলেও সংরক্ষণ করুন</span>
                </label>
              )}
            </div>
          )}

          {/* ============ STEP 3: অনুপস্থিত/অমিল তথ্য ও প্রমাণপত্র ============ */}
          {step === 'fill' && app && (
            <div className="space-y-4">
              {/* Sub-section tabs for clean mobile & desktop entry */}
              <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2 overflow-x-auto">
                {[
                  { id: 'identity', label: 'ক. শিক্ষার্থী ও অভিভাবক' },
                  { id: 'payment', label: 'খ. পেমেন্ট হিসাব' },
                  { id: 'address', label: 'গ. ঠিকানা' },
                  { id: 'family_evidence', label: `ঘ. পারিবারিক প্রশ্ন (১–${toBengaliDigitsPreserveLeadingZeros(formDef.questions.length)}) ও প্রমাণ` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFillTab(t.id as FillSubTab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                      fillTab === t.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* SUBTAB A: Identity, Father, Mother, Guardian */}
              {fillTab === 'identity' && (
                <div className="space-y-5 text-xs">
                  <fieldset disabled={isReadOnlyFinalized} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="field-admissionSession" className="block font-bold text-slate-700 mb-1">
                          ভর্তির শিক্ষাবর্ষ/সেশন *
                        </label>
                        <select
                          id="field-admissionSession"
                          value={app.studentInfo.admissionSession}
                          onChange={(e) =>
                            setApp({
                              ...app,
                              admissionSession: e.target.value.trim(),
                              studentInfo: { ...app.studentInfo, admissionSession: e.target.value },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                        >
                          <option value="">নির্বাচন করুন</option>
                          {app.studentInfo.admissionSession &&
                            !availableAdmissionSessions.some((x) => x.value === app.studentInfo.admissionSession) && (
                              <option value={app.studentInfo.admissionSession}>
                                {toBengaliDigitsPreserveLeadingZeros(app.studentInfo.admissionSession)}
                              </option>
                            )}
                          {availableAdmissionSessions.map((item) => (
                            <option key={item.value} value={item.value}>
                              {item.labelBn}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="field-boardRegistrationNo" className="block font-bold text-slate-700 mb-1">
                          বোর্ড রেজিস্ট্রেশন নম্বর
                        </label>
                        <input
                          id="field-boardRegistrationNo"
                          type="text"
                          value={app.studentInfo.boardRegistrationNo}
                          onChange={(e) =>
                            setApp({
                              ...app,
                              studentInfo: {
                                ...app.studentInfo,
                                boardRegistrationNo: normalizeDigitsPreserveLeadingZeros(e.target.value),
                              },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                        />
                      </div>
                      <div>
                        <label htmlFor="field-birthRegistrationNo" className="block font-bold text-slate-700 mb-1">
                          ১৭ অঙ্কের অনলাইন জন্মসনদ নম্বর *
                        </label>
                        <input
                          id="field-birthRegistrationNo"
                          type="text"
                          maxLength={17}
                          value={app.studentInfo.birthRegistrationNo}
                          onChange={(e) =>
                            setApp({
                              ...app,
                              studentInfo: {
                                ...app.studentInfo,
                                birthRegistrationNo: normalizeDigitsPreserveLeadingZeros(e.target.value),
                              },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                        />
                      </div>
                      <div>
                        <label htmlFor="field-nameBn" className="block font-bold text-slate-700 mb-1">শিক্ষার্থীর নাম (বাংলা) *</label>
                        <input
                          id="field-nameBn"
                          type="text"
                          value={app.studentInfo.nameBn}
                          onChange={(e) =>
                            setApp({ ...app, studentInfo: { ...app.studentInfo, nameBn: e.target.value } })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300"
                        />
                      </div>
                      <div>
                        <label htmlFor="field-nameEn" className="block font-bold text-slate-700 mb-1">শিক্ষার্থীর নাম (ইংরেজি) *</label>
                        <input
                          id="field-nameEn"
                          type="text"
                          value={app.studentInfo.nameEn}
                          onChange={(e) =>
                            setApp({ ...app, studentInfo: { ...app.studentInfo, nameEn: e.target.value } })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300"
                        />
                      </div>
                      <div>
                        <label htmlFor="field-dateOfBirth" className="block font-bold text-slate-700 mb-1">জন্মতারিখ *</label>
                        <input
                          id="field-dateOfBirth"
                          type="date"
                          value={app.studentInfo.dateOfBirth}
                          onChange={(e) =>
                            setApp({ ...app, studentInfo: { ...app.studentInfo, dateOfBirth: e.target.value } })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300"
                        />
                      </div>
                      <div>
                        <label htmlFor="field-gender" className="block font-bold text-slate-700 mb-1">জেন্ডার *</label>
                        <select
                          id="field-gender"
                          value={app.studentInfo.gender}
                          onChange={(e) =>
                            setApp({
                              ...app,
                              studentInfo: { ...app.studentInfo, gender: e.target.value as any },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                        >
                          <option value="">নির্বাচন করুন</option>
                          <option value="Male">ছেলে</option>
                          <option value="Female">মেয়ে</option>
                          <option value="Other">তৃতীয় লিঙ্গ (প্রমাণপত্র আবশ্যক)</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="field-birthPlace" className="block font-bold text-slate-700 mb-1">জন্মস্থান *</label>
                        <input
                          id="field-birthPlace"
                          type="text"
                          value={app.studentInfo.birthPlace}
                          onChange={(e) =>
                            setApp({ ...app, studentInfo: { ...app.studentInfo, birthPlace: e.target.value } })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300"
                        />
                      </div>
                      <div>
                        <label htmlFor="field-religion" className="block font-bold text-slate-700 mb-1">ধর্ম *</label>
                        <input
                          id="field-religion"
                          type="text"
                          value={app.studentInfo.religion}
                          onChange={(e) =>
                            setApp({ ...app, studentInfo: { ...app.studentInfo, religion: e.target.value } })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300"
                        />
                      </div>
                    </div>

                    {/* Father & Mother side-by-side */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                      <div className="space-y-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-bold text-slate-800">পিতার তথ্য</div>
                          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-[11px] font-bold">
                            <button
                              type="button"
                              disabled={isReadOnlyFinalized}
                              onClick={() => handleParentNidStatusChange('father', 'available')}
                              className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                                (app.father.nidStatus || 'available') === 'available'
                                  ? 'bg-emerald-700 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              এনআইডি আছে
                            </button>
                            <button
                              type="button"
                              disabled={isReadOnlyFinalized}
                              onClick={() => handleParentNidStatusChange('father', 'unavailable')}
                              className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                                app.father.nidStatus === 'unavailable'
                                  ? 'bg-amber-600 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              এনআইডি নেই
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {app.father.nidStatus === 'unavailable' ? (
                            <>
                              <div>
                                <label
                                  htmlFor="field-fatherNidUnavailableReason"
                                  className="block text-[11px] font-bold text-amber-900 mb-0.5"
                                >
                                  এনআইডি না থাকার কারণ *
                                </label>
                                <select
                                  id="field-fatherNidUnavailableReason"
                                  value={app.father.nidUnavailableReason || ''}
                                  onChange={(e) => {
                                    const nextReason = e.target
                                      .value as ParentNidUnavailableReason | '';
                                    setApp({
                                      ...app,
                                      father: {
                                        ...app.father,
                                        nidUnavailableReason: nextReason,
                                        birthRegistrationNo:
                                          nextReason === 'deceased'
                                            ? ''
                                            : app.father.birthRegistrationNo || '',
                                        deathRegistrationNo:
                                          nextReason === 'deceased'
                                            ? app.father.deathRegistrationNo || ''
                                            : '',
                                      },
                                    });
                                  }}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50/60 text-slate-900 font-medium"
                                >
                                  <option value="">কারণ নির্বাচন করুন</option>
                                  {HSP_PARENT_NID_UNAVAILABLE_REASONS.map((r) => (
                                    <option key={r.value} value={r.value}>
                                      {r.labelBn}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              {app.father.nidUnavailableReason === 'deceased' ? (
                                <div>
                                  <label
                                    htmlFor="field-fatherDeathRegistrationNo"
                                    className="block text-[11px] font-semibold text-slate-700 mb-0.5"
                                  >
                                    মৃত্যু নিবন্ধন নম্বর (যদি থাকে)
                                  </label>
                                  <input
                                    id="field-fatherDeathRegistrationNo"
                                    type="text"
                                    maxLength={20}
                                    placeholder="মৃত্যু নিবন্ধন নম্বর"
                                    value={app.father.deathRegistrationNo || ''}
                                    onChange={(e) =>
                                      setApp({
                                        ...app,
                                        father: {
                                          ...app.father,
                                          deathRegistrationNo: normalizeDigitsPreserveLeadingZeros(
                                            e.target.value
                                          ),
                                        },
                                      })
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                                  />
                                </div>
                              ) : (
                                <div>
                                  <label
                                    htmlFor="field-fatherBirthRegistrationNo"
                                    className="block text-[11px] font-semibold text-slate-700 mb-0.5"
                                  >
                                    জন্ম নিবন্ধন নম্বর (যদি থাকে)
                                  </label>
                                  <input
                                    id="field-fatherBirthRegistrationNo"
                                    type="text"
                                    maxLength={17}
                                    placeholder="১৭ অঙ্কের জন্ম নিবন্ধন"
                                    value={app.father.birthRegistrationNo || ''}
                                    onChange={(e) =>
                                      setApp({
                                        ...app,
                                        father: {
                                          ...app.father,
                                          birthRegistrationNo: normalizeDigitsPreserveLeadingZeros(
                                            e.target.value
                                          ),
                                        },
                                      })
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                                  />
                                </div>
                              )}
                            </>
                          ) : (
                            <>
                              <div>
                                <label htmlFor="field-fatherNid" className="block text-[11px] font-semibold mb-0.5">এনআইডি (১০ বা ১৭ অঙ্ক)</label>
                                <input
                                  id="field-fatherNid"
                                  type="text"
                                  maxLength={17}
                                  value={app.father.nid}
                                  onChange={(e) => {
                                    const nid = normalizeDigitsPreserveLeadingZeros(e.target.value);
                                    setApp({
                                      ...app,
                                      father: { ...app.father, nid },
                                      selectedGuardian:
                                        app.guardianSelection === 'father'
                                          ? { ...app.selectedGuardian, nid }
                                          : app.selectedGuardian,
                                    });
                                  }}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                                />
                              </div>
                              <div>
                                <label htmlFor="field-fatherDob" className="block text-[11px] font-semibold mb-0.5">জন্মতারিখ</label>
                                <input
                                  id="field-fatherDob"
                                  type="date"
                                  value={app.father.dob}
                                  onChange={(e) =>
                                    setApp({
                                      ...app,
                                      father: { ...app.father, dob: e.target.value },
                                      selectedGuardian:
                                        app.guardianSelection === 'father'
                                          ? { ...app.selectedGuardian, dob: e.target.value }
                                          : app.selectedGuardian,
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                                />
                              </div>
                            </>
                          )}
                          <div>
                            <label htmlFor="field-fatherNameBn" className="block text-[11px] font-semibold mb-0.5">নাম (বাংলা)</label>
                            <input
                              id="field-fatherNameBn"
                              type="text"
                              value={app.father.nameBn}
                              onChange={(e) =>
                                setApp({
                                  ...app,
                                  father: { ...app.father, nameBn: e.target.value },
                                  selectedGuardian:
                                    app.guardianSelection === 'father'
                                      ? { ...app.selectedGuardian, nameBn: e.target.value }
                                      : app.selectedGuardian,
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                          <div>
                            <label htmlFor="field-fatherNameEn" className="block text-[11px] font-semibold mb-0.5">নাম (ইংরেজি)</label>
                            <input
                              id="field-fatherNameEn"
                              type="text"
                              value={app.father.nameEn}
                              onChange={(e) =>
                                setApp({
                                  ...app,
                                  father: { ...app.father, nameEn: e.target.value },
                                  selectedGuardian:
                                    app.guardianSelection === 'father'
                                      ? { ...app.selectedGuardian, nameEn: e.target.value }
                                      : app.selectedGuardian,
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-bold text-slate-800">মাতার তথ্য</div>
                          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-[11px] font-bold">
                            <button
                              type="button"
                              disabled={isReadOnlyFinalized}
                              onClick={() => handleParentNidStatusChange('mother', 'available')}
                              className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                                (app.mother.nidStatus || 'available') === 'available'
                                  ? 'bg-emerald-700 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              এনআইডি আছে
                            </button>
                            <button
                              type="button"
                              disabled={isReadOnlyFinalized}
                              onClick={() => handleParentNidStatusChange('mother', 'unavailable')}
                              className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                                app.mother.nidStatus === 'unavailable'
                                  ? 'bg-amber-600 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              এনআইডি নেই
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {app.mother.nidStatus === 'unavailable' ? (
                            <>
                              <div>
                                <label
                                  htmlFor="field-motherNidUnavailableReason"
                                  className="block text-[11px] font-bold text-amber-900 mb-0.5"
                                >
                                  এনআইডি না থাকার কারণ *
                                </label>
                                <select
                                  id="field-motherNidUnavailableReason"
                                  value={app.mother.nidUnavailableReason || ''}
                                  onChange={(e) => {
                                    const nextReason = e.target
                                      .value as ParentNidUnavailableReason | '';
                                    setApp({
                                      ...app,
                                      mother: {
                                        ...app.mother,
                                        nidUnavailableReason: nextReason,
                                        birthRegistrationNo:
                                          nextReason === 'deceased'
                                            ? ''
                                            : app.mother.birthRegistrationNo || '',
                                        deathRegistrationNo:
                                          nextReason === 'deceased'
                                            ? app.mother.deathRegistrationNo || ''
                                            : '',
                                      },
                                    });
                                  }}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50/60 text-slate-900 font-medium"
                                >
                                  <option value="">কারণ নির্বাচন করুন</option>
                                  {HSP_PARENT_NID_UNAVAILABLE_REASONS.map((r) => (
                                    <option key={r.value} value={r.value}>
                                      {r.labelBn}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              {app.mother.nidUnavailableReason === 'deceased' ? (
                                <div>
                                  <label
                                    htmlFor="field-motherDeathRegistrationNo"
                                    className="block text-[11px] font-semibold text-slate-700 mb-0.5"
                                  >
                                    মৃত্যু নিবন্ধন নম্বর (যদি থাকে)
                                  </label>
                                  <input
                                    id="field-motherDeathRegistrationNo"
                                    type="text"
                                    maxLength={20}
                                    placeholder="মৃত্যু নিবন্ধন নম্বর"
                                    value={app.mother.deathRegistrationNo || ''}
                                    onChange={(e) =>
                                      setApp({
                                        ...app,
                                        mother: {
                                          ...app.mother,
                                          deathRegistrationNo: normalizeDigitsPreserveLeadingZeros(
                                            e.target.value
                                          ),
                                        },
                                      })
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                                  />
                                </div>
                              ) : (
                                <div>
                                  <label
                                    htmlFor="field-motherBirthRegistrationNo"
                                    className="block text-[11px] font-semibold text-slate-700 mb-0.5"
                                  >
                                    জন্ম নিবন্ধন নম্বর (যদি থাকে)
                                  </label>
                                  <input
                                    id="field-motherBirthRegistrationNo"
                                    type="text"
                                    maxLength={17}
                                    placeholder="১৭ অঙ্কের জন্ম নিবন্ধন"
                                    value={app.mother.birthRegistrationNo || ''}
                                    onChange={(e) =>
                                      setApp({
                                        ...app,
                                        mother: {
                                          ...app.mother,
                                          birthRegistrationNo: normalizeDigitsPreserveLeadingZeros(
                                            e.target.value
                                          ),
                                        },
                                      })
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                                  />
                                </div>
                              )}
                            </>
                          ) : (
                            <>
                              <div>
                                <label htmlFor="field-motherNid" className="block text-[11px] font-semibold mb-0.5">এনআইডি (১০ বা ১৭ অঙ্ক)</label>
                                <input
                                  id="field-motherNid"
                                  type="text"
                                  maxLength={17}
                                  value={app.mother.nid}
                                  onChange={(e) => {
                                    const nid = normalizeDigitsPreserveLeadingZeros(e.target.value);
                                    setApp({
                                      ...app,
                                      mother: { ...app.mother, nid },
                                      selectedGuardian:
                                        app.guardianSelection === 'mother'
                                          ? { ...app.selectedGuardian, nid }
                                          : app.selectedGuardian,
                                    });
                                  }}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                                />
                              </div>
                              <div>
                                <label htmlFor="field-motherDob" className="block text-[11px] font-semibold mb-0.5">জন্মতারিখ</label>
                                <input
                                  id="field-motherDob"
                                  type="date"
                                  value={app.mother.dob}
                                  onChange={(e) =>
                                    setApp({
                                      ...app,
                                      mother: { ...app.mother, dob: e.target.value },
                                      selectedGuardian:
                                        app.guardianSelection === 'mother'
                                          ? { ...app.selectedGuardian, dob: e.target.value }
                                          : app.selectedGuardian,
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                                />
                              </div>
                            </>
                          )}
                          <div>
                            <label htmlFor="field-motherNameBn" className="block text-[11px] font-semibold mb-0.5">নাম (বাংলা)</label>
                            <input
                              id="field-motherNameBn"
                              type="text"
                              value={app.mother.nameBn}
                              onChange={(e) =>
                                setApp({
                                  ...app,
                                  mother: { ...app.mother, nameBn: e.target.value },
                                  selectedGuardian:
                                    app.guardianSelection === 'mother'
                                      ? { ...app.selectedGuardian, nameBn: e.target.value }
                                      : app.selectedGuardian,
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                          <div>
                            <label htmlFor="field-motherNameEn" className="block text-[11px] font-semibold mb-0.5">নাম (ইংরেজি)</label>
                            <input
                              id="field-motherNameEn"
                              type="text"
                              value={app.mother.nameEn}
                              onChange={(e) =>
                                setApp({
                                  ...app,
                                  mother: { ...app.mother, nameEn: e.target.value },
                                  selectedGuardian:
                                    app.guardianSelection === 'mother'
                                      ? { ...app.selectedGuardian, nameEn: e.target.value }
                                      : app.selectedGuardian,
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Contextual Special Entry & Institutional Pad Certificate Banner (ONLY when Parent NID is unavailable) */}
                    {specialEntryInfo?.isSpecialEntry && (
                      <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-600 text-white text-[11px] font-bold">
                              <FileText className="w-3 h-3" /> {specialEntryInfo.modeLabelBn}
                            </span>
                            {isNidCertAttached && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                                <CheckCircle2 className="w-3 h-3" /> প্রত্যয়নপত্র সংযুক্ত
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-amber-950 leading-relaxed">
                            {specialEntryInfo.guidanceBn}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setIsNidCertModalOpen(true)}
                          className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-center"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          <span>প্রত্যয়নপত্র তৈরি / ডাউনলোড</span>
                        </button>
                      </div>
                    )}

                    {/* Designated Guardian */}
                    <div id="field-guardianSelection" className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">শিক্ষার্থীর অভিভাবক কে? *</span>
                        <div className="flex flex-wrap items-center gap-4">
                          {(['father', 'mother', 'other'] as const).map((gType) => (
                            <label key={gType} className="flex items-center gap-1.5 font-bold cursor-pointer">
                              <input
                                type="radio"
                                name="hsp-guardian-sel"
                                checked={app.guardianSelection === gType}
                                onChange={() => handleGuardianChange(gType)}
                              />
                              <span>
                                {gType === 'father'
                                  ? 'পিতা'
                                  : gType === 'mother'
                                  ? 'মাতা'
                                  : 'অন্যান্য অভিভাবক (উভয় মৃত বা উভয়ের এনআইডি না থাকলে)'}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>

                      {app.guardianSelection === 'other' && (
                        <div className="max-w-xs">
                          <label htmlFor="field-otherGuardianRelation" className="block font-bold text-slate-700 mb-1">
                            অন্যান্য অভিভাবকের সম্পর্ক *
                          </label>
                          <select
                            id="field-otherGuardianRelation"
                            value={app.otherGuardianRelation || ''}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                otherGuardianRelation: e.target.value as HspOtherGuardianRelation,
                              })
                            }
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                          >
                            <option value="">অনুমোদিত সম্পর্ক নির্বাচন করুন</option>
                            {HSP_ALLOWED_OTHER_GUARDIAN_RELATIONS.map((rel) => (
                              <option key={rel.value} value={rel.value}>
                                {rel.labelBn}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label htmlFor="field-guardianNid" className="block text-[11px] font-semibold mb-0.5">অভিভাবকের এনআইডি *</label>
                          <input
                            id="field-guardianNid"
                            type="text"
                            maxLength={17}
                            value={app.selectedGuardian.nid}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                selectedGuardian: {
                                  ...app.selectedGuardian,
                                  nid: normalizeDigitsPreserveLeadingZeros(e.target.value),
                                },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                          />
                        </div>
                        <div>
                          <label htmlFor="field-guardianDob" className="block text-[11px] font-semibold mb-0.5">জন্মতারিখ *</label>
                          <input
                            id="field-guardianDob"
                            type="date"
                            value={app.selectedGuardian.dob}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                selectedGuardian: { ...app.selectedGuardian, dob: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                        <div>
                          <label htmlFor="field-guardianMobile" className="block text-[11px] font-semibold mb-0.5">যোগাযোগের মোবাইল নম্বর *</label>
                          <input
                            id="field-guardianMobile"
                            type="text"
                            maxLength={11}
                            value={app.selectedGuardian.mobile || ''}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                selectedGuardian: {
                                  ...app.selectedGuardian,
                                  mobile: normalizeDigitsPreserveLeadingZeros(e.target.value),
                                },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                          />
                        </div>
                        <div>
                          <label htmlFor="field-guardianNameBn" className="block text-[11px] font-semibold mb-0.5">নাম (বাংলা) *</label>
                          <input
                            id="field-guardianNameBn"
                            type="text"
                            value={app.selectedGuardian.nameBn}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                selectedGuardian: { ...app.selectedGuardian, nameBn: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                        <div>
                          <label htmlFor="field-guardianNameEn" className="block text-[11px] font-semibold mb-0.5">নাম (ইংরেজি) *</label>
                          <input
                            id="field-guardianNameEn"
                            type="text"
                            value={app.selectedGuardian.nameEn}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                selectedGuardian: { ...app.selectedGuardian, nameEn: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                        <div>
                          <label htmlFor="field-guardianOccupation" className="block text-[11px] font-semibold mb-0.5">পেশা *</label>
                          <input
                            id="field-guardianOccupation"
                            type="text"
                            value={app.selectedGuardian.occupation || ''}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                selectedGuardian: { ...app.selectedGuardian, occupation: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  </fieldset>
                </div>
              )}

              {/* SUBTAB B: Payment Account */}
              {fillTab === 'payment' && (
                <fieldset disabled={isReadOnlyFinalized} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div id="field-paymentServiceType" className="p-3.5 rounded-xl border border-slate-200 space-y-2">
                      <div className="font-bold text-slate-900">আর্থিক সেবার ধরন *</div>
                      {(
                        [
                          { id: 'general_banking', label: 'অনলাইন জেনারেল ব্যাংকিং (অভিভাবকের নামে)' },
                          { id: 'school_banking', label: 'অনলাইন স্কুল ব্যাংকিং (শিক্ষার্থীর নিজ নামে)' },
                          { id: 'agent_banking', label: 'এজেন্ট ব্যাংকিং (শিক্ষার্থী বা অভিভাবকের নামে)' },
                          { id: 'mobile_banking', label: 'মোবাইল ব্যাংকিং (অভিভাবকের NID-তে খোলা)' },
                        ] as const
                      ).map((opt) => {
                        const disabledByOtherGuardian =
                          app.guardianSelection === 'other' && opt.id !== 'school_banking';
                        return (
                          <label
                            key={opt.id}
                            className={`flex items-center gap-2 ${
                              disabledByOtherGuardian ? 'text-slate-400 cursor-not-allowed' : 'cursor-pointer'
                            }`}
                          >
                            <input
                              type="radio"
                              name="hsp-payment-service"
                              disabled={disabledByOtherGuardian}
                              checked={app.payment.serviceType === opt.id}
                              onChange={() => handlePaymentServiceChange(opt.id)}
                            />
                            <span>{opt.label}</span>
                          </label>
                        );
                      })}
                    </div>

                    <div id="field-paymentAccountOwner" className="p-3.5 rounded-xl border border-slate-200 space-y-2">
                      <div className="font-bold text-slate-900">হিসাবধারীর মালিকানা *</div>
                      {(
                        [
                          { id: 'father', label: 'পিতার নামীয় হিসাব' },
                          { id: 'mother', label: 'মাতার নামীয় হিসাব' },
                          { id: 'student', label: 'শিক্ষার্থীর নিজ নামীয় হিসাব' },
                        ] as const
                      ).map((opt) => (
                        <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name="hsp-payment-owner"
                            checked={app.payment.accountOwner === opt.id}
                            onChange={() =>
                              setApp({
                                ...app,
                                payment: { ...app.payment, accountOwner: opt.id },
                              })
                            }
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}

                      {app.payment.serviceType === 'agent_banking' &&
                        app.payment.accountOwner === 'student' && (
                          <div id="field-studentAgentPolicy" className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] space-y-1.5">
                            <div className="font-bold text-amber-950">
                              পৃষ্ঠা ২ বনাম পৃষ্ঠা ৫ সমন্বয় নোট:
                            </div>
                            <div className="text-amber-900">
                              পৃষ্ঠা ৫ (নিয়ম ৩) শিক্ষার্থীর নামে এজেন্ট ব্যাংকিং অনুমোদন করে, কিন্তু পৃষ্ঠা ২-এর মালিকানা ঘরে ‘স্কুল ব্যাংকিং’ লেখা।
                            </div>
                            <select
                              value={app.payment.studentAgentOwnerTickPolicy || 'leave_owner_box_blank'}
                              onChange={(e) =>
                                setApp({
                                  ...app,
                                  payment: {
                                    ...app.payment,
                                    studentAgentOwnerTickPolicy: e.target.value as any,
                                  },
                                })
                              }
                              className="w-full px-2 py-1 rounded border border-amber-300 bg-white text-[11px]"
                            >
                              <option value="leave_owner_box_blank">
                                পৃষ্ঠা ২-এর ‘স্কুল ব্যাংকিং’ মালিকানা ঘর ফাঁকা রাখুন (এজেন্ট ব্যাংকিং ঘরে শিক্ষার্থীর নাম মুদ্রিত হবে)
                              </option>
                              <option value="tick_student_box">
                                অনুমোদিত ব্যাখ্যা অনুযায়ী ‘নিজ নামীয়’ ঘরে টিক দিন
                              </option>
                            </select>
                          </div>
                        )}
                    </div>
                  </div>

                  {/* Active Channel Inputs ONLY */}
                  {(app.payment.serviceType === 'general_banking' ||
                    app.payment.serviceType === 'school_banking') && (
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="field-bankName" className="block font-bold mb-1">ব্যাংকের নাম *</label>
                        <select
                          id="field-bankName"
                          value={app.payment.bankName}
                          onChange={(e) => {
                            const found = banksList.find((b) => (b.nameBn || b.nameEn) === e.target.value);
                            setApp({
                              ...app,
                              payment: {
                                ...app.payment,
                                bankId: found?.id,
                                bankName: e.target.value,
                              },
                            });
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                        >
                          <option value="">ব্যাংক নির্বাচন করুন</option>
                          {banksList.map((b) => (
                            <option key={b.id} value={b.nameBn || b.nameEn}>
                              {b.nameBn || b.nameEn}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="field-branchName" className="block font-bold mb-1">শাখার নাম *</label>
                        {(() => {
                          const branches = getBranchesForMasterBank(
                            app.payment.bankId || app.payment.bankName,
                            masterData.bankPayments,
                            masterBanks
                          );
                          return (
                            <>
                              <input
                                id="field-branchName"
                                type="text"
                                list="hsp-bank-branches-list"
                                value={app.payment.branchName}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const matchedBranch = branches.find(
                                    (br) => br.nameBn === val || br.nameEn === val
                                  );
                                  setApp({
                                    ...app,
                                    payment: {
                                      ...app.payment,
                                      branchName: val,
                                      routingNumber: matchedBranch?.routingNumber || app.payment.routingNumber,
                                    },
                                  });
                                }}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                              />
                              {branches.length > 0 && (
                                <datalist id="hsp-bank-branches-list">
                                  {branches.map((br) => (
                                    <option key={br.id} value={br.nameBn || br.nameEn}>
                                      {br.routingNumber ? `${br.nameEn} (${br.routingNumber})` : br.nameEn}
                                    </option>
                                  ))}
                                </datalist>
                              )}
                            </>
                          );
                        })()}
                      </div>
                      <div>
                        <label htmlFor="field-accountHolderName" className="block font-bold mb-1">একাউন্টধারীর নাম *</label>
                        <input
                          id="field-accountHolderName"
                          type="text"
                          value={app.payment.accountHolderName}
                          onChange={(e) =>
                            setApp({
                              ...app,
                              payment: { ...app.payment, accountHolderName: e.target.value },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white uppercase"
                        />
                      </div>
                      <div>
                        <label htmlFor="field-accountNumber" className="block font-bold mb-1">
                          ব্যাংক একাউন্ট নম্বর (১৩–১৭ সংখ্যা, শুরুর শূন্যসহ) *
                        </label>
                        <input
                          id="field-accountNumber"
                          type="text"
                          maxLength={17}
                          value={app.payment.accountNumber}
                          onChange={(e) =>
                            setApp({
                              ...app,
                              payment: {
                                ...app.payment,
                                accountNumber: normalizeDigitsPreserveLeadingZeros(e.target.value),
                              },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {app.payment.serviceType === 'agent_banking' && (
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="field-agentBankName" className="block font-bold mb-1">ব্যাংকের নাম *</label>
                        <select
                          id="field-agentBankName"
                          value={app.payment.agentBankName}
                          onChange={(e) => {
                            const found = banksList.find((b) => (b.nameBn || b.nameEn) === e.target.value);
                            setApp({
                              ...app,
                              payment: {
                                ...app.payment,
                                agentBankId: found?.id,
                                agentBankName: e.target.value,
                              },
                            });
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                        >
                          <option value="">ব্যাংক নির্বাচন করুন</option>
                          {banksList.map((b) => (
                            <option key={b.id} value={b.nameBn || b.nameEn}>
                              {b.nameBn || b.nameEn}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="field-agentBranchName" className="block font-bold mb-1">
                          শাখার নাম (স্ব স্ব ব্যাংকের এজেন্ট ব্যাংকিং) *
                        </label>
                        {(() => {
                          const agentBranches = getBranchesForMasterBank(
                            app.payment.agentBankId || app.payment.agentBankName,
                            masterData.bankPayments,
                            masterBanks
                          );
                          return (
                            <>
                              <input
                                id="field-agentBranchName"
                                type="text"
                                list="hsp-agent-bank-branches-list"
                                value={app.payment.agentBranchName}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const matchedBranch = agentBranches.find(
                                    (br) => br.nameBn === val || br.nameEn === val
                                  );
                                  setApp({
                                    ...app,
                                    payment: {
                                      ...app.payment,
                                      agentBranchName: val,
                                      routingNumber: matchedBranch?.routingNumber || app.payment.routingNumber,
                                    },
                                  });
                                }}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                              />
                              {agentBranches.length > 0 && (
                                <datalist id="hsp-agent-bank-branches-list">
                                  {agentBranches.map((br) => (
                                    <option key={br.id} value={br.nameBn || br.nameEn}>
                                      {br.routingNumber ? `${br.nameEn} (${br.routingNumber})` : br.nameEn}
                                    </option>
                                  ))}
                                </datalist>
                              )}
                            </>
                          );
                        })()}
                      </div>
                      <div>
                        <label htmlFor="field-agentAccountHolderName" className="block font-bold mb-1">একাউন্টধারীর নাম *</label>
                        <input
                          id="field-agentAccountHolderName"
                          type="text"
                          value={app.payment.agentAccountHolderName}
                          onChange={(e) =>
                            setApp({
                              ...app,
                              payment: { ...app.payment, agentAccountHolderName: e.target.value },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white uppercase"
                        />
                      </div>
                      <div>
                        <label htmlFor="field-agentAccountNumber" className="block font-bold mb-1">
                          এজেন্ট ব্যাংকিং একাউন্ট নম্বর (১৩–১৭ সংখ্যা) *
                        </label>
                        <input
                          id="field-agentAccountNumber"
                          type="text"
                          maxLength={17}
                          value={app.payment.agentAccountNumber}
                          onChange={(e) =>
                            setApp({
                              ...app,
                              payment: {
                                ...app.payment,
                                agentAccountNumber: normalizeDigitsPreserveLeadingZeros(e.target.value),
                              },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {app.payment.serviceType === 'mobile_banking' && (
                    <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label htmlFor="field-mfsProvider" className="block font-bold mb-1">মোবাইল ব্যাংকিং এর নাম *</label>
                          <select
                            id="field-mfsProvider"
                            value={app.payment.mfsProvider}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                payment: {
                                  ...app.payment,
                                  mfsProvider: e.target.value as HspMfsProviderValue,
                                },
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                          >
                            <option value="">নির্বাচন করুন</option>
                            {mfsProvidersList.map((p) => (
                              <option key={p.id} value={p.value}>
                                {p.shortLabelBn}
                              </option>
                            ))}
                          </select>
                          {mfsProvidersList.length === 0 && (
                            <p className="mt-1 text-[11px] text-amber-700">
                              মাস্টার ডাটায় (ব্যাংক ও পেমেন্ট) কোনো MFS যুক্ত নেই।
                            </p>
                          )}
                        </div>
                        <div>
                          <label htmlFor="field-mfsAccountNumber" className="block font-bold mb-1">
                            মোবাইল ব্যাংকিং একাউন্ট নম্বর (১১ সংখ্যা) *
                          </label>
                          <input
                            id="field-mfsAccountNumber"
                            type="text"
                            maxLength={11}
                            placeholder="০১XXXXXXXXX (যাচাই করে লিখুন)"
                            value={app.payment.mfsAccountNumber}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                payment: {
                                  ...app.payment,
                                  mfsAccountNumber: normalizeDigitsPreserveLeadingZeros(e.target.value),
                                  // Changing number resets ownership verification!
                                  mfsOwnershipVerified: false,
                                },
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono"
                          />
                        </div>
                        <div>
                          <label htmlFor="field-mfsAccountHolderName" className="block font-bold mb-1">একাউন্টধারীর নাম *</label>
                          <input
                            id="field-mfsAccountHolderName"
                            type="text"
                            value={app.payment.mfsAccountHolderName}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                payment: { ...app.payment, mfsAccountHolderName: e.target.value },
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white uppercase"
                          />
                        </div>
                      </div>

                      <div id="field-mfsOwnershipVerified" className="bg-white p-3 rounded-lg border border-emerald-200 space-y-2">
                        <div className="font-bold text-slate-800">
                          মালিকানা ও এনআইডি যাচাই (শুধু ১১ অঙ্কের নম্বর হলেই যাচাই সম্পূর্ণ নয়):
                        </div>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={app.payment.simRegisteredWithGuardianNid}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                payment: {
                                  ...app.payment,
                                  simRegisteredWithGuardianNid: e.target.checked,
                                },
                              })
                            }
                          />
                          <span>সংশ্লিষ্ট সিম নির্বাচিত পিতা/মাতার এনআইডি দিয়ে নিবন্ধিত</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={app.payment.mfsOpenedWithGuardianNid}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                payment: {
                                  ...app.payment,
                                  mfsOpenedWithGuardianNid: e.target.checked,
                                },
                              })
                            }
                          />
                          <span>মোবাইল ব্যাংকিং হিসাবটি একই পিতা/মাতার এনআইডি দিয়ে খোলা</span>
                        </label>
                        <label className="flex items-center gap-2 font-bold text-emerald-900 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={app.payment.mfsOwnershipVerified}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                payment: {
                                  ...app.payment,
                                  mfsOwnershipVerified: e.target.checked,
                                  mfsOwnershipVerifiedAt: e.target.checked
                                    ? new Date().toISOString()
                                    : undefined,
                                  mfsOwnershipVerifiedBy: e.target.checked
                                    ? currentUser?.nameBn || currentUser?.name
                                    : undefined,
                                },
                              })
                            }
                          />
                          <span>একাউন্টধারীর নাম ও এনআইডি মালিকানা প্রত্যক্ষভাবে যাচাই করা হয়েছে</span>
                        </label>
                      </div>
                    </div>
                  )}
                </fieldset>
              )}

              {/* SUBTAB C: Permanent & Present Addresses */}
              {fillTab === 'address' && (
                <fieldset disabled={isReadOnlyFinalized} className="space-y-5 text-xs">
                  {/* Permanent Address */}
                  <div id="section-address-permanent" className="p-4 rounded-xl border border-slate-200 space-y-3">
                    <div className="font-bold text-slate-900">শিক্ষার্থীর স্থায়ী ঠিকানা *</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-semibold mb-1">বিভাগ *</label>
                        <select
                          value={app.permanentAddress.divisionId || ''}
                          onChange={(e) => {
                            const d = divisions.find((x) => x.id === e.target.value);
                            const nextPerm = {
                              ...app.permanentAddress,
                              divisionId: d?.id,
                              divisionBn: d ? d.nameBn || d.name : '',
                              districtId: undefined,
                              districtBn: '',
                              upazilaId: undefined,
                              upazilaBn: '',
                              unionId: undefined,
                              unionOrPourashavaBn: '',
                            };
                            setApp({
                              ...app,
                              permanentAddress: nextPerm,
                              presentAddress: app.presentAddressSameAsPermanent ? nextPerm : app.presentAddress,
                            });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                        >
                          <option value="">{app.permanentAddress.divisionBn || 'বিভাগ নির্বাচন'}</option>
                          {divisions.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.nameBn || d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">জেলা *</label>
                        <select
                          value={app.permanentAddress.districtId || ''}
                          onChange={(e) => {
                            const list = getDistrictsFor(app.permanentAddress.divisionId);
                            const dist = list.find((x) => x.id === e.target.value);
                            const nextPerm = {
                              ...app.permanentAddress,
                              districtId: dist?.id,
                              districtBn: dist ? dist.nameBn || dist.name : '',
                              upazilaId: undefined,
                              upazilaBn: '',
                              unionId: undefined,
                              unionOrPourashavaBn: '',
                            };
                            setApp({
                              ...app,
                              permanentAddress: nextPerm,
                              presentAddress: app.presentAddressSameAsPermanent ? nextPerm : app.presentAddress,
                            });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                        >
                          <option value="">{app.permanentAddress.districtBn || 'জেলা নির্বাচন'}</option>
                          {getDistrictsFor(app.permanentAddress.divisionId).map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.nameBn || d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">উপজেলা/থানা *</label>
                        <select
                          value={app.permanentAddress.upazilaId || ''}
                          onChange={(e) => {
                            const list = getUpazilasFor(app.permanentAddress.districtId);
                            const upz = list.find((x) => x.id === e.target.value);
                            const nextPerm = {
                              ...app.permanentAddress,
                              upazilaId: upz?.id,
                              upazilaBn: upz ? upz.nameBn || upz.name : '',
                              unionId: undefined,
                              unionOrPourashavaBn: '',
                            };
                            setApp({
                              ...app,
                              permanentAddress: nextPerm,
                              presentAddress: app.presentAddressSameAsPermanent ? nextPerm : app.presentAddress,
                            });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                        >
                          <option value="">{app.permanentAddress.upazilaBn || 'উপজেলা নির্বাচন'}</option>
                          {getUpazilasFor(app.permanentAddress.districtId).map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.nameBn || u.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">ইউনিয়ন/পৌরসভা/সিটি কর্পোরেশন</label>
                        <input
                          type="text"
                          list="hsp-perm-unions"
                          value={app.permanentAddress.unionOrPourashavaBn}
                          onChange={(e) => {
                            const nextPerm = {
                              ...app.permanentAddress,
                              unionOrPourashavaBn: e.target.value,
                            };
                            setApp({
                              ...app,
                              permanentAddress: nextPerm,
                              presentAddress: app.presentAddressSameAsPermanent ? nextPerm : app.presentAddress,
                            });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                        />
                        <datalist id="hsp-perm-unions">
                          {getUnionsFor(app.permanentAddress.upazilaId).map((u) => (
                            <option key={u.id} value={u.nameBn || u.name} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">ওয়ার্ড নং</label>
                        <input
                          type="text"
                          value={app.permanentAddress.wardNo}
                          onChange={(e) => {
                            const nextPerm = { ...app.permanentAddress, wardNo: e.target.value };
                            setApp({
                              ...app,
                              permanentAddress: nextPerm,
                              presentAddress: app.presentAddressSameAsPermanent ? nextPerm : app.presentAddress,
                            });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">গ্রাম/বাসার নম্বর *</label>
                        <input
                          type="text"
                          value={app.permanentAddress.villageOrHouseBn}
                          onChange={(e) => {
                            const nextPerm = { ...app.permanentAddress, villageOrHouseBn: e.target.value };
                            setApp({
                              ...app,
                              permanentAddress: nextPerm,
                              presentAddress: app.presentAddressSameAsPermanent ? nextPerm : app.presentAddress,
                            });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Present Address */}
                  <div id="section-address-present" className="p-4 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">শিক্ষার্থীর বর্তমান ঠিকানা *</span>
                      <label className="flex items-center gap-1.5 font-semibold text-emerald-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={app.presentAddressSameAsPermanent}
                          onChange={(e) =>
                            setApp({
                              ...app,
                              presentAddressSameAsPermanent: e.target.checked,
                              presentAddress: e.target.checked
                                ? { ...app.permanentAddress }
                                : app.presentAddress,
                            })
                          }
                        />
                        <span>স্থায়ী ঠিকানার সাথে একই</span>
                      </label>
                    </div>

                    {!app.presentAddressSameAsPermanent && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block font-semibold mb-1">বিভাগ *</label>
                          <input
                            type="text"
                            value={app.presentAddress.divisionBn}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                presentAddress: { ...app.presentAddress, divisionBn: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold mb-1">জেলা *</label>
                          <input
                            type="text"
                            value={app.presentAddress.districtBn}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                presentAddress: { ...app.presentAddress, districtBn: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold mb-1">উপজেলা/থানা *</label>
                          <input
                            type="text"
                            value={app.presentAddress.upazilaBn}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                presentAddress: { ...app.presentAddress, upazilaBn: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold mb-1">ইউনিয়ন/পৌরসভা/সিটি কর্পোরেশন</label>
                          <input
                            type="text"
                            value={app.presentAddress.unionOrPourashavaBn}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                presentAddress: {
                                  ...app.presentAddress,
                                  unionOrPourashavaBn: e.target.value,
                                },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold mb-1">ওয়ার্ড নং</label>
                          <input
                            type="text"
                            value={app.presentAddress.wardNo}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                presentAddress: { ...app.presentAddress, wardNo: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold mb-1">গ্রাম/বাসার নম্বর *</label>
                          <input
                            type="text"
                            value={app.presentAddress.villageOrHouseBn}
                            onChange={(e) =>
                              setApp({
                                ...app,
                                presentAddress: {
                                  ...app.presentAddress,
                                  villageOrHouseBn: e.target.value,
                                },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </fieldset>
              )}

              {/* SUBTAB D: All 30 Family Financial Questions & Conditional Proofs */}
              {fillTab === 'family_evidence' && (
                <div className="space-y-4 text-xs">
                  {!isReadOnlyFinalized && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-800">এক ক্লিকে দ্রুত পূরণ:</span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextAnswers = buildHspFamilyContextPreset('rural', {
                              guardianSelection: app.guardianSelection,
                              guardianOccupation: app.selectedGuardian.occupation,
                              templateVersion: formDef.version,
                              existing: app.familyAnswers,
                              onlyEmpty: presetOnlyEmpty,
                            });
                            setApp({ ...app, familyAnswers: nextAnswers });
                            toast.success('গ্রামীণ প্রেক্ষাপট অনুযায়ী প্রশ্নমালা পূরণ হয়েছে — প্রয়োজন অনুযায়ী সংশোধন করুন।');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                        >
                          গ্রামীণ প্রেক্ষাপট
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const nextAnswers = buildHspFamilyContextPreset('urban', {
                              guardianSelection: app.guardianSelection,
                              guardianOccupation: app.selectedGuardian.occupation,
                              templateVersion: formDef.version,
                              existing: app.familyAnswers,
                              onlyEmpty: presetOnlyEmpty,
                            });
                            setApp({ ...app, familyAnswers: nextAnswers });
                            toast.success('শহর/পৌরসভা প্রেক্ষাপট অনুযায়ী প্রশ্নমালা পূরণ হয়েছে — প্রয়োজন অনুযায়ী সংশোধন করুন।');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold cursor-pointer"
                        >
                          শহর/পৌরসভা প্রেক্ষাপট
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const cleared: Record<string, any> = {};
                            formDef.questions.forEach((q) => {
                              cleared[q.key] = q.answerType === 'multi_exclusive_none' ? [] : null;
                            });
                            cleared.q17_actualFamilyMembers = null;
                            cleared.q19_ethnicGroupName = '';
                            setApp({ ...app, familyAnswers: cleared });
                            toast.success('সকল প্রশ্নের উত্তর পরিষ্কার করা হয়েছে।');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          সব উত্তর মুছুন
                        </button>
                      </div>

                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={presetOnlyEmpty}
                          onChange={(e) => setPresetOnlyEmpty(e.target.checked)}
                          className="rounded border-slate-400 text-emerald-700 cursor-pointer"
                        />
                        <span>শুধু ফাঁকা প্রশ্ন পূরণ করুন</span>
                      </label>
                    </div>
                  )}

                  <fieldset disabled={isReadOnlyFinalized} className="space-y-3">
                    {formDef.questions.map((q) => {
                      const val = app.familyAnswers[q.key];

                      return (
                        <div
                          key={q.key}
                          id={`field-${q.key}`}
                          className="p-3 rounded-xl border border-slate-200 bg-white space-y-2"
                        >
                          <div className="font-bold text-slate-900">
                            {q.numberBn}। {q.questionBn}
                          </div>
                          {q.helperNoteBn && (
                            <div className="text-[11px] text-slate-500">{q.helperNoteBn}</div>
                          )}

                          {/* Multi-select with exclusive 'none' (Q23 & Q28) */}
                          {q.answerType === 'multi_exclusive_none' ? (
                            <div className="flex flex-wrap gap-2">
                              {q.options.map((opt) => {
                                const selected = Array.isArray(val) && val.includes(opt.value);
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => {
                                      const nextArr = toggleMultiSelectWithExclusiveNone(
                                        val,
                                        opt.value,
                                        Boolean(opt.isExclusiveNone)
                                      );
                                      setApp({
                                        ...app,
                                        familyAnswers: { ...app.familyAnswers, [q.key]: nextArr },
                                      });
                                    }}
                                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                                      selected
                                        ? 'bg-emerald-700 text-white border-emerald-700'
                                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                                    }`}
                                  >
                                    {opt.labelBn}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            /* Single choice / Boolean (preserving null vs 'no'!) */
                            <div className="flex flex-wrap items-center gap-2">
                              {q.options.map((opt) => {
                                const selected = val === opt.value;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => {
                                      const nextFamily = {
                                        ...app.familyAnswers,
                                        [q.key]: selected ? null : opt.value,
                                      };
                                      // If Q17 standard option chosen, sync actual count cleanly
                                      if (q.number === 17 && !selected) {
                                        nextFamily.q17_actualFamilyMembers = Number(opt.value);
                                      }
                                      setApp({ ...app, familyAnswers: nextFamily });
                                    }}
                                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                                      selected
                                        ? 'bg-emerald-700 text-white border-emerald-700'
                                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                                    }`}
                                  >
                                    {opt.labelBn}
                                  </button>
                                );
                              })}

                              {/* Q17 Out-of-Range Actual Member Count Input */}
                              {q.allowOutOfRangeActualValue && (
                                <div className="flex items-center gap-1.5 ml-2">
                                  <span className="text-[11px] text-slate-600">অন্য সংখ্যা (যেমন ২ বা ৭):</span>
                                  <input
                                    type="number"
                                    min={1}
                                    max={30}
                                    value={app.familyAnswers.q17_actualFamilyMembers ?? ''}
                                    onChange={(e) => {
                                      const num = e.target.value ? parseInt(e.target.value, 10) : null;
                                      const inRange =
                                        num !== null && [3, 4, 5, 6].includes(num);
                                      setApp({
                                        ...app,
                                        familyAnswers: {
                                          ...app.familyAnswers,
                                          q17_actualFamilyMembers: num,
                                          q17_familyMembers: inRange ? (String(num) as any) : null,
                                        },
                                      });
                                    }}
                                    className="w-16 px-2 py-1 rounded-lg border border-slate-300 text-center"
                                  />
                                </div>
                              )}
                            </div>
                          )}

                          {/* Q19 Ethnic group name input when 'yes' */}
                          {q.detailFieldWhen && val === q.detailFieldWhen.answerEquals && (
                            <div className="pt-1 max-w-sm">
                              <label
                                htmlFor={`field-${q.detailFieldWhen.detailKey}`}
                                className="block text-[11px] font-bold text-slate-700 mb-1"
                              >
                                {q.detailFieldWhen.detailLabelBn} *
                              </label>
                              <input
                                id={`field-${q.detailFieldWhen.detailKey}`}
                                type="text"
                                value={app.familyAnswers[q.detailFieldWhen.detailKey] || ''}
                                onChange={(e) =>
                                  setApp({
                                    ...app,
                                    familyAnswers: {
                                      ...app.familyAnswers,
                                      [q.detailFieldWhen!.detailKey]: e.target.value,
                                    },
                                  })
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </fieldset>

                  {/* Conditional Proof Documents Section */}
                  {requiredEvidences.length > 0 && (
                    <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/50 space-y-3">
                      <div className="font-bold text-amber-950 flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-amber-700" />
                        <span>প্রযোজ্য শর্তসাপেক্ষ প্রমাণপত্র সংযুক্তি</span>
                      </div>

                      {requiredEvidences.map((req) => {
                        const attached = evidences.filter((e) => e.evidenceType === req.evidenceType);
                        return (
                          <div
                            key={req.evidenceType}
                            id={req.fieldId}
                            className="bg-white p-3 rounded-lg border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div>
                              <div className="font-bold text-slate-900">{req.labelBn}</div>
                              <div className="text-[11px] text-slate-500">{req.reasonBn}</div>
                              {attached.length > 0 && (
                                <div className="mt-1 space-y-1">
                                  {attached.map((a) => (
                                    <div
                                      key={a.id}
                                      className="inline-flex items-center gap-1.5 text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded mr-1.5"
                                    >
                                      <CheckCircle2 className="w-3 h-3" />
                                      <span>{a.fileName}</span>
                                      {!isReadOnlyFinalized && (
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveEvidence(a.id)}
                                          className="text-rose-600 hover:text-rose-800 cursor-pointer"
                                          title="অপসারণ"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {req.evidenceType === 'parent_nid_unavailable_cert' && (
                                <button
                                  type="button"
                                  onClick={() => setIsNidCertModalOpen(true)}
                                  className="px-3 py-1.5 rounded-lg border border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                >
                                  <FileDown className="w-3.5 h-3.5" />
                                  <span>প্যাডে প্রত্যয়নপত্র তৈরি</span>
                                </button>
                              )}
                              {!isReadOnlyFinalized && (
                                <label className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                                  {uploadingEvidenceType === req.evidenceType ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Upload className="w-3.5 h-3.5" />
                                  )}
                                  <span>ফাইল সংযুক্ত করুন</span>
                                  <input
                                    type="file"
                                    accept="image/*,.pdf"
                                    className="hidden"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      handleUploadEvidence(req.evidenceType, req.labelBn, file);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ============ STEP 4: আবেদন প্রিন্ট (৫ পৃষ্ঠা) ============ */}
          {step === 'print' && app && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 p-3 rounded-xl text-xs print:hidden">
                <div className="text-slate-700">
                  <span className="font-bold">মুদ্রণ সংস্করণ:</span>{' '}
                  {app.finalizedSnapshot?.templateVersion || app.templateVersion} •{' '}
                  {app.committeeReview.decision === 'pending'
                    ? 'কমিটির সিদ্ধান্তের আগে প্রিন্ট করা হচ্ছে (পৃষ্ঠা ৪-এর দুটি সিদ্ধান্তের ঘর ফাঁকা থাকবে)'
                    : 'কমিটির অনুমোদিত সিদ্ধান্তসহ মুদ্রিত হবে'}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>প্রিন্ট</span>
                  </button>
                  <button
                    type="button"
                    disabled={isDownloadingPdf}
                    onClick={handleDownloadFivePagePdf}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isDownloadingPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileDown className="w-3.5 h-3.5" />
                    )}
                    <span>৫ পৃষ্ঠা পিডিএফ</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto pb-4">
                <HspStipendFormDocument
                  application={app}
                  student={selectedStudent}
                  institution={institution}
                />
              </div>
            </div>
          )}

          {/* ============ STEP 5: কমিটির সিদ্ধান্ত ============ */}
          {step === 'committee' && app && (
            <div className="space-y-5 text-xs">
              {!canDecideCommittee ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    যাচাই-বাছাই কমিটির সিদ্ধান্ত প্রদানের অনুমতি (scholarships:committee_decide) আপনার অ্যাকাউন্টে নেই। শুধুমাত্র প্রতিষ্ঠান প্রধান/অনুমোদিত অ্যাডমিন এই সিদ্ধান্ত দিতে পারবেন।
                  </span>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-slate-200 space-y-4">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    <span>প্রাতিষ্ঠানিক আবেদনপত্র যাচাই-বাছাই কমিটির সিদ্ধান্ত</span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                    {/* 1. President — Head of Institution (HR -> Institution Settings) */}
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                      <div className="text-[11px] font-bold text-slate-600">
                        সভাপতি (প্রতিষ্ঠান প্রধান)
                      </div>
                      <div className="font-bold text-slate-900">
                        {resolvedHeadTeacher.nameBn || app.committeeReview.presidentNameBn || '—'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {resolvedHeadTeacher.designationBn} • উৎস: মানবসম্পদ ও প্রতিষ্ঠান সেটিংস
                      </div>
                    </div>

                    {/* 2. Member — Guardian / Teacher Representative (Committee Management) */}
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                      <label
                        htmlFor="hsp-committee-member-select"
                        className="block text-[11px] font-bold text-slate-600"
                      >
                        সদস্য (অভিভাবক/শিক্ষক প্রতিনিধি)
                      </label>
                      {eligibleCommitteeMembers.length > 0 ? (
                        <>
                          <select
                            id="hsp-committee-member-select"
                            value={committeeMemberRefId}
                            onChange={(e) => {
                              const picked = eligibleCommitteeMembers.find(
                                (m) => m.id === e.target.value
                              );
                              setCommitteeMemberRefId(picked?.id || '');
                              setCommitteeMemberName(picked?.nameBn || '');
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-900"
                          >
                            <option value="">-- সক্রিয় প্রতিনিধি নির্বাচন করুন --</option>
                            {eligibleCommitteeMembers.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.nameBn} ({m.roleLabelBn})
                              </option>
                            ))}
                          </select>
                          {committeeMemberRefId && (() => {
                            const activeRep = eligibleCommitteeMembers.find(
                              (m) => m.id === committeeMemberRefId
                            );
                            return activeRep ? (
                              <div className="text-[10px] text-slate-500">
                                {activeRep.committeeTitleBn} • {activeRep.roleLabelBn}
                              </div>
                            ) : null;
                          })()}
                        </>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 leading-snug">
                            কমিটি ব্যবস্থাপনায় কোনো সক্রিয় অভিভাবক বা শিক্ষক প্রতিনিধি পাওয়া যায়নি।
                          </div>
                          {canNavigateToCommittee && (
                            <button
                              type="button"
                              onClick={() => handleNavigateWithDraftPreservation('/committee')}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:text-indigo-900 cursor-pointer"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>কমিটি ব্যবস্থাপনায় যান</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* 3. Member Secretary — Class Teacher (Strictly from HR -> Teacher Allocation) */}
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-600">
                        সদস্য সচিব (শ্রেণি শিক্ষক)
                      </div>
                      {classTeacherResolution?.status === 'resolved' ? (
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900">
                            {classTeacherResolution.teacher?.nameBn ||
                              classTeacherResolution.teacher?.name ||
                              classTeacherResolution.assignment?.teacherNameBn ||
                              classTeacherResolution.assignment?.teacherName}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {classTeacherResolution.teacher?.designationBn ||
                              classTeacherResolution.teacher?.designation ||
                              classTeacherResolution.assignment?.teacherDesignation ||
                              'শ্রেণি শিক্ষক'}
                          </div>
                          <div className="text-[10px] text-emerald-700 font-medium">
                            শিক্ষক বণ্টন থেকে স্বয়ংক্রিয়ভাবে যুক্ত (
                            {classTeacherResolution.assignment?.classNameBn ||
                              classTeacherResolution.assignment?.className}
                            {classTeacherResolution.assignment?.sectionNameBn ||
                            classTeacherResolution.assignment?.sectionName
                              ? ` • ${
                                  classTeacherResolution.assignment?.sectionNameBn ||
                                  classTeacherResolution.assignment?.sectionName
                                }`
                              : ''}
                            )
                          </div>
                        </div>
                      ) : classTeacherResolution?.status === 'conflict' ? (
                        <div className="space-y-1.5">
                          <div className="text-[11px] text-rose-800 bg-rose-50 border border-rose-200 rounded-md px-2.5 py-1.5 leading-snug">
                            <div className="font-bold">একাধিক শ্রেণি শিক্ষক নির্ধারিত (বিরোধ):</div>
                            <ul className="list-disc pl-4 mt-0.5 space-y-0.5">
                              {(classTeacherResolution.conflictingAssignments || []).map((c) => (
                                <li key={c.assignment.id}>
                                  {c.teacher?.nameBn ||
                                    c.assignment.teacherNameBn ||
                                    c.assignment.teacherName}
                                </li>
                              ))}
                            </ul>
                          </div>
                          {canNavigateToHr && (
                            <button
                              type="button"
                              onClick={() =>
                                handleNavigateWithDraftPreservation('/hr?tab=allocation&returnTo=hsp')
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:text-rose-900 cursor-pointer"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>শিক্ষক বণ্টন থেকে বিরোধ নিষ্পত্তি করুন</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 leading-snug">
                            {MISSING_CLASS_TEACHER_MESSAGE_BN}
                          </div>
                          {canNavigateToHr && (
                            <button
                              type="button"
                              onClick={() =>
                                handleNavigateWithDraftPreservation('/hr?tab=allocation&returnTo=hsp')
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:text-indigo-900 cursor-pointer"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>শিক্ষক বণ্টনে যান</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    <div className="font-bold text-slate-800">কমিটির সুপারিশ:</div>
                    <div className="flex flex-wrap gap-4">
                      <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                        <input
                          type="radio"
                          name="hsp-comm-decision"
                          checked={committeeDecisionChoice === 'pending'}
                          onChange={() => setCommitteeDecisionChoice('pending')}
                        />
                        <span>অমীমাংসিত (পৃষ্ঠা ৪-এ দুটি ঘর ফাঁকা)</span>
                      </label>
                      <label className="flex items-center gap-1.5 font-bold text-emerald-800 cursor-pointer">
                        <input
                          type="radio"
                          name="hsp-comm-decision"
                          checked={committeeDecisionChoice === 'recommended'}
                          onChange={() => setCommitteeDecisionChoice('recommended')}
                        />
                        <span>ক) HSP-MIS এ এন্ট্রির জন্য সুপারিশ যোগ্য</span>
                      </label>
                      <label className="flex items-center gap-1.5 font-bold text-rose-800 cursor-pointer">
                        <input
                          type="radio"
                          name="hsp-comm-decision"
                          checked={committeeDecisionChoice === 'not_recommended'}
                          onChange={() => setCommitteeDecisionChoice('not_recommended')}
                        />
                        <span>খ) HSP-MIS এ এন্ট্রির জন্য সুপারিশের অযোগ্য</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">মন্তব্য / যাচাই নোট</label>
                    <textarea
                      rows={2}
                      value={committeeRemarks}
                      onChange={(e) => setCommitteeRemarks(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={handleSaveCommitteeDecision}
                      className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
                    >
                      কমিটির সিদ্ধান্ত সংরক্ষণ
                    </button>
                  </div>
                </div>
              )}

              {/* Separate Manual HSP-MIS Portal Status Tracking */}
              {canDecideCommittee && (
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="font-bold text-slate-800">
                    সরকারি HSP-MIS পোর্টাল স্ট্যাটাস (ঐচ্ছিক ম্যানুয়াল ট্র্যাকিং)
                  </div>
                  <p className="text-[11px] text-slate-500">
                    স্থানীয়ভাবে আবেদন সংরক্ষণ বা সুপারিশ করলেই সরকারি HSP-MIS-এ স্বয়ংক্রিয়ভাবে এন্ট্রি বা অনুমোদিত হয় না। পোর্টালে কাজ শেষে নিজে আপডেট করুন।
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(
                      [
                        { id: 'not_submitted', label: 'পোর্টালে এন্ট্রি হয়নি' },
                        { id: 'manually_marked_entered', label: 'HSP-MIS-এ এন্ট্রি করা হয়েছে' },
                        { id: 'manually_marked_approved', label: 'PMEAT কর্তৃক চূড়ান্ত অনুমোদিত' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleUpdatePortalStatus(st.id)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                          app.hspMisSyncStatus === st.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Decision Audit History */}
              {app.committeeReview.decisionHistory &&
                app.committeeReview.decisionHistory.length > 0 && (
                  <div className="p-4 rounded-xl border border-slate-200 space-y-2">
                    <div className="font-bold text-slate-800">সিদ্ধান্ত পরিবর্তনের ইতিহাস</div>
                    <div className="divide-y divide-slate-100">
                      {app.committeeReview.decisionHistory.map((h) => (
                        <div key={h.id} className="py-2 flex flex-wrap justify-between gap-2 text-[11px]">
                          <div>
                            <span className="font-bold text-slate-900">{h.decidedByName}</span> ({h.decidedByRole}) →{' '}
                            <span className="font-bold">
                              {h.decision === 'recommended'
                                ? 'সুপারিশযোগ্য'
                                : h.decision === 'not_recommended'
                                ? 'সুপারিশের অযোগ্য'
                                : 'অমীমাংসিত'}
                            </span>
                            {h.remarks ? ` — ${h.remarks}` : ''}
                          </div>
                          <div className="text-slate-500 font-mono">
                            {new Date(h.decidedAt).toLocaleString('bn-BD')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          )}
        </div>

        {/* Clean Context-Sensitive Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0 print:hidden">
          <div className="text-[11px] text-slate-500">
            {app
              ? `সংস্করণ: ${app.templateVersion} • রিভিশন ${toBengaliDigitsPreserveLeadingZeros(app.revision)}`
              : 'শিক্ষার্থী নির্বাচন করে শুরু করুন'}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
            >
              বন্ধ করুন
            </button>

            {app && !isReadOnlyFinalized && (step === 'review' || step === 'fill') && (
              <>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSaveDraft}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>খসড়া সংরক্ষণ</span>
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleFinalize}
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>চূড়ান্ত আবেদন তৈরি</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {app && (
        <HspParentNidCertificateModal
          isOpen={isNidCertModalOpen}
          onClose={() => setIsNidCertModalOpen(false)}
          application={app}
          institution={institution}
          staff={staff}
          isAlreadyAttached={isNidCertAttached}
          canAttachToApplication={!isReadOnlyFinalized}
          onAttachGeneratedPdf={async (file) => {
            await handleUploadEvidence(
              'parent_nid_unavailable_cert',
              'পিতা/মাতার এনআইডি না থাকার প্রাতিষ্ঠানিক প্রত্যয়নপত্র',
              file
            );
          }}
        />
      )}
    </div>
  );
};
