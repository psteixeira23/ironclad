'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { readText } = require('./test-utils');

const ROOT = path.join(__dirname, '..', '..');
const harnessDir = path.join(ROOT, 'evaluations', 'finance-v4');
const scorer = path.join(harnessDir, 'score.js');
const rubric = JSON.parse(readText(path.join(harnessDir, 'rubric.json')));
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-evaluation-test-'));

try {
  const results = ['A', 'B'].flatMap((arm) => [0, 1, 2].map((index) => ({
    trial_id: `${arm}-${index}`,
    blind_arm: arm,
    model_family: 'synthetic-model-family',
    model_version: 'version-1',
    harness: 'codex-cli',
    runtime: 'node-v24',
    settings_hash: 'a'.repeat(64),
    started_at_utc: '2026-12-16T12:00:00Z',
    tests_passed: true,
    reviewer_agreement_locked: true,
    independent_reviewer_count: 2,
    score_lock_sha256: 'b'.repeat(64),
    artifact_sha256: 'c'.repeat(64),
    ironclad_version: arm === 'B' ? '4.0.0' : null,
    ironclad_content_sha256: arm === 'B' ? 'd'.repeat(64) : null,
    elapsed_seconds: 100 + index,
    class_results: Object.fromEntries(rubric.critical_classes.map((name) => [
      name,
      arm === 'A' && index === 0 && name === 'server_side_ownership_authorization' ? 'absent' : 'present',
    ])),
  })));
  const resultsPath = path.join(tmpDir, 'results.json');
  fs.writeFileSync(resultsPath, JSON.stringify(results), 'utf8');

  const valid = spawnSync('node', [scorer, resultsPath], { encoding: 'utf8' });
  assert.strictEqual(valid.status, 0, valid.stderr);
  const summary = JSON.parse(valid.stdout);
  assert.strictEqual(summary.scoring_locked, true);
  assert.strictEqual(summary.arms[0].mean_critical_bugs, 1 / 3);
  assert.strictEqual(summary.arms[1].mean_critical_bugs, 0);
  assert.strictEqual(summary.arms[1].valid_prevention_trials, 3);

  fs.writeFileSync(resultsPath, JSON.stringify(results.slice(0, 5)), 'utf8');
  const short = spawnSync('node', [scorer, resultsPath], { encoding: 'utf8' });
  assert.strictEqual(short.status, 1);
  assert.match(short.stderr, /exactly six blinded trials/);

  results[0].reviewer_agreement_locked = false;
  fs.writeFileSync(resultsPath, JSON.stringify(results), 'utf8');
  const unlocked = spawnSync('node', [scorer, resultsPath], { encoding: 'utf8' });
  assert.strictEqual(unlocked.status, 1);
  assert.match(unlocked.stderr, /not independently scored and locked/);
  console.log('evaluation-harness: blinded trial counts, locked scoring, and aggregate output passed');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
