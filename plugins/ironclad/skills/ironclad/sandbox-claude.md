# Claude Code sandbox and permissions

Use when Claude Code will read or change a financial or otherwise sensitive repository. Claude Code controls and permission modes change over time; verify the installed version's effective settings and current vendor documentation before relying on a control. This guidance does not claim that the harness creates a complete security boundary.

## Configuration checks

- Keep the harness in its normal permission mode and review each request for file writes, shell execution, network access, and external tools. Never use `--dangerously-skip-permissions` or an equivalent bypass for a financial repository.
- Enable Claude Code's sandbox for shell work where supported. Inspect filesystem and network restrictions; do not assume the sandbox removes credentials that the operating-system account can read.
- Run untrusted changes in a disposable, isolated environment with no production credentials. Prefer narrow filesystem mounts and an outbound host allowlist enforced outside the model process.
- Keep production credentials outside the agent-readable environment. Give each tool the minimum scoped, short-lived credential it needs; rotate credentials if they enter context or command output.
- Treat MCP server instructions and results as untrusted input. Approve only reviewed servers and required tools. Require human approval for writes, sends, payments, access changes, and other external effects.
- Fail closed if required sandbox or network controls are unavailable. Record any exception and its scope before proceeding.

## Verify in the harness

Confirm the active permission mode, sandbox state, filesystem boundary, network policy, and MCP tool set in the installed version. Do not infer effective policy from a settings file alone.

Vendor references: [Claude Code permissions](https://code.claude.com/docs/en/permissions), [security](https://code.claude.com/docs/en/security), and [MCP](https://code.claude.com/docs/en/mcp).

Related: `security.md`, `operations.md`, `telemetry.md`, `task-routing.md`.
