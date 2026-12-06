'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const sourcePath = path.join(ROOT, 'content', 'task-routing.md');
const template = fs.readFileSync(sourcePath, 'utf8');
const match = template.match(/<!-- IRONCLAD:ROUTING-TABLE START -->\r?\n([\s\S]*?)\r?\n<!-- IRONCLAD:ROUTING-TABLE END -->/);
assert.ok(match, 'canonical routing table markers are missing');

const home = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-routing-')), 'home with spaces');
fs.mkdirSync(home, { recursive: true });
const env = { ...process.env, HOME: home, USERPROFILE: home };
if (process.platform === 'win32') {
  env.LOCALAPPDATA = path.join(home, 'LocalAppData');
  env.APPDATA = path.join(home, 'AppData', 'Roaming');
}
const install = spawnSync('node', [path.join(ROOT, 'installer', 'install.js')], {
  input: '2,3\nN\n', env, encoding: 'utf8',
});
assert.strictEqual(install.status, 0, install.stderr || 'installer failed');

const skillDir = path.join(home, '.agents', 'skills', 'ironclad');
const expected = match[1].trim();
const codex = fs.readFileSync(path.join(home, '.codex', 'AGENTS.md'), 'utf8');
const installedRouting = fs.readFileSync(path.join(skillDir, 'task-routing.md'), 'utf8');
const installedFrontend = fs.readFileSync(path.join(skillDir, 'frontend.md'), 'utf8');
const skill = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
assert.strictEqual(installedRouting, template, 'Codex skill routing differs from canonical task-routing.md');
assert.match(installedRouting, /profile\/display name.*personal data/s, 'routing must classify user-linked profile names as personal data');
assert.match(installedRouting, /Plan-first confirmation: schema change, new dependency, architecture decision, significant restructuring, major upgrade, or hard-to-reverse\/ambiguous work/);
assert.doesNotMatch(installedRouting, /Planning a non-trivial or high-impact change/);
assert.match(installedRouting, /standalone algorithm, authorization helper, or library does not become backend work/);
assert.match(installedRouting, /Load it only when the change crosses an actual service\/API boundary/);
assert.match(installedRouting, /a language name, generic implementation detail, or plausible future concern is not evidence/);
assert.match(installedRouting, /standalone concurrent algorithm selects `concurrency\.md` and `testing\.md`; it does not select `backend\.md` or `architecture\.md`/);
assert.match(installedRouting, /`database\.md` only if the changed behavior persists or coordinates through stored state/);
assert.match(installedFrontend, /Keep every action keyboard-operable/);
assert.match(installedFrontend, /check that controls remain usable without horizontal page overflow/);
assert.match(installedFrontend, /Check accessible roles, names, and/);
assert.match(installedFrontend, /does not prove what a particular screen reader\s+speaks/);
assert.match(installedFrontend, /report runtime interaction/);
assert.ok(skill.startsWith('---\nname: ironclad\n'), 'Codex skill frontmatter is missing');
const description = skill.match(/^description: (.+)$/m)?.[1] || '';
assert.ok(description.length <= 220, `skill description should stay compact, got ${description.length} characters`);
for (const trigger of ['non-trivial', 'cross-cutting', 'security', 'personal data', 'concurrency', 'persistence', 'migrations', 'operations', 'infrastructure', 'mobile', 'data/ML']) {
  assert.ok(description.includes(trigger), `skill description lost its ${trigger} trigger`);
}
assert.match(skill, /search\s+`task-routing\.md` by that behavior and equivalent terms/i, 'Codex skill should route through a targeted lookup');
assert.match(skill, /Do not also load `ai-usage-policy\.md` or `language\.md` just\s+because a topic was supplied/);
assert.match(skill, /Load `ai-usage-policy\.md` only for the\s+plan-first conditions in `task-routing\.md`/);
assert.match(skill, /For work matching the plan-first row in `task-routing\.md`, follow `plan\.md`/);
assert.doesNotMatch(skill, /For high-impact or ambiguous work, follow `plan\.md`/);
assert.match(skill, /Do not print or load the full routing\s+table\./, 'Codex skill should avoid loading the full route table');
assert.match(skill, /profile\/display names.*personal data/s, 'Codex skill should recognize personal data even when the request omits privacy terminology');
assert.match(skill, /Probe\s+installed versions or environment only when metadata is missing, conflicts,/i, 'Codex skill should avoid routine toolchain probes');
assert.ok(codex.includes('$ironclad'), 'global Codex instructions do not point to the on-demand skill');
assert.ok(codex.length < 6000, `global Codex instructions should stay concise, got ${codex.length} bytes`);
const contentDir = path.join(home, '.ironclad', 'content');
const expectedCopilotRoutes = expected;
let copilotPath;
if (process.platform === 'darwin') {
  copilotPath = path.join(home, 'Library', 'Application Support', 'Code', 'User', 'prompts', 'copilot-instructions.md');
} else if (process.platform === 'win32') {
  copilotPath = path.join(env.APPDATA, 'Code', 'User', 'prompts', 'copilot-instructions.md');
} else {
  copilotPath = path.join(home, '.config', 'Code', 'User', 'prompts', 'copilot-instructions.md');
}
const copilot = fs.readFileSync(copilotPath, 'utf8');
assert.ok(copilot.includes(expectedCopilotRoutes), 'Copilot must render canonical routes with filenames intact');
assert.ok(
  copilot.includes(`Canonical content directory: \`${contentDir}\`. Resolve route filenames below relative to it.`),
  'Copilot must declare the canonical route directory once'
);
const copilotRoutingSection = copilot.split('### Task routing')[1].split('<!-- IRONCLAD END -->')[0];
assert.strictEqual(
  copilotRoutingSection.split(contentDir).length - 1,
  1,
  'Copilot routing section must include the canonical directory only once'
);
assert.ok(
  !copilot.includes(path.join(contentDir, 'plan.md')),
  'Copilot route entries must not repeat the canonical directory prefix'
);
for (const route of ['Architecture, paradigm, module boundary, or ownership decision', 'Native mobile application', 'Data pipelines, analytics, notebooks, or ML', 'Shell, CLI, CI/CD, infrastructure, deployment, or release']) {
  assert.ok(expected.includes(route), `canonical route missing: ${route}`);
}
for (const marker of ['package.json', 'pyproject.toml', 'pom.xml', '.csproj', 'go.mod', 'Cargo.toml', 'composer.json', 'Gemfile', 'Package.swift', 'CMakeLists.txt', 'pubspec.yaml', 'migration directories', 'CI workflow files']) {
  assert.ok(installedRouting.includes(marker), `language ecosystem coverage missing: ${marker}`);
}
for (const marker of ['Bazel', 'Meson', 'Gradle Kotlin DSL', 'FFI', '`unsafe` blocks', 'ABI boundaries', 'platform SDK']) {
  assert.ok(installedRouting.includes(marker), `non-exhaustive toolchain or native-boundary guidance missing: ${marker}`);
}
assert.match(skill, /Search by symbol and behavior; read only relevant files/);
assert.match(skill, /Keep file discovery and searches inside the active repository\/workspace[\s\S]*Do not search parent directories, home\/config directories, or temporary\s+roots by default/);
assert.match(skill, /native quiet\/summary modes/);
assert.match(skill, /On failure, expose\s+the complete relevant diagnostics/);
assert.match(skill, /without unrelated changes/);
assert.match(skill, /Run the narrowest check that proves the change/);
assert.doesNotMatch(skill, /Batch independent/);
assert.match(skill, /Keep the\s+final report concise/);
assert.match(skill, /include the necessary version\s+probe in the first inspection batch/);
assert.match(skill, /report only results from\s+after the last edit/);
assert.match(skill, /Read every selected primary and directly applicable\s+overlay/);
for (const [, filename] of expected.matchAll(/`([a-z0-9-]+\.md)`/g)) {
  assert.ok(fs.existsSync(path.join(skillDir, filename)), `route points to missing guidance: ${filename}`);
}
fs.rmSync(path.dirname(home), { recursive: true, force: true });
console.log('task-routing: Codex skill carries canonical routes; global AGENTS stays concise');
