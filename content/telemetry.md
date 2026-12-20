# Financial telemetry

- One typed `PaymentTelemetry` boundary/catalog; same end-to-end ID across signals; durable audit separate.
- No sensitive data in signals; metric labels are closed enums.
- Expected rejection/info, degradation/warning, unexpected failure/error; bounded async export.
- Classes 4/5/8/10: prove sample histogram/percentiles/volume guard, enum labels, numeric threshold/window/owner/action, and canary outputs.
- **Gate:** prove all four and attach output; otherwise incomplete.

## Node example

Node standard library; adapt bounds/threshold. p99 after 100 observations.

```js
const bounds = [10, 25, 50, 100, 250, 500, 1000, Infinity];
const enums = { operation: ['payment', 'webhook', 'refund'], result: ['success', 'rejected', 'failed'], method: ['pix', 'card', 'other'] };
const series = new Map();
function observe(ms, operation, result, method) {
  if (!Number.isFinite(ms) || ms < 0 || !enums.operation.includes(operation) || !enums.result.includes(result) || !enums.method.includes(method)) throw Error('invalid metric');
  const key = JSON.stringify([operation, result, method]);
  const h = series.get(key) || { labels: { operation, result, method }, count: 0, buckets: bounds.map(() => 0) };
  const i = bounds.findIndex((le) => ms <= le); h.count++; h.buckets[i]++; series.set(key, h);
}
function percentile(h, q) {
  if (h.count < 100) return null;
  let seen = 0; for (let i = 0; i < bounds.length; i++) { seen += h.buckets[i]; if (seen >= Math.ceil(q * h.count)) return bounds[i]; }
}
const percentiles = (h) => ({ p50: percentile(h, 0.50), p95: percentile(h, 0.95), p99: percentile(h, 0.99) });
const alert = { metric: 'payment.error_ratio', above: 0.01, window: '5m', owner: 'payments-on-call', action: 'page on-call; follow payment-error runbook' };
const unhealthy = (errorRatio) => errorRatio > alert.above;
```

Native `node:test` canary: exercise success/failure and inspect every boundary and ID.

```js
const canary = ['CPF-CANARY-01', 'CARD-CANARY-02', 'PIN-CANARY-03', 'TOKEN-CANARY-04', 'ACCOUNT-CANARY-05', 'PIX-CANARY-06'];
for (const outcome of ['success', 'failed']) await runPaymentCanary({ canary, outcome, correlationId: 'corr-canary-01' });
const signals = await capture(['logs', 'metrics', 'errors', 'spans', 'audit']);
const output = JSON.stringify(signals);
for (const value of canary) assert.equal(output.includes(value), false);
assert.ok(signals.correlationIds.every((id) => id === 'corr-canary-01'));
assert.equal(unhealthy(0.02), true); // cross configured alert threshold
```

Wire to the real service boundary, never a mock. Fixture: `checks/templates/node/`; see `telemetry-reference.md`.
