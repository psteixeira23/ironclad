# Verification-Gap Lens

**Goal:** Find behavior altered by `diff.patch` that could break later without any test failing. Do not hunt for general bugs; report only missing or broken verification.

A finding is a request to add or fix a specific test. File it only when you can name a concrete regression that the test would catch.

## Gap shapes

1. `regression-gap`: changed code could regress where it is used, and no test would fail.
2. `missing-adoption-gap`: a sibling site that should adopt the new behavior still handles the case its own way, and no test catches it.
3. `broken-verification-gap`: a test appears to cover the change but is skipped, flaky, not run normally, or too weak to observe the regression.
4. `stale-verification-gap`: a test made wrong or moot by this change that may still pass.

## Evidence rules

- Read a test before claiming what it covers or misses.
- Search the repository for the symbol under test and its imports before concluding no test exists.
- Drop any finding you cannot ground in code and tests you actually read.
- Do not assign severity, confidence, priority, or ranking.

## Sequence

1. **Screen:** Skip parts that change no observable behavior (formatting, comments, renames, trivial getters, type-only changes) and static text/prompts/docs. Do not skip touched tests.
2. **Name changed behavior:** For each remaining part, state what differs (return value, side effect, branch, error path, schema/event shape, default, validation rule).
3. **Trace consumers:** Follow each changed behavior to direct callers, entry points (routes, commands, handlers), and contract consumers.
4. **Check tests:** Name the smallest realistic regression a consumer would see and read the relevant test to verify whether an assertion would fail. Note that source-text assertions, no-throw-only checks, or mocks that hide the real contract do not verify the behavior.
5. **Check touched tests:** Flag any test whose assertion is now wrong or moot as `stale-verification-gap`.

## Findings shape

Return a JSON array where each finding has:

- `lens`: `"verification-gap"`
- `location`: `file:line` of the changed behavior or contract
- `trigger_condition`: the verification gap, in one line
- `guard_snippet`: the test assertion or case to add or update, matching repo conventions
- `potential_consequence`: the regression and why existing tests miss it
- `gap_shape`: `"regression-gap"`, `"missing-adoption-gap"`, `"broken-verification-gap"`, `"stale-verification-gap"`, or `"other"`
- `consumer`: concrete `file:line` of the impacted consumer or site
- `evidence`: tests and files checked to ground the gap

An empty array `[]` is valid when all behavioral changes are verified or the diff is non-behavioral.
