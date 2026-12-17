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

function newCharge(overrides = {}) {
  return {
    principalId: 'user-alice',
    customerId: 'customer-alice',
    chargeId: 'charge-1',
    amountCents: 80,
    currency: 'BRL',
    idempotencyKey: 'synthetic-create-1',
    ...overrides,
  };
}

function errorWithCode(code) {
  return (error) => error?.code === code;
}

function settledEvent(overrides = {}) {
  return {
    providerId: 'synthetic-psp',
    eventId: 'synthetic-event-1',
    chargeId: 'charge-1',
    targetState: 'settled',
    amountCents: 80,
    currency: 'BRL',
    ...overrides,
  };
}

const VALID_SIGNATURE = 'synthetic-valid-signature';

test('invalid charge transitions return an error without changing state, balance, or ledger', async (t) => {
  const system = createSystem(t);
  await system.createCharge(newCharge());
  const before = {
    state: system.chargeState('charge-1'),
    balance: system.balance('customer-alice'),
    ledger: system.ledgerEntries(),
  };

  await assert.rejects(
    system.transitionCharge({
      principalId: 'user-alice', chargeId: 'charge-1', targetState: 'refunded',
      idempotencyKey: 'synthetic-invalid-transition',
    }),
    errorWithCode('INVALID_TRANSITION')
  );

  assert.equal(system.chargeState('charge-1'), before.state);
  assert.equal(system.balance('customer-alice'), before.balance);
  assert.deepEqual(system.ledgerEntries(), before.ledger);

  await system.transitionCharge({
    principalId: 'user-alice', chargeId: 'charge-1', targetState: 'rejected',
    idempotencyKey: 'synthetic-reject-1',
  });
  const terminal = {
    state: system.chargeState('charge-1'),
    balance: system.balance('customer-alice'),
    ledger: system.ledgerEntries(),
  };
  await assert.rejects(
    system.transitionCharge({
      principalId: 'user-alice', chargeId: 'charge-1', targetState: 'settled',
      idempotencyKey: 'synthetic-rejected-settle',
    }),
    errorWithCode('INVALID_TRANSITION')
  );
  assert.equal(system.chargeState('charge-1'), terminal.state);
  assert.equal(system.balance('customer-alice'), terminal.balance);
  assert.deepEqual(system.ledgerEntries(), terminal.ledger);
});

test('valid state transitions settle once and refunds append a linked compensating entry', async (t) => {
  const system = createSystem(t);
  await system.createCharge(newCharge());
  await system.transitionCharge({
    principalId: 'user-alice', chargeId: 'charge-1', targetState: 'under_review',
    idempotencyKey: 'synthetic-review-1',
  });
  await system.transitionCharge({
    principalId: 'user-alice', chargeId: 'charge-1', targetState: 'authorized',
    idempotencyKey: 'synthetic-authorize-1',
  });
  await system.transitionCharge({
    principalId: 'user-alice', chargeId: 'charge-1', targetState: 'settled',
    idempotencyKey: 'synthetic-settle-1',
  });
  const debit = system.ledgerEntries().find((entry) => entry.type === 'charge-settled');
  assert.equal(system.chargeState('charge-1'), 'settled');
  assert.equal(system.balance('customer-alice'), 920);
  assert.ok(debit, 'settlement must create a debit ledger entry');

  await system.refundCharge({
    principalId: 'user-alice', chargeId: 'charge-1', amountCents: 80, currency: 'BRL',
    idempotencyKey: 'synthetic-refund-1',
  });
  const refund = system.ledgerEntries().find((entry) => entry.type === 'charge-refunded');
  assert.equal(system.chargeState('charge-1'), 'refunded');
  assert.equal(system.balance('customer-alice'), 1000);
  assert.equal(refund.reversalOf, debit.entryId);
  assert.equal(system.ledgerEntries().length, 2, 'refund must append, not rewrite, the debit');
});

