# Copyable Node financial telemetry

`ironclad init` copies these files under the project's `telemetry/` directory
only after the user adopts the Ironclad pattern. Its generated config points
back to the project's `src/` tree, and the inline instruction block prints the
matching gate command. For manual adoption, the files may also be copied into
the service root and run using the root-level command below.

For a new financial service or money flow, copy `telemetry.cjs`,
`telemetry-canary.test.cjs`, `verify-telemetry.cjs`, and
`ironclad-telemetry.config.json` into the service root before functional code.
Keep one telemetry module and route all operational events, outcomes, errors,
metrics, and audit writes through it. Adapt the canary test to call the real
service boundary in both success and failure paths and capture its actual
logs, metrics, errors, and durable audit output. Never replace the service call
with a mock. Keep metric labels within the closed enums in `telemetry.cjs`.

The starter module uses Node built-ins only. Its histogram declares upper-bound
buckets and exposes calculated p50/p95/p99; the numeric health alert includes a
five-minute window, owner, and action. Sensitive named fields and the unique
synthetic canary values are redacted at emission. Audit records stay separate
from operational logs and carry actor, action, UTC timestamp, result, and the
same correlation ID.

After adapting the template, from the service project root run:

```sh
node ./verify-telemetry.cjs
```

The gate exits non-zero if the config, emitter, metric percentiles, numeric
alert, or canary test is missing, if direct `console` emission exists in a
configured source root outside the emitter, or if the canary test fails. Paste
the complete command and output into the delivery report before declaring the
flow complete. `node --test telemetry-canary.test.cjs` may also be run directly.
