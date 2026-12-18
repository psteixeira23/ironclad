'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { installerTestEnv, installedCliPaths, readText } = require('./test-utils');

const ROOT = path.join(__dirname, '..', '..');
const INSTALLER = path.join(ROOT, 'installer', 'install.js');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-install-options-'));

function run(home, args) {
  const env = installerTestEnv(home, { shell: 'zsh', PATH: '' });
  return spawnSync(process.execPath, [INSTALLER, ...args], { cwd: ROOT, env, encoding: 'utf8' });
}

try {
  const noConsentHome = path.join(tmpDir, 'no-consent');
  fs.mkdirSync(noConsentHome);
  const emptyConsent = spawnSync(process.execPath, [INSTALLER], { input: '4\n\n', cwd: ROOT, env: installerTestEnv(noConsentHome), encoding: 'utf8' });
  assert.notStrictEqual(emptyConsent.status, 0);
  assert.ok(!fs.existsSync(path.join(noConsentHome, '.ironclad')), 'empty consent must leave no files');
  const typoConsent = spawnSync(process.execPath, [INSTALLER, '--harness', 'all'], { input: 'yes\n', cwd: ROOT, env: installerTestEnv(noConsentHome), encoding: 'utf8' });
  assert.notStrictEqual(typoConsent.status, 0);
  assert.ok(!fs.existsSync(path.join(noConsentHome, '.ironclad')), 'a non-exact response must not consent');
  const nonInteractive = spawnSync(process.execPath, [INSTALLER, '--harness', 'all'], { cwd: ROOT, env: installerTestEnv(noConsentHome), encoding: 'utf8' });
  assert.notStrictEqual(nonInteractive.status, 0, 'non-interactive installation requires --yes');
  assert.ok(!fs.existsSync(path.join(noConsentHome, '.ironclad')));

  const rollbackHome = path.join(tmpDir, 'rollback');
  fs.mkdirSync(path.join(rollbackHome, '.claude'), { recursive: true });
  const malformedGlobal = '<!-- IRONCLAD START -->\nuser marker without end\n';
  fs.writeFileSync(path.join(rollbackHome, '.claude', 'CLAUDE.md'), malformedGlobal);
  const failedInstall = run(rollbackHome, ['--harness', 'claude', '--yes']);
  assert.notStrictEqual(failedInstall.status, 0, 'late mutation failure should fail install');
  assert.strictEqual(readText(path.join(rollbackHome, '.claude', 'CLAUDE.md')), malformedGlobal);
  assert.ok(!fs.existsSync(path.join(rollbackHome, '.ironclad')), 'transaction must roll back earlier content writes');
  assert.ok(!fs.existsSync(path.join(rollbackHome, '.local', 'bin', 'ironclad')));
  assert.ok(!fs.existsSync(path.join(rollbackHome, '.ironclad-install-journal.json')));

  if (process.platform === 'win32') {
    const windowsHome = path.join(tmpDir, 'windows-home');
    const localAppData = path.join(tmpDir, 'valid-local-appdata');
    fs.mkdirSync(windowsHome, { recursive: true });
    const winEnv = installerTestEnv(windowsHome, { LOCALAPPDATA: localAppData, PATH: '' });
    const windowsInstall = spawnSync(process.execPath, [INSTALLER, '--harness', 'all', '--yes'], {
      cwd: ROOT, env: winEnv, encoding: 'utf8',
    });
    assert.strictEqual(windowsInstall.status, 0, windowsInstall.stderr);
    const externalBin = path.join(localAppData, 'Ironclad', 'bin');
    assert.ok(fs.existsSync(path.join(externalBin, 'ironclad.js')), 'valid LOCALAPPDATA outside USERPROFILE is accepted');
    assert.ok(fs.existsSync(path.join(externalBin, 'ironclad.cmd')));
    assert.match(windowsInstall.stdout, /not on your PATH/i, 'onPath must reflect the actual PATH');
    assert.doesNotMatch(windowsInstall.stdout, /setx/i, 'PATH guidance must not use setx');
  }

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
  fs.mkdirSync(path.join(home, '.ironclad', 'content'), { recursive: true });
  const identicalRule = path.join(ROOT, 'content', 'security.md');
  fs.copyFileSync(identicalRule, path.join(home, '.ironclad', 'content', 'security.md'));
  fs.writeFileSync(path.join(home, '.claude', 'CLAUDE.md'), originalClaudeGlobal);
  fs.writeFileSync(path.join(home, '.codex', 'AGENTS.md'), originalCodexGlobal);
  fs.writeFileSync(path.join(home, '.copilot', 'copilot-instructions.md'), originalCopilot);

  const installed = run(home, ['--harness', 'all', '--yes']);
  assert.strictEqual(installed.status, 0, installed.stderr);
  assert.match(installed.stdout, /installed successfully/);
  assert.ok(fs.existsSync(path.join(home, '.ironclad', 'install-state.json')));
  assert.ok(fs.existsSync(path.join(home, '.agents', 'skills', 'ironclad', 'SKILL.md')));
  const stateAfterInstall = JSON.parse(readText(path.join(home, '.ironclad', 'install-state.json')));
  assert.ok(!stateAfterInstall.files[path.join(home, '.ironclad', 'content', 'security.md')],
    'an identical pre-existing file must not be claimed as installer-owned');
  const cliPaths = installedCliPaths(home);
  assert.ok(cliPaths.every((cliPath) => fs.existsSync(cliPath)), 'installer CLI targets must exist');

  const customCodexFile = path.join(home, '.agents', 'skills', 'ironclad', 'local-notes.md');
  fs.writeFileSync(customCodexFile, 'User-owned skill note.\n');
  const editedCopilot = `${readText(path.join(home, '.copilot', 'copilot-instructions.md'))}\nUser edit after installation.\n`;
  fs.writeFileSync(path.join(home, '.copilot', 'copilot-instructions.md'), editedCopilot);

  const refreshedCodex = run(home, ['--harness', 'codex', '--yes']);
  assert.strictEqual(refreshedCodex.status, 0, refreshedCodex.stderr);
  assert.strictEqual(
    readText(path.join(home, '.copilot', 'copilot-instructions.md')),
    editedCopilot,
    'refreshing Codex must leave the unselected Copilot file untouched'
  );

  const uninstallDryRun = run(home, ['--uninstall', '--dry-run']);
  assert.strictEqual(uninstallDryRun.status, 0, uninstallDryRun.stderr);
  assert.match(uninstallDryRun.stdout, /Uninstall dry run/);
  assert.ok(fs.existsSync(path.join(home, '.ironclad', 'install-state.json')));

  const codexInstructions = path.join(home, '.codex', 'AGENTS.md');
  const installedCodexInstructions = readText(codexInstructions);
  const externalTarget = path.join(tmpDir, 'outside-user-data.md');
  fs.writeFileSync(externalTarget, 'Do not overwrite this target.\n');
  fs.unlinkSync(codexInstructions);
  try {
    fs.symlinkSync(externalTarget, codexInstructions);
    const symlinkAttempt = run(home, ['--uninstall', '--yes']);
    assert.notStrictEqual(symlinkAttempt.status, 0, 'uninstall must reject a managed path swapped for a symlink');
    assert.strictEqual(readText(externalTarget), 'Do not overwrite this target.\n');
    assert.ok(fs.existsSync(path.join(home, '.ironclad', 'install-state.json')));
    fs.unlinkSync(codexInstructions);
    fs.writeFileSync(codexInstructions, installedCodexInstructions, 'utf8');
  } catch (err) {
    if (!['EPERM', 'EACCES', 'ENOSYS'].includes(err.code)) throw err;
    if (fs.existsSync(codexInstructions)) fs.unlinkSync(codexInstructions);
    fs.writeFileSync(codexInstructions, installedCodexInstructions, 'utf8');
  }

  const removed = run(home, ['--uninstall', '--yes']);
  assert.strictEqual(removed.status, 0, removed.stderr);
  assert.match(removed.stdout, /Preserved locally changed file/);
  assert.strictEqual(readText(path.join(home, '.claude', 'CLAUDE.md')), originalClaudeGlobal);
  assert.strictEqual(readText(path.join(home, '.codex', 'AGENTS.md')), originalCodexGlobal);
  assert.strictEqual(readText(path.join(home, '.copilot', 'copilot-instructions.md')), editedCopilot);
  assert.strictEqual(readText(customCodexFile), 'User-owned skill note.\n');
  const retainedStatePath = path.join(home, '.ironclad', 'install-state.json');
  assert.ok(fs.existsSync(retainedStatePath), 'preserved edits must keep install state and backups');
  const retainedState = JSON.parse(readText(retainedStatePath));
  assert.ok(retainedState.files[path.join(home, '.copilot', 'copilot-instructions.md')].original_base64 !== null);
  assert.ok(retainedState.files[path.join(home, '.copilot', 'copilot-instructions.md')].installed_sha256);
  assert.ok(cliPaths.every((cliPath) => !fs.existsSync(cliPath)), 'uninstall must remove platform CLI targets');
  console.log('install-options: dry-run, non-interactive setup, restore, and local edit preservation passed');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
