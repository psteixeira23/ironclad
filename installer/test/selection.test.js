'use strict';

// Harness-selection tests: unrelated words must not select a harness;
// content and the CLI can refresh without any harness adapter; unknown
// comma-list tokens must be reported; closed stdin must refuse cleanly.
// Plain node:assert, same style as smoke.test.js.

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { installerTestEnv, installedCliPaths, readTextBuffer } = require('./test-utils');

const REPO_ROOT = path.join(__dirname, '..', '..');
const INSTALL_JS = path.join(REPO_ROOT, 'installer', 'install.js');

function run(home, input) {
  const env = installerTestEnv(home, { shell: 'zsh' });
  const opts = { env, encoding: 'utf8' };
  if (input !== null) opts.input = input;
  return spawnSync('node', [INSTALL_JS], opts);
}

function wordContainingAllDoesNotInstallEverything() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-sel-'));
  const result = run(home, 'small\ny\nn\nN\n');
  assert.strictEqual(result.status, 0, '"small": expected exit 0 (content-only refresh)');
  assert.ok(
    !fs.existsSync(path.join(home, '.claude', 'skills', 'ironclad')),
    '"small" must not match the "all" substring and install Claude Code'
  );
  assert.ok(
    !fs.existsSync(path.join(home, '.codex', 'AGENTS.md')),
    '"small" must not match the "all" substring and install Codex'
  );
  assert.ok(
    fs.existsSync(path.join(home, '.ironclad', 'content', 'ai-usage-policy.md')),
    '"small": canonical content must refresh'
  );
  const cliPaths = installedCliPaths(home);
  assert.ok(cliPaths.every((cliPath) => fs.existsSync(cliPath)), '"small": the ironclad CLI must refresh');
  assert.match(result.stdout, /only the canonical content and the[\s\S]*`ironclad` command were refreshed/);
  fs.rmSync(home, { recursive: true, force: true });
  console.log('selection "small" (substring of "all") case passed');
}

function unknownTokenIsReported() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-sel-'));
  const result = run(home, '1,x\ny\nn\nN\n');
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

function invalidOnlySelectionRefreshesContentAndCliWithoutEditingPath() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-sel-'));
  const result = run(home, 'x\ny\nN\n');
  assert.strictEqual(result.status, 0, '"x": expected exit 0 (content and CLI refresh)');
  assert.ok(/unrecognized entry: x/i.test(result.stdout), '"x": expected an explicit warning');
  assert.ok(fs.existsSync(path.join(home, '.ironclad', 'content', 'ai-usage-policy.md')));
  const cliPaths = installedCliPaths(home);
  assert.ok(cliPaths.every((cliPath) => fs.existsSync(cliPath)), '"x": the CLI must be refreshed without a harness selection');
  assert.ok(!fs.existsSync(path.join(home, '.claude', 'skills', 'ironclad')));
  assert.ok(!fs.existsSync(path.join(home, '.codex', 'AGENTS.md')));
  const content = readTextBuffer(path.join(home, '.ironclad', 'content', 'ai-usage-policy.md'));
  const commands = cliPaths.map((cliPath) => readTextBuffer(cliPath));
  if (process.platform !== 'win32') {
    assert.ok(!fs.existsSync(path.join(home, '.zshrc')), 'answer N must leave PATH configuration untouched');
  }
  const second = run(home, 'x\ny\nN\n');
  assert.strictEqual(second.status, 0, 'second "x" refresh should remain successful');
  assert.deepStrictEqual(
    readTextBuffer(path.join(home, '.ironclad', 'content', 'ai-usage-policy.md')),
    content,
    'repeated content-only refresh must be identical after LF normalization'
  );
  const refreshedCliPaths = installedCliPaths(home);
  assert.deepStrictEqual(refreshedCliPaths, cliPaths, 'repeated CLI refresh must keep the same platform targets');
  for (const [index, cliPath] of refreshedCliPaths.entries()) {
    assert.deepStrictEqual(readTextBuffer(cliPath), commands[index], 'repeated CLI refresh must be identical after LF normalization');
  }
  fs.rmSync(home, { recursive: true, force: true });
  console.log('selection "x" refreshes content and CLI without installing a harness or editing PATH');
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
invalidOnlySelectionRefreshesContentAndCliWithoutEditingPath();
closedStdinWithNoAnswerRefuses();
