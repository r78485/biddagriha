import { create } from 'zustand';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { User, Role } from '../types';
import { isDesktopApp } from './sqliteBridge';
import { useAppStore } from './useAppStore';
import { DatabaseProvider } from '../db/DatabaseProvider';
import { generateSalt, hashPassword, verifyPassword } from '../utils/security';
import { validatePassword } from '../security/passwordPolicy';
import { recordAuditEvent } from '../security/auditLog';

export interface PasswordResetRequest {
  username?: string;
  eiin: string;
  mobile: string;
  newPassword: string;
}

export interface PasswordResetResult {
  success: boolean;
  username?: string;
  message?: string;
}

export interface AuthState {
  _hasHydrated: boolean;
  isOnboarded: boolean;
  isAuthenticated: boolean;
  sessionToken: string | null;
  currentUser: User | null;
  activeRole: Role | null;
  sessionExpiresAt?: number | null;
  permissions?: string[];
  users: User[];
  removeUser: (id: string) => void;
  updateUserRole: (id: string, role: Role) => void;
  resetAuth: () => void;

  setHasHydrated: (state: boolean) => void;
  setIsOnboarded: (state: boolean) => void;
  setOnboarded: (user: string, pass: string) => Promise<void>;
  hydrateAuthVault: () => Promise<PersistedAuthVault | null>;
  addUser?: (user: {
    username: string;
    name: string;
    role: Role;
    password?: string;
    isActive?: boolean;
    staffId?: string;
    designationId?: string;
    designationName?: string;
    allowedModules?: string[];
  }) => Promise<{ success: boolean; message?: string }>;
  upsertStaffLoginAccount: (params: {
    staffId: string;
    name: string;
    nameBn?: string;
    username: string;
    password: string;
    role: Role;
    designationId?: string;
    designationName?: string;
  }) => Promise<{ success: boolean; username: string; created: boolean; message?: string }>;
  changePassword?: (currentPass: string, newPass: string) => Promise<{ success: boolean; message?: string }>;
  resetPasswordWithVerification: (req: PasswordResetRequest) => Promise<PasswordResetResult>;
  login: (user: string, pass: string, eiin?: string) => Promise<boolean>;
  logout: () => Promise<void>;
}

interface StoredLocalAdminAuth {
  username: string;
  passHash: string;
  salt?: string;
}

export interface PersistedAuthVault {
  localAdminAuth?: StoredLocalAdminAuth | null;
  users?: User[];
  lastUsername?: string;
  updatedAt: string;
}

const LOCAL_ADMIN_AUTH_KEY = 'localAdminAuth';
const LOCAL_USERS_STORAGE_KEY = 'biddalok_auth_users_v1';
const LAST_LOGIN_USERNAME_KEY = 'biddalok_last_login_username';
const AUTH_VAULT_IDB_KEY = 'biddalok_auth_vault_v1';

const BN_DIGIT_MAP: Record<string, string> = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

function normalizeAuthDigits(raw?: string | null): string {
  return String(raw || '')
    .replace(/[০-৯]/g, (d) => BN_DIGIT_MAP[d] || d)
    .replace(/\D/g, '');
}

async function readIdbAuthVault(): Promise<PersistedAuthVault | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const raw = await idbGet<PersistedAuthVault>(AUTH_VAULT_IDB_KEY);
    if (raw && typeof raw === 'object') return raw;
  } catch {
    // ignore if IndexedDB is unavailable in sandboxed environment
  }
  return null;
}

async function writeIdbAuthVault(partial: Partial<PersistedAuthVault>): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const existing = (await readIdbAuthVault()) || { updatedAt: new Date().toISOString() };
    const next: PersistedAuthVault = {
      ...existing,
      ...partial,
      updatedAt: new Date().toISOString(),
    };
    await idbSet(AUTH_VAULT_IDB_KEY, next);
  } catch {
    // non-fatal in environments without IndexedDB
  }
}

export function getRememberedLoginUsername(): string {
  if (typeof localStorage === 'undefined') return '';
  try {
    return (localStorage.getItem(LAST_LOGIN_USERNAME_KEY) || '').trim();
  } catch {
    return '';
  }
}

