import { Student } from '../types';

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Array(base64url: string): Uint8Array {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((base64url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Extracts student ID or RFID UID from raw barcode, RFID reader input, or ID Card QR URL.
 */
export function parseScannedCardIdentifier(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';

  // Support Biddyagriho / Biddalok ID Card QR URL (?id=...)
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      const idParam = parsed.searchParams.get('id') || parsed.searchParams.get('studentId');
      if (idParam) return idParam.trim();
    } catch {
      // fall through
    }
  }

  // Support JSON QR payloads
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const obj = JSON.parse(trimmed);
      const candidate = obj.rfidCardUid || obj.studentId || obj.id;
      if (candidate) return String(candidate).trim();
    } catch {
      // fall through
    }
  }

  return trimmed;
}

/**
 * Resolves an active student by RFID Card UID, Biometric Device ID, Student ID, or internal ID.
 */
export function resolveStudentFromIdentifier(
  students: Student[],
  rawToken: string
): Student | undefined {
  const token = parseScannedCardIdentifier(rawToken);
  if (!token) return undefined;
  const lower = token.toLowerCase();

  return (
    students.find((s) => (s.rfidCardUid || '').trim().toLowerCase() === lower) ||
    students.find((s) => (s.fingerprintDeviceId || '').trim().toLowerCase() === lower) ||
    students.find((s) => (s.studentId || '').trim().toLowerCase() === lower) ||
    students.find((s) => (s.id || '').trim().toLowerCase() === lower)
  );
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(window.PublicKeyCredential) &&
    Boolean(navigator.credentials?.create) &&
    Boolean(navigator.credentials?.get)
  );
}

export async function isPlatformBiometricAvailable(): Promise<boolean> {
  if (!isWebAuthnSupported()) return false;
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/**
 * Registers a WebAuthn biometric credential (Windows Hello / Android Fingerprint / USB FIDO2) for a student.
 */
export async function registerStudentFingerprintWebAuthn(
  student: Student
): Promise<{ credentialId: string }> {
  if (!isWebAuthnSupported()) {
    throw new Error('এই ব্রাউজার বা ডিভাইসে WebAuthn ফিঙ্গারপ্রিন্ট সাপোর্ট নেই।');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const userIdBytes = new TextEncoder().encode(student.id.slice(0, 64));

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: {
        name: 'বিদ্যাগৃহ (Biddyagriho)',
      },
      user: {
        id: userIdBytes,
        name: student.studentId || student.id,
        displayName: student.nameBn || student.name,
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        userVerification: 'required',
        residentKey: 'discouraged',
      },
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('ফিঙ্গারপ্রিন্ট নিবন্ধন বাতিল করা হয়েছে।');
  }

  return {
    credentialId: bufferToBase64Url(credential.rawId),
  };
}

/**
 * Verifies a student's fingerprint via WebAuthn against enrolled students.
 */
export async function verifyStudentFingerprintWebAuthn(
  enrolledStudents: Student[]
): Promise<{ student: Student; credentialId: string }> {
  if (!isWebAuthnSupported()) {
    throw new Error('এই ব্রাউজার বা ডিভাইসে WebAuthn ফিঙ্গারপ্রিন্ট সাপোর্ট নেই।');
  }

  const candidates = enrolledStudents.filter((s) => Boolean(s.fingerprintCredentialId));
  if (candidates.length === 0) {
    throw new Error('কোনো শিক্ষার্থীর ফিঙ্গারপ্রিন্ট এখনো নিবন্ধিত নেই। প্রথমে নিবন্ধন করুন।');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);

  const allowCredentials: PublicKeyCredentialDescriptor[] = candidates.map((s) => ({
    type: 'public-key',
    id: base64UrlToUint8Array(s.fingerprintCredentialId!) as BufferSource,
  }));

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials,
      userVerification: 'required',
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!assertion) {
    throw new Error('ফিঙ্গারপ্রিন্ট যাচাই সম্পন্ন হয়নি।');
  }

  const matchedCredId = bufferToBase64Url(assertion.rawId);
  const matchedStudent = candidates.find((s) => s.fingerprintCredentialId === matchedCredId);
  if (!matchedStudent) {
    throw new Error('নিবন্ধিত শিক্ষার্থীর সাথে ফিঙ্গারপ্রিন্ট মেলেনি।');
  }

  return { student: matchedStudent, credentialId: matchedCredId };
}

export interface ParsedBiometricPunch {
  identifier: string;
  date?: string;
  inTime?: string;
}

/**
 * Parses CSV / TXT / DAT punch logs exported from USB or standalone biometric attendance devices.
 * Supports lines like:
 *   STD-2026-001,2026-12-23 09:15:00
 *   101\t2026-12-23 09:15:00
 *   STD-2026-001
 */
export function parseBiometricLogText(rawText: string): ParsedBiometricPunch[] {
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const punches: ParsedBiometricPunch[] = [];
  for (const line of lines) {
    if (/^(id|student|user|enroll)/i.test(line)) continue; // skip header row
    const parts = line.split(/[,\t;]+/).map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) continue;

    const identifier = parts[0];
    let date: string | undefined;
    let inTime: string | undefined;

    if (parts[1]) {
      const dateMatch = parts[1].match(/(\d{4}-\d{2}-\d{2})/);
      if (dateMatch) date = dateMatch[1];
      const timeMatch = parts[1].match(/(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)/i);
      if (timeMatch) inTime = timeMatch[1];
    }
    if (parts[2] && !inTime) {
      inTime = parts[2];
    }

    punches.push({ identifier, date, inTime });
  }
  return punches;
}

export function playAttendanceBeep(success: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = success ? 880 : 280;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.12 : 0.22));
  } catch {
    // non-fatal
  }
}
