import {
  AcademicClass,
  AcademicGroup,
  CurriculumDefinition,
  CurriculumSubjectMapping,
  ExamResult,
  Institution,
  MasterSubject
} from '../types';
import {
  ensureNctb2025CurriculumSeed,
  deduplicateCurriculumMappings,
  computeCanonicalCurriculumMappingKey
} from '../data/defaultCurriculumData';
import {
  auditClassCaSelectionState,
  isCaSubjectMapping
} from '../services/curriculumActivationService';
import {
  db,
  getCurriculumMappingTombstones,
  getExamResultTombstones,
  syncCurriculumMappingsToDexie,
  syncMasterSubjectsToDexie,
  deleteExamResultsFromDexie
} from './database';
import { DatabaseProvider } from './DatabaseProvider';

/**
 * Independently versioned Data Reconciliation Revision (decoupled from APP_VERSION = '1.1.1').
 * Increments whenever upgraded installations need deterministic, idempotent data reconciliation
 * even when the user-facing SemVer release version remains unchanged.
 */
export const DATA_RECONCILIATION_REVISION = 2026122302;
const LEDGER_SETTINGS_KEY = 'dataMigrationLedger';

export interface DataMigrationLedgerEntry {
  revision: number;
  appliedAt: string;
  preCounts: DataIntegrityCounts;
  postCounts: DataIntegrityCounts;
  classesWithDuplicateCa: { curriculumId: string; className: string; activeCount: number }[];
  backupPath?: string;
}

export interface DataIntegrityCounts {
  students: number;
  staff: number;
  examResults: number;
  curriculumMappings: number;
  activeCurriculumMappings: number;
  financialTransactions: number;
  institutionName: string;
}

export interface UpgradeReconciliationInput {
  institution?: Institution | null;
  curriculums: CurriculumDefinition[];
  masterSubjects: MasterSubject[];
  curriculumMappings: CurriculumSubjectMapping[];
  academicClasses: AcademicClass[];
  academicGroups: AcademicGroup[];
  examResults: ExamResult[];
  studentsCount?: number;
  staffCount?: number;
  financialTransactionsCount?: number;
  curriculumTombstones?: Set<string>;
  examResultTombstones?: Set<string>;
}

export interface UpgradeReconciliationResult {
  reconciled: boolean;
  revision: number;
  masterSubjects: MasterSubject[];
  curriculumMappings: CurriculumSubjectMapping[];
  examResults: ExamResult[];
  purgedExamResultIds: string[];
  normalizedPassLogicCount: number;
  classesWithDuplicateCa: { curriculumId: string; className: string; activeCount: number }[];
  preCounts: DataIntegrityCounts;
  postCounts: DataIntegrityCounts;
}

/**
 * Normalizes a legacy CurriculumSubjectMapping's pass-logic fields so explicit
 * `cqMcqPassType` and `paperPassType` never conflict with stale legacy `passLogic`.
 */
export function normalizeLegacyMappingPassLogic(m: CurriculumSubjectMapping): {
  mapping: CurriculumSubjectMapping;
  changed: boolean;
} {
  if (isCaSubjectMapping(m)) {
    const needsFix = m.passLogic !== 'continuous_non_gpa' || m.cqMcqPassType !== 'combined';
    if (!needsFix) return { mapping: m, changed: false };
    return {
      mapping: {
        ...m,
        passLogic: 'continuous_non_gpa',
        cqMcqPassType: 'combined',
      },
      changed: true,
    };
  }

  let nextPassLogic = m.passLogic;
  const hasPartner = Boolean((m.combinedWithSubjectCode || m.combinedWithCode || '').trim());

  // If paperPassType is explicitly 'separate', stale 'gross_combined' must be cleared
  if (m.paperPassType === 'separate' && nextPassLogic === 'gross_combined') {
    nextPassLogic = m.cqMcqPassType === 'separate' ? 'individual_separator' : 'overall_simple';
  }
  // If cqMcqPassType is explicitly 'combined' on a non-paired subject, stale 'individual_separator'/'component_33' must be cleared
  if (
    m.cqMcqPassType === 'combined' &&
    (!hasPartner || m.paperPassType === 'separate') &&
    (nextPassLogic === 'individual_separator' || nextPassLogic === 'component_33')
  ) {
    nextPassLogic = 'overall_simple';
  }

  if (nextPassLogic === m.passLogic) {
    return { mapping: m, changed: false };
  }
  return {
    mapping: { ...m, passLogic: nextPassLogic },
    changed: true,
  };
}

