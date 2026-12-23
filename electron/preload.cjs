const { contextBridge, ipcRenderer } = require('electron');

// Explicit IPC channel allowlist - untrusted channels are strictly blocked
const ALLOWED_INVOKE_CHANNELS = new Set([
  'db:get-location-info',
  'db:select-location',
  'db:open-folder',
  'server:get-lan-status',
  'server:toggle-lan',
  'server:get-health',
  'media:save-file',
  'media:read-file',
  'media:delete-file',
  'app:get-version',
  'db:invoke',
  'db:backup',
  'db:save-backup-file',
  'db:restore',
  'db:restore-onboarding',
  'db:reset',
  'db:save-safety-snapshot',
  'db:read-safety-snapshot',
  'db:delete-safety-snapshot',
  'db:migrate-phase5-dryrun',
  'db:migrate-phase5-execute',
  'db:store-document',
  'db:read-document',
  'auth:login',
  'auth:logout',
  'auth:setup',
  'auth:change-password',
  'auth:reset-password'
]);

function safeInvoke(channel, ...args) {
  if (!ALLOWED_INVOKE_CHANNELS.has(channel)) {
    return Promise.reject(new Error(`Security Exception: Unauthorized IPC channel '${channel}'`));
  }
  return ipcRenderer.invoke(channel, ...args);
}

// Expose strictly bounded, hardened desktop bridge to renderer
contextBridge.exposeInMainWorld('desktopApi', {
  isDesktop: true,
  platform: process.platform,
  version: process.versions.electron,
  db: {
    getLocationInfo: () => safeInvoke('db:get-location-info'),
    selectLocation: (token) => safeInvoke('db:select-location', token),
    openFolder: (token) => safeInvoke('db:open-folder', token),
    invoke: (action, domain, payload, token) => safeInvoke('db:invoke', action, domain, payload, token),
    backup: (token, password) => safeInvoke('db:backup', token, password),
    saveBackupFile: (token, suggestedFileName, serializedContent) =>
      safeInvoke('db:save-backup-file', token, suggestedFileName, serializedContent),
    restore: (token, payload, mode, options) => safeInvoke('db:restore', token, payload, mode, options),
    restoreOnboarding: (payload, adminCreds) => safeInvoke('db:restore-onboarding', payload, adminCreds),
    reset: (token) => safeInvoke('db:reset', token),
    saveSafetySnapshot: (token, snapshotId, serialized) =>
      safeInvoke('db:save-safety-snapshot', token, snapshotId, serialized),
    readSafetySnapshot: (token, snapshotId) =>
      safeInvoke('db:read-safety-snapshot', token, snapshotId),
    deleteSafetySnapshot: (token, snapshotId) =>
      safeInvoke('db:delete-safety-snapshot', token, snapshotId),
    migratePhase5DryRun: (token) => safeInvoke('db:migrate-phase5-dryrun', token),
    migratePhase5Execute: (token) => safeInvoke('db:migrate-phase5-execute', token),
    storeDocument: (token, meta, buffer) => safeInvoke('db:store-document', token, meta, buffer),
    readDocument: (token, id) => safeInvoke('db:read-document', token, id)
  },
  auth: {
    login: (user, pass, eiin) => safeInvoke('auth:login', user, pass, eiin),
    logout: (token) => safeInvoke('auth:logout', token),
    setup: (user, pass) => safeInvoke('auth:setup', user, pass),
    changePassword: (token, currentPass, newPass) => safeInvoke('auth:change-password', token, currentPass, newPass),
    resetPassword: (payload) => safeInvoke('auth:reset-password', payload)
  },
  server: {
    getLanStatus: () => safeInvoke('server:get-lan-status'),
    toggleLan: (enable) => safeInvoke('server:toggle-lan', enable),
    getHealth: () => safeInvoke('server:get-health'),
  },
  media: {
    saveFile: (data) => safeInvoke('media:save-file', data),
    readFile: (filePath) => safeInvoke('media:read-file', filePath),
    deleteFile: (filePath) => safeInvoke('media:delete-file', filePath),
  },
  app: {
    getVersion: () => safeInvoke('app:get-version'),
  },
});
