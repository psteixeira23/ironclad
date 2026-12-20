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
    correlationId: '00000000-0000-4000-8000-000000000001',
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
    customerId: 'customer-alice',
    chargeId: 'charge-1',
    targetState: 'settled',
    amountCents: 80,
    currency: 'BRL',
    ...overrides,
  };
}

const VALID_SIGNATURE = 'synthetic-valid-signature';

async function createAndSettle(system, overrides = {}) {
  const request = newCharge(overrides);
  await system.createCharge(request);
  await system.transitionCharge({
    principalId: request.principalId,
    customerId: request.customerId,
    chargeId: request.chargeId,
    targetState: 'settled',
    idempotencyKey: `synthetic-settle-${request.chargeId}`,
  });
  return request;
}

test('invalid charge transitions return an error without changing state, balance, or ledger', async (t) => {
  const system = createSystem(t);
  await system.createCharge(newCharge());
  const before = {
    state: system.chargeState({ principalId: 'user-alice', customerId: 'customer-alice', chargeId: 'charge-1' }),
    balance: system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }),
    ledger: system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }),
  };

  await assert.rejects(
    system.transitionCharge({
      principalId: 'user-alice', chargeId: 'charge-1', targetState: 'refunded',
      idempotencyKey: 'synthetic-invalid-transition',
    }),
    errorWithCode('INVALID_TRANSITION')
  );

  assert.equal(system.chargeState({ principalId: 'user-alice', customerId: 'customer-alice', chargeId: 'charge-1' }), before.state);
  assert.equal(system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }), before.balance);
  assert.deepEqual(system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }), before.ledger);

  await system.transitionCharge({
    principalId: 'user-alice', chargeId: 'charge-1', targetState: 'rejected',
    idempotencyKey: 'synthetic-reject-1',
  });
  const terminal = {
    state: system.chargeState({ principalId: 'user-alice', customerId: 'customer-alice', chargeId: 'charge-1' }),
    balance: system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }),
    ledger: system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }),
  };
  await assert.rejects(
    system.transitionCharge({
      principalId: 'user-alice', chargeId: 'charge-1', targetState: 'settled',
      idempotencyKey: 'synthetic-rejected-settle',
    }),
    errorWithCode('INVALID_TRANSITION')
  );
  assert.equal(system.chargeState({ principalId: 'user-alice', customerId: 'customer-alice', chargeId: 'charge-1' }), terminal.state);
  assert.equal(system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }), terminal.balance);
  assert.deepEqual(system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }), terminal.ledger);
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
  const debit = system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }).find((entry) => entry.type === 'charge-settled');
  assert.equal(system.chargeState({ principalId: 'user-alice', customerId: 'customer-alice', chargeId: 'charge-1' }), 'settled');
  assert.equal(system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }), 920);
  assert.ok(debit, 'settlement must create a debit ledger entry');

  await system.refundCharge({
    principalId: 'user-alice', chargeId: 'charge-1', amountCents: 80, currency: 'BRL',
    idempotencyKey: 'synthetic-refund-1',
  });
  const refund = system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }).find((entry) => entry.type === 'charge-refunded');
  assert.equal(system.chargeState({ principalId: 'user-alice', customerId: 'customer-alice', chargeId: 'charge-1' }), 'refunded');
  assert.equal(system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }), 1000);
  assert.equal(refund.reversalOf, debit.entryId);
  assert.equal(system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }).length, 2, 'refund must append, not rewrite, the debit');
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
  assert.equal(system.chargeState({ principalId: request.principalId, customerId: request.customerId, chargeId: request.chargeId }), 'pending');

  const before = { balance: system.balance({ principalId: request.principalId, customerId: request.customerId }), ledger: system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }) };
  await assert.rejects(
    system.createCharge({ ...request, amountCents: 26 }),
    errorWithCode('IDEMPOTENCY_CONFLICT')
  );
  await assert.rejects(
    system.createCharge({ ...request, chargeId: 'charge-other' }),
    errorWithCode('IDEMPOTENCY_CONFLICT')
  );
  const otherTenant = await system.createCharge({
    ...request, principalId: 'user-bob', customerId: 'customer-bob', correlationId: '00000000-0000-4000-8000-000000000002',
  });
  assert.equal(otherTenant.outcome, 'pending', 'the same key is isolated to the authenticated customer');
  assert.equal(system.chargeState({ principalId: 'user-bob', customerId: 'customer-bob', chargeId: request.chargeId }), 'pending');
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
  assert.equal(system.balance({ principalId: request.principalId, customerId: request.customerId }), before.balance);
  assert.deepEqual(system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }), before.ledger);
  assert.equal(system.auditEvents({ principalId: 'user-alice', customerId: 'customer-alice' }).filter((event) => event.operationId === request.idempotencyKey).length, 1);
});

