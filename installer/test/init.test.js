'use strict';

// `ironclad init` tests: marker-balance safety (unbalanced START/END must
// never delete user text) and argument parsing (a malformed or unknown
// argument must refuse instead of guessing). Plain node:assert, same style
// as smoke.test.js.

const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.join(__dirname, '..', '..');
const IRONCLAD_BIN = path.join(REPO_ROOT, 'bin', 'ironclad');
const INSTALL_JS = path.join(REPO_ROOT, 'installer', 'install.js');

function runInstaller(home) {
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  spawnSync('node', [INSTALL_JS], { input: '1\n', env, stdio: ['pipe', 'pipe', 'pipe'] });
}

function runInit(home, args) {
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  return spawnSync('node', [IRONCLAD_BIN, 'init', ...args], { env, encoding: 'utf8' });
}

function markerCases() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-init-'));
  runInstaller(home);

  const cases = [
    { name: 'START without END', content: '<!-- IRONCLAD START -->\nuser text, no end.\n' },
    { name: 'END without START', content: 'user text.\n<!-- IRONCLAD END -->\nmore text.\n' },
    {
      name: 'two START markers',
      content: '<!-- IRONCLAD START -->\nA\n<!-- IRONCLAD START -->\nB\n<!-- IRONCLAD END -->\n',
    },
  ];

  for (const { name, content } of cases) {
    const proj = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-proj-'));
    const claudeMd = path.join(proj, 'CLAUDE.md');
    fs.writeFileSync(claudeMd, content, 'utf8');

    const result = runInit(home, ['--path', proj]);

    assert.notStrictEqual(result.status, 0, `${name}: expected non-zero exit`);
    assert.strictEqual(
      fs.readFileSync(claudeMd, 'utf8'),
      content,
      `${name}: file must be untouched when markers are unbalanced`
    );

    fs.rmSync(proj, { recursive: true, force: true });
  }

  // Sanity check: the normal single START/END pair still updates in place,
  // identically on a second run (this is what the unbalanced check must
  // not break).
  const proj = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-proj-'));
  const claudeMd = path.join(proj, 'CLAUDE.md');
  let result = runInit(home, ['--path', proj]);
  assert.strictEqual(result.status, 0, 'normal init: expected exit 0');
  const firstRun = fs.readFileSync(claudeMd, 'utf8');
  result = runInit(home, ['--path', proj]);
  assert.strictEqual(result.status, 0, 'normal re-init: expected exit 0');
  assert.strictEqual(
    fs.readFileSync(claudeMd, 'utf8'),
    firstRun,
    'normal re-init: content must be unchanged'
  );
  fs.rmSync(proj, { recursive: true, force: true });

  fs.rmSync(home, { recursive: true, force: true });
  console.log('init marker-balance cases passed');
}

function argParsingCases() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-init-'));
  runInstaller(home);

  // --path=<dir> must write to <dir>, never silently fall back to cwd.
  {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-target-'));
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-cwd-'));
    const result = spawnSync(
      'node',
      [IRONCLAD_BIN, 'init', `--path=${target}`],
      { cwd, env: { ...process.env, HOME: home, USERPROFILE: home }, encoding: 'utf8' }
    );
    assert.strictEqual(result.status, 0, '--path=<dir>: expected exit 0');
    assert.ok(fs.existsSync(path.join(target, 'CLAUDE.md')), '--path=<dir>: must write to target');
    assert.ok(!fs.existsSync(path.join(cwd, 'CLAUDE.md')), '--path=<dir>: must not write to cwd');
    fs.rmSync(target, { recursive: true, force: true });
    fs.rmSync(cwd, { recursive: true, force: true });
  }

  // Unknown flag, --path swallowing another flag as its value, a
  // nonexistent --path directory, and an existing-file --path must all
  // refuse with a non-zero exit and create nothing.
  const badCases = [
    ['--bogus'],
    ['--path', '--foo'],
    ['--path', path.join(os.tmpdir(), 'ironclad-does-not-exist-' + Date.now())],
  ];
  for (const args of badCases) {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-cwd-'));
    const result = spawnSync('node', [IRONCLAD_BIN, 'init', ...args], {
      cwd,
      env: { ...process.env, HOME: home, USERPROFILE: home },
      encoding: 'utf8',
    });
    assert.notStrictEqual(result.status, 0, `${args.join(' ')}: expected non-zero exit`);
    assert.ok(!fs.existsSync(path.join(cwd, 'CLAUDE.md')), `${args.join(' ')}: must create nothing`);
    fs.rmSync(cwd, { recursive: true, force: true });
  }

  {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-target-'));
    const file = path.join(target, 'somefile.txt');
    fs.writeFileSync(file, '', 'utf8');
    const result = spawnSync('node', [IRONCLAD_BIN, 'init', '--path', file], {
      env: { ...process.env, HOME: home, USERPROFILE: home },
      encoding: 'utf8',
    });
    assert.notStrictEqual(result.status, 0, '--path <file>: expected non-zero exit, not a crash');
    assert.ok(!(result.stderr || '').includes('at Object'), '--path <file>: must not print a raw stack trace');
    fs.rmSync(target, { recursive: true, force: true });
  }

  fs.rmSync(home, { recursive: true, force: true });
  console.log('init argument-parsing cases passed');
}

