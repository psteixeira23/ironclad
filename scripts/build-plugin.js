#!/usr/bin/env node
'use strict';

/**
 * Generates the plugin bundle's skill files, LICENSE and
 * ADDITIONAL-PERMISSIONS.md copies, and manifest name/displayName/version
 * from the single source of truth (content/, adapters/claude/, LICENSE,
 * ADDITIONAL-PERMISSIONS.md, VERSION, PLUGIN_NAME below). Does not touch
 * plugin.json's other fields, .claude-plugin/icon.png or README.md, which
 * are committed by hand under plugins/ironclad/.
 *
 * Run with: node scripts/build-plugin.js
 */

const fs = require('fs');
const path = require('path');

const { writeClaudeSkillFiles, REPO_ROOT } = require('../installer/install.js');

const PLUGIN_DIR = path.join(REPO_ROOT, 'plugins', 'ironclad');

// Claude plugin directory name: must not collide with another listed
// connector/publisher name (it was rejected as "ironclad" for that reason).
const PLUGIN_NAME = 'sirclad';
const PLUGIN_DISPLAY_NAME = 'Sir Clad Engineering Standards';

function writePluginManifest() {
  const manifestPath = path.join(PLUGIN_DIR, '.claude-plugin', 'plugin.json');
  const version = fs.readFileSync(path.join(REPO_ROOT, 'VERSION'), 'utf8').trim();
  const { name, ...rest } = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const manifest = { name: PLUGIN_NAME, displayName: PLUGIN_DISPLAY_NAME, ...rest, version };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
}

function build() {
  writeClaudeSkillFiles(path.join(PLUGIN_DIR, 'skills', 'ironclad'));
  fs.copyFileSync(path.join(REPO_ROOT, 'LICENSE'), path.join(PLUGIN_DIR, 'LICENSE'));
  fs.copyFileSync(
    path.join(REPO_ROOT, 'ADDITIONAL-PERMISSIONS.md'),
    path.join(PLUGIN_DIR, 'ADDITIONAL-PERMISSIONS.md')
  );
  writePluginManifest();
  console.log(`Plugin skill files, LICENSE, ADDITIONAL-PERMISSIONS.md, and manifest name written to ${PLUGIN_DIR}`);
}

if (require.main === module) {
  build();
}

module.exports = { build, PLUGIN_DIR, PLUGIN_NAME, PLUGIN_DISPLAY_NAME };