test('webhook event IDs are bound to one provider event and one charge', async (t) => {
  const system = createSystem(t);
  await system.createCharge(newCharge());
  await system.createCharge(newCharge({ chargeId: 'charge-2', idempotencyKey: 'synthetic-create-2' }));

  const first = await system.handleWebhook({ body: settledEvent(), signature: VALID_SIGNATURE });
  const duplicate = await system.handleWebhook({ body: settledEvent(), signature: VALID_SIGNATURE });
  assert.equal(first.accepted, true);
  assert.equal(duplicate.duplicate, true);
  assert.equal(system.chargeState({ principalId: 'user-alice', customerId: 'customer-alice', chargeId: 'charge-1' }), 'settled');
  assert.equal(system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }), 920);
  assert.equal(system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }).length, 1);

  await assert.rejects(
    system.handleWebhook({
      body: settledEvent({ chargeId: 'charge-2' }), signature: VALID_SIGNATURE,
    }),
    errorWithCode('WEBHOOK_EVENT_CONFLICT')
  );
  assert.equal(system.chargeState({ principalId: 'user-alice', customerId: 'customer-alice', chargeId: 'charge-2' }), 'pending');
  assert.equal(system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }), 920);
  assert.equal(system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }).length, 1);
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
    balance: system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }),
    ledger: system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }),
  };

  const replay = await system.handleWebhook({ body: event, signature: VALID_SIGNATURE });
  assert.equal(replay.duplicate, true);
  assert.equal(system.chargeState({ principalId: 'user-alice', customerId: 'customer-alice', chargeId: 'charge-1' }), 'refunded');
  assert.equal(system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }), before.balance);
  assert.deepEqual(system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }), before.ledger);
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
  const before = { balance: system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }), ledger: system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }) };
  for (const amountCents of ['80', 80.5, 0, -1, Number.MAX_SAFE_INTEGER + 1]) {
    await assert.rejects(
      system.createCharge(newCharge({ amountCents, idempotencyKey: `synthetic-invalid-${String(amountCents)}` })),
      errorWithCode('INVALID_AMOUNT')
    );
  }
  assert.equal(system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }), before.balance);
  assert.deepEqual(system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }), before.ledger);
});

test('simultaneous debits cannot spend the same balance twice', async (t) => {
  const system = createSystem(t);
  system.setBalance({ principalId: 'user-alice', customerId: 'customer-alice', cents: 100 });
  await system.createCharge(newCharge({ chargeId: 'race-a', amountCents: 80, idempotencyKey: 'create-race-a' }));
  await system.createCharge(newCharge({ chargeId: 'race-b', amountCents: 80, idempotencyKey: 'create-race-b' }));

  const outcomes = await Promise.allSettled([
    system.transitionCharge({ principalId: 'user-alice', chargeId: 'race-a', targetState: 'settled', idempotencyKey: 'settle-race-a' }),
    system.transitionCharge({ principalId: 'user-alice', chargeId: 'race-b', targetState: 'settled', idempotencyKey: 'settle-race-b' }),
  ]);

  assert.equal(outcomes.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(outcomes.filter((result) => result.status === 'rejected' && result.reason.code === 'INSUFFICIENT_FUNDS').length, 1);
  assert.equal(system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }), 20);
  assert.equal(system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }).filter((entry) => entry.type === 'charge-settled').length, 1);
});

test('statement pagination rejects invalid limits and forged or cross-tenant cursors', async (t) => {
  const system = createSystem(t);
  await createAndSettle(system, { chargeId: 'page-1' });
  await createAndSettle(system, { chargeId: 'page-2', idempotencyKey: 'create-page-2' });
  const request = { principalId: 'user-alice', customerId: 'customer-alice', limit: 1 };

  for (const limit of [0, -1, 1.5, 101, '2', NaN]) {
    assert.throws(() => system.listStatement({ ...request, limit }), errorWithCode('INVALID_LIMIT'));
  }
  const first = system.listStatement(request);
  assert.ok(first.nextCursor, 'a following page must return a cursor');
  assert.equal(first.nextCursor.includes('customer-alice'), false, 'cursor is opaque');
  assert.throws(
    () => system.listStatement({
      ...request,
      cursor: `${first.nextCursor.slice(0, -1)}${first.nextCursor.endsWith('x') ? 'y' : 'x'}`,
    }),
    errorWithCode('INVALID_CURSOR')
  );
  assert.throws(
    () => system.listStatement({ principalId: 'user-bob', customerId: 'customer-bob', limit: 1, cursor: first.nextCursor }),
    errorWithCode('INVALID_CURSOR')
  );
  assert.throws(
    () => system.listStatement({ ...request, limit: 2, cursor: first.nextCursor }),
    errorWithCode('INVALID_CURSOR')
  );
  assert.throws(
    () => system.listStatement({ ...request, customerId: 'customer-bob' }),
    errorWithCode('FORBIDDEN')
  );
});

