# Quality gate

When a project defines an automatic quality gate, its required checks run before a change is accepted. Use the project's existing CI and native toolchain; examples below are options, not a checklist to install. First inspect manifests, scripts, and workflows. Do not add a dependency or a new gate tool for a small change without following the plan-first rule in `ai-usage-policy.md`.

## Choose checks for the artifact

Run the narrowest project-native build/type check and behavior tests, then the
required repository gate. Use manifests and CI to choose commands; a compiler
or linter is evidence, not proof of behavior or security. If a suitable check
is unavailable, state the limit rather than inventing a command or claiming an
unrun gate passed.

### Financial changes

For code that moves or records money, test exact arithmetic and rounding,
civil-date cutoffs and month-end recurrence, invalid state transitions,
retry/idempotency behavior, and ledger conservation. Test concurrent debits
against the real persistence boundary when one exists. For payment telemetry,
run synthetic leak canaries across logs, spans, metric attributes, audit records,
and error responses; assert bounded labels and durable audit separately from
telemetry export.

For other languages and artifacts, use the repository's configured compiler,
test runner, linter, analyzer, or native format/validation tool. Do not install
a new tool because it appears in an example or table.

For JavaScript and TypeScript payment code, run the repository's checked-in
Semgrep rules at `checks/semgrep/rules.yml` and its annotated fixtures when the
project has Semgrep available. The rules are narrow syntactic checks with known
blind spots; run provider-specific webhook signature tests and do not treat a clean
scan as proof that secrets cannot reach telemetry.

## Where the gate runs

Run fast checks locally and the authoritative required checks in CI. A local hook can be bypassed, so it cannot replace CI. Keep checks relevant to changed behavior and reuse existing scripts rather than invoking overlapping suites repeatedly without a reason.

Related: `ai-usage-policy.md`, `testing.md`, `security.md`, `operations.md`, `commits.md`.
