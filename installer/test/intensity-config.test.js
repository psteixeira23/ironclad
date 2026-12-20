'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { installerTestEnv, readText } = require('./test-utils');

const ROOT = path.join(__dirname, '..', '..');
const adapters = [
  'adapters/claude/SKILL.md.template',
  'adapters/copilot/instructions.md.template',
  'adapters/codex/SKILL.md.template',
];

for (const relativePath of adapters) {
  const adapter = readText(path.join(ROOT, relativePath));
  assert.match(adapter, /\.ironclad\/config/, `${relativePath} must read the config inside the init directory`);
  assert.match(adapter, /(?:legacy[\s\S]{0,100}migrat|migrat[\s\S]{0,100}legacy)/i,
    `${relativePath} must explain migration from a legacy root .ironclad file`);
  assert.doesNotMatch(adapter, /read `\.ironclad` for the project level/i,
    `${relativePath} must not read the directory path as the old config file`);
}

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-intensity-home-'));
const project = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-intensity-project-'));
const legacyPath = path.join(project, '.ironclad');
const legacyText = '# Local project instructions\nmax\nKeep this note.\n';
fs.writeFileSync(legacyPath, legacyText, 'utf8');

try {
  const result = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'ironclad'), 'init', '--path', project, '--yes'], {
    cwd: ROOT,
    env: installerTestEnv(home),
    encoding: 'utf8',
  });
  assert.notStrictEqual(result.status, 0, 'init must refuse to reinterpret a legacy file as its directory');
  assert.match(result.stderr, /legacy[^\n]*\.ironclad/i);
  assert.match(result.stderr, /\.ironclad\/config/);
  assert.match(result.stderr, /preserv/i);
  assert.strictEqual(readText(legacyPath), legacyText, 'init must leave the legacy file untouched');
  for (const target of ['CLAUDE.md', 'AGENTS.md', '.github/muse-instructions.md']) {
    assert.ok(!fs.existsSync(path.join(project, target)), `init must not partly mutate ${target}`);
  }
  console.log('intensity-config: adapters use .ironclad/config; init rejects legacy files with migration guidance');
} finally {
  fs.rmSync(home, { recursive: true, force: true });
  fs.rmSync(project, { recursive: true, force: true });
}
