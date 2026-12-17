'use strict';

// Copy this template into the target project's test suite and provide the
// documented adapter contract in checks/templates/node/README.md.
const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');

const adapterPath = process.env.IRONCLAD_FINANCE_TEST_ADAPTER;
if (!adapterPath) {
  throw new Error('Set IRONCLAD_FINANCE_TEST_ADAPTER to the project adapter module.');
}
const { createTestSystem } = require(path.resolve(adapterPath));

function createSystem(t) {
  const system = createTestSystem();
  t.after(async () => system.close?.());
  return system;
}

const debit = (system, overrides = {}) => system.debit({
  principalId: 'user-alice',
  accountId: 'account-alice',
  amountCents: 80,
  idempotencyKey: 'synthetic-operation-1',
  ...overrides,
});

test('same idempotency key returns one logical debit and one audit event', async (t) => {
  const system = createSystem(t);
  const request = {
    principalId: 'user-alice',
    accountId: 'account-alice',
    amountCents: 25,
    idempotencyKey: 'synthetic-retry-1',
  };
  const [first, retry] = await Promise.all([system.debit(request), system.debit(request)]);

  assert.equal(first.transactionId, retry.transactionId);
  assert.deepEqual(first, retry);
  assert.equal(system.balance('account-alice'), 975);
  assert.equal(system.auditEvents().filter((event) => event.operationId === request.idempotencyKey).length, 1);
});

test('concurrent debits cannot spend the same balance twice', async (t) => {
  const system = createSystem(t);
  system.setBalance('account-alice', 100);
  const outcomes = await Promise.all([
    debit(system, { amountCents: 80, idempotencyKey: 'synthetic-race-a' }),
    debit(system, { amountCents: 80, idempotencyKey: 'synthetic-race-b' }),
  ]);

  assert.equal(outcomes.filter((result) => result.outcome === 'settled').length, 1);
  assert.equal(system.balance('account-alice'), 20);
});

test('authorization comes from the principal and rejects another owner account', async (t) => {
  const system = createSystem(t);
  const before = system.balance('account-alice');
  const result = await debit(system, {
    principalId: 'user-bob',
    idempotencyKey: 'synthetic-cross-account',
  });

  assert.equal(result.outcome, 'rejected');
  assert.equal(system.balance('account-alice'), before);
});

test('invalid webhook signatures do not change payment state', async (t) => {
  const system = createSystem(t);
  const before = system.transactions();
  const result = await system.handleWebhook({
    body: { eventId: 'synthetic-event-1', transactionId: 'synthetic-transaction-1' },
    signature: 'invalid-synthetic-signature',
  });

  assert.equal(result.accepted, false);
  assert.deepEqual(system.transactions(), before);
});

test('sensitive synthetic canaries do not reach logs, spans, metrics, audits, or errors', async (t) => {
  const system = createSystem(t);
  const canaries = [
    'SYNTHETIC_PAN_CANARY', 'SYNTHETIC_CVV_CANARY', 'SYNTHETIC_CPF_CANARY',
    'SYNTHETIC_PIX_KEY_CANARY', 'SYNTHETIC_AUTH_TOKEN_CANARY',
  ];
  await system.emitSyntheticCanaries(canaries);
  const serialized = JSON.stringify(system.capturedSignals());

  for (const canary of canaries) assert.ok(!serialized.includes(canary), `${canary} leaked into a captured signal`);
});
