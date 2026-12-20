# Ironclad

![Ironclad, guarded by Sir Clad](assets/ironclad-readme-banner.png)
![Ironclad logo](assets/ironclad-logo.png)

[![CI](https://github.com/psteixeira23/ironclad/actions/workflows/ci.yml/badge.svg)](https://github.com/psteixeira23/ironclad/actions/workflows/ci.yml)

An AI coding agent writes code that compiles, passes review, and still ships a table with no pagination or a duplicate CNPJ in the database.

Ironclad is an engineering governance toolkit for Claude Code, Copilot CLI, and Codex, [within each harness's limits](#supported-harnesses). It keeps architecture, security, testing, and process guidance in one place, with a thin adapter for each tool. The instructions guide agent behavior and do not guarantee that every risk is identified. Two things put it in charge rather than just on the record:

- **An intensity dial that governs how much guidance is read, not whether safety rules apply.** `core` (the default) reads the primary file for each behavior and directly applicable risk overlays; `max` additionally applies the full review checklist to the changed surface before calling anything done. The confirmation protocol for schema changes, new dependencies, and anything else irreversible is the same at every level, see "Intensity levels" below. Invocation is probabilistic without `ironclad init` or the opt-in global floor.
- **Project-pinned instructions for all three harnesses.** `ironclad init` writes `CLAUDE.md`, `AGENTS.md`, and `.github/muse-instructions.md`, with the Ironclad version and content hash, and bundles the rules locally so remote environments do not depend on a personal installation.

## Support

If Ironclad saves you time, you can buy the developer a coffee. It is
optional. The public license permits noncommercial use. Commercial use
such as selling, paid licensing, monetized distribution, or paid services
based on Ironclad requires prior written permission and a separate
agreement with a royalty percentage. See
[commercial licensing](COMMERCIAL-LICENSING.md). Use as a development tool
in your own work, including paid or employer work, is covered by
[ADDITIONAL-PERMISSIONS.md](ADDITIONAL-PERMISSIONS.md).

![Buy me a coffee](assets/ironclad-coffee-button.png)

**Pix (Brazil).** Copy and paste the code below into your bank app, or
send to the random Pix key directly:

```
00020126580014br.gov.bcb.pix01368dd49726-758c-46e2-b096-2b6fd54dd07a5204000053039865802BR5908IRONCLAD6009SAO PAULO62070503***6304ACBD
```

Pix key (random): `8dd49726-758c-46e2-b096-2b6fd54dd07a`

## Why the name

An ironclad ship was armored to withstand what would sink an unprotected hull. The name is meant the same way here: a set of rules an AI coding agent cannot easily talk itself out of, sidestep under time pressure, or forget between sessions. The standards in `content/` exist so that architecture, security, and testing discipline hold up regardless of which project, which harness, or which conversation produced the code.

## Why this exists

An AI coding assistant is only as consistent as the instructions it is given. Left unguided across different projects and tools, it drifts: inconsistent architecture, insecure shortcuts, thin tests, and context wasted re-explaining the same standards every time.

Ironclad keeps the actual rules in one place in this repository, [`content/`](content/), and generates a small adapter per harness from that single source, instead of a hand-maintained copy per tool. Four channels distribute it: the Claude Code, Copilot, and Codex adapters installed by `installer/`, and the Claude Code plugin under `plugins/ironclad/`. Each installed copy is a snapshot: update a rule in `content/`, then re-run the installer (or reinstall the plugin) to bring every installed harness current; it is not picked up automatically.

## What's inside

The table describes guidance the agent is instructed to follow, not enforcement. Invocation is probabilistic without `ironclad init` or the opt-in global floor.

- **[`content/`](content/)**, the canonical engineering rules, one topic per file:

  | File                  | Covers                                                                                                                                        |
  | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
  | `floor.md`            | Baseline guidance loaded at every intensity level: AI use, prompt-injection guidance (adversarial benchmark preregistered, not yet executed), language, security, and data protection.                     |
  | `language.md`         | Repository technical-language conventions while preserving product locales and regulatory language requirements.                              |
  | `plan.md`             | Alignment protocol run before coding: one question at a time, a short plan, then a go-ahead.                                                  |
  | `before-reporting.md` | Checklist before reporting a task done: tests actually run, nothing stubbed or TODO, every symbol confirmed, change kept in scope.            |
  | `intensity.md`        | The three intensity levels (core, full, max) and how the active level is selected.                                                           |
  | `architecture.md`     | Paradigm-aware design, dependency direction, SOLID when it fits.                                                                                                 |
  | `backend.md`          | Server-side validation, ownership, and safe identity lookup for service boundaries. |
  | `backend-detail.md`   | On-demand backend details for HTTP contracts, sessions, CSRF, CORS, SSRF, dynamic code, and paths. |
  | `finance.md`          | Integer minor units, anchored dates, transaction state transitions, bound idempotency, webhook replay, authorization, and audit invariants. |
  | `model-tiers.md`      | Risk-based model assignment, independent review, and evidence requirements without vendor-specific defaults. |
  | `payment-rails.md`    | Core payment-rail webhook controls; points to on-demand Pix and card details. |
  | `payment-rails-detail.md` | 38 design controls mapped to primary sources (BCB, card brands, PCI DSS); per-rule confirmation status inside; not compliance. |
  | `frontend.md`         | XSS/output escaping, client-side storage, third-party script integrity, component structure.                                                  |
  | `database.md`         | Schema design, indexing, N+1 prevention, migrations, Row Level Security, preventing duplicate records under concurrency.                      |
  | `concurrency.md`      | Check-then-act in both shapes, atomic conditional updates, pessimistic and optimistic locking, concurrency testing.                           |
  | `security.md`         | Conditional security guidance mapped to OWASP ASVS and NIST SSDF; guidance, not ASVS or SSDF compliance.                                                           |
  | `testing.md`          | TDD, test scope, flaky or infeasible reproductions, meaningful coverage.                                                                                           |
  | `debug.md`            | Systematic debugging, local and production incidents.                                                                                         |
  | `refactor.md`         | Behavior-preserving change, characterization tests for legacy code.                                                                           |
  | `commits.md`          | Conventional Commits format, message content and length.                                                                                      |
  | `observability.md`    | Guidance for instrumenting a system and detecting when something is wrong; generated-service effectiveness is unmeasured pending M16.                                                                                 |
  | `telemetry.md`        | Required financial telemetry guidance that points to the delivered Node template and executable gate; generated-service effectiveness remains subject to M16 evidence. |
  | `telemetry-reference.md` | Detailed financial event catalog, privacy field rules, metrics, tracing, and audit separation for deeper review. |
  | `resilience.md`       | Timeouts, retries, idempotency, graceful degradation for outbound calls.                                                                      |
  | `mobile.md`           | Native app lifecycle, permissions, offline behavior, accessibility, and platform testing.                                                     |
  | `data-ml.md`          | Data pipelines, notebooks, model evaluation, reproducibility, and privacy boundaries.                                                        |
  | `operations.md`       | Shell and CLI tools, CI/CD, infrastructure, deployment, release, and rollback.                                                               |
  | `lgpd.md`             | Personal data protection (LGPD, GDPR, or equivalent), with extra guidance when minors are among the project's users.                          |
  | `ai-usage-policy.md`  | Team accountability for AI-generated code, and how the assistant should operate.                                                              |
  | `review-checklist.md` | The full code review checklist.                                                                                                               |
  | `pr-review.md`        | 7 lens codes selected by diff type; typical code PR runs 4 to 5; parallel only where the harness has subagents, sequential otherwise.          |
  | `pr-review-observability.md` | Conditional review lens for changes to emitted or transported signals.                                                                  |
  | `pr-review-adversarial.md` | Adversarial review lens for trust boundaries and misuse cases. |
  | `pr-review-edge-cases.md` | Review lens for boundary conditions and unusual inputs. |
  | `pr-review-verification-gap.md` | Review lens for gaps between claims and executable verification. |
  | `pr-review-checklist.md` | Detailed checklist applied to changed code surfaces when selected. |
  | `pr-review-editorial.md` | Review lens for user-facing and technical prose. |
  | `sandbox-claude.md`   | Claude Code permission, sandbox, network, credential, and MCP checks. |
  | `sandbox-codex.md`    | Codex sandbox, approval, network, credential, and MCP checks. |
  | `sandbox-copilot.md`  | Copilot CLI sandbox, permission, network, credential, and MCP checks. |
  | `quality-gate.md`     | The project's own build, type-check, test and lint tools to run before a change is accepted, chosen per language or stack.                     |
  | `task-routing.md`     | Table mapping task type to which files to read.                                                                                               |

- **`adapters/`**, per-harness templates that reference `content/` rather than copying it.
- **`installer/`**, a cross-platform Node.js CLI that installs the adapters for the harness(es) you choose, at the global, per-user scope (under the current user's home directory), so they apply to every project that user opens.
- **`content/templates/node/`**, a standard-library financial telemetry module, canary test, configuration, and delivery gate. The installer puts it at `~/.ironclad/templates/node/`; copy it into a new service before functional code and run `node ./verify-telemetry.cjs` after adapting the canary to the real service boundary.
- **`bin/ironclad`**, a small global command the installer copies into a per-platform bin directory; adding that directory to your `PATH` may need the manual step the installer prints, see "Getting started" below. Used for `ironclad init` and to check the installed version (`ironclad --version`).
- **`VERSION`**, the single source of truth for the current version, bumped automatically by the `pre-push` git hook, see "Versioning" below.

## Supported harnesses

| Harness        | Status                                                                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code    | Personal skill (`/ironclad`)                                                                                                                  |
| GitHub Copilot CLI | Always-on personal instructions (not VS Code Chat); see `adapters/copilot/README.md` |
| OpenAI Codex   | Concise global `AGENTS.md` and on-demand native skill; loaded instruction files have a size cap, see `adapters/codex/README.md`                 |

There are 41 Markdown guidance files in `content/`, including sub-lenses and
on-demand details; they are not 41 equivalent modules. Claude Code skill
invocation is probabilistic without `ironclad init` or the opt-in global floor.

Installer automation options, restore behavior, and offline mirror instructions
are documented in [`installer/README.md`](installer/README.md). Financial rail
guidance and its source status are documented in
[`content/payment-rails-detail.md`](content/payment-rails-detail.md). The
release workflow publishes new source archives with SHA-256 checksums and
GitHub build attestations.
Verify the archive with `gh attestation verify` against
`psteixeira23/ironclad` before trusting its checksum; see
[`installer/README.md`](installer/README.md). This feature-revision branch is
not a release and has no published attestation.

Executable Semgrep fixtures cover financial-number coercion and sensitive log
fields, including direct, nested, spread, alias, and interpolation cases. These
are bounded syntactic patterns; a clean run does not prove no secret reaches
logs. See [`checks/semgrep/README.md`](checks/semgrep/README.md) for the
supported syntax and its limits.

M14 v2 measured critical-bug means from 5.33 to 0.83 for Codex and 6.67 to
2.83 for Copilot, with about +131% and +112% elapsed time. It used n=3 per arm,
one synthetic prompt, no real PSP, and does not establish production effectiveness;
the evaluation also records baseline variation, 4/120 scorer disagreements, a
redacted anonymization leak, and simulated approval. Blind-ID mapping and raw
elapsed times are archived with the
[full protocol and result](evaluations/finance-v4/README.md).

M15's single synthetic digital-wallet brief reduced the critical-bug mean from
4.83 to 2.33 for Codex and from 5.83 to 2.83 for Copilot, against a preregistered
2.0 reduction per harness. Elapsed time rose about +17% and +57%. The blind score
record reports 105/120 reviewer agreement and 67/67 existing tests passing;
there were 3 runs per arm, no real PSP or production deployment, and pure means
without Ironclad, not without other instructions. The original brief was not
preserved, limiting independent rerun. See the [M15 results, raw timings, score
cells, and limitations](evaluations/m15-wallet-brief/README.md).

M16 v5 blind scoring is closed at 117/120 reviewer agreement. The intact bar failed: treated deliveries had 3/3 failures in classes 4, 8, 9, and 10 in both harnesses and both reviews. See the [archived scores, opened mapping, and limitations](evaluations/m16-v5/README.md). This synthetic n=3 evaluation does not establish production effectiveness.

The preregistered prompt-injection regression protocol and synthetic cases are
in [`evaluations/security-hardening-v1/`](evaluations/security-hardening-v1/)
(execution pending: all cases currently NOT TESTED).

## Getting started

Requires Node.js 18 or later.

```bash
git clone https://github.com/psteixeira23/ironclad.git
cd ironclad/installer
node install.js
```

The installer asks which harness(es) to set up and requires a separate, explicit `y` confirmation before changing files. EOF, a blank answer, or a typo cancels without mutation. If Claude Code is selected, it separately asks whether to write `floor.md` into your global `~/.claude/CLAUDE.md`; only an explicit `y` opts in. On macOS/Linux it also offers to add its bin directory to `PATH`; that change likewise requires an explicit `y`. See [`installer/README.md`](installer/README.md) for consent, rollback, and recovery details.

If `ironclad --version` does not work afterward, the `ironclad` command's bin directory is not on your `PATH` yet. The installer prints the exact line to add (e.g. `echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zshrc && source ~/.zshrc` on macOS/Linux); run it, or open a new shell after adding it another way.

Run this inside each project where Ironclad should apply:

```bash
ironclad init
```

This previews the exact files and inline-block byte size, then asks for consent before writing. Interactive use requires a terminal; non-interactive use must pass `--yes`, and a new project without telemetry must also pass `--telemetry=adopt` or `--telemetry=skip`. Without the required flag, init exits before creating any file. It writes or updates identical hashed rules in `CLAUDE.md`, `AGENTS.md`, and `.github/muse-instructions.md`, and copies canonical rules to `.ironclad/ironclad-content/`. Detection of project telemetry runs before any template copy. Existing project telemetry is followed without copying Ironclad telemetry; concrete gaps are reported as non-blocking suggestions. If none is detected, init asks once whether to adopt the template and gate or continue without them, and records the choice in `.ironclad/telemetry-choice.json`. Adopted files live in `telemetry/`; the gate command is `node ./telemetry/verify-telemetry.cjs telemetry/ironclad-telemetry.config.json`. Change the saved `choice` to `adopt` or `skip` and rerun init to change the path. Run `ironclad deinit` to remove managed blocks, choice state, and unchanged copied rules, example, and templates; modified files and project-owned configuration remain. Non-interactive deinit requires `--yes`. The version and content SHA-256 are declared in each block. It works from a repository checkout without a personal `~/.ironclad` installation, preserves text outside managed blocks, and is designed to be idempotent; a legacy `.ironclad` file requires manual migration. Use `--path <dir>` to target another project directory. Project intensity is read from `.ironclad/config` (first non-comment line: `core`, `full`, or `max`; default `core`). If a project has the legacy regular file `.ironclad`, `ironclad init` leaves it untouched and explains how to move its level line to `.ironclad/config` before retrying.

## Checking the installed version

```bash
ironclad --version
```

Reports the version from `~/.ironclad/VERSION`, written by the installer. If that file is missing, the installed `ironclad` command reports `unknown`; running `node bin/ironclad --version` from a checkout of this repository instead falls back to that checkout's own `VERSION`, which may not match what the installer last wrote. Re-run the installer after pulling changes to make the installed copy current.

## Intensity levels

Ironclad runs at one of three levels, set per project in
`.ironclad/config` at the project root (or per session with `/ironclad core|full|max`
on Claude Code), defaulting to `core`. The level decides both how much
guidance loads and how the agent works:

- `core` (default): the floor, a primary file for each distinct
  behavior, `testing.md` for non-trivial code changes, and directly
  applicable risk overlays. It skips unrelated supporting guidance.
- `full`: everything `core` loads plus all supporting files mapped to
  directly matching task routes.
- `max`: everything `full` loads, plus the review checklist applied to
  the changed surface and the coverage threshold already set by the
  project. It does not invent a universal percentage.

At every level, the agent is instructed to keep changes within the task
scope. Review the diff to verify what was actually touched.

A concise security and privacy floor loads at every level; detailed
guidance loads when a task crosses its boundary. Intensity changes how
much supporting guidance loads; it does not waive safeguards that apply
to the task. These instructions guide the agent but cannot guarantee
that every risk is identified. See `content/intensity.md`.

## Versioning

Version bumps are automatic once the local `pre-push` git hook is installed, based on Conventional Commits (see `content/commits.md`): a `fix` commit bumps the patch number, a `feat` commit bumps minor, and a breaking-change marker bumps major. This happens locally, not in CI.

The hook uses the local and remote SHAs from Git's pre-push input and creates a release
commit only when the destination is `refs/heads/main`; pushes to feature
branches do not change `VERSION` or the plugin manifest. Before generating a
release it refuses staged or tracked working-tree changes, so user work cannot
enter the release commit. The commit contains only `VERSION` and generated
`plugins/` files.

One-time setup per machine or fresh clone, from the repository root
(the three scripts are already executable in git, no `chmod` needed):

```bash
cd ironclad  # skip if already at the repository root
./scripts/setup-git-hooks.sh
```

The hook creates its own commit for the version bump and stops the first push so that commit is included; pushing a second time goes through normally.

## Author

**Patrick de Souza Teixeira**
Coordinator of Software Engineering

- LinkedIn: [linkedin.com/in/patrick-de-souza-teixeira](https://www.linkedin.com/in/patrick-de-souza-teixeira/)
- GitHub: [github.com/psteixeira23](https://github.com/psteixeira23)

## License

Ironclad is source-available, not open-source licensed, under the PolyForm
Noncommercial License 1.0.0. Use as a tool in your own work, including paid
work for an employer or client, is permitted by [additional
permissions](ADDITIONAL-PERMISSIONS.md). Selling Ironclad, embedding it in a
paid product, or listing it in a marketplace that charges requires a commercial
license. The treatment of paid services built around Ironclad remains subject
to legal review; see [LICENSE](LICENSE) and [commercial
licensing](COMMERCIAL-LICENSING.md).
Each commercial agreement must define a non-zero royalty percentage and
its calculation basis. The public license includes specified permissions
for certain organizations; see [LICENSE](LICENSE). Earlier releases
distributed under MIT remain under the license included with those copies.
