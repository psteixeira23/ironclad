# Financial prevention evaluation

This page records the completed blind M14 v2 evaluation. Its summary is also
published in the [3.2.0 changelog](../../CHANGELOG.md).

This harness describes how to repeat the financial prevention experiment without relying on the original author and records the public aggregate result of M14 v2. It does not establish production effectiveness. Do not make broader effectiveness claims without independent replication and review.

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

## M14 v2 result

- Evaluated Ironclad hash: `dba345c`.
- Design: blind comparative evaluation using the preregistered protocol above,
  with three runs per arm and one financial feature prompt.
- Preregistered pass criterion: at least 2 fewer critical bugs per harness.
- Codex pure baseline: 5.33 to Ironclad 0.83 critical bugs (reduction 4.50).
- Copilot pure baseline: 6.67 to Ironclad 2.83 critical bugs (reduction 3.84).
- Time cost: about +131% for Codex and +112% for Copilot.

### M14 v2 provenance archive

The raw wall-clock durations and the sealed blind-ID mapping are now archived in
[`raw-times-m14-v2.csv`](raw-times-m14-v2.csv) and
[`correspondence-m14-v2.csv`](correspondence-m14-v2.csv). These files were copied
from the local M14 v2 operator records; they contain 12 synthetic delivery IDs,
harness/arm/round labels, and elapsed seconds. They contain no generated source,
transcripts, credentials, or personal data. Independent reconstruction from the
timing rows gives approximate treatment overhead of +130% for Codex and +112%
for Copilot, consistent with the rounded +131% and +112% figures reported above.
Per-delivery blinded scores and the two reviewers' scoring sheets were not found
in the local M14 v2 artifacts, so those cannot be independently recomputed from
this archive.

### Limitations

- n=3 per arm; one prompt, so results do not establish general effectiveness.
- Baseline scores varied between rounds.
- 4 of 120 scored cells diverged.
- An anonymization leak was redacted.
- Approval was simulated.
- The fixture was synthetic and did not use a real PSP.
- This evaluation makes no claim about production effectiveness, regulatory
  compliance, or real-PSP behavior.
