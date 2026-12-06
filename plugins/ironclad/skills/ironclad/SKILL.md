---
name: ironclad
description: Cross-language engineering guidance for non-trivial, cross-cutting, or risk-bearing software work, including application code, libraries, scripts, pipelines, native apps, configuration, CI/CD, and architecture.
when_to_use: >-
  Trigger for non-trivial, cross-cutting, or risk-bearing engineering work across languages and paradigms, including migrations, security, concurrency, operations, mobile, data/ML, shell, infrastructure, and code review. Routine isolated changes with clear repository conventions do not need the full guidance. Also trigger when the user types /ironclad or an explicit intensity level.
---

# Ironclad

Ironclad is a set of engineering standards, bundled alongside this file as
individual Markdown files in this same skill folder, including
`task-routing.md`, the table this skill uses to decide what to read. This
skill file routes to them; it does not duplicate their content.

## How to decide what to read

Read `floor.md`, bundled alongside this file, only if it is not already
in context: the installer's global `~/.claude/CLAUDE.md` block normally
puts it there once per session, so re-reading it on every invocation
would be a second, redundant load, check before reading. It is the
always-on floor, cross-cutting at every level, regardless of whether you
read it here or it arrived with the session. Then consult
`task-routing.md` to map the task at hand to the file(s) that apply;
only `security.md` and `lgpd.md` reload in full through a row there,
`floor.md`'s sections are the whole rule for `language.md` and most of
`ai-usage-policy.md`.

## Selecting the intensity level

Ironclad runs at one of three intensity levels, `core`, `full`, or
`max`, described in `intensity.md`. The level controls how much of the
adjustable, craft-depth guidance you load; it never drops `floor.md`,
which loads at every level regardless of the task.

Determine the active level, highest precedence first:

1. An explicit `/ironclad core`, `/ironclad full`, or `/ironclad max`
   typed this session.
2. An `.ironclad` file at the project root whose first non-empty,
   non-comment line names the level.
3. The default, `core`, if neither is present.

Then apply it when reading `task-routing.md`: at `core`, read the
primary for each distinct behavior, `testing.md` for non-trivial code
changes, and directly applicable risk overlays; at `full`, also read all
supporting files for matching rows; at `max`, apply
`review-checklist.md` to the changed surface and follow the project's
existing coverage threshold. An unrecognized level falls back to
`core`.

## When the user types `/ironclad` with no argument

List the `.md` files in this folder, each with its first heading and
first sentence, then stop. This is a deliberate request to see what is
available, not a request to apply a rule yet.

## When you are invoking this skill yourself, automatically

Do not stop at the index in this case, that behavior is reserved for a
user typing the bare command. Determine the active level, then use
`task-routing.md` to select guidance for the behavior being changed. At
`core`, read each primary plus `testing.md` for non-trivial code and all
directly applicable risk overlays; at `full`, add supporting files for
matching routes; at `max`, apply `review-checklist.md` to the changed
surface and follow the project's existing coverage threshold. Preserve
the repository's language, paradigm, and tools. If a task is ambiguous
or high-impact under `ai-usage-policy.md`, read `plan.md` and follow its
alignment process before coding. Apply `before-reporting.md` when
reporting engineering work that changed or verified code; use the
closing-note rule for engineering work, not bare index or information
requests.
## When an explicit topic or command argument is given

A topic is any `.md` file name in this folder, by its base name without
the extension (`review` maps to `review-checklist.md`). Read only the file(s) named and apply them to
the current task; multiple topics may be given together, for example
`/ironclad backend database`. Do not also load `ai-usage-policy.md` or
`language.md` just because a topic was supplied; `ai-usage-policy.md`
loads only when the task matches the plan-first row in
`task-routing.md`, which `plan.md` already points to.

`plan` reads `plan.md` (which points to `ai-usage-policy.md`) and runs
the alignment protocol: ask one question at a time, resolve only what
changes the implementation, then present the short plan and stop for an
explicit go-ahead before writing any code. `core`, `full`, and `max`
only set the active level (see above); the task continues normally.
