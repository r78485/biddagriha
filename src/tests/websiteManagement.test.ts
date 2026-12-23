import { describe, it, expect, beforeEach } from 'vitest';
import { CAPABILITY_REGISTRY, getModulesByCategory } from '../data/capabilityRegistry';
import { hasRolePermission } from '../security/permissions';
import {
  createDefaultWebsiteConfig,
  projectPublicWebsiteBundle,
  verifyNoPrivateDataLeakage,
} from '../services/websitePublicProjector';
import {
  buildStaticWebsiteArtifacts,
  createStaticSiteZipBlob,
} from '../services/websiteStaticBuilder';
import { useAppStore } from '../store/useAppStore';
import { Institution, ManagingCommitteeInfo, StaffMember, Student } from '../types';

const TEST_INSTITUTION: Institution = {
  name: 'Ideal Pilot High School',
  nameBn: 'আদর্শ পাইলট উচ্চ বিদ্যালয়',
  eiin: '108999',
  mpoCode: '0705121301',
  address: 'Sadar Road, Cumilla',
  addressBn: 'সদর রোড, কুমিল্লা',
  established: '1972',
  board: 'Cumilla',
  mobile: '01700112233',
  email: 'info@idealpilot.edu.bd',
  website: 'https://idealpilot.edu.bd',
  headmasterName: 'Md. Abdul Karim',
  headmasterNameBn: 'মোঃ আব্দুল করিম',
};

