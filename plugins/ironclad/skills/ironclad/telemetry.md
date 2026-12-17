# Financial telemetry

Apply to operational logs, metrics, and traces for a financial flow. This contract supplements `observability.md`; it does not replace the durable financial audit trail described in `finance.md`. Telemetry helps engineering diagnose outcomes and may be sampled or lost. It is not a compliance determination.

## One typed boundary

- Create one `PaymentTelemetry` boundary per service with the first financial feature, owned by that feature's implementer and reused by later flows. Expose typed methods for known outcomes; do not expose `log(event, Map)` or another free-form field bag.
- Keep one private `emit` path that checks fields against an event-specific allowlist. Drop unknown fields and increment `telemetry.dropped_field` without logging their values or using arbitrary field names as metric labels.
- Keep business decisions in the domain. The caller decides whether an operation settled, was rejected, or remains pending; telemetry records that decision with a stable event name.
- Do not log business events directly outside this boundary in financial code. Enforce this with a repository-native lint or focused CI search; document only bootstrap and fatal infrastructure exceptions.
- Keep export asynchronous and bounded. An unavailable exporter may degrade telemetry, but must not fail or delay a payment. Required audit persistence has the opposite failure policy; see `finance.md`.

Use stable, constant names such as `payment.pix.initiated`, `payment.pix.settled`, `payment.pix.rejected`, `payment.pix.pending_analysis`, `payment.pix.duplicate_discarded`, `payment.pix.refunded`, `payment.pix.med_opened`, `payment.card.authorized`, `payment.card.captured`, `payment.card.declined`, `payment.card.chargeback_opened`, `payment.reconciliation.divergence`, `dependency.psp.timeout`, and `dependency.psp.retry`. Keep the decision and confirmed outcome as separate events linked by `operation_id`; never interpolate caller input into event names or messages.

## Fields and privacy

Allow only fields justified by the event schema:

- UTC timestamp with milliseconds, level (`info`, `warning`, `error`), constant event name, service/version/environment, and active W3C `trace_id`/`span_id`.
- `operation_id`, outcome from a closed enum (`success`, `rejected`, `pending`, `duplicate`, `failed`), and a closed `reason` enum. Never put free-form exception text in `reason`.
- `endToEndId` and `txid` for payment correlation; integer `amount_cents` with `currency`; `payment_method` from a closed enum; monotonic `duration_ms`; bounded `attempt`; and project-defined `psp`/`acquirer` enums.
- `card_brand` and `card_last4` only when a documented operational question requires them; prefer a processor token instead. Never use a transaction identifier, customer, or amount as a metric label.

Never emit PIN/PIN block, full PAN, CVV/CVC/CID, full track data, CPF/CNPJ, any Pix key, bank branch or account, name, email, phone, address, biometric data, password, token, full JWT, session identifier, API key, client secret, private key, connection string, full authorization/cookie header, serialized entity, full request/response body, or an exception containing payload data. Masking in a logger or Collector is defense in depth, not permission to emit these fields. Never put real personal or payment data in a test or AI chat; use synthetic canaries.

## Levels, metrics, and tracing

| Level | Use | Examples |
|---|---|---|
| `info` | Expected outcome, including a normal business rejection | Initiated or settled payment; insufficient-funds rejection; completed refund |
| `warning` | Recoverable degradation or discarded anomaly | Retry that later succeeds; duplicate webhook; delayed pending state; field rejected by the allowlist |
| `error` | Unexpected failure, unknown outcome after reconciliation, money divergence, or lost required evidence | PSP state remains unknown; non-zero reconciliation divergence; audit write failure; unhandled exception |

Do not log an expected rejection as an error, attach a stack trace to a normal event, change levels by environment, or enable production debug logs with real data.

Measure technical RED signals and business outcomes separately: initiated, settled, rejected/failed by closed `reason`, duplicate discarded, time-to-settle histogram, and reconciliation divergences. Track latency percentiles from an unsampled histogram, not from retained traces. Declare histogram buckets and sampling per service/environment; require enough volume before alerting on p99. Keep metric labels to bounded enums. Alert on business symptoms with an owner and runbook; a reconciliation divergence is actionable and must not be hidden by a low HTTP error rate.

Use OpenTelemetry's vendor-neutral APIs and propagate W3C `traceparent` through HTTP, queues, and authenticated outbound webhooks. Instrument transport/database boundaries automatically where appropriate; emit business outcomes manually through the typed boundary. Declare sampling rather than inheriting an SDK default. Never sample away required audit events or outcome records; choose one instrumentation path per service and verify stack-specific setup against the repository's actual framework version.

Keep the call shape small and typed in each stack, for example:

```text
Java:   telemetry.pixSettled(operationId, endToEndId, amountCents, currency)
Node:   telemetry.pixSettled(operationId, endToEndId, amountCents, currency)
.NET:   telemetry.PixSettled(operationId, endToEndId, amountCents, currency)
Python: telemetry.pix_settled(operation_id, end_to_end_id, amount_cents, currency)
```

## Canary tests and audit separation

For changes that touch payment or telemetry code, inject unique synthetic canaries for PAN/CVV, CPF/Pix key, token/header, branch/account, and an unknown DTO field. Capture every output boundary: logs, spans, metric attributes, audit records, and error responses. Assert that forbidden values never appear; an unknown field is dropped and only a value-free drop counter is emitted. Also verify event names/reasons are closed enums, metric cardinality is bounded, correlation propagates across service boundaries, and a required audit event exists for success, failure, and duplicate handling.

Audit is a separate, versioned, append-only record with actor, action, resource, result, UTC time, origin, and correlation reference; it does not copy sensitive values. Do not send audit events through the lossy telemetry exporter or treat a metric counter as evidence of who acted. Define the critical-flow behavior when durable audit writing fails.

Related: `finance.md`, `payment-rails.md`, `observability.md`, `security.md`, `lgpd.md`, `testing.md`.
