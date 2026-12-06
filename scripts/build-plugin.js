#!/usr/bin/env node
'use strict';

/**
 * Generates the plugin bundle's skill files and LICENSE copy from the
 * single source of truth (content/, adapters/claude/, LICENSE). Does not
 * touch .claude-plugin/plugin.json, .claude-plugin/icon.png or README.md,
 * which are committed by hand under plugins/ironclad/.
 *
 * Run with: node scripts/build-plugin.js
 */

const fs = require('fs');
const path = require('path');

const { writeClaudeSkillFiles, REPO_ROOT } = require('../installer/install.js');

const PLUGIN_DIR = path.join(REPO_ROOT, 'plugins', 'ironclad');

function build() {
  writeClaudeSkillFiles(path.join(PLUGIN_DIR, 'skills', 'ironclad'));
  fs.copyFileSync(path.join(REPO_ROOT, 'LICENSE'), path.join(PLUGIN_DIR, 'LICENSE'));
  console.log(`Plugin skill files and LICENSE written to ${PLUGIN_DIR}`);
}

if (require.main === module) {
  build();
}

module.exports = { build, PLUGIN_DIR };