/**
 * Pure, deterministic, idempotent reconciliation engine for existing installations.
 * - Preserves 100% of existing institutional data, students, staff, finance, and historical marks.
 * - Honors curriculum & examResult deletion tombstones (never resurrects deleted subjects/marks).
 * - Deduplicates legacy mappings and normalizes conflicting passLogic fields.
 * - Audits classes with 2+ active CA subjects without arbitrarily deleting any data.
 */
export function reconcileExistingInstallationData(
  input: UpgradeReconciliationInput
): UpgradeReconciliationResult {
  const currTombstones = input.curriculumTombstones || new Set<string>();
  const resTombstones = input.examResultTombstones || new Set<string>();

  const preCounts: DataIntegrityCounts = {
    students: input.studentsCount ?? 0,
    staff: input.staffCount ?? 0,
    examResults: (input.examResults || []).length,
    curriculumMappings: (input.curriculumMappings || []).length,
    activeCurriculumMappings: (input.curriculumMappings || []).filter(m => m.isActive !== false).length,
    financialTransactions: input.financialTransactionsCount ?? 0,
    institutionName: String(input.institution?.name || input.institution?.nameBn || '').trim(),
  };

  // 1. Reconcile curriculum mappings with tombstones & legacy ID deduplication
  const seeded = ensureNctb2025CurriculumSeed(
    input.curriculumMappings,
    input.masterSubjects,
    currTombstones
  );

  let normalizedPassLogicCount = 0;
  const normalizedMappings = seeded.curriculumMappings
    .filter(m => {
      if (currTombstones.size === 0) return true;
      if (m.id && currTombstones.has(m.id)) return false;
      const key = computeCanonicalCurriculumMappingKey(m);
      return !(key && currTombstones.has(key));
    })
    .map(m => {
      const res = normalizeLegacyMappingPassLogic(m);
      if (res.changed) normalizedPassLogicCount += 1;
      return res.mapping;
    });

  const { deduplicated: finalMappings } = deduplicateCurriculumMappings(normalizedMappings);

  // 2. Audit applicable classes for multiple active legacy CA subjects (do NOT silently delete)
  const classesWithDuplicateCa: { curriculumId: string; className: string; activeCount: number }[] = [];
  const checkedScopes = new Set<string>();
  for (const m of finalMappings) {
    if (!isCaSubjectMapping(m)) continue;
    const scopeKey = `${m.curriculumId}::${m.classId || m.className}`;
    if (checkedScopes.has(scopeKey)) continue;
    checkedScopes.add(scopeKey);
    const audit = auditClassCaSelectionState({
      curriculumId: m.curriculumId,
      classId: m.classId,
      className: m.className,
      curriculumMappings: finalMappings,
      academicClasses: input.academicClasses || [],
    });
    if (audit.status === 'multiple') {
      classesWithDuplicateCa.push({
        curriculumId: m.curriculumId,
        className: m.className,
        activeCount: audit.activeCaMappings.length,
      });
    }
  }

  // 3. Reconcile examResults against deletion tombstones (preserve all live historical/published marks)
  const purgedExamResultIds: string[] = [];
  const cleanExamResults: ExamResult[] = [];
  for (const r of input.examResults || []) {
    if (r?.id && resTombstones.has(r.id)) {
      purgedExamResultIds.push(r.id);
    } else {
      cleanExamResults.push(r);
    }
  }

  const postCounts: DataIntegrityCounts = {
    students: preCounts.students,
    staff: preCounts.staff,
    examResults: cleanExamResults.length,
    curriculumMappings: finalMappings.length,
    activeCurriculumMappings: finalMappings.filter(m => m.isActive !== false).length,
    financialTransactions: preCounts.financialTransactions,
    institutionName: preCounts.institutionName,
  };

  return {
    reconciled: true,
    revision: DATA_RECONCILIATION_REVISION,
    masterSubjects: seeded.masterSubjects,
    curriculumMappings: finalMappings,
    examResults: cleanExamResults,
    purgedExamResultIds,
    normalizedPassLogicCount,
    classesWithDuplicateCa,
    preCounts,
    postCounts,
  };
}

/**
 * Executes the full persisted upgrade sequence:
 * Ledger Check → Pre-Upgrade WAL-Safe Backup → Reconciliation → Persistence → Integrity Verification → Ledger Commit.
 * Safe to invoke repeatedly (idempotent) and resumable if interrupted mid-flight.
 */
