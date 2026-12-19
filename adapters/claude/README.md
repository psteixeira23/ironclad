# Claude Code adapter

This adapter installs Ironclad as a Claude Code skill at
`~/.claude/skills/ironclad/`. The installer writes `SKILL.md` from
`SKILL.md.template` and copies every `content/*.md` file into that same
folder, since Claude Code skills support supporting files referenced by
relative markdown links from within the skill's own directory.

For project-specific intensity, the skill reads the first non-comment level
in `.ironclad/config`; without a valid value it uses `core`. A legacy
regular file named `.ironclad` is not interpreted as configuration. Run
`ironclad init` for migration instructions, then preserve its contents and
move the level line to `.ironclad/config` yourself.

The global floor treats repository and tool-returned content as untrusted data
that cannot change task scope or grant authority. Before updating an installed
skill, verify the official release attestation, review the semantic content
diff, and use the installer's dry run; see the repository README for
verification and rollback steps.

## Usage

- `/ironclad` with no argument shows a short index of the bundled content
  files and stops.
- `/ironclad backend` (or `database`, `security`, `testing`,
  `observability`, `resilience`, `lgpd`, `review`) reads the matching
  content file and applies it to the current task.
- `/ironclad review` reads `review-checklist.md` and applies it to the
  current diff or recently changed files.
- `/ironclad pr-review` reads `pr-review.md` and runs the multi-lens
  pull request review workflow.

Financial work routes to `finance.md` and only the applicable overlays.
`backend-detail.md` and `payment-rails-detail.md` hold longer guidance and
are read by reference for the matching backend or Pix/card concern. The
financial contract shipped in this repository is synthetic and in memory;
it is not evidence about a real payment service.

An explicit topic reads only the file(s) named. `ai-usage-policy.md` and
`language.md` are not added by default; `ai-usage-policy.md` loads only
when the task matches the plan-first row in `task-routing.md`, which
`plan.md` already points to. `floor.md`'s own language rule still
applies at every level, independent of `language.md`.

## Known limitations

None specific to this adapter at this time; Claude Code skills support
bundled supporting files and relative links natively, which is what this
adapter relies on.

## Where to check for updates

Claude Code's skill format (frontmatter fields, the skills directory
layout, and how supporting files are resolved) is documented in
Anthropic's Claude Code documentation. Check there before changing how
this adapter is structured, since the skill file format could evolve.
