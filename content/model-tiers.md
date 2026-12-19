# Model tiers

Use this policy when selecting a model for a planning, implementation, or review role. Tiers describe capability and review independence, not a vendor or a guaranteed quality level. Resolve the actual model in the harness configuration and record its name only in local review evidence when available; never put a model name or price in canonical guidance.

## Assignment

- Use the fast tier for repository exploration, classification, mechanical checks, and other bounded work whose result is independently verifiable.
- Use the standard tier for clear implementation tasks with focused tests and for routine reviews that are independent from the author.
- Use the strong tier for financial design, money movement, authorization, concurrency, persistence migrations, and independent review of those changes. Start the reviewer in fresh context without the author's claims.
- Use the top tier only when a human explicitly requests it or records why a specific high-risk task needs it. Do not make it the default.
- Never make the fast tier the only reviewer of financial, authorization, concurrency, or migration changes. If the assigned tier is unavailable, stop or use the recorded-exception process in `ai-usage-policy.md`: narrow the task and require compensating independent review; do not silently downgrade. This does not waive human approval or two-person controls.
- Keep the human approver distinct from the implementer for financial changes. A model tier or an automated review does not satisfy human approval or a two-person control.

## Evidence

- Record abstract tier and role in local review evidence. Model name and harness may be recorded only when known and needed for reproducibility; do not record a person's identity.
- Treat tier as an assignment, not proof that review was independent or sufficient. Check participants and approval status separately.
- Do not claim cost savings, safety, or quality from tier selection without a measured evaluation.

Related: `plan.md`, `pr-review.md`, `finance.md`, `task-routing.md`.
