import { 
  useAppStore, 
  defaultClasses, 
  defaultGroups, 
  defaultSections, 
  defaultSessions, 
  defaultAdmissionYears 
} from '../store/useAppStore';
import { useAuthStore, checkIsOnboarded } from '../store/useAuthStore';
import { DatabaseProvider } from './DatabaseProvider';
import { isDesktopApp } from '../store/sqliteBridge';
import { get, del } from 'idb-keyval';
import { 
  hydrateAllDexieData, 
  syncStudentsToDexie, 
  syncStaffToDexie,
  syncExamResultsToDexie,
  deleteExamResultsFromDexie,
  getExamResultTombstones,
  syncClassesToDexie, 
  syncGroupsToDexie, 
  syncSectionsToDexie, 
  syncSessionsToDexie, 
  syncAdmissionYearsToDexie,
  syncCurriculumsToDexie,
  syncCurriculumMappingsToDexie,
  getCurriculumMappingTombstones,
  syncMasterSubjectsToDexie,
  migrateZustandToDexie 
} from './database';
import { migratePhase09Finance } from './migrations/phase09FinanceMigration';
import { runCcaPhase1MigrationAndSeed } from './migrations/ccaSchemaMigration';
import { runHspStipendMigration } from './migrations/hspStipendMigration';
import { runCanonicalUpgradeReconciliation } from './upgradeReconciliationService';
import { ensureNctb2025CurriculumSeed } from '../data/defaultCurriculumData';
import { getInstitutionProfile } from '../constants/institutionProfiles';
import { ALL_CURRICULUM_DEFINITIONS } from '../data/curriculumCatalogMaster';
import { buildAutomaticCurriculumActivation } from '../services/curriculumActivationService';
import { 
  defaultDivisions, 
  defaultDistricts, 
  defaultUpazilas, 
  defaultUnions, 
  LocationItem 
} from '../constants/bdLocations';

export type StartupStage = 'open' | 'migrate' | 'reconcile' | 'hydrate' | 'ready' | 'error';

class Orchestrator {
  private stage: StartupStage = 'open';
  private startupPromise: Promise<void> | null = null;

  public runStartupSequence(): Promise<void> {
    if (this.startupPromise) return this.startupPromise;
    this.startupPromise = this.executeStartupSequence().finally(() => {
      this.startupPromise = null;
    });
    return this.startupPromise;
  }

