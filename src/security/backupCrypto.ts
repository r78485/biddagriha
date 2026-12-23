/**
 * Authenticated Encryption & Cryptographic Verification Engine for Biddalok Backups
 *
 * Security Properties:
 * - AES-256-GCM authenticated encryption (128-bit authentication tag).
 * - PBKDF2-SHA-256 key derivation with 100,000 iterations.
 * - Fresh CSPRNG salt (16 bytes) and IV (12 bytes) per backup archive.
 * - End-to-end plaintext SHA-256 integrity checksum + immediate decrypt dry-run.
 * - Non-decrypting outer envelope inspector for instant manifest preview.
 * - Mandatory user-provided encryption passphrase (no static fallback key for new exports).
 * - Explicit legacy decryption migration adapter for pre-1.1.0 archives.
 */

import {
  BackupPayload,
  BackupManifest,
  EncryptedBackupEnvelope,
  BackupEnvelopeInspection,
} from '../types/backup';

const LEGACY_SYSTEM_BACKUP_PHRASE = 'BIDDALOK-ERP-CANONICAL-2026-SYSTEM-KEY';
const PBKDF2_ITERATIONS = 100000;
const AES_KEY_LENGTH = 256;
const GCM_TAG_LENGTH = 128;
export const BACKUP_MAGIC = 'BIDDALOK_ENCRYPTED_BACKUP_V5';
const LEGACY_XOR_KEY = 'BD-ERP-2026-SECURE-BACKUP-KEY-V1';

export const MIN_BACKUP_PASSPHRASE_LENGTH = 8;

export interface DecryptBackupOptions {
  /**
   * Explicitly allow migrating legacy pre-1.1.0 passwordless/XOR backups.
   * Defaults to false so modern encrypted backups require the user's passphrase.
   */
  allowLegacyFallback?: boolean;
}

function getSubtleCrypto(): SubtleCrypto {
  if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
    return globalThis.crypto.subtle;
  }
  if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
    return window.crypto.subtle;
  }
  throw new Error('WebCrypto SubtleCrypto is not available in the current runtime environment.');
}

