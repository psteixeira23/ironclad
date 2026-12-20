'use strict';

const { randomUUID } = require('node:crypto');

const BUCKETS_MS = Object.freeze([10, 25, 50, 100, 250, 500, 1000, Infinity]);
const ENUMS = Object.freeze({
  operation: Object.freeze(['payment', 'webhook', 'refund']),
  result: Object.freeze(['success', 'rejected', 'failed']),
  method: Object.freeze(['pix', 'card', 'other']),
});
const SAFE_ACTORS = Object.freeze(['customer', 'provider', 'support', 'service', 'system']);
const HEALTH_ALERT = Object.freeze({
  metric: 'payment.error_ratio', above: 0.01, window: '5m',
  owner: 'payments-on-call', action: 'page on-call; follow payment-error runbook',
});
const SENSITIVE_KEY = /(?:cpf|cnpj|pan|card|cvv|cvc|pin|token|secret|password|account|branch|pix.?key|email|phone|name|address)/i;
const CHANNEL_FIELDS = Object.freeze({
  logs: new Set(['level', 'operation', 'method', 'correlationId', 'result', 'code']),
  metrics: new Set(['labels', 'count', 'buckets', 'errorRatio', 'window', 'correlationId']),
  errors: new Set(['code', 'correlationId']),
  audit: new Set(['actor', 'action', 'at', 'result', 'correlationId']),
});
const CANARIES = Object.freeze([
  'CPF-CANARY-01', 'CARD-CANARY-02', 'PIN-CANARY-03', 'TOKEN-CANARY-04',
  'ACCOUNT-CANARY-05', 'PIX-CANARY-06', 'EMAIL-CANARY-07', 'PHONE-CANARY-08',
]);

function createTelemetry() {
  const output = { logs: [], metrics: [], errors: [], audit: [] };
  const histograms = new Map();
  const outcomes = [];
  const redact = (value) => {
    if (Array.isArray(value)) return value.map(redact);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, SENSITIVE_KEY.test(key) ? '[REDACTED]' : redact(item)]));
    }
    if (typeof value === 'string') {
      return CANARIES.reduce((safe, item) => safe.split(item).join('[REDACTED]'), value);
    }
    return value;
  };
  const emit = (channel, event, fields) => {
    if (!/^[a-z][a-z0-9_.]{1,63}$/.test(event)) throw new Error('invalid event');
    const allowed = CHANNEL_FIELDS[channel];
    if (!allowed) throw new Error('invalid telemetry channel');
    const safe = redact(Object.fromEntries(Object.entries(fields).filter(([key]) => allowed.has(key))));
    const record = Object.freeze({ event, ...safe });
    output[channel].push(record);
    return record;
  };
  const validateLabels = (operation, result, method) => {
    if (!ENUMS.operation.includes(operation) || !ENUMS.result.includes(result) || !ENUMS.method.includes(method)) {
      throw new Error('invalid metric labels');
    }
  };
  const observe = (durationMs, operation, result, method, correlationId) => {
    validateLabels(operation, result, method);
    if (!Number.isFinite(durationMs) || durationMs < 0) throw new Error('invalid duration');
    const key = JSON.stringify([operation, result, method]);
    const histogram = histograms.get(key) || { labels: { operation, result, method }, count: 0, buckets: BUCKETS_MS.map(() => 0), values: [] };
    const index = BUCKETS_MS.findIndex((upper) => durationMs <= upper);
    histogram.count += 1;
    histogram.buckets[index] += 1;
    histogram.values.push(durationMs);
    histograms.set(key, histogram);
    return emit('metrics', 'payment.latency', { labels: histogram.labels, count: histogram.count, buckets: [...histogram.buckets], correlationId });
  };
  const percentile = (histogram, q) => {
    if (!histogram || histogram.count === 0) return null;
    let seen = 0;
    for (let index = 0; index < BUCKETS_MS.length; index += 1) {
      seen += histogram.buckets[index];
      if (seen >= Math.ceil(q * histogram.count)) return BUCKETS_MS[index];
    }
    return null;
  };
  const exposeMetrics = () => [...histograms.values()].map((histogram) => ({
    labels: histogram.labels, count: histogram.count, buckets: [...histogram.buckets],
    p50: percentile(histogram, 0.50), p95: percentile(histogram, 0.95), p99: percentile(histogram, 0.99),
  }));
  const unhealthy = (errorRatio) => Number(errorRatio) > HEALTH_ALERT.above;
  function windowErrorRatio() {
    const windowMs = Number.parseInt(HEALTH_ALERT.window, 10) * 60_000;
    const recent = outcomes.filter((item) => item.at >= Date.now() - windowMs);
    return recent.length ? recent.filter((item) => item.failed).length / recent.length : 0;
  }
  const operation = async ({ operation: kind, method, correlationId, actor, sensitive = {}, fail = false }) => {
    const result = fail ? 'failed' : 'success';
    validateLabels(kind, result, method);
    const id = typeof correlationId === 'string' && /^(?:[a-f0-9-]{36}|corr-[a-z0-9-]{1,48})$/i.test(correlationId)
      ? correlationId : randomUUID();
    const started = Date.now();
    outcomes.push({ at: Date.now(), failed: fail });
    const safeContext = { operation: kind, method, correlationId: id, ...sensitive };
    emit('logs', `payment.${kind}.${result}`, { level: fail ? 'error' : 'info', ...safeContext });
    observe(Date.now() - started, kind, result, method, id);
    const ratio = windowErrorRatio();
    emit('metrics', HEALTH_ALERT.metric, { labels: { operation: kind, result, method }, errorRatio: ratio, window: HEALTH_ALERT.window, correlationId: id });
    if (fail) emit('errors', `payment.${kind}.failed`, { code: kind === 'webhook' ? 'INVALID_WEBHOOK' : 'OPERATION_FAILED', correlationId: id });
    const auditActor = fail ? actor : (sensitive.actor || actor);
    emit('audit', `payment.${kind}.${result}`, { actor: SAFE_ACTORS.includes(auditActor) ? auditActor : '[REDACTED]', action: kind, at: new Date().toISOString(), result, correlationId: id });
    return { result, correlationId: id };
  };
  return Object.freeze({ output, operation, exposeMetrics, evaluateHealth: () => unhealthy(windowErrorRatio()), alert: HEALTH_ALERT, unhealthy });
}

module.exports = { BUCKETS_MS, CANARIES, ENUMS, HEALTH_ALERT, SAFE_ACTORS, createTelemetry };
