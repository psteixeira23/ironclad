'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const finance = fs.readFileSync(path.join(ROOT, 'content', 'finance.md'), 'utf8');
const rails = fs.readFileSync(path.join(ROOT, 'content', 'payment-rails.md'), 'utf8');
const railsDetail = fs.readFileSync(path.join(ROOT, 'content', 'payment-rails-detail.md'), 'utf8');
const backend = fs.readFileSync(path.join(ROOT, 'content', 'backend.md'), 'utf8');
const paymentRailsCatalog = `${rails}\n${railsDetail}`;
const telemetry = fs.readFileSync(path.join(ROOT, 'content', 'telemetry.md'), 'utf8');
const telemetryLens = fs.readFileSync(
  path.join(ROOT, 'content', 'pr-review-observability.md'),
  'utf8'
);
const routing = fs.readFileSync(path.join(ROOT, 'content', 'task-routing.md'), 'utf8');
const plan = fs.readFileSync(path.join(ROOT, 'content', 'plan.md'), 'utf8');
const aiPolicy = fs.readFileSync(path.join(ROOT, 'content', 'ai-usage-policy.md'), 'utf8');
const floor = fs.readFileSync(path.join(ROOT, 'content', 'floor.md'), 'utf8');
const prReview = fs.readFileSync(path.join(ROOT, 'content', 'pr-review.md'), 'utf8');
const architecture = fs.readFileSync(path.join(ROOT, 'content', 'architecture.md'), 'utf8');
const qualityGate = fs.readFileSync(path.join(ROOT, 'content', 'quality-gate.md'), 'utf8');
const observability = fs.readFileSync(path.join(ROOT, 'content', 'observability.md'), 'utf8');

