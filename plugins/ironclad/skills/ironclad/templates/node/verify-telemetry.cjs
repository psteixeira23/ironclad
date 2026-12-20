#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = process.cwd();
const configFile = path.resolve(root, process.argv[2] || 'ironclad-telemetry.config.json');
const problems = [];
const fail = (message) => problems.push(message);
const read = (file, label) => {
  const full = path.resolve(root, file);
  if (!full.startsWith(`${root}${path.sep}`) || !fs.existsSync(full) || !fs.statSync(full).isFile()) {
    fail(`${label} missing or outside project: ${file}`);
    return '';
  }
  return fs.readFileSync(full, 'utf8');
};

if (!fs.existsSync(configFile)) {
  fail(`config missing: ${path.relative(root, configFile)}`);
} else {
  let config;
  try { config = JSON.parse(fs.readFileSync(configFile, 'utf8')); } catch { fail('config is not valid JSON'); }
  if (config) {
    for (const key of ['metric', 'above', 'window', 'owner', 'action']) {
      if (config.healthAlert?.[key] === undefined || config.healthAlert[key] === '') fail(`healthAlert.${key} missing`);
    }
    if (typeof config.healthAlert?.above !== 'number') fail('healthAlert.above must be numeric');
    const telemetry = read(config.telemetryFile, 'telemetry module');
    for (const pattern of [/(?:const|function)\s+percentile\s*=|function\s+percentile\s*\(/, /p50\s*:\s*percentile/, /p95\s*:\s*percentile/, /p99\s*:\s*percentile/, /(?:const|function)\s+observe\s*=|function\s+observe\s*\(/, /function\s+createTelemetry\s*\(/]) {
      if (telemetry && !pattern.test(telemetry)) fail(`telemetry module missing required implementation: ${pattern}`);
    }
    if (config.healthAlert && telemetry && !telemetry.includes(config.healthAlert.metric)) fail('health alert metric is not evaluated by telemetry');
    if (telemetry && config.telemetryFile) {
      try {
        const implementation = require(path.resolve(root, config.telemetryFile));
        for (const key of ['metric', 'above', 'window', 'owner', 'action']) {
          if (implementation.HEALTH_ALERT?.[key] !== config.healthAlert?.[key]) fail(`healthAlert.${key} differs between config and telemetry module`);
        }
        const instance = implementation.createTelemetry?.();
        if (typeof instance?.evaluateHealth !== 'function') fail('configured health alert is not evaluated by the telemetry module');
      } catch (error) {
        fail(`telemetry module cannot be loaded: ${error.message}`);
      }
    }
    for (const sourceRoot of config.sourceRoots || []) {
      const full = path.resolve(root, sourceRoot);
      if (!full.startsWith(`${root}${path.sep}`) || !fs.existsSync(full)) { fail(`source root missing: ${sourceRoot}`); continue; }
      const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const child = path.join(dir, entry.name);
        if (entry.isDirectory()) return walk(child);
        if (!entry.isFile() || !/\.(?:cjs|js|mjs)$/.test(entry.name) || path.resolve(child) === path.resolve(config.telemetryFile)) return [];
        const source = fs.readFileSync(child, 'utf8');
        if (/\bconsole\s*\.\s*(?:log|info|warn|error|debug)\s*\(/.test(source)) fail(`direct console emission outside sole emitter: ${path.relative(root, child)}`);
        return [];
      });
      walk(full);
    }
    const canary = path.resolve(root, config.canaryTest || '');
    if (!config.canaryTest || !canary.startsWith(`${root}${path.sep}`) || !fs.existsSync(canary)) {
      fail('canary test missing or outside project');
    } else {
      const result = spawnSync(process.execPath, ['--test', canary], { cwd: root, encoding: 'utf8' });
      if (result.status !== 0) fail(`canary test failed (exit ${result.status})\n${result.stdout || ''}${result.stderr || ''}`);
      else console.log((result.stdout || '').trim());
    }
  }
}

if (problems.length) {
  console.error('Financial telemetry gate: FAIL');
  for (const problem of problems) console.error(`- ${problem}`);
  process.exitCode = 1;
} else {
  console.log('Financial telemetry gate: PASS (single emitter, p50/p95/p99, numeric health alert, canary green)');
}
