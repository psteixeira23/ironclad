# Operations, shell, and infrastructure

Use this for command-line tools, shell automation, CI/CD, infrastructure-as-code, deployment, release, rollback, and routine production changes. Follow the repository's provider, state, and release conventions.

- Inspect the existing workflow, target environment, state backend, permissions, and blast radius before changing an operational path.
- Make scripts fail clearly: quote expansions, validate inputs, propagate command failures, clean up temporary resources, and make repeated runs safe where possible.
- Validate with the native tool already used by the project: syntax/lint checks for scripts, provider validation or a plan for infrastructure, and the repository's CI workflow. Do not apply infrastructure or deploy to a live environment as a test.
- Separate planning from execution. Show resource or data changes, verify the target and credentials context, and require explicit authorization for destructive or externally visible operations.
- Identify rollback or recovery steps before a production change. A rollback plan must account for irreversible schema, state, and data changes.
- Never print secrets or place credentials in command arguments, generated plans, logs, or committed files. Prefer the platform's secret store and least-privilege identity.
- Test failure paths with local fixtures or stub commands. Do not rely on a successful dry run alone to prove runtime behavior.
- Consume releases only from the project's official source. Verify a published build attestation against the expected repository and inspect its workflow identity and source commit; verify the accompanying checksum only after the archive's origin is authenticated. A checksum by itself does not prove origin.
- Before updating an installed skill or adapter, review the semantic diff from the currently installed version, run the installer's dry run, and retain a known-good verified release. Roll back by reinstalling the previous verified release; uninstall restores the pre-install snapshot, not the immediately previous version.

Load `security.md` for credentials or untrusted input, `resilience.md` for external services, `observability.md` for operational signals, and `quality-gate.md` for validation tools.