const financeWords = finance.match(/\b[\w'-]+\b/g)?.length || 0;
const telemetryWords = telemetry.match(/\b[\w'-]+\b/g)?.length || 0;
const architectureWords = architecture.match(/\b[\w'-]+\b/g)?.length || 0;
const qualityGateWords = qualityGate.match(/\b[\w'-]+\b/g)?.length || 0;
const observabilityWords = observability.match(/\b[\w'-]+\b/g)?.length || 0;
assert.ok(financeWords >= 600, `finance.md should cover the domain, got ${financeWords} words`);
assert.ok(financeWords <= 1100, `finance.md should remain a focused overlay, got ${financeWords} words`);
assert.ok(telemetryWords <= 1100, `telemetry.md should remain focused, got ${telemetryWords} words`);
assert.ok(architectureWords <= 550, `architecture.md should stay lean, got ${architectureWords} words`);
assert.ok(qualityGateWords <= 450, `quality-gate.md should stay lean, got ${qualityGateWords} words`);
assert.ok(observabilityWords <= 400, `observability.md should stay lean, got ${observabilityWords} words`);
assert.ok(/What must not depend on the model being right/.test(architecture));
assert.ok(/layers are an option, not a requirement/i.test(architecture));
assert.ok(/ledger conservation/i.test(qualityGate));
assert.doesNotMatch(qualityGate, /\| Ecosystem or artifact \|/);
assert.ok(/`telemetry\.md` for\s+financial outcome\s+signals/.test(observability));

for (const invariant of [
  /binary floating-point/i,
  /minor units|exact decimal/i,
  /rounding/i,
  /civil date/i,
  /time zone/i,
  /day-anchored/i,
  /ledger/i,
  /append-only/i,
  /conservation/i,
  /pending/i,
  /unknown outcome/i,
  /idempotency key/i,
  /outbox/i,
  /step-up/i,
  /\bMFA\b/i,
  /\bKMS\b/i,
  /\bHSM\b/i,
  /audit.*telemetry|telemetry.*audit/i,
]) {
  assert.ok(invariant.test(finance), `finance.md is missing invariant: ${invariant}`);
}

for (let i = 1; i <= 26; i += 1) {
  assert.match(paymentRailsCatalog, new RegExp(`\\bP${i}\\b`), `payment-rails guidance is missing Pix rule P${i}`);
}
for (let i = 1; i <= 12; i += 1) {
  assert.match(paymentRailsCatalog, new RegExp(`\\bC${i}\\b`), `payment-rails guidance is missing card rule C${i}`);
}
assert.match(paymentRailsCatalog, /source|fonte/i);
assert.match(paymentRailsCatalog, /verify|confirm/i, 'uncertain requirements must be marked for verification');
assert.match(rails, /P8[\s\S]*event ID[\s\S]*after refund/i);
assert.match(backend, /Map[\s\S]*prototype-free registry[\s\S]*__proto__[\s\S]*constructor/i);
for (const contract of [
  /one typed boundary/i,
  /event-specific allowlist/i,
  /telemetry\.dropped_field/,
  /endToEndId/,
  /amount_cents/,
  /PIN\/PIN block/,
  /full PAN/,
  /CVV\/CVC\/CID/,
  /Pix key/,
  /bank branch or account/,
  /`info`/,
  /`warning`/,
  /`error`/,
  /p50|p95|p99/i,
  /OpenTelemetry/,
  /traceparent/,
  /synthetic canaries/i,
  /append-only/i,
]) {
  assert.ok(contract.test(telemetry), `telemetry.md is missing contract: ${contract}`);
}
assert.match(telemetryLens, /conditional review aid/);
assert.match(telemetryLens, /canary tests/i);
assert.match(prReview, /observability` \(`pr-review-observability\.md`/);
assert.match(prReview, /CLI selects it for signal-related paths/);
assert.match(plan, /Financial spec-lite/);
assert.match(plan, /Invariant:/i);
assert.match(plan, /Idempotency key; retry\/timeout:/i);
assert.match(plan, /Reconciliation; reversal:/i);
assert.match(plan, /Rollback\/recovery:/i);
assert.match(plan, /one-screen spec/i);
assert.match(finance, /request fingerprint.*customer, charge, currency, amount, and operation/i);
assert.match(finance, /replay after refund/i);
assert.match(finance, /record outputs for real concurrency/i);
assert.match(finance, /31 Jan.*28\/29 Feb.*31 Mar/);
assert.match(finance, /opaque, tenant-bound snapshots/i);
assert.match(finance, /pagination\/cursor validation.*tenant isolation/i);
assert.match(aiPolicy, /require the approved financial\s+spec-lite.*before the first code change/s);
assert.ok(/money\/payment\/auth\/financial-data.*spec-lite; see `plan\.md`/i.test(floor));

const routingTable = routing.match(
  /<!-- IRONCLAD:ROUTING-TABLE START -->\r?\n([\s\S]*?)\r?\n<!-- IRONCLAD:ROUTING-TABLE END -->/
);
assert.ok(routingTable, 'canonical route table markers are missing');
assert.match(routingTable[1], /money movement|financial transaction/i);
assert.match(routingTable[1], /`finance\.md`/);
assert.match(routingTable[1], /Pix|card payment/i);
assert.match(routingTable[1], /`payment-rails\.md`/);
assert.match(routingTable[1], /financial transaction telemetry/i);
assert.match(routingTable[1], /`telemetry\.md`/);
assert.match(routing, /`telemetry\.md` replaces `observability\.md`/);
assert.match(routing, /money movement or financial state.*`finance\.md`/i);

for (const file of [
  'adapters/claude/SKILL.md.template',
  'adapters/codex/SKILL.md.template',
]) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const description = text.match(/^description: "(.+)"$/m)?.[1] || '';
  assert.match(description, /financial|money/i, `${file} must trigger for financial work`);
}

const codexTemplate = fs.readFileSync(
  path.join(ROOT, 'adapters/codex/SKILL.md.template'),
  'utf8'
);
const codexDescription = codexTemplate.match(/^description: "(.+)"$/m)?.[1] || '';
assert.ok(codexDescription.length <= 220, `Codex description is ${codexDescription.length} characters`);

console.log(`financial-content: core invariants and all ${26 + 12} payment rules are routed`);
