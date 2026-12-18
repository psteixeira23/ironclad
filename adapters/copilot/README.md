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

The global instructions tell Copilot to search for the matching route,
load only its primary guidance and directly applicable risk overlays, and
open longer detail files only when the task requires them. The financial
context-size regression test measures a fixed 12-file selection and caps
it at 39,212 UTF-8 bytes.
This is a byte count, not a token count. Financial tests are synthetic and
do not establish service effectiveness.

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
  `~/.ironclad` path, run `ironclad init`; it generates the project
  `CLAUDE.md`, `AGENTS.md`, and `.github/muse-instructions.md`.

## Where to check for updates

GitHub's official Copilot documentation is the source of truth for the
CLI instruction path and the support matrix across Copilot products.
