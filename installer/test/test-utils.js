'use strict';

const fs = require('node:fs');
const path = require('node:path');

function normalizeLineEndings(value) {
  const text = Buffer.isBuffer(value) ? value.toString('utf8') : value;
  if (typeof text !== 'string') throw new TypeError('Expected text content');
  return text.replace(/\r\n/g, '\n');
}

function readText(filePath) {
  return normalizeLineEndings(fs.readFileSync(filePath, 'utf8'));
}

function readTextBuffer(filePath) {
  return Buffer.from(readText(filePath), 'utf8');
}

function installerTestEnv(home, options = {}) {
  const { shell, ...overrides } = options;
  const env = {
    ...process.env,
    ...overrides,
    HOME: home,
    USERPROFILE: home,
  };

  if (process.platform === 'win32') {
    env.LOCALAPPDATA = overrides.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    env.APPDATA = path.join(home, 'AppData', 'Roaming');
    delete env.SHELL;
  } else if (shell) {
    env.SHELL = `/bin/${shell}`;
  }

  return env;
}

function installedCliPaths(home) {
  const statePath = path.join(home, '.ironclad', 'install-state.json');
  const state = JSON.parse(readText(statePath));
  const expectedNames = process.platform === 'win32'
    ? new Set(['ironclad.js', 'ironclad.cmd'])
    : new Set(['ironclad']);
  const cliPaths = Object.keys(state.files)
    .filter((filePath) => expectedNames.has(path.basename(filePath).toLowerCase()))
    .sort();
  const foundNames = cliPaths.map((filePath) => path.basename(filePath).toLowerCase());

  if (foundNames.length !== expectedNames.size
    || [...expectedNames].some((name) => !foundNames.includes(name))) {
    throw new Error(`Install state does not contain the CLI targets for ${process.platform}`);
  }

  return cliPaths;
}

module.exports = {
  installerTestEnv,
  installedCliPaths,
  normalizeLineEndings,
  readText,
  readTextBuffer,
};
