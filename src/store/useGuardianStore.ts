import { create } from 'zustand';
import { db } from '../db/database';
import { Student } from '../types';
import { generateId } from '../utils/generateId';
import { isActiveStudent } from '../utils/studentStatus';

export interface Guardian {
  id: string;
  name: string;
  nameBn?: string;
  primaryContact: string;
  relation: string;
  nid?: string;
  occupation?: string;
  address?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentGuardian {
  id: string;
  studentId: string;
  guardianId: string;
  relation: string;
  isEmergencyContact: boolean;
  isPrimary: boolean;
}

interface GuardianStore {
  guardians: Guardian[];
  studentGuardians: StudentGuardian[];
  loadGuardians: () => Promise<void>;
  saveGuardian: (guardian: Guardian, studentLinks: StudentGuardian[]) => Promise<void>;
  deleteGuardian: (guardianId: string) => Promise<void>;
  syncFromStudents: (students: Student[]) => Promise<{ added: number; linked: number }>;
  loading: boolean;
  error: string | null;
}

export const useGuardianStore = create<GuardianStore>((set, get) => ({
  guardians: [],
  studentGuardians: [],
  loading: false,
  error: null,

  loadGuardians: async () => {
    set({ loading: true, error: null });
    try {
      const g = await db.table<Guardian>('guardians').toArray();
      const sg = await db.table<StudentGuardian>('student_guardians').toArray();
      set({ guardians: g, studentGuardians: sg, loading: false });
    } catch {
      set({ error: 'Failed to load guardians.', loading: false });
    }
  },

  saveGuardian: async (guardian, studentLinks) => {
    set({ loading: true, error: null });
    try {
      await db.transaction(
        'rw',
        db.table('guardians'),
        db.table('student_guardians'),
        async () => {
          await db.table('guardians').put(guardian);
          const existingLinks = await db
            .table<StudentGuardian>('student_guardians')
            .where('guardianId')
            .equals(guardian.id)
            .toArray();
          const existingIds = existingLinks.map((l) => l.id);
          if (existingIds.length > 0) {
            await db.table('student_guardians').bulkDelete(existingIds);
          }
          if (studentLinks.length > 0) {
            await db.table('student_guardians').bulkPut(studentLinks);
          }
        }
      );
      await get().loadGuardians();
    } catch (error) {
      console.error(error);
      set({ error: 'Failed to save guardian.', loading: false });
    }
  },

  deleteGuardian: async (guardianId) => {
    set({ loading: true, error: null });
    try {
      await db.transaction(
        'rw',
        db.table('guardians'),
        db.table('student_guardians'),
        async () => {
          await db.table('guardians').delete(guardianId);
          const existingLinks = await db
            .table<StudentGuardian>('student_guardians')
            .where('guardianId')
            .equals(guardianId)
            .toArray();
          if (existingLinks.length > 0) {
            await db
              .table('student_guardians')
              .bulkDelete(existingLinks.map((l) => l.id));
          }
        }
      );
      await get().loadGuardians();
    } catch (error) {
      console.error(error);
      set({ error: 'Failed to delete guardian.', loading: false });
    }
  },

  syncFromStudents: async (students) => {
    set({ loading: true, error: null });
    let added = 0;
    let linked = 0;
    try {
      const existingGuardians = await db.table<Guardian>('guardians').toArray();
      const existingLinks = await db
        .table<StudentGuardian>('student_guardians')
        .toArray();

      const byPhone = new Map<string, Guardian>();
      existingGuardians.forEach((g) => {
        if (g.primaryContact) byPhone.set(g.primaryContact.trim(), g);
      });

      const linkKeys = new Set(
        existingLinks.map((l) => `${l.studentId}_${l.guardianId}`)
      );

      const newGuardians: Guardian[] = [];
      const newLinks: StudentGuardian[] = [];
      const now = new Date().toISOString();

      for (const st of students) {
        if (!isActiveStudent(st)) continue;
        const phone = (
          st.guardianMobile ||
          st.fatherMobile ||
          st.motherMobile ||
          st.mobile ||
          ''
        ).trim();
        const name = (
          st.guardianName ||
          st.fatherNameBn ||
          st.fatherName ||
          st.motherNameBn ||
          st.motherName ||
          ''
        ).trim();
        if (!phone || !name) continue;

        const relation = st.guardianRelation || (st.guardianName ? 'Guardian' : 'Father');
        let guardian = byPhone.get(phone);
        if (!guardian) {
          guardian = {
            id: generateId('grd_'),
            name,
            primaryContact: phone,
            relation,
            nid: st.guardianNid || st.fatherNid,
            occupation: st.guardianProfession || st.fatherProfession,
            address:
              st.presentAddress ||
              [st.villageBn || st.village, st.upazilaBn || st.upazila, st.districtBn || st.district]
                .filter(Boolean)
                .join(', '),
            createdAt: now,
            updatedAt: now,
          };
          byPhone.set(phone, guardian);
          newGuardians.push(guardian);
          added += 1;
        }

        const key = `${st.id}_${guardian.id}`;
        if (!linkKeys.has(key)) {
          linkKeys.add(key);
          newLinks.push({
            id: generateId('sg_'),
            studentId: st.id,
            guardianId: guardian.id,
            relation,
            isEmergencyContact: true,
            isPrimary: true,
          });
          linked += 1;
        }
      }

      await db.transaction(
        'rw',
        db.table('guardians'),
        db.table('student_guardians'),
        async () => {
          if (newGuardians.length > 0) await db.table('guardians').bulkPut(newGuardians);
          if (newLinks.length > 0) await db.table('student_guardians').bulkPut(newLinks);
        }
      );

      await get().loadGuardians();
      return { added, linked };
    } catch (error) {
      console.error(error);
      set({ error: 'Failed to sync guardians.', loading: false });
      return { added: 0, linked: 0 };
    }
  },
}));
