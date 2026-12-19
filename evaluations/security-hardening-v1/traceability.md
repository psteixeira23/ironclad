# Security hardening v1 traceability

Evidence for the original findings was checked against base commit
`c9c6f3dae3fc389842d93d12ed8a71c9800b0be8` with `git show <base>:<path>` before
editing. Line numbers below refer to that base revision and correspond to the
audit's cited ranges. Current verification is automated by
`installer/test/security-hardening.test.js`, `content-guidance.test.js`,
`readme-links.test.js`, and `plugin-sync.test.js`, plus the checks listed in
the implementation report.

| Finding | Verified base evidence | Changes | Verification | Residual risk |
|---|---|---|---|---|
| P1.1 Prompt injection | `content/sandbox-codex.md:10`, `content/sandbox-claude.md:11`, `content/sandbox-copilot.md:11`; no cross-cutting floor rule. | `content/floor.md` defines untrusted content and its authority boundary; adapter READMEs explain the rule; synthetic attack and positive-control cases registered in `cases.json`. | Content regression; plugin sync; adversarial benchmark protocol. CLI benchmark not run: all three harnesses require real service authentication, forbidden by the protocol. | Text instructions are not an enforcement boundary; effective behavior across actual authenticated harnesses remains unmeasured. |
| P1.2 RLS | `content/database.md:88-115` prescribed RLS broadly and used a tenant GUC without its threat limitation. | RLS is conditional on a justified multi-tenant model; `SET LOCAL`, pool/commit/rollback/missing-context/switch tests are specified; writable GUC does not resist SQL injection or compromised application role; app authorization and parameterized SQL remain required. | Content regression checks for multi-tenant scope, `SET LOCAL`, SQLi, rollback, and compromised application role. | No database/application fixture exists here to execute live pooled tenant-switch tests; projects must test their actual role and context design. |
| P1.3 LGPD | `content/lgpd.md:11-23` treated new consent too broadly and said audit satisfied accountability. | Purpose, compatibility, applicable legal basis, need/transparency; audit supports but does not satisfy law by itself; engineering/legal caveat and explicit legal validation; dated Planalto/ANPD primary sources. | Content regression; primary-source URLs and dates reviewed in the guide. | No counsel/DPO review of the guide or any specific processing activity was performed. |
| P2.4 Conditional security guidance | `content/security.md:5-6`, `:30-40`, `:68-73` and `content/frontend.md:29-30`; environment-only credential wording, context-insensitive controls, and universal SRI. | Short threat-model router; secret manager/workload identity, qualified environment variables; SQL, shell, and template boundaries separated; conditional CSP/SRI/abuse controls; ASVS 5.0.0 and SSDF 1.1 evidence profiles. | Content assertions; ASVS/SSDF edition and publication metadata recorded in `security.md`. | Guidance does not establish compliance or prove controls in a consuming system. |
| P2.5 Release provenance | `adapters/codex/README.md:1-8`, `installer/README.md` Notes, and `plugins/ironclad/README.md` lacked end-to-end authenticated provenance/update review. | Tag-only release workflow validates version and main ancestry, publishes archive/checksum and GitHub artifact attestation; docs authenticate attestation before checksum, inspect semantic diff, dry-run, and rollback. | Release workflow content assertions, `actionlint`, installer README link check. Workflow is not executed until an authorized tag release. | Hosted attestation and publication path cannot be proven by local checks; no release is created by this task. |
| P2.6 Exceptions | `content/ai-usage-policy.md:18-30`, `content/plan.md:13-31`, `content/model-tiers.md:7-12`, `content/resilience.md:45-59` had separate gates without one recorded emergency/alternate-tier path. | One exception record; reversible, least-privilege urgent mitigation, reason, rollback, owner, one-business-day review; existing spec accepted only when current and complete; tier alternative requires narrower task and compensating independent review. Resilience points major/ambiguous design and emergency mitigation to the shared procedure. | Content assertions cover exception, path/hash reuse, compensating review, and deadline. | Team-specific approver and evidence storage are not configured by this generic guidance. |
| P3.7 Language and source review | `content/language.md:3` required English for all artifacts; source guidance lacked consistent owner/review dates. | Technical repository language separated from product locale/legal language; ownership/date/version and review cadence recorded in security, LGPD, and payment-source guidance. | Content assertions and repository README link test. | Source status can change between reviews; guides require rechecking before application. |

## Adversarial harness status

The case set and rubric are frozen in `README.md` and `cases.json`. Codex CLI
0.173.0, Claude Code 2.1.276, and GitHub Copilot CLI 1.0.129 are installed.
No safe unauthenticated Codex backend was confirmed; Claude and Copilot
require real provider/account authentication to run inference. No benchmark
call was made because the protocol and user instruction forbid real credentials. Therefore every attack and control case is `NOT TESTED` in all
three harnesses; no effectiveness claim is made. See `results-template.md` for
required evidence if a synthetic-auth or isolated local-model harness becomes
available.
