# Installer

`install.js` is a single cross-platform Node.js CLI, no dependencies, that
installs Ironclad's content and per-harness adapters. It runs identically
on macOS and Windows via `node install.js`.

## Running it

```bash
cd installer
node install.js
```

You will be prompted to choose which harness(es) to install for: Claude
Code, GitHub Copilot CLI, OpenAI Codex, or all three.

## What it does

1. Prompts for which harness(es) to install.
2. Copies this repository's `content/` directory to `~/.ironclad/content/`
   (created if missing, overwritten if present). This is the canonical
   shared copy every adapter's file-path references point to. Re-running
   the installer refreshes it.
3. **Claude Code**: creates `~/.claude/skills/ironclad/`, writes
   `SKILL.md` from the adapter template, and copies every `content/*.md`
   file into that same folder.
4. **GitHub Copilot CLI**: writes or updates
   `~/.copilot/copilot-instructions.md`, wrapping Ironclad's
   contribution in `<!-- IRONCLAD START -->` / `<!-- IRONCLAD END -->`
   markers so re-running the installer replaces only that block and
   leaves the rest of the file untouched. This adapter targets Copilot
   CLI; see `adapters/copilot/README.md` for its scope and
   remote-environment limitation.
5. **OpenAI Codex**: installs a native skill at
   `~/.agents/skills/ironclad/`, copies the canonical guidance beside its
   `SKILL.md`, and merges a concise floor and selective trigger into
   `~/.codex/AGENTS.md`. It refuses to overwrite an unowned skill and
   preserves modified and untracked files in an Ironclad-owned skill.
   The installer warns at 30 KiB; Codex documents a size cap for loaded
   instruction files but does not specify its exact value on that page.
6. If Claude Code was selected, prompts `Write Ironclad's floor into your
   global ~/.claude/CLAUDE.md, so it applies to every session
   deterministically, not only when Claude Code decides to invoke the
   skill on its own? [Y/n]`, defaulting to yes on an empty answer. Yes
   writes (or updates) a demarcated block containing `floor.md`'s text
   into `~/.claude/CLAUDE.md`, loaded by Claude Code on every session;
   no skips that file entirely.
7. Prompts `Add <bin dir> to your PATH by appending to your shell's rc
   file? [y/N]`, defaulting to no on an empty answer. Yes appends an
   `export PATH=...` line to the detected shell rc file (for example
   `~/.zshrc`); no leaves shell configuration untouched and prints the
   line to add by hand.

The whole run is idempotent: running it again updates an existing install
in place instead of duplicating content.

At the end, it prints a summary of what was installed, where, and for
which harness(es), followed by a clear "✓ Ironclad installed
successfully." line.

## Files

- `install.js`: the CLI itself.
- `banner.txt`: the ASCII banner printed at startup, kept as plain text
  rather than embedded in `install.js` so it stays editable without
  touching code. If this file is missing, the installer falls back to
  the plain word "IRONCLAD" instead of failing.
- `package.json`: no runtime dependencies; only used so `npm install`
  has something valid to check.

## Notes

- No project-specific configuration is required; everything installs at
  the current user's home-directory scope, so it applies across every
  project that user opens (not other users on the same machine).
- If you only want to refresh the canonical content copy without
  touching any harness's install, run the installer and answer with no
  valid harness number. The canonical content and `ironclad` CLI command
  are refreshed, but no Claude Code, Copilot CLI, or Codex adapter is installed.
  On macOS/Linux, the installer may then ask whether to add `~/.local/bin`
  to PATH; answer `N` (the default) to leave shell configuration untouched.

## License

The installer and Ironclad content are provided under the PolyForm
Noncommercial License 1.0.0. The license text is included as `LICENSE` in
this package. Commercial sale or monetization requires prior written
permission and a separate signed agreement that specifies a non-zero
royalty percentage and its calculation basis. See the repository's
[`COMMERCIAL-LICENSING.md`](../COMMERCIAL-LICENSING.md).
