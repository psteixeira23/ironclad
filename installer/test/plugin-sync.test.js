'use strict';

// Proves plugins/ironclad/skills/ironclad, plugins/ironclad/LICENSE, and
// plugins/ironclad/ADDITIONAL-PERMISSIONS.md have identical text after LF
// normalization to the generator (scripts/build-plugin.js, backed by
// installer/install.js's
// writeClaudeSkillFiles) produces from the single source of truth: content/,
// adapters/claude/SKILL.md.template, the root LICENSE, and the root
// ADDITIONAL-PERMISSIONS.md. A stale committed copy, or a hand-duplicated
// file that drifted from its source, fails this test. Also proves
// plugin.json's name/displayName match build-plugin.js's
// PLUGIN_NAME/PLUGIN_DISPLAY_NAME.

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readText } = require('./test-utils');

const REPO_ROOT = path.join(__dirname, '..', '..');
const { writeClaudeSkillFiles } = require(path.join(REPO_ROOT, 'installer', 'install.js'));
const { PLUGIN_NAME, PLUGIN_DISPLAY_NAME } = require(path.join(REPO_ROOT, 'scripts', 'build-plugin.js'));

function readDirFlat(dir) {
  const out = {};
  const walk = (current, prefix = '') => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const relative = path.join(prefix, entry.name).split(path.sep).join('/');
      if (entry.isDirectory()) walk(path.join(current, entry.name), relative);
      else if (entry.isFile()) out[relative] = readText(path.join(current, entry.name));
    }
  };
  walk(dir);
  return out;
}

function assertDirsEqual(expectedDir, actualDir, label) {
  const expected = readDirFlat(expectedDir);
  const actual = readDirFlat(actualDir);
  const expectedNames = Object.keys(expected).sort();
  const actualNames = Object.keys(actual).sort();
  assert.deepStrictEqual(
    actualNames,
    expectedNames,
    `${label}: file list differs (committed copy is out of sync with the generator)`
  );
  for (const name of expectedNames) {
    assert.strictEqual(
      actual[name],
      expected[name],
      `${label}: ${name} differs from what the generator produces`
    );
  }
}

function assertQuotedDescription(skillFile, label) {
  const frontmatter = skillFile.split('---', 3)[1] || '';
  assert.match(frontmatter, /^description: "(?:[^"\\]|\\.)*"\s*$/m, `${label}: description must be a valid quoted YAML scalar`);
}

const freshDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-plugin-sync-'));
try {
  const skillDir = path.join(freshDir, 'skills', 'ironclad');
  writeClaudeSkillFiles(skillDir);
  assertQuotedDescription(
    readText(path.join(REPO_ROOT, 'adapters', 'codex', 'SKILL.md.template')),
    'Codex skill template'
  );
  assertQuotedDescription(
    readText(path.join(REPO_ROOT, 'adapters', 'claude', 'SKILL.md.template')),
    'Claude skill template'
  );
  assertQuotedDescription(
    readText(path.join(skillDir, 'SKILL.md')),
    'Generated Claude plugin skill'
  );

  const committedSkillDir = path.join(REPO_ROOT, 'plugins', 'ironclad', 'skills', 'ironclad');
  assertDirsEqual(skillDir, committedSkillDir, 'plugins/ironclad/skills/ironclad');

  const rootLicense = readText(path.join(REPO_ROOT, 'LICENSE'));
  const pluginLicense = readText(path.join(REPO_ROOT, 'plugins', 'ironclad', 'LICENSE'));
  assert.strictEqual(pluginLicense, rootLicense, 'plugins/ironclad/LICENSE differs from the root LICENSE');

  const rootAdditionalPermissions = readText(path.join(REPO_ROOT, 'ADDITIONAL-PERMISSIONS.md'));
  const pluginAdditionalPermissions = readText(
    path.join(REPO_ROOT, 'plugins', 'ironclad', 'ADDITIONAL-PERMISSIONS.md')
  );
  assert.strictEqual(
    pluginAdditionalPermissions,
    rootAdditionalPermissions,
    'plugins/ironclad/ADDITIONAL-PERMISSIONS.md differs from the root ADDITIONAL-PERMISSIONS.md'
  );

  const version = readText(path.join(REPO_ROOT, 'VERSION')).trim();
  const pluginManifest = JSON.parse(
    readText(path.join(REPO_ROOT, 'plugins', 'ironclad', '.claude-plugin', 'plugin.json'))
  );
  assert.strictEqual(pluginManifest.version, version, 'plugin.json version differs from VERSION');
  assert.strictEqual(pluginManifest.name, PLUGIN_NAME, 'plugin.json name differs from build-plugin.js PLUGIN_NAME');
  assert.strictEqual(
    pluginManifest.displayName,
    PLUGIN_DISPLAY_NAME,
    'plugin.json displayName differs from build-plugin.js PLUGIN_DISPLAY_NAME'
  );

  const iconPath = path.join(REPO_ROOT, 'plugins', 'ironclad', pluginManifest.icon.replace(/^\.\//, ''));
  assert.ok(fs.existsSync(iconPath), `plugin.json icon path does not exist: ${iconPath}`);

  console.log(
    'plugin-sync: plugins/ironclad skill files, LICENSE, ADDITIONAL-PERMISSIONS.md, and manifest version match their sources'
  );
} finally {
  fs.rmSync(freshDir, { recursive: true, force: true });
}
