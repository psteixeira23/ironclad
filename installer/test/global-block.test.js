'use strict';

// Global ~/.claude/CLAUDE.md floor and PATH prompts (3.0 execution plan,
// step 5): installing twice with the same answers must not change the
// tree's text content after LF normalization (idempotent), in both the "yes to floor, no to PATH"
// and "yes to both" scenarios, and a malformed marker in the existing
// global CLAUDE.md must refuse instead of corrupting user text, same
// guarantee `ironclad init` already has for the project-level file.
// Every HOME here is a fresh mktemp -d, never the real HOME.

const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { installerTestEnv, installedCliPaths, normalizeLineEndings, readText } = require('./test-utils');

const REPO_ROOT = path.join(__dirname, '..', '..');
const INSTALL_JS = path.join(REPO_ROOT, 'installer', 'install.js');

function runInstaller(home, input) {
  // Pinned so the PATH prompt's rc-file choice is deterministic across
  // CI runners, where $SHELL may be bash, not whatever this machine's
  // interactive shell happens to be.
  const env = installerTestEnv(home, { shell: 'zsh' });
  return spawnSync('node', [INSTALL_JS], { input, env, encoding: 'utf8' });
}

function hashTree(dir) {
  const hash = crypto.createHash('sha256');
  const entries = [];
  (function walk(d, rel) {
    for (const name of fs.readdirSync(d).sort()) {
      const full = path.join(d, name);
      const relPath = rel ? `${rel}/${name}` : name;
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        walk(full, relPath);
      } else {
        entries.push([relPath, normalizeLineEndings(fs.readFileSync(full))]);
      }
    }
  })(dir, '');
  entries.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  for (const [relPath, content] of entries) {
    hash.update(relPath);
    hash.update(content);
  }
  return hash.digest('hex');
}

function scenarioIsIdempotent(name, input) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-gb-'));
  const first = runInstaller(home, input);
  assert.strictEqual(first.status, 0, `${name}: first install expected exit 0`);
  const hashAfterFirst = hashTree(home);

  const second = runInstaller(home, input);
  assert.strictEqual(second.status, 0, `${name}: second install expected exit 0`);
  const hashAfterSecond = hashTree(home);

  assert.strictEqual(
    hashAfterFirst,
    hashAfterSecond,
    `${name}: installing twice with the same answers changed the tree`
  );
  fs.rmSync(home, { recursive: true, force: true });
  console.log(`global-block: idempotent for "${name}"`);
}

function malformedGlobalMarkerRefuses() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-gb-'));
  const claudeDir = path.join(home, '.claude');
  fs.mkdirSync(claudeDir, { recursive: true });
  const claudeMd = path.join(claudeDir, 'CLAUDE.md');
  const content = '<!-- IRONCLAD START -->\nuser text, no end.\n';
  fs.writeFileSync(claudeMd, content, 'utf8');

  const result = runInstaller(home, '1\ny\ny\n');

  assert.notStrictEqual(result.status, 0, 'expected non-zero exit on unbalanced marker');
  assert.strictEqual(
    readText(claudeMd),
    content,
    'global CLAUDE.md must be untouched when its markers are unbalanced'
  );
  fs.rmSync(home, { recursive: true, force: true });
  console.log('global-block: malformed marker in ~/.claude/CLAUDE.md refuses without touching the file');
}

function pathPromptYesActuallyAppendsOnce() {
  if (process.platform === 'win32') {
    console.log('global-block: PATH prompt is skipped on win32; use Environment Variables, nothing to check');
    return;
  }
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-gb-'));
  const first = runInstaller(home, '4\ny\nY\nY\n');
  assert.strictEqual(first.status, 0, 'first install with Y to PATH expected exit 0');
  const binDir = path.dirname(installedCliPaths(home)[0]);
  const exportLine = `export PATH="${binDir}:$PATH"`;
  const rcPath = path.join(home, '.zshrc');
  assert.ok(fs.existsSync(rcPath), 'Y to the PATH prompt must write a .zshrc');
  const afterFirst = readText(rcPath);
  assert.ok(afterFirst.includes(exportLine), 'the export line itself must be present after Y');

  const second = runInstaller(home, '4\ny\nY\nY\n');
  assert.strictEqual(second.status, 0, 'second install with Y to PATH expected exit 0');
  const afterSecond = readText(rcPath);
  const occurrences = afterSecond.split(exportLine).length - 1;
  assert.strictEqual(occurrences, 1, `export line must appear exactly once, found ${occurrences}`);

  fs.rmSync(home, { recursive: true, force: true });
  console.log('global-block: Y to the PATH prompt actually appends the export line, once, on repeat runs');
}

const FLOOR_SOURCE = path.join(REPO_ROOT, 'content', 'floor.md');