function contentHash(contentDir) {
  const hash = crypto.createHash('sha256');
  const files = fs.readdirSync(contentDir)
    .filter((name) => name.endsWith('.md'))
    .sort();
  for (const name of files) {
    hash.update(name).update('\0').update(fs.readFileSync(path.join(contentDir, name))).update('\0');
  }
  return hash.digest('hex');
}

function projectBundleCases() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-init-home-'));
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-init-project-'));
  const generatedFiles = [
    path.join(project, 'CLAUDE.md'),
    path.join(project, 'AGENTS.md'),
    path.join(project, '.github', 'muse-instructions.md'),
  ];

  try {
    fs.mkdirSync(path.dirname(generatedFiles[2]), { recursive: true });
    fs.writeFileSync(generatedFiles[0], 'Project-specific Claude notes.\n', 'utf8');
    fs.writeFileSync(generatedFiles[1], 'Project-specific agent notes.\n', 'utf8');
    fs.writeFileSync(generatedFiles[2], 'Project-specific Copilot notes.\n', 'utf8');

    const result = runInit(home, ['--path', project]);
    assert.strictEqual(result.status, 0, result.stderr || 'init should work without a user installation');
    assert.ok(!fs.existsSync(path.join(home, '.ironclad')), 'init should use repository content without installing globally');

    const codeownersExample = path.join(project, '.github', 'CODEOWNERS.ironclad.example');
    assert.ok(fs.existsSync(codeownersExample), 'init should offer an optional CODEOWNERS example');
    assert.match(fs.readFileSync(codeownersExample, 'utf8'), /Optional template/);
    fs.writeFileSync(codeownersExample, '# project-owned CODEOWNERS guidance\n', 'utf8');

    const version = fs.readFileSync(path.join(REPO_ROOT, 'VERSION'), 'utf8').trim();
    const sourceContent = path.join(REPO_ROOT, 'content');
    const bundledContent = path.join(project, '.ironclad', 'ironclad-content');
    const hash = contentHash(sourceContent);
    assert.strictEqual(
      fs.readFileSync(path.join(bundledContent, 'VERSION'), 'utf8'),
      fs.readFileSync(path.join(REPO_ROOT, 'VERSION'), 'utf8'),
      'project bundle must pin the source version'
    );
    const bundledFiles = fs.readdirSync(bundledContent).filter((name) => name.endsWith('.md')).sort();
    const sourceFiles = fs.readdirSync(sourceContent).filter((name) => name.endsWith('.md')).sort();
    assert.deepStrictEqual(bundledFiles, sourceFiles, 'project rule bundle must include all canonical Markdown files');
    for (const name of sourceFiles) {
      assert.deepStrictEqual(
        fs.readFileSync(path.join(bundledContent, name)),
        fs.readFileSync(path.join(sourceContent, name)),
        `${name}: project copy must match canonical content`
      );
    }

    for (const target of generatedFiles) {
      const text = fs.readFileSync(target, 'utf8');
      assert.match(text, /Project-specific .* notes\./, `${path.basename(target)} must preserve user text`);
      assert.ok(text.includes(`Ironclad version: ${version}`), `${target} must declare the source version`);
      assert.ok(text.includes(`Content SHA-256: ${hash}`), `${target} must declare the content hash`);
      assert.ok(text.includes('.ironclad/ironclad-content/task-routing.md'));
    }

    const firstRun = generatedFiles.map((target) => fs.readFileSync(target, 'utf8'));
    const resultAgain = runInit(home, ['--path', project]);
    assert.strictEqual(resultAgain.status, 0, resultAgain.stderr);
    assert.deepStrictEqual(
      generatedFiles.map((target) => fs.readFileSync(target, 'utf8')),
      firstRun,
      're-running init without source changes must produce no instruction-file diff'
    );
    assert.strictEqual(fs.readFileSync(codeownersExample, 'utf8'), '# project-owned CODEOWNERS guidance\n', 're-init must preserve a project-owned governance example');

    const blockedProject = path.join(project, 'blocked');
    const blockedFiles = [
      path.join(blockedProject, 'CLAUDE.md'),
      path.join(blockedProject, 'AGENTS.md'),
      path.join(blockedProject, '.github', 'muse-instructions.md'),
    ];
    fs.mkdirSync(path.dirname(blockedFiles[2]), { recursive: true });
    const userText = [
      'Preserve this Claude file.\n',
      '<!-- IRONCLAD START -->\nuser-owned text without an end marker.\n',
      'Preserve this Copilot file.\n',
    ];
    blockedFiles.forEach((filePath, index) => fs.writeFileSync(filePath, userText[index], 'utf8'));
    const blockedResult = runInit(home, ['--path', blockedProject]);
    assert.notStrictEqual(blockedResult.status, 0, 'unbalanced markers must reject the entire init');
    assert.deepStrictEqual(
      blockedFiles.map((filePath) => fs.readFileSync(filePath, 'utf8')),
      userText,
      'no instruction file may change when any generated block has unbalanced markers'
    );
    assert.ok(!fs.existsSync(path.join(blockedProject, '.ironclad')));
    console.log('init project bundle cases passed: version/hash, local content, idempotency, marker safety');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
    fs.rmSync(project, { recursive: true, force: true });
  }
}

markerCases();
argParsingCases();
projectBundleCases();
