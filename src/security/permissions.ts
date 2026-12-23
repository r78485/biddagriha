import { Role } from '../types';

/**
 * Granular View/Route and Action/Mutation permissions for Biddalok ERP.
 * Strictly adheres to Default-Deny security model.
 */
export type ViewPermission =
  | 'view:dashboard'
  | 'view:students'
  | 'view:academic'
  | 'view:examination'
  | 'view:testimonial'
  | 'view:finance'
  | 'view:hr'
  | 'view:committee'
  | 'view:scholarships'
  | 'view:communication'
  | 'view:activities'
  | 'view:reports'
  | 'view:support'
  | 'view:institution'
  | 'view:website'
  | 'view:system_admin';

export type ActionPermission =
  | 'students:create'
  | 'students:edit'
  | 'students:delete'
  | 'students:import'
  | 'students:export'
  | 'students:promote'
  | 'students:transfer'
  | 'students:discipline'
  | 'students:alumni'
  | 'withdrawal:view'
  | 'withdrawal:create'
  | 'withdrawal:review'
  | 'withdrawal:financial_clear'
  | 'withdrawal:approve'
  | 'withdrawal:issue'
  | 'withdrawal:deliver'
  | 'withdrawal:export_register'
  | 'withdrawal:revoke_correct'
  | 'withdrawal:manage_settings'
  | 'academic:manage'
  | 'examination:marks_entry'
  | 'examination:admit_card'
  | 'examination:seat_plan'
  | 'examination:tabulation'
  | 'testimonial:create'
  | 'testimonial:issue'
  | 'testimonial:edit'
  | 'testimonial:delete'
  | 'testimonial:verify'
  | 'finance:create'
  | 'finance:edit'
  | 'finance:delete'
  | 'finance:view_reports'
  | 'hr:manage_staff'
  | 'hr:attendance'
  | 'hr:payroll'
  | 'hr:id_card'
  | 'committee:manage'
  | 'scholarships:manage'
  | 'scholarships:view_sensitive'
  | 'scholarships:committee_decide'
  | 'communication:send_sms'
  | 'communication:notice'
  | 'cca:manage_master'
  | 'cca:manage_events'
  | 'cca:manage_clubs'
  | 'cca:register_participants'
  | 'cca:enter_scores'
  | 'cca:verify_results'
  | 'cca:approve_publish_results'
  | 'cca:manage_assembly'
  | 'cca:verify_assembly'
  | 'institution:edit_settings'
  | 'institution:edit_branding'
  | 'institution:hostel'
  | 'website:manage'
  | 'website:publish'
  | 'website:deploy'
  | 'backup:export'
  | 'backup:import'
  | 'database:reset'
  | 'users:manage'
  | 'security:audit_view'
  | 'media:upload'
  | 'media:read'
  | 'media:delete';

export type Permission = ViewPermission | ActionPermission;
export type AppRole = Role;
export type { Role };

export const DEFAULT_LEAST_PRIVILEGED_ROLE: Role = 'student';

