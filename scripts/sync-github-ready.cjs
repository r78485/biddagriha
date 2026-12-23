/**
 * Synchronizes clean, tracked project updates from the primary Biddalok workspace
 * into `Biddalok - GitHub Ready`, commits on top of `origin/main` without
 * rewriting history, and pushes non-interactively to `https://github.com/AhammadAnsar/Biddalok.git`.
 *
 * Usage:
 *   node scripts/sync-github-ready.cjs "feat: your commit message"
 *   node scripts/sync-github-ready.cjs --no-push "chore: commit only"
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const srcRoot = path.resolve(__dirname, '..');
const dstRoot = path.join(srcRoot, 'Biddalok - GitHub Ready');

const EXCLUDE_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'release',
  'archive',
  'scratch',
  'biddalok_media',
  'Biddalok - GitHub Ready',
  'Website Demo with CMS',
  'assets',
  '.vite',
  'coverage',
  '.idea',
  '.vscode',
  'remediation',
  'Biddalok_Audit_Evidence',
  '.checkpoints',
  'Media',
]);

const EXCLUDE_FILES = new Set([
  '.env',
  '.env.local',
  'bun.lock',
  'biddalok.db',
  'biddalok_offline.sqlite',
  'desktop_app.log',
  'server.js',
  'metadata.json',
]);

const EXCLUDE_EXTS = ['.sqlite', '.sqlite3', '.db', '.bdlk', '.log', '.exe', '.msi'];

const args = process.argv.slice(2);
const noPush = args.includes('--no-push');
const commitMessage =
  args.filter((a) => a !== '--no-push').join(' ').trim() ||
  'chore: sync latest verified Biddalok updates';

if (!fs.existsSync(path.join(dstRoot, '.git'))) {
  console.error('ERROR: Biddalok - GitHub Ready/.git not found. Refusing to initialize a new repository.');
  process.exit(1);
}

function runGit(gitArgs, options = {}) {
  const res = spawnSync('git', ['-C', dstRoot, ...gitArgs], {
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
      GCM_INTERACTIVE: 'never',
    },
    ...options,
  });
  return res;
}

function shouldSkip(rel, isDir) {
  const name = path.basename(rel);
  if (isDir) return EXCLUDE_DIRS.has(name);
  if (EXCLUDE_FILES.has(name)) return true;
  if (/^\.env(\..+)?$/i.test(name) && name !== '.env.example') return true;
  const lower = name.toLowerCase();
  return EXCLUDE_EXTS.some((ext) => lower.endsWith(ext));
}

// 1. Fetch & fast-forward existing origin/main cleanly before copying files
const fetchRes = runGit(['fetch', 'origin']);
if (fetchRes.status !== 0) {
  console.warn('Warning: git fetch origin failed:', (fetchRes.stderr || '').trim());
} else {
  const pullRes = runGit(['pull', '--ff-only', 'origin', 'main']);
  if (pullRes.status !== 0) {
    console.warn('Note: fast-forward pull skipped:', (pullRes.stderr || '').trim());
  }
}

// 2. Sync clean allowlisted top-level entries from srcRoot into dstRoot
const existingTop = new Set(fs.readdirSync(dstRoot).filter((n) => n !== '.git'));
existingTop.add('vercel.json');
existingTop.add('.gitleaksignore');
existingTop.add('THIRD_PARTY_NOTICES.md');
existingTop.add('LICENSE');
existingTop.add('NOTICE');
let copied = 0;

function syncDir(relDir) {
  const absSrc = relDir ? path.join(srcRoot, relDir) : srcRoot;
  const absDst = relDir ? path.join(dstRoot, relDir) : dstRoot;
  for (const entry of fs.readdirSync(absSrc, { withFileTypes: true })) {
    const rel = relDir ? path.join(relDir, entry.name) : entry.name;
    if (!relDir && !existingTop.has(entry.name)) continue;
    if (shouldSkip(rel, entry.isDirectory())) continue;
    const s = path.join(absSrc, entry.name);
    const d = path.join(absDst, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(d, { recursive: true });
      syncDir(rel);
    } else {
      fs.mkdirSync(path.dirname(d), { recursive: true });
      const sb = fs.readFileSync(s);
      if (!fs.existsSync(d) || !fs.readFileSync(d).equals(sb)) {
        fs.writeFileSync(d, sb);
        copied++;
      }
    }
  }
}

syncDir('');
console.log(`Synced files: ${copied}`);

// 3. Stage & commit if working tree has changes
const statusBefore = runGit(['status', '--porcelain']);
if ((statusBefore.stdout || '').trim().length > 0) {
  runGit(['add', '-A']);
  const commitRes = runGit(['commit', '-m', commitMessage]);
  if (commitRes.status !== 0) {
    console.error('Commit failed:', commitRes.stderr || commitRes.stdout);
    process.exit(1);
  }
  console.log((commitRes.stdout || '').trim());
} else {
  console.log('No new file changes to commit.');
}

// 4. Push non-interactively to existing origin/main
if (!noPush) {
  const pushRes = runGit(['-c', 'credential.interactive=never', 'push', 'origin', 'main']);
  if (pushRes.status === 0) {
    console.log('Pushed cleanly to origin/main.');
  } else {
    console.error(
      'PUSH_AUTH_REQUIRED: Could not push non-interactively. Complete one-time GitHub login in PowerShell or click Push origin in GitHub Desktop.'
    );
    console.error((pushRes.stderr || pushRes.stdout || '').trim());
    process.exit(2);
  }
}
