import { Student, StaffMember, SubCommittee, SubCommitteeMember } from '../types';
import { MANDATORY_DSHE_PRESET_KEYS, STANDARD_COMMITTEE_PRESETS } from '../data/defaultCommitteeData';
import { toBengaliNumber } from './bengaliUtils';

export function calculateUniqueGuardians(students: Student[]): number {
  if (!students || students.length === 0) return 0;
  
  const uniqueKeys = new Set<string>();
  let fallbackCount = 0;

  for (const student of students) {
    let key = '';
    
    // Priority 1: NID
    if (student.fatherNid) {
      key = `nid_${student.fatherNid.trim()}`;
    } 
    // Priority 2: Mobile
    else if (student.fatherMobile) {
      key = `mob_${student.fatherMobile.trim()}`;
    } 
    // Priority 3: Names + Village combination
    else if (student.fatherName || student.motherName) {
      const fName = (student.fatherName || student.fatherNameBn || '').trim().toLowerCase();
      const mName = (student.motherName || student.motherNameBn || '').trim().toLowerCase();
      const village = (student.village || student.villageBn || '').trim().toLowerCase();
      
      if (fName || mName) {
        key = `name_${fName}_${mName}_${village}`;
      }
    }

    if (key) {
      uniqueKeys.add(key);
    } else {
      // If absolutely no guardian info exists, count as unique fallback
      fallbackCount++;
    }
  }

  return uniqueKeys.size + fallbackCount;
}

export function calculateEligibleTeachers(staff: StaffMember[]): number {
  if (!staff || staff.length === 0) return 0;
  // Usually, all active teaching staff are eligible, but we will count active ones.
  // For simplicity, count all staff with 'teacher' role or active status.
  return staff.filter(s => s.status === 'active').length;
}

/**
 * Calculates remaining days of tenure for a committee.
 */
export function calculateTenureDaysRemaining(endDateStr?: string): {
  days: number;
  daysRemaining: number;
  isExpired: boolean;
  isNearExpiry: boolean; // within 60 days
  isExpiringSoon: boolean;
  formattedDaysBn: string;
} {
  if (!endDateStr) {
    return { days: 0, daysRemaining: 0, isExpired: false, isNearExpiry: false, isExpiringSoon: false, formattedDaysBn: 'অনির্দিষ্ট' };
  }

  const end = new Date(endDateStr).getTime();
  const now = new Date().getTime();

  if (isNaN(end)) {
    return { days: 0, daysRemaining: 0, isExpired: false, isNearExpiry: false, isExpiringSoon: false, formattedDaysBn: 'অনির্দিষ্ট' };
  }

  const diffMs = end - now;
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) {
    return {
      days: diffDays,
      daysRemaining: diffDays,
      isExpired: true,
      isNearExpiry: false,
      isExpiringSoon: false,
      formattedDaysBn: 'মেয়াদ উত্তীর্ণ'
    };
  }

  return {
    days: diffDays,
    daysRemaining: diffDays,
    isExpired: false,
    isNearExpiry: diffDays <= 60,
    isExpiringSoon: diffDays <= 60,
    formattedDaysBn: `${toBengaliNumber(diffDays)} দিন বাকি`
  };
}

/**
 * Mandatory DSHE Committee Compliance Meter Calculator
 * Checks 4 mandatory committees:
 * 1. Anti-Bullying (বুলিং ও র্যাগিং প্রতিরোধ)
 * 2. Sexual Harassment Prevention (যৌন হয়রানি প্রতিরোধ)
 * 3. Anti-Drug & Eve-Teasing (মাদক ও ইভটিজিং প্রতিরোধ)
 * 4. Internal Audit (অভ্যন্তরীণ নিরীক্ষা / অডিট)
 */
export interface ComplianceItem {
  key: string;
  nameBn: string;
  isFormed: boolean;
  committeeId?: string;
  memberCount: number;
  hasRuleViolations?: boolean;
  ruleViolationMessage?: string;
}

