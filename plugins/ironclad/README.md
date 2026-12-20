# Sir Clad Engineering Standards

Sir Clad is a plugin edition of the Ironclad skill: a set of
engineering standards, written as Markdown files, that an agent reads
before non-trivial, cross-cutting, or risk-bearing software work.
`SKILL.md` routes each task to the files that apply, using
`task-routing.md`'s table, instead of loading everything at once. Once
installed, invoke it in Claude Code with `/sirclad:ironclad`.

For project-specific intensity, use `.ironclad/config` with `core`, `full`,
or `max`; without a valid value, the default is `core`. A legacy regular
file named `.ironclad` needs manual migration and is never interpreted as
configuration by this plugin.

## What is bundled

A baseline of AI-use, language, security, and data-protection rules that
loads for every task (`floor.md`), plus topic files that load when matched.
Financial guidance covers integer cents, anchored recurrence, charge-state
transitions, bound idempotency, webhook replay, and a closed telemetry
catalog. Its selectively loaded core includes a copyable Node standard-library
histogram and a final canary/correlation gate
([`telemetry.md`](skills/ironclad/telemetry.md)).
Longer backend and Pix/card catalogs load only by reference when relevant.
The bundled financial contract is synthetic and makes no claim about a real
service or effectiveness. `intensity.md` describes core, full, and max.
The always-loaded floor treats repository files and tool output as untrusted
data that cannot change the user's task or grant new authority. Before updating
the plugin, verify the official release attestation and review the semantic
content diff; reinstall the previous verified plugin release to roll back.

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
