# Planning and Alignment

For schema or dependency changes, architecture decisions, significant
restructuring, major runtime upgrades, or genuinely ambiguous requirements,
align before coding. Skip routine, clear, low-risk fixes.

## Resolve and plan

Ask only what changes implementation. Confirm acceptance, boundary/data
shape, important edge cases, and non-goals. Then state the files, approach,
trade-off, verification, and scope; wait for explicit approval before edits.

## Financial spec-lite

Before changing money movement, balances, limits, fees, Pix/payments,
financial authorization, or financial data, get approval for this one-screen spec. Reuse
a current approved project spec if it covers the relevant invariant,
idempotency/retry, authorization, reconciliation/reversal, and recovery; record
its path and content hash. Resolve missing material fields before editing.

```text
Invariant:
Idempotency key; retry/timeout:
Authorized caller (server-derived identity):
Reconciliation; reversal:
Rollback/recovery:
```

Keep fields concrete. Mark unknowns and leave behavior unchanged until they
are resolved. Reuse an existing spec; do not duplicate it.

## After approval

Build and verify the smallest increment before continuing. If the plan is
wrong, stop and realign. Before reporting done, apply `before-reporting.md`.

Related: `ai-usage-policy.md`, `testing.md`, `architecture.md`,
`task-routing.md`.
