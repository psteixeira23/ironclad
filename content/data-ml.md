# Data and machine learning

Use this guidance for data pipelines, analytical code, notebooks, feature engineering, and model training or evaluation. Follow the repository's existing tools and data contracts.

## Data transformations

- Define the input schema, output schema, null behavior, units, and time-zone assumptions before changing a transformation.
- Test with a small synthetic fixture that includes empty input, nulls, duplicate keys, boundary values, and malformed records where relevant.
- Make retries and backfills safe. Use stable keys, idempotent writes, bounded batches, and explicit checkpoint or transaction behavior where the system supports them.
- Keep personal or confidential data out of prompts, fixtures, logs, and notebook output. Use synthetic or approved de-identified samples; see `lgpd.md`.

## Models and experiments

- Prevent train/test leakage by splitting at the unit that must remain independent, such as a person, account, device, or time period.
- Record the dataset version, code/configuration, random seed, and evaluation split needed to reproduce a result. Follow the project's environment and dependency mechanism.
- Compare against a simple baseline with a metric that matches the use case. Keep model quality, latency, resource use, and failure slices separate; an aggregate score can hide harmful cases.
- Validate model and data changes on held-out examples. Do not claim generalization from training scores or a single hand-picked sample.
- Inspect notebook side effects and execution order. Prefer a reproducible pipeline or a clean-kernel run when notebook state could change the result.

## Routing

Load `testing.md` for behavioral changes, `database.md` for persisted or queried data, `security.md` for untrusted data or model-serving boundaries, and `lgpd.md` for personal data.
