# Task routing

Level: core/full/max, else `.ironclad/config` (default core). Migrate legacy `.ironclad` manually; see `intensity.md`.

Use manifests, source, tests, CI, and declared toolchains to identify stack/native commands; probe versions only if absent, conflicting, or failing. Route by behavior. Native/FFI/`unsafe`/ABI/SDK changes may also need security, architecture, and tests. `backend.md` applies to service/API behavior or boundaries, not standalone helpers or libraries.

## Select guidance

Load the most specific primary and directly applicable risk overlays. `core` adds `testing.md` for non-trivial code; `full` adds matched support; `max` applies `review-checklist.md`. The floor is baseline, not domain guidance. For financial outcomes, `telemetry.md` replaces `observability.md` for the same signal; load both only for distinct concerns.

<!-- IRONCLAD:ROUTING-TABLE START -->
| Task or behavior | Core primary | Full or conditional guidance |
|---|---|---|
| Plan-first confirmation: schema change, new dependency, architecture decision, significant restructuring, major upgrade, or hard-to-reverse/ambiguous work | `plan.md` | `ai-usage-policy.md` |
| Architecture, paradigm, module boundary, or ownership decision | `architecture.md` | Affected domain primary; `testing.md` for behavior changes |
| Money movement, financial transaction, balance, ledger, or financial state | `finance.md`; `telemetry.md` for operated/diagnosed flows | `testing.md`; `database.md` for ledger state; `concurrency.md` for balances/retries; `security.md`/`lgpd.md` when relevant |
| Pix/card rails, mandates, settlement, refunds, MED, or disputes | `payment-rails.md` | `finance.md`/`telemetry.md` for operated flows; `resilience.md` for PSP/webhooks; `security.md`/`lgpd.md` when relevant |
| Financial transaction telemetry, outcomes, or business audit events | `telemetry.md` | `security.md` and `lgpd.md` when applicable |
| API, backend, or service behavior | `backend.md` | `testing.md` for behavior changes |
| Frontend, web UI, or rendering | `frontend.md` | `testing.md` |
| Native mobile application | `mobile.md` | `frontend.md`; `testing.md` |
| Persistence, SQL, schema, or migration | `database.md` | `testing.md`; `operations.md` for rollout/rollback |
| Concurrency, jobs, queues, or distributed state | `concurrency.md` | `database.md` for persisted state; `resilience.md` for external calls; `testing.md` for behavior changes |
| Authentication, authorization, or untrusted input | `security.md` | `backend.md` for services; `database.md` for access policies |
| Personal or regulated data | `lgpd.md` | `security.md`; affected domain primary |
| Data pipelines, analytics, notebooks, or ML | `data-ml.md` | `testing.md`; `database.md` for persistence; `lgpd.md` for personal data |
| Shell, CLI, CI/CD, infrastructure, deployment, or release | `operations.md` | `quality-gate.md`; `security.md` for secrets/input; `resilience.md` for external systems |
| Debugging a defect or production incident | `debug.md` | `testing.md` for code; `observability.md` for signals; `operations.md` before production |
| Behavior-preserving refactor | `refactor.md` | `testing.md`; `architecture.md` when boundaries change |
| External service or integration | `resilience.md` | `backend.md` for API boundaries; `observability.md` for failure signals |
| Writing or changing tests | `testing.md` | `quality-gate.md` when changing CI/test tooling |
| Code review | `review-checklist.md` | Affected domain primary for deeper findings |
| Pull request review | `pr-review.md` | Selected review lenses and matching domain primaries |
| Model selection by implementation or review risk | `model-tiers.md` | Affected domain primary; `ai-usage-policy.md` when applicable |
| Coding-agent sandbox, permissions, or MCP access | Matching `sandbox-claude.md`, `sandbox-codex.md`, or `sandbox-copilot.md` | `security.md`; `operations.md` for environment/network; `lgpd.md` for personal data exposure |
| CI check or quality gate | `quality-gate.md` | `operations.md` for pipeline/deployment changes |
| Logging, monitoring, tracing, or telemetry | `observability.md` | `telemetry.md` for financial outcomes; `security.md`/`lgpd.md` for secret or personal data |
| Commit message | `commits.md` | — |
<!-- IRONCLAD:ROUTING-TABLE END -->

## Core risk overlays

Overlays: `security.md` trust/auth/secrets/input; `finance.md` money; `model-tiers.md` model risk; active `sandbox-claude.md`, `sandbox-codex.md`, or `sandbox-copilot.md`; `lgpd.md` personal data; `database.md` persistence; `concurrency.md` writes/retries (+ `resilience.md` for external calls); `operations.md` deployment/production.

Names, profile/display names, contact details, and user-linked IDs are personal data, including in formatting tasks. Add `security.md` when access or exposure changes. A standalone concurrent algorithm uses `concurrency.md` and `testing.md`; add `database.md` only when stored state coordinates it.

If no route fits, choose the closest primary, inspect tooling, state gaps; do not invent framework rules.
