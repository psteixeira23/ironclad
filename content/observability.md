# Observability

Applies regardless of language, framework, or telemetry vendor. This file covers
general instrumentation and detection. Use `telemetry.md` for financial outcome
signals; diagnose incidents in `debug.md`.

## Instrument

- Use structured logs with a correlation identifier. Never log secrets,
  tokens, passwords, or personal data; see `lgpd.md`.
- Use meaningful levels; routine business outcomes are not errors.
- Instrument the component with a fitting model: Golden Signals for a service,
  RED (rate, errors, duration) for a request or queue path, or USE (utilization,
  saturation, errors) for a capacity-limited resource.

## Measure

- Track p50/p95/p99 for latency-sensitive paths; averages hide tail behavior.
  Measure business outcomes as well as HTTP status and technical errors.
- Keep metric labels bounded: per-record, user, order, and request identifiers
  belong in logs or traces, never labels.
- Add runtime-specific signals only when the corresponding runtime/resource
  exists, such as JVM GC, Node event-loop lag, or consumer lag.

## Correlate

- Propagate a correlation ID across logs and traces so one operation can be
  followed across services. Check whether a fault is local or belongs to a
  dependency; see `resilience.md`.

## Detect

- Alert on an actionable user/business symptom. Give it an owner and runbook,
  or remove it; prefer trusted alerts over noisy thresholds.

## Reliability targets

Define SLIs, SLOs, and error budgets only when real users depend on the
service and someone owns the response. Do not add targets nobody will act on.

## Related

- `debug.md` for diagnosing and resolving an incident once detected here.
- `lgpd.md` for sensitive data that must never be logged.
- `resilience.md` for handling a dependency once identified as the source of a problem.
- `security.md` for not leaking internals through logs or error responses.