  private async executeStartupSequence() {
    try {
      this.setStage('open');

      // Hydrate durable IndexedDB auth vault before login so credentials survive browser/OS restarts
      try {
        await useAuthStore.getState().hydrateAuthVault();
      } catch {
        // non-fatal
      }
      
      this.setStage('migrate');
      try {
        await migratePhase09Finance();
      } catch (err) {
        console.error('Phase 09 finance migration failed:', err);
      }

      try {
        await runCcaPhase1MigrationAndSeed();
      } catch (err) {
        console.warn('[Startup] CCAM Phase 1 schema & master seed check note:', err);
      }

      try {
        const curState = useAppStore.getState();
        await runHspStipendMigration({
          legacyRecords: curState.hspStipends || [],
          institution: curState.institution,
        });
      } catch (err) {
        console.warn('[Startup] HSP Stipend schema migration note:', err);
      }

      this.setStage('reconcile');
      // Phase 02: Check if legacy idb-keyval blob exists and migrate it to canonical store.
      const legacyJson = await get('biddalok-app-storage');
      if (legacyJson) {
        console.log('[Startup] Found legacy idb-keyval blob, migrating to canonical store...');
        const parsed = typeof legacyJson === 'string' ? JSON.parse(legacyJson) : legacyJson;
        await migrateZustandToDexie(parsed?.state || parsed, true);
        await del('biddalok-app-storage');
        console.log('[Startup] Legacy blob migrated and archived.');
      }

      this.setStage('hydrate');
      try {
        const dexieData = await hydrateAllDexieData();
        const currentStore = useAppStore.getState();
        const patch: Record<string, any> = {};
        const isDesktop = isDesktopApp();

        // 0. Institution: Primary from SQLite system_settings, fallback to store
        let persistedInstitution = null;
        try {
          persistedInstitution = await DatabaseProvider.getSettings('institution');
        } catch (e) {
          console.warn('[Startup] Could not read institution from DatabaseProvider:', e);
        }

        if (persistedInstitution && (persistedInstitution.name || persistedInstitution.nameBn || persistedInstitution.eiin)) {
          patch.institution = { ...currentStore.institution, ...persistedInstitution };
          try {
            localStorage.setItem('isOnboarded', 'true');
          } catch (e) {}
        } else if (currentStore.institution && (currentStore.institution.name || currentStore.institution.nameBn)) {
          await DatabaseProvider.saveSettings('institution', currentStore.institution).catch(() => {});
        }

        // 0b. Centralized Authority Logos from settings (Desktop SQLite / persistent store)
        try {
          const persistedAuthorityLogos = await DatabaseProvider.getSettings('authorityLogos');
          if (Array.isArray(persistedAuthorityLogos) && persistedAuthorityLogos.length > 0) {
            const { mergeAuthorityLogoSlots } = await import('../constants/authorityLogos');
            patch.authorityLogos = mergeAuthorityLogoSlots(persistedAuthorityLogos);
          }
        } catch (e) {
          console.warn('[Startup] Could not read authorityLogos from DatabaseProvider:', e);
        }

        // 0c. Website Management configuration from settings
        try {
          const persistedWebsiteConfig = await DatabaseProvider.getSettings('websiteConfig');
          if (persistedWebsiteConfig && typeof persistedWebsiteConfig === 'object') {
            const { createDefaultWebsiteConfig } = await import('../services/websitePublicProjector');
            const defaults = createDefaultWebsiteConfig();
            patch.websiteConfig = {
              ...defaults,
              ...persistedWebsiteConfig,
              appearance: { ...defaults.appearance, ...(persistedWebsiteConfig.appearance || {}) },
              seo: { ...defaults.seo, ...(persistedWebsiteConfig.seo || {}) },
              enabledPages: { ...defaults.enabledPages, ...(persistedWebsiteConfig.enabledPages || {}) },
              narratives: { ...defaults.narratives, ...(persistedWebsiteConfig.narratives || {}) },
              entityVisibility: {
                ...defaults.entityVisibility,
                ...(persistedWebsiteConfig.entityVisibility || {}),
              },
              githubDeploy: { ...defaults.githubDeploy, ...(persistedWebsiteConfig.githubDeploy || {}) },
            };
          }
        } catch (e) {
          console.warn('[Startup] Could not read websiteConfig from DatabaseProvider:', e);
        }

        // 1. Students: In Desktop mode, SQLite is primary source of truth
        let loadedStudents = null;
        if (isDesktop) {
          try {
            const sqliteStudents = await DatabaseProvider.getAll<any>('students');
            if (Array.isArray(sqliteStudents) && sqliteStudents.length > 0) {
              loadedStudents = sqliteStudents;
              await syncStudentsToDexie(sqliteStudents);
            }
          } catch (e) {
            console.warn('[Startup] Error reading students from SQLite:', e);
          }
        }

        if (!loadedStudents) {
          if (dexieData.students && dexieData.students.length > 0) {
            loadedStudents = dexieData.students;
            if (isDesktop) {
              await DatabaseProvider.bulkInsertOrReplace('students', dexieData.students).catch(() => {});
            }
          } else if (currentStore.students && currentStore.students.length > 0) {
            loadedStudents = currentStore.students;
            await syncStudentsToDexie(currentStore.students);
            if (isDesktop) {
              await DatabaseProvider.bulkInsertOrReplace('students', currentStore.students).catch(() => {});
            }
          }
        }

        if (loadedStudents && loadedStudents.length > 0) {
          patch.students = loadedStudents;
        }

        // 2. Staff: In Desktop mode, SQLite is primary source of truth
        let loadedStaff = null;
        if (isDesktop) {
          try {
            const sqliteStaff = await DatabaseProvider.getAll<any>('staff');
            if (Array.isArray(sqliteStaff) && sqliteStaff.length > 0) {
              loadedStaff = sqliteStaff;
              await syncStaffToDexie(sqliteStaff);
            }
          } catch (e) {
            console.warn('[Startup] Error reading staff from SQLite:', e);
          }
        }

        if (!loadedStaff) {
          if (dexieData.staff && dexieData.staff.length > 0) {
            loadedStaff = dexieData.staff;
            if (isDesktop) {
              await DatabaseProvider.bulkInsertOrReplace('staff', dexieData.staff).catch(() => {});
            }
          } else if (currentStore.staff && currentStore.staff.length > 0) {
            loadedStaff = currentStore.staff;
            await syncStaffToDexie(currentStore.staff);
            if (isDesktop) {
              await DatabaseProvider.bulkInsertOrReplace('staff', currentStore.staff).catch(() => {});
            }
          }
        }

        if (loadedStaff && loadedStaff.length > 0) {
          patch.staff = loadedStaff;
        }

        // 3. Exam Results: In Desktop mode, crash-safe SQLite is primary source of truth (tombstone-aware)
        const startupTombstones = await getExamResultTombstones();
        let loadedExamResults: any[] | null = null;
        if (isDesktop) {
          try {
            const sqliteResults = await DatabaseProvider.getAll<any>('examResults');
            if (Array.isArray(sqliteResults) && sqliteResults.length > 0) {
              loadedExamResults = sqliteResults.filter(r => r?.id && !startupTombstones.has(r.id));
              await syncExamResultsToDexie(loadedExamResults);
            }
          } catch (e) {
            console.warn('[Startup] Error reading examResults from SQLite (will retry post-login):', e);
          }
        }

        if (!loadedExamResults) {
          if (dexieData.examResults && dexieData.examResults.length > 0) {
            loadedExamResults = dexieData.examResults.filter(r => r?.id && !startupTombstones.has(r.id));
            if (isDesktop && loadedExamResults.length > 0) {
              await DatabaseProvider.bulkInsertOrReplace('examResults', loadedExamResults).catch(() => {});
            }
          } else if (currentStore.examResults && currentStore.examResults.length > 0) {
            loadedExamResults = currentStore.examResults.filter(r => r?.id && !startupTombstones.has(r.id));
            if (loadedExamResults.length > 0) {
              await syncExamResultsToDexie(loadedExamResults);
            }
          }
        }

        if (loadedExamResults) {
          patch.examResults = loadedExamResults;
        }

        // 4. Academic Classes
        let loadedClasses = null;
        try {
          const fromDb = await DatabaseProvider.getSettings('academicClasses');
          if (Array.isArray(fromDb) && fromDb.length > 0) loadedClasses = fromDb;
        } catch (e) {}

        if (loadedClasses) {
          patch.academicClasses = loadedClasses;
          await syncClassesToDexie(loadedClasses);
        } else if (dexieData.academicClasses && dexieData.academicClasses.length > 0) {
          patch.academicClasses = dexieData.academicClasses;
          await DatabaseProvider.saveSettings('academicClasses', dexieData.academicClasses).catch(() => {});
        } else {
          const classesToSeed = (currentStore.academicClasses && currentStore.academicClasses.length > 0)
            ? currentStore.academicClasses
            : defaultClasses;
          await syncClassesToDexie(classesToSeed);
          await DatabaseProvider.saveSettings('academicClasses', classesToSeed).catch(() => {});
          patch.academicClasses = classesToSeed;
        }

        // 5. Academic Groups
        let loadedGroups = null;
        try {
          const fromDb = await DatabaseProvider.getSettings('academicGroups');
          if (Array.isArray(fromDb) && fromDb.length > 0) loadedGroups = fromDb;
        } catch (e) {}

        if (loadedGroups) {
          patch.academicGroups = loadedGroups;
          await syncGroupsToDexie(loadedGroups);
        } else if (dexieData.academicGroups && dexieData.academicGroups.length > 0) {
          patch.academicGroups = dexieData.academicGroups;
          await DatabaseProvider.saveSettings('academicGroups', dexieData.academicGroups).catch(() => {});
        } else {
          const groupsToSeed = (currentStore.academicGroups && currentStore.academicGroups.length > 0)
            ? currentStore.academicGroups
            : defaultGroups;
          await syncGroupsToDexie(groupsToSeed);
          await DatabaseProvider.saveSettings('academicGroups', groupsToSeed).catch(() => {});
          patch.academicGroups = groupsToSeed;
        }

        // 6. Academic Sections
        let loadedSections = null;
        try {
          const fromDb = await DatabaseProvider.getSettings('academicSections');
          if (Array.isArray(fromDb) && fromDb.length > 0) loadedSections = fromDb;
        } catch (e) {}

        if (loadedSections) {
          patch.academicSections = loadedSections;
          await syncSectionsToDexie(loadedSections);
        } else if (dexieData.academicSections && dexieData.academicSections.length > 0) {
          patch.academicSections = dexieData.academicSections;
          await DatabaseProvider.saveSettings('academicSections', dexieData.academicSections).catch(() => {});
        } else {
          const sectionsToSeed = (currentStore.academicSections && currentStore.academicSections.length > 0)
            ? currentStore.academicSections
            : defaultSections;
          await syncSectionsToDexie(sectionsToSeed);
          await DatabaseProvider.saveSettings('academicSections', sectionsToSeed).catch(() => {});
          patch.academicSections = sectionsToSeed;
        }

        // 7. Academic Sessions
        let loadedSessions = null;
        try {
          const fromDb = await DatabaseProvider.getSettings('academicSessions');
          if (Array.isArray(fromDb) && fromDb.length > 0) loadedSessions = fromDb;
        } catch (e) {}

        if (loadedSessions) {
          patch.academicSessions = loadedSessions;
          await syncSessionsToDexie(loadedSessions);
        } else if (dexieData.academicSessions && dexieData.academicSessions.length > 0) {
          patch.academicSessions = dexieData.academicSessions;
          await DatabaseProvider.saveSettings('academicSessions', dexieData.academicSessions).catch(() => {});
        } else {
          const sessionsToSeed = (currentStore.academicSessions && currentStore.academicSessions.length > 0)
            ? currentStore.academicSessions
            : defaultSessions;
          await syncSessionsToDexie(sessionsToSeed);
          await DatabaseProvider.saveSettings('academicSessions', sessionsToSeed).catch(() => {});
          patch.academicSessions = sessionsToSeed;
        }

        // 8. Admission Years
        let loadedYears = null;
        try {
          const fromDb = await DatabaseProvider.getSettings('admissionYears');
          if (Array.isArray(fromDb) && fromDb.length > 0) loadedYears = fromDb;
        } catch (e) {}

        if (loadedYears) {
          patch.admissionYears = loadedYears;
          await syncAdmissionYearsToDexie(loadedYears);
        } else if (dexieData.admissionYears && dexieData.admissionYears.length > 0) {
          patch.admissionYears = dexieData.admissionYears;
          await DatabaseProvider.saveSettings('admissionYears', dexieData.admissionYears).catch(() => {});
        } else {
          const yearsToSeed = (currentStore.admissionYears && currentStore.admissionYears.length > 0)
            ? currentStore.admissionYears
            : defaultAdmissionYears;
          await syncAdmissionYearsToDexie(yearsToSeed);
          await DatabaseProvider.saveSettings('admissionYears', yearsToSeed).catch(() => {});
          patch.admissionYears = yearsToSeed;
        }

        // 9. Other relational modules
        if (dexieData.issuedTestimonials && dexieData.issuedTestimonials.length > 0) patch.issuedTestimonials = dexieData.issuedTestimonials;
        if (dexieData.curriculums && dexieData.curriculums.length > 0) patch.curriculums = dexieData.curriculums;
        {
          const curriculumTombstones = await getCurriculumMappingTombstones();
          let sqliteMappings: any[] | null = null;
          try {
            const fromDb = await DatabaseProvider.getSettings('curriculumMappings');
            if (Array.isArray(fromDb) && fromDb.length > 0) sqliteMappings = fromDb;
          } catch {}
          const rawMappings = (sqliteMappings && sqliteMappings.length > 0)
            ? sqliteMappings
            : (dexieData.curriculumMappings && dexieData.curriculumMappings.length > 0)
            ? dexieData.curriculumMappings
            : currentStore.curriculumMappings;
          const rawMasterSubs = (dexieData.masterSubjects && dexieData.masterSubjects.length > 0)
            ? dexieData.masterSubjects
            : currentStore.masterSubjects;
          const currCheck = ensureNctb2025CurriculumSeed(rawMappings, rawMasterSubs, curriculumTombstones);

          const effectiveInst = patch.institution || currentStore.institution;
          if (effectiveInst?.institutionType && effectiveInst?.institutionSubtype) {
            const prof = getInstitutionProfile(effectiveInst.institutionType, effectiveInst.institutionSubtype);
            const repaired = buildAutomaticCurriculumActivation({
              profile: prof,
              wings: effectiveInst.academicWings,
              approvedSpecializedGroups: effectiveInst.approvedSpecializedGroups,
              academicClasses: patch.academicClasses || currentStore.academicClasses || [],
              academicGroups: patch.academicGroups || currentStore.academicGroups || [],
              existingCurriculums: patch.curriculums || currentStore.curriculums || ALL_CURRICULUM_DEFINITIONS,
              existingMasterSubjects: currCheck.masterSubjects,
              existingMappings: currCheck.curriculumMappings,
              deletedTombstones: curriculumTombstones,
            });
            patch.curriculums = repaired.curriculums;
            patch.masterSubjects = repaired.masterSubjects;
            patch.curriculumMappings = repaired.curriculumMappings;
            patch.subjects = repaired.subjects;

            const needsPersist =
              currCheck.didUpgrade ||
              !(dexieData.curriculums && dexieData.curriculums.length > 0) ||
              repaired.curriculumMappings.length !== (dexieData.curriculumMappings?.length || 0);
            if (needsPersist) {
              await Promise.all([
                syncCurriculumsToDexie(repaired.curriculums).catch(() => {}),
                syncMasterSubjectsToDexie(repaired.masterSubjects).catch(() => {}),
                syncCurriculumMappingsToDexie(repaired.curriculumMappings).catch(() => {}),
              ]);
            }
          } else {
            patch.curriculumMappings = currCheck.curriculumMappings;
            patch.masterSubjects = currCheck.masterSubjects;
            if (currCheck.didUpgrade || currCheck.curriculumMappings.length !== (dexieData.curriculumMappings?.length || 0)) {
              await syncMasterSubjectsToDexie(currCheck.masterSubjects).catch(() => {});
              await syncCurriculumMappingsToDexie(currCheck.curriculumMappings).catch(() => {});
            }
          }
        }
        if (dexieData.examRoutines && dexieData.examRoutines.length > 0) patch.examRoutines = dexieData.examRoutines;
        if (dexieData.classRoutines && dexieData.classRoutines.length > 0) patch.classRoutines = dexieData.classRoutines;
        if (dexieData.syllabi && dexieData.syllabi.length > 0) patch.syllabi = dexieData.syllabi;
        if (dexieData.classTeacherAssignments && dexieData.classTeacherAssignments.length > 0) patch.classTeacherAssignments = dexieData.classTeacherAssignments;
        if (dexieData.subjectTeacherAssignments && dexieData.subjectTeacherAssignments.length > 0) patch.subjectTeacherAssignments = dexieData.subjectTeacherAssignments;
        if (dexieData.payrollMonthlySheets && dexieData.payrollMonthlySheets.length > 0) patch.payrollMonthlySheets = dexieData.payrollMonthlySheets;
        if (dexieData.financialTransactions && dexieData.financialTransactions.length > 0) patch.financialTransactions = dexieData.financialTransactions;
        if (dexieData.followupCampaigns && dexieData.followupCampaigns.length > 0) patch.followupCampaigns = dexieData.followupCampaigns;
        if (dexieData.followupTeams && dexieData.followupTeams.length > 0) patch.followupTeams = dexieData.followupTeams;
        if (dexieData.followupAssignments && dexieData.followupAssignments.length > 0) patch.followupAssignments = dexieData.followupAssignments;
        if (dexieData.followupVisits && dexieData.followupVisits.length > 0) patch.followupVisits = dexieData.followupVisits;

        // 10. Scholarships, Other Scholarships & Exam Settings (non-destructive merge by ID)
        try {
          const mergeById = <T extends { id?: string; updatedAt?: string; createdAt?: string }>(
            a: T[],
            b: T[]
          ): T[] => {
            const map = new Map<string, T>();
            for (const item of [...(a || []), ...(b || [])]) {
              if (!item || typeof item !== 'object' || !item.id) continue;
              const prev = map.get(item.id);
              if (!prev) {
                map.set(item.id, item);
              } else {
                const prevTs = prev.updatedAt || prev.createdAt || '';
                const nextTs = item.updatedAt || item.createdAt || '';
                if (nextTs >= prevTs) map.set(item.id, { ...prev, ...item });
              }
            }
            return Array.from(map.values());
          };

          const fromDbSchol = await DatabaseProvider.getSettings('scholarships');
          const mergedSchol = mergeById(
            Array.isArray(fromDbSchol) ? fromDbSchol : [],
            currentStore.scholarships || []
          );
          if (mergedSchol.length > 0) {
            patch.scholarships = mergedSchol;
            if (!Array.isArray(fromDbSchol) || mergedSchol.length !== fromDbSchol.length) {
              await DatabaseProvider.saveSettings('scholarships', mergedSchol).catch(() => {});
            }
          }

          const fromDbOtherSchol = await DatabaseProvider.getSettings('otherScholarships');
          const mergedOtherSchol = mergeById(
            Array.isArray(fromDbOtherSchol) ? fromDbOtherSchol : [],
            currentStore.otherScholarships || []
          );
          if (mergedOtherSchol.length > 0) {
            patch.otherScholarships = mergedOtherSchol;
            if (
              !Array.isArray(fromDbOtherSchol) ||
              mergedOtherSchol.length !== fromDbOtherSchol.length
            ) {
              await DatabaseProvider.saveSettings('otherScholarships', mergedOtherSchol).catch(
                () => {}
              );
            }
          }

          const fromDbScholSettings = await DatabaseProvider.getSettings('scholarshipSettings');
          if (fromDbScholSettings && typeof fromDbScholSettings === 'object') {
            patch.scholarshipSettings = fromDbScholSettings;
          }
          const fromDbExamTerms = await DatabaseProvider.getSettings('examTerms');
          if (Array.isArray(fromDbExamTerms) && fromDbExamTerms.length > 0) {
            patch.examTerms = fromDbExamTerms;
          } else if (Array.isArray(currentStore.examTerms) && currentStore.examTerms.length > 0) {
            await DatabaseProvider.saveSettings('examTerms', currentStore.examTerms).catch(() => {});
          }
          const fromDbRankingPolicy = await DatabaseProvider.getSettings('examRankingPolicy');
          if (fromDbRankingPolicy && typeof fromDbRankingPolicy === 'object') {
            patch.examRankingPolicy = fromDbRankingPolicy;
          }
          const fromDbRooms = await DatabaseProvider.getSettings('rooms');
          if (Array.isArray(fromDbRooms) && fromDbRooms.length > 0) {
            patch.rooms = fromDbRooms;
          }
          const fromDbGrading = await DatabaseProvider.getSettings('gradingRules');
          if (Array.isArray(fromDbGrading) && fromDbGrading.length > 0) {
            patch.gradingRules = fromDbGrading;
          }
          const fromDbAdmit = await DatabaseProvider.getSettings('admitCardSettings');
          if (fromDbAdmit && typeof fromDbAdmit === 'object') {
            patch.admitCardSettings = fromDbAdmit;
          }
          const fromDbMarksheet = await DatabaseProvider.getSettings('marksheetSettings');
          if (fromDbMarksheet && typeof fromDbMarksheet === 'object') {
            patch.marksheetSettings = fromDbMarksheet;
          }

          // 11. Locations Reconcile & National Database Guarantee
          const defaults = [...defaultDivisions, ...defaultDistricts, ...defaultUpazilas, ...defaultUnions];
          const fromDbLocs = await DatabaseProvider.getSettings('learnedLocations');
          let locsToUse: LocationItem[] = (Array.isArray(fromDbLocs) && fromDbLocs.length > 0)
            ? fromDbLocs
            : (Array.isArray(currentStore.learnedLocations) && currentStore.learnedLocations.length > 0)
              ? currentStore.learnedLocations
              : defaults;

          const existingIds = new Set(locsToUse.map((l: any) => l.id));
          const missing = defaults.filter(d => !existingIds.has(d.id));

          if (missing.length > 0 || locsToUse.length < defaults.length) {
            const mergedMap = new Map<string, LocationItem>();
            defaults.forEach(d => mergedMap.set(d.id, d));
            locsToUse.forEach((l: any) => {
              if (l && l.id) {
                if (!mergedMap.has(l.id)) {
                  mergedMap.set(l.id, l);
                } else {
                  const def = mergedMap.get(l.id)!;
                  mergedMap.set(l.id, { ...def, ...l });
                }
              }
            });
            locsToUse = Array.from(mergedMap.values());
          }

          patch.learnedLocations = locsToUse;
          await DatabaseProvider.saveSettings('learnedLocations', locsToUse).catch(() => {});

          // 12. Master Lookup Tables Hydration (Desktop SQLite & Browser settings parity)
          const { defaultMasterParas, defaultMasterHouseNames, defaultMasterProfessions } = await import('../constants/masterLookups');
          const masterKeys = [
            'masterGenders', 'masterReligions', 'masterBloodGroups', 'masterNationalities',
            'masterMaritalStatuses', 'masterDisabilities', 'masterProfessions', 'masterRelations',
            'masterInstitutions', 'masterBoards', 'masterFacilities', 'masterPublicExams',
            'masterCommitteeTypes', 'masterBankPayments', 'masterParas', 'masterHouseNames'
          ] as const;

          for (const mk of masterKeys) {
            try {
              const fromDbMaster = await DatabaseProvider.getSettings(mk);
              if (Array.isArray(fromDbMaster)) {
                if (mk === 'masterParas') {
                  const seenIds = new Set(fromDbMaster.map((i: any) => i?.id));
                  const missingDefaults = defaultMasterParas.filter(d => !seenIds.has(d.id));
                  patch[mk] = [...fromDbMaster, ...missingDefaults];
                } else if (mk === 'masterProfessions') {
                  const seenIds = new Set(fromDbMaster.map((i: any) => i?.id));
                  const missingDefaults = defaultMasterProfessions.filter(d => d.id === 'prof_na' && !seenIds.has(d.id));
                  patch[mk] = fromDbMaster.length > 0 ? [...fromDbMaster, ...missingDefaults] : defaultMasterProfessions;
                } else if (mk === 'masterHouseNames') {
                  const cur = Array.isArray((currentStore as any)[mk]) ? (currentStore as any)[mk] : defaultMasterHouseNames;
                  const map = new Map<string, any>();
                  [...fromDbMaster, ...cur].forEach((i: any) => { if (i?.id) map.set(i.id, i); });
                  patch[mk] = Array.from(map.values());
                } else if (fromDbMaster.length > 0) {
                  patch[mk] = fromDbMaster;
                }
              }
            } catch {}
          }
        } catch (e) {}

        if (Object.keys(patch).length > 0) {
          useAppStore.setState(patch);
          useAppStore.getState().syncCurriculumToExamSubjects();
        }

        // On Web/PWA (no pre-login SQLite write restriction), run canonical upgrade reconciliation immediately
        if (!isDesktop) {
          try {
            await runCanonicalUpgradeReconciliation({
              getState: () => useAppStore.getState(),
              setState: (p) => useAppStore.setState(p),
            });
          } catch (err) {
            console.warn('[Startup] Web upgrade reconciliation note:', err);
          }
        }

        const isInstitutionConfigured = !!(
          patch.institution?.name?.trim() || 
          useAppStore.getState().institution?.name?.trim()
        );

        if (isInstitutionConfigured) {
          try {
            localStorage.setItem('isOnboarded', 'true');
          } catch (e) {}
          useAuthStore.setState({ isOnboarded: true });
        } else {
          useAuthStore.setState({ isOnboarded: checkIsOnboarded() });
        }
      } catch (err) {
        console.warn('[Startup] Cache pre-hydration note:', err);
      }

      this.setStage('ready');
      console.log('[Startup] Sequence complete. Application Ready.');
      useAuthStore.getState().setHasHydrated(true);
    } catch (e) {
      console.error('[Startup] Sequence failed:', e);
      this.setStage('error');
      useAuthStore.setState({ isOnboarded: checkIsOnboarded() });
      useAuthStore.getState().setHasHydrated(true);
    }
  }

