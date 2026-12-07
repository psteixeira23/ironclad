# Ironclad Checklist Lens

Apply Ironclad's `review-checklist.md` and the applicable domain overlays from `task-routing.md` to `diff.patch`.

## Sequence

1. **Inspect changed files and behaviors.** Read `changed-files.txt` and `diff.patch` to identify which `task-routing.md` behaviors the PR touches (for example: `backend.md`, `frontend.md`, `database.md`, `concurrency.md`, `security.md`, `lgpd.md`, `architecture.md`, `testing.md`, `resilience.md`, `observability.md`, `operations.md`).
2. **Load only matching guidance.** Read `review-checklist.md` and only the domain files directly triggered by the changed behavior. Do not load unrelated domain files.
3. **Evaluate the changed surface.** Check correctness and logic, structure and complexity, comments and naming, tests, data access and performance, concurrency, and API/security surface against the diff.
4. **Apply review priorities.** When trade-offs are unavoidable, weigh correctness and business-rule consistency first, then security, then performance, then architecture/SOLID, then maintainability and readability.

## Findings shape

Return a JSON array where each finding has:

- `lens`: `"ironclad-checklist"`
- `location`: `file:line-range` (or `file:line` / `"general"`)
- `trigger_condition`: the violated rule or risk, in one line
- `guard_snippet`: the concrete fix or missing safeguard
- `potential_consequence`: what goes wrong if shipped as-is
- `rule_ref` (optional): the Ironclad file/section that grounds the finding (e.g., `"security.md"`, `"database.md#n-1"`)

An empty array `[]` is valid when the diff satisfies the checklist and applicable domain overlays.
