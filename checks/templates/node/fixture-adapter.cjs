'use strict';

const { randomBytes } = require('node:crypto');

// Synthetic wiring fixture for the contract template. This in-memory example
// demonstrates the adapter shape; it is not a production payment implementation.
const OWNERS = new Map([
  ['user-alice', 'customer-alice'],
  ['user-bob', 'customer-bob'],
]);
const TOKENS = new Map([['synthetic-token-alice', { principalId: 'user-alice' }]]);
const VALID_SIGNATURE = 'synthetic-valid-signature';
const STATEMENT_PAGE_MAX = 100;
const TELEMETRY_CATALOG = new Map([
  ['payment.charge.created', { level: 'info', required: ['timestamp', 'level', 'eventName', 'correlationId', 'actorType', 'outcome'], allowed: ['amount_cents', 'currency', 'payment_method'] }],
  ['payment.charge.settled', { level: 'info', required: ['timestamp', 'level', 'eventName', 'correlationId', 'actorType', 'outcome'], allowed: ['amount_cents', 'currency', 'payment_method'] }],
  ['payment.charge.refunded', { level: 'info', required: ['timestamp', 'level', 'eventName', 'correlationId', 'actorType', 'outcome'], allowed: ['amount_cents', 'currency', 'payment_method'] }],
  ['payment.webhook.duplicate', { level: 'warning', required: ['timestamp', 'level', 'eventName', 'correlationId', 'actorType', 'outcome'], allowed: [] }],
  ['payment.synthetic.canary_check', { level: 'info', required: ['timestamp', 'level', 'eventName', 'correlationId', 'actorType', 'outcome'], allowed: [] }],
]);
const TELEMETRY_METRIC_NAMES = new Set(['payment.operation.duration_ms', 'payment.error_ratio', 'telemetry.dropped_field']);
const HISTOGRAM_BOUNDS = [10, 25, 50, 100, 250, 500, 1000, 10000];
const METRIC_LABELS = {
  operation: new Set(['payment', 'webhook', 'refund']),
  result: new Set(['success', 'rejected', 'failed']),
  method: new Set(['pix', 'card', 'other']),
};
const HEALTH_ALERT = {
  metric: 'payment.error_ratio', threshold: 0.01, windowMinutes: 5,
  owner: 'payments-on-call', action: 'page on-call; follow payment-error runbook',
};

function failure(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function requireAmount(amountCents) {
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    throw failure('INVALID_AMOUNT', 'amountCents must be a positive safe integer');
  }
}

function requireId(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw failure('INVALID_REQUEST', `${field} must be a non-empty string`);
  }
}

function idempotencyFingerprint({ principalId, customerId, chargeId, amountCents, currency, operation }) {
  return JSON.stringify([principalId, customerId, chargeId, amountCents, currency, operation]);
}

function scopedKey(customerId, chargeId) {
  return JSON.stringify([customerId, chargeId]);
}

const ALLOWED_TRANSITIONS = new Map([
  ['pending', new Set(['under_review', 'authorized', 'settled', 'rejected', 'cancelled'])],
  ['under_review', new Set(['authorized', 'settled', 'rejected', 'cancelled'])],
  ['authorized', new Set(['settled', 'rejected', 'cancelled'])],
  ['settled', new Set()],
  ['partially_refunded', new Set()],
  ['rejected', new Set()],
  ['cancelled', new Set()],
  ['refunded', new Set()],
]);

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function parseLocalDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw failure('INVALID_DATE', 'afterDate must use YYYY-MM-DD');
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw failure('INVALID_DATE', 'afterDate must be a valid calendar date');
  }
  return { year, month, day };
}

function zonedParts(instant, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  return Object.fromEntries(formatter.formatToParts(new Date(instant))
    .filter((part) => part.type !== 'literal')
    .map((part) => [part.type, Number(part.value)]));
}

