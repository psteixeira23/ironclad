# AI Usage Policy

## Accountability and data

- AI supports engineering decisions; it does not replace the developer's
  responsibility for code they accept, change, merge, or deploy. AI-generated
  code receives the same review, tests, and standards as other code.
- Never put real personal data of any person into a chat. Use
  synthetic or anonymized data; see `lgpd.md`.
- The implementer is not the reviewer. For financial changes, the reviewer
  starts from the diff in fresh context without the author's claims; a human
  approver remains distinct from the implementer and is not replaced by an
  agent or automated review. `ironclad init` offers an optional CODEOWNERS
  example; teams decide whether and how to enforce branch protection.

## Confirmation protocol

Get an explicit go-ahead after a short plan before coding for schema changes,
new dependencies, architectural decisions, significant restructuring, major
runtime/framework upgrades, or genuinely ambiguous requirements. State files,
approach, and trade-offs. For ambiguity, follow `plan.md`, ask one question at
a time, then present the plan and wait.

For work changing a balance, limit, fee, Pix/payment flow, financial
authorization, or financial-data migration, require the approved financial
spec-lite in `plan.md` before the first code change. Reuse an existing project
spec rather than duplicating it; do not add this ceremony outside that trigger.

No plan is needed for a clear bug fix, a missing test, a small isolated
function, or formatting.

## Resolving the unknown

1. Search source, schema, tests, callers, and current documentation first.
2. For low-stakes reversible details, choose the repository-consistent option
   and state the assumption in one line.
3. Ask only when evidence cannot settle a costly or genuinely ambiguous choice,
   or when the confirmation protocol requires it.

## Retry limit

After the same approach fails twice, the same test still fails, or the same
error persists, stop. Report attempts and evidence, then ask how to proceed.

## Scope discipline

Change only what the request requires. Flag unrelated cleanup instead of doing
it. For verification tasks, stop when the stated proof is complete; do not add
polish, cleanup, or tests outside the acceptance conditions. Add comments or
documentation only when requested or needed to explain a non-obvious reason.

## Writing economy

Lead with the answer. Remove filler, pleasantries, hedging, repeated context,
canned openings/closers, unasked objections, decorative formatting, and AI
clichés. Avoid false contrasts and em-dash-heavy prose. Keep the reasons,
qualifications, safeguards, and facts that affect the decision. Use the user's
language in conversation and the project's language in artifacts.

This governs tone and structure only; it never permits changing facts or
removing a safety or security caveat for brevity.

## Working economy

Read only relevant files and ranges; do not repeat reads or print unchanged
files. Prefer focused searches and diffs. Keep command output concise, but
preserve full diagnostics needed to understand a failure. Verify the work
thoroughly; do not save calls by skipping required checks.

## Versions and dependencies

Use a supported stable or LTS version, verifying current support when it
matters. Keep versions reproducible with the repository's existing manifest,
lockfile, catalog, or toolchain file. Do not add a lockfile where the project
does not use one. Review upgrades deliberately. A security fix may bypass the
plan-first wait; report the change and reason.

Related: `lgpd.md`, `language.md`, `plan.md`, `review-checklist.md`,
`quality-gate.md`.
