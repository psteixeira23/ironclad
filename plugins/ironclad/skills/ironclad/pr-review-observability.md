# Observability Review Lens

Apply when a diff changes code that emits or transports operational logs, metrics, traces, or financial business events. This is a conditional review aid, not a default CLI lens.

## Trace the signal path

- Confirm every financial outcome uses the typed telemetry boundary and no business log bypasses it; allow only documented bootstrap or fatal-infrastructure exceptions.
- Follow data from input to every signal and error response. Check the event-specific allowlist, closed event/reason enums, constant messages, and whether a new field can carry a secret or personal identifier.
- Check that prohibited payment data cannot reach logs, span attributes, metric labels, audit records, or error payloads. Redaction is secondary protection, not the primary guard.
- Verify identifiers stay out of metric labels, outcome events are not unintentionally sampled, and exporter failure cannot affect the payment operation.
- Confirm each signal has an operational purpose, bounded cardinality, and an actionable owner/runbook where it alerts.
- Keep financial audit events distinct, durable, append-only, and present on the paths that require them; a counter or trace is not audit evidence.
- Require synthetic canary tests across all changed output boundaries, including rejection of unknown fields without leaking their values.

Report only a concrete reachable defect and identify the changed signal path and consequence. Do not infer safety from a passing redaction test alone.

Related: `pr-review.md`, `telemetry.md`, `observability.md`, `finance.md`, `security.md`, `lgpd.md`.
