# Financial domain

Apply when code moves, records, authorizes, settles, refunds, or reconciles money, or changes a financial limit or transaction state. This is design guidance, not a certification of compliance with any law, scheme, or standard. Use `payment-rails.md` for Pix and card-specific controls. Keep the financial invariants deterministic and testable; do not duplicate the general concurrency, persistence, API, privacy, or security rules linked below.

## Money and time

- Represent money as integer minor units or an exact decimal type, always paired with an explicit currency. Never use binary floating-point for amounts, rates, balances, or fees; its representation can make equality and rounding depend on the operation order.
- Specify the rounding mode and the exact boundary where rounding occurs. Keep arithmetic in deterministic code or the database, never ask a model to calculate a balance, fee, proration, or total.
- Distinguish an instant from a civil date. Name the business time zone and cutoff, calendar for business days, and whether a date means authorization, booking, or settlement; UTC alone does not define a business day.
- Inject the clock into rules that depend on time. Keep recurring dates day-anchored to their original day and clamp to the final day of shorter months, so a January 31 schedule does not drift into March.

## Ledger and transaction state

- Treat a posted ledger entry as immutable and append-only. Correct it with a linked reversal or compensating entry, never by editing or deleting the original.
- Derive balances from entries or reconcile any materialized balance against them. State conservation rules explicitly and test them; a debit must not increase the balance. Use property-based tests for arithmetic invariants and real concurrent tests for shared-state races.
- Model transaction state as named states and permitted transitions. Reject transitions outside the table, represent pending and under-review outcomes explicitly, and do not collapse the lifecycle into a boolean such as `paid`.
- Do not report success before authoritative confirmation. A timeout is an unknown outcome, not proof of failure: query the provider or ledger before retrying, and reuse the same idempotency key for the same logical operation.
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

Related: `payment-rails.md`, `telemetry.md`, `concurrency.md`, `database.md`, `resilience.md`, `backend.md`, `security.md`, `lgpd.md`, `testing.md`.
