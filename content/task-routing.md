# Task routing

Inspect the repository's manifests, source, tests, and CI to identify its languages, frameworks, paradigms, and existing tools. Use manifests and tool configuration for version requirements; query installed versions or environment only when metadata is missing, conflicting, or execution fails. Never dump unrelated environment state. Route by behavior being changed, not by a keyword that only appears in the request or the language used. `backend.md` is for service/API behavior and service boundaries; a standalone algorithm, authorization helper, or library does not become backend work because it uses a server-side language. Load it only when the change crosses an actual service/API boundary. Keep established project conventions unless the task requires changing them.

## Select guidance

Choose the most specific primary for each distinct behavior the task changes. Add a route only when the requested change or inspected code directly touches that behavior; a language name, generic implementation detail, or plausible future concern is not evidence. `core` reads those primary files, `testing.md` for non-trivial code changes, and each directly applicable risk overlay below. This can be more than one file when a task genuinely crosses domains. Do not load unrelated supporting files. `full` also reads supporting files only for directly matching rows; do not treat every row as matching. `max` follows `full` and applies `review-checklist.md` to the changed surface.

<!-- IRONCLAD:ROUTING-TABLE START -->
| Task or behavior | Core primary | Full or conditional guidance |
|---|---|---|
| Plan-first confirmation: schema change, new dependency, architecture decision, significant restructuring, major upgrade, or hard-to-reverse/ambiguous work | `plan.md` | `ai-usage-policy.md` |
| Architecture, paradigm, module boundary, or ownership decision | `architecture.md` | Add the primary guidance for the affected behavior; `testing.md` when behavior changes |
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
| CI check or quality gate | `quality-gate.md` | `operations.md` for pipeline or deployment changes |
| Logging or monitoring | `observability.md` | `security.md` and `lgpd.md` when logs can contain secrets or personal data |
| Commit message | `commits.md` | — |
<!-- IRONCLAD:ROUTING-TABLE END -->

## Language and ecosystem coverage

Apply the behavior routes above across languages; do not create different
security or quality expectations because the syntax changes. Identify the
active ecosystem from its manifests, source, CI, and existing tests, then use
the repository's declared toolchain and commands.

| Ecosystem | Common project markers (examples, not an exhaustive list) |
|---|---|
| JavaScript and TypeScript | `package.json`, lockfile, `tsconfig.json` |
| Python | `pyproject.toml`, `requirements.txt`, `pytest.ini` |
| Java and Kotlin | `pom.xml`, `build.gradle`, `settings.gradle` |
| C# and .NET | `.sln`, `.csproj`, `global.json` |
| Go | `go.mod`, `go.work` |
| Rust | `Cargo.toml`, `Cargo.lock` |
| PHP | `composer.json`, `composer.lock` |
| Ruby | `Gemfile`, `.gemspec` |
| Swift | `Package.swift`, `.xcodeproj`, `.xcworkspace` |
| C and C++ | `CMakeLists.txt`, `Makefile`, build presets |
| Dart and Flutter | `pubspec.yaml`, `analysis_options.yaml` |
| SQL and data platforms | migration directories, schema files, project query/test configuration |
| Shell and automation | shebangs, `Makefile`, CI workflow files |

These markers help identify the project's own commands; they do not imply a
required framework, architecture, dependency, or test tool. The active build
entrypoint, manifests, wrappers, and CI configuration are authoritative;
recognize alternatives such as Bazel, Meson, Gradle Kotlin DSL, and project-
specific wrappers when they are present. When multiple ecosystems participate
in a change, route each changed behavior and validate the integration boundary
as well. For native code, FFI, `unsafe` blocks, ABI boundaries, or platform SDK
interoperability, apply the relevant security, architecture, and testing routes
when the touched behavior warrants them; do not infer those risks from a
language name alone.

## Risk overlays for `core`

Load the matching detailed guidance whenever the changed behavior directly involves:

- a trust boundary, authorization, secrets, or untrusted input: `security.md`;
- personal or regulated data: `lgpd.md`;
- persistent data, schema, or a migration: `database.md`;
- concurrent writes, retries, or duplicate execution: `concurrency.md` and `resilience.md` when external calls are involved;
- deployment, infrastructure state, or production changes: `operations.md`.

Treat a name, profile/display name, contact detail, or user-linked identifier
as personal data when it identifies or relates to a person, even if the task
is framed as formatting, normalization, or display. Load `lgpd.md`; also load
`security.md` when the change affects access, exposure, or untrusted input.

For example, changing a standalone concurrent algorithm selects `concurrency.md` and `testing.md`; it does not select `backend.md` or `architecture.md` unless the change also alters a service boundary or module ownership. A concurrency task selects `database.md` only if the changed behavior persists or coordinates through stored state.

The always-on floor is a concise baseline, not a replacement for these detailed files when their risks are in scope. If no route fits, use the closest primary, inspect the project's native tooling, and state any material gap rather than inventing a framework-specific rule.
