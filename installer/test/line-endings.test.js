'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const repoFiles = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT })
  .toString('utf8')
  .split('\0')
  .filter(Boolean);
let textFiles = 0;
let binaryFiles = 0;

for (const relativePath of repoFiles) {
  const bytes = fs.readFileSync(path.join(ROOT, relativePath));
  const text = bytes.toString('utf8');
  const isUtf8Text = !bytes.includes(0) && Buffer.from(text, 'utf8').equals(bytes);

  if (!isUtf8Text) {
    binaryFiles += 1;
    continue;
  }

  textFiles += 1;
  assert.ok(!text.includes('\r'), `${relativePath} must use LF line endings in the checkout`);
}

console.log(`line-endings: ${textFiles} text files use LF; ${binaryFiles} binary files are excluded`);
