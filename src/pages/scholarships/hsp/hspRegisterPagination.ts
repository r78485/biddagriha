import {
  AcademicClass,
  AcademicSection,
  ClassTeacherAssignment,
  Institution,
  ManagingCommitteeInfo,
  MasterLookupItem,
  StaffMember,
  Student,
  SubCommittee,
} from '../../../types';
import { getMfsProviderLabelBn } from './hspFormDefinition';
import { HspStipendApplication } from './hspTypes';
import {
  HspEligibleCommitteeMember,
  resolveClassTeacherForStudent,
  resolveEligibleCommitteeRepresentatives,
} from './hspDataResolver';
import {
  maskSensitiveIdentifier,
  normalizeDigitsPreserveLeadingZeros,
  toBengaliDigitsPreserveLeadingZeros,
} from './hspValidation';

/**
 * Exact A4 Landscape dimensions at 96 DPI (297mm x 210mm) with printer-friendly margins.
 * Strictly packs 5 records per page inside each applicable committee group.
 */
export const HSP_REGISTER_ROWS_PER_PAGE = 5;

export const HSP_REGISTER_PAGE_METRICS = {
  pageWidthPx: 1123,
  pageHeightPx: 794,
  marginTopPx: 20,
  marginBottomPx: 18,
  marginLeftPx: 28,
  marginRightPx: 28,
  defaultHeaderHeightPx: 128,
  defaultTableHeaderHeightPx: 54,
  defaultSignatureBlockHeightPx: 86,
  defaultFooterHeightPx: 0,
  safetyBufferPx: 8,
  minRowHeightPx: 84,
  targetRowHeightPx: 90,
  lineHeightPx: 16.5,
  cellVerticalPaddingPx: 10,
} as const;

/**
 * Exact column pixel widths inside the 1067px printable table width (sum = 1067px).
 * Kept in sync with HspStipendRegisterDocument colgroup.
 */
export const HSP_REGISTER_COLUMN_WIDTHS_PX = {
  serial: 36,
  student: 176,
  classRollBoard: 120,
  birthDobGender: 136,
  parentsNid: 172,
  guardianInfo: 164,
  payment: 175,
  status: 88,
} as const;

export interface HspRegisterSignatory {
  roleKey: 'class_teacher' | 'committee_member' | 'president';
  roleHeadingBn: string;
  nameBn: string;
  designationBn: string;
  staffOrMemberId?: string;
  sourceStatus: 'resolved' | 'missing' | 'conflict';
}

export interface HspRegisterCommitteeSnapshot {
  groupKey: string;
  scopeLabelBn: string;
  classTeacher: HspRegisterSignatory;
  committeeMember: HspRegisterSignatory;
  president: HspRegisterSignatory;
  isComplete: boolean;
  missingRolesBn: string[];
}

export interface HspRegisterCommitteeGroup {
  groupKey: string;
  committee: HspRegisterCommitteeSnapshot;
  applications: HspStipendApplication[];
}

export interface HspRegisterRowViewModel {
  application: HspStipendApplication;
  serialNumber: number;
  studentNameBn: string;
  studentNameEn: string;
  /** Guardian contact mobile number resolved from DB in strict English ASCII digits (preserving leading 0). */
  guardianMobileEn: string;
  classLabelBn: string;
  sectionLabelBn: string;
  groupLabelBn: string;
  rollLabelBn: string;
  boardRegDisplay: string;
  birthRegDisplay: string;
  studentDobDisplay: string;
  studentGenderBn: string;
  fatherNameBn: string;
  fatherNidDisplay: string;
  motherNameBn: string;
  motherNidDisplay: string;
  guardianNameEn: string;
  guardianNameBn: string;
  guardianNidDisplay: string;
  guardianDobDisplay: string;
  guardianRelationBn: string;
  paymentChannelBn: string;
  paymentBranchBn: string;
  paymentAccountDisplay: string;
  decisionLabelBn: string;
  decisionType: 'recommended' | 'not_recommended' | 'pending';
}

export interface HspRegisterPage {
  pageNumber: number;
  totalPages: number;
  /** Top-right formatted badge: e.g. "পাতা: ০৩ এর ০১" */
  pageNumberLabelBn: string;
  groupKey: string;
  committee: HspRegisterCommitteeSnapshot;
  rows: HspRegisterRowViewModel[];
  estimatedBodyHeightPx: number;
  availableBodyHeightPx: number;
}

