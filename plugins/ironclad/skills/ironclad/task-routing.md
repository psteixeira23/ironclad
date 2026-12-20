# Task routing

Level: explicit `core`, `full`, or `max`; else root `.ironclad/config`; legacy `.ironclad` files need manual migration; default `core`. See `intensity.md`.

Inspect manifests, source, tests, and CI to infer the stack and native commands. Probe installed versions only when metadata is absent, conflicts, or a command fails. Route by changed behavior, not incidental keywords or implementation language. Preserve project conventions. Apply routes across languages using repository-declared toolchains and commands. For native code, FFI, `unsafe` blocks, ABI boundaries, or platform SDK interop, apply security, architecture, and testing routes when the changed behavior warrants them; language alone does not imply those risks. `backend.md` applies to service/API behavior or boundaries, not standalone helpers or libraries.

## Select guidance

Load the most specific primary for each changed behavior. Related references are navigation, not automatic loads. In `core`, read selected primaries, `testing.md` for non-trivial code, and each directly applicable risk overlay below. In `full`, add only matching supporting guidance. In `max`, also apply `review-checklist.md` to the changed surface. The always-on floor is a baseline, not a replacement for detailed guidance when a matching risk is in scope. For financial outcome telemetry, `telemetry.md` replaces `observability.md` for the same signal; load both only for distinct concerns.
<!-- IRONCLAD:ROUTING-TABLE START -->
| Task or behavior | Core primary | Full or conditional guidance |
|---|---|---|
| Plan-first confirmation: schema change, new dependency, architecture decision, significant restructuring, major upgrade, or hard-to-reverse/ambiguous work | `plan.md` | `ai-usage-policy.md` |
| Architecture, paradigm, module boundary, or ownership decision | `architecture.md` | Add the primary guidance for the affected behavior; `testing.md` when behavior changes |
| Money movement, financial transaction, balance, ledger, or financial state | `finance.md` and `telemetry.md` for any new or changed service/flow that must be operated or diagnosed | `testing.md`; `database.md` for persisted ledger state; `concurrency.md` for balances or retries; `security.md` and `lgpd.md` where applicable |
| Pix or card payment rails, mandates, settlement, refunds, MED, or disputes | `payment-rails.md` | `finance.md` and `telemetry.md` for any new or changed service/flow that must be operated or diagnosed; `resilience.md` for PSP/webhook behavior; `security.md` and `lgpd.md` where applicable |
| Financial transaction telemetry, outcome signals, or business audit events | `telemetry.md` | `security.md` and `lgpd.md` when applicable |
| API, backend, or service behavior | `backend.md` | `testing.md` for behavior changes |
| Frontend, web UI, or rendering | `frontend.md` | `testing.md` |
| Native mobile application | `mobile.md` | `frontend.md`, `testing.md` |
| Persistence, SQL, schema, or migration | `database.md` | `testing.md`; `operations.md` for rollout or rollback |
| Concurrency, jobs, queues, or distributed state | `concurrency.md` | `database.md` only for persisted state; `resilience.md` only for external calls; `testing.md` for behavior changes |
| Authentication, authorization, or untrusted input | `security.md` | `backend.md` for services; `database.md` for access policies |
| Personal or regulated data | `lgpd.md` | `security.md`; add the domain primary for the behavior being changed |
| Data pipelines, analytics, notebooks, or ML | `data-ml.md` | `testing.md`; `database.md` for persistence; `lgpd.md` for personal data |
| Shell, CLI, CI/CD, infrastructure, deployment, or release | `operations.md` | `quality-gate.md`; `security.md` for credentials or untrusted input; `resilience.md` for external systems |
| Debugging a defect or production incident | `debug.md` | `testing.md` when changing code; `observability.md` for signals or logs; `operations.md` before production changes |
| Behavior-preserving refactor | `refactor.md` | `testing.md`; `architecture.md` when boundaries change |
| External service or integration | `resilience.md` | `backend.md` for API boundaries; `observability.md` for failure signals |
| Writing or changing tests | `testing.md` | `quality-gate.md` when changing CI or test tooling |
| Code review | `review-checklist.md` | Add the domain primary when a finding needs deeper analysis |
| Pull request review | `pr-review.md` | `review-checklist.md`, `pr-review-adversarial.md`, `pr-review-edge-cases.md`, `pr-review-verification-gap.md`, `pr-review-checklist.md`, `pr-review-editorial.md`, and matching domain primaries |
| Model selection by implementation or review risk | `model-tiers.md` | Add the task's domain primary and `ai-usage-policy.md` where applicable |
| Coding-agent sandbox, permissions, or MCP access | Harness-specific `sandbox-*.md` | `security.md`; `operations.md` for environment or network configuration; `lgpd.md` when personal data may be exposed |
| CI check or quality gate | `quality-gate.md` | `operations.md` for pipeline or deployment changes |
| Logging, monitoring, tracing, or telemetry | `observability.md` | `telemetry.md` for financial outcomes; `security.md` and `lgpd.md` when signals can contain secrets or personal data |
| Commit message | `commits.md` | — |
<!-- IRONCLAD:ROUTING-TABLE END -->

## Core risk overlays

Load matching guidance when the change directly involves:

- Trust boundary, authorization, secrets, or untrusted input: `security.md`.
- Money movement or financial state: `finance.md`.
- Model assignment or risk-tier selection: `model-tiers.md`.
- Harness-specific sandbox, permissions, or MCP: read the matching `sandbox-claude.md`, `sandbox-codex.md`, or `sandbox-copilot.md` for the harness in use.
- Personal or regulated data: `lgpd.md`.
- Persistent data, schema, or migration: `database.md`.
- Concurrent writes, retries, or duplicate execution: `concurrency.md`; add `resilience.md` for external calls.
- Deployment, infrastructure state, or production: `operations.md`.

Names, profile/display names, contact details, and user-linked identifiers are personal data even when the task is framed as formatting or normalization. Load `lgpd.md`, plus `security.md` if access, exposure, or untrusted input changes. A standalone concurrent algorithm uses `concurrency.md` and `testing.md`; add `database.md` only when stored state coordinates it.

If no route fits, choose the closest primary, inspect native tooling, and state material gaps; do not invent framework rules.