/**
 * Role-Based Permission Mapping
 * Empty set for undefined/corrupt roles (Default-Deny).
 */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  super_admin: [
    // All views
    'view:dashboard',
    'view:students',
    'view:academic',
    'view:examination',
    'view:testimonial',
    'view:finance',
    'view:hr',
    'view:committee',
    'view:scholarships',
    'view:communication',
    'view:activities',
    'view:reports',
    'view:support',
    'view:institution',
    'view:website',
    'view:system_admin',
    // All actions
    'students:create',
    'students:edit',
    'students:delete',
    'students:import',
    'students:export',
    'students:promote',
    'students:transfer',
    'students:discipline',
    'students:alumni',
    'withdrawal:view',
    'withdrawal:create',
    'withdrawal:review',
    'withdrawal:financial_clear',
    'withdrawal:approve',
    'withdrawal:issue',
    'withdrawal:deliver',
    'withdrawal:export_register',
    'withdrawal:revoke_correct',
    'withdrawal:manage_settings',
    'academic:manage',
    'examination:marks_entry',
    'examination:admit_card',
    'examination:seat_plan',
    'examination:tabulation',
    'testimonial:create',
    'testimonial:issue',
    'testimonial:edit',
    'testimonial:delete',
    'testimonial:verify',
    'finance:create',
    'finance:edit',
    'finance:delete',
    'finance:view_reports',
    'hr:manage_staff',
    'hr:attendance',
    'hr:payroll',
    'hr:id_card',
    'committee:manage',
    'scholarships:manage',
    'scholarships:view_sensitive',
    'scholarships:committee_decide',
    'communication:send_sms',
    'communication:notice',
    'cca:manage_master',
    'cca:manage_events',
    'cca:manage_clubs',
    'cca:register_participants',
    'cca:enter_scores',
    'cca:verify_results',
    'cca:approve_publish_results',
    'cca:manage_assembly',
    'cca:verify_assembly',
    'institution:edit_settings',
    'institution:edit_branding',
    'institution:hostel',
    'website:manage',
    'website:publish',
    'website:deploy',
    'backup:export',
    'backup:import',
    'database:reset',
    'users:manage',
    'security:audit_view',
    'media:upload',
    'media:read',
    'media:delete',
  ],

  admin: [
    'view:dashboard',
    'view:students',
    'view:academic',
    'view:examination',
    'view:testimonial',
    'view:finance',
    'view:hr',
    'view:committee',
    'view:scholarships',
    'view:communication',
    'view:activities',
    'view:reports',
    'view:support',
    'view:institution',
    'view:website',
    // Actions for institutional head/admin (no database:reset or system_admin root)
    'students:create',
    'students:edit',
    'students:delete',
    'students:import',
    'students:export',
    'students:promote',
    'students:transfer',
    'students:discipline',
    'students:alumni',
    'withdrawal:view',
    'withdrawal:create',
    'withdrawal:review',
    'withdrawal:financial_clear',
    'withdrawal:approve',
    'withdrawal:issue',
    'withdrawal:deliver',
    'withdrawal:export_register',
    'withdrawal:revoke_correct',
    'withdrawal:manage_settings',
    'academic:manage',
    'examination:marks_entry',
    'examination:admit_card',
    'examination:seat_plan',
    'examination:tabulation',
    'testimonial:create',
    'testimonial:issue',
    'testimonial:edit',
    'testimonial:delete',
    'testimonial:verify',
    'finance:create',
    'finance:edit',
    'finance:delete',
    'finance:view_reports',
    'hr:manage_staff',
    'hr:attendance',
    'hr:payroll',
    'hr:id_card',
    'committee:manage',
    'scholarships:manage',
    'scholarships:view_sensitive',
    'scholarships:committee_decide',
    'communication:send_sms',
    'communication:notice',
    'cca:manage_master',
    'cca:manage_events',
    'cca:manage_clubs',
    'cca:register_participants',
    'cca:enter_scores',
    'cca:verify_results',
    'cca:approve_publish_results',
    'cca:manage_assembly',
    'cca:verify_assembly',
    'institution:edit_settings',
    'institution:hostel',
    'website:manage',
    'website:publish',
    'website:deploy',
    'backup:export',
    'users:manage',
    'security:audit_view',
    'media:upload',
    'media:read',
    'media:delete',
  ],

  teacher: [
    'view:dashboard',
    'view:students',
    'view:academic',
    'view:examination',
    'view:finance',
    'view:scholarships',
    'view:communication',
    'view:activities',
    'view:reports',
    'view:support',
    // Teacher specific actions (can draft/prepare HSP & TC applications, collect fees, run full exam ops & bulk SMS)
    'students:discipline',
    'students:alumni',
    'withdrawal:view',
    'withdrawal:create',
    'withdrawal:review',
    'scholarships:manage',
    'examination:marks_entry',
    'examination:admit_card',
    'examination:seat_plan',
    'examination:tabulation',
    'finance:create',
    'finance:view_reports',
    'communication:send_sms',
    'communication:notice',
    'cca:manage_events',
    'cca:manage_clubs',
    'cca:register_participants',
    'cca:enter_scores',
    'cca:verify_results',
    'cca:manage_assembly',
    'hr:attendance',
    'media:upload',
    'media:read',
  ],

  accountant: [
    'view:dashboard',
    'view:students',
    'view:finance',
    'view:hr',
    'view:reports',
    'view:support',
    // Accountant actions (can verify financial clearance & export register, NOT approve/issue)
    'withdrawal:view',
    'withdrawal:review',
    'withdrawal:financial_clear',
    'withdrawal:export_register',
    'finance:create',
    'finance:edit',
    'finance:view_reports',
    'hr:payroll',
    'media:read',
  ],

  staff: [
    'view:dashboard',
    'view:students',
    'view:activities',
    'view:support',
    'withdrawal:view',
    'withdrawal:create',
    'withdrawal:deliver',
    'cca:register_participants',
    'cca:manage_assembly',
    'hr:attendance',
    'media:read',
  ],

  student: [],
};

/**
 * Maps module strings (e.g. 'students', 'examination') to required view permissions
 */
export const MODULE_VIEW_PERMISSION_MAP: Record<string, ViewPermission> = {
  dashboard: 'view:dashboard',
  students: 'view:students',
  academic: 'view:academic',
  examination: 'view:examination',
  testimonial: 'view:testimonial',
  finance: 'view:finance',
  hr: 'view:hr',
  committee: 'view:committee',
  scholarships: 'view:scholarships',
  communication: 'view:communication',
  activities: 'view:activities',
  reports: 'view:reports',
  support: 'view:support',
  institution: 'view:institution',
  website: 'view:website',
  system: 'view:system_admin',
};

/**
 * Validates whether a given role holds the requested permission.
 * STRICT DEFAULT-DENY:
 * - If role is null, undefined, empty, or unknown -> false
 * - If allowedModules is provided for a delegated user, the module must be present in allowedModules
 */
export function hasRolePermission(
  role: Role | string | null | undefined,
  permission: Permission,
  allowedModules?: string[]
): boolean {
  if (!role || typeof role !== 'string') {
    return false; // Default-Deny: Unauthenticated or missing role
  }

  const rolePerms = ROLE_PERMISSIONS[role as Role];
  if (!rolePerms || !rolePerms.includes(permission)) {
    return false; // Role does not grant this permission
  }

  // Super-admin always bypasses module restrictions
  if (role === 'super_admin') {
    return true;
  }

  // If fine-grained allowedModules are specified on the user (including an explicit empty array []), enforce them
  if (Array.isArray(allowedModules)) {
    // Determine which module corresponds to this permission
    for (const [modKey, viewPerm] of Object.entries(MODULE_VIEW_PERMISSION_MAP)) {
      if (permission === viewPerm) {
        return allowedModules.includes(modKey);
      }
    }

    // Action permission module mapping check
    const prefix = permission.split(':')[0];
    if (prefix && prefix !== 'support') {
      const mappedModule = prefix === 'examination' ? 'examination'
        : prefix === 'withdrawal' ? 'students'
        : prefix === 'backup' || prefix === 'database' || prefix === 'security' || prefix === 'users' ? 'system'
        : prefix;

      if (!allowedModules.includes(mappedModule)) {
        return false;
      }
    }
  }

  return true;
}