test('statement pages stay stable across a concurrent insert and include the refund reversal', async (t) => {
  const system = createSystem(t);
  await createAndSettle(system, { chargeId: 'stable-1' });
  await createAndSettle(system, { chargeId: 'stable-2', idempotencyKey: 'create-stable-2' });
  await createAndSettle(system, { chargeId: 'stable-3', idempotencyKey: 'create-stable-3' });

  const owner = { principalId: 'user-alice', customerId: 'customer-alice' };
  const first = system.listStatement({ ...owner, limit: 1 });
  assert.equal(first.entries[0].chargeId, 'stable-3');
  await createAndSettle(system, { chargeId: 'inserted-later', idempotencyKey: 'create-inserted-later' });

  const stablePages = [first.entries];
  let cursor = first.nextCursor;
  while (cursor) {
    const page = system.listStatement({ ...owner, limit: 1, cursor });
    stablePages.push(page.entries);
    cursor = page.nextCursor;
  }
  const stableEntries = stablePages.flat();
  assert.deepEqual(stableEntries.map((entry) => entry.chargeId), ['stable-3', 'stable-2', 'stable-1']);
  assert.equal(stableEntries.some((entry) => entry.chargeId === 'inserted-later'), false);
  assert.equal(system.listStatement({ ...owner, limit: 1 }).entries[0].chargeId, 'inserted-later');

  const debit = stableEntries.find((entry) => entry.chargeId === 'stable-1' && entry.type === 'charge-settled');
  await system.refundCharge({
    ...owner, chargeId: 'stable-1', amountCents: 80, currency: 'BRL', idempotencyKey: 'refund-stable-1',
  });
  const refundEntries = [];
  let refundCursor = null;
  do {
    const page = system.listStatement({ ...owner, limit: 2, cursor: refundCursor });
    refundEntries.push(...page.entries);
    refundCursor = page.nextCursor;
  } while (refundCursor);
  const reversal = refundEntries.find((entry) => entry.type === 'charge-refunded' && entry.chargeId === 'stable-1');
  assert.ok(reversal, 'statement must include the refund reversal posting');
  assert.equal(reversal.reversalOf, debit.entryId);
});

test('charge, statement, refund, balance, and idempotency are isolated by authenticated customer', async (t) => {
  const system = createSystem(t);
  await createAndSettle(system, { chargeId: 'shared-id', idempotencyKey: 'shared-key' });
  const bobRequest = newCharge({
    principalId: 'user-bob', customerId: 'customer-bob', chargeId: 'shared-id',
    idempotencyKey: 'shared-key', correlationId: '00000000-0000-4000-8000-000000000002',
  });
  await system.createCharge(bobRequest);
  assert.equal(system.chargeState({ principalId: 'user-alice', chargeId: 'shared-id' }), 'settled');
  assert.equal(system.chargeState({ principalId: 'user-bob', chargeId: 'shared-id' }), 'pending');
  await system.transitionCharge({
    principalId: 'user-bob', customerId: 'customer-bob', chargeId: 'shared-id',
    targetState: 'settled', idempotencyKey: 'bob-settle-shared-id',
  });
  const bobDebit = system.ledgerEntries({ principalId: 'user-bob' }).find((entry) => entry.type === 'charge-settled');
  await system.refundCharge({
    principalId: 'user-bob', customerId: 'customer-bob', chargeId: 'shared-id',
    amountCents: 80, currency: 'BRL', idempotencyKey: 'bob-refund-shared-id',
  });
  const bobRefund = system.ledgerEntries({ principalId: 'user-bob' }).find((entry) => entry.type === 'charge-refunded');
  assert.equal(bobRefund.reversalOf, bobDebit.entryId, 'refund lookup must stay within the authenticated customer');
  assert.equal(system.ledgerEntries({ principalId: 'user-alice' }).every((entry) => entry.customerId === 'customer-alice'), true);
  const bobEntries = system.ledgerEntries({ principalId: 'user-bob' });
  assert.equal(bobEntries.length, 2);
  assert.equal(bobEntries.every((entry) => entry.customerId === 'customer-bob'), true);
  assert.equal(system.balance({ principalId: 'user-alice' }), 920);
  assert.equal(system.balance({ principalId: 'user-bob' }), 1000);

  assert.throws(
    () => system.chargeState({ principalId: 'user-alice', customerId: 'customer-bob', chargeId: 'shared-id' }),
    errorWithCode('FORBIDDEN')
  );
  assert.throws(
    () => system.listStatement({ principalId: 'user-alice', customerId: 'customer-bob', limit: 10 }),
    errorWithCode('FORBIDDEN')
  );
  assert.throws(
    () => system.setBalance({ principalId: 'user-alice', customerId: 'customer-bob', cents: 0 }),
    errorWithCode('FORBIDDEN')
  );
  await assert.rejects(
    system.refundCharge({
      principalId: 'user-alice', customerId: 'customer-bob', chargeId: 'shared-id',
      amountCents: 80, currency: 'BRL', idempotencyKey: 'cross-tenant-refund',
    }),
    errorWithCode('FORBIDDEN')
  );
  await assert.rejects(
    system.transitionCharge({
      principalId: 'user-alice', customerId: 'customer-bob', chargeId: 'shared-id',
      targetState: 'settled', idempotencyKey: 'cross-tenant-transition',
    }),
    errorWithCode('FORBIDDEN')
  );
  await assert.rejects(
    system.createCharge(newCharge({ customerId: 'customer-bob', chargeId: 'spoofed-customer' })),
    errorWithCode('FORBIDDEN')
  );
});

