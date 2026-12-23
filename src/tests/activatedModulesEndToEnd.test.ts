import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, clearAllDexieTables } from '../db/database';
import { useAppStore } from '../store/useAppStore';
import { setSecurityBypassForTesting } from '../security/guard';
import {
  evaluatePromotionCandidates,
  executePromotionBatch,
  rollbackPromotionBatch,
  executeInternalTransfer,
  createDisciplineIncident,
  updateDisciplineIncident,
  deleteDisciplineIncident,
  syncAlumniFromErp,
  saveAlumniRecord,
  deleteAlumniRecord,
  saveHostelBuilding,
  saveHostelRoom,
  allocateHostelSeat,
  vacateHostelSeat,
  generateHostelMonthlyInvoices,
} from '../services/institutionalOperationsService';
import type { Student } from '../types';

const seedState = (patch: Record<string, unknown>) => {
  useAppStore.setState(patch as never);
};

const makeStudent = (id: string, roll: string, overrides: Partial<Student> = {}): Student =>
  ({
    id,
    studentId: `STU-${id}`,
    name: `Student ${id}`,
    nameBn: `শিক্ষার্থী ${id}`,
    gender: 'Male',
    class: 'Class 6',
    classId: 'cls_6',
    section: 'A',
    sectionId: 'sec_a',
    session: '2026',
    sessionId: 'ses_2026',
    roll,
    status: 'active',
    guardianMobile: '01700000000',
    ...overrides,
  }) as unknown as Student;

const getStudent = (id: string) => useAppStore.getState().students.find((s) => s.id === id)!;