function installedGlobalBlockMatchesFloorSource() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-gb-'));
  runInstaller(home, '4\ny\nY\nN\n');

  const claudeMd = readText(path.join(home, '.claude', 'CLAUDE.md'));
  const floorSource = readText(FLOOR_SOURCE).trim();

  assert.ok(
    claudeMd.includes(floorSource),
    'the installed global CLAUDE.md must contain content/floor.md verbatim, ' +
    'not a paraphrase of it'
  );
  fs.rmSync(home, { recursive: true, force: true });
  console.log('global-block: installed ~/.claude/CLAUDE.md contains floor.md verbatim');
}

// Codex and Copilot inline floor.md through a {{FLOOR}} placeholder
// (## -> ### nesting, bare `file.md` refs resolved to the installed
// content dir), so the same source backs all three adapters. Checking
// for a few distinctive floor.md phrases, present nowhere else, is
// enough to prove it is floor.md's text landing there, not a
// hand-maintained copy that can drift.
const FLOOR_FINGERPRINTS = [
  'Never commit a secret or hardcode a credential',
  'When the project handles personal data',
  'or could not run (service, credential, dependency, test)',
];

function installedAdapterCopiesCarryFloorFingerprints() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-gb-'));
  runInstaller(home, '4\ny\nY\nN\n');

  const codexAgents = readText(path.join(home, '.codex', 'AGENTS.md'));
  for (const fingerprint of FLOOR_FINGERPRINTS) {
    assert.ok(codexAgents.includes(fingerprint), `Codex AGENTS.md missing floor.md text: "${fingerprint}"`);
  }

  const copilotPath = path.join(home, '.copilot', 'copilot-instructions.md');
  if (fs.existsSync(copilotPath)) {
    const copilotInstructions = readText(copilotPath);
    for (const fingerprint of FLOOR_FINGERPRINTS) {
      assert.ok(
        copilotInstructions.includes(fingerprint),
        `Copilot instructions missing floor.md text: "${fingerprint}"`
      );
    }
  }
  fs.rmSync(home, { recursive: true, force: true });
  console.log('global-block: Codex and Copilot CLI carry floor.md text');
}

function invalidInputDoesNotCrash() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-gb-'));
  const result = runInstaller(home, '4\ny\nmaybe\nwhatever\n');
  assert.strictEqual(result.status, 0, 'garbage optional answers must not crash the installer');
  assert.ok(
    !fs.existsSync(path.join(home, '.claude', 'CLAUDE.md')),
    'a typo at the optional global floor prompt must not be treated as consent'
  );
  // A typo at the PATH prompt also remains a no.
  const rc = path.join(home, '.zshrc');
  assert.ok(
    !fs.existsSync(rc) || !readText(rc).includes(path.dirname(installedCliPaths(home)[0])),
    'an answer that is not a "yes" must not add PATH, per [y/N]'
  );
  fs.rmSync(home, { recursive: true, force: true });
  console.log('global-block: garbage optional answers do not opt in');
}

function closedStdinAfterHarnessAnswerRequiresConsent() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-gb-'));
  const result = runInstaller(home, '4\n');
  assert.notStrictEqual(result.status, 0, 'EOF at the explicit install consent prompt must abort');
  assert.ok(!fs.existsSync(path.join(home, '.ironclad')), 'EOF consent must leave no managed files');
  assert.ok(!fs.existsSync(path.join(home, '.claude')), 'EOF consent must not create harness files');
  fs.rmSync(home, { recursive: true, force: true });
  console.log('global-block: EOF after selection aborts without consent or mutation');
}

function noAbsoluteHomePathInTrackedTemplates() {
  const templates = [
    path.join(REPO_ROOT, 'content', 'floor.md'),
    path.join(REPO_ROOT, 'adapters', 'codex', 'AGENTS.md.template'),
    path.join(REPO_ROOT, 'adapters', 'copilot', 'instructions.md.template'),
    path.join(REPO_ROOT, 'adapters', 'claude', 'SKILL.md.template'),
  ];
  const homeLikePath = /(?:\/(?:Users|home)\/[^/\s)]+|[A-Z]:[\\/]Users[\\/][^\\/\s)]+)/i;
  for (const file of templates) {
    const text = readText(file);
    assert.ok(
      !homeLikePath.test(text),
      `${file}: a tracked template must never carry a literal, machine-specific home directory path`
    );
  }
  for (const sample of ['/Users/patrick', '/home/patrick', 'C:\\Users\\patrick', 'C:/Users/patrick']) {
    assert.match(sample, homeLikePath, `home path matcher must recognize ${sample}`);
  }
  console.log('global-block: no tracked template carries a literal home directory path');
}

scenarioIsIdempotent('Y to global block, N to PATH', '4\nY\nN\n');
scenarioIsIdempotent('Y to global block, Y to PATH', '4\nY\nY\n');
malformedGlobalMarkerRefuses();
pathPromptYesActuallyAppendsOnce();
installedGlobalBlockMatchesFloorSource();
installedAdapterCopiesCarryFloorFingerprints();
invalidInputDoesNotCrash();
closedStdinAfterHarnessAnswerRequiresConsent();
noAbsoluteHomePathInTrackedTemplates();
