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
- Blind M14 v2: Codex 5.33 to 0.83 and Copilot 6.67 to 2.83 critical bugs; the
  predeclared reduction of at least 2 was met in both harnesses. Limits: n=3, one
  prompt, baselines varied between rounds, time overhead +131% and +112%, and a
  synthetic fixture without a real PSP.
- These results do not establish production effectiveness, regulatory compliance,
  or real-PSP behavior.

## 3.0.0

- Publish the 3.0 engineering guidance under the noncommercial license.

## 3.0.1

- Add the Claude plugin bundle, release metadata synchronization, and plugin assets.
- Clarify use in paid or employer work through additional permissions.

## 3.0.2

- Correct broken guidance references, resolve content contradictions, and reduce
  repeated always-loaded context.

## 3.0.3

- Restore the closing-note requirements and add the FATO-type planning question.
- Synchronize the generated plugin bundle.

## 3.1.0

- Add multi-lens pull request review workflow and CLI report assembly.
- Reduce repeated guidance context in task routing.
- Restore the human review requirement in the always-loaded floor and synchronize
  the generated plugin bundle.
