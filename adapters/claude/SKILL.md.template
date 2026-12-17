---
name: ironclad
description: "Use for non-trivial, cross-cutting, or risk-sensitive engineering work, including security, financial and payment flows, migrations, concurrency, operations, mobile, data/ML, shell, infrastructure, and code review. Skip routine isolated edits. Also use when the user invokes /ironclad or specifies an intensity level."
---

# Ironclad

Ironclad is a set of engineering standards, bundled alongside this file as
individual Markdown files in this same skill folder, including
`task-routing.md`, the table this skill uses to decide what to read. This
skill file routes to them; it does not duplicate their content.

## Read only what applies

Read `floor.md` only if it is not already in context. Search
`task-routing.md` for the changed behavior and equivalent terms; read the
matching route and applicable risk overlays, not the whole table. Load
only the selected primary guidance. The floor already contains the full
language rule and most of the AI-use policy.

## Selecting the intensity level

Ironclad runs at one of three intensity levels, `core`, `full`, or
`max`, described in `intensity.md`. The level controls how much of the
adjustable, craft-depth guidance you load; it never drops `floor.md`,
which loads at every level regardless of the task.

Determine the active level, highest precedence first:

1. An explicit `/ironclad core`, `/ironclad full`, or `/ironclad max`
   typed this session.
2. The `.ironclad/config` file at the project root whose first non-empty,
   non-comment line names a level. A legacy `.ironclad` regular file needs manual migration; `ironclad init` preserves it and explains how to move its level line.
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

## When invoked automatically

When the skill is invoked automatically, continue past the index: choose
the active level, apply the matching routes, and preserve repository
conventions. Follow `plan.md` when the plan-first rule applies. Apply
`before-reporting.md` after engineering work that changed or verified
code.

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

## `/ironclad review`

Read `review-checklist.md` and apply it to the current diff or recently
changed files.

## `/ironclad pr-review`

Read `pr-review.md` and run the multi-lens pull request review workflow
(staging diff and claims separately via `ironclad pr-review`, running
the review lenses, and assembling the canonical JSON and Markdown report).
