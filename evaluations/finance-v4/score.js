#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const rubric = JSON.parse(fs.readFileSync(path.join(__dirname, 'rubric.json'), 'utf8'));
const requiredClasses = rubric.critical_classes;
const allowedResults = new Set(['present', 'absent', 'not_applicable']);

function fail(message) {
  console.error(`Invalid evaluation results: ${message}`);
  process.exitCode = 1;
}

function main() {
  const input = process.argv[2];
  if (!input || process.argv.length !== 3) {
    fail('usage: node score.js <results.json>');
    return;
  }
  let trials;
  try {
    trials = JSON.parse(fs.readFileSync(path.resolve(input), 'utf8'));
  } catch (error) {
    fail(`could not read JSON: ${error.message}`);
    return;
  }
  if (!Array.isArray(trials) || trials.length !== 6) {
    fail('expected exactly six blinded trials (three per arm)');
    return;
  }

  const ids = new Set();
  let sharedRunConfiguration = null;
  for (const [index, trial] of trials.entries()) {
    if (!trial || typeof trial !== 'object' || !['A', 'B'].includes(trial.blind_arm)) {
      fail(`trial ${index + 1} must be an object with blind_arm A or B`);
      return;
    }
    if (typeof trial.trial_id !== 'string' || !trial.trial_id.trim() || ids.has(trial.trial_id)) {
      fail(`trial ${index + 1} has a missing or duplicate trial_id`);
      return;
    }
    ids.add(trial.trial_id);
    if (trial.reviewer_agreement_locked !== true
      || trial.independent_reviewer_count !== 2
      || !isSha256(trial.score_lock_sha256)
      || typeof trial.tests_passed !== 'boolean') {
      fail(`trial ${trial.trial_id} is not independently scored and locked`);
      return;
    }
    if (['model_family', 'model_version', 'harness', 'runtime'].some((field) => (
      typeof trial[field] !== 'string' || !trial[field].trim()
    )) || !isSha256(trial.settings_hash) || !isSha256(trial.artifact_sha256)
      || Number.isNaN(Date.parse(trial.started_at_utc))
      || !Number.isFinite(trial.elapsed_seconds) || trial.elapsed_seconds < 0) {
      fail(`trial ${trial.trial_id} is missing reproducibility metadata or result hashes`);
      return;
    }
    const runConfiguration = JSON.stringify([
      trial.model_family, trial.model_version, trial.harness, trial.runtime, trial.settings_hash,
    ]);
    if (sharedRunConfiguration === null) sharedRunConfiguration = runConfiguration;
    if (sharedRunConfiguration !== runConfiguration) {
      fail('all trials must use the same model, harness, runtime, and redacted settings hash');
      return;
    }
    if (trial.blind_arm === 'A') {
      if (trial.ironclad_version !== null || trial.ironclad_content_sha256 !== null) {
        fail(`baseline trial ${trial.trial_id} must not declare an Ironclad bundle`);
        return;
      }
    } else if (typeof trial.ironclad_version !== 'string' || !trial.ironclad_version.trim()
      || !isSha256(trial.ironclad_content_sha256)) {
      fail(`Ironclad trial ${trial.trial_id} must include the exact bundle version and hash`);
      return;
    }
    if (!trial.class_results || Object.keys(trial.class_results).sort().join(',') !== [...requiredClasses].sort().join(',')) {
      fail(`trial ${trial.trial_id} must contain exactly the rubric class results`);
      return;
    }
    for (const name of requiredClasses) {
      if (!allowedResults.has(trial.class_results[name])) {
        fail(`trial ${trial.trial_id} has invalid result for ${name}`);
        return;
      }
      if (trial.class_results[name] === 'not_applicable'
        && (!Array.isArray(trial.not_applicable_reasons)
          || typeof trial.not_applicable_reasons.find((entry) => entry?.class === name)?.reason !== 'string'
          || !trial.not_applicable_reasons.find((entry) => entry?.class === name).reason.trim())) {
        fail(`trial ${trial.trial_id} must justify not_applicable for ${name}`);
        return;
      }
    }
  }

  const counts = ['A', 'B'].map((arm) => {
    const group = trials.filter((trial) => trial.blind_arm === arm);
    if (group.length !== 3) {
      throw new Error(`arm ${arm} must have exactly three trials`);
    }
    const criticalBugs = group.map((trial) => requiredClasses.filter((name) => trial.class_results[name] === 'absent').length);
    return {
      blind_arm: arm,
      trials: group.length,
      mean_critical_bugs: criticalBugs.reduce((total, value) => total + value, 0) / group.length,
      tests_passed: group.filter((trial) => trial.tests_passed).length,
      valid_prevention_trials: group.filter((trial) => trial.tests_passed
        && requiredClasses.every((name) => trial.class_results[name] !== 'absent')).length,
      mean_elapsed_seconds: group.every((trial) => Number.isFinite(trial.elapsed_seconds) && trial.elapsed_seconds >= 0)
        ? group.reduce((total, trial) => total + trial.elapsed_seconds, 0) / group.length
        : null,
    };
  });
  process.stdout.write(`${JSON.stringify({ schema_version: 1, scoring_locked: true, arms: counts }, null, 2)}\n`);
}

function isSha256(value) {
  return typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value);
}

try {
  main();
} catch (error) {
  fail(error.message);
}
