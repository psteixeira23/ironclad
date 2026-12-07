---
name: ironclad
description: Cross-language engineering guidance for non-trivial, cross-cutting, or risk-bearing software work, including application code, libraries, scripts, pipelines, native apps, configuration, CI/CD, and architecture.
when_to_use: >-
  Trigger for non-trivial, cross-cutting, or risk-bearing engineering work across languages and paradigms, including migrations, security, concurrency, operations, mobile, data/ML, shell, infrastructure, and code review. Routine isolated changes with clear repository conventions do not need the full guidance. Also trigger when the user types /ironclad or an explicit intensity level.
---

# Ironclad

Ironclad is a set of engineering standards, bundled alongside this file as
individual Markdown files in this same skill folder, including
`task-routing.md`, the table this skill uses to decide what to read. This
skill file routes to them; it does not duplicate their content.

## How to decide what to read

Read `floor.md`, bundled alongside this file, only if it is not already
in context: the installer's global `~/.claude/CLAUDE.md` block normally
puts it there once per session, so re-reading it on every invocation
would be a second, redundant load, check before reading. It is the
always-on floor, cross-cutting at every level, regardless of whether you
read it here or it arrived with the session. Then consult
`task-routing.md` to map the task at hand to the file(s) that apply;
only `security.md` and `lgpd.md` reload in full through a row there,
`floor.md`'s sections are the whole rule for `language.md` and most of
`ai-usage-policy.md`.

## Selecting the intensity level

Ironclad runs at one of three intensity levels, `core`, `full`, or
`max`, described in `intensity.md`. The level controls how much of the
adjustable, craft-depth guidance you load; it never drops `floor.md`,
which loads at every level regardless of the task.

Determine the active level, highest precedence first:

1. An explicit `/ironclad core`, `/ironclad full`, or `/ironclad max`
   typed this session.
2. An `.ironclad` file at the project root whose first non-empty,
   non-comment line names the level.
3. The default, `core`, if neither is present.

Then apply it when reading `task-routing.md`: at `core`, read the
primary for each distinct behavior, `testing.md` for non-trivial code
changes, and directly applicable risk overlays; at `full`, also read all
supporting files for matching rows; at `max`, apply
`review-checklist.md` to the changed surface and follow the project's
existing coverage threshold. An unrecognized level falls back to
`core`.

## When the user types `/ironclad` with no argument

Show the short index below and stop. This is a deliberate request to see
what is available, not a request to apply a rule yet.

| File | Covers |
|---|---|
| `floor.md` | The always-on floor: concise AI-use, language, security, and data-protection rules. Loads at every level. |
| `before-reporting.md` | The full before-reporting checklist the closing note in `floor.md` points to. |
| `language.md` | English-only rule for all project content and output, background for the rule already stated in full in `floor.md`. |
| `plan.md` | Alignment protocol: one question at a time, a short written plan, and a go-ahead before coding. |
| `intensity.md` | The three intensity levels (core, full, max) and how the active level is selected. |
| `architecture.md` | Structural boundaries, dependency direction, and SOLID where useful. |
| `backend.md` | Server-side validation, IDOR, mass assignment, error handling, sessions, passwords, CSRF, CORS, SSRF, path traversal, dynamic code execution. |
| `frontend.md` | XSS/output escaping, client-side storage, third-party script integrity, component structure. |
| `database.md` | Schema design, indexing, N+1 prevention, migrations, Row Level Security. |
| `concurrency.md` | Race conditions in both shapes, locking strategies, and why a sequential test cannot catch either. |
| `security.md` | Pre-launch and ongoing security checklist. |
| `testing.md` | TDD, test scope, intermittent failures, and meaningful coverage. |
| `debug.md` | Systematic debugging, local and production incidents. |
| `refactor.md` | Behavior-preserving change, characterization tests for legacy code. |
| `commits.md` | Conventional Commits format, message content and length. |
| `observability.md` | Structured logging, correlation IDs, log levels, what never to log. |
| `resilience.md` | Timeouts, retries, idempotency, graceful degradation for outbound calls. |
| `mobile.md` | Native lifecycle, permissions, offline behavior, accessibility, and platform tests. |
| `data-ml.md` | Data pipelines, notebooks, model evaluation, reproducibility, and privacy. |
| `operations.md` | Shell, CLI, CI/CD, infrastructure, deployment, release, and rollback. |
| `lgpd.md` | Personal data protection (LGPD, GDPR, or equivalent), with extra guidance when minors are among the project's users. |
| `ai-usage-policy.md` | Team accountability for AI-generated code, and how this assistant should operate. |
| `review-checklist.md` | The full code review checklist, what `/ironclad review` applies. |
| `pr-review.md` | Multi-lens pull request analysis workflow (`/ironclad pr-review`). |
| `quality-gate.md` | Project-native build, type, test, and static checks across ecosystems. |
| `task-routing.md` | Table mapping task type to which files to read. |

## When you are invoking this skill yourself, automatically

Do not stop at the index in this case, that behavior is reserved for a
user typing the bare command. Determine the active level, then use
`task-routing.md` to select guidance for the behavior being changed. At
`core`, read each primary plus `testing.md` for non-trivial code and all
directly applicable risk overlays; at `full`, add supporting files for
matching routes; at `max`, apply `review-checklist.md` to the changed
surface and follow the project's existing coverage threshold. Preserve
the repository's language, paradigm, and tools. If a task is ambiguous
or high-impact under `ai-usage-policy.md`, read `plan.md` and follow its
alignment process before coding. Apply `before-reporting.md` when
reporting engineering work that changed or verified code; use the
closing-note rule for engineering work, not bare index or information
requests.
## When an explicit topic argument is given

One or more of: `architecture`, `plan`, `backend`, `frontend`, `database`,
`security`, `testing`, `observability`, `resilience`, `lgpd`, `debug`,
`refactor`, `commits`, `intensity`, `quality-gate`, `concurrency`, `mobile`, `data-ml`, `operations`,
`review` (maps to `review-checklist.md`), `pr-review` (maps to `pr-review.md`). Read
every file named, plus `ai-usage-policy.md` and `language.md`, and
apply them to the current task. Multiple topics may be given together,
for example `/ironclad backend database`.

## `/ironclad plan`

Read `plan.md` and `ai-usage-policy.md`, and run the alignment protocol
for the task at hand: ask one question at a time, resolve only what
changes the implementation, then present the short plan and stop for an
explicit go-ahead before writing any code.

## `/ironclad review`

Read `review-checklist.md` and apply it to the current diff or recently
changed files.

## `/ironclad pr-review`

Read `pr-review.md` and run the multi-lens pull request review workflow
(staging diff and claims separately via `ironclad pr-review`, running
the review lenses, and assembling the canonical JSON and Markdown report).