function encodeUtf8(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

function decodeUtf8(buf: ArrayBuffer | Uint8Array): string {
  return new TextDecoder().decode(buf);
}

export function uint8ArrayToHex(arr: Uint8Array): string {
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function hexToUint8Array(hex: string): Uint8Array {
  const cleanHex = hex.trim();
  if (cleanHex.length % 2 !== 0) {
    throw new Error('Invalid hexadecimal string');
  }
  const bytes = new Uint8Array(cleanHex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(cleanHex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  const CHUNK_SIZE = 0x8000;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const slice = bytes.subarray(i, Math.min(i + CHUNK_SIZE, bytes.length));
    let str = '';
    for (let j = 0; j < slice.length; j++) {
      str += String.fromCharCode(slice[j]);
    }
    chunks.push(str);
  }
  return btoa(chunks.join(''));
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.trim();
  if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
    const buf = Buffer.from(clean, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  return uint8ArrayToBase64(new Uint8Array(buffer));
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const bytes = base64ToUint8Array(base64);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function computeSha256(data: string): Promise<string> {
  const subtle = getSubtleCrypto();
  const buffer = encodeUtf8(data);
  const hashBuffer = await subtle.digest('SHA-256', buffer);
  return uint8ArrayToHex(new Uint8Array(hashBuffer));
}

export async function computeBytesSha256(bytes: Uint8Array): Promise<string> {
  const subtle = getSubtleCrypto();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const hashBuffer = await subtle.digest('SHA-256', copy.buffer);
  return uint8ArrayToHex(new Uint8Array(hashBuffer));
}

export function validateBackupPassphrase(password?: string): { valid: boolean; reason?: string } {
  const trimmed = (password || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      reason: `A backup encryption passphrase of at least ${MIN_BACKUP_PASSPHRASE_LENGTH} characters is required.`,
    };
  }
  if (trimmed.length < MIN_BACKUP_PASSPHRASE_LENGTH) {
    return {
      valid: false,
      reason: `Backup passphrase must be at least ${MIN_BACKUP_PASSPHRASE_LENGTH} characters long.`,
    };
  }
  if (trimmed === LEGACY_SYSTEM_BACKUP_PHRASE || trimmed === LEGACY_XOR_KEY) {
    return {
      valid: false,
      reason: 'Default system keys are prohibited. Provide a unique institution-specific passphrase.',
    };
  }
  return { valid: true };
}

export function generateEphemeralBackupPassphrase(): string {
  const bytes = new Uint8Array(24);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
    return uint8ArrayToHex(bytes);
  }
  throw new Error('CSPRNG (getRandomValues) is not available');
}

/**
 * Generates a CSPRNG-backed, human-transcribable 80-bit passphrase (e.g., BDLK-7F4K-9M2P-X8Q3-5W6R).
 */
export function generateStrongReadablePassphrase(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // unambiguous charset (no 0/O/1/I)
  const randomBytes = new Uint8Array(16);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(randomBytes);
  } else {
    throw new Error('CSPRNG (getRandomValues) is not available');
  }
  const chars = Array.from(randomBytes, (b) => alphabet[b % alphabet.length]);
  return `BDLK-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}-${chars.slice(12, 16).join('')}`;
}

/**
 * Inspects a backup file's outer structure without running decryption.
 * Allows instant UI display of manifest headers and detects whether a passphrase is required.
 */
export function inspectBackupEnvelope(fileContent: string): BackupEnvelopeInspection {
  const content = (fileContent || '').trim();
  if (!content) {
    return {
      format: 'invalid',
      requiresPassword: false,
      isValidEnvelope: false,
      error: 'নির্বাচিত ব্যাকআপ ফাইলটি সম্পূর্ণ খালি (Empty backup file)।',
    };
  }

  let parsedJson: any = null;
  try {
    parsedJson = JSON.parse(content);
  } catch {
    // Might be legacy Base64 XOR string
  }

  if (parsedJson && typeof parsedJson === 'object') {
    if (parsedJson.magic === BACKUP_MAGIC) {
      if (!parsedJson.manifest || typeof parsedJson.encryptedData !== 'string' || !parsedJson.encryptedData) {
        return {
          format: 'invalid',
          requiresPassword: false,
          isValidEnvelope: false,
          error: 'ব্যাকআপ ফাইলের এনভেলপ বা সাইফারটেক্সট অসম্পূর্ণ বা ক্ষতিগ্রস্ত।',
        };
      }
      return {
        format: 'v5_encrypted',
        requiresPassword: true,
        isValidEnvelope: true,
        manifest: parsedJson.manifest as BackupManifest,
      };
    }

    if (
      Array.isArray(parsedJson.students) ||
      Array.isArray(parsedJson.staff) ||
      Array.isArray(parsedJson.academicClasses) ||
      (parsedJson.institution && typeof parsedJson.institution === 'object') ||
      (parsedJson.settings && typeof parsedJson.settings === 'object')
    ) {
      return {
        format: 'legacy_json',
        requiresPassword: false,
        isValidEnvelope: true,
      };
    }

    return {
      format: 'invalid',
      requiresPassword: false,
      isValidEnvelope: false,
      error: 'ফাইলটি কোনো বৈধ বিদ্যাগৃহ ব্যাকআপ আর্কাইভ নয়।',
    };
  }

  // Probe legacy Base64 XOR archive
  try {
    const decodedB64 = atob(content);
    let unxored = '';
    for (let i = 0; i < decodedB64.length; i++) {
      unxored += String.fromCharCode(
        decodedB64.charCodeAt(i) ^ LEGACY_XOR_KEY.charCodeAt(i % LEGACY_XOR_KEY.length)
      );
    }
    const legacyJson = JSON.parse(decodeURIComponent(unxored));
    if (legacyJson && typeof legacyJson === 'object') {
      return {
        format: 'legacy_xor',
        requiresPassword: false,
        isValidEnvelope: true,
      };
    }
  } catch {
    // Not valid legacy XOR
  }

  return {
    format: 'invalid',
    requiresPassword: false,
    isValidEnvelope: false,
    error: 'ব্যাকআপ ফাইলটির ফরম্যাট অবৈধ অথবা ফাইলটি ক্ষতিগ্রস্ত হয়েছে।',
  };
}

async function deriveAesGcmKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const rawKey = encodeUtf8(password);
  const saltCopy = new Uint8Array(salt.byteLength);
  saltCopy.set(salt);

  const baseKey = await subtle.importKey('raw', rawKey, 'PBKDF2', false, ['deriveKey']);

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltCopy,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: AES_KEY_LENGTH,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts a full backup payload with AES-256-GCM using a mandatory user-supplied passphrase.
 */
export async function encryptBackupPayload(
  payload: BackupPayload,
  manifestPartial: Omit<BackupManifest, 'checksumSha256' | 'encryptionMetadata' | 'verification'>,
  password: string
): Promise<{ envelope: EncryptedBackupEnvelope; serialized: string }> {
  const validation = validateBackupPassphrase(password);
  if (!validation.valid) {
    throw new Error(`BACKUP_PASSPHRASE_REQUIRED: ${validation.reason}`);
  }

  const subtle = getSubtleCrypto();
  const effectivePassword = password.trim();

  // 1. Serialize payload once to UTF-8 bytes & compute plaintext SHA-256 directly on bytes
  let plaintextBytes: Uint8Array | null = encodeUtf8(JSON.stringify(payload));
  const checksumBuffer = await subtle.digest('SHA-256', plaintextBytes.buffer.slice(
    plaintextBytes.byteOffset,
    plaintextBytes.byteOffset + plaintextBytes.byteLength
  ) as ArrayBuffer);
  const checksumSha256 = uint8ArrayToHex(new Uint8Array(checksumBuffer));

  // 2. Generate cryptographically strong random salt (16 bytes) and IV (12 bytes)
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(salt);
    globalThis.crypto.getRandomValues(iv);
  } else {
    throw new Error('CSPRNG (getRandomValues) is not available');
  }

  // 3. Derive AES-GCM Key
  const aesKey = await deriveAesGcmKey(effectivePassword, salt);

  // 4. Encrypt with AES-GCM directly from plaintextBytes (no second UTF-8 encode copy), then release plaintextBytes
  const ciphertextBuffer = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      tagLength: GCM_TAG_LENGTH,
    },
    aesKey,
    plaintextBytes as BufferSource
  );
  plaintextBytes = null;

  // 5. Build full manifest (never include secret keys in manifest)
  const manifest: BackupManifest = {
    ...manifestPartial,
    encryptionEnabled: true,
    checksumSha256,
    encryptionMetadata: {
      algorithm: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA-256',
      iterations: PBKDF2_ITERATIONS,
      saltHex: uint8ArrayToHex(salt),
      ivHex: uint8ArrayToHex(iv),
      tagLengthBits: GCM_TAG_LENGTH,
    },
    verification: {
      isVerified: false,
      verifiedAtUTC: '',
      verifiedChecksumMatch: false,
    },
  };

  // 6. Verification Dry-Run: Decrypt & verify SHA-256 directly on ArrayBuffer without allocating huge UTF-16 string + re-encoded buffer
  try {
    let testDecrypted: ArrayBuffer | null = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
        tagLength: GCM_TAG_LENGTH,
      },
      aesKey,
      ciphertextBuffer
    );
    const verifyHashBuffer = await subtle.digest('SHA-256', testDecrypted);
    testDecrypted = null;
    const testChecksum = uint8ArrayToHex(new Uint8Array(verifyHashBuffer));
    if (testChecksum === checksumSha256) {
      manifest.verification.isVerified = true;
      manifest.verification.verifiedAtUTC = new Date().toISOString();
      manifest.verification.verifiedChecksumMatch = true;
    } else {
      throw new Error('Pre-flight backup verification failed: Checksum mismatch');
    }
  } catch (verifyErr) {
    throw new Error(
      `Export verification failed: ${verifyErr instanceof Error ? verifyErr.message : String(verifyErr)}`
    );
  }

  const encryptedData = arrayBufferToBase64(ciphertextBuffer);

  const envelope: EncryptedBackupEnvelope = {
    magic: BACKUP_MAGIC,
    manifest,
    encryptedData,
  };

  // Compact JSON serialization avoids allocating an extra pretty-printed multi-100MB copy
  return {
    envelope,
    serialized: JSON.stringify(envelope),
  };
}

