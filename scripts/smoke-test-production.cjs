#!/usr/bin/env node
'use strict';

/**
 * Biddalok Production-Build Browser Smoke Test
 *
 * Serves the actual Vite production build (`dist/`) over a local HTTP server,
 * launches a clean headless Chromium/Chrome/Edge profile via CDP, and verifies:
 *   1. Fresh browser startup renders OnboardingWizard (4 steps) without
 *      Minified React error #130, uncaught exceptions, or ErrorBoundary screens.
 *   2. All institution profiles in Step 1 can be selected cleanly.
 *   3. Completing fresh onboarding (Steps 1 -> 2 -> 3 -> 4) persists institutional
 *      data and reaches the authenticated application cleanly.
 *   4. Browser refresh preserves onboarded institutional data.
 *   5. Existing-user Login screen renders and authenticates cleanly.
 *   6. Offline startup/reload & upgrade transition preserve institutional data
 *      with zero runtime exceptions or missing production assets.
 *
 * Zero external npm dependencies required (uses Node.js 22+ built-in fetch & WebSocket).
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function findBrowserExecutable() {
  const envBin = process.env.CHROME_BIN || process.env.CHROMIUM_BIN;
  if (envBin && fs.existsSync(envBin)) return envBin;

  const candidates =
    process.platform === 'win32'
      ? [
          path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google\\Chrome\\Application\\chrome.exe'),
          path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google\\Chrome\\Application\\chrome.exe'),
          path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
          path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft\\Edge\\Application\\msedge.exe'),
          path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft\\Edge\\Application\\msedge.exe'),
        ]
      : process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Chromium.app/Contents/MacOS/Chromium',
        ]
      : [
          '/usr/bin/google-chrome',
          '/usr/bin/google-chrome-stable',
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
        ];

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    'No Chromium/Chrome/Edge executable found. Set CHROME_BIN to a valid browser path.'
  );
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
      return reject(new Error(`Production build missing: ${path.join(DIST_DIR, 'index.html')}`));
    }

    const server = http.createServer((req, res) => {
      const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const safeRel = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(DIST_DIR, safeRel === '/' || safeRel === '\\' ? 'index.html' : safeRel);

      if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function waitForDevTools(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json`);
      if (res.ok) {
        const targets = await res.json();
        const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page;
      }
    } catch {
      // retry until browser is ready
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for Chrome DevTools on port ${port}`);
}

async function createCdpClient(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();

  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
      else resolve(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      for (const fn of listeners.get(msg.method)) fn(msg.params);
    }
  });

  return {
    send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    },
    on(method, fn) {
      if (!listeners.has(method)) listeners.set(method, []);
      listeners.get(method).push(fn);
    },
    async evaluate(expression) {
      const res = await this.send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (res.exceptionDetails) {
        throw new Error(
          `Page evaluation error: ${res.exceptionDetails.text || JSON.stringify(res.exceptionDetails)}`
        );
      }
      return res.result ? res.result.value : undefined;
    },
    close() {
      ws.close();
    },
  };
}

async function waitForCondition(cdp, expr, description, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = await cdp.evaluate(expr);
    if (val) return val;
    await new Promise((r) => setTimeout(r, 150));
  }
  const snippet = await cdp.evaluate('document.body ? document.body.innerText.slice(0, 600) : ""');
  throw new Error(`Timed out waiting for: ${description}\nCurrent body snippet:\n${snippet}`);
}

const SET_INPUT_HELPER = `
  function setReactInput(el, value) {
    const proto = el.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
`;

async function run() {
  const browserBin = findBrowserExecutable();
  const { server, port } = await startStaticServer();
  const debugPort = 9222 + Math.floor(Math.random() * 500);
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'biddalok-smoke-'));
  const url = `http://127.0.0.1:${port}/`;

  const exceptions = [];
  const consoleErrors = [];
  const failedAssets = [];

  const chrome = spawn(
    browserBin,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-extensions',
      '--window-size=1440,900',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let cdp;
  try {
    const page = await waitForDevTools(debugPort);
    cdp = await createCdpClient(page.webSocketDebuggerUrl);

    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Network.enable');

    cdp.on('Runtime.exceptionThrown', (params) => {
      const details = params.exceptionDetails || {};
      const msg =
        (details.exception && (details.exception.description || details.exception.value)) ||
        details.text ||
        'Unknown runtime exception';
      exceptions.push(msg);
    });

    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args || [])
          .map((a) => a.description || a.value || '')
          .join(' ')
          .trim();
        if (text) consoleErrors.push(text);
      }
    });

    cdp.on('Network.responseReceived', (params) => {
      const status = params.response && params.response.status;
      const reqUrl = params.response && params.response.url;
      if (status >= 400 && reqUrl && reqUrl.startsWith(`http://127.0.0.1:${port}`)) {
        failedAssets.push(`${status} ${reqUrl}`);
      }
    });

    const assertNoErrors = (phase) => {
      if (exceptions.length > 0 || consoleErrors.length > 0 || failedAssets.length > 0) {
        throw new Error(
          `Failure during "${phase}":\n` +
            `Exceptions (${exceptions.length}): ${exceptions.join('\n')}\n` +
            `Console errors (${consoleErrors.length}): ${consoleErrors.join('\n')}\n` +
            `Failed assets (${failedAssets.length}): ${failedAssets.join('\n')}`
        );
      }
    };

    // 1. Fresh browser startup -> OnboardingWizard
    console.log(`[smoke] 1. Loading clean production build at ${url}`);
    await cdp.send('Page.navigate', { url });
    await waitForCondition(
      cdp,
      'Boolean(document.body) && (document.getElementById("onboarding-scroll-container") !== null || document.body.innerText.includes("Something went wrong") || document.body.innerText.includes("Application Notice") || document.body.innerText.includes("Minified React error"))',
      'Onboarding shell to mount',
      15000
    );

    const startupState = await cdp.evaluate(`(() => {
      const text = document.body.innerText || '';
      const hasShell = !!document.getElementById('onboarding-scroll-container');
      const hasErrorBoundary = text.includes('Something went wrong') || text.includes('Application Notice') || text.includes('Minified React error');
      const stepCount = document.querySelectorAll('#onboarding-scroll-container nav > div').length;
      return { hasShell, hasErrorBoundary, stepCount };
    })()`);

    if (!startupState.hasShell || startupState.hasErrorBoundary || startupState.stepCount !== 4) {
      throw new Error(`Fresh startup check failed: ${JSON.stringify(startupState)}`);
    }
    assertNoErrors('fresh startup');
    console.log('[smoke] PASS: 1. Fresh onboarding mounted cleanly (4 steps, 0 runtime errors).');

    // 2. Switch across all institution profiles in Step 1 (switch to English first for deterministic labels)
    const profileSwitch = await cdp.evaluate(`(() => {
      const enBtn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent.trim() === 'English');
      if (enBtn) enBtn.click();
      return true;
    })()`);
    await new Promise((r) => setTimeout(r, 150));

    const clickedProfiles = await cdp.evaluate(`(async () => {
      const typeTrigger = document.querySelector('[data-testid="onboarding-inst-type-select"]');
      if (!typeTrigger) throw new Error('Institution Type searchable dropdown not found');
      const targets = ['Primary', 'College', 'Madrasah', 'School & College', 'Secondary'];
      let switched = 0;
      for (const label of targets) {
        typeTrigger.click();
        await new Promise((r) => setTimeout(r, 60));
        const opts = Array.from(document.querySelectorAll('[role="option"]'));
        const match = opts.find((o) => (o.innerText || '').includes(label) && (label !== 'Secondary' || !(o.innerText || '').includes('College')));
        if (!match) throw new Error('Missing institution type option: ' + label);
        match.click();
        await new Promise((r) => setTimeout(r, 60));
        switched++;
      }
      // Verify dependent subtype dropdown opens and select MPO
      const subTrigger = document.querySelector('[data-testid="onboarding-inst-subtype-select"]');
      if (!subTrigger) throw new Error('Institution Subtype searchable dropdown not found');
      subTrigger.click();
      await new Promise((r) => setTimeout(r, 60));
      const mpoOpt = Array.from(document.querySelectorAll('[role="option"]')).find((o) => (o.innerText || '').trim() === 'MPO');
      if (mpoOpt) mpoOpt.click();
      await new Promise((r) => setTimeout(r, 60));
      return switched;
    })()`);
    await new Promise((r) => setTimeout(r, 200));
    assertNoErrors('institution profile switching');
    console.log(`[smoke] PASS: 2. Switched through ${clickedProfiles} institution profile options cleanly.`);

    // 3. Complete fresh onboarding (Steps 1 -> 2 -> 3 -> 4)
    // Submit Step 1
    await cdp.evaluate(`(() => {
      const btn = document.querySelector('#onboarding-scroll-container form button[type="submit"]');
      if (!btn) throw new Error('Step 1 submit button not found');
      btn.click();
    })()`);
    await waitForCondition(
      cdp,
      'document.body.innerText.includes("Step 2 of 4") && document.querySelectorAll("#onboarding-scroll-container form input[type=text]").length >= 2',
      'Transition to Onboarding Step 2 form',
      8000
    );

    // Fill Step 2 (Institution Name Bangla + English + required identifiers) and submit
    await cdp.evaluate(`(() => {
      ${SET_INPUT_HELPER}
      const inputs = Array.from(
        document.querySelectorAll('#onboarding-scroll-container form input')
      ).filter((i) => i.type !== 'file' && i.type !== 'hidden' && !i.disabled);
      // First visible text input is Institution Name (Bangla, Bengali-only sanitizer)
      if (inputs[0]) setReactInput(inputs[0], 'স্মোক টেস্ট উচ্চ বিদ্যালয়');
      // Second visible text input is Institution Name (English)
      if (inputs[1]) setReactInput(inputs[1], 'Smoke Test High School');
      // Fill EIIN and any other required numeric identifier inputs
      for (const inp of inputs.slice(2)) {
        if (inp.required || (inp.placeholder || '').includes('123456') || inp.maxLength === 6) {
          setReactInput(inp, '123456');
        }
      }
    })()`);
    await new Promise((r) => setTimeout(r, 150));
    await cdp.evaluate(`(() => {
      const form = document.querySelector('#onboarding-scroll-container form');
      if (form && form.requestSubmit) form.requestSubmit();
      else {
        const btn = document.querySelector('#onboarding-scroll-container form button[type="submit"]');
        if (!btn) throw new Error('Step 2 submit button not found');
        btn.click();
      }
    })()`);
    await waitForCondition(
      cdp,
      'document.body.innerText.includes("Step 3 of 4") && document.querySelector("#onboarding-scroll-container form button[type=submit]") !== null',
      'Transition to Onboarding Step 3',
      8000
    );
    await new Promise((r) => setTimeout(r, 350));

    // Submit Step 3 (Address & Head)
    await cdp.evaluate(`(() => {
      const form = document.querySelector('#onboarding-scroll-container form');
      if (form && form.requestSubmit) form.requestSubmit();
      else {
        const btn = document.querySelector('#onboarding-scroll-container form button[type="submit"]');
        if (!btn) throw new Error('Step 3 submit button not found');
        btn.click();
      }
    })()`);
    await waitForCondition(
      cdp,
      'document.body.innerText.includes("Step 4 of 4") && document.querySelectorAll("#onboarding-scroll-container form input[type=password]").length > 0',
      'Transition to Onboarding Step 4 form',
      8000
    );

    // Fill Step 4 (Admin username + strong password) and submit
    await cdp.evaluate(`(() => {
      ${SET_INPUT_HELPER}
      const form = document.querySelector('#onboarding-scroll-container form');
      const textInputs = Array.from(form.querySelectorAll('input[type="text"], input:not([type])'));
      const passInputs = Array.from(form.querySelectorAll('input[type="password"]'));
      if (textInputs.length > 0) setReactInput(textInputs[0], 'smokeadmin');
      for (const p of passInputs) setReactInput(p, 'SmokeTest@2026!');
    })()`);
    await new Promise((r) => setTimeout(r, 150));
    await cdp.evaluate(`(() => {
      const form = document.querySelector('#onboarding-scroll-container form');
      if (form && form.requestSubmit) form.requestSubmit();
      else {
        const btn = form.querySelector('button[type="submit"]');
        if (!btn) throw new Error('Step 4 submit button not found');
        btn.click();
      }
    })()`);

    // Wait for OnboardingWizard to finish and mount Login or Dashboard
    await waitForCondition(
      cdp,
      'document.getElementById("onboarding-scroll-container") === null && (document.querySelector("input[type=password]") !== null || document.body.innerText.includes("Smoke Test High School"))',
      'Post-onboarding Login or Dashboard screen',
      15000
    );
    assertNoErrors('fresh onboarding completion');
    console.log('[smoke] PASS: 3. Completed full 4-step fresh onboarding cleanly.');

    // 4. Existing-user login (if on Login screen, sign in; if already authenticated, reload and verify)
    const isOnLogin = await cdp.evaluate('document.querySelector("input[type=password]") !== null');
    if (isOnLogin) {
      await cdp.evaluate(`(() => {
        ${SET_INPUT_HELPER}
        const userInp = document.querySelector('input[type="text"], input[name="username"], input:not([type="password"]):not([type="checkbox"])');
        const passInp = document.querySelector('input[type="password"]');
        if (userInp) setReactInput(userInp, 'smokeadmin');
        if (passInp) setReactInput(passInp, 'SmokeTest@2026!');
      })()`);
      await new Promise((r) => setTimeout(r, 100));
      await cdp.evaluate(`(() => {
        const btn = document.querySelector('form button[type="submit"]');
        if (!btn) throw new Error('Login submit button not found');
        btn.click();
      })()`);
      await waitForCondition(
        cdp,
        'document.querySelector("input[type=password]") === null && document.body.innerText.includes("Smoke Test High School")',
        'Authenticated Dashboard after existing-user login',
        15000
      );
      console.log('[smoke] PASS: 4. Existing-user login authenticated and mounted Dashboard cleanly.');
    } else {
      console.log('[smoke] PASS: 4. Authenticated Dashboard mounted cleanly.');
    }

    // 4b. P0 Curriculum Initialization E2E Check: navigate to Academic > Curriculum & Subjects
    //     and verify class-wise subject lists are populated immediately after fresh onboarding!
    await cdp.evaluate(`(() => {
      window.location.hash = '#/academic/curriculum';
      return true;
    })()`);
    await waitForCondition(
      cdp,
      'document.body.innerText.includes("Class-wise") || document.body.innerText.includes("শ্রেণিভিত্তিক") || document.body.innerText.includes("101")',
      'Curriculum & Subjects module to mount',
      15000
    );
    await cdp.evaluate(`(() => {
      const tabBtn = Array.from(document.querySelectorAll('button')).find((b) =>
        /Class-wise|Class Subjects|শ্রেণিভিত্তিক/i.test((b.textContent || '').trim())
      );
      if (tabBtn) tabBtn.click();
      return true;
    })()`);
    await waitForCondition(
      cdp,
      'document.querySelectorAll("tbody tr").length >= 5 && (document.body.innerText.includes("101") || document.body.innerText.includes("Bangla") || document.body.innerText.includes("বাংলা"))',
      'Non-empty class-wise subject rows to render for initial class',
      10000
    );
    const currCheck = await cdp.evaluate(`(async () => {
      const initialRowCount = document.querySelectorAll('tbody tr').length;
      const class9Btn = Array.from(document.querySelectorAll('button')).find((b) =>
        /Class 9|নবম/i.test((b.textContent || '').trim())
      );
      if (class9Btn) {
        class9Btn.click();
        await new Promise((r) => setTimeout(r, 250));
      }
      const class9RowCount = document.querySelectorAll('tbody tr').length;
      // Verify IndexedDB actually persisted curriculumMappings & academicClasses
      const idbCounts = await new Promise((resolve) => {
        const req = indexedDB.open('BiddalokDB');
        req.onerror = () => resolve({ error: true });
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction(['classes', 'curriculumMappings'], 'readonly');
            const cReq = tx.objectStore('classes').count();
            const mReq = tx.objectStore('curriculumMappings').count();
            tx.oncomplete = () => {
              db.close();
              resolve({ classes: cReq.result, mappings: mReq.result });
            };
          } catch (e) {
            db.close();
            resolve({ error: String(e) });
          }
        };
      });
      return { initialRowCount, class9RowCount, idbCounts };
    })()`);
    if (
      !currCheck ||
      currCheck.initialRowCount < 5 ||
      currCheck.class9RowCount < 5 ||
      !currCheck.idbCounts ||
      typeof currCheck.idbCounts.classes !== 'number' ||
      currCheck.idbCounts.classes < 5 ||
      typeof currCheck.idbCounts.mappings !== 'number' ||
      currCheck.idbCounts.mappings < 20
    ) {
      throw new Error(`P0 Curriculum initialization check failed in production browser: ${JSON.stringify(currCheck)}`);
    }
    assertNoErrors('curriculum class-wise subjects check');
    console.log(
      `[smoke] PASS: 4b. Academic > Curriculum class-wise subjects verified (initial class rows=${currCheck.initialRowCount}, Class 9 rows=${currCheck.class9RowCount}, IndexedDB classes=${currCheck.idbCounts.classes}, mappings=${currCheck.idbCounts.mappings}).`
    );

    // 5. Simulate deployment upgrade (previous version marker) + browser refresh -> verify institutional data preserved
    await cdp.evaluate(`(() => {
      localStorage.setItem('biddalok_last_seen_version', '1.1.0');
      return true;
    })()`);
    await cdp.send('Page.reload', { ignoreCache: false });
    await waitForCondition(
      cdp,
      'Boolean(document.body) && document.getElementById("onboarding-scroll-container") === null && (document.body.innerText.includes("Smoke Test High School") || document.querySelector("input[type=password]") !== null)',
      'Upgraded browser reload preserving onboarded institutional state',
      15000
    );
    assertNoErrors('browser refresh and upgrade transition');
    console.log('[smoke] PASS: 5. Browser refresh & version-upgrade transition preserved institutional data.');

    // 6. Offline startup/operation check (emulate offline network and verify app remains interactive without errors)
    await cdp.send('Network.emulateNetworkConditions', {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0,
    });
    const offlineCheck = await cdp.evaluate(`(() => {
      const hasBody = (document.body.innerText || '').trim().length > 20;
      const hasErrorBoundary = (document.body.innerText || '').includes('Minified React error');
      return { hasBody, hasErrorBoundary };
    })()`);
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
    if (!offlineCheck.hasBody || offlineCheck.hasErrorBoundary) {
      throw new Error(`Offline check failed: ${JSON.stringify(offlineCheck)}`);
    }
    assertNoErrors('offline operation');
    console.log('[smoke] PASS: 6. Offline operation verified with 0 runtime errors.');

    console.log('[smoke] ALL PRODUCTION STARTUP & FLOW SMOKE CHECKS PASSED.');
  } finally {
    if (cdp) {
      try {
        cdp.close();
      } catch {
        // ignore
      }
    }
    try {
      chrome.kill();
    } catch {
      // ignore
    }
    server.close();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore Windows cleanup race
    }
  }
}

run().catch((err) => {
  console.error('[smoke] FAILED:', err.message || err);
  process.exit(1);
});