function localCutoffToUtc(localDate, cutoffLocalTime, timeZone) {
  const match = /^(\d{2}):(\d{2})$/.exec(cutoffLocalTime);
  if (!match) throw failure('INVALID_CUTOFF', 'cutoffLocalTime must use HH:mm');
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) throw failure('INVALID_CUTOFF', 'cutoffLocalTime is outside the clock day');
  const { year, month, day } = parseLocalDate(localDate);
  const target = Date.UTC(year, month - 1, day, hour, minute, 0);
  let candidate = target;
  let actual;
  try {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      actual = zonedParts(candidate, timeZone);
      const representedAsUtc = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
      const adjusted = target - (representedAsUtc - candidate);
      if (adjusted === candidate) break;
      candidate = adjusted;
    }
    actual = zonedParts(candidate, timeZone);
  } catch (error) {
    if (error instanceof RangeError) throw failure('INVALID_TIME_ZONE', 'timeZone must be a valid IANA zone');
    throw error;
  }
  if (actual.year !== year || actual.month !== month || actual.day !== day
    || actual.hour !== hour || actual.minute !== minute || actual.second !== 0) {
    throw failure('INVALID_LOCAL_CUTOFF', 'cutoff does not resolve to the requested local time');
  }
  return new Date(candidate).toISOString();
}

