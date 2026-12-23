import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

const require = createRequire(import.meta.url);
const asar = require('@electron/asar');
const { runPostBuildFix } = require(path.resolve(process.cwd(), 'scripts/post-build-fix.cjs'));
const { verifyAppAsar } = require(path.resolve(process.cwd(), 'scripts/verify-electron-package.cjs'));

describe('Electron Packaging & Blank-Screen Prevention Integrity Gates', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'biddalok-pkg-integrity-'));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('post-build-fix strips crossorigin, guards registerSW.js for file://, and verifies local assets', () => {
    const distDir = path.join(tempDir, 'dist');
    const assetsDir = path.join(distDir, 'assets');
    fs.mkdirSync(assetsDir, { recursive: true });

    fs.writeFileSync(
      path.join(distDir, 'index.html'),
      `<!doctype html><html><head><script type="module" crossorigin src="./assets/index-abc.js"></script><link rel="stylesheet" crossorigin href="./assets/index-abc.css"></head><body><div id="root"></div></body></html>`,
      'utf8'
    );
    fs.writeFileSync(path.join(assetsDir, 'index-abc.js'), 'console.log("ok");', 'utf8');
    fs.writeFileSync(path.join(assetsDir, 'index-abc.css'), 'body{margin:0}', 'utf8');
    fs.writeFileSync(
      path.join(distDir, 'registerSW.js'),
      `if('serviceWorker' in navigator) {window.addEventListener('load', () => {navigator.serviceWorker.register('./sw.js', { scope: './' })})}`,
      'utf8'
    );

    const res = runPostBuildFix(distDir);
    expect(res.assetRefs).toEqual(['./assets/index-abc.js', './assets/index-abc.css']);

    const fixedHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    expect(fixedHtml).not.toContain('crossorigin');

    const fixedSw = fs.readFileSync(path.join(distDir, 'registerSW.js'), 'utf8');
    expect(fixedSw).toContain("window.location.protocol==='http:'");
    expect(fixedSw).toContain("window.location.protocol==='https:'");
  });

  it('post-build-fix fails hard if dist/index.html references a missing bundle asset', () => {
    const distDir = path.join(tempDir, 'dist');
    fs.mkdirSync(distDir, { recursive: true });
    fs.writeFileSync(
      path.join(distDir, 'index.html'),
      `<!doctype html><html><head><script type="module" src="./assets/missing-chunk.js"></script></head><body></body></html>`,
      'utf8'
    );

    expect(() => runPostBuildFix(distDir)).toThrow(/missing or empty assets/i);
  });

  it('verifyAppAsar rejects an app.asar missing dist/index.html (blank-screen regression guard)', async () => {
    const appDir = path.join(tempDir, 'broken-app');
    fs.mkdirSync(path.join(appDir, 'dist', 'fonts'), { recursive: true });
    fs.mkdirSync(path.join(appDir, 'electron'), { recursive: true });

    fs.writeFileSync(path.join(appDir, 'package.json'), '{"name":"biddalok","main":"electron/main.cjs"}');
    fs.writeFileSync(path.join(appDir, 'dist', 'fonts', 'test.woff2'), 'font');
    fs.writeFileSync(path.join(appDir, 'electron', 'main.cjs'), '');
    fs.writeFileSync(path.join(appDir, 'electron', 'preload.cjs'), '');
    fs.writeFileSync(path.join(appDir, 'electron', 'database.cjs'), '');
    fs.writeFileSync(path.join(appDir, 'electron', 'ipcMedia.cjs'), '');

    const asarPath = path.join(tempDir, 'broken.asar');
    await asar.createPackage(appDir, asarPath);

    expect(() => verifyAppAsar(asarPath)).toThrow(/dist\/index\.html/);
  });

  it('verifyAppAsar rejects an app.asar where dist/index.html references missing JS/CSS bundles', async () => {
    const appDir = path.join(tempDir, 'partial-app');
    fs.mkdirSync(path.join(appDir, 'dist', 'assets'), { recursive: true });
    fs.mkdirSync(path.join(appDir, 'electron'), { recursive: true });

    fs.writeFileSync(path.join(appDir, 'package.json'), '{"name":"biddalok","main":"electron/main.cjs"}');
    fs.writeFileSync(
      path.join(appDir, 'dist', 'index.html'),
      `<!doctype html><html><head><script type="module" src="./assets/index-ok.js"></script><link rel="stylesheet" href="./assets/missing.css"></head></html>`
    );
    fs.writeFileSync(path.join(appDir, 'dist', 'assets', 'index-ok.js'), 'console.log(1);');
    fs.writeFileSync(path.join(appDir, 'electron', 'main.cjs'), '');
    fs.writeFileSync(path.join(appDir, 'electron', 'preload.cjs'), '');
    fs.writeFileSync(path.join(appDir, 'electron', 'database.cjs'), '');
    fs.writeFileSync(path.join(appDir, 'electron', 'ipcMedia.cjs'), '');

    const asarPath = path.join(tempDir, 'partial.asar');
    await asar.createPackage(appDir, asarPath);

    expect(() => verifyAppAsar(asarPath)).toThrow(/dist\/assets\/missing\.css/);
  });

  it('verifyAppAsar passes when app.asar contains dist/index.html, all referenced assets, and Electron scripts', async () => {
    const appDir = path.join(tempDir, 'valid-app');
    fs.mkdirSync(path.join(appDir, 'dist', 'assets'), { recursive: true });
    fs.mkdirSync(path.join(appDir, 'electron'), { recursive: true });

    fs.writeFileSync(path.join(appDir, 'package.json'), '{"name":"biddalok","main":"electron/main.cjs"}');
    fs.writeFileSync(
      path.join(appDir, 'dist', 'index.html'),
      `<!doctype html><html><head><script type="module" src="./assets/index-ok.js"></script><link rel="stylesheet" href="./assets/index-ok.css"></head></html>`
    );
    fs.writeFileSync(path.join(appDir, 'dist', 'assets', 'index-ok.js'), 'console.log(1);');
    fs.writeFileSync(path.join(appDir, 'dist', 'assets', 'index-ok.css'), 'body{}');
    fs.writeFileSync(path.join(appDir, 'electron', 'main.cjs'), '');
    fs.writeFileSync(path.join(appDir, 'electron', 'preload.cjs'), '');
    fs.writeFileSync(path.join(appDir, 'electron', 'database.cjs'), '');
    fs.writeFileSync(path.join(appDir, 'electron', 'ipcMedia.cjs'), '');

    const asarPath = path.join(tempDir, 'valid.asar');
    await asar.createPackage(appDir, asarPath);

    const summary = verifyAppAsar(asarPath);
    expect(summary.referencedAssets).toBe(2);
    expect(summary.distAssetCount).toBe(2);
  });
});