function rememberLoginUsername(username?: string | null): void {
  const clean = (username || '').trim();
  if (!clean) return;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LAST_LOGIN_USERNAME_KEY, clean);
    } catch {}
  }
  writeIdbAuthVault({ lastUsername: clean }).catch(() => {});
}

function readPersistedUsers(): User[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_USERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((u) => u && typeof u.username === 'string' && typeof u.id === 'string');
    }
  } catch {
    // ignore corrupt storage
  }
  return [];
}

function writePersistedUsers(users: User[]): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LOCAL_USERS_STORAGE_KEY, JSON.stringify(users));
    } catch {
      // ignore storage quota errors
    }
  }
  writeIdbAuthVault({ users }).catch(() => {});
}

function readStoredLocalAdminAuth(): StoredLocalAdminAuth | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LOCAL_ADMIN_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.username === 'string' && typeof parsed.passHash === 'string') {
      return parsed as StoredLocalAdminAuth;
    }
  } catch {
    // ignore corrupt storage
  }
  return null;
}

async function saveHashedLocalAdminAuth(
  username: string,
  password: string
): Promise<{ salt: string; passHash: string }> {
  const salt = generateSalt(16);
  const passHash = await hashPassword(password, salt);
  const record: StoredLocalAdminAuth = { username, salt, passHash };
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LOCAL_ADMIN_AUTH_KEY, JSON.stringify(record));
      localStorage.setItem(LAST_LOGIN_USERNAME_KEY, username);
    } catch {}
  }
  // Persist hashed-only vault durably into IndexedDB so OS/browser restarts that clear localStorage NEVER break login
  await writeIdbAuthVault({ localAdminAuth: record, lastUsername: username });
  // Mirror hashed-only backup to DatabaseProvider as well
  DatabaseProvider.saveSettings('localAdminAuthBackup', record).catch(() => {});
  return { salt, passHash };
}

/**
 * Checks whether the input username matches the stored local admin username (case-insensitive)
 * OR matches the registered Institution EIIN (as promoted on the Login form).
 */
function matchesAdminIdentifier(
  storedUsername: string,
  inputUsername: string,
  institutionEiin?: string
): boolean {
  const cleanStored = (storedUsername || '').trim().toLowerCase();
  const cleanInput = (inputUsername || '').trim().toLowerCase();
  if (!cleanInput) return false;
  if (cleanStored === cleanInput) return true;

  const normInstEiin = normalizeAuthDigits(institutionEiin);
  const normInput = normalizeAuthDigits(inputUsername);
  if (normInstEiin && normInput && normInstEiin === normInput) {
    return true;
  }
  return false;
}

/**
 * Verifies a password against stored localAdminAuth, transparently migrating
 * legacy Base64 records (which lacked a salt) to PBKDF2-SHA-256 on first successful login.
 */
async function verifyAndMigrateLocalAdmin(
  stored: StoredLocalAdminAuth,
  inputUsername: string,
  password: string,
  institutionEiin?: string
): Promise<boolean> {
  if (!matchesAdminIdentifier(stored.username, inputUsername, institutionEiin)) return false;

  // Modern salted PBKDF2-SHA-256 (or legacy SHA-256 with salt)
  if (stored.salt && stored.salt.length > 0) {
    return verifyPassword(password, stored.salt, stored.passHash);
  }

  // One-time safe migration path for legacy browser-only Base64 records (no salt field)
  try {
    if (typeof atob === 'function' && stored.passHash === btoa(password)) {
      await saveHashedLocalAdminAuth(stored.username, password);
      return true;
    }
  } catch {
    // non-latin1 password cannot match legacy btoa
  }
  return false;
}