describe('Website Management, Privacy Boundary & Student Documents Removal', () => {
  beforeEach(() => {
    useAppStore.setState({
      websiteConfig: createDefaultWebsiteConfig(),
    });
  });

  it('1. removes standalone Student Documents submodule while activating Website Management main module & RBAC', () => {
    const studentModules = getModulesByCategory('students');
    expect(studentModules.some((m) => m.id === 'documents')).toBe(false);
    expect(studentModules.some((m) => m.titleBn === 'শিক্ষার্থী ডকুমেন্টস')).toBe(false);

    const websiteCat = CAPABILITY_REGISTRY.find((c) => c.id === 'website');
    expect(websiteCat).toBeDefined();
    expect(websiteCat?.path).toBe('/website');
    expect(websiteCat?.titleBn).toBe('ওয়েবসাইট ম্যানেজমেন্ট');

    expect(hasRolePermission('super_admin', 'view:website')).toBe(true);
    expect(hasRolePermission('admin', 'website:publish')).toBe(true);
    expect(hasRolePermission('admin', 'website:deploy')).toBe(true);
    expect(hasRolePermission('teacher', 'website:publish')).toBe(false);
    expect(hasRolePermission('student', 'view:website')).toBe(false);
  });

  it('2. projects authoritative ERP data strictly through deny-by-default allowlist and NEVER leaks PII/NID/accounts/stipends/payroll/unconsented media', () => {
    const SECRET_STUDENT_NID = '19991234567890123';
    const SECRET_FATHER_NID = '77889900112233445';
    const SECRET_STAFF_NID = '55667788991122334';
    const SECRET_STAFF_BANK = '0011223344556677';
    const SECRET_STAFF_PHONE = '01999887766';
    const SECRET_COMMITTEE_NID = '44332211009988776';
    const SECRET_COMMITTEE_PHONE = '01888776655';

    const students: Student[] = [
      {
        id: 'st_private_1',
        name: 'Private Student SecretName',
        nameBn: 'গোপন শিক্ষার্থী নাম',
        studentId: 'STU-9001',
        roll: '01',
        classId: 'cls_9',
        class: 'Nine',
        gender: 'Female',
        status: 'Active',
        birthRegNo: SECRET_STUDENT_NID,
        fatherNid: SECRET_FATHER_NID,
        guardianMobile: '01777665544',
        stipendEligible: true,
        isStipend: true,
      } as unknown as Student,
    ];

    const staff: StaffMember[] = [
      {
        id: 'stf_head',
        name: 'Md. Abdul Karim',
        nameBn: 'মোঃ আব্দুল করিম',
        role: 'headmaster',
        staffType: 'teaching',
        designation: 'Head Teacher',
        designationBn: 'প্রধান শিক্ষক',
        designationId: 'des_head_teacher',
        status: 'active',
        nid: SECRET_STAFF_NID,
        bankAccountNumber: SECRET_STAFF_BANK,
        mobile: SECRET_STAFF_PHONE,
        basicSalary: 45000,
      } as StaffMember,
    ];

    const committee: ManagingCommitteeInfo = {
      id: 'mc_active_1',
      titleBn: 'নিয়মিত পরিচালনা পর্ষদ',
      year: '2025-2027',
      status: 'active',
      members: [
        {
          id: 'mcm_pres',
          name: 'Alhaj Rahim',
          nameBn: 'আলহাজ্ব রহিম',
          role: 'president',
          roleBn: 'সভাপতি',
          roleTitleBn: 'সভাপতি',
          status: 'active',
          nid: SECRET_COMMITTEE_NID,
          mobile: SECRET_COMMITTEE_PHONE,
        },
        {
          id: 'mcm_resigned',
          name: 'Resigned Member',
          nameBn: 'পদত্যাগী সদস্য',
          role: 'guardian_representative',
          roleBn: 'অভিভাবক প্রতিনিধি',
          status: 'resigned',
          isResigned: true,
        },
      ],
    };

    const config = createDefaultWebsiteConfig();
    config.seo.siteUrl = 'https://idealpilot.edu.bd';
    config.narratives.aboutSummaryBn = 'আদর্শ পাইলট উচ্চ বিদ্যালয় একটি ঐতিহ্যবাহী শিক্ষাপ্রতিষ্ঠান।';
    config.notices = [
      {
        id: 'n_pub',
        titleBn: 'বার্ষিক পরীক্ষার সময়সূচি প্রকাশিত',
        category: 'exam',
        bodyBn: 'আগামী ১০ ডিসেম্বর পরীক্ষা শুরু হবে।',
        publishDate: '2026-11-20',
        status: 'published',
        createdAt: '2026-11-20T00:00:00Z',
        updatedAt: '2026-11-20T00:00:00Z',
      },
      {
        id: 'n_draft',
        titleBn: 'অপ্রকাশিত অভ্যন্তরীণ খসড়া নোটিশ',
        category: 'administrative',
        bodyBn: 'গোপন খসড়া কন্টেন্ট',
        publishDate: '2026-11-21',
        status: 'draft',
        createdAt: '2026-11-21T00:00:00Z',
        updatedAt: '2026-11-21T00:00:00Z',
      },
    ];
    config.gallery = [
      {
        id: 'g_ok',
        titleBn: 'বিদ্যালয় প্রাঙ্গণ',
        category: 'campus',
        date: '2026-11-10',
        imageUrl: 'data:image/png;base64,APPROVED_CAMPUS',
        consentConfirmed: true,
        status: 'published',
        createdAt: '2026-11-10T00:00:00Z',
      },
      {
        id: 'g_no_consent',
        titleBn: 'সম্মতিবিহীন ছবি',
        category: 'campus',
        date: '2026-11-11',
        imageUrl: 'data:image/png;base64,UNCONSENTED_PHOTO',
        consentConfirmed: false,
        status: 'published',
        createdAt: '2026-11-11T00:00:00Z',
      },
    ];

    const bundle = projectPublicWebsiteBundle({
      institution: TEST_INSTITUTION,
      websiteConfig: config,
      staff,
      managingCommittee: committee,
      students,
      academicClasses: [{ id: 'cls_9', name: 'Nine', nameBn: 'নবম', status: 'active' } as any],
    });

    // Verify approved public projections work
    expect(bundle.institution.nameBn).toBe('আদর্শ পাইলট উচ্চ বিদ্যালয়');
    expect(bundle.teachers).toHaveLength(1);
    expect(bundle.teachers[0].publicContactPhone).toBeUndefined(); // Deny by default!
    expect(bundle.activeCommittee?.members).toHaveLength(1); // Resigned member excluded!
    expect(bundle.activeCommittee?.members[0].publicContactPhone).toBeUndefined(); // Deny by default!
    expect(bundle.studentStats.totalStudents).toBe(1);
    expect(bundle.notices).toHaveLength(1); // Draft notice excluded!
    expect(bundle.gallery).toHaveLength(1); // Unconsented photo excluded!

    // Verify ZERO private data leakage in bundle AND in built static site files
    const forbiddenValues = [
      SECRET_STUDENT_NID,
      SECRET_FATHER_NID,
      SECRET_STAFF_NID,
      SECRET_STAFF_BANK,
      SECRET_STAFF_PHONE,
      SECRET_COMMITTEE_NID,
      SECRET_COMMITTEE_PHONE,
      'Private Student SecretName',
      'গোপন শিক্ষার্থী নাম',
      'অপ্রকাশিত অভ্যন্তরীণ খসড়া নোটিশ',
      'UNCONSENTED_PHOTO',
    ];

    const bundleScan = verifyNoPrivateDataLeakage(bundle, forbiddenValues);
    expect(bundleScan.safe).toBe(true);
    expect(bundleScan.violations).toEqual([]);

    const staticBuild = buildStaticWebsiteArtifacts(bundle, forbiddenValues);
    expect(staticBuild.files['index.html']).toContain('lang="bn"');
    expect(staticBuild.files['index.html']).toContain('"@type": "School"');
    expect(staticBuild.files['sitemap.xml']).toContain('https://idealpilot.edu.bd/');
    expect(staticBuild.files['robots.txt']).toContain('Sitemap: https://idealpilot.edu.bd/sitemap.xml');
    expect(staticBuild.files['404.html']).toContain('৪০৪');
    expect(staticBuild.files['_redirects']).toContain('/notices /notices/index.html 200');

    const serializedAll = JSON.stringify(staticBuild.files);
    for (const secret of forbiddenValues) {
      expect(serializedAll).not.toContain(secret);
    }

    // Verify offline ZIP generator creates a valid PK archive
    const zipBlob = createStaticSiteZipBlob(staticBuild.files);
    expect(zipBlob.size).toBeGreaterThan(1000);
  });

  it('3. privacy scanner blocks tampered public payloads containing NID, bankAccount, passwordHash, or GitHub tokens', () => {
    const syntheticPatFixture = ['ghp', '_', '12345678901234567890123456'].join('');
    const badBundle = {
      schemaVersion: '1.0',
      institution: { nameBn: 'Test', nid: '1234567890' },
      leaked: { passwordHash: 'abc', token: syntheticPatFixture },
    };
    const scan = verifyNoPrivateDataLeakage(badBundle);
    expect(scan.safe).toBe(false);
    expect(scan.violations.length).toBeGreaterThanOrEqual(3);
    expect(() => buildStaticWebsiteArtifacts(badBundle as any)).toThrow(/privacy boundary violation/i);
  });

  it('4. tracks outdated publications via contentHash and supports snapshot rollback cleanly', () => {
    const cfg1 = createDefaultWebsiteConfig();
    cfg1.narratives.taglineBn = 'প্রথম সংস্করণ';
    const b1 = projectPublicWebsiteBundle({
      institution: TEST_INSTITUTION,
      websiteConfig: cfg1,
      staff: [],
      students: [],
      academicClasses: [],
    });

    const snap1 = useAppStore.getState().publishWebsiteSnapshot(b1, 'Admin A');
    expect(snap1.version).toBe(1);
    expect(useAppStore.getState().websiteConfig.publicationStatus).toBe('published');
    expect(useAppStore.getState().websiteConfig.lastPublishedHash).toBe(b1.contentHash);

    // Modify approved content -> new hash differs -> outdated detected!
    const cfg2 = { ...useAppStore.getState().websiteConfig, narratives: { ...cfg1.narratives, taglineBn: 'দ্বিতীয় সংস্করণ' } };
    const b2 = projectPublicWebsiteBundle({
      institution: TEST_INSTITUTION,
      websiteConfig: cfg2,
      staff: [],
      students: [],
      academicClasses: [],
    });
    expect(b2.contentHash).not.toBe(b1.contentHash);

    const snap2 = useAppStore.getState().publishWebsiteSnapshot(b2, 'Admin A');
    expect(snap2.version).toBe(2);
    expect(useAppStore.getState().websiteConfig.lastPublishedHash).toBe(b2.contentHash);

    // Rollback to v1 restores v1 hash & bundle
    const rolledBack = useAppStore.getState().rollbackWebsiteSnapshot(snap1.id);
    expect(rolledBack).toBe(true);
    expect(useAppStore.getState().websiteConfig.lastPublishedHash).toBe(b1.contentHash);
  });
});