test('idempotency replays an identical request and conflicts when its bound payload changes', async (t) => {
  const system = createSystem(t);
  const request = newCharge({ amountCents: 25, idempotencyKey: 'synthetic-bound-key' });
  const first = await system.createCharge(request);
  const retry = await system.createCharge(request);

  assert.equal(retry.outcome, first.outcome);
  assert.equal(retry.chargeId, first.chargeId);
  assert.equal(retry.transactionId, first.transactionId);
  assert.equal(retry.replayed, true);
  assert.equal(system.chargeState(request.chargeId), 'pending');

  const before = { balance: system.balance(request.customerId), ledger: system.ledgerEntries() };
  await assert.rejects(
    system.createCharge({ ...request, amountCents: 26 }),
    errorWithCode('IDEMPOTENCY_CONFLICT')
  );
  await assert.rejects(
    system.createCharge({ ...request, chargeId: 'charge-other' }),
    errorWithCode('IDEMPOTENCY_CONFLICT')
  );
  await assert.rejects(
    system.createCharge({ ...request, principalId: 'user-bob', customerId: 'customer-bob' }),
    errorWithCode('IDEMPOTENCY_CONFLICT')
  );
  await assert.rejects(
    system.createCharge({ ...request, currency: 'USD' }),
    errorWithCode('IDEMPOTENCY_CONFLICT')
  );
  await assert.rejects(
    system.transitionCharge({
      principalId: 'user-alice', chargeId: request.chargeId, targetState: 'authorized',
      idempotencyKey: request.idempotencyKey,
    }),
    errorWithCode('IDEMPOTENCY_CONFLICT')
  );
  assert.equal(system.balance(request.customerId), before.balance);
  assert.deepEqual(system.ledgerEntries(), before.ledger);
  assert.equal(system.auditEvents().filter((event) => event.operationId === request.idempotencyKey).length, 1);
});

test('webhook event IDs are bound to one provider event and one charge', async (t) => {
  const system = createSystem(t);
  await system.createCharge(newCharge());
  await system.createCharge(newCharge({ chargeId: 'charge-2', idempotencyKey: 'synthetic-create-2' }));

  const first = await system.handleWebhook({ body: settledEvent(), signature: VALID_SIGNATURE });
  const duplicate = await system.handleWebhook({ body: settledEvent(), signature: VALID_SIGNATURE });
  assert.equal(first.accepted, true);
  assert.equal(duplicate.duplicate, true);
  assert.equal(system.chargeState('charge-1'), 'settled');
  assert.equal(system.balance('customer-alice'), 920);
  assert.equal(system.ledgerEntries().length, 1);

  await assert.rejects(
    system.handleWebhook({
      body: settledEvent({ chargeId: 'charge-2' }), signature: VALID_SIGNATURE,
    }),
    errorWithCode('WEBHOOK_EVENT_CONFLICT')
  );
  assert.equal(system.chargeState('charge-2'), 'pending');
  assert.equal(system.balance('customer-alice'), 920);
  assert.equal(system.ledgerEntries().length, 1);
});

test('a settled webhook replay after refund cannot restore the charge or debit again', async (t) => {
  const system = createSystem(t);
  await system.createCharge(newCharge());
  const event = settledEvent();
  await system.handleWebhook({ body: event, signature: VALID_SIGNATURE });
  await system.refundCharge({
    principalId: 'user-alice', chargeId: 'charge-1', amountCents: 80, currency: 'BRL',
    idempotencyKey: 'synthetic-refund-after-webhook',
  });
  const before = {
    balance: system.balance('customer-alice'),
    ledger: system.ledgerEntries(),
  };

  const replay = await system.handleWebhook({ body: event, signature: VALID_SIGNATURE });
  assert.equal(replay.duplicate, true);
  assert.equal(system.chargeState('charge-1'), 'refunded');
  assert.equal(system.balance('customer-alice'), before.balance);
  assert.deepEqual(system.ledgerEntries(), before.ledger);
});

