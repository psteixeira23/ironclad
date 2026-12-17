# Architecture

Apply these principles in any codebase, while following its established paradigm, language idioms, and repository conventions. The patterns below are options for managing complexity, not a required architecture.

## Structural boundaries, including layered designs

Separate business rules, orchestration, interfaces, and infrastructure only
when their different reasons to change justify it. Preserve the established
paradigm; layers are an option, not a requirement.

### Boundaries

- **Domain** holds framework-independent business rules that can be tested in isolation.
- **Use cases** coordinate domain behavior, authorization, and transactions for an operation.
- **Interfaces** translate transport requests and responses; keep handlers thin, see `backend.md`.
- **Infrastructure** implements ports for storage, external APIs, and other effects; inner rules do not import those details.

### Dependency rule

Dependencies point inward: inner rules import no transport, database, or
provider details. Use narrow ports; infrastructure implements them. Reuse a
use case across entry points, and keep domain rules testable in isolation. Do
not impose layers on a small script or trivial CRUD operation.

## SOLID

Use SOLID where it clarifies responsibility and dependency boundaries; do not
add abstractions solely to satisfy a pattern by name.

## Simplicity is part of the standard

Choose the simplest design that satisfies the requirement. State the behavior
and boundary for meaningful design decisions; add layers, modes, configuration,
or extensibility only for a concrete need.

## What must not depend on the model being right

When an AI agent is part of how the system runs, and not only part of how
it was written, some of the application layer is a model deciding what to
call. That makes one question worth asking of every rule: does this still
hold if the model gets it wrong?

Anything whose answer is "no" does not belong in the model's reasoning.
It belongs somewhere deterministic that the model can only call, never
re-derive:

- Arithmetic that money depends on. A balance, a total, a proration is
  computed by code or by the database and handed to the model, never
  summed by the model from values in its context.
- Invariants that must survive anything that writes to the data,
  including another service, a script, or a person in a SQL console.
  Those are constraints in the schema, see `database.md`.
- Authorization. Whether this caller may perform this action is
  evaluated server-side on every request, never inferred by the model
  from the conversation, see `backend.md`.
- Any step that is irreversible or expensive to undo. The model may
  propose it; the system still requires the confirmation protocol in
  `ai-usage-policy.md`.

The model is allowed to be wrong. The system is not allowed to be wrong
because the model was. A narrow deterministic tool for the model to call
is how that line is held, and it is a cheaper defense than any amount of
prompt wording.

Related: `backend.md`, `database.md`, `testing.md`, `review-checklist.md`.
