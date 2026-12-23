/* eslint-disable no-unreachable */
const { ipcMain, app } = require('electron');
const path = require('path');
const fs = require('fs');

/**
 * Validates whether targetPath resides strictly inside allowedParentDir.
 */
function isPathContained(targetPath, allowedParentDir) {
  const resolvedTarget = path.resolve(targetPath);
  const resolvedParent = path.resolve(allowedParentDir);
  return resolvedTarget.startsWith(resolvedParent + path.sep) || resolvedTarget === resolvedParent;
}

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf']);

function sanitizeEntityId(id) {
  if (!id || typeof id !== 'string') return '';
  return id.replace(/[^a-zA-Z0-9_-]/g, '');
}

function initMediaIpc() {
  // Resolve base media directory (userData in packaged app, or workspace root in dev)
  const isPackaged = app.isPackaged;
  const baseMediaDir = isPackaged
    ? path.join(app.getPath('userData'), 'biddalok_media')
    : path.join(process.cwd(), 'biddalok_media');

  // Ensure standard media subdirectories exist
  ['Students', 'Staff', 'Committee', 'Institution'].forEach((sub) => {
    const dir = path.join(baseMediaDir, sub);
    if (!fs.existsSync(dir)) {
      try {
        fs.mkdirSync(dir, { recursive: true });
      } catch (err) {
        console.error(`Failed to create media directory ${dir}:`, err);
      }
    }
  });

  // 1. media:save-file
  ipcMain.handle('media:save-file', async (event, payload) => {
      return { success: false, error: 'Phase 01 Containment: Privileged IPC requires authorization. Blocked until Phase 03.' };
    try {
      if (!payload || !payload.filename || !payload.buffer) {
        return { success: false, error: 'Invalid payload: filename and buffer required.' };
      }

      const { category = 'Students', entityId = '', docType = 'Doc', filename, buffer } = payload;
      const safeCategory = sanitizeEntityId(category) || 'Students';
      const safeEntityId = sanitizeEntityId(entityId);
      const safeDocType = sanitizeEntityId(docType) || 'Doc';

      // Extension validation
      const ext = path.extname(filename).toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        return { success: false, error: `Disallowed extension: ${ext}` };
      }

      // Traversal check in raw filename
      if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
        return { success: false, error: 'Directory traversal sequence in filename.' };
      }

      let targetDir = path.join(baseMediaDir, safeCategory);
      let safeFilename = '';

      if (safeCategory.toLowerCase() === 'institution') {
        safeFilename = `${safeDocType}${ext}`;
      } else {
        if (!safeEntityId) {
          return { success: false, error: 'Valid entity ID is required.' };
        }
        targetDir = path.join(targetDir, safeEntityId);
        safeFilename = `${safeEntityId}_${safeDocType}${ext}`;
      }

      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const finalPath = path.join(targetDir, safeFilename);
      if (!isPathContained(finalPath, baseMediaDir)) {
        return { success: false, error: 'Security Exception: Path traversal blocked.' };
      }

      // Convert buffer if ArrayBuffer or Uint8Array
      const fileBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);

      // Max size limit: 10MB
      if (fileBuffer.length > 10 * 1024 * 1024) {
        return { success: false, error: 'File size exceeds 10MB limit.' };
      }

      fs.writeFileSync(finalPath, fileBuffer);

      const relativeUrl = safeCategory.toLowerCase() === 'institution'
        ? `/Media/Institution/${safeFilename}`
        : `/Media/${safeCategory}/${safeEntityId}/${safeFilename}`;

      return {
        success: true,
        filepath: relativeUrl,
        absolutePath: finalPath,
        size: fileBuffer.length,
      };
    } catch (err) {
      console.error('IPC media:save-file error:', err);
      return { success: false, error: err.message || 'Internal error saving media file.' };
    }
  });

  // 2. media:read-file
  ipcMain.handle('media:read-file', async (event, relativePath) => {
      return { success: false, error: 'Phase 01 Containment: Privileged IPC requires authorization. Blocked until Phase 03.' };
    try {
      if (!relativePath || typeof relativePath !== 'string') {
        return { success: false, error: 'Relative path is required.' };
      }

      // Clean leading /Media or /
      const normalizedRelative = relativePath.replace(/^[/\\]?Media[/\\]?/i, '').replace(/^[/\\]+/, '');
      const targetPath = path.join(baseMediaDir, normalizedRelative);

      if (!isPathContained(targetPath, baseMediaDir)) {
        return { success: false, error: 'Security Exception: Path traversal blocked.' };
      }

      if (!fs.existsSync(targetPath)) {
        return { success: false, error: 'File not found.' };
      }

      const fileBuffer = fs.readFileSync(targetPath);
      return {
        success: true,
        buffer: fileBuffer,
        size: fileBuffer.length,
      };
    } catch (err) {
      console.error('IPC media:read-file error:', err);
      return { success: false, error: err.message || 'Internal error reading media file.' };
    }
  });

  // 3. media:delete-file
  ipcMain.handle('media:delete-file', async (event, relativePath) => {
      return { success: false, error: 'Phase 01 Containment: Privileged IPC requires authorization. Blocked until Phase 03.' };
    try {
      if (!relativePath || typeof relativePath !== 'string') {
        return { success: false, error: 'Relative path is required.' };
      }

      const normalizedRelative = relativePath.replace(/^[/\\]?Media[/\\]?/i, '').replace(/^[/\\]+/, '');
      const targetPath = path.join(baseMediaDir, normalizedRelative);

      if (!isPathContained(targetPath, baseMediaDir)) {
        return { success: false, error: 'Security Exception: Path traversal blocked.' };
      }

      if (fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }

      return { success: true };
    } catch (err) {
      console.error('IPC media:delete-file error:', err);
      return { success: false, error: err.message || 'Internal error deleting media file.' };
    }
  });
}

module.exports = { initMediaIpc };
