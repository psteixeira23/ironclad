# Database

Assume PostgreSQL unless the project states otherwise.

## Schema design

- Normalization by default. Denormalization is allowed only with a stated
  reason (a specific, observed performance need), not as a default
  convenience.
- Primary keys, foreign keys, and constraints (`NOT NULL`, `UNIQUE`,
  `CHECK`) are enforced at the database level, not only in application
  code. Application-level validation can duplicate a constraint for a
  better error message, but the database is the last line of defense.

## Indexing and query performance

- Indexes, including composite indexes, are added based on actual
  observed access patterns, not speculative optimization. An index has a
  write-time cost; do not add one "just in case."
- Use `EXPLAIN` and `EXPLAIN ANALYZE` to verify a query's actual plan
  before assuming an index or a rewrite improved anything. Do not guess.
- Select columns explicitly. `SELECT *` requires a stated reason, for
  example an ORM model that genuinely needs every column for the object
  it hydrates.
- Paginate or batch any query that could return an unbounded result set.
  An endpoint or job that runs `SELECT * FROM table` with no limit will
  eventually be handed a table too large for that to work.

## N+1 queries

A loop that issues one query per iteration where a single batched or
joined query would do is a defect, not an acceptable trade-off for
readability.

```python
# N+1: one query per order to fetch its customer
for order in orders:
    customer = session.query(Customer).get(order.customer_id)

# Fixed: single batched query
customer_ids = [o.customer_id for o in orders]
customers = session.query(Customer).filter(Customer.id.in_(customer_ids)).all()
```

## Preventing duplicate records under concurrency

Two concurrent requests can both pass a "does this exist yet" check before either one has written anything, and both proceed to insert. This is the insert shape of the check-then-act race described in `concurrency.md`, and the database is where it is actually closed, not the application layer, an application-level check can never be atomic against another process doing the same check at the same time. For the read-modify-write shape, where two requests both update a row that already exists, see `concurrency.md`.

- Enforce the real constraint in the schema: a `UNIQUE` constraint (or a unique index, including a partial or composite one when uniqueness only applies under certain conditions) on whatever combination of columns must not repeat. This is the only way concurrent inserts have somewhere authoritative to conflict.
- Prefer an atomic upsert over "check, then insert." In Postgres, `INSERT ... ON CONFLICT (columns) DO NOTHING` (or `DO UPDATE` when the second attempt should update instead of being silently dropped) resolves the race in the database itself, in a single statement, instead of a read followed by a write with a gap in between.

  ```python
  # Race-prone: check then act, two concurrent calls can both pass the check
  existing = session.query(Payment).filter_by(idempotency_key=key).first()
  if not existing:
      session.add(Payment(idempotency_key=key, ...))

  # Race-free: the constraint and the database resolve it atomically
  stmt = insert(payments).values(idempotency_key=key, ...)
  stmt = stmt.on_conflict_do_nothing(index_elements=["idempotency_key"])
  session.execute(stmt)
  ```

- When the operation is triggered by an external event that might be delivered more than once (a retried request, a webhook, a message redelivered by a queue), require an idempotency key as part of the unique constraint, not an incidental column. The key identifies the operation being attempted, not the row's own generated ID.
- A `SERIALIZABLE` (or, where the workload allows it, `REPEATABLE READ`) transaction isolation level is the right tool when a unique constraint alone cannot express the invariant, for example when the rule spans more than one row or table. This costs throughput; reach for it when the constraint-based approach genuinely cannot express the rule, not as a default.
- This is worth the same kind of test as the Row Level Security section below: fire the operation concurrently against a real database and assert exactly one record was written, not a unit test against a mock that cannot race against itself.

## Migrations

- Migrations must be reversible where practical. Prefer a
  rename-and-transition-period pattern (add the new column, backfill,
  switch reads, then drop the old column in a later migration) over an
  immediate destructive `DROP COLUMN` in production.
- Any destructive migration (dropping a column, dropping a table,
  irreversibly transforming data) requires the confirmation protocol in
  `ai-usage-policy.md` before it is written, not only before it is run.

## Connection pooling

Connection pooling changes the rules for anything that depends on
connection-scoped state, because a pooled connection is reused across
different requests, and potentially different users, over its lifetime.
See the Row Level Security section below for the concrete failure mode
this causes.

## Row Level Security (Postgres)

Use RLS only when the threat model and multi-tenant data model justify it. It
adds enforcement; it does not replace server-side authentication/authorization,
ownership checks, or parameterized queries. Apply correct policies to intended
tables and paths; `USING (true)` is not isolation.
- The application's database role must not have the `BYPASSRLS`
  attribute, and must not be the table owner. Table owners bypass RLS by
  default regardless of that attribute, independent of any grant. Verify
  with `\du` in `psql`: the application role should show no `Bypass RLS`.
- Connection pooling (SQLAlchemy's default `QueuePool`, or any equivalent
  pool in another language or framework) reuses physical connections
  across different users' requests. Setting a user-context session
  variable with a plain `SET` persists on that connection until something
  resets it, which can leak one user's row-scoping context into a
  different user's request once the connection is handed back to the
  pool and reused.
- Set the tenant context with `SET LOCAL` in the same request transaction;
  it reverts at commit/rollback and reduces accidental pool leakage. Apply it
  at the transaction boundary. Test tenant changes, pooled reuse, commit,
  rollback, missing context, and attempted context changes.
- RLS policies read that value back with
  `current_setting('app.current_user_id')::uuid` (or the matching type)
  to scope rows to the current user.
- A custom GUC writable by the application role is not trusted identity.
  `SET LOCAL` does not resist SQL injection or a compromised role; arbitrary
  SQL under that role may select another tenant. If RLS must resist those
  threats, use separately verified context the application role cannot forge.
- Test isolation through the real app and pool, including context-switch
  attempts. State whether the role can change the GUC; a freely writable GUC
  is not protection from arbitrary SQL. Mocks cannot prove pooled behavior.

Related: `architecture.md`, `backend.md`, `security.md`, `concurrency.md`, `review-checklist.md`.
