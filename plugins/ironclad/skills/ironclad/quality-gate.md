# Quality gate

When a project defines an automatic quality gate, its required checks run before a change is accepted. Use the project's existing CI and native toolchain; examples below are options, not a checklist to install. First inspect manifests, scripts, and workflows. Do not add a dependency or a new gate tool for a small change without following the plan-first rule in `ai-usage-policy.md`.

## Choose checks for the artifact

For executable code, run the narrowest relevant build or type check and behavior tests, then the repository's required gate. Add static analysis where it catches a concrete risk. A compiler or linter is useful evidence, not proof of correct behavior or security.

| Ecosystem or artifact | Native checks to consider |
|---|---|
| Java, Kotlin, Scala | Project build/compiler and test task; existing static analyzers |
| Go | `go test`, `go vet`, and `go test -race` for concurrent code |
| Rust | `cargo test`, `cargo clippy`, and checks for unsafe code where relevant |
| C and C++ | Project build/tests, compiler warnings, sanitizers or fuzz tests for risky parsers and memory boundaries |
| C# and F# | `dotnet build`/`dotnet test` and configured analyzers |
| Swift | `swift build`/`swift test` and configured SwiftLint or compiler warnings |
| TypeScript and JavaScript | Project build/typecheck and tests; ESLint or the configured linter for untyped JavaScript |
| Python | Project tests and configured type/lint tools such as Pyright, mypy, or Ruff |
| Ruby and PHP | Project tests and configured analyzers such as RuboCop, Sorbet, PHPStan, or Psalm |
| Shell and CLI scripts | ShellCheck, syntax checks, and tests with stubbed commands and failure cases |
| Infrastructure and configuration | Native format/validate/plan checks, schema validation, and policy checks; never apply/deploy as a test |
| Data pipelines and notebooks | Schema and data-quality checks, deterministic fixtures, and a clean execution path where practical |

This list is representative, not exhaustive. For an unlisted language, use its installed compiler, type checker, interpreter, formatter, linter, test runner, or validator that the repository already adopts. If no suitable tool is available, state the limit and use the strongest safe check available; do not invent a command or claim an unrun gate passed.

## Where the gate runs

Run fast checks locally and the authoritative required checks in CI. A local hook can be bypassed, so it cannot replace CI. Keep checks relevant to changed behavior and reuse existing scripts rather than invoking overlapping suites repeatedly without a reason.

Related: `ai-usage-policy.md`, `testing.md`, `security.md`, `operations.md`, `commits.md`.
