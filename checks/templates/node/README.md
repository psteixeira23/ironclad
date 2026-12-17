# Node financial test template

Copy `financial-contract.test.cjs` into the service repository and implement a
small adapter module that exposes:

- `createTestSystem()` returning `debit({ principalId, accountId, amountCents,
  idempotencyKey })`, `balance(accountId)`, `setBalance(accountId, cents)`,
  `auditEvents()`, `transactions()`, `handleWebhook({ body, signature })`,
  `emitSyntheticCanaries(values)`, `capturedSignals()`, and optional async `close()`.
- Debit results with `{ outcome: 'settled' | 'rejected' | 'pending', transactionId }`.
- Audit events with an `operationId` for one logical operation.
- `capturedSignals()` returning the full synthetic test capture of logs, spans,
  metric attributes, audit, and surfaced errors. Never use real financial or
  personal data in this test.

Run it in CI using the project's native Node version and test runner:

```sh
IRONCLAD_FINANCE_TEST_ADAPTER=./test/ironclad-finance-adapter.cjs \
  node --test checks/financial-contract.test.cjs
```

`fixture-adapter.cjs` demonstrates the contract and keeps the template runnable in
the Ironclad repository; its in-memory behavior is not evidence about a production
application. Adapt the adapter at the system boundary: use the real transaction repository with
test data and a provider fake, rather than replacing the code under test with a
second mock. Add provider-specific signature and retry cases. These tests are a
starting contract; a passing in-memory test does not prove correctness of a
production database or external provider integration.