export const checkIsOnboarded = (): boolean => {
  if (typeof localStorage === 'undefined') return false;
  const stored = localStorage.getItem('isOnboarded');
  if (stored === 'true') return true;
  if (stored === 'false') return false;

  try {
    const inst = useAppStore.getState()?.institution;
    const hasInst = !!(inst?.name && inst.name.trim().length > 0);
    if (hasInst) {
      localStorage.setItem('isOnboarded', 'true');
      return true;
    }
  } catch {
    // ignore
  }
  return false;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  _hasHydrated: false,
  isOnboarded: checkIsOnboarded(),
  isAuthenticated: false,
  sessionToken: null,
  currentUser: null,
  activeRole: null,
  sessionExpiresAt: null,
  permissions: [],
  users: readPersistedUsers(),

  removeUser: (id) =>
    set((s) => {
      const next = s.users.filter((u) => u.id !== id);
      writePersistedUsers(next);
      return { users: next };
    }),
  updateUserRole: (id, role) =>
    set((s) => {
      const next = s.users.map((u) => (u.id === id ? { ...u, role } : u));
      writePersistedUsers(next);
      return { users: next };
    }),

  addUser: async (user) => {
    const cleanUsername = (user.username || '').trim();
    if (!cleanUsername) {
      return { success: false, message: 'Username is required.' };
    }
    if (get().users.some((u) => u.username.toLowerCase() === cleanUsername.toLowerCase())) {
      return { success: false, message: 'Username already exists.' };
    }

    let salt = '';
    let passHash = '';
    if (user.password && user.password.trim().length > 0) {
      const policy = validatePassword(user.password);
      if (!policy.valid) {
        return { success: false, message: policy.reason || 'Password does not meet security policy.' };
      }
      salt = generateSalt(16);
      passHash = await hashPassword(user.password, salt);
    }

    const newUserObj: User = {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      username: cleanUsername,
      name: user.name,
      role: user.role,
      staffId: user.staffId,
      designationId: user.designationId,
      designationName: user.designationName,
      allowedModules: user.allowedModules,
      passHash,
      salt,
      isActive: user.isActive ?? true,
    };
    set((s) => {
      const next = [...s.users, newUserObj];
      writePersistedUsers(next);
      return { users: next };
    });
    return { success: true };
  },

  upsertStaffLoginAccount: async (params) => {
    const cleanUsername = (params.username || '').trim();
    if (!cleanUsername) {
      return { success: false, username: '', created: false, message: 'Username is required.' };
    }
    const policy = validatePassword(params.password);
    if (!policy.valid) {
      return {
        success: false,
        username: cleanUsername,
        created: false,
        message: policy.reason || 'Password does not meet security policy.',
      };
    }

    const existingUsers = get().users;
    const conflict = existingUsers.find(
      (u) =>
        u.username.toLowerCase() === cleanUsername.toLowerCase() &&
        u.staffId !== params.staffId
    );
    if (conflict) {
      return {
        success: false,
        username: cleanUsername,
        created: false,
        message: `Username "${cleanUsername}" is already used by another account.`,
      };
    }

    const salt = generateSalt(16);
    const passHash = await hashPassword(params.password, salt);
    const existingForStaff = existingUsers.find(
      (u) =>
        u.staffId === params.staffId ||
        u.username.toLowerCase() === cleanUsername.toLowerCase()
    );

    if (existingForStaff) {
      const updatedUser: User = {
        ...existingForStaff,
        username: cleanUsername,
        name: params.name,
        nameBn: params.nameBn,
        role: params.role,
        staffId: params.staffId,
        designationId: params.designationId ?? existingForStaff.designationId,
        designationName: params.designationName ?? existingForStaff.designationName,
        salt,
        passHash,
        isActive: true,
        mustChangePassword: false,
      };
      set((s) => {
        const next = s.users.map((u) => (u.id === existingForStaff.id ? updatedUser : u));
        writePersistedUsers(next);
        return { users: next };
      });
      return { success: true, username: cleanUsername, created: false };
    }

    const createdUser: User = {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      username: cleanUsername,
      name: params.name,
      nameBn: params.nameBn,
      role: params.role,
      staffId: params.staffId,
      designationId: params.designationId,
      designationName: params.designationName,
      salt,
      passHash,
      isActive: true,
      mustChangePassword: false,
      createdAt: new Date().toISOString(),
    };
    set((s) => {
      const next = [...s.users, createdUser];
      writePersistedUsers(next);
      return { users: next };
    });
    return { success: true, username: cleanUsername, created: true };
  },

  changePassword: async (currentPass, newPass) => {
    try {
      const cur = get().currentUser;
      if (!cur) {
        return { success: false, message: 'No active authenticated session.' };
      }

      const policy = validatePassword(newPass);
      if (!policy.valid) {
        return { success: false, message: policy.reason || 'New password does not meet security policy.' };
      }

      if (isDesktopApp() && (window as any).desktopApi?.auth?.changePassword) {
        const token = get().sessionToken;
        const res = await (window as any).desktopApi.auth.changePassword(token, currentPass, newPass);
        return res;
      }

      const instEiin = useAppStore.getState()?.institution?.eiin;
      const stored = readStoredLocalAdminAuth();
      if (stored && matchesAdminIdentifier(stored.username, cur.username, instEiin)) {
        const currentOk = await verifyAndMigrateLocalAdmin(stored, cur.username, currentPass, instEiin);
        if (!currentOk) {
          return { success: false, message: 'Current password is incorrect.' };
        }
        const { salt, passHash } = await saveHashedLocalAdminAuth(stored.username, newPass);
        set((s) => {
          const nextUsers = s.users.map((u) =>
            u.username.toLowerCase() === stored.username.toLowerCase()
              ? { ...u, salt, passHash, mustChangePassword: false }
              : u
          );
          writePersistedUsers(nextUsers);
          return {
            currentUser: s.currentUser ? { ...s.currentUser, salt, passHash, mustChangePassword: false } : null,
            users: nextUsers,
          };
        });
        return { success: true };
      }

      const matchedUser = get().users.find(
        (u) => u.username.toLowerCase() === cur.username.toLowerCase()
      );
      if (matchedUser && matchedUser.salt && matchedUser.passHash) {
        const ok = await verifyPassword(currentPass, matchedUser.salt, matchedUser.passHash);
        if (!ok) {
          return { success: false, message: 'Current password is incorrect.' };
        }
        const salt = generateSalt(16);
        const passHash = await hashPassword(newPass, salt);
        set((s) => {
          const nextUsers = s.users.map((u) =>
            u.id === matchedUser.id ? { ...u, salt, passHash, mustChangePassword: false } : u
          );
          writePersistedUsers(nextUsers);
          return {
            currentUser: s.currentUser ? { ...s.currentUser, salt, passHash, mustChangePassword: false } : null,
            users: nextUsers,
          };
        });
        return { success: true };
      }

      return { success: false, message: 'Unable to verify existing credentials.' };
    } catch {
      return { success: false, message: 'Failed to update password.' };
    }
  },

  /**
   * Verified Offline-First & Desktop-Compatible Password Reset.
   * Verifies Institution EIIN and Registered Institution / Headmaster Mobile against authoritative
   * database records before rotating PBKDF2-SHA-256 credentials and logging an audit event.
   */
  resetPasswordWithVerification: async ({ username, eiin, mobile, newPassword }) => {
    try {
      const cleanPass = (newPassword || '').trim();
      const policy = validatePassword(cleanPass);
      if (!policy.valid) {
        return {
          success: false,
          message:
            policy.reason ||
            'নতুন পাসওয়ার্ড কমপক্ষে ১০ অক্ষরের হতে হবে এবং সাধারণ পাসওয়ার্ড ব্যবহার করা যাবে না।',
        };
      }

      if (isDesktopApp() && (window as any).desktopApi?.auth?.resetPassword) {
        const res = await (window as any).desktopApi.auth.resetPassword({
          username: (username || '').trim(),
          eiin: (eiin || '').trim(),
          mobile: (mobile || '').trim(),
          newPassword: cleanPass,
        });
        if (!res?.success) {
          return { success: false, message: res?.error || 'পাসওয়ার্ড রিসেট ব্যর্থ হয়েছে।' };
        }
        const resolvedName = res.username || (username || '').trim() || 'admin';
        rememberLoginUsername(resolvedName);
        return {
          success: true,
          username: resolvedName,
          message: 'পাসওয়ার্ড সফলভাবে রিসেট হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।',
        };
      }

      // Browser / Offline Mode verification against authoritative Institution & HR records
      const appState = useAppStore.getState();
      const inst = appState?.institution;
      const staffList = appState?.staff || [];

      const storedEiin = normalizeAuthDigits(inst?.eiin);
      const inputEiin = normalizeAuthDigits(eiin);
      if (storedEiin && inputEiin !== storedEiin) {
        return {
          success: false,
          message: 'প্রতিষ্ঠানের EIIN নম্বর সঠিক নয়। অনুগ্রহ করে সঠিক EIIN প্রদান করুন।',
        };
      }

      const validMobiles = new Set<string>();
      if (inst?.mobile) validMobiles.add(normalizeAuthDigits(inst.mobile));
      if ((inst as any)?.headmasterMobile) {
        validMobiles.add(normalizeAuthDigits((inst as any).headmasterMobile));
      }
      for (const s of staffList) {
        const isHead =
          s.id === inst?.headmasterStaffId ||
          s.designationId === 'des_head_teacher' ||
          s.designationId === 'des_principal' ||
          s.designation === 'Head Teacher' ||
          s.designation === 'Principal' ||
          s.designationBn === 'প্রধান শিক্ষক' ||
          s.designationBn === 'অধ্যক্ষ';
        if (isHead && (s.mobile || (s as any).phone)) {
          validMobiles.add(normalizeAuthDigits(s.mobile || (s as any).phone));
        }
      }
      validMobiles.delete('');

      const inputMobile = normalizeAuthDigits(mobile);
      if (validMobiles.size > 0) {
        const matchedMobile = Array.from(validMobiles).some(
          (m) => m === inputMobile || (inputMobile.length >= 10 && m.endsWith(inputMobile.slice(-10)))
        );
        if (!matchedMobile) {
          return {
            success: false,
            message: 'প্রতিষ্ঠান বা প্রতিষ্ঠান প্রধানের নিবন্ধিত মোবাইল নম্বর মেলেনি।',
          };
        }
      }

      const storedAdmin = readStoredLocalAdminAuth();
      const cleanInputUser = (username || '').trim();
      const currentUsers = get().users;

      // Determine whether resetting a non-admin registered user or the primary super_admin
      const matchedNonAdmin =
        cleanInputUser &&
        currentUsers.find(
          (u) =>
            u.isActive &&
            u.role !== 'super_admin' &&
            u.username.toLowerCase() === cleanInputUser.toLowerCase()
        );

      if (matchedNonAdmin) {
        const salt = generateSalt(16);
        const passHash = await hashPassword(cleanPass, salt);
        set((s) => {
          const nextUsers = s.users.map((u) =>
            u.id === matchedNonAdmin.id ? { ...u, salt, passHash, mustChangePassword: false } : u
          );
          writePersistedUsers(nextUsers);
          return { users: nextUsers };
        });

        recordAuditEvent({
          eventType: 'AUTH_PASSWORD_RECOVERY_SUCCESS',
          userId: matchedNonAdmin.id,
          username: matchedNonAdmin.username,
          role: matchedNonAdmin.role,
          action: 'AUTH_PASSWORD_RESET',
          status: 'SUCCESS',
          details: { verifiedByEiin: Boolean(storedEiin), verifiedByMobile: validMobiles.size > 0 },
        });

        return {
          success: true,
          username: matchedNonAdmin.username,
          message: 'পাসওয়ার্ড সফলভাবে রিসেট হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।',
        };
      }

      // Reset / recover primary Super Admin account
      const resolvedAdminUsername =
        storedAdmin?.username ||
        (cleanInputUser && !matchesAdminIdentifier('__eiin__', cleanInputUser, inst?.eiin)
          ? cleanInputUser
          : 'admin');

      const { salt, passHash } = await saveHashedLocalAdminAuth(resolvedAdminUsername, cleanPass);
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('isOnboarded', 'true');
      }

      const updatedAdminUser: User = {
        id: 'usr_admin_001',
        username: resolvedAdminUsername,
        name: 'Super Admin',
        role: 'super_admin',
        passHash,
        salt,
        isActive: true,
        mustChangePassword: false,
      };

      set((s) => {
        const exists = s.users.some(
          (u) => u.username.toLowerCase() === resolvedAdminUsername.toLowerCase()
        );
        const nextUsers = exists
          ? s.users.map((u) =>
              u.username.toLowerCase() === resolvedAdminUsername.toLowerCase()
                ? updatedAdminUser
                : u
            )
          : [...s.users, updatedAdminUser];
        writePersistedUsers(nextUsers);
        return { users: nextUsers };
      });

      recordAuditEvent({
        eventType: 'AUTH_PASSWORD_RECOVERY_SUCCESS',
        userId: 'usr_admin_001',
        username: resolvedAdminUsername,
        role: 'super_admin',
        action: 'AUTH_PASSWORD_RESET',
        status: 'SUCCESS',
        details: { verifiedByEiin: Boolean(storedEiin), verifiedByMobile: validMobiles.size > 0 },
      });

      return {
        success: true,
        username: resolvedAdminUsername,
        message: 'পাসওয়ার্ড সফলভাবে রিসেট হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।',
      };
    } catch {
      return { success: false, message: 'পাসওয়ার্ড রিসেট করার সময় একটি ত্রুটি ঘটেছে।' };
    }
  },

  resetAuth: () => set({ isAuthenticated: false, currentUser: null, sessionToken: null, activeRole: null }),

  setHasHydrated: (state) => set({ _hasHydrated: state }),
  setIsOnboarded: (state) => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('isOnboarded', String(state));
    }
    set({ isOnboarded: state });
  },

  setOnboarded: async (user, pass) => {
    const cleanUser = (user || '').trim();
    const policy = validatePassword(pass);
    if (!cleanUser) {
      throw new Error('Administrator username is required.');
    }
    if (!policy.valid) {
      throw new Error(policy.reason || 'Administrator password does not meet security policy.');
    }

    if (isDesktopApp() && (window as any).desktopApi?.auth?.setup) {
      const result = await (window as any).desktopApi.auth.setup(cleanUser, pass);
      if (!result.success) {
        throw new Error(result.error || 'Desktop administrator onboarding failed.');
      }
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('isOnboarded', 'true');
        localStorage.setItem('sessionToken', result.token);
      }
      set({
        isOnboarded: true,
        isAuthenticated: true,
        sessionToken: result.token,
        currentUser: result.user,
        activeRole: result.user.role,
      });
      import('../db/startupOrchestrator').then((m) => m.startupOrchestrator.runStartupSequence()).catch(() => {});
      return;
    }

    // Browser / offline mode: store PBKDF2-SHA-256 salted hash (never plaintext/Base64)
    const { salt, passHash } = await saveHashedLocalAdminAuth(cleanUser, pass);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('isOnboarded', 'true');
    }
    const adminUser: User = {
      id: 'usr_admin_001',
      username: cleanUser,
      name: 'Super Admin',
      role: 'super_admin',
      passHash,
      salt,
      isActive: true,
      mustChangePassword: false,
    };

    set((s) => {
      const nextUsers = s.users.some((u) => u.username.toLowerCase() === cleanUser.toLowerCase())
        ? s.users.map((u) => (u.username.toLowerCase() === cleanUser.toLowerCase() ? adminUser : u))
        : [...s.users, adminUser];
      writePersistedUsers(nextUsers);
      return {
        isOnboarded: true,
        isAuthenticated: true,
        currentUser: adminUser,
        activeRole: 'super_admin',
        users: nextUsers,
      };
    });
  },

  hydrateAuthVault: async () => {
    const vault = await readIdbAuthVault();
    if (!vault) return null;

    if (vault.localAdminAuth && vault.localAdminAuth.username && vault.localAdminAuth.passHash) {
      if (typeof localStorage !== 'undefined' && !readStoredLocalAdminAuth()) {
        try {
          localStorage.setItem(LOCAL_ADMIN_AUTH_KEY, JSON.stringify(vault.localAdminAuth));
          localStorage.setItem('isOnboarded', 'true');
        } catch {}
      }
      if (!get().isOnboarded) {
        set({ isOnboarded: true });
      }
    }

    if (Array.isArray(vault.users) && vault.users.length > 0 && get().users.length === 0) {
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(LOCAL_USERS_STORAGE_KEY, JSON.stringify(vault.users));
        } catch {}
      }
      set({ users: vault.users });
    }

    if (vault.lastUsername && typeof localStorage !== 'undefined' && !getRememberedLoginUsername()) {
      try {
        localStorage.setItem(LAST_LOGIN_USERNAME_KEY, vault.lastUsername);
      } catch {}
    }

    return vault;
  },

  login: async (username, pass, eiin?: string) => {
    try {
      const cleanUser = (username || '').trim();
      if (!cleanUser || !pass) return false;

      const instEiin = eiin || useAppStore.getState()?.institution?.eiin;

      if (isDesktopApp() && (window as any).desktopApi?.auth?.login) {
        const result = await (window as any).desktopApi.auth.login(cleanUser, pass, instEiin);
        if (result.success) {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem('sessionToken', result.token);
          }
          rememberLoginUsername(result.user?.username || cleanUser);
          set({
            isAuthenticated: true,
            sessionToken: result.token,
            currentUser: result.user,
            activeRole: result.user.role,
          });
          // Ensure institution EIIN/mobile stay mirrored in SQLite system_settings for future offline logins
          const curInst = useAppStore.getState()?.institution;
          if (curInst && (curInst.eiin || curInst.name || curInst.nameBn)) {
            DatabaseProvider.saveSettings('institution', curInst).catch(() => {});
          }
          import('../db/startupOrchestrator').then((m) => m.startupOrchestrator.runStartupSequence()).catch(() => {});
          return true;
        }
        return false;
      }

      // Browser / offline mode: read localAdminAuth, auto-recovering from IndexedDB vault or DatabaseProvider if localStorage was cleared on reboot
      let stored = readStoredLocalAdminAuth();
      let vault: PersistedAuthVault | null = null;
      if (!stored) {
        vault = await get().hydrateAuthVault();
        if (vault?.localAdminAuth && vault.localAdminAuth.username && vault.localAdminAuth.passHash) {
          stored = vault.localAdminAuth;
        }
      }
      if (!stored) {
        try {
          const backup = await DatabaseProvider.getSettings('localAdminAuthBackup');
          if (backup && typeof backup.username === 'string' && typeof backup.passHash === 'string') {
            stored = backup as StoredLocalAdminAuth;
            if (typeof localStorage !== 'undefined') {
              localStorage.setItem(LOCAL_ADMIN_AUTH_KEY, JSON.stringify(stored));
            }
            writeIdbAuthVault({ localAdminAuth: stored }).catch(() => {});
          }
        } catch {
          // ignore
        }
      }

      if (stored) {
        const verified = await verifyAndMigrateLocalAdmin(stored, cleanUser, pass, instEiin);
        if (verified) {
          const updated = readStoredLocalAdminAuth() || stored;
          rememberLoginUsername(stored.username);
          set({
            isAuthenticated: true,
            currentUser: {
              id: 'usr_admin_001',
              username: stored.username,
              name: 'Super Admin',
              role: 'super_admin',
              passHash: updated?.passHash || '',
              salt: updated?.salt || '',
              isActive: true,
              mustChangePassword: false,
            },
            activeRole: 'super_admin',
          });
          return true;
        }
      }

      // Ensure users list is also hydrated from IndexedDB vault if localStorage was wiped
      if (get().users.length === 0 && !vault) {
        await get().hydrateAuthVault();
      }

      // Check registered active users in store via PBKDF2 (case-insensitive username + super_admin EIIN alias)
      const matchedUser = get().users.find(
        (u) =>
          u.isActive &&
          (u.username.toLowerCase() === cleanUser.toLowerCase() ||
            (u.role === 'super_admin' && matchesAdminIdentifier(u.username, cleanUser, instEiin))) &&
          u.salt &&
          u.passHash
      );
      if (matchedUser) {
        const ok = await verifyPassword(pass, matchedUser.salt, matchedUser.passHash);
        if (ok) {
          rememberLoginUsername(matchedUser.username);
          set({
            isAuthenticated: true,
            currentUser: matchedUser,
            activeRole: matchedUser.role,
          });
          return true;
        }
      }

      // Strict default-deny: no hardcoded fallback credentials
      return false;
    } catch (e) {
      console.error(e);
      return false;
    }
  },

  logout: async () => {
    try {
      if (typeof window !== 'undefined' && (window as any).desktopApi?.db?.invoke) {
        const outboxCount = await (window as any).desktopApi.db.invoke('getPendingSyncCount');
        if (outboxCount && outboxCount.data && outboxCount.data.count > 0) {
          throw new Error('Unsynced data exists. Please reconnect to sync before logging out to prevent data loss or exposure to other accounts.');
        }
      }
    } catch (err: any) {
      if (err.message.includes('Unsynced data exists')) {
        throw err;
      }
    }

    if (isDesktopApp() && (window as any).desktopApi?.auth?.logout) {
      const token = get().sessionToken;
      if (token) await (window as any).desktopApi.auth.logout(token).catch(() => {});
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('sessionToken');
    }

    // Strict Data Preservation: Logout clears auth session only, never deletes database
    set({ isAuthenticated: false, sessionToken: null, currentUser: null, activeRole: null });
  },
}));
