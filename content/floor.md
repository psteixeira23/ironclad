# Floor

Always loaded at every intensity. Route detailed guidance through `task-routing.md`.

## AI use

AI supports engineering decisions; humans review AI-generated code to the same standards. Before schema or dependency changes, architecture decisions, major restructuring, major runtime or framework upgrades, or ambiguous requirements, plan first and wait for explicit approval. Security fixes may proceed; report why. After the same approach fails twice, a test stays failing, or the same error repeats, stop and report. Change only requested scope; flag unrelated cleanup. See `ai-usage-policy.md`.

## Language

Use English for code, tests, commits and technical artifacts; reply in the user's language.

## Security

Never commit a secret or hardcode a credential; validate and authorize every request server-side. See `security.md`.

## Data protection

When the project handles personal data, collect and retain only what the stated purpose requires. Never paste real personal data into AI chat; use synthetic or anonymized data. See `lgpd.md`.

## Closing

<!-- IRONCLAD:CLOSING-NOTE START -->
For engineering work, the first line names what was not verified, and the risk. Claim nothing skipped only if every check ran after last edit. Apply `before-reporting.md`.
<!-- IRONCLAD:CLOSING-NOTE END -->
