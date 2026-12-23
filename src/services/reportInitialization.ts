import { registerReport } from './reportRegistry';
import { db } from '../db/database';
import { useAppStore } from '../store/useAppStore';
import { isActiveStudent } from '../utils/studentStatus';

export function initializeReports() {
  registerReport({
    id: 'student_class_roster',
    name: 'Active Student Roster',
    nameBn: 'সক্রিয় শিক্ষার্থী তালিকা',
    category: 'student',
    supportedFormats: ['pdf', 'xlsx', 'docx'],
    requiredPermissions: ['view:students'],
    sourceQuery: async () => {
      return (useAppStore.getState().students || []).filter((s) => isActiveStudent(s));
    },
    dtoMapper: (raw: any, language: 'en' | 'bn') => {
      const isBn = language === 'bn';
      return {
        id: raw.studentId,
        name: isBn ? raw.nameBn || raw.name : raw.name,
        class: raw.class || '',
        section: raw.section || '',
        roll: raw.roll || '',
        mobile: raw.guardianMobile || raw.fatherMobile || raw.mobile || '',
      };
    },
  });

  registerReport({
    id: 'staff_list_roster',
    name: 'Staff List Roster',
    nameBn: 'শিক্ষক ও কর্মচারী তালিকা',
    category: 'staff',
    supportedFormats: ['pdf', 'xlsx', 'docx'],
    requiredPermissions: ['view_staff'],
    sourceQuery: async () => {
      return useAppStore.getState().staff || [];
    },
    dtoMapper: (raw: any, language: 'en' | 'bn') => {
      const isBn = language === 'bn';
      return {
        id: raw.customStaffId || raw.id,
        name: isBn ? raw.nameBn || raw.name : raw.name,
        mobile: raw.mobile || '',
        designation: isBn ? raw.designationBn || raw.designation : raw.designation,
        type: isBn && raw.staffType === 'Teaching' ? 'শিক্ষক' : raw.staffType,
      };
    },
  });

  registerReport({
    id: 'committee_members',
    name: 'Managing Committee Members',
    nameBn: 'পরিচালনা পর্ষদ সদস্য তালিকা',
    category: 'committee',
    supportedFormats: ['pdf', 'xlsx', 'docx'],
    requiredPermissions: ['view_committee'],
    sourceQuery: async () => {
      return useAppStore.getState().managingCommittee?.members || [];
    },
    dtoMapper: (raw: any, language: 'en' | 'bn') => {
      const isBn = language === 'bn';
      return {
        name: isBn ? raw.nameBn || raw.name : raw.name,
        mobile: raw.mobile || '',
        role: isBn ? raw.roleBn || raw.role || raw.designationBn || raw.designation : raw.role || raw.designation,
        type: raw.memberType || '',
        status: raw.status || 'Active',
      };
    },
  });

  registerReport({
    id: 'alumni_directory_report',
    name: 'Alumni Directory',
    nameBn: 'প্রাক্তন শিক্ষার্থী ডিরেক্টরি',
    category: 'student',
    supportedFormats: ['pdf', 'xlsx', 'docx'],
    requiredPermissions: ['view:students'],
    sourceQuery: async () => {
      return db.alumniRecords.toArray();
    },
    dtoMapper: (raw: any, language: 'en' | 'bn') => {
      const isBn = language === 'bn';
      return {
        membershipNo: raw.membershipNo || '',
        name: isBn ? raw.nameBn || raw.name : raw.name,
        graduationYear: raw.graduationYear || '',
        passingExam: raw.passingExam || '',
        gpa: raw.gpa || '',
        mobile: raw.mobile || '',
      };
    },
  });
}
