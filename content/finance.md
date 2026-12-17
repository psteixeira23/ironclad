# Financial domain

Apply when code moves, records, authorizes, settles, refunds, or reconciles money, or changes a financial limit or transaction state. This is design guidance, not a certification of compliance with any law, scheme, or standard. Use `payment-rails.md` for Pix and card-specific controls. Keep the financial invariants deterministic and testable; do not duplicate the general concurrency, persistence, API, privacy, or security rules linked below.

## Money and time

- Represent money as integer minor units or an exact decimal type, always paired with an explicit currency. Never use binary floating-point for amounts, rates, balances, or fees; its representation can make equality and rounding depend on the operation order.
- At request boundaries, reject values that are not already safe integer minor units; never silently coerce strings, floats, or objects. State the sign per operation; a charge or refund amount is positive and the operation determines debit versus credit.
- Specify the rounding mode and the exact boundary where rounding occurs. Keep arithmetic in deterministic code or the database, never ask a model to calculate a balance, fee, proration, or total.
- Distinguish an instant from a civil date. Name the business time zone and cutoff, calendar for business days, and whether a date means authorization, booking, or settlement; UTC alone does not define a business day.
- Inject the clock into rules that depend on time. Keep recurring dates day-anchored to the original day; clamp only that occurrence (31 Jan → 28/29 Feb), then restore the anchor (31 Mar). Resolve the due instant from the named IANA zone and local cutoff; never advance from the clamped date.

## Ledger and transaction state

- Treat a posted ledger entry as immutable and append-only. Correct it with a linked reversal or compensating entry, never by editing or deleting the original.
- Derive balances from entries or reconcile any materialized balance against them. State conservation rules explicitly and test them; a debit must not increase the balance. Use property-based tests for arithmetic invariants and real concurrent tests for shared-state races.
- Use an explicit state table; invalid transitions return a conflict and atomically leave state, balance, and ledger unchanged. Keep pending and under-review distinct; never collapse the lifecycle into `paid`.

  | Current state | Allowed next state |
  |---|---|
  | `pending` | `under_review`, `authorized`, `settled`, `rejected`, `cancelled` |
  | `under_review` | `authorized`, `settled`, `rejected`, `cancelled` |
  | `authorized` | `settled`, `rejected`, `cancelled` |
  | `settled` | `partially_refunded`, `refunded` (through a refund operation only) |
  | `partially_refunded` | `partially_refunded`, `refunded` (through a refund operation only) |
  | `rejected`, `cancelled`, `refunded` | terminal |

- Scope an idempotency key to the authenticated principal and bind its stored request fingerprint to customer, charge, currency, amount, and operation. An identical retry returns the recorded result; any changed field is a conflict with no side effect. Enforce uniqueness in durable storage.
- Scope charge, balance, refund, statement, and idempotency access to the server-authenticated customer. Cursors are opaque, tenant-bound snapshots; require an integer limit within a fixed cap and include refund reversals.
- Authenticate webhooks before processing; deduplicate by provider event ID and persist its charge association and payload fingerprint. A replay after refund is a duplicate and must leave the refunded state and ledger unchanged; a reused event ID for another charge conflicts.
- Do not report success before authoritative confirmation. A timeout is unknown, not failure: reconcile against the provider or ledger before retrying, using the same key for the same logical operation.
- Coordinate database writes with external effects through an outbox or equivalent durable handoff. Make consumers idempotent and define a compensating action where an external effect cannot join the local transaction.

## Authorization, limits, and key material

- Make the design state who may initiate, approve, reverse, and reconcile each operation. Derive identity and ownership from authenticated server context, not a caller-controlled account or user identifier; apply the IDOR and access-control guidance in `backend.md`.
- Ask explicitly whether amount, velocity, recipient, or risk limits apply and what step-up authentication or MFA is required to change them. Enforce authorization and limits at the server-side operation boundary.
- Keep payment credentials and cryptographic keys in an appropriate secret or key-management service (KMS/HSM where the threat model warrants it). Separate environments, apply least privilege and rotation, and never place credentials in source, logs, traces, or error payloads.
- Minimize cardholder and personal data at every boundary. Prefer processor tokens over PAN; never persist sensitive authentication data such as CVV after authorization. Keep national IDs, Pix keys, account details, and secrets out of telemetry. Apply `security.md` and `lgpd.md` for the full storage, access, and retention rules.

## Audit, telemetry, and proof

- Record financial audit events separately from operational telemetry. Audit records identify the actor, action, resource, result, timestamp, and correlation reference without copying sensitive values; make the audit trail append-only and durable according to the operation's requirements.
- Define what happens when audit persistence fails for each critical flow. Do not silently drop evidence or claim the operation succeeded when a required audit record was not secured.
- Instrument outcomes through the financial telemetry contract in `telemetry.md`; ordinary logs and sampled traces are not an audit trail.
- Test boundary amounts, rounding, month-end and cutoff behavior, invalid state transitions, duplicate delivery, unknown outcomes, reversal instead of deletion, authorization, and concurrent debits. Assert invariants and final state, not only that a handler returned successfully.
- Before readiness, record outputs for real concurrency, refund replay, changed-payload idempotency, Jan 31 recurrence, pagination/cursor validation, and tenant isolation. Without real adapter tests, report incomplete; this memory fixture proves only the contract.

Related: `payment-rails.md`, `telemetry.md`, `concurrency.md`, `database.md`, `resilience.md`, `backend.md`, `security.md`, `lgpd.md`, `testing.md`.
