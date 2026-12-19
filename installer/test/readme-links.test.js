'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { readText } = require('./test-utils');

const ROOT = path.join(__dirname, '..', '..');
const readmes = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', 'README.md', '**/README.md'],
  { cwd: ROOT, encoding: 'utf8' }
).split('\0').filter(Boolean);
const broken = [];
const markdownLink = /!?(?:\[[^\]]*\])\((<[^>]+>|[^\s)]+)(?:\s+[^)]*)?\)/g;

for (const readmePath of readmes) {
  const readme = readText(path.join(ROOT, readmePath));
  for (const match of readme.matchAll(markdownLink)) {
    const rawTarget = match[1].startsWith('<')
      ? match[1].slice(1, -1)
      : match[1];
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(rawTarget)) continue;

    const target = decodeURIComponent(rawTarget.split(/[?#]/, 1)[0]);
    if (!target) continue;
    const resolved = path.resolve(path.dirname(path.join(ROOT, readmePath)), target);
    if (!resolved.startsWith(`${ROOT}${path.sep}`) || !fs.existsSync(resolved)) {
      broken.push(`${rawTarget} (${readmePath}:${readme.slice(0, match.index).split('\n').length})`);
    }
  }
}

assert.ok(readmes.includes('README.md'), 'root README must be included');
assert.deepEqual(broken, [], `README files have broken relative links:\n${broken.join('\n')}`);
console.log(`readme-links: all ${readmes.length} repository README files have valid relative links`);
