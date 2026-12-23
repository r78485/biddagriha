import { create } from 'zustand';
import { db } from '../db/database';
import { StudentAttendance } from '../types';

interface StudentAttendanceStore {
  attendanceRecords: StudentAttendance[];
  loadAttendance: (classId: string, sectionId: string, date: string) => Promise<void>;
  saveAttendance: (records: StudentAttendance[]) => Promise<void>;
  loading: boolean;
  error: string | null;
}

export const useStudentAttendanceStore = create<StudentAttendanceStore>((set, get) => ({
  attendanceRecords: [],
  loading: false,
  error: null,

  loadAttendance: async (classId, sectionId, date) => {
    set({ loading: true, error: null });
    try {
      const records = await db
        .table<StudentAttendance>('studentAttendance')
        .where('date')
        .equals(date)
        .filter((r) => {
          if (r.classId !== classId) return false;
          if (!sectionId || sectionId === 'all') return true;
          return !r.sectionId || r.sectionId === 'all' || r.sectionId === sectionId;
        })
        .toArray();
      set({ attendanceRecords: records, loading: false });
    } catch (error) {
      console.error('Failed to load attendance:', error);
      set({ error: 'Failed to load attendance records.', loading: false });
    }
  },

  saveAttendance: async (records) => {
    set({ loading: true, error: null });
    try {
      await db.transaction('rw', db.table('studentAttendance'), async () => {
        await db.table('studentAttendance').bulkPut(records);
      });

      const current = get().attendanceRecords;
      const updated = [...current];
      records.forEach((r) => {
        const idx = updated.findIndex(
          (u) => u.studentId === r.studentId && u.date === r.date
        );
        if (idx >= 0) updated[idx] = r;
        else updated.push(r);
      });

      set({ attendanceRecords: updated, loading: false });
    } catch (error) {
      console.error('Failed to save attendance:', error);
      set({ error: 'Failed to save attendance records.', loading: false });
    }
  },
}));