/**
 * Decrypts a backup file with AES-256-GCM, validating authentication tag and checksum.
 * Legacy pre-1.1.0 passwordless/XOR archives are supported seamlessly for migration.
 */
export async function decryptBackupPayload(
  fileContent: string,
  password?: string,
  options: DecryptBackupOptions = {}
): Promise<{ payload: BackupPayload; manifest?: BackupManifest; isLegacy: boolean }> {
  const content = (fileContent || '').trim();
  if (!content) {
    throw new Error('EMPTY_BACKUP_PAYLOAD: The provided backup file is empty.');
  }

  let parsedJson: any = null;
  try {
    parsedJson = JSON.parse(content);
  } catch {
    // Not valid JSON. Could be legacy Base64 XOR string
  }

  // CASE 1: Modern Authenticated V5 Backup
  if (parsedJson && parsedJson.magic === BACKUP_MAGIC) {
    const envelope = parsedJson as EncryptedBackupEnvelope;
    if (!envelope.manifest || !envelope.encryptedData) {
      throw new Error('CORRUPT_BACKUP_ENVELOPE: Missing manifest or ciphertext.');
    }

    const { encryptionMetadata } = envelope.manifest;
    if (!encryptionMetadata || encryptionMetadata.algorithm !== 'AES-256-GCM') {
      throw new Error('UNSUPPORTED_ENCRYPTION_ALGORITHM: Backup uses unknown encryption.');
    }

    const suppliedPassword = (password || '').trim();
    const effectivePassword = suppliedPassword
      ? suppliedPassword
      : options.allowLegacyFallback
        ? LEGACY_SYSTEM_BACKUP_PHRASE
        : '';

    if (!effectivePassword) {
      throw new Error(
        'BACKUP_PASSPHRASE_REQUIRED: Enter the backup encryption passphrase to decrypt this archive.'
      );
    }

    const salt = hexToUint8Array(encryptionMetadata.saltHex);
    const iv = hexToUint8Array(encryptionMetadata.ivHex);
    const ivCopy = new Uint8Array(iv.byteLength);
    ivCopy.set(iv);
    const subtle = getSubtleCrypto();
    const aesKey = await deriveAesGcmKey(effectivePassword, salt);

    let decryptedBuffer: ArrayBuffer;
    try {
      const cipherBuffer = base64ToArrayBuffer(envelope.encryptedData);
      decryptedBuffer = await subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: ivCopy,
          tagLength: encryptionMetadata.tagLengthBits || GCM_TAG_LENGTH,
        },
        aesKey,
        cipherBuffer
      );
    } catch {
      throw new Error('AUTHENTICATION_FAILED: Wrong password, corrupted data, or tampered backup file.');
    }

    const decryptedString = decodeUtf8(decryptedBuffer);

    const actualChecksum = await computeSha256(decryptedString);
    if (envelope.manifest.checksumSha256 && actualChecksum !== envelope.manifest.checksumSha256) {
      throw new Error('CHECKSUM_MISMATCH: Decrypted payload does not match manifest integrity checksum.');
    }

    let payload: BackupPayload;
    try {
      payload = JSON.parse(decryptedString);
    } catch {
      throw new Error('PARSE_ERROR: Decrypted data is not valid JSON.');
    }

    return {
      payload,
      manifest: envelope.manifest,
      isLegacy: !suppliedPassword && Boolean(options.allowLegacyFallback),
    };
  }

  // CASE 2: Legacy XOR encrypted base64 string (migration compatibility)
  let legacyDecryptedStr = '';
  try {
    const decodedB64 = atob(content);
    let unxored = '';
    for (let i = 0; i < decodedB64.length; i++) {
      unxored += String.fromCharCode(
        decodedB64.charCodeAt(i) ^ LEGACY_XOR_KEY.charCodeAt(i % LEGACY_XOR_KEY.length)
      );
    }
    legacyDecryptedStr = decodeURIComponent(unxored);
  } catch {
    // Not legacy XOR
  }

  if (legacyDecryptedStr) {
    try {
      const parsedLegacy = JSON.parse(legacyDecryptedStr);
      if (parsedLegacy && typeof parsedLegacy === 'object') {
        return {
          payload: parsedLegacy,
          isLegacy: true,
        };
      }
    } catch {
      // ignore
    }
  }

  // CASE 3: Raw plaintext JSON backup (legacy unencrypted migration compatibility)
  if (
    parsedJson &&
    typeof parsedJson === 'object' &&
    (parsedJson.students ||
      parsedJson.staff ||
      parsedJson.institution ||
      parsedJson.academicClasses ||
      parsedJson.classes ||
      parsedJson.settings)
  ) {
    return {
      payload: parsedJson,
      isLegacy: true,
    };
  }

  throw new Error(
    'INVALID_BACKUP_FORMAT: File is neither a valid V5 authenticated backup nor recognized legacy format.'
  );
}