describe('Activated ERP Modules — End-to-End Relational Workflows', () => {
  beforeEach(async () => {
    setSecurityBypassForTesting(true);
    await clearAllDexieTables();
    useAppStore.getState().resetToDefaults();
    seedState({
      academicClasses: [
        { id: 'cls_6', name: 'Class 6', nameBn: 'ষষ্ঠ শ্রেণি', orderIndex: 6, status: 'active' },
        { id: 'cls_7', name: 'Class 7', nameBn: 'সপ্তম শ্রেণি', orderIndex: 7, status: 'active' },
        { id: 'cls_10', name: 'Class 10', nameBn: 'দশম শ্রেণি', orderIndex: 10, status: 'active' },
      ],
      academicSections: [
        { id: 'sec_a', name: 'A', nameBn: 'ক' },
        { id: 'sec_b', name: 'B', nameBn: 'খ' },
      ],
      academicSessions: [
        { id: 'ses_2026', name: '2026' },
        { id: 'ses_2027', name: '2027' },
      ],
      academicGroups: [],
      students: [
        makeStudent('s1', '1'),
        makeStudent('s2', '2'),
        makeStudent('s3', '1', { class: 'Class 10', classId: 'cls_10', boardRollNo: '445566' }),
      ],
    });
  });

  it('promotes a class into the next session, writes enrollments, and rolls back cleanly', async () => {
    const items = evaluatePromotionCandidates({
      fromSession: 'ses_2026',
      fromClassId: 'cls_6',
      toSession: 'ses_2027',
      toClassId: 'cls_7',
      rollStrategy: 'sequential',
    });
    expect(items).toHaveLength(2);
    expect(items.every((i) => i.outcome === 'promoted')).toBe(true);

    const batch = await executePromotionBatch({
      fromSession: 'ses_2026',
      toSession: 'ses_2027',
      fromClassId: 'cls_6',
      toClassId: 'cls_7',
      rollStrategy: 'sequential',
      items,
    });

    expect(batch.batchNo).toMatch(/^PRM-\d{4}-0001$/);
    expect(batch.promotedCount).toBe(2);
    expect(getStudent('s1').classId).toBe('cls_7');
    expect(getStudent('s1').session).toBe('2027');

    const enrollments = await db.enrollments.where('studentId').equals('s1').toArray();
    expect(enrollments.find((e) => e.sessionId === 'ses_2026')?.status).toBe('promoted');
    expect(enrollments.find((e) => e.sessionId === 'ses_2027')?.classId).toBe('cls_7');

    await rollbackPromotionBatch(batch.id);
    expect(getStudent('s1').classId).toBe('cls_6');
    expect(getStudent('s1').session).toBe('2026');
    const afterRollback = await db.enrollments.where('studentId').equals('s1').toArray();
    expect(afterRollback.some((e) => e.sessionId === 'ses_2027')).toBe(false);
    expect((await db.promotionBatches.get(batch.id))?.isRolledBack).toBe(true);
    await expect(rollbackPromotionBatch(batch.id)).rejects.toThrow();
  });

  it('graduates a final-year student into the alumni directory', async () => {
    const items = evaluatePromotionCandidates({
      fromSession: 'ses_2026',
      fromClassId: 'cls_10',
      toSession: '2026',
      toClassId: 'GRADUATED',
      rollStrategy: 'keep',
    });
    expect(items).toHaveLength(1);
    expect(items[0].outcome).toBe('graduated');

    const batch = await executePromotionBatch({
      fromSession: 'ses_2026',
      toSession: '2026',
      fromClassId: 'cls_10',
      toClassId: 'GRADUATED',
      rollStrategy: 'keep',
      items,
    });
    expect(batch.graduatedCount).toBe(1);
    expect(getStudent('s3').status).toBe('passed_out');

    const alumni = await db.alumniRecords.where('studentId').equals('s3').toArray();
    expect(alumni).toHaveLength(1);
    expect(alumni[0].boardRollNo).toBe('445566');
    expect(alumni[0].passingExam).toBe('SSC');
  });

  it('executes an internal section transfer with an atomic order number', async () => {
    const records = await executeInternalTransfer({
      reason: 'অভিভাবকের আবেদন',
      items: [
        { studentId: 's1', toSession: 'ses_2026', toClassId: 'cls_6', toSectionId: 'sec_b', toRoll: '15' },
        { studentId: 's2', toSession: 'ses_2026', toClassId: 'cls_6', toSectionId: 'sec_b', toRoll: '16' },
      ],
    });
    expect(records).toHaveLength(2);
    expect(records[0].orderNo).toMatch(/^TRF-\d{4}-0001$/);
    expect(records[0].orderNo).toBe(records[1].orderNo);
    expect(records[0].transferType).toBe('section_change');
    expect(getStudent('s1').sectionId).toBe('sec_b');
    expect(getStudent('s1').roll).toBe('15');
    expect(await db.internalTransfers.count()).toBe(2);

    const enr = await db.enrollments.where('[studentId+sessionId]').equals(['s1', 'ses_2026']).first();
    expect(enr?.sectionId).toBe('sec_b');

    const next = await executeInternalTransfer({
      reason: 'Adjustment',
      items: [{ studentId: 's1', toSession: 'ses_2026', toClassId: 'cls_6', toSectionId: 'sec_a', toRoll: '3' }],
    });
    expect(next[0].orderNo).toMatch(/-0002$/);
  });

  it('records, resolves and deletes discipline incidents with unique case numbers', async () => {
    const base = {
      studentId: 's1',
      incidentDate: '2026-03-10',
      category: 'attendance_truancy' as const,
      severity: 'minor' as const,
      title: 'অনুমতি ছাড়া অনুপস্থিতি',
      description: 'টানা তিন দিন অনুপস্থিত',
      actionTaken: 'verbal_warning' as const,
      guardianNotified: true,
    };
    const first = await createDisciplineIncident(base);
    const second = await createDisciplineIncident({ ...base, studentId: 's2' });
    expect(first.caseNo).not.toBe(second.caseNo);
    expect(first.classId).toBe('cls_6');
    expect(first.status).toBe('open');

    const resolved = await updateDisciplineIncident(first.id, { status: 'resolved', resolutionNote: 'Counselled' });
    expect(resolved.resolvedAt).toBeTruthy();
    expect(resolved.caseNo).toBe(first.caseNo);

    await deleteDisciplineIncident(second.id);
    expect(await db.disciplineRecords.count()).toBe(1);
    await expect(createDisciplineIncident({ ...base, studentId: 'missing' })).rejects.toThrow();
  });

  it('syncs alumni from ERP idempotently without overwriting manual edits', async () => {
    seedState({
      students: [makeStudent('g1', '5', { status: 'passed_out', passingYear: '2025', class: 'Class 10', classId: 'cls_10' })],
    });
    const firstSync = await syncAlumniFromErp();
    expect(firstSync.added).toBe(1);

    const record = (await db.alumniRecords.where('studentId').equals('g1').first())!;
    const edited = await saveAlumniRecord({ ...record, currentOccupation: 'Engineer', mobile: '01811111111' } as never);
    expect(edited.membershipNo).toMatch(/^ALM-2025-0001$/);

    const secondSync = await syncAlumniFromErp();
    expect(secondSync.added).toBe(0);
    expect(secondSync.total).toBe(1);
    const after = (await db.alumniRecords.get(record.id))!;
    expect(after.mobile).toBe('01811111111');

    await deleteAlumniRecord(record.id);
    expect(await db.alumniRecords.count()).toBe(0);
  });

  it('manages hostel capacity, bills residents through double-entry finance, and frees seats', async () => {
    const building = await saveHostelBuilding({
      code: 'bh-1',
      name: 'Boys Hostel',
      nameBn: 'ছাত্রাবাস',
      type: 'boys',
      totalFloors: 2,
      monthlySeatFee: 1500,
      monthlyMealFee: 2500,
      status: 'active',
    });
    expect(building.code).toBe('BH-1');

    const room = await saveHostelRoom({
      buildingId: building.id,
      roomNumber: '101',
      floor: '1',
      roomType: 'shared',
      capacity: 1,
      status: 'available',
    });
    await expect(
      saveHostelRoom({ buildingId: building.id, roomNumber: '101', floor: '1', roomType: 'shared', capacity: 2, status: 'available' })
    ).rejects.toThrow();

    const alloc = await allocateHostelSeat({
      buildingId: building.id,
      roomId: room.id,
      bedNo: 'B1',
      studentId: 's1',
      joinDate: '2026-01-05',
      mealIncluded: true,
    });
    expect(alloc.monthlyFee).toBe(4000);
    expect((await db.hostelRooms.get(room.id))?.status).toBe('full');

    await expect(
      allocateHostelSeat({ buildingId: building.id, roomId: room.id, bedNo: 'B2', studentId: 's2', joinDate: '2026-01-05', mealIncluded: false })
    ).rejects.toThrow();

    const billing = await generateHostelMonthlyInvoices('2026-02');
    expect(billing.billedCount).toBe(1);
    expect(billing.totalBilledBdt).toBe(4000);

    const invoices = await db.invoices.where('studentId').equals('s1').toArray();
    expect(invoices).toHaveLength(1);
    expect(invoices[0].totalAmountMinor).toBe(400000);

    const lines = await db.journalLines.toArray();
    const debit = lines.reduce((s, l) => s + (l.debitMinor || 0), 0);
    const credit = lines.reduce((s, l) => s + (l.creditMinor || 0), 0);
    expect(debit).toBe(400000);
    expect(credit).toBe(debit);

    const repeat = await generateHostelMonthlyInvoices('2026-02');
    expect(repeat.billedCount).toBe(0);
    expect(repeat.skippedCount).toBe(1);

    await vacateHostelSeat(alloc.id, '2026-03-01');
    expect((await db.hostelRooms.get(room.id))?.status).toBe('available');
    await expect(vacateHostelSeat(alloc.id)).rejects.toThrow();
  });
});
