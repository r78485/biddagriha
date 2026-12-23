import path from 'path';

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const MIME_TO_EXTENSIONS: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
};

const DANGEROUS_PAYLOAD_PATTERNS = [
  /<script[\s>]/i,
  /<\?php/i,
  /<html[\s>]/i,
  /<!doctype\s+html/i,
  /<svg[\s>]/i,
  /javascript:/i,
];

export function validateFilename(filename: string): { valid: boolean; sanitizedFilename: string; error?: string } {
  const baseName = path.basename(filename || '').trim();
  const sanitized = baseName.replace(/[^a-zA-Z0-9.\-_]/g, '');
  if (!sanitized || sanitized.startsWith('.') || sanitized.includes('..')) {
    return { valid: false, sanitizedFilename: '', error: 'Invalid filename' };
  }
  const ext = path.extname(sanitized).toLowerCase();
  const allowedExts = Object.values(MIME_TO_EXTENSIONS).flat();
  if (!allowedExts.includes(ext)) {
    return { valid: false, sanitizedFilename: '', error: `Disallowed file extension: ${ext || '(none)'}` };
  }
  return { valid: true, sanitizedFilename: sanitized };
}

export function validateMimeType(mime: string, ext?: string): boolean {
  const allowedExts = MIME_TO_EXTENSIONS[mime];
  if (!allowedExts) {
    return false;
  }
  if (ext) {
    return allowedExts.includes(ext.toLowerCase());
  }
  return true;
}

/**
 * Verifies file signature (magic bytes) against the declared extension.
 */
export function validateMagicBytes(buffer: Uint8Array | Buffer, ext?: string): boolean {
  if (!buffer || buffer.length < 4) {
    return false;
  }
  const normalizedExt = (ext || '').toLowerCase();

  // JPEG: FF D8 FF
  if (normalizedExt === '.jpg' || normalizedExt === '.jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (normalizedExt === '.png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  // PDF: %PDF- (25 50 44 46 2D)
  if (normalizedExt === '.pdf') {
    return (
      buffer.length >= 5 &&
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 &&
      buffer[4] === 0x2d
    );
  }

  // WebP: RIFF....WEBP
  if (normalizedExt === '.webp') {
    return (
      buffer.length >= 12 &&
      buffer[0] === 0x52 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x46 &&
      buffer[8] === 0x57 &&
      buffer[9] === 0x45 &&
      buffer[10] === 0x42 &&
      buffer[11] === 0x50
    );
  }

  return false;
}

/**
 * Heuristic check for embedded script/HTML/PHP polyglot payloads in uploaded buffers.
 * Inspects the initial header and trailing bytes (up to 64 KB) as ASCII/Latin1.
 */
export function scanForMaliciousPayloads(buffer: Uint8Array | Buffer): { clean: boolean; reason?: string } {
  if (!buffer || buffer.length === 0) {
    return { clean: false, reason: 'Empty file buffer' };
  }
  const headSize = Math.min(buffer.length, 32768);
  const headText = Buffer.from(buffer.subarray(0, headSize)).toString('latin1');
  const tailText =
    buffer.length > 32768
      ? Buffer.from(buffer.subarray(Math.max(headSize, buffer.length - 32768))).toString('latin1')
      : '';
  const combined = headText + '\n' + tailText;

  for (const pattern of DANGEROUS_PAYLOAD_PATTERNS) {
    if (pattern.test(combined)) {
      return { clean: false, reason: `Blocked potentially unsafe payload matching ${pattern.source}` };
    }
  }
  return { clean: true };
}

/**
 * Strictly verifies that targetPath is contained within allowedParentDir (not vice-versa).
 */
export function isPathContained(targetPath: string, allowedParentDir: string): boolean {
  if (!targetPath || !allowedParentDir) return false;
  const resolvedParent = path.resolve(allowedParentDir);
  const resolvedTarget = path.resolve(targetPath);
  if (resolvedTarget === resolvedParent) return true;
  const rel = path.relative(resolvedParent, resolvedTarget);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
}

export function sanitizeEntityId(id: string): string {
  return (id || '').replace(/[^a-zA-Z0-9_\-]/g, '');
}