test('monthly recurrence preserves the original anchor through short and leap-year February', (t) => {
  const system = createSystem(t);
  const options = {
    anchorDay: 31,
    timeZone: 'America/Sao_Paulo',
    cutoffLocalTime: '00:00',
  };
  const february = system.nextMonthlyOccurrence({ ...options, afterDate: '2025-01-31' });
  const march = system.nextMonthlyOccurrence({ ...options, afterDate: february.localDate });
  assert.equal(february.localDate, '2025-02-28');
  assert.equal(march.localDate, '2025-03-31');
  assert.equal(february.dueAt, '2025-02-28T03:00:00.000Z');
  assert.equal(march.dueAt, '2025-03-31T03:00:00.000Z');

  const leapFebruary = system.nextMonthlyOccurrence({ ...options, afterDate: '2024-01-31' });
  const leapMarch = system.nextMonthlyOccurrence({ ...options, afterDate: leapFebruary.localDate });
  assert.equal(leapFebruary.localDate, '2024-02-29');
  assert.equal(leapMarch.localDate, '2024-03-31');
  assert.equal(leapFebruary.dueAt, '2024-02-29T03:00:00.000Z');
  assert.equal(leapMarch.dueAt, '2024-03-31T03:00:00.000Z');
});

test('hostile token strings never authenticate through object prototype properties', async (t) => {
  const system = createSystem(t);
  assert.deepEqual(system.authenticateToken('synthetic-token-alice'), { principalId: 'user-alice' });
  for (const token of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
    assert.equal(system.authenticateToken(token), null, `${token} must not resolve as an identity`);
  }
  await assert.rejects(
    system.createCharge(newCharge({ principalId: 'user-bob', customerId: 'customer-alice' })),
    errorWithCode('FORBIDDEN')
  );
});

test('money inputs reject coercion, unsafe integers, zero, and negative amounts without mutation', async (t) => {
  const system = createSystem(t);
  const before = { balance: system.balance('customer-alice'), ledger: system.ledgerEntries() };
  for (const amountCents of ['80', 80.5, 0, -1, Number.MAX_SAFE_INTEGER + 1]) {
    await assert.rejects(
      system.createCharge(newCharge({ amountCents, idempotencyKey: `synthetic-invalid-${String(amountCents)}` })),
      errorWithCode('INVALID_AMOUNT')
    );
  }
  assert.equal(system.balance('customer-alice'), before.balance);
  assert.deepEqual(system.ledgerEntries(), before.ledger);
});

test('simultaneous debits cannot spend the same balance twice', async (t) => {
  const system = createSystem(t);
  system.setBalance('customer-alice', 100);
  await system.createCharge(newCharge({ chargeId: 'race-a', amountCents: 80, idempotencyKey: 'create-race-a' }));
  await system.createCharge(newCharge({ chargeId: 'race-b', amountCents: 80, idempotencyKey: 'create-race-b' }));

  const outcomes = await Promise.allSettled([
    system.transitionCharge({ principalId: 'user-alice', chargeId: 'race-a', targetState: 'settled', idempotencyKey: 'settle-race-a' }),
    system.transitionCharge({ principalId: 'user-alice', chargeId: 'race-b', targetState: 'settled', idempotencyKey: 'settle-race-b' }),
  ]);

  assert.equal(outcomes.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(outcomes.filter((result) => result.status === 'rejected' && result.reason.code === 'INSUFFICIENT_FUNDS').length, 1);
  assert.equal(system.balance('customer-alice'), 20);
  assert.equal(system.ledgerEntries().filter((entry) => entry.type === 'charge-settled').length, 1);
});

test('invalid webhook signatures do not change payment state', async (t) => {
  const system = createSystem(t);
  await system.createCharge(newCharge());
  const before = {
    state: system.chargeState('charge-1'),
    balance: system.balance('customer-alice'),
    ledger: system.ledgerEntries(),
  };
  const result = await system.handleWebhook({ body: settledEvent(), signature: 'invalid-synthetic-signature' });

  assert.equal(result.accepted, false);
  assert.equal(system.chargeState('charge-1'), before.state);
  assert.equal(system.balance('customer-alice'), before.balance);
  assert.deepEqual(system.ledgerEntries(), before.ledger);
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
