#!/usr/bin/env node
'use strict';

/**
 * Checks plugins/ironclad against the Claude plugin directory's published
 * rules (see temp/IRONCLAD_3.0_DIRETORIO.md, step 6.2). Exits 1 and prints
 * every violation found, rather than stopping at the first one.
 *
 * Run with: node scripts/check-plugin-directory-rules.js
 */

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.join(__dirname, '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugins', 'ironclad');
const MAX_FILE_BYTES = 256 * 1024;
const MAX_FILES = 512;
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg']);
const FONT_EXTS = new Set(['.ttf', '.otf', '.woff', '.woff2']);

function listFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      out.push({ full, symlink: true });
    } else if (entry.isDirectory()) {
      out.push(...listFiles(full));
    } else if (entry.isFile()) {
      out.push({ full, symlink: false });
    }
  }
  return out;
}

function isTextFile(buf) {
  // A binary file almost always has a NUL byte; plain Markdown/JSON never does.
  return !buf.includes(0);
}

function main() {
  const errors = [];

  if (!fs.existsSync(PLUGIN_DIR)) {
    console.error(`FAIL: plugin folder missing: ${PLUGIN_DIR}`);
    process.exit(1);
  }

  const files = listFiles(PLUGIN_DIR);

  if (files.length > MAX_FILES) {
    errors.push(`folder has ${files.length} files, over the ${MAX_FILES} limit`);
  }

  for (const { full, symlink } of files) {
    const rel = path.relative(PLUGIN_DIR, full);
    if (symlink) {
      errors.push(`${rel}: symbolic link not allowed`);
      continue;
    }
    if (path.basename(full) === '.DS_Store') {
      errors.push(`${rel}: .DS_Store not allowed`);
      continue;
    }
    const ext = path.extname(full).toLowerCase();
    const isImageOrFont = IMAGE_EXTS.has(ext) || FONT_EXTS.has(ext);
    const stat = fs.statSync(full);
    if (!isImageOrFont && stat.size >= MAX_FILE_BYTES) {
      errors.push(`${rel}: ${stat.size} bytes, at or over the ${MAX_FILE_BYTES} limit`);
    }
    if (!isImageOrFont) {
      const buf = fs.readFileSync(full);
      if (!isTextFile(buf)) {
        errors.push(`${rel}: binary content outside an image/font file`);
      }
    }
  }

  if (fs.existsSync(path.join(PLUGIN_DIR, 'package.json'))) {
    errors.push('package.json present at plugin root, not allowed');
  }

  const readmePath = path.join(PLUGIN_DIR, 'README.md');
  if (!fs.existsSync(readmePath)) {
    errors.push('README.md missing');
  } else {
    const text = fs.readFileSync(readmePath, 'utf8');
    const stripped = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');
    const wordCount = stripped.split(/\s+/).filter(Boolean).length;
    if (wordCount < 40) {
      errors.push(`README.md has ${wordCount} words outside code blocks, under the 40-word minimum`);
    }
  }

  if (!fs.existsSync(path.join(PLUGIN_DIR, 'LICENSE'))) {
    errors.push('LICENSE missing');
  }

  if (errors.length > 0) {
    console.error(`FAIL: ${errors.length} directory-rule violation(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  console.log(`directory rules: ${files.length} files checked, all pass`);
}

main();
