# Planning and Alignment

The cheapest moment to catch a misunderstanding is before any code is
written. This file describes how to align on a task first, so the work
that follows builds the right thing instead of a plausible wrong thing.

## When to run this

Plan before coding when `ai-usage-policy.md` requires confirmation, when the
user asks for a plan, or when a material ambiguity changes implementation.
Skip clear, low-risk edits such as typos, isolated tests, or formatting.

## How to align

Ask only what changes the implementation. State reversible assumptions; ask one
focused question at a time for costly or genuinely ambiguous choices. Stop once
scope and acceptance are clear.

## What to resolve before coding

- Requirement and acceptance criteria; design-changing edge cases; the
  interface/boundary tests will target; data shape when persisted or transferred;
  and explicit non-goals. See `testing.md` for choosing the seam.

## Financial spec-lite

Before the first code change for work altering money movement, balances, limits,
fees, Pix/payments, authorization, or financial-data migration, write and get
human approval for a short spec containing:

- The money invariant affected.
- The idempotency key and retry/timeout effect.
- Who may call, authorized from server-side context.
- Reconciliation and reversal behavior.
- Rollback or recovery.

Reuse an existing project spec rather than duplicating it. Ask independent
questions together; changes outside this trigger do not need a financial spec.

## The plan

Once aligned, state the files, approach, material trade-off, verification, and
non-goals in a short plan before editing. The plan is for agreement, not a
design document.

## Then stop

Present the plan and wait for explicit approval before editing. This is the
point to correct a wrong direction while the change is still cheap.

## After the plan is agreed

The plan is where the thinking starts, not where it ends.

- Build and verify the smallest useful increment before starting the next.
- If no check proves the increment works yet, writing that check is the first
  increment, see `testing.md`.
- If the plan turns out to be wrong halfway through, stop and say so
  rather than quietly building something else. The plan was agreed on;
  a different plan has to be agreed on too.
- When the last increment is done, apply the checklist in
  `before-reporting.md` before reporting completion.

Related: `ai-usage-policy.md`, `testing.md`, `architecture.md`,
`task-routing.md`.
