import { db } from '../database';
import { DatabaseProvider } from '../DatabaseProvider';
import { recordMigration } from '../migrationLedger';
import { HspStipendRecord, Institution } from '../../types';
import {
  HspAccountOwnerType,
  HspGuardianSelectionType,
  HspPaymentServiceType,
  HspStipendApplication,
} from '../../pages/scholarships/hsp/hspTypes';
import {
  createEmptyPaymentDetails,
  normalizeDigitsPreserveLeadingZeros,
} from '../../pages/scholarships/hsp/hspValidation';
import { resolveInstitutionId } from '../../pages/scholarships/hsp/hspDataResolver';
import { useAppStore } from '../../store/useAppStore';

export const HSP_STIPEND_MIGRATION_VERSION = 1701;

export interface HspMigrationReport {
  migrationVersion: number;
  migratedCount: number;
  skippedExistingCount: number;
  totalApplicationsInDexie: number;
  timestamp: string;
}

/**
 * Converts a legacy flat HspStipendRecord into a versioned V1 HspStipendApplication,
 * preserving its original historical values and V1 template version.
 */
export function convertLegacyRecordToHspApplication(
  legacy: HspStipendRecord,
  institution: Institution
): HspStipendApplication {
  const institutionId = resolveInstitutionId(institution);
  const admissionSession = (legacy.sessionYear || '2026').trim();
  const guardianSelection: HspGuardianSelectionType | '' =
    legacy.guardianType === 'Father'
      ? 'father'
      : legacy.guardianType === 'Mother'
      ? 'mother'
      : legacy.guardianType === 'Other'
      ? 'other'
      : '';

  const accountOwner: HspAccountOwnerType | null =
    legacy.beneficiaryAccountType === 'Father'
      ? 'father'
      : legacy.beneficiaryAccountType === 'Mother'
      ? 'mother'
      : legacy.beneficiaryAccountType === 'Student'
      ? 'student'
      : null;

  const serviceType: HspPaymentServiceType | null =
    legacy.paymentChannel === 'MobileBanking'
      ? 'mobile_banking'
      : legacy.paymentChannel === 'AgentBanking'
      ? 'agent_banking'
      : legacy.paymentChannel === 'OnlineBanking'
      ? accountOwner === 'student'
        ? 'school_banking'
        : 'general_banking'
      : null;

  const payment = createEmptyPaymentDetails();
  payment.accountOwner = accountOwner;
  payment.serviceType = serviceType;

  if (serviceType === 'mobile_banking') {
    payment.mfsProvider = (legacy.mfsProvider as any) || '';
    payment.mfsAccountNumber = normalizeDigitsPreserveLeadingZeros(legacy.mfsMobileNumber);
    payment.mfsAccountHolderName = legacy.mfsAccountHolderName || '';
    payment.simRegisteredWithGuardianNid = Boolean(legacy.isNidValidated);
    payment.mfsOpenedWithGuardianNid = Boolean(legacy.isNidValidated);
    payment.mfsOwnershipVerified = Boolean(legacy.isNidValidated);
  } else if (serviceType === 'agent_banking') {
    payment.agentBankName = legacy.bankName || '';
    payment.agentBranchName = legacy.agentOutletName || legacy.branchName || '';
    payment.agentAccountHolderName = legacy.accountHolderName || '';
    payment.agentAccountNumber = normalizeDigitsPreserveLeadingZeros(legacy.accountNumber);
  } else if (serviceType === 'general_banking' || serviceType === 'school_banking') {
    payment.bankName = legacy.bankName || '';
    payment.branchName = legacy.branchName || '';
    payment.routingNumber = normalizeDigitsPreserveLeadingZeros(legacy.routingNumber);
    payment.accountHolderName = legacy.accountHolderName || '';
    payment.accountNumber = normalizeDigitsPreserveLeadingZeros(legacy.accountNumber);
  }

  const now = legacy.updatedAt || new Date().toISOString();
  const isFinal = !legacy.isDraft && legacy.hspMisStatus !== 'Draft';

  const permAddress = {
    divisionBn: legacy.permanentDivision || '',
    districtBn: legacy.permanentDistrict || '',
    upazilaBn: legacy.permanentUpazila || '',
    unionOrPourashavaBn: legacy.permanentUnion || '',
    wardNo: legacy.permanentWard || '',
    villageOrHouseBn: legacy.permanentVillage || '',
  };

  const presSame = legacy.presentAddressSameAsPermanent !== false;
  const presAddress = presSame
    ? { ...permAddress }
    : {
        divisionBn: legacy.presentDivision || '',
        districtBn: legacy.presentDistrict || '',
        upazilaBn: legacy.presentUpazila || '',
        unionOrPourashavaBn: legacy.presentUnion || '',
        wardNo: legacy.presentWard || '',
        villageOrHouseBn: legacy.presentVillage || '',
      };

  const studentInfo = {
    nameBn: legacy.nameBn || '',
    nameEn: legacy.nameEn || '',
    birthRegistrationNo: normalizeDigitsPreserveLeadingZeros(legacy.birthRegistrationNo),
    dateOfBirth: legacy.dateOfBirth || '',
    gender: legacy.gender || ('' as const),
    birthPlace: legacy.birthPlace || '',
    nationalityProfileValue: legacy.nationality || 'বাংলাদেশী',
    nationalityPrintedBn: 'বাংলাদেশী',
    religion: legacy.religion || '',
    occupationProfileValue: 'শিক্ষার্থী',
    occupationPrintedBn: 'শিক্ষার্থী',
    boardRegistrationNo: normalizeDigitsPreserveLeadingZeros(legacy.boardRegistrationNo),
    admissionSession,
    currentSessionName: legacy.sessionYear || '',
    currentClassId: legacy.classId,
    currentClassNameBn: legacy.className || '',
    currentGroupId: legacy.groupId,
    currentGroupNameBn: '',
    currentSectionId: legacy.sectionId,
    currentSectionNameBn: '',
    currentRoll: (legacy.roll || '').trim(),
  };

  const father = {
    nameBn: legacy.fatherNameBn || '',
    nameEn: legacy.fatherNameEn || '',
    nid: normalizeDigitsPreserveLeadingZeros(legacy.fatherNid),
    dob: legacy.fatherDob || '',
  };

  const mother = {
    nameBn: legacy.motherNameBn || '',
    nameEn: legacy.motherNameEn || '',
    nid: normalizeDigitsPreserveLeadingZeros(legacy.motherNid),
    dob: legacy.motherDob || '',
  };

  const selectedGuardian = {
    nameBn: legacy.guardianNameBn || '',
    nameEn: legacy.guardianNameEn || '',
    nid: normalizeDigitsPreserveLeadingZeros(legacy.guardianNid),
    dob: legacy.guardianDob || '',
    mobile: normalizeDigitsPreserveLeadingZeros(legacy.guardianMobile),
    occupation: legacy.guardianProfession || '',
  };

  const institutionInfo = {
    institutionId,
    nameBn: institution.nameBn || institution.name || '',
    eiin: normalizeDigitsPreserveLeadingZeros(institution.eiin),
    divisionBn: institution.divisionBn || institution.division || '',
    districtBn: institution.districtBn || institution.district || '',
    upazilaBn: institution.upazilaBn || institution.upazila || '',
  };

  const familyAnswers = {
    q1_costBearer:
      legacy.costBearer === 'Father'
        ? ('father' as const)
        : legacy.costBearer === 'Mother'
        ? ('mother' as const)
        : legacy.costBearer === 'Other'
        ? ('other' as const)
        : null,
    q2_parentsAlive: legacy.parentsAlive || null,
    q3_fatherEducation: legacy.fatherEducation || null,
    q4_motherEducation: legacy.motherEducation || null,
    q5_studyingSiblings: legacy.studyingSiblings || null,
    q6_otherStipend:
      typeof legacy.otherStipend === 'boolean' ? (legacy.otherStipend ? ('yes' as const) : ('no' as const)) : null,
    q7_studentDisabilityCard:
      typeof legacy.hasDisabilityCard === 'boolean'
        ? legacy.hasDisabilityCard
          ? ('yes' as const)
          : ('no' as const)
        : null,
    q8_studentChronicIllness:
      typeof legacy.chronicIllness === 'boolean'
        ? legacy.chronicIllness
          ? ('yes' as const)
          : ('no' as const)
        : null,
    q9_guardianDisabilityCard:
      typeof legacy.guardianDisability === 'boolean'
        ? legacy.guardianDisability
          ? ('yes' as const)
          : ('no' as const)
        : null,
    q10_guardianChronicIllness:
      typeof legacy.guardianChronicIllness === 'boolean'
        ? legacy.guardianChronicIllness
          ? ('yes' as const)
          : ('no' as const)
        : null,
    q14_incomeSourceLocation: legacy.incomeSource || null,
    q15_annualIncome: legacy.annualIncome || null,
    q16_earningMembers: legacy.earningMembers || null,
    q17_familyMembers:
      legacy.familyMembers === '3' || legacy.familyMembers === '4' || legacy.familyMembers === '5'
        ? legacy.familyMembers
        : null,
    q18_institutionAreaType: legacy.geographicArea || null,
    q19_ethnicMinority:
      typeof legacy.ethnicMinority === 'boolean'
        ? legacy.ethnicMinority
          ? ('yes' as const)
          : ('no' as const)
        : null,
    q20_houseRooms: legacy.residenceRooms || null,
    q21_houseType: legacy.houseStructure || null,
    q22_toiletType: legacy.toiletType || null,
    q25_annualExpense: legacy.annualExpense || null,
    q26_landAmount: legacy.landOwnership || null,
    q27_microLoan:
      typeof legacy.microLoan === 'boolean' ? (legacy.microLoan ? ('yes' as const) : ('no' as const)) : null,
    q29_freedomFighterChild:
      typeof legacy.freedomFighterChild === 'boolean'
        ? legacy.freedomFighterChild
          ? ('yes' as const)
          : ('no' as const)
        : null,
  };

  const app: HspStipendApplication = {
    id: legacy.id.startsWith('hsp_app_') ? legacy.id : `hsp_app_legacy_${legacy.id}`,
    institutionId,
    studentId: legacy.studentId,
    programCode: 'HSP_PMEAT',
    admissionSession,
    templateVersion: 'HSP-PMEAT-2026-V1',
    studentInfo,
    father,
    mother,
    guardianSelection,
    otherGuardianRelation: '',
    selectedGuardian,
    payment,
    permanentAddress: permAddress,
    presentAddressSameAsPermanent: presSame,
    presentAddress: presAddress,
    institutionInfo,
    familyAnswers,
    unresolvedConflicts: [],
    workflowStatus: isFinal ? 'finalized' : 'draft',
    finalizedAt: isFinal ? now : undefined,
    finalizedSnapshot: isFinal
      ? {
          templateVersion: 'HSP-PMEAT-2026-V1',
          capturedAt: now,
          studentInfo,
          father,
          mother,
          guardianSelection: guardianSelection || 'father',
          otherGuardianRelation: '',
          selectedGuardian,
          payment,
          permanentAddress: permAddress,
          presentAddressSameAsPermanent: presSame,
          presentAddress: presAddress,
          institutionInfo,
          familyAnswers,
          evidenceRefs: [],
        }
      : undefined,
    committeeReview: {
      decision:
        legacy.committeeRecommendation === 'recommended'
          ? 'recommended'
          : legacy.committeeRecommendation === 'not_recommended'
          ? 'not_recommended'
          : 'pending',
      presidentStaffId: legacy.headmasterStaffId,
      presidentNameBn: institution.headmasterNameBn || institution.headmasterName || '',
      memberRefId: legacy.guardianRepStaffId,
      memberNameBn: legacy.guardianRepName || '',
      memberSecretaryStaffId: legacy.classTeacherStaffId,
      memberSecretaryNameBn: legacy.classTeacherStaffId
        ? (() => {
            const stf = (useAppStore.getState().staff || []).find(
              (s) => s.id === legacy.classTeacherStaffId
            );
            return stf?.nameBn || stf?.name || '';
          })()
        : '',
      decidedAt: legacy.recommendationDate,
      decisionHistory: [],
    },
    hspMisSyncStatus:
      legacy.hspMisStatus === 'Approved'
        ? 'manually_marked_approved'
        : legacy.hspMisStatus === 'SentToUSEO'
        ? 'manually_marked_entered'
        : 'not_submitted',
    revision: 1,
    deviceId: 'legacy_migration',
    createdAt: legacy.createdAt || now,
    updatedAt: now,
    migratedFromLegacyId: legacy.id,
  };

  return app;
}

