# Financial telemetry

Load for every new or changed financial service or flow that support must operate or diagnose, even when the request does not name telemetry. For detailed event examples and field rules, see `telemetry-reference.md`. This is operational diagnosis, not the durable audit trail in `finance.md`.

## Required boundary

- Use one typed `PaymentTelemetry` class/module per service for all financial logs, spans, and outcome metrics. No other business module emits financial events. Keep a closed event catalog: constant names, one declared level, required and allowlisted fields; drop unknown fields without logging values.
- A request ID alone is not end-to-end correlation: persist the operation/correlation link and reuse it through provider callback, errors, spans, and audit. Keep actor, action, resource, result, and UTC time in durable audit; define behavior when required audit persistence fails.
- Never emit credentials, payment authentication data, account/branch identifiers, personal data, request bodies, exception payloads, or serialized entities. Never use IDs, amounts, personal data, or arbitrary strings as metric labels. Use synthetic canaries, never real data.
- Separate expected business rejection (`info`) from recoverable degradation (`warning`) and unexpected failure/divergence (`error`). Export asynchronously with bounded queues so telemetry failure does not delay or fail payment processing.

## Executable operations gate

- Emit an unsampled latency histogram for each latency-sensitive path and calculate p50, p95, and p99 from its buckets. Declare bounded metric names/labels and minimum volume before acting on p99; no metrics means failure, not a pass.
- Define numeric health/business alert thresholds with owner and runbook action, then test the threshold. A health endpoint returning `ok`, an unobserved metric, a stated-but-unconfigured threshold, or an empty test pass is not proof.
- Tests must exercise success, rejection, duplicate, provider callback, and unexpected failure; inject synthetic canaries and capture logs, spans, metric attributes, errors, and audit. Mutation-test a canary leak and a changed correlation link; both mutants must fail CI. Assert bounded cardinality and required audit separately from lossy telemetry export.
- Definition of done: the service code, executable contract tests, and CI command prove each gate above. Plans, README claims, and health checks alone do not count as telemetry evidence.

Related: `finance.md`, `testing.md`, `security.md`, `lgpd.md`, `observability.md`, `telemetry-reference.md`.