  /**
   * Runs immediately after user authentication in Desktop (Electron) mode.
   * Because pre-login IPC calls to `students`, `staff`, `examResults`, and `system_settings` writes
   * are denied by default-deny session security on existing installations (`auth_users > 0`),
   * this post-login pass guarantees crash-safe SQLite hydration AND runs the canonical
   * pre-upgrade WAL backup + data reconciliation ledger when writes are authorized.
   */
  public async hydrateAuthenticatedDesktopData(): Promise<void> {
    if (!isDesktopApp()) return;
    // Guarantee pre-login startup hydration finishes first so stale Dexie patches
    // can NEVER overwrite post-login reconciled SQLite/canonical state.
    if (this.startupPromise) {
      try {
        await this.startupPromise;
      } catch {
        // non-fatal
      }
    }
    try {
      const currentStore = useAppStore.getState();
      const patch: Record<string, any> = {};

      // 1. Students from SQLite
      try {
        const sqliteStudents = await DatabaseProvider.getAll<any>('students');
        if (Array.isArray(sqliteStudents) && sqliteStudents.length > 0) {
          patch.students = sqliteStudents;
          await syncStudentsToDexie(sqliteStudents).catch(() => {});
        }
      } catch (e) {
        console.warn('[PostLoginHydrate] students read skipped:', e);
      }

      // 2. Staff from SQLite
      try {
        const sqliteStaff = await DatabaseProvider.getAll<any>('staff');
        if (Array.isArray(sqliteStaff) && sqliteStaff.length > 0) {
          patch.staff = sqliteStaff;
          await syncStaffToDexie(sqliteStaff).catch(() => {});
        }
      } catch (e) {
        console.warn('[PostLoginHydrate] staff read skipped:', e);
      }

      // 3. Exam Results from SQLite (tombstone-aware merge so deleted marks NEVER resurrect)
      try {
        const tombstones = await getExamResultTombstones();
        const sqliteResults = await DatabaseProvider.getAll<any>('examResults');
        const dexieData = await hydrateAllDexieData();
        const mergedMap = new Map<string, any>();
        const staleTombstonedIds: string[] = [];

        const registerIfAlive = (r: any) => {
          if (!r?.id) return;
          if (tombstones.has(r.id)) {
            staleTombstonedIds.push(r.id);
            return;
          }
          mergedMap.set(r.id, r);
        };

        for (const r of dexieData.examResults || []) registerIfAlive(r);
        for (const r of currentStore.examResults || []) registerIfAlive(r);
        // SQLite is authoritative for any overlapping non-tombstoned ID
        for (const r of Array.isArray(sqliteResults) ? sqliteResults : []) registerIfAlive(r);

        if (staleTombstonedIds.length > 0) {
          await deleteExamResultsFromDexie(staleTombstonedIds).catch(() => {});
        }

        const merged = Array.from(mergedMap.values());
        patch.examResults = merged;
        if (merged.length > 0) {
          // Backfill any unmirrored live rows to SQLite & Dexie so both stores stay 100% in sync
          const liveSqliteCount = (Array.isArray(sqliteResults) ? sqliteResults : []).filter(
            r => r?.id && !tombstones.has(r.id)
          ).length;
          if (merged.length > liveSqliteCount) {
            await DatabaseProvider.bulkInsertOrReplace('examResults', merged).catch(() => {});
          }
          await syncExamResultsToDexie(merged).catch(() => {});
        }
      } catch (e) {
        console.warn('[PostLoginHydrate] examResults read skipped:', e);
      }

      // 4. Durable Exam & Curriculum Settings from SQLite system_settings
      const settingsKeys = [
        'examTerms',
        'gradingRules',
        'examRankingPolicy',
        'admitCardSettings',
        'marksheetSettings',
        'curriculumMappings'
      ] as const;
      for (const key of settingsKeys) {
        try {
          const val = await DatabaseProvider.getSettings(key);
          if (val !== null && val !== undefined) {
            if (Array.isArray(val)) {
              if (val.length > 0) patch[key] = val;
            } else if (typeof val === 'object') {
              patch[key] = val;
            }
          }
        } catch {
          // ignore individual missing key
        }
      }

      if (Object.keys(patch).length > 0) {
        useAppStore.setState(patch);
      }

      // 5. Run canonical, idempotent Upgrade Reconciliation (WAL backup -> reconcile -> persist -> ledger)
      // Now that the desktop session is authenticated, SQLite writes succeed cleanly on existing PCs!
      await runCanonicalUpgradeReconciliation({
        getState: () => useAppStore.getState(),
        setState: (p) => useAppStore.setState(p),
      });
    } catch (err) {
      console.warn('[PostLoginHydrate] Failed:', err);
    }
  }

  private setStage(stage: StartupStage) {
    this.stage = stage;
    console.log(`[Startup] Stage: ${stage.toUpperCase()}`);
  }
}

export const startupOrchestrator = new Orchestrator();
