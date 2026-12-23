import { describe, it, expect } from 'vitest';
import { BRANDING } from '../constants/branding';
import { APP_CANONICAL_NAME, APP_CONTACT_PHONE } from '../version';
import {
  parseScannedCardIdentifier,
  resolveStudentFromIdentifier,
  parseBiometricLogText,
} from '../utils/biometricAttendance';
import { normalizeBdMobileNumber } from '../services/messagingAdapter';
import {
  createDefaultWebsiteConfig,
  projectPublicWebsiteBundle,
  verifyNoPrivateDataLeakage,
} from '../services/websitePublicProjector';
import { defaultClassRoutineConfig } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { hasRolePermission } from '../security/permissions';
import { DEFAULT_ROLE_PERMISSIONS } from '../data/accessControlDefaults';

describe('Biddyagriho Branding & New Features Verification', () => {
  it('uses updated Biddyagriho branding, Ruhul Amin contact, and Facebook links', () => {
    expect(APP_CANONICAL_NAME).toBe('বিদ্যাগৃহ');
    expect(APP_CONTACT_PHONE).toBe('01719565306');
    expect(BRANDING.appNameBn).toBe('বিদ্যাগৃহ');
    expect(BRANDING.authorNameBn).toBe('রুহুল আমিন');
    expect(BRANDING.phone).toBe('01719565306');
    expect(BRANDING.whatsappChat).toBe('https://wa.me/8801719565306');
    expect(BRANDING.facebookPage).toBe('https://www.facebook.com/profile.php?id=61559696485178');
    expect(BRANDING.facebookGroup).toBe('https://www.facebook.com/share/g/1FaDimNTr7/');
  });

  it('parses ID card QR URLs, JSON payloads, and resolves students by RFID or Biometric ID', () => {
    expect(
      parseScannedCardIdentifier('https://biddalok.edu.bd/verify?id=STD-2026-001&roll=1')
    ).toBe('STD-2026-001');
    expect(parseScannedCardIdentifier('{"studentId":"STD-2026-002"}')).toBe('STD-2026-002');
    expect(parseScannedCardIdentifier('  RFID_889900  ')).toBe('RFID_889900');

    const students: any[] = [
      {
        id: 's1',
        studentId: 'STD-2026-001',
        name: 'Rahim',
        rfidCardUid: 'CARD_A1',
        fingerprintDeviceId: 'BIO_101',
      },
    ];

    expect(resolveStudentFromIdentifier(students, 'card_a1')?.id).toBe('s1');
    expect(resolveStudentFromIdentifier(students, 'BIO_101')?.id).toBe('s1');
    expect(resolveStudentFromIdentifier(students, 'STD-2026-001')?.id).toBe('s1');
  });

  it('parses biometric machine attendance logs cleanly', () => {
    const raw = [
      'StudentID,Timestamp',
      'STD-2026-001,2026-12-23 09:12:00',
      'BIO_102\t2026-12-23 09:20',
    ].join('\n');
    const parsed = parseBiometricLogText(raw);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toEqual({
      identifier: 'STD-2026-001',
      date: '2026-12-23',
      inTime: '09:12:00',
    });
    expect(parsed[1]).toEqual({
      identifier: 'BIO_102',
      date: '2026-12-23',
      inTime: '09:20',
    });
  });

  it('normalizes Bangladeshi mobile numbers for SMS dispatch', () => {
    expect(normalizeBdMobileNumber('01719-565306')).toBe('01719565306');
    expect(normalizeBdMobileNumber('+8801719565306')).toBe('8801719565306');
    expect(normalizeBdMobileNumber('1719565306')).toBe('01719565306');
  });

  it('projects class routine into PublicWebsiteBundle without leaking private keys', () => {
    const websiteConfig = createDefaultWebsiteConfig();
    const bundle = projectPublicWebsiteBundle({
      institution: {
        name: 'Test School',
        nameBn: 'টেস্ট বিদ্যালয়',
        eiin: '123456',
      } as any,
      websiteConfig,
      staff: [
        {
          id: 'st_1',
          name: 'Enamul Hoque',
          nameBn: 'এনামুল হক',
          staffType: 'teaching',
          designation: 'Assistant Teacher',
          designationBn: 'সহকারী শিক্ষক',
          status: 'active',
        } as any,
      ],
      students: [],
      academicClasses: [
        { id: 'cls_six', name: 'Six', nameBn: 'ষষ্ঠ', status: 'active' } as any,
      ],
      classRoutineConfig: defaultClassRoutineConfig,
      classRoutines: [
        {
          id: 'cr_1',
          academicYear: '2026',
          dayOfWeek: 'all',
          teacherId: 'st_1',
          periodId: 'p1',
          classId: 'cls_six',
          subjectNameBn: 'ইংরেজি ১ম',
          updatedAt: new Date().toISOString(),
        },
      ],
    });

    expect(bundle.classRoutine?.entries).toHaveLength(1);
    expect(bundle.classRoutine?.entries[0].teacherNameBn).toBe('এনামুল হক');
    expect(bundle.classRoutine?.entries[0].classNameBn).toBe('ষষ্ঠ');
    expect(bundle.classRoutine?.entries[0].subjectNameBn).toBe('ইংরেজি ১ম');
    expect(bundle.navigation.some((n) => n.pageKey === 'routines')).toBe(true);
    expect(verifyNoPrivateDataLeakage(bundle).safe).toBe(true);
  });

  it('grants teacher role full permissions for fees, exams, attendance, syllabus and bulk SMS', () => {
    expect(hasRolePermission('teacher', 'view:finance')).toBe(true);
    expect(hasRolePermission('teacher', 'finance:create')).toBe(true);
    expect(hasRolePermission('teacher', 'examination:marks_entry')).toBe(true);
    expect(hasRolePermission('teacher', 'examination:tabulation')).toBe(true);
    expect(hasRolePermission('teacher', 'examination:admit_card')).toBe(true);
    expect(hasRolePermission('teacher', 'examination:seat_plan')).toBe(true);
    expect(hasRolePermission('teacher', 'communication:send_sms')).toBe(true);
    expect(DEFAULT_ROLE_PERMISSIONS.teacher).toContain('finance');
  });

  it('auto-creates and resets teacher login accounts linked to HR staffId', async () => {
    const store = useAuthStore.getState();
    const res = await store.upsertStaffLoginAccount({
      staffId: 'stf_test_1',
      name: 'Ruhul Amin',
      nameBn: 'রুহুল আমিন',
      username: 't_ruhul_101',
      password: 'Bg@StrongPass2026',
      role: 'teacher',
      designationId: 'des_asst_teacher',
      designationName: 'সহকারী শিক্ষক',
    });

    expect(res.success).toBe(true);
    expect(res.created).toBe(true);
    expect(res.username).toBe('t_ruhul_101');

    const loginOk = await useAuthStore.getState().login('t_ruhul_101', 'Bg@StrongPass2026');
    expect(loginOk).toBe(true);
    expect(useAuthStore.getState().activeRole).toBe('teacher');
    expect(useAuthStore.getState().currentUser?.staffId).toBe('stf_test_1');
  });
});
