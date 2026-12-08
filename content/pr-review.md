# Pull Request Review

Multi-lens pull request and diff analysis, inspired by `bmad-review` and grounded in Ironclad's engineering standards.

## Inputs

- **target** (optional): PR number or URL (`123`, `https://github.com/.../pull/123`), branch or commit range (`main..HEAD`, `feature/foo`), or omitted for uncommitted changes (falling back to current branch vs base branch when the working tree is clean).
- **lenses** (optional): comma-separated lens codes (`adversarial`, `edge-case-hunter`, `verification-gap`, `ironclad-checklist`, `structure`, `prose`). Default: all applicable lenses based on changed files (`code` vs `docs`).
- **also_consider** (optional): extra areas or concerns to weigh alongside each lens's normal analysis.
- **output_format** (optional): `json`, `markdown`, or `both` (default: `both`).
- **report_path** (optional): file path to write the final report; when omitted, present in chat.

## Execution

1. **Stage the diff and claims separately.**
   Run `ironclad pr-review [target] --json` (or `git diff` / `gh pr diff` if the `ironclad` binary is not on `PATH`) to stage:
   - `diff.patch`: the unified diff (never includes PR description or commit messages).
   - `claims.md`: the PR title, body, and commit messages, staged separately so only `edge-case-hunter` sees them, and only after path tracing.
   - `changed-files.txt`: the list of changed files.
   If the diff is empty, report that there is nothing to review and stop.

2. **Select lenses.**
   - `adversarial` (`pr-review-adversarial.md`): hunts for what is missing or wrong (`code` and `docs`).
   - `edge-case-hunter` (`pr-review-edge-cases.md`): mechanical path tracer, deletion check, and isolated `claims.md` falsification (`code` or behavioral docs).
   - `verification-gap` (`pr-review-verification-gap.md`): altered behavior that could regress without a test failing (`code` only).
   - `ironclad-checklist` (`pr-review-checklist.md` + `review-checklist.md` + `task-routing.md` domain overlays): correctness, security, concurrency, database, architecture, and LGPD checks (`code`).
   - `structure` and `prose` (`pr-review-editorial.md`): structural density and copy-editing (`docs` only, with `prose` running after `structure` and receiving its findings).
   If the caller named specific lenses, run only those; otherwise run every applicable lens based on `changedFiles` / `contentClasses` in `manifest.json`.

3. **Announce the plan** in one line: target, number of changed files, and lenses about to run.

4. **Run independent lenses.**
   When subagents are available, launch all selected lenses in parallel. Give each lens:
   - Its lens specification file and any `also_consider` areas.
   - The path to `diff.patch` (never inline `claims.md`).
   - For `edge-case-hunter` only: the path to `claims.md`, marked to remain unread until Step 4.
   - The constraint: return only the JSON findings array, with no severity or priority labels.
   When subagents are unavailable, run each lens sequentially, completing one before starting the next.

5. **Run dependent lenses.**
   If `prose` is selected alongside `structure`, run `prose` after `structure` completes and pass `structure` findings into it.

6. **Verify and triage findings.**
   Before presenting results, verify each non-`verification-gap` finding against surrounding code (callers, upstream guards, type constraints):
   - Confirm whether the alleged condition is actually reachable and unwanted.
   - Do not dismiss or accept finding B merely because it looks similar to finding A; verify each finding independently.
   - Drop findings disproved by surrounding code (record a brief note of what disproved them if useful), keeping verified findings intact.

7. **Assemble and present.**
   Combine all verified findings into one JSON array (you can validate and render the report with `ironclad pr-review --assemble <findings.json>`). Keep every lens's findings: overlap across lenses is signal, not duplication; note cross-lens overlap in the markdown summary rather than deduplicating.

## Canonical output shape

Each finding is an object with:

- `lens`: lens code (`adversarial`, `edge-case-hunter`, `verification-gap`, `ironclad-checklist`, `structure`, `prose`)
- `location`: `file:line-range` (or `file:line` / `general`)
- `trigger_condition`: one-line description of the problem or exposing condition
- `guard_snippet`: concrete fix, guard, or test to add
- `potential_consequence`: what goes wrong if shipped as-is

Lenses may include extra fields (`kind`/`confidence` for deletion or claim findings; `gap_shape`/`consumer` for verification-gap findings). Do not assign severity, priority, or ranking. `[]` is valid when a lens finds nothing.

Present per `output_format`:
- `json`: raw JSON array in a fenced `json` block.
- `markdown`: grouped by lens, one short block per finding, one line for clean lenses, and a cross-lens overlap note if multiple lenses flagged the same location.
- `both`: markdown report followed by the canonical JSON array.

If `report_path` is set, write the formatted report there as well.

Related: `review-checklist.md`, `pr-review-adversarial.md`, `pr-review-edge-cases.md`, `pr-review-verification-gap.md`, `pr-review-checklist.md`, `pr-review-editorial.md`, `task-routing.md`.
