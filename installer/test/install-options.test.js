'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { installerTestEnv, installedCliPaths } = require('./test-utils');

const ROOT = path.join(__dirname, '..', '..');
const INSTALLER = path.join(ROOT, 'installer', 'install.js');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-install-options-'));

function run(home, args) {
  const env = installerTestEnv(home, { shell: 'zsh', PATH: '' });
  return spawnSync(process.execPath, [INSTALLER, ...args], { cwd: ROOT, env, encoding: 'utf8' });
}

try {
  const dryHome = path.join(tmpDir, 'dry');
  fs.mkdirSync(dryHome);
  const dryRun = run(dryHome, ['--harness', 'claude,codex', '--dry-run']);
  assert.strictEqual(dryRun.status, 0, dryRun.stderr);
  assert.match(dryRun.stdout, /Dry run\. No files were changed/);
  assert.match(dryRun.stdout.replaceAll('\\', '/'), /\.claude\/skills\/ironclad\/SKILL\.md/);
  assert.ok(!fs.existsSync(path.join(dryHome, '.ironclad')));

  const missingHarness = run(path.join(tmpDir, 'invalid'), ['--yes']);
  assert.notStrictEqual(missingHarness.status, 0);
  assert.match(missingHarness.stderr, /require an explicit --harness/);

  const home = path.join(tmpDir, 'installed');
  const originalClaudeGlobal = '# User Claude instructions\n';
  const originalCodexGlobal = '# User Codex instructions\n';
  const originalCopilot = '# User Copilot instructions\n';
  fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
  fs.mkdirSync(path.join(home, '.codex'), { recursive: true });
  fs.mkdirSync(path.join(home, '.copilot'), { recursive: true });
  fs.writeFileSync(path.join(home, '.claude', 'CLAUDE.md'), originalClaudeGlobal);
  fs.writeFileSync(path.join(home, '.codex', 'AGENTS.md'), originalCodexGlobal);
  fs.writeFileSync(path.join(home, '.copilot', 'copilot-instructions.md'), originalCopilot);

  const installed = run(home, ['--harness', 'all', '--yes']);
  assert.strictEqual(installed.status, 0, installed.stderr);
  assert.match(installed.stdout, /installed successfully/);
  assert.ok(fs.existsSync(path.join(home, '.ironclad', 'install-state.json')));
  assert.ok(fs.existsSync(path.join(home, '.agents', 'skills', 'ironclad', 'SKILL.md')));
  const cliPaths = installedCliPaths(home);
  assert.ok(cliPaths.every((cliPath) => fs.existsSync(cliPath)), 'installer CLI targets must exist');

  const customCodexFile = path.join(home, '.agents', 'skills', 'ironclad', 'local-notes.md');
  fs.writeFileSync(customCodexFile, 'User-owned skill note.\n');
  const editedCopilot = `${fs.readFileSync(path.join(home, '.copilot', 'copilot-instructions.md'), 'utf8')}\nUser edit after installation.\n`;
  fs.writeFileSync(path.join(home, '.copilot', 'copilot-instructions.md'), editedCopilot);

  const refreshedCodex = run(home, ['--harness', 'codex', '--yes']);
  assert.strictEqual(refreshedCodex.status, 0, refreshedCodex.stderr);
  assert.strictEqual(
    fs.readFileSync(path.join(home, '.copilot', 'copilot-instructions.md'), 'utf8'),
    editedCopilot,
    'refreshing Codex must leave the unselected Copilot file untouched'
  );

  const uninstallDryRun = run(home, ['--uninstall', '--dry-run']);
  assert.strictEqual(uninstallDryRun.status, 0, uninstallDryRun.stderr);
  assert.match(uninstallDryRun.stdout, /Uninstall dry run/);
  assert.ok(fs.existsSync(path.join(home, '.ironclad', 'install-state.json')));

  const codexInstructions = path.join(home, '.codex', 'AGENTS.md');
  const installedCodexInstructions = fs.readFileSync(codexInstructions, 'utf8');
  const externalTarget = path.join(tmpDir, 'outside-user-data.md');
  fs.writeFileSync(externalTarget, 'Do not overwrite this target.\n');
  fs.unlinkSync(codexInstructions);
  try {
    fs.symlinkSync(externalTarget, codexInstructions);
    const symlinkAttempt = run(home, ['--uninstall', '--yes']);
    assert.notStrictEqual(symlinkAttempt.status, 0, 'uninstall must reject a managed path swapped for a symlink');
    assert.strictEqual(fs.readFileSync(externalTarget, 'utf8'), 'Do not overwrite this target.\n');
    assert.ok(fs.existsSync(path.join(home, '.ironclad', 'install-state.json')));
    fs.unlinkSync(codexInstructions);
    fs.writeFileSync(codexInstructions, installedCodexInstructions);
  } catch (err) {
    if (!['EPERM', 'EACCES', 'ENOSYS'].includes(err.code)) throw err;
    if (fs.existsSync(codexInstructions)) fs.unlinkSync(codexInstructions);
    fs.writeFileSync(codexInstructions, installedCodexInstructions);
  }

  const removed = run(home, ['--uninstall', '--yes']);
  assert.strictEqual(removed.status, 0, removed.stderr);
  assert.match(removed.stdout, /Preserved locally changed file/);
  assert.strictEqual(fs.readFileSync(path.join(home, '.claude', 'CLAUDE.md'), 'utf8'), originalClaudeGlobal);
  assert.strictEqual(fs.readFileSync(path.join(home, '.codex', 'AGENTS.md'), 'utf8'), originalCodexGlobal);
  assert.strictEqual(fs.readFileSync(path.join(home, '.copilot', 'copilot-instructions.md'), 'utf8'), editedCopilot);
  assert.strictEqual(fs.readFileSync(customCodexFile, 'utf8'), 'User-owned skill note.\n');
  assert.ok(!fs.existsSync(path.join(home, '.ironclad', 'install-state.json')));
  assert.ok(cliPaths.every((cliPath) => !fs.existsSync(cliPath)), 'uninstall must remove platform CLI targets');
  console.log('install-options: dry-run, non-interactive setup, restore, and local edit preservation passed');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
