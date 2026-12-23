import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore } from '../store/useAppStore';
import { 
  calculateMandatoryCompliance, 
  validateSexualHarassmentCommittee, 
  calculateTenureDaysRemaining 
} from '../utils/committeeUtils';
import { SubCommittee, SubCommitteeMember, ManagingCommitteeInfo } from '../types';

describe('Committee Governance & Sub-Committees Workspace', () => {
  beforeEach(() => {
    useAppStore.setState({
      subCommittees: [],
      managingCommitteesList: [],
      staff: [],
      students: []
    });
  });

  it('1-Click preset activation populates official presets into subCommittees store', () => {
    const store = useAppStore.getState();
    expect(store.subCommittees.length).toBe(0);

    // Activate 4 presets for academic year 2026 using exact preset keys
    const presetKeysToActivate = ['sub_comm_anti_bullying', 'sub_comm_sexual_harassment', 'sub_comm_finance', 'sub_comm_audit'];
    store.activatePresetSubCommittees('2026', presetKeysToActivate);

    const updated = useAppStore.getState().subCommittees;
    expect(updated.length).toBe(4);
    expect(updated.map(s => s.presetKey)).toContain('sub_comm_anti_bullying');
    expect(updated.map(s => s.presetKey)).toContain('sub_comm_sexual_harassment');
    expect(updated.every(s => s.academicYear === '2026')).toBe(true);
  });

  it('Mandatory DSHE compliance calculation accurately measures mandatory committee coverage', () => {
    // 0 out of 4 mandatory formed
    const emptySubCommittees: SubCommittee[] = [];
    let compliance = calculateMandatoryCompliance(emptySubCommittees);
    expect(compliance.score).toBe(0);
    expect(compliance.total).toBe(4);
    expect(compliance.percentage).toBe(0);
    expect(compliance.isFullyCompliant).toBe(false);

    // Form 2 out of 4 (Anti-Bullying and Internal Audit)
    const store = useAppStore.getState();
    store.activatePresetSubCommittees('2026', ['sub_comm_anti_bullying', 'sub_comm_audit']);
    
    compliance = calculateMandatoryCompliance(useAppStore.getState().subCommittees);
    expect(compliance.score).toBe(2);
    expect(compliance.percentage).toBe(50);
    expect(compliance.isFullyCompliant).toBe(false);

    // Activate all 4 mandatory
    store.activatePresetSubCommittees('2026', ['sub_comm_sexual_harassment', 'sub_comm_anti_drug']);
    
    // Without members meeting sexual harassment rule, hasRuleViolations is true and isFullyCompliant is false
    const tempCompliance = calculateMandatoryCompliance(useAppStore.getState().subCommittees);
    expect(tempCompliance.score).toBe(4);
    expect(tempCompliance.hasRuleViolations).toBe(true);
    expect(tempCompliance.isFullyCompliant).toBe(false);

    // Add compliant members for sexual harassment committee (Female Convener + Majority Female)
    const shCommittee = useAppStore.getState().subCommittees.find(s => s.presetKey === 'sub_comm_sexual_harassment');
    if (shCommittee) {
      store.addSubCommitteeMember(shCommittee.id, {
        id: 'scm-f1',
        subCommitteeId: shCommittee.id,
        sourceType: 'staff',
        name: 'Ms. Fahmida',
        nameBn: 'ফাহমিদা আক্তার',
        role: 'convener',
        roleTitleBn: 'আহ্বায়ক',
        gender: 'Female',
        status: 'active'
      });
      store.addSubCommitteeMember(shCommittee.id, {
        id: 'scm-f2',
        subCommitteeId: shCommittee.id,
        sourceType: 'staff',
        name: 'Ms. Rehana',
        nameBn: 'রেহানা পারভীন',
        role: 'member',
        roleTitleBn: 'সদস্য',
        gender: 'Female',
        status: 'active'
      });
      store.addSubCommitteeMember(shCommittee.id, {
        id: 'scm-m1',
        subCommitteeId: shCommittee.id,
        sourceType: 'staff',
        name: 'Mr. Tareq',
        nameBn: 'তারেক মাহমুদ',
        role: 'member',
        roleTitleBn: 'সদস্য',
        gender: 'Male',
        status: 'active'
      });
    }

    compliance = calculateMandatoryCompliance(useAppStore.getState().subCommittees);
    expect(compliance.score).toBe(4);
    expect(compliance.percentage).toBe(100);
    expect(compliance.hasRuleViolations).toBe(false);
    expect(compliance.isFullyCompliant).toBe(true);
  });

  it('Validates Sexual Harassment Prevention committee rule (Female Convener + Majority Female)', () => {
    // Scenario 1: Male Convener and Male members -> Invalid
    const membersInvalid: SubCommitteeMember[] = [
      {
        id: 'scm-1',
        subCommitteeId: 'sub-sh-1',
        sourceType: 'staff',
        name: 'Mr. Rahman',
        nameBn: 'রহমান সাহেব',
        role: 'convener',
        roleTitleBn: 'আহ্বায়ক',
        roleTitleEn: 'Convener',
        designation: 'সহকারী প্রধান শিক্ষক',
        gender: 'Male',
        status: 'active'
      },
      {
        id: 'scm-2',
        subCommitteeId: 'sub-sh-1',
        sourceType: 'staff',
        name: 'Mr. Karim',
        nameBn: 'করিম সাহেব',
        role: 'member',
        roleTitleBn: 'সদস্য',
        roleTitleEn: 'Member',
        designation: 'সহকারী শিক্ষক',
        gender: 'Male',
        status: 'active'
      }
    ];

    const result1 = validateSexualHarassmentCommittee(membersInvalid);
    expect(result1.isValid).toBe(false);
    expect(result1.isHeadFemale).toBe(false);
    expect(result1.headIsFemale).toBe(false);
    expect(result1.isMajorityFemale).toBe(false);

    // Scenario 2: Female Convener and Majority Female (2 Female, 1 Male) -> Valid
    const membersValid: SubCommitteeMember[] = [
      {
        id: 'scm-1',
        subCommitteeId: 'sub-sh-1',
        sourceType: 'staff',
        name: 'Mrs. Fatema',
        nameBn: 'ফাতেমা বেগম',
        role: 'convener',
        roleTitleBn: 'আহ্বায়ক',
        roleTitleEn: 'Convener',
        designation: 'সিনিয়র শিক্ষক',
        gender: 'Female',
        status: 'active'
      },
      {
        id: 'scm-2',
        subCommitteeId: 'sub-sh-1',
        sourceType: 'staff',
        name: 'Ms. Nasrin',
        nameBn: 'নাসরিন আক্তার',
        role: 'member',
        roleTitleBn: 'সদস্য',
        roleTitleEn: 'Member',
        designation: 'সহকারী শিক্ষক',
        gender: 'Female',
        status: 'active'
      },
      {
        id: 'scm-3',
        subCommitteeId: 'sub-sh-1',
        sourceType: 'staff',
        name: 'Mr. Karim',
        nameBn: 'করিম সাহেব',
        role: 'member_secretary',
        roleTitleBn: 'সদস্য-সচিব',
        roleTitleEn: 'Member Secretary',
        designation: 'সহকারী শিক্ষক',
        gender: 'Male',
        status: 'active'
      }
    ];

    const result2 = validateSexualHarassmentCommittee(membersValid);
    expect(result2.isValid).toBe(true);
    expect(result2.isHeadFemale).toBe(true);
    expect(result2.headIsFemale).toBe(true);
    expect(result2.isMajorityFemale).toBe(true);
    expect(result2.femaleCount).toBe(2);
    expect(result2.totalCount).toBe(3);
  });

  it('Calculates committee tenure countdown and status accurately', () => {
    const today = new Date();
    
    // Future date (45 days ahead)
    const futureDate = new Date(today.getTime() + 45 * 24 * 60 * 60 * 1000);
    const futureIso = futureDate.toISOString().split('T')[0];
    const tenureFuture = calculateTenureDaysRemaining(futureIso);
    expect(tenureFuture.daysRemaining).toBeGreaterThanOrEqual(44);
    expect(tenureFuture.daysRemaining).toBeLessThanOrEqual(46);
    expect(tenureFuture.isExpired).toBe(false);
    expect(tenureFuture.isExpiringSoon).toBe(true); // <= 60 days

    // Past date (expired 10 days ago)
    const pastDate = new Date(today.getTime() - 10 * 24 * 60 * 60 * 1000);
    const pastIso = pastDate.toISOString().split('T')[0];
    const tenurePast = calculateTenureDaysRemaining(pastIso);
    expect(tenurePast.isExpired).toBe(true);
    expect(tenurePast.daysRemaining).toBeLessThan(0);
  });

  it('Clones active sub-committees and managing committee to a new academic year seamlessly', () => {
    const store = useAppStore.getState();

    // Setup year 2025 sub-committee
    const subComm2025: SubCommittee = {
      id: 'sc-2025-1',
      nameBn: 'ভর্তি কমিটি ২০২৫',
      name: 'Admission Committee 2025',
      category: 'academic_internal',
      formationDate: '2025-01-01',
      expiryDate: '2025-12-31',
      academicYear: '2025',
      formationBasis: 'headmaster_order',
      status: 'active',
      isMandatoryProtection: false,
      members: [
        {
          id: 'scm-test-1',
          subCommitteeId: 'sc-2025-1',
          sourceType: 'staff',
          name: 'Teacher 1',
          nameBn: 'শিক্ষক ১',
          role: 'convener',
          roleTitleBn: 'আহ্বায়ক',
          status: 'active'
        }
      ]
    };

    store.addSubCommittee(subComm2025);

    // Setup year 2025 Managing Committee
    const mc2025: ManagingCommitteeInfo = {
      id: 'mc-2025-1',
      year: '2025',
      committeeType: 'regular',
      status: 'active',
      startDate: '2025-01-01',
      endDate: '2025-12-31',
      approvalResolutionNo: 'RES-2025-01',
      approvalDate: '2025-01-05',
      members: [
        {
          id: 'mcm-1',
          name: 'President 2025',
          nameBn: 'সভাপতি ২০২৫',
          role: 'president',
          roleBn: 'সভাপতি',
          designation: 'সভাপতি',
          status: 'active',
          mobile: '01711111111'
        }
      ]
    };
    store.saveManagingCommitteeRecord(mc2025 as any);

    // Clone from source 2025 to target 2026: (targetSession, sourceSession)
    store.cloneCommitteesToNewSession('2026', '2025');

    const state = useAppStore.getState();

    // Check new cloned sub-committee exists for target session 2026
    const clonedSubs = state.subCommittees.filter(s => s.academicYear === '2026');
    expect(clonedSubs.length).toBe(1);
    expect(clonedSubs[0].members.length).toBe(1);
    expect(clonedSubs[0].status).toBe('active');
    expect(clonedSubs[0].nameBn).toBe('ভর্তি কমিটি ২০২৫');

    // Check managing committee cloned for 2026
    const mc2026 = state.managingCommitteesList.find(m => m.year === '2026' || (m as any).session === '2026');
    expect(mc2026).toBeDefined();
    expect(mc2026?.members.length).toBe(1);
  });
});
