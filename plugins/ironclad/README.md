# Sir Clad Engineering Standards

Sir Clad is a plugin edition of the Ironclad skill: a set of
engineering standards, written as Markdown files, that an agent reads
before non-trivial, cross-cutting, or risk-bearing software work.
`SKILL.md` routes each task to the files that apply, using
`task-routing.md`'s table, instead of loading everything at once. Once
installed, invoke it in Claude Code with `/sirclad:ironclad`.

## What is bundled

A baseline of AI-use, language, security, and data-protection rules that
loads for every task (`floor.md`), plus files on architecture, backend,
frontend, database design, concurrency, testing, debugging, refactoring,
commit messages, observability, resilience, mobile, data/ML, operations,
personal-data protection, and code review, each loaded only when the
task at hand matches it. `intensity.md` describes the three levels of
depth the guidance can run at: core, full, and max.

## What this plugin does not include

This plugin ships the skill only. It installs no session hook, runs no
command on install, and does not change how any session starts. The
deterministic reminder that some teams add to a project's own
`CLAUDE.md`, so the skill is read every time rather than left to the
harness's own judgment, is part of the installer in the source
repository, not of this plugin.

## What it executes, sends, and collects

Nothing. The plugin folder holds only Markdown text, one JSON manifest,
and one image; it runs no server, no script, and no hook, and sends no
data anywhere.

## License

PolyForm Noncommercial License 1.0.0. Commercial use such as selling,
paid licensing, monetized distribution, or paid services based on this
plugin requires prior written permission and a separate agreement with
a royalty percentage. See the included `LICENSE` file. Use as a
development tool in your own work, including paid or employer work, is
covered by the included `ADDITIONAL-PERMISSIONS.md` file.

## Source

This is a plugin edition of the Ironclad skill, by Patrick de Souza
Teixeira. The full repository, including the cross-platform installer,
the deterministic project reminder, and adapters for other assistants,
is at https://github.com/psteixeira23/ironclad.

Author: Patrick de Souza Teixeira, [LinkedIn](https://www.linkedin.com/in/patrick-de-souza-teixeira/).
