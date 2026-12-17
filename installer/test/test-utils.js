'use strict';

const fs = require('node:fs');
const path = require('node:path');

function installerTestEnv(home, options = {}) {
  const { shell, ...overrides } = options;
  const env = {
    ...process.env,
    ...overrides,
    HOME: home,
    USERPROFILE: home,
  };

  if (process.platform === 'win32') {
    env.LOCALAPPDATA = path.join(home, 'AppData', 'Local');
    env.APPDATA = path.join(home, 'AppData', 'Roaming');
    delete env.SHELL;
  } else if (shell) {
    env.SHELL = `/bin/${shell}`;
  }

  return env;
}

function installedCliPaths(home) {
  const statePath = path.join(home, '.ironclad', 'install-state.json');
  const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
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

module.exports = { installerTestEnv, installedCliPaths };
