'use strict';

// Global ~/.claude/CLAUDE.md floor and PATH prompts (3.0 execution plan,
// step 5): installing twice with the same answers must not change a
// byte in the tree (idempotent), in both the "yes to floor, no to PATH"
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
const { installerTestEnv, installedCliPaths } = require('./test-utils');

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
        entries.push([relPath, fs.readFileSync(full)]);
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

  const result = runInstaller(home, '1\nY\n');

  assert.notStrictEqual(result.status, 0, 'expected non-zero exit on unbalanced marker');
  assert.strictEqual(
    fs.readFileSync(claudeMd, 'utf8'),
    content,
    'global CLAUDE.md must be untouched when its markers are unbalanced'
  );
  fs.rmSync(home, { recursive: true, force: true });
  console.log('global-block: malformed marker in ~/.claude/CLAUDE.md refuses without touching the file');
}

function pathPromptYesActuallyAppendsOnce() {
  if (process.platform === 'win32') {
    console.log('global-block: PATH prompt is skipped on win32 (setx path instead), nothing to check');
    return;
  }
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-gb-'));
  const first = runInstaller(home, '4\nY\nY\n');
  assert.strictEqual(first.status, 0, 'first install with Y to PATH expected exit 0');
  const binDir = path.dirname(installedCliPaths(home)[0]);
  const exportLine = `export PATH="${binDir}:$PATH"`;
  const rcPath = path.join(home, '.zshrc');
  assert.ok(fs.existsSync(rcPath), 'Y to the PATH prompt must write a .zshrc');
  const afterFirst = fs.readFileSync(rcPath, 'utf8');
  assert.ok(afterFirst.includes(exportLine), 'the export line itself must be present after Y');

  const second = runInstaller(home, '4\nY\nY\n');
  assert.strictEqual(second.status, 0, 'second install with Y to PATH expected exit 0');
  const afterSecond = fs.readFileSync(rcPath, 'utf8');
  const occurrences = afterSecond.split(exportLine).length - 1;
  assert.strictEqual(occurrences, 1, `export line must appear exactly once, found ${occurrences}`);

  fs.rmSync(home, { recursive: true, force: true });
  console.log('global-block: Y to the PATH prompt actually appends the export line, once, on repeat runs');
}

const FLOOR_SOURCE = path.join(REPO_ROOT, 'content', 'floor.md');

function installedGlobalBlockMatchesFloorSource() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-gb-'));
  runInstaller(home, '4\nY\nN\n');

  const claudeMd = fs.readFileSync(path.join(home, '.claude', 'CLAUDE.md'), 'utf8');
  const floorSource = fs.readFileSync(FLOOR_SOURCE, 'utf8').trim();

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
  runInstaller(home, '4\nY\nN\n');

  const codexAgents = fs.readFileSync(path.join(home, '.codex', 'AGENTS.md'), 'utf8');
  for (const fingerprint of FLOOR_FINGERPRINTS) {
    assert.ok(codexAgents.includes(fingerprint), `Codex AGENTS.md missing floor.md text: "${fingerprint}"`);
  }

  const copilotPath = path.join(home, '.copilot', 'copilot-instructions.md');
  if (fs.existsSync(copilotPath)) {
    const copilotInstructions = fs.readFileSync(copilotPath, 'utf8');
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
  const result = runInstaller(home, '4\nmaybe\nwhatever\n');
  assert.strictEqual(result.status, 0, 'garbage answers to the new prompts must not crash the installer');
  // "maybe" does not start with n, so the floor prompt's [Y/n] default applies.
  assert.ok(
    fs.existsSync(path.join(home, '.claude', 'CLAUDE.md')),
    'an answer that is not a "no" must still install the global floor, per [Y/n]'
  );
  // "whatever" does not start with y, so the PATH prompt's [y/N] default applies.
  const rc = path.join(home, '.zshrc');
  assert.ok(
    !fs.existsSync(rc) || !fs.readFileSync(rc, 'utf8').includes(path.dirname(installedCliPaths(home)[0])),
    'an answer that is not a "yes" must not add PATH, per [y/N]'
  );
  fs.rmSync(home, { recursive: true, force: true });
  console.log('global-block: garbage input to the new prompts falls back to their stated defaults');
}

function closedStdinAfterHarnessAnswerAppliesDefaults() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-gb-'));
  // Only the harness answer is given; stdin closes immediately after,
  // before either new prompt's question is even asked.
  const result = runInstaller(home, '4\n');
  assert.strictEqual(result.status, 0, 'closed stdin after the harness answer must not crash');
  assert.ok(
    fs.existsSync(path.join(home, '.claude', 'CLAUDE.md')),
    'closed stdin on the floor prompt must still install it, [Y/n] defaults to yes'
  );
  const rc = path.join(home, '.zshrc');
  assert.ok(
    !fs.existsSync(rc) || !fs.readFileSync(rc, 'utf8').includes(path.dirname(installedCliPaths(home)[0])),
    'closed stdin on the PATH prompt must not add PATH, [y/N] defaults to no'
  );
  fs.rmSync(home, { recursive: true, force: true });
  console.log('global-block: stdin closed right after the harness answer applies both defaults');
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
    const text = fs.readFileSync(file, 'utf8');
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
closedStdinAfterHarnessAnswerAppliesDefaults();
noAbsoluteHomePathInTrackedTemplates();
