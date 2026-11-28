'use strict';

// `ironclad init` tests: marker-balance safety (unbalanced START/END must
// never delete user text) and argument parsing (a malformed or unknown
// argument must refuse instead of guessing). Plain node:assert, same style
// as smoke.test.js.

const assert = require('node:assert');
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

markerCases();
argParsingCases();
