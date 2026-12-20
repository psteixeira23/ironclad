'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { readText } = require('./test-utils');

const ROOT = path.join(__dirname, '..', '..');
const BIN = path.join(ROOT, 'bin', 'ironclad');
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-check-test-'));
const project = path.join(tmpRoot, 'project');
fs.mkdirSync(project);

function runCli(args) {
  const initArgs = args[0] === 'init' ? ['--yes', '--telemetry=skip'] : [];
  return spawnSync('node', [BIN, ...args, ...initArgs], { cwd: project, encoding: 'utf8' });
}

function runGit(args) {
  const result = spawnSync('git', args, { cwd: project, encoding: 'utf8' });
  assert.strictEqual(result.status, 0, `git ${args.join(' ')} failed: ${result.stderr}`);
}

try {
  const initialized = runCli(['init', '--path', project]);
  assert.strictEqual(initialized.status, 0, initialized.stderr);

  const goodCheck = runCli(['check', '--path', project, '--format', 'json']);
  assert.strictEqual(goodCheck.status, 0, goodCheck.stderr);
  assert.strictEqual(JSON.parse(goodCheck.stdout).status, 'passed');

  const contentFile = path.join(project, '.ironclad', 'ironclad-content', 'floor.md');
  fs.appendFileSync(contentFile, '\nTampered.\n', 'utf8');
  const hashFailure = runCli(['check', '--path', project, '--format', 'json']);
  assert.strictEqual(hashFailure.status, 1);
  assert.ok(JSON.parse(hashFailure.stdout).diagnostics.some((item) => item.ruleId === 'ironclad/check/content-hash-mismatch'));

  const refreshed = runCli(['init', '--path', project]);
  assert.strictEqual(refreshed.status, 0, refreshed.stderr);
  fs.writeFileSync(path.join(project, '.ironclad', 'ironclad-content', 'VERSION'), '0.0.0\n', 'utf8');
  const versionFailure = runCli(['check', '--path', project, '--format', 'json']);
  assert.strictEqual(versionFailure.status, 1);
  assert.ok(JSON.parse(versionFailure.stdout).diagnostics.some((item) => item.ruleId === 'ironclad/check/version-mismatch'));

  const refreshedAgain = runCli(['init', '--path', project]);
  assert.strictEqual(refreshedAgain.status, 0, refreshedAgain.stderr);
  fs.unlinkSync(path.join(project, 'AGENTS.md'));
  const missingFile = runCli(['check', '--path', project, '--format', 'json']);
  assert.strictEqual(missingFile.status, 1);
  assert.ok(JSON.parse(missingFile.stdout).diagnostics.some((item) => item.ruleId === 'ironclad/check/instructions-missing'));

  const refreshedThird = runCli(['init', '--path', project]);
  assert.strictEqual(refreshedThird.status, 0, refreshedThird.stderr);
  runGit(['init', '-b', 'main']);
  const findings = path.join(tmpRoot, 'findings.json');
  fs.writeFileSync(findings, '[]\n', 'utf8');
  const assembled = runCli(['pr-review', '--assemble', findings, '--format', 'json']);
  assert.strictEqual(assembled.status, 0, assembled.stderr);
  const evidencePath = fs.readdirSync(path.join(project, '.ironclad', 'reviews'))
    .map((name) => path.join(project, '.ironclad', 'reviews', name))[0];
  const reportCheck = runCli(['check', '--path', project, '--report', evidencePath, '--format', 'json']);
  assert.strictEqual(reportCheck.status, 0, reportCheck.stderr);
  assert.strictEqual(JSON.parse(reportCheck.stdout).status, 'passed');

  const evidence = JSON.parse(readText(evidencePath));
  evidence.ironclad.content_sha256 = '0'.repeat(64);
  fs.writeFileSync(evidencePath, JSON.stringify(evidence), 'utf8');
  const evidenceFailure = runCli(['check', '--path', project, '--report', evidencePath, '--format', 'sarif']);
  assert.strictEqual(evidenceFailure.status, 1);
  const sarif = JSON.parse(evidenceFailure.stdout);
  assert.strictEqual(sarif.version, '2.1.0');
  assert.strictEqual(sarif.runs[0].results[0].ruleId, 'ironclad/check/evidence');

  const invalidOption = runCli(['check', '--unknown']);
  assert.strictEqual(invalidOption.status, 1);
  assert.match(invalidOption.stderr, /Unknown argument/);

  console.log('check: bundle/version/hash, three instruction files, evidence schema, exit codes, and SARIF passed');
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
