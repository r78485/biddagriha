import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { DocumentService } from '../services/documentService';

describe('Phase 06 Unified Media Service (Real DocumentService)', () => {
  beforeEach(() => {
    // Ensure BrowserDocumentAdapter path is exercised via fake-indexeddb
    if (typeof (globalThis as any).window !== 'undefined') {
      delete (globalThis as any).window.desktopApi;
    }
  });

  it('stores document via DocumentService and preserves SHA-256 hash', async () => {
    const buffer = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const storeRes = await DocumentService.storeDocument(
      { id: 'doc_real_1', mimeType: 'image/png', byteSize: buffer.byteLength, ownerType: 'student', ownerId: 's1' },
      buffer
    );
    expect(storeRes.success).toBe(true);
    expect(storeRes.id).toBe('doc_real_1');
    expect(storeRes.sha256).toMatch(/^[a-f0-9]{64}$/);

    const readRes = await DocumentService.readDocument('doc_real_1');
    expect(readRes.success).toBe(true);
    expect(readRes.mimeType).toBe('image/png');
    expect(readRes.sha256).toBe(storeRes.sha256);
    expect(new Uint8Array(readRes.buffer!)).toEqual(buffer);
  });

  it('rejects tampered document when expectedSha256 does not match actual bytes', async () => {
    const buffer = new Uint8Array([1, 2, 3, 4]);
    const res = await DocumentService.storeDocument(
      { id: 'doc_real_tampered', mimeType: 'image/png', byteSize: 4, expectedSha256: '0'.repeat(64) },
      buffer
    );
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/Hash mismatch/i);
  });

  it('reports missing document cleanly without throwing', async () => {
    const res = await DocumentService.readDocument('doc_nonexistent_999');
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/Document not found/i);
  });
});