export interface HspRegisterCommitteeWarning {
  groupKey: string;
  scopeLabelBn: string;
  missingRolesBn: string[];
  applicationCount: number;
  messageBn: string;
}

export interface HspRegisterResolutionContext {
  institution: Institution;
  staff?: StaffMember[];
  classTeacherAssignments?: ClassTeacherAssignment[];
  managingCommittee?: ManagingCommitteeInfo;
  managingCommitteesList?: ManagingCommitteeInfo[];
  subCommittees?: SubCommittee[];
  academicClasses?: AcademicClass[];
  academicSections?: AcademicSection[];
  masterBankPayments?: MasterLookupItem[];
  showUnmaskedNumbers?: boolean;
}

export interface HspRegisterPaginationOptions {
  rowsPerPage?: number;
  measuredRowHeights?: Map<string, number>;
  measuredHeaderHeightPx?: number;
  measuredTableHeaderHeightPx?: number;
  measuredSignatureBlockHeightPx?: number;
  measuredFooterHeightPx?: number;
  showUnmaskedNumbers?: boolean;
  masterBankPayments?: MasterLookupItem[];
  /** Authoritative Student records used for relational guardian mobile lookup by studentId. */
  students?: Student[];
}

const MONTH_SHORT_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * Formats an ISO or date string (e.g. "1993-11-20") as "20 Nov 1993" for the official register.
 */
