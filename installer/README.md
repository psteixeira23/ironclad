# Installer

`install.js` is a single cross-platform Node.js CLI, no dependencies, that
installs Ironclad's content and per-harness adapters. It runs on macOS, Linux,
and Windows via `node install.js`; PATH handling differs per platform.

## Running it

```bash
cd installer
node install.js
```

You will be prompted to choose which harness(es) to install for: Claude
Code, GitHub Copilot CLI, OpenAI Codex, or all three. Before any files are
changed, the installer asks for a separate confirmation. Only an exact `y`
(case-insensitive) consents; EOF, a blank answer, or a typo cancels without
mutation. Non-interactive installation requires both `--harness` and `--yes`.

For automation, choose explicitly and suppress prompts:

```bash
node install.js --harness all --yes
node install.js --harness claude,codex --dry-run
node install.js --uninstall --dry-run
node install.js --uninstall --yes
```

`--harness` accepts `claude`, `copilot`, `codex`, comma-separated names, or `all`.
`--yes` requires an explicit harness choice and is explicit consent for the
non-interactive install. It accepts the global Claude floor and never edits
shell startup files to change `PATH`. `--dry-run`
prints the managed paths without writing files. `--uninstall` asks before restoring
files unless `--yes` is supplied; it restores only files that still match the
installer's recorded version and preserves locally changed files.

## What it does

1. Prompts for which harness(es) to install.
2. Copies this repository's `content/` directory to `~/.ironclad/content/`
   (created if missing, overwritten if present). This is the canonical
   shared copy every adapter's file-path references point to. Re-running
   the installer refreshes it.
   Longer backend and Pix/card guidance is copied too, but the routing
   instructions load those detail files only for matching tasks.
   It also copies `content/templates/` to `~/.ironclad/templates/`, including
   the ready-to-copy financial telemetry module, native canary test, config,
   and executable gate under `templates/node/`.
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
6. If Claude Code was selected, asks whether to write Ironclad's floor into your
   global ~/.claude/CLAUDE.md, so it applies to every session
   deterministically, not only when Claude Code decides to invoke the
   skill on its own? Only an explicit `y` opts in; blank, EOF, and other
   answers skip it. Yes
   writes (or updates) a demarcated block containing `floor.md`'s text
   into `~/.claude/CLAUDE.md`, loaded by Claude Code on every session;
   no skips that file entirely.
7. On macOS/Linux, asks `Add <bin dir> to your PATH by appending to your
   shell's rc file? [y/N]`. Only an explicit `y` opts in. Yes appends an
   `export PATH=...` line to the detected shell rc file (for example
   `~/.zshrc`); no leaves shell configuration untouched and prints the
   line to add by hand. On Windows, the installer accepts a valid
   `%LOCALAPPDATA%` location and reports whether its bin directory is on
   the current `PATH`; add it through Environment Variables and open a new
   terminal. It does not use `setx`.
8. Running `ironclad init` previews exact paths and inline bytes, asks for
   consent, then creates or updates identical hashed rules in `CLAUDE.md`,
   `AGENTS.md`, and `.github/muse-instructions.md`. It copies canonical rules
   into `.ironclad/ironclad-content/`. Before copying telemetry, init scans
   source and imports for an existing project pattern. If found, it follows
   that pattern. If absent, it asks once to adopt the project template and
   gate or continue without them; the choice is stored in
   `.ironclad/telemetry-choice.json`. Adopted files are placed under
   `telemetry/`, and the gate command is
   `node ./telemetry/verify-telemetry.cjs telemetry/ironclad-telemetry.config.json`.
   Edit the saved `choice` to `adopt` or `skip` and rerun init to change it.
   `ironclad deinit` removes managed instruction blocks and choice state, then
   removes unchanged copied rules, example, and telemetry files. Locally
   modified files and project-owned configuration are preserved with a notice. Non-interactive deinit requires `--yes`.
   In a terminal, init previews the paths and asks whether to proceed. Without
   a terminal, pass `--yes`; for a project without telemetry, also pass
   `--telemetry=adopt` or `--telemetry=skip`. Missing confirmation exits before
   any project files are created.

## Release verification and update rollback

Use releases from the official repository, `https://github.com/psteixeira23/ironclad`.
Each version tag must match the `VERSION` file and point to a commit reachable
from `main`. The release workflow builds a source archive from that commit,
publishes a SHA-256 checksum, and creates a GitHub artifact attestation for the
archive. Verify the attestation before trusting the checksum:

```bash
gh attestation verify ironclad-vX.Y.Z.tar.gz --repo psteixeira23/ironclad
sha256sum --check ironclad-vX.Y.Z.tar.gz.sha256
```

Inspect the verification result's repository, workflow, source ref, and source
commit. A checksum from the same unauthenticated source as the archive does not
authenticate either file. Before updating an installed skill, inspect the
semantic diff of `content/`, adapters, and plugin against the currently
installed verified tag, then inspect the installer's dry run. Do not refresh an
install when provenance verification fails or the change is not understood.

To roll back an update, run the installer from the previous verified release
and select the same harnesses. To remove the installation and restore the
pre-install snapshot, use `node installer/install.js --uninstall --dry-run`,
review its paths, then run `node installer/install.js --uninstall --yes`.
Uninstall restores the original pre-install state; it does not restore the
immediately previous version. The Codex manifest and installer state preserve
local edits according to their documented ownership rules.

Before the first install or uninstall mutation, the installer writes a
0600 recovery journal at `~/.ironclad-install-journal.json` with file
contents and modes, flushes it, then applies the planned changes. A failed
operation rolls back from that journal; if the process stops unexpectedly,
the next explicitly confirmed install recovers the interrupted transaction
before proceeding. The journal is removed after success.

The whole run is designed to be idempotent: running it again updates an
existing install in place instead of duplicating content. A local manifest at
`~/.ironclad/install-state.json` records original contents and installed hashes so
the current installer can safely restore files it captured. It may contain copies
of pre-existing instruction files and is written with mode `0600`. Backups are
captured on the first run of this restore-aware installer; files overwritten by an
older installer run cannot be reconstructed. Review the dry run before uninstalling.
Only files the installer actually changed are recorded as owned. If a file
changes after installation, uninstall preserves it and retains the install
state, including the original backup and installed hash, for every preserved
file; unchanged installed files are restored or removed as recorded.
Rules removed from the canonical source are removed on refresh only when their
installed copy is unchanged.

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
- For an offline mirror, retain the full source or release archive and license
  files. Generate and verify the archive checksum with
  `shasum -a 256 ironclad-<version>.tar.gz > ironclad-<version>.tar.gz.sha256`
  (or `sha256sum` on systems without `shasum`) and compare it with the checksum
  published for that release before installing from the mirror.
- If you only want to refresh the canonical content copy without
  touching any harness's install, enter no valid harness number, then
  explicitly confirm the install. The canonical content and `ironclad`
  CLI command are refreshed, but no Claude Code, Copilot CLI, or Codex
  adapter is installed.
  On macOS/Linux, the installer may then ask whether to add `~/.local/bin`
  to PATH; answer `N` (the default) to leave shell configuration untouched.

## License

The installer and Ironclad content are provided under the PolyForm
Noncommercial License 1.0.0. The license text is included as `LICENSE` in
this package. Commercial sale or monetization requires prior written
permission and a separate signed agreement that specifies a non-zero
royalty percentage and its calculation basis. See the repository's
[`COMMERCIAL-LICENSING.md`](../COMMERCIAL-LICENSING.md).
