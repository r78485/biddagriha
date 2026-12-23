/**
 * Post-build hardening & verification for Electron + Web/PWA compatibility.
 * 1. Strips `crossorigin` attributes from `dist/index.html` so `file://` ES modules load reliably.
 * 2. Guards `dist/registerSW.js` so Service Workers ONLY register on `http:`/`https:`,
 *    never on Electron `file://` (prevents Workbox Failed-to-fetch errors and stale SW blank screens).
 * 3. Asserts that `dist/index.html` and every `./assets/...` script/stylesheet it references exist.
 */
const fs = require('fs');
const path = require('path');

function extractLocalAssetRefs(html) {
  const refs = new Set();
  const attrRegex = /(?:src|href)=["'](\.\/assets\/[^"']+)["']/gi;
  let match;
  while ((match = attrRegex.exec(html)) !== null) {
    refs.add(match[1]);
  }
  return Array.from(refs);
}

function runPostBuildFix(distDir = path.join(__dirname, '../dist')) {
  const indexPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`FATAL: Missing built entry file: ${indexPath}`);
  }

  let content = fs.readFileSync(indexPath, 'utf8');
  content = content.replace(/ crossorigin/g, '');
  fs.writeFileSync(indexPath, content, 'utf8');
  console.log('Fixed crossorigin in index.html for local file execution');

  // Guard PWA service worker registration so Electron file:// never registers a broken SW
  const registerSwPath = path.join(distDir, 'registerSW.js');
  if (fs.existsSync(registerSwPath)) {
    const swScript = fs.readFileSync(registerSwPath, 'utf8');
    if (!swScript.includes('window.location.protocol')) {
      const guarded =
        "if(typeof window!=='undefined'&&(window.location.protocol==='http:'||window.location.protocol==='https:')&&'serviceWorker'in navigator){" +
        "window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{})})" +
        "}\n";
      fs.writeFileSync(registerSwPath, guarded, 'utf8');
      console.log('Guarded registerSW.js to skip file:// desktop protocol');
    }
  }

  // Verify every asset referenced by dist/index.html actually exists and is non-empty
  const assetRefs = extractLocalAssetRefs(content);
  if (assetRefs.length === 0) {
    throw new Error('FATAL: dist/index.html contains no ./assets/ script or stylesheet references.');
  }

  const missing = [];
  for (const relRef of assetRefs) {
    const normalized = relRef.replace(/^\.\//, '');
    const absPath = path.join(distDir, normalized);
    if (!fs.existsSync(absPath) || fs.statSync(absPath).size === 0) {
      missing.push(relRef);
    }
  }

  if (missing.length > 0) {
    throw new Error(`FATAL: dist/index.html references missing or empty assets: ${missing.join(', ')}`);
  }

  console.log(`Verified dist/index.html and ${assetRefs.length} referenced bundle assets.`);
  return { indexPath, assetRefs };
}

if (require.main === module) {
  try {
    runPostBuildFix();
  } catch (err) {
    console.error(err.message || err);
    process.exit(1);
  }
}

module.exports = { runPostBuildFix, extractLocalAssetRefs };