export function formatRegisterEnglishDate(rawDate?: string): string {
  const clean = (rawDate || '').trim();
  if (!clean) return '';

  const isoMatch = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const year = isoMatch[1];
    const monthIdx = Number(isoMatch[2]) - 1;
    const day = isoMatch[3].padStart(2, '0');
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${day} ${MONTH_SHORT_EN[monthIdx]} ${year}`;
    }
  }

  const parsed = new Date(clean);
  if (!Number.isNaN(parsed.getTime())) {
    const day = String(parsed.getDate()).padStart(2, '0');
    const month = MONTH_SHORT_EN[parsed.getMonth()];
    const year = parsed.getFullYear();
    return `${day} ${month} ${year}`;
  }

  return clean;
}

export function formatStudentGenderBn(gender?: string): string {
  const g = (gender || '').trim().toLowerCase();
  if (g === 'male' || g === 'ছাত্র' || g === 'পুরুষ' || g === 'boy') return 'ছাত্র';
  if (g === 'female' || g === 'ছাত্রী' || g === 'মহিলা' || g === 'girl') return 'ছাত্রী';
  if (g === 'other' || g === 'অন্যান্য' || g === 'তৃতীয় লিঙ্গ') return 'অন্যান্য';
  return '';
}

export function formatRegisterPageBadgeBn(pageNumber: number, totalPages: number): string {
  const totalPadded = toBengaliDigitsPreserveLeadingZeros(String(totalPages).padStart(2, '0'));
  const pagePadded = toBengaliDigitsPreserveLeadingZeros(String(pageNumber).padStart(2, '0'));
  return `পাতা: ${totalPadded} এর ${pagePadded}`;
}

function resolveInstitutionPresident(
  institution: Institution,
  staff: StaffMember[] = [],
  recordedName?: string,
  recordedStaffId?: string
): HspRegisterSignatory {
  const activeStaff = staff.filter((s) => {
    const st = (s.status || 'active').toLowerCase();
    return st !== 'retired' && st !== 'transferred' && st !== 'suspended' && st !== 'inactive';
  });

  if (recordedStaffId) {
    const exact = activeStaff.find((s) => s.id === recordedStaffId);
    if (exact) {
      return {
        roleKey: 'president',
        roleHeadingBn: 'সভাপতি (প্রতিষ্ঠান প্রধান)',
        nameBn: (exact.nameBn || exact.name || recordedName || '').trim(),
        designationBn: (exact.designationBn || exact.designation || 'প্রতিষ্ঠান প্রধান').trim(),
        staffOrMemberId: exact.id,
        sourceStatus: 'resolved',
      };
    }
  }

  if (recordedName && recordedName.trim()) {
    return {
      roleKey: 'president',
      roleHeadingBn: 'সভাপতি (প্রতিষ্ঠান প্রধান)',
      nameBn: recordedName.trim(),
      designationBn: 'প্রতিষ্ঠান প্রধান',
      staffOrMemberId: recordedStaffId,
      sourceStatus: 'resolved',
    };
  }

  const headStaff = activeStaff.find((s) => {
    if (s.designationId === 'des_head_teacher' || s.designationId === 'des_principal') return true;
    const des = `${s.designation || ''} ${s.designationBn || ''}`.toLowerCase();
    return (
      des.includes('প্রধান শিক্ষক') ||
      des.includes('অধ্যক্ষ') ||
      des.includes('head teacher') ||
      des.includes('headmaster') ||
      des.includes('principal')
    );
  });

  if (headStaff && (headStaff.nameBn || headStaff.name)) {
    return {
      roleKey: 'president',
      roleHeadingBn: 'সভাপতি (প্রতিষ্ঠান প্রধান)',
      nameBn: (headStaff.nameBn || headStaff.name || '').trim(),
      designationBn: (headStaff.designationBn || headStaff.designation || 'প্রতিষ্ঠান প্রধান').trim(),
      staffOrMemberId: headStaff.id,
      sourceStatus: 'resolved',
    };
  }

  const fallbackName = (institution.headmasterNameBn || institution.headmasterName || '').trim();
  if (fallbackName) {
    return {
      roleKey: 'president',
      roleHeadingBn: 'সভাপতি (প্রতিষ্ঠান প্রধান)',
      nameBn: fallbackName,
      designationBn: 'প্রতিষ্ঠান প্রধান',
      sourceStatus: 'resolved',
    };
  }

  return {
    roleKey: 'president',
    roleHeadingBn: 'সভাপতি (প্রতিষ্ঠান প্রধান)',
    nameBn: '',
    designationBn: 'প্রতিষ্ঠান প্রধান',
    sourceStatus: 'missing',
  };
}

function resolveCommitteeMemberSignatory(
  app: HspStipendApplication,
  eligibleReps: HspEligibleCommitteeMember[]
): HspRegisterSignatory {
  const review = app.committeeReview;

  if (review?.memberRefId) {
    const matched = eligibleReps.find((r) => r.id === review.memberRefId);
    if (matched && matched.nameBn) {
      return {
        roleKey: 'committee_member',
        roleHeadingBn: 'সদস্য (অভিভাবক / শিক্ষক প্রতিনিধি)',
        nameBn: matched.nameBn,
        designationBn: matched.roleLabelBn || matched.designationBn || 'সদস্য',
        staffOrMemberId: matched.id,
        sourceStatus: 'resolved',
      };
    }
  }

  if (review?.memberNameBn && review.memberNameBn.trim()) {
    const byName = eligibleReps.find(
      (r) => r.nameBn.trim().toLowerCase() === review.memberNameBn.trim().toLowerCase()
    );
    return {
      roleKey: 'committee_member',
      roleHeadingBn: 'সদস্য (অভিভাবক / শিক্ষক প্রতিনিধি)',
      nameBn: review.memberNameBn.trim(),
      designationBn:
        review.memberRoleLabelBn || byName?.roleLabelBn || 'অভিভাবক / শিক্ষক প্রতিনিধি',
      staffOrMemberId: review.memberRefId || byName?.id,
      sourceStatus: 'resolved',
    };
  }

  // Authoritative fallback ONLY from active, non-expired Committee Management eligible representatives
  const primaryRep = eligibleReps.find((r) => Boolean(r.nameBn));
  if (primaryRep) {
    return {
      roleKey: 'committee_member',
      roleHeadingBn: 'সদস্য (অভিভাবক / শিক্ষক প্রতিনিধি)',
      nameBn: primaryRep.nameBn,
      designationBn:
        primaryRep.roleLabelBn || primaryRep.designationBn || 'অভিভাবক / শিক্ষক প্রতিনিধি',
      staffOrMemberId: primaryRep.id,
      sourceStatus: 'resolved',
    };
  }

  return {
    roleKey: 'committee_member',
    roleHeadingBn: 'সদস্য (অভিভাবক / শিক্ষক প্রতিনিধি)',
    nameBn: '',
    designationBn: 'অভিভাবক / শিক্ষক প্রতিনিধি',
    sourceStatus: 'missing',
  };
}

function resolveClassTeacherSignatory(
  app: HspStipendApplication,
  ctx: HspRegisterResolutionContext
): HspRegisterSignatory {
  const sInfo = app.finalizedSnapshot?.studentInfo || app.studentInfo;
  const review = app.committeeReview;

  const liveResolution = resolveClassTeacherForStudent({
    classId: sInfo.currentClassId,
    className: sInfo.currentClassNameBn,
    sectionId: sInfo.currentSectionId,
    sectionName: sInfo.currentSectionNameBn,
    sessionName: app.admissionSession,
    classTeacherAssignments: ctx.classTeacherAssignments,
    staff: ctx.staff,
    academicClasses: ctx.academicClasses,
    academicSections: ctx.academicSections,
  });

  if (app.workflowStatus === 'finalized' && review?.memberSecretaryNameBn?.trim()) {
    const matchedTeacher = (ctx.staff || []).find((s) => s.id === review.memberSecretaryStaffId);
    return {
      roleKey: 'class_teacher',
      roleHeadingBn: 'সদস্য সচিব (শ্রেণি শিক্ষক)',
      nameBn: review.memberSecretaryNameBn.trim(),
      designationBn: (
        review.memberSecretaryDesignationBn ||
        matchedTeacher?.designationBn ||
        matchedTeacher?.designation ||
        'শ্রেণি শিক্ষক'
      ).trim(),
      staffOrMemberId: review.memberSecretaryStaffId,
      sourceStatus: 'resolved',
    };
  }

  if (liveResolution.status === 'resolved' && liveResolution.teacher) {
    return {
      roleKey: 'class_teacher',
      roleHeadingBn: 'সদস্য সচিব (শ্রেণি শিক্ষক)',
      nameBn: (liveResolution.teacher.nameBn || liveResolution.teacher.name || '').trim(),
      designationBn: (
        liveResolution.teacher.designationBn ||
        liveResolution.teacher.designation ||
        'শ্রেণি শিক্ষক'
      ).trim(),
      staffOrMemberId: liveResolution.teacher.id,
      sourceStatus: 'resolved',
    };
  }

  if (review?.memberSecretaryNameBn && review.memberSecretaryNameBn.trim()) {
    const matchedTeacher = (ctx.staff || []).find((s) => s.id === review.memberSecretaryStaffId);
    return {
      roleKey: 'class_teacher',
      roleHeadingBn: 'সদস্য সচিব (শ্রেণি শিক্ষক)',
      nameBn: review.memberSecretaryNameBn.trim(),
      designationBn: (
        review.memberSecretaryDesignationBn ||
        matchedTeacher?.designationBn ||
        matchedTeacher?.designation ||
        'শ্রেণি শিক্ষক'
      ).trim(),
      staffOrMemberId: review.memberSecretaryStaffId,
      sourceStatus: 'resolved',
    };
  }

  return {
    roleKey: 'class_teacher',
    roleHeadingBn: 'সদস্য সচিব (শ্রেণি শিক্ষক)',
    nameBn: '',
    designationBn: sInfo.currentClassNameBn
      ? `শ্রেণি শিক্ষক (${sInfo.currentClassNameBn}${
          sInfo.currentSectionNameBn ? ` — ${sInfo.currentSectionNameBn}` : ''
        })`
      : 'শ্রেণি শিক্ষক',
    sourceStatus: liveResolution.status === 'conflict' ? 'conflict' : 'missing',
  };
}

/**
 * Resolves the authoritative selection committee for every application and groups
 * applications by their applicable committee so every printed PDF page shows ONLY
 * the exact committee/class teacher applicable to the students on that page.
 */
export function resolveRegisterCommitteeGroups(
  applications: HspStipendApplication[],
  ctx: HspRegisterResolutionContext
): {
  groups: HspRegisterCommitteeGroup[];
  warnings: HspRegisterCommitteeWarning[];
} {
  if (!applications || applications.length === 0) {
    return { groups: [], warnings: [] };
  }

  const eligibleReps = resolveEligibleCommitteeRepresentatives({
    managingCommittee: ctx.managingCommittee,
    managingCommitteesList: ctx.managingCommitteesList,
    subCommittees: ctx.subCommittees,
  });

  const groupMap = new Map<string, HspRegisterCommitteeGroup>();
  const groupClasses = new Map<string, Set<string>>();

  applications.forEach((app) => {
    const sInfo = app.finalizedSnapshot?.studentInfo || app.studentInfo;
    const president = resolveInstitutionPresident(
      ctx.institution,
      ctx.staff,
      app.committeeReview?.presidentNameBn,
      app.committeeReview?.presidentStaffId
    );
    const committeeMember = resolveCommitteeMemberSignatory(app, eligibleReps);
    const classTeacher = resolveClassTeacherSignatory(app, ctx);

    const subQualifier = sInfo.currentSectionNameBn || sInfo.currentGroupNameBn || '';
    const classScope = [
      sInfo.currentClassNameBn || sInfo.currentClassId || 'অনির্ধারিত শ্রেণি',
      subQualifier ? `(${subQualifier})` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const teacherKey =
      classTeacher.staffOrMemberId ||
      classTeacher.nameBn ||
      `unassigned_${sInfo.currentClassId || sInfo.currentClassNameBn || 'none'}_${
        sInfo.currentSectionId || sInfo.currentSectionNameBn || 'all'
      }`;
    const memberKey =
      committeeMember.staffOrMemberId || committeeMember.nameBn || 'unassigned_member';
    const presKey = president.staffOrMemberId || president.nameBn || 'unassigned_president';
    const groupKey = `${presKey}__${memberKey}__${teacherKey}`;

    if (!groupMap.has(groupKey)) {
      const missingRolesBn: string[] = [];
      if (classTeacher.sourceStatus !== 'resolved') {
        missingRolesBn.push(
          classTeacher.sourceStatus === 'conflict'
            ? 'সদস্য সচিব (একাধিক শ্রেণি শিক্ষক বিরোধ)'
            : 'সদস্য সচিব (শ্রেণি শিক্ষক)'
        );
      }
      if (committeeMember.sourceStatus !== 'resolved') {
        missingRolesBn.push('সদস্য (অভিভাবক / শিক্ষক প্রতিনিধি)');
      }
      if (president.sourceStatus !== 'resolved') {
        missingRolesBn.push('সভাপতি (প্রতিষ্ঠান প্রধান)');
      }

      groupMap.set(groupKey, {
        groupKey,
        committee: {
          groupKey,
          scopeLabelBn: classScope,
          classTeacher,
          committeeMember,
          president,
          isComplete: missingRolesBn.length === 0,
          missingRolesBn,
        },
        applications: [],
      });
      groupClasses.set(groupKey, new Set<string>());
    }

    groupMap.get(groupKey)!.applications.push(app);
    groupClasses.get(groupKey)!.add(classScope);
  });

  const groups: HspRegisterCommitteeGroup[] = [];
  const warnings: HspRegisterCommitteeWarning[] = [];

  groupMap.forEach((group, key) => {
    const classLabels = Array.from(groupClasses.get(key) || []);
    group.committee.scopeLabelBn = classLabels.join(', ');
    groups.push(group);

    if (!group.committee.isComplete) {
      warnings.push({
        groupKey: key,
        scopeLabelBn: group.committee.scopeLabelBn,
        missingRolesBn: group.committee.missingRolesBn,
        applicationCount: group.applications.length,
        messageBn: `${group.committee.scopeLabelBn} (${toBengaliDigitsPreserveLeadingZeros(group.applications.length)} জন): ${group.committee.missingRolesBn.join(', ')} নির্ধারিত নেই।`,
      });
    }
  });

  return { groups, warnings };
}

function formatSensitiveIdEn(raw?: string, showUnmasked = false): string {
  const digits = normalizeDigitsPreserveLeadingZeros(raw || '');
  if (!digits) return '';
  return showUnmasked ? digits : maskSensitiveIdentifier(digits);
}

function resolveGuardianMobileEn(
  app: HspStipendApplication,
  student?: Student
): string {
  const gSel = app.finalizedSnapshot?.guardianSelection || app.guardianSelection;
  const guardian = app.finalizedSnapshot?.selectedGuardian || app.selectedGuardian;
  const father = app.finalizedSnapshot?.father || app.father;
  const mother = app.finalizedSnapshot?.mother || app.mother;

  const candidates: Array<string | undefined> = [
    guardian?.mobile,
    gSel === 'father' ? father?.mobile || student?.fatherMobile : undefined,
    gSel === 'mother' ? mother?.mobile || student?.motherMobile : undefined,
    student?.guardianMobile,
    father?.mobile,
    student?.fatherMobile,
    mother?.mobile,
    student?.motherMobile,
    student?.mobile,
  ];

  for (const raw of candidates) {
    const digits = normalizeDigitsPreserveLeadingZeros(raw || '');
    if (digits) return digits;
  }
  return '';
}

/**
 * Builds the formatted display view-model for a single register row matching
 * the official 8-column HSP Stipend Register layout.
 */
export function buildRegisterRowViewModel(
  app: HspStipendApplication,
  serialNumber: number,
  options?: {
    showUnmaskedNumbers?: boolean;
    masterBankPayments?: MasterLookupItem[];
    student?: Student;
  }
): HspRegisterRowViewModel {
  const showUnmasked = Boolean(options?.showUnmaskedNumbers);
  const sInfo = app.finalizedSnapshot?.studentInfo || app.studentInfo;
  const father = app.finalizedSnapshot?.father || app.father;
  const mother = app.finalizedSnapshot?.mother || app.mother;
  const gSel = app.finalizedSnapshot?.guardianSelection || app.guardianSelection;
  const guardian = app.finalizedSnapshot?.selectedGuardian || app.selectedGuardian;
  const pay = app.finalizedSnapshot?.payment || app.payment;

  const activeAcc =
    pay.serviceType === 'mobile_banking'
      ? pay.mfsAccountNumber
      : pay.serviceType === 'agent_banking'
      ? pay.agentAccountNumber
      : pay.accountNumber;

  const paymentChannelBn =
    pay.serviceType === 'mobile_banking'
      ? getMfsProviderLabelBn(pay.mfsProvider, options?.masterBankPayments) || 'মোবাইল ব্যাংকিং'
      : pay.serviceType === 'agent_banking'
      ? pay.agentBankName || pay.bankName || 'এজেন্ট ব্যাংকিং'
      : pay.serviceType === 'school_banking'
      ? pay.bankName || 'স্কুল ব্যাংকিং'
      : pay.serviceType === 'general_banking'
      ? pay.bankName || 'জেনারেল ব্যাংকিং'
      : 'অনির্ধারিত';

  const paymentBranchBn =
    pay.serviceType === 'mobile_banking'
      ? ''
      : pay.serviceType === 'agent_banking'
      ? (pay.agentBranchName || pay.branchName || '').trim()
      : (pay.branchName || '').trim();

  const guardianRelationBn =
    gSel === 'father'
      ? 'পিতা'
      : gSel === 'mother'
      ? 'মাতা'
      : gSel === 'other'
      ? 'অন্যান্য'
      : '';

  const decisionType =
    app.committeeReview?.decision === 'recommended'
      ? 'recommended'
      : app.committeeReview?.decision === 'not_recommended'
      ? 'not_recommended'
      : 'pending';

  const decisionLabelBn =
    decisionType === 'recommended'
      ? 'সুপারিশযোগ্য'
      : decisionType === 'not_recommended'
      ? 'সুপারিশের অযোগ্য'
      : 'অমীমাংসিত';

  return {
    application: app,
    serialNumber,
    studentNameBn: (sInfo.nameBn || '—').trim(),
    studentNameEn: (sInfo.nameEn || '').trim(),
    guardianMobileEn: resolveGuardianMobileEn(app, options?.student),
    classLabelBn: (sInfo.currentClassNameBn || '—').trim(),
    sectionLabelBn: (sInfo.currentSectionNameBn || '').trim(),
    groupLabelBn: (sInfo.currentGroupNameBn || '').trim(),
    rollLabelBn: toBengaliDigitsPreserveLeadingZeros(sInfo.currentRoll || '—'),
    boardRegDisplay: normalizeDigitsPreserveLeadingZeros(sInfo.boardRegistrationNo || ''),
    birthRegDisplay: formatSensitiveIdEn(sInfo.birthRegistrationNo, showUnmasked),
    studentDobDisplay: formatRegisterEnglishDate(sInfo.dateOfBirth),
    studentGenderBn: formatStudentGenderBn(sInfo.gender),
    fatherNameBn: (father?.nameBn || father?.nameEn || '').trim(),
    fatherNidDisplay: formatSensitiveIdEn(father?.nid, showUnmasked),
    motherNameBn: (mother?.nameBn || mother?.nameEn || '').trim(),
    motherNidDisplay: formatSensitiveIdEn(mother?.nid, showUnmasked),
    guardianNameEn: (guardian?.nameEn || guardian?.nameBn || '—').trim(),
    guardianNameBn: (guardian?.nameBn || '').trim(),
    guardianNidDisplay: formatSensitiveIdEn(guardian?.nid, showUnmasked),
    guardianDobDisplay: formatRegisterEnglishDate(guardian?.dob),
    guardianRelationBn,
    paymentChannelBn,
    paymentBranchBn,
    paymentAccountDisplay: formatSensitiveIdEn(activeAcc, showUnmasked),
    decisionLabelBn,
    decisionType,
  };
}

/**
 * Computes available table body height on an A4 Landscape page after reserving
 * exact space for margins, institutional header, table column header, and
 * committee signature block.
 */
export function computeAvailableRegisterBodyHeightPx(
  options?: HspRegisterPaginationOptions
): number {
  const m = HSP_REGISTER_PAGE_METRICS;
  const printableHeight = m.pageHeightPx - m.marginTopPx - m.marginBottomPx;
  const headerH = options?.measuredHeaderHeightPx ?? m.defaultHeaderHeightPx;
  const tableHeaderH = options?.measuredTableHeaderHeightPx ?? m.defaultTableHeaderHeightPx;
  const signatureH = options?.measuredSignatureBlockHeightPx ?? m.defaultSignatureBlockHeightPx;
  const footerH = options?.measuredFooterHeightPx ?? m.defaultFooterHeightPx;

  const available = printableHeight - headerH - tableHeaderH - signatureH - footerH - m.safetyBufferPx;
  return Math.max(460, available);
}

function mergePageSignatories(
  signatories: HspRegisterSignatory[],
  roleKey: HspRegisterSignatory['roleKey'],
  multiDesignationFallbackBn: string
): HspRegisterSignatory {
  const first = signatories[0];
  const uniqueResolved = new Map<string, HspRegisterSignatory>();

  for (const sig of signatories) {
    if (sig.sourceStatus === 'resolved' && sig.nameBn.trim()) {
      const key = sig.staffOrMemberId || sig.nameBn.trim().toLowerCase();
      if (!uniqueResolved.has(key)) {
        uniqueResolved.set(key, sig);
      }
    }
  }

  const resolvedList = Array.from(uniqueResolved.values());
  if (resolvedList.length === 1) {
    return resolvedList[0];
  }

  if (resolvedList.length === 2) {
    return {
      roleKey,
      roleHeadingBn: first.roleHeadingBn,
      nameBn: resolvedList.map((s) => s.nameBn).join(' / '),
      designationBn: multiDesignationFallbackBn,
      sourceStatus: 'resolved',
    };
  }

  if (resolvedList.length > 2) {
    return {
      roleKey,
      roleHeadingBn: first.roleHeadingBn,
      nameBn: multiDesignationFallbackBn,
      designationBn: 'প্রযোজ্য শ্রেণি / শাখা অনুযায়ী',
      sourceStatus: 'resolved',
    };
  }

  // None resolved on this page
  const hasConflict = signatories.some((s) => s.sourceStatus === 'conflict');
  return {
    ...first,
    nameBn: '',
    sourceStatus: hasConflict ? 'conflict' : 'missing',
  };
}

function buildPageCommitteeSnapshot(
  entries: Array<{ app: HspStipendApplication; committee: HspRegisterCommitteeSnapshot }>
): HspRegisterCommitteeSnapshot {
  const distinctCommittees = new Map<string, HspRegisterCommitteeSnapshot>();
  const scopeLabels = new Set<string>();

  for (const entry of entries) {
    distinctCommittees.set(entry.committee.groupKey, entry.committee);
    const sInfo = entry.app.finalizedSnapshot?.studentInfo || entry.app.studentInfo;
    const subQualifier = sInfo.currentSectionNameBn || sInfo.currentGroupNameBn || '';
    const rowScope = [
      sInfo.currentClassNameBn || sInfo.currentClassId || 'অনির্ধারিত শ্রেণি',
      subQualifier ? `(${subQualifier})` : '',
    ]
      .filter(Boolean)
      .join(' ');
    if (rowScope) scopeLabels.add(rowScope);
  }

  const uniqueList = Array.from(distinctCommittees.values());
  if (uniqueList.length === 1) {
    return {
      ...uniqueList[0],
      scopeLabelBn: Array.from(scopeLabels).join(', ') || uniqueList[0].scopeLabelBn,
    };
  }

  const classTeacher = mergePageSignatories(
    uniqueList.map((c) => c.classTeacher),
    'class_teacher',
    'সংশ্লিষ্ট শ্রেণি শিক্ষকবৃন্দ'
  );
  const committeeMember = mergePageSignatories(
    uniqueList.map((c) => c.committeeMember),
    'committee_member',
    'অভিভাবক / শিক্ষক প্রতিনিধি'
  );
  const president = mergePageSignatories(
    uniqueList.map((c) => c.president),
    'president',
    'প্রতিষ্ঠান প্রধান'
  );

  const missingRolesBn = Array.from(
    new Set(uniqueList.flatMap((c) => c.missingRolesBn))
  );

  return {
    groupKey: uniqueList.map((c) => c.groupKey).join('__'),
    scopeLabelBn: Array.from(scopeLabels).join(', '),
    classTeacher,
    committeeMember,
    president,
    isComplete: missingRolesBn.length === 0,
    missingRolesBn,
  };
}

/**
 * Multi-page pagination engine for the official HSP Stipend Register.
 * - Strictly fills 5 records per A4 Landscape page before advancing to the next page
 *   (NEVER leaves premature half-empty pages mid-register!).
 * - Never splits a table row across pages.
 * - Keeps continuous serial numbering across all pages (1..N).
 * - Resolves accurate committee scope and signatories for the exact rows on every page.
 * - Computes exact dynamic page badges ("পাতা: ০৩ এর ০১").
 */
export function paginateRegisterGroups(
  groups: HspRegisterCommitteeGroup[],
  options?: HspRegisterPaginationOptions
): HspRegisterPage[] {
  if (!groups || groups.length === 0) return [];

  const rowsPerPage = Math.max(1, options?.rowsPerPage ?? HSP_REGISTER_ROWS_PER_PAGE);
  const availableBodyHeightPx = computeAvailableRegisterBodyHeightPx(options);

  // Flatten into a single continuous ordered stream so every page strictly fills up to 5 records
  // before breaking to the next page (only the final page can hold fewer than 5 records).
  const orderedEntries: Array<{
    app: HspStipendApplication;
    committee: HspRegisterCommitteeSnapshot;
  }> = [];

  for (const group of groups) {
    if (!group.applications || group.applications.length === 0) continue;
    for (const app of group.applications) {
      orderedEntries.push({ app, committee: group.committee });
    }
  }

  if (orderedEntries.length === 0) return [];

  const rawPages: Array<{
    groupKey: string;
    committee: HspRegisterCommitteeSnapshot;
    rows: HspRegisterRowViewModel[];
    usedHeightPx: number;
  }> = [];

  const studentById = new Map<string, Student>();
  for (const st of options?.students || []) {
    if (st?.id) studentById.set(st.id, st);
  }

  let runningSerial = 1;

  for (let offset = 0; offset < orderedEntries.length; offset += rowsPerPage) {
    const chunk = orderedEntries.slice(offset, offset + rowsPerPage);
    const pageCommittee = buildPageCommitteeSnapshot(chunk);
    const rows = chunk.map(({ app }) => {
      const vm = buildRegisterRowViewModel(app, runningSerial, {
        showUnmaskedNumbers: options?.showUnmaskedNumbers,
        masterBankPayments: options?.masterBankPayments,
        student: studentById.get(app.studentId),
      });
      runningSerial += 1;
      return vm;
    });

    const estimatedHeight = Math.min(
      availableBodyHeightPx,
      rows.length * HSP_REGISTER_PAGE_METRICS.targetRowHeightPx
    );

    rawPages.push({
      groupKey: pageCommittee.groupKey,
      committee: pageCommittee,
      rows,
      usedHeightPx: estimatedHeight,
    });
  }

  const totalPages = rawPages.length;
  return rawPages.map((page, index) => {
    const pageNumber = index + 1;
    return {
      pageNumber,
      totalPages,
      pageNumberLabelBn: formatRegisterPageBadgeBn(pageNumber, totalPages),
      groupKey: page.groupKey,
      committee: page.committee,
      rows: page.rows,
      estimatedBodyHeightPx: page.usedHeightPx,
      availableBodyHeightPx,
    };
  });
}
