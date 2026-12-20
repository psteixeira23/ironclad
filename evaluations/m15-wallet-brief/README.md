# M15 blind evaluation: digital wallet

This evaluation publishes the consolidated blind scoring supplied in the local scoring record. It is a synthetic, in-memory digital-wallet fixture. It does not establish PSP or production effectiveness.

## Design and criterion

- Twelve anonymized deliveries: three pure and three Ironclad-treated for each of Codex and Copilot.
- Two independent reviewers scored each delivery blind to arm and harness, using the binary ten-class rubric in [`rubric.csv`](rubric.csv). One failure is recorded as `1` for a class; a pass is `0`.
- Preregistered criterion: at least 2.0 fewer critical bugs on average per harness in the treated arm, for both harnesses.
- Pure means without Ironclad, not a model without other instructions.
- Recorded CLI versions: Codex CLI 0.173.0 and GitHub Copilot CLI 1.0.128. The preserved package does not establish the exact original brief or evaluated Ironclad hash.
- The experiment used one new digital-wallet brief, a synthetic fixture, no real PSP, and no production deployment.

The exact original brief was not preserved in the available artifact package; only its identification as a new digital-wallet brief is available. The experiment therefore cannot be independently rerun from this publication alone.

## Results

| Harness | Pure mean | Ironclad mean | Reduction | Mean elapsed time, pure | Mean elapsed time, Ironclad | Time overhead |
|---|---:|---:|---:|---:|---:|---:|
| Codex | 4.83 | 2.33 | 2.50 | 132.0 s | 154.7 s | about +17% |
| Copilot | 5.83 | 2.83 | 3.00 | 142.7 s | 224.0 s | about +57% |

The criterion was met in both harnesses. Reviewer agreement was 105/120 binary cells. The primary divergence was class 9 pagination stability: reviewer 2 treated offset pagination, including an offset encoded as a cursor, as unstable under concurrent insertion, while reviewer 1 required an additional validation or statement-content defect. Other recorded disagreements concerned authorization/isolation in B, C, and D; state transition in D; and linked idempotency in I. Class 8 had no scored failures in any delivery.

The supplied score record reports 67/67 existing tests passing. This is a report of that experiment's tests; this publication does not rerun the original private workspaces.

## Provenance and privacy

- [`scores.csv`](scores.csv) preserves both reviewers' 120 binary cells, with concise anonymized keys.
- [`correspondence.csv`](correspondence.csv) maps each blind delivery ID to harness, arm, and round.
- [`raw-times.csv`](raw-times.csv) contains the operator-recorded elapsed seconds for all twelve deliveries.
- [`blind-scoring-source.md`](blind-scoring-source.md) preserves the supplied consolidated scoring text.

Before the reviewers scored the work, the coordinator found a synthetic provider-secret value in three files of delivery H that included its source round name. That value was replaced consistently in the three files; the reviewers did not see it. Package names had already been normalized by the operator. Hidden startup files were not collected. These are deviations and limitations of the original evaluation.

The files published here contain anonymized synthetic delivery IDs, class scores, harness/arm/round mapping, and elapsed time. They do not contain generated source, transcripts, credentials, or personal data. Aggregates can be recomputed from the CSV files; the exact brief and private execution artifacts are unavailable.