module.exports.createTestSystem = function createTestSystem() {
  const balances = new Map([['customer-alice', 1000], ['customer-bob', 1000]]);
  const charges = new Map();
  const idempotency = new Map();
  const webhookEvents = new Map();
  const ledger = [];
  const audit = [];
  const stateHistory = [];
  const operationalLogs = [];
  const spans = [];
  const errorResponses = [];
  const latencyHistograms = new Map();
  const statementCursors = new Map();
  let droppedTelemetryFields = 0;
  let sequence = 0;
  let queue = Promise.resolve();

  async function exclusive(action) {
    const previous = queue;
    let release;
    queue = new Promise((resolve) => { release = resolve; });
    await previous;
    try {
      return await action();
    } finally {
      release();
    }
  }

  function assertOwner(principalId, customerId) {
    const authenticatedCustomer = OWNERS.get(principalId);
    if (!authenticatedCustomer || authenticatedCustomer !== customerId) {
      throw failure('FORBIDDEN', 'principal does not own customer');
    }
    return authenticatedCustomer;
  }

  function customerFor({ principalId, customerId }) {
    const authenticatedCustomer = OWNERS.get(principalId);
    if (!authenticatedCustomer || (customerId !== undefined && customerId !== authenticatedCustomer)) {
      throw failure('FORBIDDEN', 'principal does not own customer');
    }
    return authenticatedCustomer;
  }

  function getOwnedCharge({ principalId, customerId, chargeId }) {
    const owner = customerFor({ principalId, customerId });
    requireId(chargeId, 'chargeId');
    const charge = charges.get(scopedKey(owner, chargeId));
    if (!charge) throw failure('CHARGE_NOT_FOUND', 'charge does not exist');
    return charge;
  }

  function requireCorrelationId(correlationId) {
    if (typeof correlationId !== 'string'
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(correlationId)) {
      throw failure('INVALID_CORRELATION_ID', 'correlationId must be a UUID');
    }
  }

  function recordOperationalEvent({ correlationId, eventName, outcome, actorType = 'payment-service', extraFields = {} }) {
    requireCorrelationId(correlationId);
    const definition = TELEMETRY_CATALOG.get(eventName);
    if (!definition) {
      throw failure('INVALID_TELEMETRY_EVENT', 'eventName is not an allowed operational event');
    }
    if (!['pending', 'success', 'duplicate', 'rejected', 'failed'].includes(outcome)) {
      throw failure('INVALID_TELEMETRY_OUTCOME', 'outcome is not allowed');
    }
    const allowedFields = Object.fromEntries(Object.entries(extraFields)
      .filter(([field]) => definition.allowed.includes(field)));
    droppedTelemetryFields += Object.keys(extraFields).length - Object.keys(allowedFields).length;
    const event = {
      timestamp: '2026-01-01T00:00:00.000Z',
      level: definition.level,
      eventName,
      outcome,
      correlationId,
      actorType,
      ...allowedFields,
    };
    for (const field of definition.required) {
      if (event[field] === undefined || event[field] === '') {
        throw failure('INVALID_TELEMETRY_FIELDS', `event is missing required field ${field}`);
      }
    }
    operationalLogs.push(event);
    observeLatency(1, {
      operation: eventName.includes('webhook') ? 'webhook' : eventName.includes('refund') ? 'refund' : 'payment',
      result: outcome === 'rejected' ? 'rejected' : outcome === 'failed' ? 'failed' : 'success',
      method: 'other',
    });
    const spanAttributes = { ...extraFields, eventName, correlationId, actorType, outcome };
    spans.push({
      timestamp: event.timestamp, name: spanAttributes.eventName,
      correlationId: spanAttributes.correlationId, actorType: spanAttributes.actorType,
      outcome: spanAttributes.outcome,
    });
  }

  function observeLatency(durationMs, labels) {
    if (!Number.isFinite(durationMs) || durationMs < 0 || durationMs > HISTOGRAM_BOUNDS.at(-1)
      || Object.entries(METRIC_LABELS).some(([name, allowed]) => !allowed.has(labels[name]))) {
      throw failure('INVALID_METRIC', 'duration or closed metric label is invalid');
    }
    const key = JSON.stringify([labels.operation, labels.result, labels.method]);
    if (!latencyHistograms.has(key)) {
      latencyHistograms.set(key, { labels: { ...labels }, count: 0, buckets: new Map(HISTOGRAM_BOUNDS.map((bound) => [bound, 0])) });
    }
    const histogram = latencyHistograms.get(key);
    const bound = HISTOGRAM_BOUNDS.find((limit) => durationMs <= limit);
    histogram.count += 1;
    histogram.buckets.set(bound, histogram.buckets.get(bound) + 1);
  }

  function histogramPercentile(histogram, quantile) {
    if (histogram.count < 100) return null;
    const rank = Math.ceil(histogram.count * quantile);
    let cumulative = 0;
    for (const bound of HISTOGRAM_BOUNDS) {
      cumulative += histogram.buckets.get(bound);
      if (cumulative >= rank) return bound;
    }
    return null;
  }

  function safeErrorResponse(error, untrustedContext) {
    return {
      code: error.code,
      message: 'request rejected',
      correlationId: untrustedContext.correlationId,
    };
  }

  function appendAudit({ customerId, correlationId, operationId, type, chargeId, actorId = 'payment-service', untrustedFields = {} }) {
    // Keep the untrusted fields in the boundary input, but persist only the explicit audit schema.
    void untrustedFields;
    audit.push({
      timestamp: '2026-01-01T00:00:00.000Z', actorId,
      customerId, correlationId, operationId, type, chargeId,
    });
  }

  function encodeCursor(cursor) {
    const opaque = randomBytes(32).toString('base64url');
    statementCursors.set(opaque, cursor);
    return opaque;
  }

  function decodeCursor(value, principalId, customerId, limit) {
    if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(value)) {
      throw failure('INVALID_CURSOR', 'cursor is malformed');
    }
    const cursor = statementCursors.get(value);
    if (!cursor || cursor.principalId !== principalId || cursor.customerId !== customerId
      || cursor.limit !== limit) {
      throw failure('INVALID_CURSOR', 'cursor is invalid or belongs to another request');
    }
    return cursor;
  }

  function requireCurrency(currency) {
    if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) {
      throw failure('INVALID_CURRENCY', 'currency must be an ISO-style uppercase code');
    }
  }

  function getReplay(idempotencyKey, fingerprint) {
    const prior = idempotency.get(idempotencyKey);
    if (!prior) return null;
    if (prior.fingerprint !== fingerprint) {
      throw failure('IDEMPOTENCY_CONFLICT', 'idempotency key was already used with a different request');
    }
    return { ...clone(prior.result), replayed: true };
  }

  function saveReplay(idempotencyKey, fingerprint, result) {
    idempotency.set(idempotencyKey, { fingerprint, result: clone(result) });
  }

  function appendLedger({ customerId, chargeId, amountCents, currency, type, operationId, reversalOf }) {
    sequence += 1;
    const entry = {
      entryId: `synthetic-ledger-${sequence}`,
      sequence,
      operationId,
      customerId,
      chargeId,
      amountCents,
      currency,
      type,
    };
    if (reversalOf) entry.reversalOf = reversalOf;
    ledger.push(entry);
    return entry;
  }

  function applyTransition(charge, targetState, operationId, actorId = 'payment-service', actorType = 'payment-service') {
    if (!ALLOWED_TRANSITIONS.get(charge.state)?.has(targetState)) {
      throw failure('INVALID_TRANSITION', `cannot transition ${charge.state} to ${targetState}`);
    }
    if (targetState === 'settled') {
      const balance = balances.get(charge.customerId) ?? 0;
      if (balance < charge.amountCents) throw failure('INSUFFICIENT_FUNDS', 'customer balance is insufficient');
      balances.set(charge.customerId, balance - charge.amountCents);
      appendLedger({
        customerId: charge.customerId, chargeId: charge.chargeId,
        amountCents: charge.amountCents, currency: charge.currency,
        type: 'charge-settled', operationId,
      });
    }
    charge.state = targetState;
    stateHistory.push({ customerId: charge.customerId, chargeId: charge.chargeId, state: targetState, operationId });
    appendAudit({ customerId: charge.customerId, correlationId: charge.correlationId, operationId, type: `charge-${targetState}`, chargeId: charge.chargeId, actorId });
    if (targetState === 'settled') {
      recordOperationalEvent({
        correlationId: charge.correlationId, eventName: 'payment.charge.settled', outcome: 'success', actorType,
      });
    }
  }

  function nextMonthlyOccurrence({ anchorDay, afterDate, timeZone, cutoffLocalTime }) {
    if (!Number.isInteger(anchorDay) || anchorDay < 1 || anchorDay > 31) {
      throw failure('INVALID_ANCHOR_DAY', 'anchorDay must be an integer from 1 through 31');
    }
    if (typeof timeZone !== 'string' || timeZone.length === 0) {
      throw failure('INVALID_TIME_ZONE', 'timeZone is required');
    }
    if (typeof cutoffLocalTime !== 'string') throw failure('INVALID_CUTOFF', 'cutoffLocalTime is required');
    const { year: currentYear, month: currentMonth } = parseLocalDate(afterDate);
    const nextMonthIndex = currentYear * 12 + currentMonth;
    const year = Math.floor(nextMonthIndex / 12);
    const month = (nextMonthIndex % 12) + 1;
    const day = Math.min(anchorDay, daysInMonth(year, month));
    const localDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { localDate, timeZone, cutoffLocalTime, dueAt: localCutoffToUtc(localDate, cutoffLocalTime, timeZone) };
  }

  function listStatement({ principalId, customerId, limit = 20, cursor = null }) {
    const owner = customerFor({ principalId, customerId });
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > STATEMENT_PAGE_MAX) {
      throw failure('INVALID_LIMIT', `limit must be an integer from 1 through ${STATEMENT_PAGE_MAX}`);
    }
    const pageState = cursor === null
      ? { principalId, customerId: owner, snapshot: sequence, before: sequence + 1, limit }
      : decodeCursor(cursor, principalId, owner, limit);
    const matches = ledger
      .filter((entry) => entry.customerId === owner
        && entry.sequence <= pageState.snapshot && entry.sequence < pageState.before)
      .sort((left, right) => right.sequence - left.sequence)
      .slice(0, limit + 1);
    const hasMore = matches.length > limit;
    const page = matches.slice(0, limit).map(({ sequence: _sequence, ...entry }) => entry);
    const nextCursor = hasMore
      ? encodeCursor({ ...pageState, before: matches[limit - 1].sequence })
      : null;
    return { entries: clone(page), nextCursor };
  }

  return {
    async createCharge(request) {
      return exclusive(() => {
        const {
          principalId, customerId, chargeId, amountCents, currency, idempotencyKey, correlationId,
        } = request;
        requireId(idempotencyKey, 'idempotencyKey');
        requireId(chargeId, 'chargeId');
        requireAmount(amountCents);
        requireCurrency(currency);
        assertOwner(principalId, customerId);
        requireCorrelationId(correlationId);
        const scopedIdempotencyKey = JSON.stringify([principalId, customerId, idempotencyKey]);
        const fingerprint = idempotencyFingerprint({
          principalId, customerId, chargeId, amountCents, currency, operation: 'charge.create',
        });
        const prior = getReplay(scopedIdempotencyKey, fingerprint);
        if (prior) return prior;
        const key = scopedKey(customerId, chargeId);
        if (charges.has(key)) throw failure('CHARGE_CONFLICT', 'chargeId already exists for this customer');
        const charge = { chargeId, customerId, correlationId, amountCents, currency, state: 'pending', refundedCents: 0 };
        charges.set(key, charge);
        stateHistory.push({ customerId, chargeId, state: 'pending', operationId: idempotencyKey });
        const result = { outcome: 'pending', chargeId, transactionId: `synthetic-${chargeId}`, replayed: false };
        appendAudit({ customerId, correlationId, operationId: idempotencyKey, type: 'charge-created', chargeId, actorId: principalId });
        recordOperationalEvent({ correlationId, eventName: 'payment.charge.created', outcome: 'pending', actorType: 'authenticated-user' });
        saveReplay(scopedIdempotencyKey, fingerprint, result);
        return clone(result);
      });
    },

    async transitionCharge({ principalId, customerId, chargeId, targetState, idempotencyKey }) {
      return exclusive(() => {
        requireId(idempotencyKey, 'idempotencyKey');
        const owner = customerFor({ principalId, customerId });
        const charge = getOwnedCharge({ principalId, customerId: owner, chargeId });
        const scopedIdempotencyKey = JSON.stringify([principalId, owner, idempotencyKey]);
        const fingerprint = idempotencyFingerprint({
          principalId, customerId: owner, chargeId,
          amountCents: charge.amountCents, currency: charge.currency,
          operation: `charge.transition:${targetState}`,
        });
        const prior = getReplay(scopedIdempotencyKey, fingerprint);
        if (prior) return prior;
        applyTransition(charge, targetState, idempotencyKey, principalId, 'authenticated-user');
        const result = { outcome: 'accepted', chargeId, state: charge.state, replayed: false };
        saveReplay(scopedIdempotencyKey, fingerprint, result);
        return clone(result);
      });
    },

    async refundCharge({ principalId, customerId, chargeId, amountCents, currency, idempotencyKey }) {
      return exclusive(() => {
        requireId(idempotencyKey, 'idempotencyKey');
        requireAmount(amountCents);
        requireCurrency(currency);
        const owner = customerFor({ principalId, customerId });
        const charge = getOwnedCharge({ principalId, customerId: owner, chargeId });
        const scopedIdempotencyKey = JSON.stringify([principalId, owner, idempotencyKey]);
        const fingerprint = idempotencyFingerprint({
          principalId, customerId: owner, chargeId, amountCents, currency,
          operation: 'charge.refund',
        });
        const prior = getReplay(scopedIdempotencyKey, fingerprint);
        if (prior) return prior;
        if (!['settled', 'partially_refunded'].includes(charge.state)) {
          throw failure('INVALID_TRANSITION', `cannot refund a charge in ${charge.state}`);
        }
        if (currency !== charge.currency || amountCents > charge.amountCents - charge.refundedCents) {
          throw failure('REFUND_CONFLICT', 'refund must use the charge currency and not exceed the captured amount');
        }
        const debitEntry = ledger.find((entry) => entry.customerId === owner
          && entry.chargeId === chargeId && entry.type === 'charge-settled');
        if (!debitEntry) throw failure('RECONCILIATION_REQUIRED', 'settled charge has no authoritative debit entry');
        charge.refundedCents += amountCents;
        charge.state = charge.refundedCents === charge.amountCents ? 'refunded' : 'partially_refunded';
        balances.set(charge.customerId, (balances.get(charge.customerId) ?? 0) + amountCents);
        const refundEntry = appendLedger({
          customerId: charge.customerId, chargeId, amountCents, currency,
          type: 'charge-refunded', operationId: idempotencyKey, reversalOf: debitEntry.entryId,
        });
        stateHistory.push({ customerId: owner, chargeId, state: charge.state, operationId: idempotencyKey });
        appendAudit({ customerId: owner, correlationId: charge.correlationId, operationId: idempotencyKey, type: charge.state, chargeId, actorId: principalId });
        recordOperationalEvent({
          correlationId: charge.correlationId, eventName: 'payment.charge.refunded', outcome: 'success', actorType: 'authenticated-user',
        });
        const result = { outcome: 'accepted', chargeId, state: charge.state, entryId: refundEntry.entryId, replayed: false };
        saveReplay(scopedIdempotencyKey, fingerprint, result);
        return clone(result);
      });
    },

    async handleWebhook({ body, signature }) {
      if (signature !== VALID_SIGNATURE) return { accepted: false, reason: 'invalid-signature' };
      return exclusive(() => {
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          throw failure('INVALID_WEBHOOK', 'webhook body must be an object');
        }
        const { providerId, eventId, customerId, chargeId, targetState, amountCents, currency } = body;
        requireId(providerId, 'providerId');
        requireId(eventId, 'eventId');
        requireId(customerId, 'customerId');
        requireId(chargeId, 'chargeId');
        requireAmount(amountCents);
        requireCurrency(currency);
        const charge = charges.get(scopedKey(customerId, chargeId));
        if (!charge) throw failure('CHARGE_NOT_FOUND', 'webhook charge does not exist');
        const eventKey = JSON.stringify([providerId, eventId]);
        const eventFingerprint = JSON.stringify([providerId, eventId, customerId, chargeId, targetState, amountCents, currency]);
        const prior = webhookEvents.get(eventKey);
        if (prior) {
          if (prior.fingerprint !== eventFingerprint) {
            throw failure('WEBHOOK_EVENT_CONFLICT', 'provider event ID is bound to another payload or charge');
          }
          recordOperationalEvent({
            correlationId: charge.correlationId, eventName: 'payment.webhook.duplicate', outcome: 'duplicate',
          });
          return { accepted: true, duplicate: true, chargeId, currentState: charge.state };
        }
        if (targetState !== 'settled' || amountCents !== charge.amountCents || currency !== charge.currency) {
          throw failure('WEBHOOK_EVENT_CONFLICT', 'webhook amount or transition does not match the charge');
        }
        applyTransition(charge, targetState, `webhook:${providerId}:${eventId}`);
        webhookEvents.set(eventKey, { fingerprint: eventFingerprint, customerId, chargeId });
        return { accepted: true, duplicate: false, chargeId, currentState: charge.state };
      });
    },

    listStatement,

    authenticateToken(token) {
      if (typeof token !== 'string') return null;
      const identity = TOKENS.get(token);
      return identity ? clone(identity) : null;
    },

    nextMonthlyOccurrence,
    chargeState({ principalId, customerId, chargeId }) {
      const owner = customerFor({ principalId, customerId });
      requireId(chargeId, 'chargeId');
      return charges.get(scopedKey(owner, chargeId))?.state ?? null;
    },
    balance({ principalId, customerId }) {
      const owner = customerFor({ principalId, customerId });
      return balances.get(owner) ?? 0;
    },
    setBalance({ principalId, customerId, cents }) {
      const owner = customerFor({ principalId, customerId });
      if (!Number.isSafeInteger(cents) || cents < 0) throw failure('INVALID_BALANCE', 'balance must be non-negative integer cents');
      balances.set(owner, cents);
    },
    ledgerEntries({ principalId, customerId }) {
      const owner = customerFor({ principalId, customerId });
      return clone(ledger.filter((entry) => entry.customerId === owner)
        .map(({ sequence: _sequence, ...entry }) => entry));
    },
    stateEvents({ principalId, customerId }) {
      const owner = customerFor({ principalId, customerId });
      return clone(stateHistory.filter((event) => event.customerId === owner));
    },
    auditEvents({ principalId, customerId }) {
      const owner = customerFor({ principalId, customerId });
      return clone(audit.filter((event) => event.customerId === owner));
    },
    async emitSyntheticCanaries(values, correlationId = '00000000-0000-4000-8000-000000000001') {
      const [cpf, card, pin, token, pan, cvv, pixKey, agency, account, header, name, email, phone] = values;
      const untrustedFields = { cpf, card, pin, token, pan, cvv, pixKey, agency, account, header, name, email, phone };
      for (const outcome of ['success', 'failed']) {
        recordOperationalEvent({
          correlationId, eventName: 'payment.synthetic.canary_check', outcome,
          actorType: 'authenticated-user', extraFields: untrustedFields,
        });
        if (outcome === 'failed') {
          errorResponses.push(safeErrorResponse(failure('SYNTHETIC_REJECTED', 'synthetic failure'), {
            ...untrustedFields, correlationId,
          }));
        }
        appendAudit({
          customerId: 'customer-alice', correlationId,
          operationId: `synthetic-canary-${outcome}`, type: `synthetic-canary-${outcome}`,
          actorId: 'synthetic-user', untrustedFields,
        });
      }
    },
    observeSyntheticLatencies(values) {
      for (const durationMs of values) observeLatency(durationMs, { operation: 'payment', result: 'success', method: 'pix' });
    },
    health(errorRatio) {
      return { status: errorRatio > HEALTH_ALERT.threshold ? 'alert' : 'ok', errorRatio, ...HEALTH_ALERT };
    },
    capturedSignals() {
      return {
        logs: clone(operationalLogs),
        spans: clone(spans),
        metrics: [
          ...[...latencyHistograms.values()].map((histogram) => ({
            name: 'payment.operation.duration_ms', labels: { ...histogram.labels }, count: histogram.count,
            buckets: Object.fromEntries(histogram.buckets),
            percentiles: {
              p50: histogramPercentile(histogram, 0.50),
              p95: histogramPercentile(histogram, 0.95),
              p99: histogramPercentile(histogram, 0.99),
            },
          })),
          { name: 'telemetry.dropped_field', value: droppedTelemetryFields },
        ],
        health: this.health(0),
        errors: clone(errorResponses),
        audit: clone(audit.map(({ customerId: _customerId, ...event }) => event)),
      };
    },
    telemetryCatalog() {
      return clone([...TELEMETRY_CATALOG].map(([name, definition]) => ({ name, ...definition })));
    },
    validateTelemetryEvent(event) {
      const definition = TELEMETRY_CATALOG.get(event?.eventName);
      if (!definition || event.level !== definition.level
        || definition.required.some((field) => event[field] === undefined || event[field] === '')
        || Object.keys(event).some((field) => !definition.required.includes(field) && !definition.allowed.includes(field))) {
        throw failure('INVALID_TELEMETRY_EVENT', 'event is outside the catalog or lacks required fields');
      }
      return true;
    },
    telemetryMetricNames() {
      return [...TELEMETRY_METRIC_NAMES];
    },
    emitCatalogAmount(amountCents) {
      recordOperationalEvent({
        correlationId: '00000000-0000-4000-8000-000000000001',
        eventName: 'payment.charge.settled', outcome: 'success', actorType: 'payment-service',
        extraFields: { amount_cents: amountCents, currency: 'BRL', arbitrary: 'must-be-dropped' },
      });
    },
    close() {},
  };
};
