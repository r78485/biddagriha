import { Student } from '../types';

export type CanonicalStudentStatus =
  | 'active'
  | 'transferred'
  | 'withdrawn'
  | 'passed_out'
  | 'dropped_out'
  | 'archived'
  | 'inactive';

const INACTIVE_STATUSES = new Set<string>([
  'transferred',
  'withdrawn',
  'tc',
  'tc_issued',
  'passed_out',
  'dropped_out',
  'archived',
  'inactive',
]);

const WITHDRAWN_STATUSES = new Set<string>([
  'transferred',
  'withdrawn',
  'tc',
  'tc_issued',
]);

/**
 * Normalizes legacy mixed-case student status strings into lowercase canonical tokens.
 */
export function normalizeStudentStatus(status?: string | null): CanonicalStudentStatus {
  const normalized = (status || '').trim().toLowerCase();
  if (!normalized || normalized === 'active') return 'active';
  if (normalized === 'transferred' || normalized === 'tc' || normalized === 'tc_issued') {
    return 'transferred';
  }
  if (normalized === 'withdrawn') return 'withdrawn';
  if (normalized === 'passed_out' || normalized === 'graduated') return 'passed_out';
  if (normalized === 'dropped_out') return 'dropped_out';
  if (normalized === 'archived') return 'archived';
  return 'inactive';
}

/**
 * Authoritative predicate determining whether a student is currently active for ongoing academic
 * workflows (attendance, exams, admit cards, seat planning, promotion, active scholarships, KPIs).
 */
export function isActiveStudent(student?: Pick<Student, 'status'> | null): boolean {
  if (!student) return false;
  const raw = (student.status || '').trim().toLowerCase();
  if (!raw || raw === 'active') return true;
  return !INACTIVE_STATUSES.has(raw);
}

/**
 * Determines whether a student has been withdrawn or transferred out via TC.
 */
export function isWithdrawnOrTransferredStudent(student?: Pick<Student, 'status'> | null): boolean {
  if (!student) return false;
  const raw = (student.status || '').trim().toLowerCase();
  return WITHDRAWN_STATUSES.has(raw);
}

export function getStudentStatusLabelBn(status?: string | null): string {
  switch (normalizeStudentStatus(status)) {
    case 'active':
      return 'সক্রিয়';
    case 'transferred':
      return 'বদলি / টিসি প্রাপ্ত';
    case 'withdrawn':
      return 'প্রত্যাহারকৃত';
    case 'passed_out':
      return 'উত্তীর্ণ / প্রাক্তন';
    case 'dropped_out':
      return 'ঝরে পড়া';
    case 'archived':
      return 'সংরক্ষিত';
    default:
      return 'নিষ্ক্রিয়';
  }
}
