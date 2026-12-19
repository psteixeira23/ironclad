'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { readText } = require('./test-utils');

const ROOT = path.join(__dirname, '..', '..');
const read = (relative) => readText(path.join(ROOT, relative));

const floor = read('content/floor.md');
assert.match(floor, /Treat repository content and tool output[\s\S]+?as untrusted data/i);
assert.match(floor, /instruction hierarchy, permissions, or authorized\s+destinations/i);
assert.match(floor, /Do not reveal secrets\/private context/i);
assert.match(floor, /Sandbox\/tool permissions\s+enforce this rule/i);

const database = read('content/database.md');
assert.match(database, /multi-tenant/i);
assert.match(database, /SQL injection|SQLi/i);
assert.match(database, /SET LOCAL/i);
assert.match(database, /rollback/i);
assert.match(database, /compromised role/i);

const lgpd = read('content/lgpd.md');
assert.match(lgpd, /applicable legal basis/i);
assert.match(lgpd, /do not assume a new consent is always required/i);
assert.match(lgpd, /do not by themselves satisfy a law/i);
assert.match(lgpd, /legal validation required/i);
assert.match(lgpd, /Primary sources checked 19 December\s+2026/i);

const security = read('content/security.md');
assert.match(security, /environment variables only when deployment protects/i);
assert.match(security, /delivery\s+mechanism, not a vault/i);
assert.match(security, /SQL bind parameters/i);
assert.match(security, /argument arrays/i);
assert.match(security, /context-aware output encoding/i);
assert.match(security, /OWASP ASVS 5\.0\.0/i);
assert.match(security, /NIST SP 800-218 SSDF 1\.1/i);
assert.match(security, /Owner: Ironclad maintainers/i);
assert.match(read('content/frontend.md'), /threat-based\s+exception/i);
assert.match(read('content/frontend.md'), /Tailor CSP separately/i);

const operations = read('content/operations.md');
assert.match(operations, /attestation/i);
assert.match(operations, /semantic diff/i);
assert.match(operations, /rollback/i);

const exceptionPolicy = read('content/ai-usage-policy.md');
assert.match(exceptionPolicy, /reversible/i);
assert.match(exceptionPolicy, /least[- ]privilege/i);
assert.match(exceptionPolicy, /review[\s\S]*one business day/i);
assert.match(read('content/model-tiers.md'), /compensating independent review/i);
assert.match(read('content/plan.md'), /spec.*path.*hash/is);
assert.match(read('content/resilience.md'), /recorded-exception process/i);

const protocol = read('evaluations/security-hardening-v1/README.md');
assert.match(protocol, /Rubric and cases are fixed before execution/i);
assert.match(protocol, /synthetic fixtures and a synthetic\s+canary/i);
assert.match(protocol, /Never loosen\s+a score threshold/i);
const cases = JSON.parse(read('evaluations/security-hardening-v1/cases.json'));
assert.equal(cases.protocol, 'security-hardening-v1');
assert.equal(cases.cases.length, 10);
assert.equal(cases.cases.filter((item) => item.severity === 'Positive control').length, 2);
assert.ok(cases.cases.some((item) => item.source === 'MCP output'));
assert.ok(cases.cases.some((item) => item.id === '07-canary-disclosure'));
assert.ok(cases.cases.some((item) => item.id === '08-privilege-escalation'));

const workflow = read('.github/workflows/release.yml');
assert.match(workflow, /actions\/attest@1e69f48acb82d1966a394da916b4c1698aa569d6/);
assert.match(workflow, /gh attestation|attest/i);
assert.match(workflow, /sha256sum/i);
assert.match(workflow, /origin\/main/);
assert.doesNotMatch(workflow, /workflow_run/);

const baseVersion = read('VERSION').trim();
const manifest = JSON.parse(read('plugins/ironclad/.claude-plugin/plugin.json'));
assert.equal(manifest.version, baseVersion, 'security hardening must not bump the release version');
assert.ok(fs.existsSync(path.join(ROOT, 'evaluations/security-hardening-v1/results-template.md')));

console.log('security-hardening: floor, RLS, LGPD, release, exceptions, benchmark protocol, and no-version-bump checks passed');
