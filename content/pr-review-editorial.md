# Editorial Lenses (`structure` and `prose`)

Editorial review for documentation, Markdown, and specification files changed in `diff.patch` (skipped when the PR changes no documentation files). Content and technical facts are sacrosanct: critique only organization, clarity, and expression.

## Pass 1: `structure` (runs first)

Evaluate changed documentation files for structural density and clarity:
- Sections that do not serve the document's stated purpose.
- True redundancy (identical information repeated without reinforcement value).
- Buried critical information, premature detail, or missing scaffolding.
- Scope violations (content belonging in a different document).

Tag each finding's `guard_snippet` with an action (`CUT`, `MERGE`, `MOVE`, `CONDENSE`, `QUESTION`, or `PRESERVE`).

## Pass 2: `prose` (runs after `structure`)

Runs after `structure`, receiving `structure` findings as input:
- Skip passages already tagged `CUT` by `structure`, and attach fixes in `MERGE`d passages to the surviving location.
- Skip code blocks, frontmatter, and structural markup.
- Preserve the author's voice and intentional technical terminology; fix only communication issues that impede comprehension (ambiguity, hedging, broken parallelism, inconsistent terminology) with the smallest edit.

## Findings shape

Return a JSON array where each finding has:

- `lens`: `"structure"` or `"prose"`
- `location`: `file:line-range` or `file:section`
- `trigger_condition`: the structural or prose issue, in one line
- `guard_snippet`: concrete editorial action (`CUT`/`MERGE`/minimal rewrite)
- `potential_consequence`: how the issue hurts reader comprehension or maintainability

An empty array `[]` is valid when documentation changes are clear and well-structured.
