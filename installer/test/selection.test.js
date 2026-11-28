'use strict';

// Harness-selection parsing tests: a substring match on "all" must not
// fire on an unrelated word that happens to contain it, an unrecognized
// token in a comma list must be reported instead of silently dropped,
// and stdin closing with no answer at all must refuse instead of
// silently installing nothing and exiting 0. Plain node:assert, same
// style as smoke.test.js.

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.join(__dirname, '..', '..');
const INSTALL_JS = path.join(REPO_ROOT, 'installer', 'install.js');

function run(home, input) {
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  const opts = { env, encoding: 'utf8' };
  if (input !== null) opts.input = input;
  return spawnSync('node', [INSTALL_JS], opts);
}

function wordContainingAllDoesNotInstallEverything() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-sel-'));
  const result = run(home, 'small\n');
  assert.strictEqual(result.status, 0, '"small": expected exit 0 (content-only refresh)');
  assert.ok(
    !fs.existsSync(path.join(home, '.claude', 'skills', 'ironclad')),
    '"small" must not match the "all" substring and install Claude Code'
  );
  assert.ok(
    !fs.existsSync(path.join(home, '.codex', 'AGENTS.md')),
    '"small" must not match the "all" substring and install Codex'
  );
  fs.rmSync(home, { recursive: true, force: true });
  console.log('selection "small" (substring of "all") case passed');
}

function unknownTokenIsReported() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-sel-'));
  const result = run(home, '1,x\n');
  assert.strictEqual(result.status, 0, '"1,x": expected exit 0 (1 is valid)');
  assert.ok(
    /unrecognized entry.*x/i.test(result.stdout),
    '"1,x": expected a warning naming the unrecognized "x" entry'
  );
  assert.ok(
    fs.existsSync(path.join(home, '.claude', 'skills', 'ironclad')),
    '"1,x": the valid "1" entry must still install Claude Code'
  );
  fs.rmSync(home, { recursive: true, force: true });
  console.log('selection "1,x" (partial valid + unknown token) case passed');
}

function closedStdinWithNoAnswerRefuses() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-sel-'));
  const result = run(home, null); // no input/EOF immediately, no trailing newline written
  assert.notStrictEqual(result.status, 0, 'closed stdin with no answer: expected non-zero exit');
  assert.ok(
    !fs.existsSync(path.join(home, '.ironclad')),
    'closed stdin with no answer: must install nothing, not even the canonical content refresh'
  );
  fs.rmSync(home, { recursive: true, force: true });
  console.log('closed-stdin-with-no-answer case passed');
}

wordContainingAllDoesNotInstallEverything();
unknownTokenIsReported();
closedStdinWithNoAnswerRefuses();
