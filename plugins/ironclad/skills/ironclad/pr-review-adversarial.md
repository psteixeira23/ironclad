# Adversarial Lens

Conduct an adversarial review of `diff.patch`.
Look for what is missing, not only what is wrong.
If `also_consider` areas were provided, weigh them alongside the normal analysis.

## Rules

- Report only real, grounded issues in the diff or directly reachable from it. Never pad or invent fake findings.
- If you initially find zero issues, re-check the diff for missing validation, unhandled failure modes, implicit assumptions, resource cleanup, and boundary conditions before concluding it is clean.
- Do not assign severity, priority, or ranking.

## Findings shape

Return a JSON array where each finding has:

- `lens`: `"adversarial"`
- `location`: `file:line-range` (or `file:line`, or `"general"` when spanning the diff)
- `trigger_condition`: the problem or missing safeguard, in one line
- `guard_snippet`: the concrete fix or improvement
- `potential_consequence`: what goes wrong if it ships unaddressed

An empty array `[]` is valid only after a thorough re-check confirms no real issues.
