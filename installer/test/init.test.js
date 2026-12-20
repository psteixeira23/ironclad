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
const { installerTestEnv, installedCliPaths, readText, readTextBuffer } = require('./test-utils');

const REPO_ROOT = path.join(__dirname, '..', '..');
const IRONCLAD_BIN = path.join(REPO_ROOT, 'bin', 'ironclad');
const INSTALL_JS = path.join(REPO_ROOT, 'installer', 'install.js');

function runInstaller(home) {
  const env = installerTestEnv(home);
  return spawnSync('node', [INSTALL_JS], { input: '1\ny\nn\nN\n', env, encoding: 'utf8' });
}

function runInit(home, args, initFlags = ['--yes', '--telemetry=skip']) {
  const env = installerTestEnv(home);
  return spawnSync('node', [IRONCLAD_BIN, 'init', ...args, ...initFlags], { env, encoding: 'utf8' });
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
      readText(claudeMd),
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
  const firstRun = readText(claudeMd);
  result = runInit(home, ['--path', proj]);
  assert.strictEqual(result.status, 0, 'normal re-init: expected exit 0');
  assert.strictEqual(
    readText(claudeMd),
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
      [IRONCLAD_BIN, 'init', `--path=${target}`, '--yes', '--telemetry=skip'],
      { cwd, env: installerTestEnv(home), encoding: 'utf8' }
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
      env: installerTestEnv(home),
      encoding: 'utf8',
    });
    assert.notStrictEqual(result.status, 0, `${args.join(' ')}: expected non-zero exit`);
    assert.ok(!fs.existsSync(path.join(cwd, 'CLAUDE.md')), `${args.join(' ')}: must create nothing`);
    fs.rmSync(cwd, { recursive: true, force: true });
  }

  {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-no-consent-'));
    const result = spawnSync('node', [IRONCLAD_BIN, 'init', '--path', target], {
      cwd: target, env: installerTestEnv(home), encoding: 'utf8',
    });
    assert.notStrictEqual(result.status, 0);
    assert.match(result.stderr, /Non-interactive init requires explicit confirmation: pass --yes/);
    assert.deepStrictEqual(fs.readdirSync(target), [], 'missing confirmation must not create partial files');
    fs.rmSync(target, { recursive: true, force: true });
  }

  {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-target-'));
    const file = path.join(target, 'somefile.txt');
    fs.writeFileSync(file, '', 'utf8');
    const result = spawnSync('node', [IRONCLAD_BIN, 'init', '--path', file], {
      env: installerTestEnv(home),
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
    hash.update(name).update('\0').update(readTextBuffer(path.join(contentDir, name))).update('\0');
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
    assert.match(readText(codeownersExample), /Optional template/);
    fs.writeFileSync(codeownersExample, '# project-owned CODEOWNERS guidance\n', 'utf8');

    const version = readText(path.join(REPO_ROOT, 'VERSION')).trim();
    const sourceContent = path.join(REPO_ROOT, 'content');
    const bundledContent = path.join(project, '.ironclad', 'ironclad-content');
    const hash = contentHash(sourceContent);
    assert.strictEqual(
      readText(path.join(bundledContent, 'VERSION')),
      readText(path.join(REPO_ROOT, 'VERSION')),
      'project bundle must pin the source version'
    );
    const bundledFiles = fs.readdirSync(bundledContent).filter((name) => name.endsWith('.md')).sort();
    const sourceFiles = fs.readdirSync(sourceContent).filter((name) => name.endsWith('.md')).sort();
    assert.deepStrictEqual(bundledFiles, sourceFiles, 'project rule bundle must include all canonical Markdown files');
    for (const name of sourceFiles) {
      assert.deepStrictEqual(
        readTextBuffer(path.join(bundledContent, name)),
        readTextBuffer(path.join(sourceContent, name)),
        `${name}: project copy must match canonical content`
      );
    }

    for (const target of generatedFiles) {
      const text = readText(target);
      assert.match(text, /Project-specific .* notes\./, `${path.basename(target)} must preserve user text`);
      assert.ok(text.includes(`Ironclad version: ${version}`), `${target} must declare the source version`);
      assert.ok(text.includes(`Content SHA-256: ${hash}`), `${target} must declare the content hash`);
      assert.ok(text.includes('.ironclad/ironclad-content/'));
      assert.match(text, /Prevent financial bugs by class/);
      assert.match(text, /never log sensitive data/);
      assert.match(text, /Inline rules SHA-256: [a-f0-9]{64}/);
    }
    assert.strictEqual(generatedFiles.map(readText).map((text) => text.match(/<!-- IRONCLAD START -->[\s\S]*?<!-- IRONCLAD END -->/)[0]).every((block, _, all) => block === all[0]), true, 'all harnesses must receive identical inline rules');

    const firstRun = generatedFiles.map((target) => readText(target));
    const resultAgain = runInit(home, ['--path', project]);
    assert.strictEqual(resultAgain.status, 0, resultAgain.stderr);
    assert.doesNotMatch(resultAgain.stdout, /Adopt the Ironclad telemetry/);
    assert.ok(!fs.existsSync(path.join(project, 'telemetry')));
    assert.deepStrictEqual(
      generatedFiles.map((target) => readText(target)),
      firstRun,
      're-running init without source changes must produce no instruction-file diff'
    );
    assert.strictEqual(readText(codeownersExample), '# project-owned CODEOWNERS guidance\n', 're-init must preserve a project-owned governance example');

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
      blockedFiles.map((filePath) => readText(filePath)),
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

function telemetryChoiceCases() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-init-home-'));
  try {
    const installation = runInstaller(home);
    assert.strictEqual(installation.status, 0, installation.stderr || 'isolated installation failed');
    const adopting = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-adopt-'));
    fs.mkdirSync(path.join(adopting, 'src'));
    const installedCli = installedCliPaths(home).find((filePath) => filePath.endsWith(process.platform === 'win32' ? 'ironclad.js' : `${path.sep}ironclad`));
    assert.ok(installedCli, 'installed JavaScript CLI path must be recorded');
    const adopted = spawnSync(process.execPath, [
      installedCli, 'init', '--path', adopting, '--yes', '--telemetry=adopt',
    ], { env: installerTestEnv(home), encoding: 'utf8' });
    assert.strictEqual(adopted.status, 0, adopted.stderr);
    assert.match(adopted.stdout, /Template files to copy/);
    assert.strictEqual(readText(path.join(adopting, '.ironclad/telemetry-choice.json')).includes('"choice": "adopt"'), true);
    for (const name of ['telemetry.cjs', 'telemetry-canary.test.cjs', 'verify-telemetry.cjs', 'ironclad-telemetry.config.json', 'README.md']) {
      assert.ok(fs.existsSync(path.join(adopting, 'telemetry', name)), `${name} must be copied on adoption`);
    }
    const gate = spawnSync('node', ['telemetry/verify-telemetry.cjs', 'telemetry/ironclad-telemetry.config.json'], {
      cwd: adopting, encoding: 'utf8',
    });
    assert.strictEqual(gate.status, 0, gate.stderr || gate.stdout);
    assert.match(gate.stdout, /Financial telemetry gate: PASS/);
    const secondInit = runInit(home, ['--path', adopting]);
    assert.strictEqual(secondInit.status, 0, secondInit.stderr);
    assert.doesNotMatch(secondInit.stdout, /Adopt the Ironclad telemetry/);
    fs.writeFileSync(path.join(adopting, '.ironclad', 'config'), 'core\n');
    const preservedOutside = ['CLAUDE.md', 'AGENTS.md', '.github/muse-instructions.md'].map((name) => {
      const file = path.join(adopting, name);
      const before = readTextBuffer(file);
      const start = before.indexOf(Buffer.from('<!-- IRONCLAD START -->'));
      const end = before.indexOf(Buffer.from('<!-- IRONCLAD END -->')) + Buffer.byteLength('<!-- IRONCLAD END -->');
      const outside = Buffer.concat([before.subarray(0, start), before.subarray(end)]);
      fs.appendFileSync(file, 'user-owned byte sentinel\n');
      return [file, outside, readTextBuffer(file).subarray(readTextBuffer(file).indexOf(Buffer.from('user-owned byte sentinel')))];
    });
    fs.appendFileSync(path.join(adopting, 'telemetry', 'README.md'), '\nlocal edit\n');
    const beforeUnconfirmedDeinit = preservedOutside.map(([file]) => readTextBuffer(file));
    const unconfirmedDeinit = spawnSync('node', [IRONCLAD_BIN, 'deinit', '--path', adopting], {
      env: installerTestEnv(home), encoding: 'utf8',
    });
    assert.notStrictEqual(unconfirmedDeinit.status, 0);
    assert.match(unconfirmedDeinit.stderr, /non-interactive deinit requires --yes/);
    assert.deepStrictEqual(preservedOutside.map(([file]) => readTextBuffer(file)), beforeUnconfirmedDeinit);
    assert.ok(fs.existsSync(path.join(adopting, 'telemetry', 'telemetry.cjs')));
    const deinit = spawnSync('node', [IRONCLAD_BIN, 'deinit', '--path', adopting, '--yes'], {
      env: installerTestEnv(home), encoding: 'utf8',
    });
    assert.strictEqual(deinit.status, 0, deinit.stderr);
    for (const [file, outside, sentinel] of preservedOutside) {
      const after = readTextBuffer(file);
      assert.ok(after.subarray(after.length - sentinel.length).equals(sentinel));
      assert.ok(after.subarray(0, after.length - sentinel.length).equals(outside), 'deinit must preserve every byte outside the managed block');
    }
    assert.ok(!fs.existsSync(path.join(adopting, 'telemetry', 'telemetry.cjs')));
    assert.ok(fs.existsSync(path.join(adopting, 'telemetry', 'README.md')), 'modified copied template must be preserved');
    assert.match(deinit.stdout, /Preserving locally modified template/);
    assert.ok(!fs.existsSync(path.join(adopting, '.ironclad', 'ironclad-content')));
    assert.ok(!fs.existsSync(path.join(adopting, '.github', 'CODEOWNERS.ironclad.example')));
    assert.strictEqual(readText(path.join(adopting, '.ironclad', 'config')), 'core\n', 'deinit must preserve project-owned config');
    fs.rmSync(adopting, { recursive: true, force: true });

    const switching = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-switch-'));
    assert.strictEqual(runInit(home, ['--path', switching], ['--yes', '--telemetry=adopt']).status, 0);
    const switchingChoicePath = path.join(switching, '.ironclad/telemetry-choice.json');
    const switchingChoice = JSON.parse(readText(switchingChoicePath));
    switchingChoice.choice = 'skip';
    fs.writeFileSync(switchingChoicePath, JSON.stringify(switchingChoice, null, 2) + '\n');
    fs.appendFileSync(path.join(switching, 'telemetry', 'README.md'), '\nlocal edit\n');
    const switched = runInit(home, ['--path', switching], ['--yes']);
    assert.strictEqual(switched.status, 0, switched.stderr);
    assert.ok(!fs.existsSync(path.join(switching, 'telemetry', 'telemetry.cjs')));
    assert.ok(fs.existsSync(path.join(switching, 'telemetry', 'README.md')));
    assert.match(switched.stdout, /Preserving locally modified template while declining adoption/);
    assert.strictEqual(JSON.parse(readText(switchingChoicePath)).choice, 'skip');
    fs.rmSync(switching, { recursive: true, force: true });

    const declining = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-decline-'));
    const declined = runInit(home, ['--path', declining]);
    assert.strictEqual(declined.status, 0, declined.stderr);
    assert.strictEqual(readText(path.join(declining, '.ironclad/telemetry-choice.json')).includes('"choice": "skip"'), true);
    assert.ok(!fs.existsSync(path.join(declining, 'telemetry')));
    fs.rmSync(declining, { recursive: true, force: true });

    const existing = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-existing-'));
    fs.mkdirSync(path.join(existing, 'src'));
    fs.writeFileSync(path.join(existing, 'src', 'telemetry.js'), 'export const logger = createLogger();\n');
    const detected = runInit(home, ['--path', existing], ['--yes']);
    assert.strictEqual(detected.status, 0, detected.stderr);
    assert.match(detected.stdout, /existing project pattern/);
    assert.doesNotMatch(detected.stdout, /Adopt the Ironclad telemetry/);
    assert.ok(!fs.existsSync(path.join(existing, 'telemetry')));
    fs.rmSync(adopting, { recursive: true, force: true });
    fs.rmSync(existing, { recursive: true, force: true });
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
}

markerCases();
argParsingCases();
projectBundleCases();
telemetryChoiceCases();
