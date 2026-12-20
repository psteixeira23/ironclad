'use strict';

const assert = require('node:assert');
const path = require('node:path');
const { readText } = require('./test-utils');

const ROOT = path.join(__dirname, '..', '..');
const finance = readText(path.join(ROOT, 'content', 'finance.md'));
const rails = readText(path.join(ROOT, 'content', 'payment-rails.md'));
const railsDetail = readText(path.join(ROOT, 'content', 'payment-rails-detail.md'));
const backend = readText(path.join(ROOT, 'content', 'backend.md'));
const paymentRailsCatalog = `${rails}\n${railsDetail}`;
const telemetryCore = readText(path.join(ROOT, 'content', 'telemetry.md'));
const telemetryTemplate = readText(path.join(ROOT, 'content', 'templates', 'node', 'telemetry.cjs'));
const telemetryCanary = readText(path.join(ROOT, 'content', 'templates', 'node', 'telemetry-canary.test.cjs'));
const telemetryGate = readText(path.join(ROOT, 'content', 'templates', 'node', 'verify-telemetry.cjs'));
const telemetry = `${telemetryCore}\n${readText(path.join(ROOT, 'content', 'telemetry-reference.md'))}`;
const telemetryLens = readText(path.join(ROOT, 'content', 'pr-review-observability.md'));
const routing = readText(path.join(ROOT, 'content', 'task-routing.md'));
const plan = readText(path.join(ROOT, 'content', 'plan.md'));
const aiPolicy = readText(path.join(ROOT, 'content', 'ai-usage-policy.md'));
const floor = readText(path.join(ROOT, 'content', 'floor.md'));
const prReview = readText(path.join(ROOT, 'content', 'pr-review.md'));
const architecture = readText(path.join(ROOT, 'content', 'architecture.md'));
const qualityGate = readText(path.join(ROOT, 'content', 'quality-gate.md'));
const observability = readText(path.join(ROOT, 'content', 'observability.md'));
const changelog = readText(path.join(ROOT, 'CHANGELOG.md'));
const evaluation = readText(path.join(ROOT, 'evaluations', 'finance-v4', 'README.md'));

const financeWords = finance.match(/\b[\w'-]+\b/g)?.length || 0;
const telemetryWords = telemetryCore.match(/\b[\w'-]+\b/g)?.length || 0;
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
const paymentRows = railsDetail.split('\n').filter((line) => /^\| (?:P\d|C\d)/.test(line));
assert.equal(paymentRows.length, 19, 'all grouped Pix/card rule rows must carry source metadata');
for (const row of paymentRows) {
  assert.match(row, /\b(?:B\d|S\d|D\d)\b/i,
    `each grouped financial rule must name a primary source: ${row}`);
  assert.match(row, /\bUnconfirmed\b/i,
    `each grouped financial rule must name a primary source and its unresolved detail: ${row}`);
}
for (const sourceId of ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11', 'B12', 'S1', 'S2', 'D1']) {
  assert.match(railsDetail, new RegExp(`\\*\\*${sourceId}[^\\n]*https?://`),
    `payment-rails-detail.md must define ${sourceId} with an official source URL`);
}
assert.match(railsDetail, /\*\*S3[^\n]*cannot be identified or confirmed from this repository/i,
  'the contract-specific source must be explicitly disclosed as unavailable');
assert.doesNotMatch(railsDetail, /source named in the implementation brief|applicable guidance/i,
  'financial rules must not rely on vague source descriptions');
for (const reportFact of [
  /dba345c/, /5\.33 to (?:Ironclad )?0\.83/, /6\.67 to (?:Ironclad )?2\.83/, /at least 2/,
  /\+131%/, /\+112%/, /n=3 per arm/, /one prompt/,
  /4 of 120 (?:scored )?cells/, /anonymization leak was redacted/i, /approval was simulated/i,
  /synthetic[^\n]*(?:no real PSP|did not use a real PSP)/i,
]) {
  assert.match(changelog, reportFact, `CHANGELOG.md is missing M14 fact ${reportFact}`);
  assert.match(evaluation, reportFact, `evaluation README is missing M14 fact ${reportFact}`);
}
assert.match(changelog, /\]\(evaluations\/finance-v4\/README\.md\)/);
assert.match(evaluation, /\]\(\.\.\/\.\.\/CHANGELOG\.md\)/);
assert.match(rails, /P8[\s\S]*event ID[\s\S]*after refund/i);
assert.match(backend, /Map[\s\S]*prototype-free registry[\s\S]*__proto__[\s\S]*constructor/i);
for (const contract of [
  /one typed boundary/i,
  /only class\/module allowed to construct or emit financial operational logs, spans, and outcome metrics/i,
  /closed event catalog/i,
  /exactly one level/i,
  /reject unknown names, levels, and missing required fields/i,
  /correlation ID, actor category\/role.*UTC timestamp/i,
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
  /only transaction identifier in telemetry/i,
  /OpenTelemetry/,
  /traceparent/,
  /synthetic canaries/i,
  /metric names.*in the catalog/i,
  /append-only/i,
]) {
  assert.ok(contract.test(telemetry), `telemetry.md is missing contract: ${contract}`);
}
assert.match(telemetryLens, /conditional review aid/);
assert.match(telemetryCore, /copy the ready-to-run artifact/i);
assert.match(telemetryCore, /content\/templates\/node/i);
assert.match(telemetryTemplate, /p50: percentile.*p95: percentile.*p99: percentile/i);
assert.match(telemetryTemplate, /HEALTH_ALERT/);
assert.match(telemetryTemplate, /CHANNEL_FIELDS/);
assert.match(telemetryTemplate, /correlationId/);
assert.match(telemetryCanary, /success.*failure|success.*failed/i);
assert.match(telemetryCanary, /logs.*metrics.*errors.*audit/i);
assert.match(telemetryGate, /direct console emission outside (?:the )?sole emitter/i);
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
assert.match(routing, /money movement, financial transaction, balance, ledger, or financial state.*`finance\.md`/i);

for (const file of [
  'adapters/claude/SKILL.md.template',
  'adapters/codex/SKILL.md.template',
]) {
  const text = readText(path.join(ROOT, file));
  const description = text.match(/^description: "(.+)"$/m)?.[1] || '';
  assert.match(description, /financial|money/i, `${file} must trigger for financial work`);
}

const codexTemplate = readText(path.join(ROOT, 'adapters/codex/SKILL.md.template'));
const codexDescription = codexTemplate.match(/^description: "(.+)"$/m)?.[1] || '';
assert.ok(codexDescription.length <= 220, `Codex description is ${codexDescription.length} characters`);

console.log(`financial-content: core invariants and all ${26 + 12} payment rules are routed`);
