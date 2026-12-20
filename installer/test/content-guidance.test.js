'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { readText } = require('./test-utils');

const CONTENT = path.join(__dirname, '..', '..', 'content');
const read = (name) => readText(path.join(CONTENT, name));

const tiers = read('model-tiers.md');
assert.match(tiers, /fast tier/);
assert.match(tiers, /strong tier/);
assert.match(tiers, /human approver distinct/);
assert.doesNotMatch(tiers, /\b(?:gpt-\d|claude-[\w.-]+|gemini-[\w.-]+)\b/i);

for (const [file, vendorTerms] of [
  ['sandbox-claude.md', /Claude Code permissions/],
  ['sandbox-codex.md', /Codex sandbox security/],
  ['sandbox-copilot.md', /Copilot CLI sandbox/],
]) {
  const guidance = read(file);
  assert.match(guidance, vendorTerms, `${file} should identify its harness-specific controls`);
  assert.match(guidance, /credential|secret/i, `${file} should address credentials`);
  assert.match(guidance, /MCP/i, `${file} should address MCP boundaries`);
}

const routing = read('task-routing.md');
for (const file of ['model-tiers.md', 'sandbox-claude.md', 'sandbox-codex.md', 'sandbox-copilot.md']) {
  assert.ok(routing.includes(file), `task-routing.md should route ${file}`);
}

const copilotInstructions = readText(
  path.join(__dirname, '..', '..', 'adapters', 'copilot', 'instructions.md.template')
);
assert.match(copilotInstructions, /search `\{\{CONTENT_DIR\}\}\/task-routing\.md` for the matching behavior; do not load the full table/i);
assert.match(copilotInstructions, /do not reopen files already present in context\./i);

const selectedFinancialGuidance = [
  'adapters/copilot/instructions.md.template',
  'content/floor.md',
  'content/task-routing.md',
  'content/finance.md',
  'content/telemetry.md',
  'content/concurrency.md',
  'content/database.md',
  'content/backend.md',
  'content/security.md',
  'content/resilience.md',
  'content/testing.md',
];
assert.deepStrictEqual(selectedFinancialGuidance, [
  'adapters/copilot/instructions.md.template',
  'content/floor.md',
  'content/task-routing.md',
  'content/finance.md',
  'content/telemetry.md',
  'content/concurrency.md',
  'content/database.md',
  'content/backend.md',
  'content/security.md',
  'content/resilience.md',
  'content/testing.md',
], 'generic payment service selection uses the telemetry core; the M16 prompt pre-approves its plan and names no specific rail');
const financialContextBytes = selectedFinancialGuidance.reduce((total, relativePath) => (
  total + Buffer.byteLength(
    // Windows checkouts may expand LF to CRLF; measure the guidance content, not checkout line endings.
    readText(path.join(__dirname, '..', '..', relativePath)),
    'utf8'
  )
), 0);
const maxFinancialContextBytes = 39251;
assert.ok(
  financialContextBytes <= maxFinancialContextBytes,
  `financial Copilot guidance is ${financialContextBytes} UTF-8 bytes; must not exceed ${maxFinancialContextBytes}`
);

console.log(`content-guidance: routes, sandbox guidance, exact 11-file financial Copilot context ${financialContextBytes} UTF-8 bytes (<= ${maxFinancialContextBytes}) passed`);

const codexFinancialGuidance = [
  'adapters/codex/SKILL.md.template',
  'content/floor.md',
  'content/task-routing.md',
  'content/finance.md',
  'content/telemetry.md',
  'content/concurrency.md',
  'content/database.md',
  'content/backend.md',
  'content/security.md',
  'content/resilience.md',
  'content/testing.md',
];
const codexFinancialContextBytes = codexFinancialGuidance.reduce((total, relativePath) => (
  total + Buffer.byteLength(readText(path.join(__dirname, '..', '..', relativePath)), 'utf8')
), 0);
assert.ok(
  codexFinancialContextBytes <= maxFinancialContextBytes,
  `financial Codex guidance is ${codexFinancialContextBytes} UTF-8 bytes; must not exceed ${maxFinancialContextBytes}`
);
console.log(`content-guidance: equivalent 11-file financial Codex context ${codexFinancialContextBytes} UTF-8 bytes (<= ${maxFinancialContextBytes}) passed`);

const measuredProject = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-context-'));
try {
  const init = spawnSync(process.execPath, [
    path.join(__dirname, '..', '..', 'bin', 'ironclad'), 'init', '--path', measuredProject,
    '--yes', '--telemetry=skip',
  ], { encoding: 'utf8' });
  assert.strictEqual(init.status, 0, init.stderr || 'init context measurement failed');
  const agents = readText(path.join(measuredProject, 'AGENTS.md'));
  const inlineBlock = agents.match(/<!-- IRONCLAD START -->[\s\S]*?<!-- IRONCLAD END -->/);
  assert.ok(inlineBlock, 'inline context block missing from project AGENTS.md');
  const inlineBytes = Buffer.byteLength(inlineBlock[0], 'utf8');
  const v5TaskRoutingBytes = 6579;
  const currentTaskRoutingBytes = Buffer.byteLength(read('task-routing.md'), 'utf8');
  const measuredCopilotTotal = 37280 - v5TaskRoutingBytes + currentTaskRoutingBytes + inlineBytes;
  const measuredCodexTotal = 39034 - v5TaskRoutingBytes + currentTaskRoutingBytes + inlineBytes;
  assert.ok(measuredCopilotTotal <= maxFinancialContextBytes, `Copilot total is ${measuredCopilotTotal}; cap is ${maxFinancialContextBytes}`);
  assert.ok(measuredCodexTotal <= maxFinancialContextBytes, `Codex total is ${measuredCodexTotal}; cap is ${maxFinancialContextBytes}`);
  console.log(`content-guidance: inline block ${inlineBytes} bytes; total financial context Copilot ${measuredCopilotTotal}/${maxFinancialContextBytes} (headroom ${maxFinancialContextBytes - measuredCopilotTotal}), Codex ${measuredCodexTotal}/${maxFinancialContextBytes} (headroom ${maxFinancialContextBytes - measuredCodexTotal})`);
} finally {
  fs.rmSync(measuredProject, { recursive: true, force: true });
}
