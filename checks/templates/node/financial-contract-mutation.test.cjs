'use strict';

// Prove that the contract suite rejects both privacy and correlation regressions.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ironclad-financial-mutation-'));
const testFile = path.resolve(__dirname, 'financial-contract.test.cjs');
const fixtureFile = path.resolve(__dirname, 'fixture-adapter.cjs');
const original = fs.readFileSync(fixtureFile, 'utf8');

function contractFails(adapterSource, mutation) {
  const adapterPath = path.join(directory, `${mutation}.cjs`);
  fs.writeFileSync(adapterPath, adapterSource);
  try {
    execFileSync(process.execPath, ['--test', testFile], {
      env: { ...process.env, IRONCLAD_FINANCE_TEST_ADAPTER: adapterPath },
      stdio: 'ignore',
    });
    return false;
  } catch (error) {
    if (error.code === 'ENOENT') throw error;
    return true;
  }
}

try {
  const leakAnchor = '      // Exercise error and audit boundaries with the same untrusted context; retain only fixed fields.';
  assert.ok(original.includes(leakAnchor), 'leak mutation anchor must remain present');
  const leakMutation = original.replace(leakAnchor, '      operationalLogs.push({ ...untrustedFields });\n' + leakAnchor);
  assert.ok(contractFails(leakMutation, 'canary-leak'), 'contract suite must fail when a canary is emitted to logs');

  const correlationAnchor = "recordOperationalEvent({ correlationId, eventName: 'payment.charge.created'";
  assert.ok(original.includes(correlationAnchor), 'correlation mutation anchor must remain present');
  const correlationMutation = original.replace(
    correlationAnchor,
    "recordOperationalEvent({ correlationId: '00000000-0000-4000-8000-000000000099', eventName: 'payment.charge.created'"
  );
  assert.ok(contractFails(correlationMutation, 'correlation-break'), 'contract suite must fail when the operation correlation ID changes');
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}

console.log('financial-contract-mutation: canary leak and correlation break are rejected');
