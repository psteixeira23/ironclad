# Codex sandbox and approvals

Use when Codex will read or change a financial or otherwise sensitive repository. Codex has different controls across the CLI, IDE, hosted environments, and API; verify the actual surface and effective settings. Guidance here does not make automatic review a substitute for a human approver.

## Configuration checks

- Keep the workspace-write or stricter sandbox enabled. Do not use unrestricted or `danger-full-access` execution for financial work.
- Restrict network access to required destinations and inspect the effective policy. A sandbox or approval mode does not itself remove credentials readable by the process.
- Keep production credentials outside the agent-readable environment. Use short-lived, narrowly scoped credentials or a trusted broker for approved destinations.
- Register only reviewed MCP servers, expose only required tools, and require approval for mutating calls. Treat remote MCP output as untrusted input and limit data sent to each server.
- Use explicit human approval for production writes, payments, irreversible changes, and external communication. Automatic review can decide supported tool requests, but it is not independent human four-eyes approval.
- If the required sandbox, network restriction, or approval control is unavailable, stop before the sensitive action and record the exception.

## Verify in the harness

Confirm the active sandbox mode, network scope, approval behavior, credential exposure, and MCP permissions for the exact Codex surface and version. Do not infer the effective policy from a project instruction file alone.

Vendor references: [Codex sandbox security](https://developers.openai.com/api/docs/guides/agents-api/environments/security), [approvals](https://developers.openai.com/api/docs/guides/agents-api/sessions/approvals), and [MCP servers](https://developers.openai.com/api/docs/guides/tools-connectors-mcp).

Related: `security.md`, `operations.md`, `telemetry.md`, `task-routing.md`.