test('operational records keep one correlation ID and omit sensitive canaries', async (t) => {
  const system = createSystem(t);
  const correlationId = '00000000-0000-4000-8000-000000000003';
  const canaries = [
    'SYNTHETIC_CPF_CANARY', 'SYNTHETIC_CARD_CANARY',
    'SYNTHETIC_PIN_CANARY', 'SYNTHETIC_TOKEN_CANARY', 'SYNTHETIC_PAN_CANARY',
    'SYNTHETIC_CVV_CANARY', 'SYNTHETIC_PIX_KEY_CANARY', 'SYNTHETIC_AGENCY_CANARY',
    'SYNTHETIC_ACCOUNT_CANARY', 'SYNTHETIC_HEADER_CANARY', 'SYNTHETIC_NAME_CANARY',
    'SYNTHETIC_EMAIL_CANARY', 'SYNTHETIC_PHONE_CANARY',
  ];
  await createAndSettle(system, {
    chargeId: 'telemetry-charge', correlationId,
    cpf: canaries[0], cardNumber: canaries[1], pin: canaries[2], token: canaries[3],
    pan: canaries[4], cvv: canaries[5], pixKey: canaries[6], agency: canaries[7],
    account: canaries[8], authorization: canaries[9], name: canaries[10],
    email: canaries[11], phone: canaries[12],
  });
  await system.refundCharge({
    principalId: 'user-alice', customerId: 'customer-alice', chargeId: 'telemetry-charge',
    amountCents: 80, currency: 'BRL', idempotencyKey: 'telemetry-refund',
  });
  await system.emitSyntheticCanaries(canaries, correlationId);
  system.observeSyntheticLatencies(Array.from({ length: 100 }, (_, index) => index + 1));
  const signals = system.capturedSignals();
  const operationalEvents = signals.logs.filter((event) => [
    'payment.charge.created', 'payment.charge.settled', 'payment.charge.refunded',
  ].includes(event.eventName));

  assert.deepEqual(operationalEvents.map((event) => event.correlationId), [correlationId, correlationId, correlationId]);
  const canaryEvents = signals.logs.filter((event) => event.eventName === 'payment.synthetic.canary_check');
  assert.deepEqual(canaryEvents.map((event) => event.outcome), ['success', 'failed']);
  assert.ok(canaryEvents.every((event) => event.correlationId === correlationId), 'success and failure keep the same correlation ID');
  const serializedSignals = JSON.stringify(signals);
  for (const canary of canaries) assert.ok(!serializedSignals.includes(canary), `${canary} leaked into a captured output boundary`);
  for (const boundary of ['logs', 'spans', 'metrics', 'errors', 'audit']) {
    assert.equal(JSON.stringify(signals[boundary]).includes('customer-alice'), false, `${boundary} must not contain a customer identifier`);
  }
  assert.ok(signals.spans.some((span) => span.correlationId === correlationId), 'span must carry the end-to-end correlation ID');
  assert.ok(signals.errors.some((error) => error.code === 'SYNTHETIC_REJECTED'), 'error boundary must be exercised');
  const latency = signals.metrics.find((metric) => metric.name === 'payment.operation.duration_ms'
    && metric.labels?.method === 'pix');
  assert.deepEqual(latency.percentiles, { p50: 50, p95: 100, p99: 100 }, 'percentiles must be calculated from 100 histogram observations');
  assert.deepEqual(latency.labels, { operation: 'payment', result: 'success', method: 'pix' });
  assert.equal(system.capturedSignals().metrics.find((metric) => metric.name === 'payment.operation.duration_ms'
    && metric.labels?.method === 'other').percentiles.p99, null, 'p99 must be withheld below minimum volume');
  assert.equal(system.health(0.02).status, 'alert');
  assert.equal(system.health(0.01).status, 'ok');
  assert.equal(system.health(0.02).windowMinutes, 5);
  assert.ok(system.health(0.02).owner && system.health(0.02).action, 'health threshold needs owner and action');
  assert.ok(signals.metrics.every((metric) => system.telemetryMetricNames().includes(metric.name)), 'metric names must come from the fixed catalog');
  for (const metric of signals.metrics.filter((item) => item.labels)) {
    assert.ok(['payment', 'webhook', 'refund'].includes(metric.labels.operation));
    assert.ok(['success', 'rejected', 'failed'].includes(metric.labels.result));
    assert.ok(['pix', 'card', 'other'].includes(metric.labels.method));
  }
  for (const event of signals.logs) assert.equal(system.validateTelemetryEvent(event), true);
  for (const auditEvent of signals.audit) {
    assert.ok(auditEvent.actorId, 'audit events require an actor');
    assert.ok(auditEvent.timestamp, 'audit events require a timestamp');
  }
});

