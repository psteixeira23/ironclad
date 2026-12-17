'use strict';

// The measured 3.0 baseline intentionally has no voice block. Keep the
// regression test aligned with that source; do not restore measured text.

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const FLOOR_PATH = path.join(__dirname, '..', '..', 'content', 'floor.md');
const text = fs.readFileSync(FLOOR_PATH, 'utf8');
assert.ok(!text.includes('IRONCLAD:VOICE START'), 'voice block must remain absent after the 3.0 ablation');
assert.ok(!/^## Voice\s*$/m.test(text), 'empty Voice heading must not remain in the floor');
console.log('voice-block: removed in the measured 3.0 baseline');

const match = text.match(/<!-- IRONCLAD:CLOSING-NOTE START -->\r?\n([\s\S]*?)\r?\n<!-- IRONCLAD:CLOSING-NOTE END -->/);
assert.ok(match, 'closing-note markers not found');
const lines = match[1].split(/\r?\n/).filter((line) => line.length > 0).length;
assert.ok(lines <= 2, `closing note must be at most 2 lines, found ${lines}`);
console.log(`closing-note: ${lines} line(s), within the 2-line limit`);
