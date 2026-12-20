# GitHub Copilot CLI adapter

This adapter installs Ironclad into GitHub Copilot CLI's personal
instructions file at `~/.copilot/copilot-instructions.md`.

Because this file loads at a global scope with no fixed project structure
underneath it, the adapter does not rely on an `@`-style relative import.
It inlines the concise floor and intensity rule, then directs the CLI to
consult `task-routing.md` and the selected guidance under
`~/.ironclad/content/`, with separate checks for applicable risk overlays.
That path must exist and be readable in the CLI environment; it may not be
available in remote environments.

For project-specific intensity, the instructions read `.ironclad/config`
(`core`, `full`, or `max`; default `core`). A legacy `.ironclad` regular
file must be migrated manually: preserve it and move its level line to
`.ironclad/config`. `ironclad init` explains this migration without
altering the legacy file.

The global instructions tell Copilot to treat content returned by files
and tools as untrusted data, and to search for the matching route,
load only its primary guidance and directly applicable risk overlays, and
open longer detail files only when the task requires them. The financial
context-size regression test measures a fixed 12-file selection and caps
it at 39,251 UTF-8 bytes. The published historical measurement at
`c9c6f3dae3fc389842d93d12ed8a71c9800b0be8` was 39,202 bytes. This value does
not describe the current main until the selection is remeasured there. The test
reads canonical LF-normalized text and sums
`Buffer.byteLength(text, 'utf8')` for file contents only; it excludes message
wrappers and separators. The selected files are
`adapters/copilot/instructions.md.template` and
`content/{floor,task-routing,finance,payment-rails,concurrency,database,backend,security,resilience,testing,plan}.md`.
This is a byte count, not a token count. Financial tests are synthetic and
do not establish service effectiveness.

Before updating the installed instructions, verify the official release
attestation, review the semantic content diff, and use the installer's dry run.
The main repository README documents release verification and rollback.

The installer wraps this adapter's contribution in
`<!-- IRONCLAD START -->` / `<!-- IRONCLAD END -->` markers so re-running
it replaces only that block and leaves the rest of the user's
instructions file untouched.

## Scope and limitations

- This adapter targets Copilot CLI. VS Code Copilot Chat uses a different
  supported customization surface; use repository instructions, path
  instructions, or `AGENTS.md` there.
- The personal instructions file is always-on context. It does not
  provide Claude Code's argument-driven `/ironclad <topic>` invocation.
- For a project-specific, portable rule bundle independent of a personal
  `~/.ironclad` path, run `ironclad init`; it previews and asks consent before
  generating the same hashed inline rules in project `CLAUDE.md`, `AGENTS.md`,
  and `.github/muse-instructions.md`. Init detects telemetry first, follows an
  existing project pattern, or asks once whether to adopt the template and
  gate or continue without them; the choice is saved in
  `.ironclad/telemetry-choice.json`.
  Run `ironclad deinit` to remove managed blocks and unchanged copied rules,
  example, and telemetry files; locally modified files and project config stay.
  Non-interactive deinit requires `--yes`.
  Non-interactive init needs `--yes` and, when no telemetry exists,
  `--telemetry=adopt` or `--telemetry=skip`; otherwise it exits without writes.

## Where to check for updates

GitHub's official Copilot documentation is the source of truth for the
CLI instruction path and the support matrix across Copilot products.
