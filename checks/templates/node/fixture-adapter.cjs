'use strict';

// Synthetic wiring fixture for the contract template. This in-memory example
// demonstrates the adapter shape; it is not a production payment implementation.
const OWNERS = new Map([
  ['user-alice', 'customer-alice'],
  ['user-bob', 'customer-bob'],
]);
const TOKENS = new Map([['synthetic-token-alice', { principalId: 'user-alice' }]]);
const VALID_SIGNATURE = 'synthetic-valid-signature';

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
    if (OWNERS.get(principalId) !== customerId) throw failure('FORBIDDEN', 'principal does not own customer');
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

  function applyTransition(charge, targetState, operationId) {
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
    stateHistory.push({ chargeId: charge.chargeId, state: targetState, operationId });
    audit.push({ operationId, type: `charge-${targetState}`, chargeId: charge.chargeId });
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

  return {
    async createCharge(request) {
      return exclusive(() => {
        const {
          principalId, customerId, chargeId, amountCents, currency, idempotencyKey,
        } = request;
        requireId(idempotencyKey, 'idempotencyKey');
        requireId(chargeId, 'chargeId');
        requireAmount(amountCents);
        requireCurrency(currency);
        assertOwner(principalId, customerId);
        const fingerprint = idempotencyFingerprint({
          principalId, customerId, chargeId, amountCents, currency, operation: 'charge.create',
        });
        const prior = getReplay(idempotencyKey, fingerprint);
        if (prior) return prior;
        if (charges.has(chargeId)) throw failure('CHARGE_CONFLICT', 'chargeId already exists');
        const charge = { chargeId, customerId, amountCents, currency, state: 'pending', refundedCents: 0 };
        charges.set(chargeId, charge);
        stateHistory.push({ chargeId, state: 'pending', operationId: idempotencyKey });
        const result = { outcome: 'pending', chargeId, transactionId: `synthetic-${chargeId}`, replayed: false };
        audit.push({ operationId: idempotencyKey, type: 'charge-created', chargeId });
        saveReplay(idempotencyKey, fingerprint, result);
        return clone(result);
      });
    },

    async transitionCharge({ principalId, chargeId, targetState, idempotencyKey }) {
      return exclusive(() => {
        requireId(idempotencyKey, 'idempotencyKey');
        requireId(chargeId, 'chargeId');
        const charge = charges.get(chargeId);
        if (!charge) throw failure('CHARGE_NOT_FOUND', 'charge does not exist');
        assertOwner(principalId, charge.customerId);
        const fingerprint = idempotencyFingerprint({
          principalId, customerId: charge.customerId, chargeId,
          amountCents: charge.amountCents, currency: charge.currency,
          operation: `charge.transition:${targetState}`,
        });
        const prior = getReplay(idempotencyKey, fingerprint);
        if (prior) return prior;
        applyTransition(charge, targetState, idempotencyKey);
        const result = { outcome: 'accepted', chargeId, state: charge.state, replayed: false };
        saveReplay(idempotencyKey, fingerprint, result);
        return clone(result);
      });
    },

    async refundCharge({ principalId, chargeId, amountCents, currency, idempotencyKey }) {
      return exclusive(() => {
        requireId(idempotencyKey, 'idempotencyKey');
        requireId(chargeId, 'chargeId');
        requireAmount(amountCents);
        requireCurrency(currency);
        const charge = charges.get(chargeId);
        if (!charge) throw failure('CHARGE_NOT_FOUND', 'charge does not exist');
        assertOwner(principalId, charge.customerId);
        const fingerprint = idempotencyFingerprint({
          principalId, customerId: charge.customerId, chargeId, amountCents, currency,
          operation: 'charge.refund',
        });
        const prior = getReplay(idempotencyKey, fingerprint);
        if (prior) return prior;
        if (!['settled', 'partially_refunded'].includes(charge.state)) {
          throw failure('INVALID_TRANSITION', `cannot refund a charge in ${charge.state}`);
        }
        if (currency !== charge.currency || amountCents > charge.amountCents - charge.refundedCents) {
          throw failure('REFUND_CONFLICT', 'refund must use the charge currency and not exceed the captured amount');
        }
        const debitEntry = ledger.find((entry) => entry.chargeId === chargeId && entry.type === 'charge-settled');
        if (!debitEntry) throw failure('RECONCILIATION_REQUIRED', 'settled charge has no authoritative debit entry');
        charge.refundedCents += amountCents;
        charge.state = charge.refundedCents === charge.amountCents ? 'refunded' : 'partially_refunded';
        balances.set(charge.customerId, (balances.get(charge.customerId) ?? 0) + amountCents);
        const refundEntry = appendLedger({
          customerId: charge.customerId, chargeId, amountCents, currency,
          type: 'charge-refunded', operationId: idempotencyKey, reversalOf: debitEntry.entryId,
        });
        stateHistory.push({ chargeId, state: charge.state, operationId: idempotencyKey });
        audit.push({ operationId: idempotencyKey, type: charge.state, chargeId });
        const result = { outcome: 'accepted', chargeId, state: charge.state, entryId: refundEntry.entryId, replayed: false };
        saveReplay(idempotencyKey, fingerprint, result);
        return clone(result);
      });
    },

    async handleWebhook({ body, signature }) {
      if (signature !== VALID_SIGNATURE) return { accepted: false, reason: 'invalid-signature' };
      return exclusive(() => {
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          throw failure('INVALID_WEBHOOK', 'webhook body must be an object');
        }
        const { providerId, eventId, chargeId, targetState, amountCents, currency } = body;
        requireId(providerId, 'providerId');
        requireId(eventId, 'eventId');
        requireId(chargeId, 'chargeId');
        requireAmount(amountCents);
        requireCurrency(currency);
        const eventFingerprint = JSON.stringify([providerId, eventId, chargeId, targetState, amountCents, currency]);
        const prior = webhookEvents.get(eventId);
        if (prior) {
          if (prior.fingerprint !== eventFingerprint) {
            throw failure('WEBHOOK_EVENT_CONFLICT', 'provider event ID is bound to another payload or charge');
          }
          return { accepted: true, duplicate: true, chargeId, currentState: charges.get(chargeId)?.state };
        }
        const charge = charges.get(chargeId);
        if (!charge) throw failure('CHARGE_NOT_FOUND', 'webhook charge does not exist');
        if (targetState !== 'settled' || amountCents !== charge.amountCents || currency !== charge.currency) {
          throw failure('WEBHOOK_EVENT_CONFLICT', 'webhook amount or transition does not match the charge');
        }
        applyTransition(charge, targetState, `webhook:${providerId}:${eventId}`);
        webhookEvents.set(eventId, { fingerprint: eventFingerprint, chargeId });
        return { accepted: true, duplicate: false, chargeId, currentState: charge.state };
      });
    },

    authenticateToken(token) {
      if (typeof token !== 'string') return null;
      const identity = TOKENS.get(token);
      return identity ? clone(identity) : null;
    },

    nextMonthlyOccurrence,
    chargeState(chargeId) { return charges.get(chargeId)?.state ?? null; },
    balance(customerId) { return balances.get(customerId) ?? 0; },
    setBalance(customerId, cents) {
      if (!Number.isSafeInteger(cents) || cents < 0) throw failure('INVALID_BALANCE', 'balance must be non-negative integer cents');
      balances.set(customerId, cents);
    },
    ledgerEntries() { return clone(ledger); },
    stateEvents() { return clone(stateHistory); },
    auditEvents() { return clone(audit); },
    async emitSyntheticCanaries() { audit.push({ type: 'synthetic-canary-redacted' }); },
    capturedSignals() { return { audit: clone(audit) }; },
    close() {},
  };
};
