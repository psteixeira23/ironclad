'use strict';

const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const INSTALL = path.join(ROOT, 'installer', 'install.js');

function run(home) {
  return spawnSync('node', [INSTALL], {
    input: '3\nN\n',
    env: { ...process.env, HOME: home, USERPROFILE: home, SHELL: '/bin/zsh' },
    encoding: 'utf8',
  });
}

function localCustomizationSurvivesUpdate() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-codex-skill-'));
  const first = run(home);
  assert.strictEqual(first.status, 0, first.stderr || 'initial install failed');
  const skill = path.join(home, '.agents', 'skills', 'ironclad');
  const customFile = path.join(skill, 'security.md');
  fs.appendFileSync(customFile, '\nLocal security exception for this machine.\n');
  fs.writeFileSync(path.join(skill, 'local-notes.md'), 'Keep this file.\n');

  const second = run(home);
  assert.strictEqual(second.status, 0, second.stderr || 'update failed');
  assert.match(second.stdout, /Preserved locally modified or unowned skill files:/);
  assert.match(second.stdout, /security\.md/);
  assert.match(second.stdout, /local-notes\.md/);
  assert.match(fs.readFileSync(customFile, 'utf8'), /Local security exception/);
  assert.strictEqual(fs.readFileSync(path.join(skill, 'local-notes.md'), 'utf8'), 'Keep this file.\n');
  fs.rmSync(home, { recursive: true, force: true });
}

function unownedSkillIsNeverOverwritten() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-codex-custom-'));
  const skill = path.join(home, '.agents', 'skills', 'ironclad');
  fs.mkdirSync(skill, { recursive: true });
  const customManifest = path.join(skill, 'SKILL.md');
  fs.writeFileSync(customManifest, 'User-owned skill.\n');
  const contentDir = path.join(home, '.ironclad', 'content');
  fs.mkdirSync(contentDir, { recursive: true });
  fs.writeFileSync(path.join(contentDir, 'local-policy.md'), 'Preserve me.\n');
  const binDir = path.join(home, '.local', 'bin');
  fs.mkdirSync(binDir, { recursive: true });
  fs.writeFileSync(path.join(binDir, 'ironclad'), 'user command\n');

  const result = run(home);
  assert.notStrictEqual(result.status, 0, 'installer must refuse an unowned skill');
  assert.match(result.stderr, /Refusing to overwrite unowned Codex skill/);
  assert.strictEqual(fs.readFileSync(customManifest, 'utf8'), 'User-owned skill.\n');
  assert.strictEqual(fs.readFileSync(path.join(contentDir, 'local-policy.md'), 'utf8'), 'Preserve me.\n');
  assert.strictEqual(fs.readFileSync(path.join(binDir, 'ironclad'), 'utf8'), 'user command\n');
  fs.rmSync(home, { recursive: true, force: true });
}

function managedSymlinkCannotOverwriteOutsideTarget() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-codex-symlink-'));
  const first = run(home);
  assert.strictEqual(first.status, 0, first.stderr || 'initial install failed');

  const skill = path.join(home, '.agents', 'skills', 'ironclad');
  const managedFile = path.join(skill, 'security.md');
  const outsideFile = path.join(home, 'external-security.md');
  const olderManagedContent = 'Previously installed Ironclad policy.\n';
  fs.writeFileSync(outsideFile, olderManagedContent);
  fs.unlinkSync(managedFile);
  fs.symlinkSync(outsideFile, managedFile);

  const manifestPath = path.join(skill, '.ironclad-install-manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.files['security.md'] = crypto.createHash('sha256').update(olderManagedContent).digest('hex');
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const result = run(home);
  assert.notStrictEqual(result.status, 0, 'installer must refuse a managed symlink');
  assert.match(result.stderr, /symbolic link/);
  assert.ok(fs.lstatSync(managedFile).isSymbolicLink(), 'installer replaced the custom symlink');
  assert.strictEqual(fs.readFileSync(outsideFile, 'utf8'), olderManagedContent);
  fs.rmSync(home, { recursive: true, force: true });
}

function invalidManifestCannotAuthorizeWrites() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-codex-manifest-'));
  const first = run(home);
  assert.strictEqual(first.status, 0, first.stderr || 'initial install failed');

  const manifestPath = path.join(home, '.agents', 'skills', 'ironclad', '.ironclad-install-manifest.json');
  const malformed = { version: 1, files: { 'security.md': 'not-a-sha256-hash' } };
  fs.writeFileSync(manifestPath, `${JSON.stringify(malformed)}\n`);

  const contentFile = path.join(home, '.ironclad', 'content', 'floor.md');
  const commandFile = path.join(home, '.local', 'bin', 'ironclad');
  fs.writeFileSync(contentFile, 'Do not replace after invalid manifest.\n');
  fs.mkdirSync(path.dirname(commandFile), { recursive: true });
  fs.writeFileSync(commandFile, 'keep command\n');

  const result = run(home);
  assert.notStrictEqual(result.status, 0, 'installer must reject malformed manifest hashes');
  assert.match(result.stderr, /invalid manifest/);
  assert.strictEqual(fs.readFileSync(contentFile, 'utf8'), 'Do not replace after invalid manifest.\n');
  assert.strictEqual(fs.readFileSync(commandFile, 'utf8'), 'keep command\n');
  fs.rmSync(home, { recursive: true, force: true });
}

localCustomizationSurvivesUpdate();
unownedSkillIsNeverOverwritten();
managedSymlinkCannotOverwriteOutsideTarget();
invalidManifestCannotAuthorizeWrites();
console.log('codex-skill: custom files, symlinks, and invalid manifests are protected');
