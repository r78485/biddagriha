import { verifyNoPrivateDataLeakage } from './websitePublicProjector';

export interface GithubDeployParams {
  owner: string;
  repo: string;
  branch: string;
  /** Session-only least-privilege fine-grained PAT (`Contents: Read and Write`). Never persisted to DB! */
  token: string;
  files: Record<string, string>;
  commitMessage: string;
}

export interface GithubDeployResult {
  commitSha: string;
  commitUrl: string;
  changedFilesCount: number;
  skippedFilesCount: number;
  branch: string;
}

const GITHUB_API = 'https://api.github.com';

async function githubFetch(
  path: string,
  token: string,
  init: RequestInit = {}
): Promise<Response> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(
      'ইন্টারনেট সংযোগ নেই। গিটহাব ডিপ্লয়মেন্টের জন্য অনলাইন সংযোগ প্রয়োজন; অফলাইনে স্ট্যাটিক ZIP ডাউনলোড করতে পারেন।'
    );
  }

  const res = await fetch(`${GITHUB_API}${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token.trim()}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (!res.ok) {
    let detail = '';
    try {
      const json = await res.json();
      detail = json?.message || '';
    } catch {
      // ignore
    }
    if (res.status === 401) {
      throw new Error('গিটহাব টোকেন অবৈধ বা মেয়াদোত্তীর্ণ হয়েছে (401 Unauthorized)।');
    }
    if (res.status === 403) {
      throw new Error(`গিটহাব রিপোজিটরিতে লেখার অনুমতি নেই (403): ${detail || 'Contents: Write অনুমতি নিশ্চিত করুন'}`);
    }
    if (res.status === 404) {
      throw new Error(`রিপোজিটরি বা ব্রাঞ্চ পাওয়া যায়নি (404): ${detail}`);
    }
    throw new Error(`গিটহাব API ত্রুটি (${res.status}): ${detail || res.statusText}`);
  }
  return res;
}

/**
 * Computes git blob SHA-1 in browser WebCrypto so unchanged files can be skipped
 * before uploading blobs to GitHub.
 */
async function computeGitBlobSha1(content: string): Promise<string> {
  const body = new TextEncoder().encode(content);
  const header = new TextEncoder().encode(`blob ${body.byteLength}\0`);
  const combined = new Uint8Array(header.byteLength + body.byteLength);
  combined.set(header, 0);
  combined.set(body, header.byteLength);
  const hashBuf = await crypto.subtle.digest('SHA-1', combined);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyGithubRepositoryAccess(params: {
  owner: string;
  repo: string;
  branch: string;
  token: string;
}): Promise<{ fullName: string; defaultBranch: string; pushPermission: boolean }> {
  const { owner, repo, token } = params;
  if (!owner.trim() || !repo.trim() || !token.trim()) {
    throw new Error('গিটহাব ইউজার/অর্গানাইজেশন, রিপোজিটরি নাম এবং পার্সোনাল অ্যাক্সেস টোকেন আবশ্যক।');
  }
  const res = await githubFetch(
    `/repos/${encodeURIComponent(owner.trim())}/${encodeURIComponent(repo.trim())}`,
    token
  );
  const data = await res.json();
  return {
    fullName: data.full_name,
    defaultBranch: data.default_branch,
    pushPermission: Boolean(data.permissions?.push),
  };
}

/**
 * Verified GitHub Git Data API static site publisher for Mode A (GitHub -> Cloudflare Pages).
 * - Enforces privacy verification before ANY network request (never uploads tokens or private data).
 * - Detects changed files via Git blob SHA-1 diffing against the remote tree.
 * - Atomically commits changed files and updates the target branch ref.
 */
export async function deployStaticFilesToGithub(
  params: GithubDeployParams
): Promise<GithubDeployResult> {
  const { owner, repo, branch, token, files, commitMessage } = params;
  const cleanOwner = owner.trim();
  const cleanRepo = repo.trim();
  const cleanBranch = (branch || 'main').trim();

  if (!cleanOwner || !cleanRepo || !token.trim()) {
    throw new Error('রিপোজিটরি তথ্য এবং গিটহাব অ্যাক্সেস টোকেন সঠিকভাবে প্রদান করুন।');
  }

  // Enforce strict security scan (including guaranteeing the PAT itself is never inside any file!)
  const scan = verifyNoPrivateDataLeakage(files, [token.trim()]);
  if (!scan.safe) {
    throw new Error(`ডিপ্লয়মেন্ট বাতিল করা হয়েছে (নিরাপত্তা যাচাই ব্যর্থ): ${scan.violations.join('; ')}`);
  }

  const repoPath = `/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}`;

  // 1. Read current branch HEAD ref
  const refRes = await githubFetch(
    `${repoPath}/git/ref/heads/${encodeURIComponent(cleanBranch)}`,
    token
  );
  const refData = await refRes.json();
  const headCommitSha: string = refData.object.sha;

  // 2. Read current commit & recursive tree for changed-file detection
  const commitRes = await githubFetch(`${repoPath}/git/commits/${headCommitSha}`, token);
  const commitData = await commitRes.json();
  const baseTreeSha: string = commitData.tree.sha;

  const treeRes = await githubFetch(`${repoPath}/git/trees/${baseTreeSha}?recursive=1`, token);
  const treeData = await treeRes.json();
  const existingShaByPath = new Map<string, string>();
  for (const entry of treeData.tree || []) {
    if (entry.type === 'blob' && entry.path && entry.sha) {
      existingShaByPath.set(entry.path, entry.sha);
    }
  }

  // 3. Diff files and create blobs ONLY for changed/new files
  const treeEntries: Array<{ path: string; mode: '100644'; type: 'blob'; sha: string }> = [];
  let changedFilesCount = 0;
  let skippedFilesCount = 0;

  for (const [filePath, content] of Object.entries(files)) {
    const localSha = await computeGitBlobSha1(content);
    const remoteSha = existingShaByPath.get(filePath);
    if (remoteSha === localSha) {
      skippedFilesCount++;
      continue;
    }

    const blobRes = await githubFetch(`${repoPath}/git/blobs`, token, {
      method: 'POST',
      body: JSON.stringify({ content, encoding: 'utf-8' }),
    });
    const blobData = await blobRes.json();
    treeEntries.push({
      path: filePath,
      mode: '100644',
      type: 'blob',
      sha: blobData.sha,
    });
    changedFilesCount++;
  }

  if (changedFilesCount === 0) {
    return {
      commitSha: headCommitSha,
      commitUrl: `https://github.com/${cleanOwner}/${cleanRepo}/commit/${headCommitSha}`,
      changedFilesCount: 0,
      skippedFilesCount,
      branch: cleanBranch,
    };
  }

  // 4. Create new Git tree based on baseTreeSha
  const newTreeRes = await githubFetch(`${repoPath}/git/trees`, token, {
    method: 'POST',
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: treeEntries,
    }),
  });
  const newTreeData = await newTreeRes.json();

  // 5. Create commit
  const newCommitRes = await githubFetch(`${repoPath}/git/commits`, token, {
    method: 'POST',
    body: JSON.stringify({
      message: commitMessage,
      tree: newTreeData.sha,
      parents: [headCommitSha],
    }),
  });
  const newCommitData = await newCommitRes.json();

  // 6. Fast-forward branch ref
  await githubFetch(`${repoPath}/git/refs/heads/${encodeURIComponent(cleanBranch)}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ sha: newCommitData.sha, force: false }),
  });

  return {
    commitSha: newCommitData.sha,
    commitUrl: `https://github.com/${cleanOwner}/${cleanRepo}/commit/${newCommitData.sha}`,
    changedFilesCount,
    skippedFilesCount,
    branch: cleanBranch,
  };
}
