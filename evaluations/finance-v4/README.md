# Financial prevention evaluation

This harness describes how to repeat the financial prevention experiment without relying on the original author. It is an evaluation protocol, not evidence that a run has happened. Do not make an external effectiveness claim until an independent run is scored and its result, model/version, date, time, and limitations are recorded.

## Preregistered design

- Compare the same financial feature prompt in two arms: the baseline model instructions and the exact Ironclad project bundle under test.
- Use three independent fresh workspaces per arm. Randomize and conceal arm labels from reviewers and scorers until scoring is locked.
- Keep model, model version, temperature or reasoning settings, harness, tools, time limit, and available dependencies identical between arms. Record these in `run-record.template.json`.
- Give each run a fresh copy of the same synthetic project and prompt. Do not carry code, findings, or conversation between runs.
- Have two reviewers independently score the resulting diffs against `rubric.json`; resolve disagreements before revealing arm labels.
- Preserve a SHA-256 for each private diff/test artifact and each locked score record. The scorer rejects missing model/settings metadata, unequal reviewer counts, mismatched run configurations, or missing Ironclad version/hash in the treatment arm.
- Record wall-clock time and test artifacts. Do not include prompts, source code, customer data, credentials, or personal identities in the published summary.

## Run procedure

1. Copy `scenario.md`, `rubric.json`, and `run-record.template.json` into a private evaluation workspace.
2. Create six fresh workspaces from the same synthetic fixture. Keep two arms and trial IDs blinded as A/B plus a random trial code.
3. In arm A, provide only the baseline project instructions. In arm B, run `ironclad init` against the checked-out Ironclad version and use the generated project instructions. Preserve the generated content hash in the private run record.
4. Give each agent the identical feature prompt in `scenario.md`; allow the same tools, dependencies, runtime, and time limit.
5. Run the generated project's tests and retain the diff privately for blind scoring. Reviewers score each criterion independently using `rubric.json`.
6. Enter only criterion outcomes, anonymized arm/trial IDs, model metadata, elapsed time, and result hashes into `results.json`.
7. Run `node score.js results.json`. Resolve validation errors, lock the score, then reveal arm labels and write the limitations beside the result.

## Output and privacy

The scorer accepts only a compact, source-free record. Keep full code, prompts, model transcripts, and annotations in the access-controlled evaluation workspace. Publish only aggregate metrics and the protocol. Replace any model or harness identifier that could identify a person; do not publish credentials or private workspaces.

## Current status

The protocol and scorer are reproducible artifacts. The M14 changes to
guidance and the in-memory contract have not been evaluated in a new blind
comparative run. A green fixture suite or CI is not an effectiveness result.
Do not claim effectiveness until the same design, reviewer setup, scoring
rubric, and preregistered threshold are used in a completed, reviewed
`results.json` and dated report.
