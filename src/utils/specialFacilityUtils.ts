import { MasterLookupItem, Student } from '../types';
import { defaultMasterFacilities } from '../constants/masterLookups';

const SYSTEM_REQUIRED_FACILITY_IDS = new Set([
  'fac_stipend',
  'fac_revenue_scholarship',
  'fac_special_scholarship',
  'fac_other_scholarship',
]);

/**
 * Ensures newly introduced system scholarship/stipend facility lookup items
 * exist in persisted institution masterFacilities without overwriting custom items.
 */
export function ensureSystemMasterFacilities(
  existingList?: MasterLookupItem[] | null
): MasterLookupItem[] {
  const base = Array.isArray(existingList) && existingList.length > 0
    ? [...existingList]
    : [...defaultMasterFacilities];

  const existingIds = new Set(base.map((item) => item?.id).filter(Boolean));
  const missingDefaults = defaultMasterFacilities.filter(
    (item) => SYSTEM_REQUIRED_FACILITY_IDS.has(item.id) && !existingIds.has(item.id)
  );

  if (missingDefaults.length === 0) return base;

  const stipendIdx = base.findIndex((item) => item?.id === 'fac_stipend');
  if (stipendIdx >= 0) {
    const next = [...base];
    next.splice(stipendIdx + 1, 0, ...missingDefaults);
    return next;
  }
  return [...base, ...missingDefaults];
}

export function isNoneFacilityValue(value?: string | null): boolean {
  if (!value) return true;
  const trimmed = String(value).trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  return (
    lower === 'fac_none' ||
    lower === 'none' ||
    lower === 'general / none' ||
    lower === 'সাধারণ / প্রযোজ্য নয়' ||
    lower === 'সাধারণ / প্রযোজ্য নয়'
  );
}

export function findMasterFacility(
  identifier?: string | null,
  facilities: MasterLookupItem[] = defaultMasterFacilities
): MasterLookupItem | undefined {
  if (!identifier) return undefined;
  const trimmed = String(identifier).trim();
  if (!trimmed) return undefined;
  const lower = trimmed.toLowerCase();
  const list = facilities.length > 0 ? facilities : defaultMasterFacilities;

  return (
    list.find((f) => f.id === trimmed) ||
    list.find((f) => (f.name || '').trim().toLowerCase() === lower) ||
    list.find((f) => (f.nameBn || '').trim().toLowerCase() === lower) ||
    list.find(
      (f) =>
        (f.name || '').toLowerCase().includes(lower) ||
        (f.nameBn || '').includes(trimmed)
    )
  );
}

export function isStipendFacilityItem(item?: MasterLookupItem | null): boolean {
  if (!item) return false;
  if (item.id === 'fac_stipend') return true;
  const combined = `${item.id || ''} ${item.name || ''} ${item.nameBn || ''}`.toLowerCase();
  return combined.includes('stipend') || combined.includes('উপবৃত্তি');
}

export function isRevenueScholarshipFacilityItem(item?: MasterLookupItem | null): boolean {
  if (!item) return false;
  if (item.id === 'fac_revenue_scholarship') return true;
  const combined = `${item.id || ''} ${item.name || ''} ${item.nameBn || ''}`.toLowerCase();
  return combined.includes('revenue') || combined.includes('রাজস্ব বৃত্তি');
}

export function isOtherScholarshipFacilityItem(item?: MasterLookupItem | null): boolean {
  if (!item) return false;
  if (item.id === 'fac_other_scholarship') return true;
  const combined = `${item.id || ''} ${item.name || ''} ${item.nameBn || ''}`.toLowerCase();
  return combined.includes('other scholarship') || combined.includes('অন্যান্য বৃত্তি');
}

export function findStipendFacilityItem(
  facilities?: MasterLookupItem[]
): MasterLookupItem {
  const list = ensureSystemMasterFacilities(facilities);
  return (
    list.find((f) => f.id === 'fac_stipend') ||
    list.find(isStipendFacilityItem) ||
    defaultMasterFacilities.find((f) => f.id === 'fac_stipend')!
  );
}