export function calculateMandatoryCompliance(subCommittees: SubCommittee[] = []): {
  score: number;
  formedCount: number;
  total: number;
  totalMandatory: number;
  percentage: number;
  percent: number;
  items: ComplianceItem[];
  missingCount: number;
  hasRuleViolations: boolean;
  isFullyCompliant: boolean;
} {
  const mandatoryKeys = MANDATORY_DSHE_PRESET_KEYS;
  const items: ComplianceItem[] = [];

  for (const key of mandatoryKeys) {
    const preset = STANDARD_COMMITTEE_PRESETS.find(p => p.presetKey === key);
    const existing = subCommittees.find(
      c => (c.presetKey === key || c.code === key) && c.status === 'active'
    );

    let hasRuleViolations = false;
    let ruleViolationMessage = '';

    if (existing && key === 'sub_comm_sexual_harassment') {
      const validation = validateSexualHarassmentCommittee(existing.members || []);
      if (!validation.isValid) {
        hasRuleViolations = true;
        ruleViolationMessage = validation.message;
      }
    }

    items.push({
      key,
      nameBn: preset?.nameBn || key,
      isFormed: Boolean(existing && existing.status === 'active'),
      committeeId: existing?.id,
      memberCount: existing?.members?.length || 0,
      hasRuleViolations,
      ruleViolationMessage
    });
  }

  const formedCount = items.filter(i => i.isFormed).length;
  const total = items.length;
  const percentage = Math.round((formedCount / total) * 100);
  const anyRuleViolations = items.some(i => i.hasRuleViolations);

  return {
    score: formedCount,
    formedCount,
    total,
    totalMandatory: total,
    percentage,
    percent: percentage,
    items,
    missingCount: total - formedCount,
    hasRuleViolations: anyRuleViolations,
    isFullyCompliant: formedCount === total && !anyRuleViolations
  };
}

/**
 * Validates Sexual Harassment Prevention Committee:
 * Rule 1: Convener / Head MUST be Female.
 * Rule 2: Majority of committee members MUST be Female.
 */
export function validateSexualHarassmentCommittee(members: SubCommitteeMember[]): {
  isValid: boolean;
  isHeadFemale: boolean;
  headIsFemale: boolean;
  isMajorityFemale: boolean;
  majorityIsFemale: boolean;
  femaleRatio: number;
  femaleCount: number;
  totalCount: number;
  totalMembers: number;
  message: string;
  details: string[];
} {
  if (!members || members.length === 0) {
    return {
      isValid: false,
      isHeadFemale: false,
      headIsFemale: false,
      isMajorityFemale: false,
      majorityIsFemale: false,
      femaleRatio: 0,
      femaleCount: 0,
      totalCount: 0,
      totalMembers: 0,
      message: 'কমিটিতে কোনো সদস্য যুক্ত করা হয়নি।',
      details: ['নূন্যতম ৫ জন সদস্য যুক্ত করা আবশ্যক।']
    };
  }

  const convener = members.find(m => m.role === 'convener') || members[0];
  const isHeadFemale = convener?.gender === 'Female';

  const femaleMembers = members.filter(m => m.gender === 'Female');
  const femaleCount = femaleMembers.length;
  const totalCount = members.length;
  const femaleRatio = totalCount > 0 ? femaleCount / totalCount : 0;
  const isMajorityFemale = femaleRatio > 0.5;

  const details: string[] = [];
  if (!isHeadFemale) {
    details.push('আহ্বায়ককে অবশ্যই জ্যেষ্ঠ নারী শিক্ষক হতে হবে (বর্তমানে নারী নন)।');
  }
  if (!isMajorityFemale) {
    details.push(`কমিটির সংখ্যাগরিষ্ঠ সদস্য নারী হতে হবে (বর্তমানে ${toBengaliNumber(totalCount)} জনের মধ্যে ${toBengaliNumber(femaleCount)} জন নারী)।`);
  }

  const isValid = isHeadFemale && isMajorityFemale;

  let message = 'বিধি সম্মত: আহ্বায়ক নারী এবং সংখ্যাগরিষ্ঠ সদস্য নারী।';
  if (!isValid) {
    message = details.join(' ');
  }

  return {
    isValid,
    isHeadFemale,
    headIsFemale: isHeadFemale,
    isMajorityFemale,
    majorityIsFemale: isMajorityFemale,
    femaleRatio,
    femaleCount,
    totalCount,
    totalMembers: totalCount,
    message,
    details
  };
}
