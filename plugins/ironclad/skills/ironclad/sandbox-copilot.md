# GitHub Copilot CLI sandbox and permissions

Use when GitHub Copilot CLI will read or change a financial or otherwise sensitive repository. Local sandbox controls vary by operating system and CLI version; inspect the effective sandbox policy instead of assuming a setting is enforced.

## Configuration checks

- Enable local sandboxing and set filesystem access to the project paths needed for the task. Deny access to credential stores and unrelated sensitive paths where the platform supports it.
- Disable sandbox bypass for financial work where policy permits. Treat each request to run outside the sandbox as a new permission boundary requiring human review.
- Restrict outbound network access to approved hosts. Local-network isolation differs by platform; do not assume the same policy on macOS, Linux, and Windows.
- Mask credentials and avoid injecting production secrets. Git or GitHub credentials exposed to a sandbox still grant authority; grant them only when required and scope them narrowly.
- Review MCP server origin and tool list. Local stdio servers may run in the sandbox when configured, but remote MCP servers are not locally sandboxed. Limit data sent to remote servers and require approval for mutating tools.
- Stop if a required sandbox feature is unavailable or degrades silently. Record the platform, effective policy, and any approved exception.

## Verify in the harness

Use `/sandbox policy` and the installed CLI's settings to confirm effective filesystem, network, credentials, bypass, and MCP controls. Verify platform prerequisites and managed organization policy.

Vendor references: [local sandboxing](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/about-cloud-and-local-sandboxes), [sandbox settings](https://docs.github.com/en/copilot/how-tos/cloud-and-local-sandboxes/configuring-local-sandbox-settings), and [MCP servers](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers).

Related: `security.md`, `operations.md`, `telemetry.md`, `task-routing.md`.