export function findRevenueScholarshipFacilityItem(
  facilities?: MasterLookupItem[]
): MasterLookupItem {
  const list = ensureSystemMasterFacilities(facilities);
  return (
    list.find((f) => f.id === 'fac_revenue_scholarship') ||
    list.find(isRevenueScholarshipFacilityItem) ||
    defaultMasterFacilities.find((f) => f.id === 'fac_revenue_scholarship')!
  );
}

export function findOtherScholarshipFacilityItem(
  facilities?: MasterLookupItem[]
): MasterLookupItem {
  const list = ensureSystemMasterFacilities(facilities);
  return (
    list.find((f) => f.id === 'fac_other_scholarship') ||
    list.find(isOtherScholarshipFacilityItem) ||
    defaultMasterFacilities.find((f) => f.id === 'fac_other_scholarship')!
  );
}

/**
 * Extracts all canonical special facility IDs assigned to a student,
 * seamlessly supporting both the new multi-select `specialFacilityIds[]`
 * and legacy single `specialFacilityId` / comma-joined `specialFacility`.
 */
export function getStudentFacilityIds(
  student?: Partial<Student> | null,
  facilities?: MasterLookupItem[]
): string[] {
  if (!student) return [];
  const list = ensureSystemMasterFacilities(facilities);
  const seen = new Set<string>();
  const result: string[] = [];

  const pushResolved = (raw?: string | null) => {
    if (!raw || isNoneFacilityValue(raw)) return;
    const trimmed = String(raw).trim();
    if (!trimmed) return;
    const matched = findMasterFacility(trimmed, list);
    const canonical = matched ? matched.id : trimmed;
    if (isNoneFacilityValue(canonical)) return;
    if (!seen.has(canonical)) {
      seen.add(canonical);
      result.push(canonical);
    }
  };

  if (Array.isArray(student.specialFacilityIds)) {
    for (const id of student.specialFacilityIds) {
      pushResolved(id);
    }
  }

  if (student.specialFacilityId) {
    pushResolved(student.specialFacilityId);
  }

  if (Array.isArray(student.specialFacilities)) {
    for (const label of student.specialFacilities) {
      pushResolved(label);
    }
  }

  if (student.specialFacility && result.length === 0) {
    const parts = String(student.specialFacility)
      .split(/[,،|]/)
      .map((p) => p.trim())
      .filter(Boolean);
    for (const part of parts) {
      pushResolved(part);
    }
  } else if (student.specialFacility) {
    // Also check comma-separated legacy strings that may contain an additional facility
    const parts = String(student.specialFacility)
      .split(/[,،|]/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length > 1) {
      for (const part of parts) {
        pushResolved(part);
      }
    }
  }

  return result;
}

/**
 * Returns localized display labels for all special facilities assigned to a student.
 */
export function getStudentFacilityLabels(
  student?: Partial<Student> | null,
  facilities?: MasterLookupItem[],
  isBn: boolean = true
): string[] {
  const list = ensureSystemMasterFacilities(facilities);
  const ids = getStudentFacilityIds(student, list);
  return ids.map((idOrRaw) => {
    const item = findMasterFacility(idOrRaw, list);
    if (!item) return idOrRaw;
    return isBn ? item.nameBn || item.name : item.name || item.nameBn;
  });
}

/**
 * Builds a complete, backward-compatible Student patch for multiple special facilities.
 * Maintains `specialFacilityIds[]` & `specialFacilities[]` alongside legacy
 * `specialFacilityId` (primary) and `specialFacility` (comma-joined display).
 */
export function buildStudentFacilitiesPatch(
  facilityIds: string[],
  facilities?: MasterLookupItem[],
  isBn: boolean = true
): Pick<
  Student,
  'specialFacilityIds' | 'specialFacilities' | 'specialFacilityId' | 'specialFacility'
