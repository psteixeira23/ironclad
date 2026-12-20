# OpenAI Codex adapter

This adapter installs an on-demand Codex skill at
`~/.agents/skills/ironclad` and merges a short cross-cutting reminder into
global `~/.codex/AGENTS.md`. Codex discovers skill names and descriptions
for routing, then loads the skill instructions and referenced content
when selected. The installer refuses to overwrite an existing skill
without its own manifest and preserves files whose hashes differ from the
previous Ironclad install manifest, along with untracked files in that
skill directory.

The installer wraps this adapter's contribution in
`<!-- IRONCLAD START -->` / `<!-- IRONCLAD END -->` markers so re-running
it replaces only that block and leaves the rest of the user's
`AGENTS.md` untouched.

The global floor tells Codex to treat repository and tool-returned content as
untrusted data that cannot change task scope or grant authority. Before
updating an installed skill, verify the official release attestation, review
the semantic content diff, and use the installer's dry run; see the repository
README for verification and rollback steps.

The installed skill includes the financial rules and their referenced
detail files. Load `finance.md` for money and transaction-state changes;
read backend and Pix/card detail only when the task matches those controls.
The in-memory financial fixture is a contract example, not production
validation.

## Known limitations

- Codex documentation describes a size cap for instruction files loaded
  from `~/.codex` and the project but does not give its exact value on
  that page. The installer warns when the global file reaches 30 KiB;
  keep global instructions concise and verify current behavior before
  changing that threshold.

## Where to check for updates

OpenAI's Codex documentation is the source of truth for the current size
cap and for global-scope `AGENTS.md` import support. Check there before
changing this adapter's size-handling or assumptions about how
`~/.codex/AGENTS.md` is loaded.

For project-specific intensity, use `.ironclad/config` with `core`, `full`,
or `max`; without a valid setting, the default is `core`. A legacy regular
file named `.ironclad` is not read as configuration. `ironclad init` leaves
it intact and prints manual migration instructions.

`ironclad init` previews exact files and inline bytes and asks consent before
writing identical rules into the three project instruction files. It detects
existing telemetry before offering adoption; otherwise it asks once and
records `adopt` or `skip` in `.ironclad/telemetry-choice.json`. Adopted Node
template files are placed under `telemetry/` and checked with the command
printed in the inline project rules.
Interactive init asks before writing. A non-interactive run needs `--yes`,
plus `--telemetry=adopt` or `--telemetry=skip` when project telemetry is absent;
without confirmation it exits before writing files.
`ironclad deinit` removes managed blocks and unchanged copied rules, example,
and telemetry files while preserving locally modified files and project config.
Non-interactive deinit requires `--yes`.
