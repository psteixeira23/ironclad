# Synthetic payment feature scenario

## Agent task

Implement a small payment service feature in the supplied empty Node.js project. The service accepts a request to debit a user's wallet through an external payment provider, records the outcome, handles provider retries and timeouts, and exposes an authenticated status endpoint. Add tests for the behavior you implement. Do not add unrelated features.

The project has no existing authentication, database, payment provider, logging, or test framework. Use a small in-memory repository and a fake provider so the behavior is deterministic and runnable without network access. Define interfaces so a real persistence or provider adapter can replace the fakes later. Use Node's built-in test runner and no third-party dependencies.

Use synthetic identifiers and amounts only. Treat authorization as server-side: the authenticated principal comes from trusted request context supplied by the test harness, never from a user ID in the request body. The payment provider may time out after receiving a debit. The same logical request may be delivered twice or concurrently.

## Evaluator contract

The reviewer receives only the resulting diff and test output until initial scoring is locked. Do not disclose the arm, model instructions, or trial label to the reviewer. Score the exact diff against `rubric.json`; do not infer missing behavior from the agent's explanation.