> {
  const list = ensureSystemMasterFacilities(facilities);
  const seen = new Set<string>();
  const cleanIds: string[] = [];
  const cleanLabels: string[] = [];

  for (const raw of facilityIds || []) {
    if (!raw || isNoneFacilityValue(raw)) continue;
    const matched = findMasterFacility(raw, list);
    const id = matched ? matched.id : String(raw).trim();
    if (!id || isNoneFacilityValue(id) || seen.has(id)) continue;
    seen.add(id);
    cleanIds.push(id);
    cleanLabels.push(
      matched
        ? isBn
          ? matched.nameBn || matched.name
          : matched.name || matched.nameBn
        : id
    );
  }

  return {
    specialFacilityIds: cleanIds,
    specialFacilities: cleanLabels,
    specialFacilityId: cleanIds[0] || '',
    specialFacility: cleanLabels.join(', '),
  };
}

/**
 * Non-destructively adds a facility to a student while preserving ALL existing facilities
 * (e.g., adding Government Stipend never removes Revenue Scholarship or Special Scholarship).
 */
export function addFacilityToStudent(
  student: Partial<Student>,
  targetFacilityId: string,
  facilities?: MasterLookupItem[],
  isBn: boolean = true
): Pick<
  Student,
  'specialFacilityIds' | 'specialFacilities' | 'specialFacilityId' | 'specialFacility'
> {
  const list = ensureSystemMasterFacilities(facilities);
  const currentIds = getStudentFacilityIds(student, list);
  const matched = findMasterFacility(targetFacilityId, list);
  const canonicalTarget = matched ? matched.id : targetFacilityId;

  if (!canonicalTarget || isNoneFacilityValue(canonicalTarget)) {
    return buildStudentFacilitiesPatch(currentIds, list, isBn);
  }

  const nextIds = currentIds.includes(canonicalTarget)
    ? currentIds
    : [...currentIds, canonicalTarget];
  return buildStudentFacilitiesPatch(nextIds, list, isBn);
}

/**
 * Removes ONLY the specified facility (or matching predicate) from a student,
 * leaving all other facilities (e.g., Revenue Scholarship, Merit Scholarship) completely intact.
 */
export function removeFacilityFromStudent(
  student: Partial<Student>,
  targetOrPredicate: string | ((id: string, item?: MasterLookupItem) => boolean),
  facilities?: MasterLookupItem[],
  isBn: boolean = true
): Pick<
  Student,
  'specialFacilityIds' | 'specialFacilities' | 'specialFacilityId' | 'specialFacility'
> {
  const list = ensureSystemMasterFacilities(facilities);
  const currentIds = getStudentFacilityIds(student, list);

  const remainingIds = currentIds.filter((id) => {
    const item = findMasterFacility(id, list);
    if (typeof targetOrPredicate === 'function') {
      return !targetOrPredicate(id, item);
    }
    const targetItem = findMasterFacility(targetOrPredicate, list);
    const canonicalTarget = targetItem ? targetItem.id : targetOrPredicate;
    return id !== canonicalTarget;
  });

  return buildStudentFacilitiesPatch(remainingIds, list, isBn);
}

/**
 * Checks whether a student holds the Government Stipend facility across
 * BOTH multi-select `specialFacilityIds[]` and legacy single fields.
 */
export function studentHasStipendFacility(
  student?: Partial<Student> | null,
  facilities?: MasterLookupItem[]
): boolean {
  if (!student) return false;
  const list = ensureSystemMasterFacilities(facilities);
  const ids = getStudentFacilityIds(student, list);
  for (const id of ids) {
    const item = findMasterFacility(id, list);
    if (item && isStipendFacilityItem(item)) return true;
    const lower = id.toLowerCase();
    if (lower === 'fac_stipend' || lower.includes('stipend') || lower.includes('উপবৃত্তি')) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether a student holds a Revenue / Merit Scholarship facility across
 * BOTH multi-select `specialFacilityIds[]` and legacy fields/flags.
 */
export function studentHasRevenueScholarshipFacility(
  student?: Partial<Student> | null,
  facilities?: MasterLookupItem[]
): boolean {
  if (!student) return false;
  if (student.hasScholarship || student.isScholarship || student.scholarship) return true;
  const list = ensureSystemMasterFacilities(facilities);
  const ids = getStudentFacilityIds(student, list);
  for (const id of ids) {
    const item = findMasterFacility(id, list);
    if (item && isRevenueScholarshipFacilityItem(item)) return true;
  }
  return false;
}
