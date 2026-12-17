# Concurrency

Concurrency defects pass sequential tests and fail under simultaneous
requests. Find the shared invariant, then close each check-then-act race at
the storage boundary.

## Race shapes

- **Insert race:** two requests see no row and both insert. Enforce a real
  `UNIQUE` constraint and use an atomic upsert; an application check cannot
  serialize separate processes. See `database.md`.
- **Lost update:** two requests read the same value and both write a result
  based on it. A transaction alone gives atomic commit, not mutual exclusion;
  default isolation may still allow both reads.

## Closing a lost update

Prefer an atomic conditional write when it expresses the invariant:

```sql
UPDATE account SET balance = balance - :amount
 WHERE id = :id AND balance >= :amount;
```

Zero affected rows is a business failure, never success. Otherwise lock the
rows with `SELECT ... FOR UPDATE` inside the transaction, or use a version
column and handle a failed compare-and-swap with a safe retry. Pessimistic
locks serialize and can deadlock; optimistic retries cost less under rare
conflict. Use serializable isolation only when a constraint or conditional
write cannot express the invariant.

## Concurrency is not reprocessing

A lock prevents a simultaneous race; it does not prevent a retry or a
redelivered message from repeating the same logical operation later. Use a
durable idempotency key and a unique constraint for reprocessing. A key must
bind the operation's principal, resource, amount, and operation type; same
key with changed payload is a conflict. Test simultaneous calls and replay
separately.

## Testing

- Run operations concurrently against the project's real shared-state
  infrastructure. Assert the final invariant (one debit, no negative
  balance, conserved ledger), not a call sequence.
- Run a separate replay test for the same logical operation. For financial
  changes, record both test commands and result output before calling the
  work ready. A memory-only fixture is contract coverage, not a database race
  proof; if real tests cannot run, report incomplete.
- A green race test means only that its interleaving did not reproduce the
  bug. Prefer a design that makes the race impossible. Use a native harness
  where available: jcstress (JVM), Go's race detector, or ThreadSanitizer
  (C/C++).

Related: `database.md`, `backend.md`, `testing.md`, `resilience.md`,
`review-checklist.md`.