/**
 * Idempotent migration of legacy flat hspStipends records into canonical Dexie
 * hspStipendApplications table. Running repeatedly produces ZERO duplicates.
 */
export async function runHspStipendMigration(options?: {
  legacyRecords?: HspStipendRecord[];
  institution?: Institution;
}): Promise<HspMigrationReport> {
  const institution: Institution = options?.institution || {
    name: '',
    eiin: '',
    address: '',
    established: '',
    headmasterName: '',
  };

  let legacyList: HspStipendRecord[] = options?.legacyRecords ? [...options.legacyRecords] : [];
  if (legacyList.length === 0) {
    try {
      const fromSettings = await DatabaseProvider.getSettings('hspStipends');
      if (Array.isArray(fromSettings)) {
        legacyList = fromSettings;
      }
    } catch {
      // ignore when running offline / in unit test without desktop SQLite
    }
  }

  let migratedCount = 0;
  let skippedExistingCount = 0;

  await db.transaction('rw', db.hspStipendApplications, async () => {
    const existingAll = await db.hspStipendApplications.toArray();
    const existingByLegacyId = new Set(
      existingAll.map((a) => a.migratedFromLegacyId).filter(Boolean)
    );
    const existingByCompositeKey = new Set(
      existingAll.map((a) => `${a.institutionId}::${a.studentId}::${a.admissionSession}`)
    );

    for (const legacy of legacyList) {
      if (!legacy || !legacy.id || !legacy.studentId) continue;
      const converted = convertLegacyRecordToHspApplication(legacy, institution);
      const compKey = `${converted.institutionId}::${converted.studentId}::${converted.admissionSession}`;

      if (existingByLegacyId.has(legacy.id) || existingByCompositeKey.has(compKey)) {
        skippedExistingCount++;
        continue;
      }

      await db.hspStipendApplications.put(converted);
      existingByLegacyId.add(legacy.id);
      existingByCompositeKey.add(compKey);
      migratedCount++;
    }
  });

  const totalApplicationsInDexie = await db.hspStipendApplications.count();
  await recordMigration({
    version: HSP_STIPEND_MIGRATION_VERSION,
    migratedAt: new Date().toISOString(),
    status: 'SUCCESS',
    description: 'PMEAT HSP Stipend applications migrated idempotently to Dexie v17',
    details: { migratedCount, skippedExistingCount, totalApplicationsInDexie },
  }).catch(() => {});

  return {
    migrationVersion: HSP_STIPEND_MIGRATION_VERSION,
    migratedCount,
    skippedExistingCount,
    totalApplicationsInDexie,
    timestamp: new Date().toISOString(),
  };
}
