# Financial telemetry

Load for every new or changed financial service or flow that support must operate or diagnose, even when the request does not name telemetry. For detailed event examples and field rules, see `telemetry-reference.md`. This is operational diagnosis, not the durable audit trail in `finance.md`.

## Required boundary

- Use one typed `PaymentTelemetry` class/module per service for all financial logs, spans, and outcome metrics. No other business module emits financial events. Keep a closed event catalog: constant names, one declared level, required and allowlisted fields; drop unknown fields without logging values.
- Propagate one correlation ID through request, domain operation, queue/provider callback, logs, spans, errors, and the audit correlation reference. Keep actor, action, resource, result, and UTC time in durable audit; define behavior when required audit persistence fails.
- Never emit credentials, payment authentication data, account/branch identifiers, personal data, request bodies, exception payloads, or serialized entities. Never use IDs, amounts, personal data, or arbitrary strings as metric labels. Use synthetic canaries, never real data.
- Separate expected business rejection (`info`) from recoverable degradation (`warning`) and unexpected failure/divergence (`error`). Export asynchronously with bounded queues so telemetry failure does not delay or fail payment processing.

## Executable operations gate

- Publish an unsampled latency histogram for each latency-sensitive path and report p50, p95, and p99. Declare buckets, bounded metric names/labels, and minimum volume before acting on p99.
- Define numeric health/business alert thresholds, an owner, and a runbook action. A health endpoint returning `ok`, an unobserved metric, or an empty test pass is not proof of operability.
- Run synthetic canaries through logs, spans, metric attributes, errors, and audit. CI must fail if a canary appears or correlation changes across the operation. Assert bounded cardinality and required audit separately from lossy telemetry export.

Related: `finance.md`, `testing.md`, `security.md`, `lgpd.md`, `observability.md`, `telemetry-reference.md`.
