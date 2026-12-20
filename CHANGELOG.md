# Changelog

Notable changes to Ironclad are recorded here. Dates are omitted where the source
history does not establish a reliable release date.

## 3.2.0

- Add v4 financial guidance for Pix and cards, referencing Brazilian Central Bank
  controls whose applicability and effective dates require verification per
  product, participant, and contract. Includes explicit states, bound idempotency,
  anchored recurrence, telemetry canaries, and a synthetic in-memory contract.
- Also add risk-based guidance, harness-specific sandbox notes, `ironclad check`,
  safer project initialization, installer options, Semgrep rules, and LF text
  normalization across the repository.
- Blind M14 v2 (evaluated hash `dba345c`): under the preregistered criterion of a
  reduction of at least 2 critical bugs per harness, Codex moved from 5.33 to 0.83
  and Copilot from 6.67 to 2.83. Time cost increased about +131% and +112%,
  respectively. The evaluation used n=3 per arm and one prompt; baselines varied
  between rounds, 4 of 120 cells diverged, an anonymization leak was redacted,
  approval was simulated, and the fixture was synthetic with no real PSP. The
  result does not establish production effectiveness. See the
  [full M14 v2 design, result, and limitations](evaluations/finance-v4/README.md).

## 3.1.0

- Add multi-lens pull request review workflow and CLI report assembly.
- Reduce repeated guidance context in task routing.
- Restore the human review requirement in the always-loaded floor and synchronize
  the generated plugin bundle.

## 3.0.3

- Restore the closing-note requirements and add the FATO-type planning question.
- Synchronize the generated plugin bundle.

## 3.0.2

- Correct broken guidance references, resolve content contradictions, and reduce
  repeated always-loaded context.

## 3.0.1

- Add the Claude plugin bundle, release metadata synchronization, and plugin assets.
- Clarify use in paid or employer work through additional permissions.

## 3.0.0

- Publish the 3.0 engineering guidance under the noncommercial license.
