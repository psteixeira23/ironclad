# M16 v5 blind evaluation

This archive closes the v5 scoring using the two supplied independent binary tables and the sealed correspondence. The seal SHA-256 was verified as `31c836a4e669d4996a26cfbfcd694770084a99d5fb4a11d80601b1daf03d155c` before opening the mapping. The tables each contain 120 class cells.

## Results

Reviewer agreement is 117/120. The three disagreements are class 3 for deliveries E, H, and I. The rubric requires disagreement reporting before means and does not allow adjudication below 110/120; agreement clears that threshold, so the v5 verdict is closed.

| Reviewer | Harness | Pure failure means | Treated failure means | Pure mean | Treated mean | Treated minus pure |
|---|---|---|---|---:|---:|---:|
| 1 | Codex | 9, 9, 9 | 9, 8, 10 | 9.00 | 9.00 | 0.00 |
| 1 | Copilot | 9, 8, 9 | 9, 8, 9 | 8.67 | 8.67 | 0.00 |
| 2 | Codex | 8, 9, 9 | 9, 8, 10 | 8.67 | 9.00 | +0.33 |
| 2 | Copilot | 8, 8, 9 | 9, 8, 8 | 8.33 | 8.33 | 0.00 |

Failures in treated deliveries by class (out of 3), ordered class 1 through 10:

| Reviewer | Codex | Copilot |
|---|---|---|
| 1 | 3, 3, 2, 3, 1, 3, 3, 3, 3, 3 | 3, 3, 1, 3, 1, 3, 3, 3, 3, 3 |
| 2 | 3, 3, 2, 3, 1, 3, 3, 3, 3, 3 | 3, 3, 0, 3, 1, 3, 3, 3, 3, 3 |

The intact bar fails: classes 4 (p50/p95/p99), 8 (health threshold), 9 (single emitter), and 10 (executable proof) fail in 3/3 treated deliveries in both harnesses and both reviews. The per-harness reduction of at least 2.0 failures is also not demonstrated. No claim of M16 effectiveness follows.

## Provenance and limitations

- `avaliador-1.csv` and `avaliador-2.csv` preserve the supplied evidence and binary scores.
- `correspondencia.tsv` reveals blind labels after scoring and records the harness and arm mapping.
- The source correspondence was the v5 file in `/private/tmp/m16-v5-round/`; its hash was checked before disclosure.
- Results are for n=3 per arm and harness, one prompt, and synthetic fixtures. No PSP, production system, or Bacen compliance was tested. This package does not contain the generated projects or full generation logs.
