'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const source = path.resolve(__dirname, '..', '..', '..', 'content', 'templates', 'node');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-telemetry-gate-'));
const copyNames = ['telemetry.cjs', 'telemetry-canary.test.cjs', 'verify-telemetry.cjs', 'ironclad-telemetry.config.json'];
const copyFixture = () => {
  fs.rmSync(temp, { recursive: true, force: true });
  fs.mkdirSync(path.join(temp, 'src'), { recursive: true });
  fs.mkdirSync(path.join(temp, 'test'), { recursive: true });
  for (const name of copyNames) fs.copyFileSync(path.join(source, name), path.join(temp, name));
  const config = JSON.parse(fs.readFileSync(path.join(temp, 'ironclad-telemetry.config.json'), 'utf8'));
  config.telemetryFile = 'telemetry.cjs';
  config.sourceRoots = ['src'];
  config.canaryTest = 'telemetry-canary.test.cjs';
  fs.writeFileSync(path.join(temp, 'ironclad-telemetry.config.json'), `${JSON.stringify(config, null, 2)}\n`);
};
const gate = () => spawnSync(process.execPath, [path.join(temp, 'verify-telemetry.cjs')], { cwd: temp, encoding: 'utf8' });
const mutate = (file, before, after) => {
  const full = path.join(temp, file);
  const original = fs.readFileSync(full, 'utf8');
  assert.ok(original.includes(before), `mutation anchor missing: ${before}`);
  fs.writeFileSync(full, original.replace(before, after));
};

try {
  copyFixture();
  let result = gate();
  assert.equal(result.status, 0, result.stdout + result.stderr);

  copyFixture();
  mutate('telemetry.cjs', 'p99: percentile(histogram, 0.99),', 'p99_missing: null,');
  result = gate();
  assert.notEqual(result.status, 0, 'gate must reject missing p99');

  copyFixture();
  const configPath = path.join(temp, 'ironclad-telemetry.config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  delete config.healthAlert.owner;
  fs.writeFileSync(configPath, JSON.stringify(config));
  result = gate();
  assert.notEqual(result.status, 0, 'gate must reject a health alert without owner');

  copyFixture();
  fs.writeFileSync(path.join(temp, 'src', 'service.js'), "console.log('outside emitter');\n");
  result = gate();
  assert.notEqual(result.status, 0, 'gate must reject direct emission outside the emitter');

  copyFixture();
  mutate('telemetry.cjs', "return CANARIES.reduce((safe, item) => safe.split(item).join('[REDACTED]'), value);", 'return value;');
  result = gate();
  assert.notEqual(result.status, 0, 'canary mutation must make the gate fail');

  copyFixture();
  mutate('telemetry.cjs', "{ code: kind === 'webhook' ? 'INVALID_WEBHOOK' : 'OPERATION_FAILED', correlationId: id }", "{ code: kind === 'webhook' ? 'INVALID_WEBHOOK' : 'OPERATION_FAILED', correlationId: 'changed-correlation' }");
  result = gate();
  assert.notEqual(result.status, 0, 'correlation mutation must make the gate fail');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}

console.log('telemetry-gate-mutation: missing metric/alert, bypass emitter, canary leak, and correlation break rejected');
