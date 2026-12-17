'use strict';

// Synthetic wiring fixture for the contract template. This in-memory example
// demonstrates the adapter shape; it is not a production payment implementation.
module.exports.createTestSystem = function createTestSystem() {
  const balances = new Map([['account-alice', 1000]]);
  const resultsByKey = new Map();
  const transactions = [];
  const audit = [];

  return {
    async debit(request) {
      if (resultsByKey.has(request.idempotencyKey)) return resultsByKey.get(request.idempotencyKey);
      if (request.principalId !== 'user-alice'
        || request.accountId !== 'account-alice'
        || !Number.isSafeInteger(request.amountCents)
        || request.amountCents <= 0
        || request.amountCents > (balances.get(request.accountId) ?? 0)) {
        return { outcome: 'rejected', transactionId: 'synthetic-rejected' };
      }
      balances.set(request.accountId, balances.get(request.accountId) - request.amountCents);
      const result = { outcome: 'settled', transactionId: `synthetic-${request.idempotencyKey}` };
      resultsByKey.set(request.idempotencyKey, result);
      transactions.push(result);
      audit.push({ operationId: request.idempotencyKey, type: 'debit-settled' });
      return result;
    },
    balance(accountId) { return balances.get(accountId) ?? 0; },
    setBalance(accountId, cents) { balances.set(accountId, cents); },
    auditEvents() { return audit; },
    transactions() { return transactions; },
    async handleWebhook() { return { accepted: false }; },
    async emitSyntheticCanaries() { audit.push({ type: 'synthetic-canary-redacted' }); },
    capturedSignals() { return { audit }; },
    close() {},
  };
};
