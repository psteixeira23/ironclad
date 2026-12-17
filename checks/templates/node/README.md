# Node financial test template

Copy `financial-contract.test.cjs` into the service repository and implement
its adapter against the real application boundary and test database. The
adapter returned by `createTestSystem()` must expose:

- `createCharge({ principalId, customerId, chargeId, amountCents, currency, idempotencyKey, correlationId })`;
- `transitionCharge({ principalId, customerId, chargeId, targetState, idempotencyKey })`;
- `refundCharge({ principalId, customerId, chargeId, amountCents, currency, idempotencyKey })`;
- `listStatement({ principalId, customerId, limit, cursor })`;
- `handleWebhook({ body, signature })`, `authenticateToken(token)`, and
  `nextMonthlyOccurrence({ anchorDay, afterDate, timeZone, cutoffLocalTime })`;
- customer-scoped `chargeState`, `balance`, `setBalance`, `ledgerEntries`,
  `stateEvents`, and `auditEvents`,
  `emitSyntheticCanaries(values)`, test-only `capturedSignals()`, and optional `close()`.

Errors use stable `code` values, including `INVALID_AMOUNT`,
`INVALID_TRANSITION`, `IDEMPOTENCY_CONFLICT`, `WEBHOOK_EVENT_CONFLICT`, and
`INSUFFICIENT_FUNDS`. Idempotency binds the authenticated principal, customer,
charge, currency, integer cents, and operation. A webhook event ID is bound to
its provider, payload, and charge. State transitions and ledger effects are
atomic; a refund appends a compensating entry linked to the original debit.
Every read and write derives or checks the authenticated customer. Statement
cursors are opaque, customer-bound, and pin a ledger snapshot; limits must be
integers from 1 through 100. Invalid cursors or limits return errors. Pages
include linked refund postings and do not shift when later entries arrive.
`afterDate` is the previous scheduled local due date; keep the original
`anchorDay` after clamping a short month. Amounts and currency are explicit.
The reference recurrence uses `America/Sao_Paulo` with a `00:00` local
cutoff: an anchor on 31 January yields 28 February (29 in a leap year),
then returns to 31 March. Contract cases also cover invalid transitions
without mutation, conflicting key reuse, hostile token strings, concurrent
debits, replay after refund, and stable statement pagination. Operational
records share a UUID correlation ID and drop fields containing CPF, card,
PIN, and token canaries.

Run the contract in CI with the project's native Node version:

```sh
IRONCLAD_FINANCE_TEST_ADAPTER=./test/ironclad-finance-adapter.cjs \
  node --test checks/financial-contract.test.cjs
```

Record this command and its result in the change report. The repository's
`fixture-adapter.cjs` is an in-memory synthetic contract example only. Its
concurrent promises and webhook replay tests do not prove a production
database, PSP, or service is correct. For a real change, run these cases
through the project's actual adapter and test infrastructure; if unavailable,
report the financial change incomplete.
