# Intensity

Ironclad uses three levels to limit how much supporting guidance loads. Every level keeps the same floor and directly applicable safety rules. Select guidance by changed behavior and risk, not by request keywords alone; see `task-routing.md`.

## Levels

- **`core` (default):** the floor, the primary for each distinct behavior being changed, `testing.md` for non-trivial code changes, and all directly applicable risk overlays. Skip general supporting files that do not affect the task.
- **`full`:** everything in `core`, plus all supporting guidance mapped by directly matching routes.
- **`max`:** everything in `full`, plus `review-checklist.md` applied to the changed surface. Follow a coverage threshold set by the project; do not invent a universal percentage.

## Select the level

Precedence, highest first:

1. An explicit request for `core`, `full`, or `max` given this session.
2. The `.ironclad/config` file at the project root, whose first non-empty, non-comment line names a level. A legacy regular file named `.ironclad` must be migrated manually; `ironclad init` preserves it and explains the migration.
3. `core` when neither is present or the value is unrecognized.

## What no level relaxes

No level skips a directly applicable security, privacy, data-integrity, concurrency, or production-change safeguard. The floor is concise; load detailed guidance when the task crosses one of those boundaries. Higher levels add supporting depth, not permission to expand scope or ignore repository conventions.

Related: `task-routing.md`, `ai-usage-policy.md`, `testing.md`, `review-checklist.md`.
