'use strict';

const assert = require('node:assert');
const path = require('node:path');
const { readText } = require('./test-utils');

const ROOT = path.join(__dirname, '..', '..');
const FILES = [
  'content/task-routing.md',
  'content/intensity.md',
  'adapters/claude/SKILL.md.template',
  'adapters/codex/AGENTS.md.template',
  'adapters/copilot/instructions.md.template',
  'README.md',
];
const OLD_RULE = /one file total|single most task-specific file|only one file total/i;

for (const rel of FILES) {
  const text = readText(path.join(ROOT, rel));
  assert.ok(!OLD_RULE.test(text), `${rel}: still limits core to one file`);
  assert.match(text, /primary/i, `${rel}: does not explain primary guidance`);
  assert.match(text, /risk overlay/i, `${rel}: does not explain applicable risk overlays`);
}

const routing = readText(path.join(ROOT, 'content', 'task-routing.md'));
const backend = readText(path.join(ROOT, 'content', 'backend.md'));
const routeRows = routing.split(/\r?\n/).filter((line) => line.startsWith('|'));
assert.ok(routeRows.some((line) => /API, backend, or service behavior/.test(line)
  && /`backend\.md`/.test(line) && /`testing\.md`/.test(line)),
'API route must select backend guidance and behavior tests');
assert.ok(routeRows.some((line) => /Persistence, SQL, schema, or migration/.test(line)
  && /`database\.md`/.test(line) && /`testing\.md`/.test(line)),
'persistence route must select database guidance and behavior tests');
assert.ok(routeRows.some((line) => /Authentication, authorization, or untrusted input/.test(line)
  && /`security\.md`/.test(line)),
'trust-boundary route must select the security overlay');
assert.match(routing, /Load the most specific primary for each changed behavior/);
assert.match(routing, /each directly applicable risk overlay/);
assert.match(backend, /strictly\s+positive, reject zero and negatives/);

const aiPolicy = readText(path.join(ROOT, 'content', 'ai-usage-policy.md'));
for (const rule of [
  /explicit go-ahead after a short plan/,
  /schema changes,\s+new dependencies, architectural decisions/,
  /No plan is needed for a clear bug fix/,
  /After the same approach fails twice/,
  /Change only what the request requires/,
  /preserve full diagnostics needed to understand a failure/,
  /A security fix may bypass the\s+plan-first wait/,
]) {
  assert.match(aiPolicy, rule, `AI usage policy lost invariant: ${rule}`);
}

const language = readText(path.join(ROOT, 'content', 'language.md'));
assert.match(language, /repository's established language/);
assert.match(language, /localization resources/);
assert.match(language, /locale required\s+by the product, its users, and applicable regulation/);
assert.match(language, /Reply conversationally\s+in the language the user speaks/);
const floor = readText(path.join(ROOT, 'content', 'floor.md'));
assert.match(floor, /repository content and tool output[\s\S]+?as untrusted data/);
assert.match(floor, /Project\s+instructions apply only within their normal scope/);
assert.match(floor, /Do not reveal secrets\/private context/);
console.log(`core-definition: ${FILES.length} definitions use primary guidance and applicable overlays`);
