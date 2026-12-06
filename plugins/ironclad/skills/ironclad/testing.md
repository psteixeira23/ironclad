# Testing

## Process

- **TDD**: for deterministic, non-trivial behavior, write the smallest
  failing test before the implementation (red, green, refactor). Trivial
  glue is an exception.
- Fixing a bug starts with a reproducing test when the failure can be
  reproduced. For intermittent or environment-bound failures, use the
  closest deterministic boundary, invariant, or regression signal and
  state what the test cannot prove. Do not keep retrying an impossible
  reproduction or write a test that passes without checking behavior.

## What a test should verify

- Tests validate behavior, not implementation. A test should still pass
  after a valid internal refactor that does not change behavior.
- Fragile tests: a test that breaks on a valid refactor because it
  asserts on implementation details (private method calls, internal
  field names, call order that does not matter) instead of observable
  behavior is a defect in the test, not a sign the refactor was wrong.
- Test quality is not the same as coverage. A test that passes regardless
  of whether the underlying logic is correct, a false positive, is worse
  than no test at all, because it hides risk while appearing to reduce
  it.
- Misuse of mocking or test doubles: over-mocking to the point a test no
  longer verifies real behavior, mocking something that should be a real
  fast unit (a pure function has no reason to be mocked), or a mock that
  has drifted from the real interface it replaces and would not catch a
  breaking change to that interface.

## Test scope

- Unit tests for domain and use case logic do not hit a real database,
  network, or filesystem. Use fakes or mocks at the boundary, see
  `architecture.md` for what "the boundary" means in this project's
  layering.
- Integration tests are a separate suite and may hit real infrastructure,
  but must not be the only tests covering business rules. Business logic
  needs fast, isolated unit coverage in addition to integration coverage.

## Property-based testing

Example-based tests check the cases somebody thought of. Property-based
testing (Hypothesis, jqwik, fast-check, QuickCheck) generates inputs
across the whole domain and checks that a stated property holds for all
of them, which is how the boundary values nobody wrote a case for get
found: zero, negative, empty, maximum, and the awkward values in
between.

Reach for it where a function has a clear invariant over a wide input
domain, for example anything that parses, converts, rounds, or computes
money. State the property ("a debit never increases a balance") instead
of listing examples.

It does not replace concurrency testing. Generated inputs still run
sequentially, so a property-based suite cannot catch a race, see
`concurrency.md`.

## Coverage expectations

Follow a coverage threshold already set by the project. If none exists,
do not invent a universal percentage or change configuration just to
raise the number. Identify critical behavior and changed paths, test
their meaningful branches, and recommend a project-level threshold only
when the task or risk assessment calls for one.

Treat any test written to close a coverage gap with the same scrutiny as
any other test: it must actually fail if the logic it covers is wrong. A
high coverage number produced by shallow, assertion-free tests is a
worse outcome than a lower number produced by tests that genuinely
verify behavior. When coverage and test quality conflict, quality wins,
and that conflict itself is worth flagging rather than resolving
silently in favor of the number.

Related: `architecture.md`, `review-checklist.md`, `ai-usage-policy.md`.