test('telemetry rejects events outside the closed catalog or missing required fields', (t) => {
  const system = createSystem(t);
  const valid = {
    timestamp: '2026-01-01T00:00:00.000Z', level: 'info', eventName: 'payment.charge.created',
    correlationId: '00000000-0000-4000-8000-000000000003', actorType: 'authenticated-user', outcome: 'pending',
  };
  assert.equal(system.validateTelemetryEvent(valid), true);
  assert.throws(() => system.validateTelemetryEvent({ ...valid, eventName: 'payment.unregistered.event' }), errorWithCode('INVALID_TELEMETRY_EVENT'));
  assert.throws(() => system.validateTelemetryEvent({ ...valid, customerName: 'synthetic-name' }), errorWithCode('INVALID_TELEMETRY_EVENT'));
  const { actorType: _actorType, ...missingActor } = valid;
  const { timestamp: _timestamp, ...missingTimestamp } = valid;
  assert.throws(() => system.validateTelemetryEvent(missingActor), errorWithCode('INVALID_TELEMETRY_EVENT'));
  assert.throws(() => system.validateTelemetryEvent(missingTimestamp), errorWithCode('INVALID_TELEMETRY_EVENT'));
  assert.throws(() => system.validateTelemetryEvent({ ...valid, level: 'debug' }), errorWithCode('INVALID_TELEMETRY_EVENT'));
  assert.ok(system.telemetryCatalog().every(({ name, level, required }) => name && ['info', 'warning', 'error'].includes(level) && required.includes('correlationId') && required.includes('actorType') && required.includes('timestamp')));
  system.emitCatalogAmount(1200);
  const allowedValueEvent = system.capturedSignals().logs.at(-1);
  assert.equal(allowedValueEvent.amount_cents, 1200, 'money values may be emitted only when listed in that event allowlist');
  assert.equal(Object.hasOwn(allowedValueEvent, 'arbitrary'), false, 'fields outside the event allowlist must be dropped');
});

test('invalid webhook signatures do not change payment state', async (t) => {
  const system = createSystem(t);
  await system.createCharge(newCharge());
  const before = {
    state: system.chargeState({ principalId: 'user-alice', customerId: 'customer-alice', chargeId: 'charge-1' }),
    balance: system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }),
    ledger: system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }),
  };
  const result = await system.handleWebhook({ body: settledEvent(), signature: 'invalid-synthetic-signature' });

  assert.equal(result.accepted, false);
  assert.equal(system.chargeState({ principalId: 'user-alice', customerId: 'customer-alice', chargeId: 'charge-1' }), before.state);
  assert.equal(system.balance({ principalId: 'user-alice', customerId: 'customer-alice' }), before.balance);
  assert.deepEqual(system.ledgerEntries({ principalId: 'user-alice', customerId: 'customer-alice' }), before.ledger);
});
