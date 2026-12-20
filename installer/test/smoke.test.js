'use strict';

// Installer smoke test. Runs install.js into an isolated temporary home
// directory and asserts it lands the expected files for all three
// harnesses. No test framework: plain node:assert, so it runs anywhere
// the installer runs (Node >= 18).

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { installerTestEnv, installedCliPaths, readText } = require('./test-utils');

const REPO_ROOT = path.join(__dirname, '..', '..');
const INSTALL_JS = path.join(REPO_ROOT, 'installer', 'install.js');
const CONTENT_SRC = path.join(REPO_ROOT, 'content');
const MARKER = '<!-- IRONCLAD START -->';

function run() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-smoke-'));
  // Redirect every home-derived path the installer uses into the temp dir.
  const env = installerTestEnv(home, { shell: 'zsh' });

  // install.js is interactive; "4" selects all harnesses. execFileSync
  // throws if the installer exits non-zero, which fails the test.
  execFileSync('node', [INSTALL_JS], {
    input: '4\ny\ny\nN\n',
    env,
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const mdFiles = fs.readdirSync(CONTENT_SRC).filter((f) => f.endsWith('.md'));
  assert.ok(mdFiles.length > 0, 'repo content/ has no .md files to install');

  // 1. Canonical content: every content/*.md must land in ~/.ironclad/content
  const contentDest = path.join(home, '.ironclad', 'content');
  for (const f of mdFiles) {
    assert.ok(
      fs.existsSync(path.join(contentDest, f)),
      `canonical content missing: ${f}`
    );
  }

  // 2. VERSION copied
  assert.ok(
    fs.existsSync(path.join(home, '.ironclad', 'VERSION')),
    'VERSION not copied to ~/.ironclad'
  );
  for (const name of ['telemetry.cjs', 'telemetry-canary.test.cjs', 'verify-telemetry.cjs', 'ironclad-telemetry.config.json']) {
    assert.ok(fs.existsSync(path.join(home, '.ironclad', 'templates', 'node', name)), `installed telemetry template missing: ${name}`);
  }

  // 3. Claude skill: SKILL.md plus every content file copied flat
  const skillDir = path.join(home, '.claude', 'skills', 'ironclad');
  assert.ok(fs.existsSync(path.join(skillDir, 'SKILL.md')), 'Claude SKILL.md missing');
  for (const f of mdFiles) {
    assert.ok(
      fs.existsSync(path.join(skillDir, f)),
      `Claude skill missing content file: ${f}`
    );
  }
  assert.ok(fs.existsSync(path.join(skillDir, 'templates', 'node', 'telemetry.cjs')), 'Claude skill telemetry template missing');

  // 4. bin command, at the platform-specific path
  const cliPaths = installedCliPaths(home);
  assert.ok(cliPaths.every((cliPath) => fs.existsSync(cliPath)), `ironclad CLI targets missing: ${cliPaths.join(', ')}`);

  // 5. Codex AGENTS.md with the demarcation marker
  const codexPath = path.join(home, '.codex', 'AGENTS.md');
  assert.ok(fs.existsSync(codexPath), 'Codex AGENTS.md missing');
  assert.ok(
    readText(codexPath).includes(MARKER),
    'Codex AGENTS.md missing Ironclad marker'
  );

  const codexSkillDir = path.join(home, '.agents', 'skills', 'ironclad');
  assert.ok(fs.existsSync(path.join(codexSkillDir, 'SKILL.md')), 'Codex skill SKILL.md missing');
  for (const f of mdFiles) {
    assert.ok(
      fs.existsSync(path.join(codexSkillDir, f)),
      `Codex skill missing content file: ${f}`
    );
  }

  // 6. Copilot CLI instructions with the marker, at the documented path
  const copilotPath = path.join(home, '.copilot', 'copilot-instructions.md');
  assert.ok(fs.existsSync(copilotPath), `Copilot instructions missing at ${copilotPath}`);
  assert.ok(
    readText(copilotPath).includes(MARKER),
    'Copilot instructions missing Ironclad marker'
  );

  fs.rmSync(home, { recursive: true, force: true });
  console.log('smoke test passed: installer lands files for all three harnesses');
}

run();
