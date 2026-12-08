'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const BIN = path.join(ROOT, 'bin', 'ironclad');

function runGit(args, cwd) {
  const res = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.strictEqual(res.status, 0, `git ${args.join(' ')} failed: ${res.stderr}`);
  return res.stdout.trim();
}

function runCli(args, cwd) {
  return spawnSync('node', [BIN, 'pr-review', ...args], { cwd, encoding: 'utf8' });
}

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-pr-review-test-'));
const repoDir = path.join(tmpRoot, 'repo');
fs.mkdirSync(repoDir, { recursive: true });

try {
  runGit(['init', '-b', 'main'], repoDir);
  runGit(['config', 'user.email', 'test@example.com'], repoDir);
  runGit(['config', 'user.name', 'Test User'], repoDir);

  fs.writeFileSync(path.join(repoDir, 'app.js'), 'function greet() { return "hi"; }\n', 'utf8');
  runGit(['add', 'app.js'], repoDir);
  runGit(['commit', '-m', 'chore: initial commit'], repoDir);

  // 1. Clean repo with no diff returns empty status
  const emptyOut = path.join(tmpRoot, 'out-empty');
  const emptyRes = runCli(['--out', emptyOut, '--json'], repoDir);
  assert.strictEqual(emptyRes.status, 0, emptyRes.stderr);
  assert.strictEqual(JSON.parse(emptyRes.stdout).status, 'empty');

  // 2. Uncommitted changes (modified + untracked) are staged into diff.patch and claims.md
  fs.writeFileSync(path.join(repoDir, 'app.js'), 'function greet(name) { return "hi " + name; }\n', 'utf8');
  fs.writeFileSync(path.join(repoDir, 'extra.js'), 'module.exports = 42;\n', 'utf8');
  const dirtyOut = path.join(tmpRoot, 'out-dirty');
  const dirtyRes = runCli(['--out', dirtyOut, '--json'], repoDir);
  assert.strictEqual(dirtyRes.status, 0, dirtyRes.stderr);
  const dirtyManifest = JSON.parse(dirtyRes.stdout);
  assert.strictEqual(dirtyManifest.status, 'staged');
  assert.strictEqual(dirtyManifest.source, 'uncommitted');
  assert.deepStrictEqual(dirtyManifest.changedFiles.sort(), ['app.js', 'extra.js']);
  const dirtyDiff = fs.readFileSync(dirtyManifest.diffPath, 'utf8');
  assert.ok(dirtyDiff.includes('function greet(name)'), 'diff.patch must include modified file');
  assert.ok(dirtyDiff.includes('module.exports = 42;'), 'diff.patch must include untracked file');
  assert.ok(fs.existsSync(dirtyManifest.claimsPath), 'claims.md must be staged separately');

  // 3. Branch diff with commit messages isolated in claims.md
  runGit(['checkout', '-b', 'feat/greet'], repoDir);
  runGit(['add', 'app.js', 'extra.js'], repoDir);
  runGit(['commit', '-m', 'feat: accept name in greet'], repoDir);

  const branchOut = path.join(tmpRoot, 'out-branch');
  const branchRes = runCli([
    '--base', 'main',
    '--lenses', 'edge-case-hunter,verification-gap',
    '--format', 'markdown',
    '--report', path.join(tmpRoot, 'report.md'),
    '--out', branchOut,
    '--json',
  ], repoDir);
  assert.strictEqual(branchRes.status, 0, branchRes.stderr);
  const branchManifest = JSON.parse(branchRes.stdout);
  assert.strictEqual(branchManifest.source, 'branch:HEAD');
  assert.deepStrictEqual(branchManifest.lenses, ['edge-case-hunter', 'verification-gap']);
  assert.strictEqual(branchManifest.outputFormat, 'markdown');
  assert.strictEqual(branchManifest.reportPath, path.join(tmpRoot, 'report.md'));
  const branchClaims = fs.readFileSync(branchManifest.claimsPath, 'utf8');
  assert.ok(branchClaims.includes('feat: accept name in greet'), 'claims.md must include commit message');
  const branchDiff = fs.readFileSync(branchManifest.diffPath, 'utf8');
  assert.ok(!branchDiff.includes('feat: accept name in greet'), 'diff.patch must not include commit messages');

  // 4. Invalid lens or format fails cleanly
  const badLens = runCli(['--lenses', 'unknown-lens'], repoDir);
  assert.notStrictEqual(badLens.status, 0);
  assert.ok(badLens.stderr.includes('Invalid lens(es)'));

  const badFormat = runCli(['--format', 'xml'], repoDir);
  assert.notStrictEqual(badFormat.status, 0);
  assert.ok(badFormat.stderr.includes('Invalid --format'));

  // 5. Docs-only diff selects editorial lenses + adversarial (skips code-only lenses)
  runGit(['checkout', 'main'], repoDir);
  runGit(['checkout', '-b', 'docs/readme'], repoDir);
  fs.writeFileSync(path.join(repoDir, 'README.md'), '# Project\n\nDocs update.\n', 'utf8');
  runGit(['add', 'README.md'], repoDir);
  runGit(['commit', '-m', 'docs: add readme'], repoDir);

  const docsOut = path.join(tmpRoot, 'out-docs');
  const docsRes = runCli(['--base', 'main', '--out', docsOut, '--json'], repoDir);
  assert.strictEqual(docsRes.status, 0, docsRes.stderr);
  const docsManifest = JSON.parse(docsRes.stdout);
  assert.deepStrictEqual(docsManifest.contentClasses, ['docs']);
  assert.deepStrictEqual(docsManifest.lenses, ['adversarial', 'structure', 'prose']);

  // 6. --assemble renders canonical markdown + json report with cross-lens overlap
  const findingsPath = path.join(tmpRoot, 'findings.json');
  const assembledReportPath = path.join(tmpRoot, 'assembled.md');
  fs.writeFileSync(findingsPath, JSON.stringify([
    {
      lens: 'adversarial',
      location: 'app.js:1',
      trigger_condition: 'Missing null guard on name',
      guard_snippet: 'if (!name) throw new TypeError("name required");',
      potential_consequence: 'Returns "hi undefined" to caller',
    },
    {
      lens: 'edge-case-hunter',
      location: 'app.js:1',
      trigger_condition: 'Empty string name accepted without validation',
      guard_snippet: 'if (typeof name !== "string" || !name.trim()) return "hi";',
      potential_consequence: 'Produces trailing space greeting',
    },
  ]), 'utf8');

  const assembleRes = runCli(['--assemble', findingsPath, '--format', 'both', '--report', assembledReportPath], repoDir);
  assert.strictEqual(assembleRes.status, 0, assembleRes.stderr);
  const reportText = fs.readFileSync(assembledReportPath, 'utf8');
  assert.ok(reportText.includes('## Cross-lens overlap'), 'report must highlight cross-lens overlap');
  assert.ok(reportText.includes('`app.js:1` flagged by: adversarial, edge-case-hunter'));
  assert.ok(reportText.includes('## Lens: adversarial (1)'));
  assert.ok(reportText.includes('## Canonical JSON'));

  // 7. --assemble rejects malformed findings
  const badFindingsPath = path.join(tmpRoot, 'bad-findings.json');
  fs.writeFileSync(badFindingsPath, JSON.stringify([{ lens: 'adversarial' }]), 'utf8');
  const badAssemble = runCli(['--assemble', badFindingsPath], repoDir);
  assert.notStrictEqual(badAssemble.status, 0);
  assert.ok(badAssemble.stderr.includes('missing required string field'));

  console.log('pr-review: CLI stages diff/claims separately, classifies code/docs, assembles reports, and validates flags');
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