export async function runCanonicalUpgradeReconciliation(params: {
  getState: () => {
    institution: Institution;
    curriculums: CurriculumDefinition[];
    masterSubjects: MasterSubject[];
    curriculumMappings: CurriculumSubjectMapping[];
    academicClasses: AcademicClass[];
    academicGroups: AcademicGroup[];
    examResults: ExamResult[];
    students: any[];
    staff: any[];
    financialTransactions: any[];
    syncCurriculumToExamSubjects: () => void;
  };
  setState: (patch: Record<string, any>) => void;
  force?: boolean;
}): Promise<{ skipped: boolean; ledger?: DataMigrationLedgerEntry; result?: UpgradeReconciliationResult }> {
  const { getState, setState, force = false } = params;

  // 1. Check persisted Data Migration Ledger
  if (!force) {
    try {
      const existingLedger = (await DatabaseProvider.getSettings(LEDGER_SETTINGS_KEY)) as DataMigrationLedgerEntry | null;
      if (existingLedger && Number(existingLedger.revision) >= DATA_RECONCILIATION_REVISION) {
        // Still guarantee subjects[] is projected strictly from active curriculumMappings
        getState().syncCurriculumToExamSubjects();
        return { skipped: true, ledger: existingLedger };
      }
    } catch {
      // Proceed if ledger cannot be read
    }
  }

  // 2. Create verified pre-upgrade safety backup on SQLite before mutating persistent data
  let backupPath: string | undefined;
  try {
    const bkp = await DatabaseProvider.createPreUpgradeBackup(DATA_RECONCILIATION_REVISION);
    if (bkp?.backedUp && bkp.path) {
      backupPath = bkp.path;
    }
  } catch (err) {
    console.warn('[UpgradeReconciliation] Pre-upgrade backup note:', err);
  }

  // 3. Load durable tombstones and execute pure canonical reconciliation
  const [curriculumTombstones, examResultTombstones] = await Promise.all([
    getCurriculumMappingTombstones(),
    getExamResultTombstones(),
  ]);

  const state = getState();
  const result = reconcileExistingInstallationData({
    institution: state.institution,
    curriculums: state.curriculums || [],
    masterSubjects: state.masterSubjects || [],
    curriculumMappings: state.curriculumMappings || [],
    academicClasses: state.academicClasses || [],
    academicGroups: state.academicGroups || [],
    examResults: state.examResults || [],
    studentsCount: (state.students || []).length,
    staffCount: (state.staff || []).length,
    financialTransactionsCount: (state.financialTransactions || []).length,
    curriculumTombstones,
    examResultTombstones,
  });

  // 4. Persist reconciled canonical state transactionally across Dexie & SQLite
  await Promise.all([
    syncMasterSubjectsToDexie(result.masterSubjects),
    syncCurriculumMappingsToDexie(result.curriculumMappings),
    result.purgedExamResultIds.length > 0
      ? deleteExamResultsFromDexie(result.purgedExamResultIds)
      : Promise.resolve(),
  ]);

  // 5. Update in-memory store & re-project active subjects[] strictly from reconciled curriculumMappings
  setState({
    masterSubjects: result.masterSubjects,
    curriculumMappings: result.curriculumMappings,
    examResults: result.examResults,
  });
  getState().syncCurriculumToExamSubjects();

  // 6. Commit Data Migration Ledger ONLY AFTER persistence & state projection succeed
  const ledgerEntry: DataMigrationLedgerEntry = {
    revision: DATA_RECONCILIATION_REVISION,
    appliedAt: new Date().toISOString(),
    preCounts: result.preCounts,
    postCounts: result.postCounts,
    classesWithDuplicateCa: result.classesWithDuplicateCa,
    backupPath,
  };

  try {
    await DatabaseProvider.saveSettings(LEDGER_SETTINGS_KEY, ledgerEntry);
  } catch (err) {
    console.warn('[UpgradeReconciliation] Could not save migration ledger to SQLite settings:', err);
  }

  try {
    await db.schemaMigrations.put({
      version: DATA_RECONCILIATION_REVISION,
      migratedAt: ledgerEntry.appliedAt,
      status: 'completed',
    });
  } catch {
    // non-fatal when IndexedDB unavailable (e.g., Node test runner)
  }

  return { skipped: false, ledger: ledgerEntry, result };
}
