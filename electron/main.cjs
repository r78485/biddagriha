const { app, BrowserWindow, Menu, globalShortcut, shell, session } = require('electron');

// Force app name to 'biddalok' so userData and AppData paths perfectly match the previous version
// This guarantees no data loss and clean updates without hacky migration scripts.
app.name = 'biddalok';

const path = require('path');
const fs = require('fs');

let mainWindow;
const { initDatabase, closeDatabase } = require('./database.cjs');
const { initMediaIpc } = require('./ipcMedia.cjs');

function logStartupError(context, detail) {
  try {
    const logPath = path.join(app.getPath('userData'), 'startup-error.log');
    const line = `[${new Date().toISOString()}] [${context}] ${detail}\n`;
    fs.appendFileSync(logPath, line, 'utf8');
  } catch (e) {
    console.error('Failed to write startup-error.log:', e);
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showStartupErrorScreen(win, title, detail) {
  if (!win || win.isDestroyed()) return;
  const logPath = (() => {
    try { return path.join(app.getPath('userData'), 'startup-error.log'); } catch { return ''; }
  })();
  const html = `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <title>Biddalok Startup Recovery</title>
  <style>
    body { margin:0; font-family: "Segoe UI", system-ui, sans-serif; background:#0f172a; color:#f8fafc; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:24px; box-sizing:border-box; }
    .card { max-width:560px; width:100%; background:#1e293b; border:1px solid #334155; border-radius:16px; padding:28px; box-shadow:0 20px 45px rgba(0,0,0,0.45); }
    h1 { margin:0 0 8px; font-size:20px; color:#f8fafc; }
    p { margin:8px 0; font-size:14px; color:#cbd5e1; line-height:1.6; }
    pre { background:#0f172a; border:1px solid #334155; border-radius:10px; padding:12px; font-size:12px; color:#fda4af; white-space:pre-wrap; word-break:break-word; margin:14px 0; }
    .hint { font-size:12px; color:#94a3b8; }
  </style>
</head>
<body>
  <div class="card">
    <h1>বিদ্যালোক লোড করা যায়নি (Application Load Error)</h1>
    <p>সফটওয়্যারের অ্যাপ্লিকেশন ফাইল লোড করতে সমস্যা হয়েছে। আপনার প্রাতিষ্ঠানিক ডাটাবেজ সম্পূর্ণ নিরাপদ আছে।</p>
    <p><strong>${escapeHtml(title)}</strong></p>
    <pre>${escapeHtml(detail)}</pre>
    <p class="hint">অনুগ্রহ করে <strong>File → Reload (Ctrl+R)</strong> চেষ্টা করুন অথবা সর্বশেষ যাচাইকৃত ইনস্টলার পুনরায় ইন্সটল করুন।</p>
    ${logPath ? `<p class="hint">Diagnostic Log: ${escapeHtml(logPath)}</p>` : ''}
  </div>
</body>
</html>`;
  win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`).catch(() => {});
  if (!win.isVisible()) {
    win.show();
    win.focus();
  }
}

// Single Instance Lock (Crucial for database integrity and performance)
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    // Focus existing window if another instance tries to open
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  // Optimize performance and RAM memory usage
  app.commandLine.appendSwitch('enable-features', 'SharedArrayBuffer');
  app.commandLine.appendSwitch('enable-gpu-rasterization');
  app.commandLine.appendSwitch('enable-zero-copy');
  app.commandLine.appendSwitch('js-flags', '--max-old-space-size=2048');
  app.commandLine.appendSwitch('disable-http-cache', 'false');
  app.commandLine.appendSwitch('disable-renderer-backgrounding', 'false');

  // Set Windows AppUserModelId for taskbar, start menu and pin grouping
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.softdows.biddalok');
  }
  
  app.whenReady().then(async () => {
    // Clear stale desktop Service Workers, CacheStorage, and HTTP disk cache only
    // (strictly preserves IndexedDB, localStorage, and SQLite DB)
    try {
      await session.defaultSession.clearStorageData({
        storages: ['serviceworkers', 'cachestorage']
      });
      await session.defaultSession.clearCache();
    } catch (e) {
      console.warn('ServiceWorker/HTTP cache cleanup note:', e && e.message ? e.message : e);
    }

    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('before-quit', () => {
    closeDatabase();
  });

  app.on('will-quit', () => {
    closeDatabase();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      closeDatabase();
      app.quit();
    }
  });
}

function createWindow() {
  // Resolve high-resolution brand icon safely (ICO preferred on Windows, PNG on cross-platform)
  let iconPath = path.join(__dirname, '../build/icon.ico');
  if (!fs.existsSync(iconPath)) {
    iconPath = path.join(__dirname, '../public/icon.ico');
  }
  if (!fs.existsSync(iconPath)) {
    iconPath = path.join(__dirname, '../public/icon.png');
  }
  if (!fs.existsSync(iconPath)) {
    iconPath = path.join(__dirname, 'icon.png');
  }
  
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: 'Biddalok by SoftDows',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    show: false, // Don't show until ready (prevents white flash)
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true, // Chromium Security Model & Same-Origin Policy strictly enforced
      backgroundThrottling: true, // Throttles timers & animations in background to save CPU and RAM
      spellcheck: false, // Disables background spellcheck dictionary loading to save ~40MB RAM
      sandbox: true
    },
    autoHideMenuBar: false,
  });

  // Disallow window opening to arbitrary unapproved URLs
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (['https:', 'http:', 'mailto:', 'tel:'].includes(parsed.protocol)) {
        shell.openExternal(url);
      }
    } catch (e) {}
    return { action: 'deny' };
  });

  // Disallow navigating the main window away from the local application
  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    const isLocal = navigationUrl.startsWith('http://localhost:3000') ||
                    navigationUrl.startsWith('http://127.0.0.1:3000') ||
                    navigationUrl.startsWith('file://');
    if (!isLocal) {
      event.preventDefault();
      try {
        shell.openExternal(navigationUrl);
      } catch (e) {}
    }
  });

  // Release inactive memory when minimized
  mainWindow.on('minimize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.invalidate();
    }
  });

  // Show window gracefully when ready
  initDatabase(mainWindow);
  initMediaIpc();
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  // Never leave the user on a silent blank window if the entry bundle fails to load or crashes
  let showingFallbackError = false;
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    // Ignore benign navigation cancellations (-3 = ERR_ABORTED) and subframes
    if (!isMainFrame || errorCode === -3 || showingFallbackError) return;
    if (String(validatedURL || '').startsWith('data:text/html')) return;
    const detail = `Code ${errorCode} (${errorDescription}) while loading: ${validatedURL}`;
    console.error('[Main] did-fail-load:', detail);
    logStartupError('did-fail-load', detail);
    showingFallbackError = true;
    showStartupErrorScreen(mainWindow, 'অ্যাপ্লিকেশন ইন্টারফেস লোড করা যায়নি', detail);
  });

  mainWindow.webContents.on('render-process-gone', (event, details) => {
    const detail = `Renderer process terminated (reason=${details?.reason || 'unknown'}, exitCode=${details?.exitCode ?? 'n/a'})`;
    console.error('[Main] render-process-gone:', detail);
    logStartupError('render-process-gone', detail);
    if (!showingFallbackError) {
      showingFallbackError = true;
      showStartupErrorScreen(mainWindow, 'রেন্ডারার প্রসেস অপ্রত্যাশিতভাবে বন্ধ হয়েছে', detail);
    }
  });

  // Ensure window title remains Biddalok by SoftDows
  mainWindow.on('page-title-updated', (e) => {
    e.preventDefault();
    mainWindow.setTitle('Biddalok by SoftDows');
  });

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  const distIndexPath = path.join(__dirname, '../dist/index.html');

  if (isDev && process.env.ELECTRON_START_URL) {
    mainWindow.loadURL(process.env.ELECTRON_START_URL);
  } else if (isDev && !app.isPackaged) {
    // If run locally in dev without start url, try local Vite port 3000
    mainWindow.loadURL('http://localhost:3000').catch(() => {
      mainWindow.loadFile(distIndexPath).catch((err) => {
        const detail = `${err && err.message ? err.message : err} (${distIndexPath})`;
        console.error('Failed to load local index.html:', err);
        logStartupError('loadFile-dev-fallback', detail);
        if (!showingFallbackError) {
          showingFallbackError = true;
          showStartupErrorScreen(mainWindow, 'স্থানীয় ফাইল লোড ব্যর্থ হয়েছে', detail);
        }
      });
    });
  } else {
    // Production packaged build
    mainWindow.loadFile(distIndexPath).catch((err) => {
      const detail = `${err && err.message ? err.message : err} (${distIndexPath})`;
      console.error('Failed to load local index.html:', err);
      logStartupError('loadFile-prod', detail);
      if (!showingFallbackError) {
        showingFallbackError = true;
        showStartupErrorScreen(mainWindow, 'প্যাকেজড অ্যাপ্লিকেশন ফাইল পাওয়া যায়নি', detail);
      }
    });
  }

  // DevTools is only enabled in explicit developer builds or when BIDDALOK_DEVTOOLS=true
  const enableDevTools = (!app.isPackaged && isDev) || process.env.BIDDALOK_DEVTOOLS === 'true';

  if (!enableDevTools) {
    mainWindow.webContents.on('before-input-event', (event, input) => {
      // Block F12 and Ctrl+Shift+I / Cmd+Option+I
      if (input.key === 'F12' || 
         ((input.control || input.meta) && input.shift && input.key.toLowerCase() === 'i')) {
        event.preventDefault();
      }
    });
  }

  // Build standard menu with Bangla/English support and zoom controls for easy printing preview
  const viewSubmenu = [
    { role: 'resetZoom' },
    { role: 'zoomIn' },
    { role: 'zoomOut' },
    { type: 'separator' },
    { role: 'togglefullscreen' },
  ];

  if (enableDevTools) {
    viewSubmenu.push({
      label: 'Developer Tools (ডেভেলপার টুলস)',
      accelerator: 'F12',
      click: () => {
        if (mainWindow) mainWindow.webContents.toggleDevTools();
      }
    });
  }

  const menuTemplate = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Print (প্রিন্ট করুন)',
          accelerator: 'CmdOrCtrl+P',
          click: () => {
            if (mainWindow) mainWindow.webContents.print();
          }
        },
        {
          label: 'Reload (রিলোড)',
          accelerator: 'CmdOrCtrl+R',
          click: () => {
            if (mainWindow) mainWindow.reload();
          }
        },
        { type: 'separator' },
        {
          label: 'Exit (বন্ধ করুন)',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'View',
      submenu: viewSubmenu
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About Biddalok by SoftDows',
          click: () => {
            const { dialog } = require('electron');
            let version = app.getVersion();
            try {
              const pkg = require('../package.json');
              if (pkg && pkg.version) version = pkg.version;
            } catch (e) {}
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'বিদ্যালোক (Biddalok) by SoftDows',
              message: 'বিদ্যালোক (Biddalok) - School & Institution Management System',
              detail: `Developed by:\nAnsar Ahammad\nFounder, SoftDows\n\nMobile: 01813011052\nEmail: ahammadansar75@gmail.com\nWebsite: https://softdows.com/biddalok\n\nVersion: v${version} (Offline-First Official Release)\nCanonical Name: বিদ্যালোক`
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(menuTemplate);
  Menu.setApplicationMenu(menu);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

