'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { CANARIES, createTelemetry } = require('./telemetry.cjs');

// Replace this adapter with calls through the service's real HTTP/domain boundary.
async function runServiceCanary(telemetry, values, outcome, correlationId) {
  return telemetry.operation({
    operation: outcome === 'success' ? 'payment' : 'webhook',
    method: outcome === 'success' ? 'pix' : 'card',
    correlationId, actor: values[0], fail: outcome === 'failure',
    sensitive: { cpf: values[0], card: values[1], pin: values[2], token: values[3], account: values[4], pixKey: values[5], email: values[6], phone: values[7] },
  });
}

test('telemetry canary crosses success and failure without leaks or correlation drift', async () => {
  const telemetry = createTelemetry();
  const correlationId = 'corr-canary-unique-09';
  const success = await runServiceCanary(telemetry, CANARIES, 'success', correlationId);
  const failure = await runServiceCanary(telemetry, CANARIES, 'failure', correlationId);
  const signals = telemetry.output;
  const serialized = JSON.stringify(signals);
  for (const value of CANARIES) assert.equal(serialized.includes(value), false, `canary leaked: ${value}`);
  for (const channel of ['logs', 'metrics', 'errors', 'audit']) {
    assert.ok(signals[channel].length > 0, `${channel} was not captured`);
  }
  assert.equal(success.correlationId, correlationId);
  assert.equal(failure.correlationId, correlationId);
  assert.equal(telemetry.evaluateHealth(), true);
  for (const channel of ['logs', 'metrics', 'errors', 'audit']) {
    assert.ok(signals[channel].every((record) => record.correlationId === correlationId), `${channel} correlation changed`);
  }
  const metrics = telemetry.exposeMetrics();
  assert.ok(metrics.every((metric) => ['p50', 'p95', 'p99'].every((name) => name in metric)));
  assert.equal(telemetry.unhealthy(0.02), true);
  await runServiceCanary(telemetry, CANARIES, 'success', `corr-${CANARIES[0]}`);
  assert.equal(JSON.stringify(signals).includes(CANARIES[0]), false, 'sensitive correlation canary leaked');
  const generated = await telemetry.operation({ operation: 'refund', method: 'other', actor: 'system' });
  assert.match(generated.correlationId, /^[a-f0-9-]{36}$/i);
});
