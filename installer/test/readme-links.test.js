'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { readText } = require('./test-utils');

const ROOT = path.join(__dirname, '..', '..');
const readme = readText(path.join(ROOT, 'README.md'));
const broken = [];
const markdownLink = /!?(?:\[[^\]]*\])\((<[^>]+>|[^\s)]+)(?:\s+[^)]*)?\)/g;

for (const match of readme.matchAll(markdownLink)) {
  const rawTarget = match[1].startsWith('<')
    ? match[1].slice(1, -1)
    : match[1];
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(rawTarget)) continue;

  const target = decodeURIComponent(rawTarget.split(/[?#]/, 1)[0]);
  if (!target) continue;
  const resolved = path.resolve(ROOT, target);
  if (!resolved.startsWith(`${ROOT}${path.sep}`) || !fs.existsSync(resolved)) {
    broken.push(`${rawTarget} (README.md:${readme.slice(0, match.index).split('\n').length})`);
  }
}

assert.deepEqual(broken, [], `README has broken relative links:\n${broken.join('\n')}`);
console.log('readme-links: all relative README links resolve inside the repository');
