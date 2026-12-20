#!/usr/bin/env node
'use strict';

/**
 * Ironclad installer.
 *
 * Cross-platform by design: uses path.join and os.homedir() throughout,
 * no hardcoded separators, no POSIX-only assumptions, no shell scripts.
 * Run with: node install.js
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const readline = require('readline');
const crypto = require('crypto');

const { upsertDemarcatedBlock } = require(path.join(__dirname, '..', 'bin', 'ironclad'));

const REPO_ROOT = path.join(__dirname, '..');
const CONTENT_SRC = path.join(REPO_ROOT, 'content');
const ADAPTERS_DIR = path.join(REPO_ROOT, 'adapters');

const IRONCLAD_HOME = path.join(os.homedir(), '.ironclad');
const CONTENT_DEST = path.join(IRONCLAD_HOME, 'content');

const IRONCLAD_START = '<!-- IRONCLAD START -->';
const IRONCLAD_END = '<!-- IRONCLAD END -->';

const CODEX_SIZE_WARNING_BYTES = 30 * 1024; // conservative warning threshold; cap value is not stated on the cited docs page

function readBanner() {
  try {
    return fs.readFileSync(path.join(__dirname, 'banner.txt'), 'utf8');
  } catch (err) {
    return 'IRONCLAD';
  }
}

const summary = [];

function log(message) {
  console.log(message);
}

function copyDirFlat(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const src = path.join(srcDir, entry.name);
    const dest = path.join(destDir, entry.name);
    fs.copyFileSync(src, dest);
  }
}

function copyTree(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, entry.name);
    const dest = path.join(destDir, entry.name);
    if (entry.isDirectory()) copyTree(src, dest);
    else if (entry.isFile()) fs.copyFileSync(src, dest);
  }
}

function installCanonicalContent() {
  copyDirFlat(CONTENT_SRC, CONTENT_DEST);
  copyTree(path.join(CONTENT_SRC, 'templates'), path.join(IRONCLAD_HOME, 'templates'));
  log(`Canonical content copied to ${CONTENT_DEST}`);
  summary.push(`Canonical content: ${CONTENT_DEST}`);

  const versionSrc = path.join(REPO_ROOT, 'VERSION');
  const versionDest = path.join(IRONCLAD_HOME, 'VERSION');
  try {
    fs.copyFileSync(versionSrc, versionDest);
  } catch (err) {
    log('Warning: could not copy VERSION file, "ironclad --version" may not work.');
  }
}

function installBinCommand() {
  const binSrc = path.join(REPO_ROOT, 'bin', 'ironclad');

  if (process.platform === 'win32') {
    const binDir = path.join(process.env.LOCALAPPDATA || os.homedir(), 'Ironclad', 'bin');
    fs.mkdirSync(binDir, { recursive: true });

    const jsDest = path.join(binDir, 'ironclad.js');
    fs.copyFileSync(binSrc, jsDest);

    const cmdWrapper = '@echo off\r\nnode "%~dp0ironclad.js" %*\r\n';
    fs.writeFileSync(path.join(binDir, 'ironclad.cmd'), cmdWrapper, 'utf8');

    log(`ironclad command installed at ${binDir}`);
    summary.push(`ironclad command: ${binDir} (invoke with "ironclad --version")`);

    const pathEnv = process.env.PATH || '';
    const normalizedBinDir = path.resolve(binDir).replace(/[\\/]+$/, '').toLowerCase();
    const onPath = pathEnv.split(path.delimiter).some((entry) => (
      path.resolve(entry.trim()).replace(/[\\/]+$/, '').toLowerCase() === normalizedBinDir
    ));
    if (!onPath) {
      log(`Note: ${binDir} is not on your PATH yet. Add it in`);
      log('System Properties > Environment Variables, then open a new terminal.');
    }
    return { binDir, onPath };
  } else {
    const binDir = path.join(os.homedir(), '.local', 'bin');
    fs.mkdirSync(binDir, { recursive: true });

    const dest = path.join(binDir, 'ironclad');
    fs.copyFileSync(binSrc, dest);
    fs.chmodSync(dest, 0o755);

    log(`ironclad command installed at ${dest}`);
    summary.push(`ironclad command: ${dest} (invoke with "ironclad --version")`);

    const pathEnv = process.env.PATH || '';
    const onPath = pathEnv.split(':').includes(binDir);
    if (!onPath) {
      log(`Note: ${binDir} is not on your PATH yet.`);
    }
    return { binDir, onPath };
  }
}

// Writes the Claude Code skill (SKILL.md plus the flat content files it
// reads) into skillDir. Shared by installClaude() below and by
// scripts/build-plugin.js, so the plugin bundle's skill copy is generated
// from the same source instead of duplicated by hand.
function writeClaudeSkillFiles(skillDir) {
  fs.mkdirSync(skillDir, { recursive: true });

  const templatePath = path.join(ADAPTERS_DIR, 'claude', 'SKILL.md.template');
  const template = fs.readFileSync(templatePath, 'utf8');
  fs.writeFileSync(path.join(skillDir, 'SKILL.md'), template, 'utf8');

  copyDirFlat(CONTENT_SRC, skillDir);
  copyTree(path.join(CONTENT_SRC, 'templates'), path.join(skillDir, 'templates'));
}

function installClaude() {
  const skillDir = path.join(os.homedir(), '.claude', 'skills', 'ironclad');
  writeClaudeSkillFiles(skillDir);

  log(`Claude Code skill installed at ${skillDir}`);
  log('Run `ironclad init` inside each project where Ironclad should apply');
  log('to generate versioned project rules for Claude Code, Codex, and Copilot.');
  summary.push(`Claude Code: skill installed at ${skillDir} (invoke with /ironclad)`);
  summary.push('Project setup: run `ironclad init` to generate versioned rules for all three harnesses');
}

// Every prompt in this installer shares one line reader, created once in
// main() and closed once at the end. `rl.question()`, tried first, broke
// across three prompts asked in sequence: a batch of piped-in answers
// (every answer written at once, the only way non-interactive input
// works, for scripting and for these tests) can finish arriving, and end
// stdin, before the installer's own, slower install steps get around to
// asking the second or third question; `rl.question()` only looks for
// the next line once it is called, so a line that arrived earlier and
// sits unclaimed when the stream already ended is simply dropped, and
// the call either hangs or throws `ERR_USE_AFTER_CLOSE` depending on
// exactly when that happens. A persistent `'line'` listener instead
// buffers every line the moment it arrives, decoupling arrival from the
// later `nextLine()` call that claims it, so a line written well before
// its question is asked is not lost. `null` means stdin closed with no
// more lines buffered, not "empty answer"; a real interactive user never
// hits this, their terminal does not close itself between prompts.
function createLineReader() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const buffered = [];
  let closed = false;
  rl.on('line', (line) => buffered.push(line));
  rl.on('close', () => {
    closed = true;
  });

  function nextLine() {
    if (buffered.length > 0) {
      return Promise.resolve(buffered.shift());
    }
    if (closed) {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      const onLine = () => {
        rl.removeListener('close', onClose);
        resolve(buffered.shift());
      };
      const onClose = () => {
        rl.removeListener('line', onLine);
        resolve(null);
      };
      rl.once('line', onLine);
      rl.once('close', onClose);
    });
  }

  return { rl, nextLine };
}

function askQuestion(prompter, question) {
  process.stdout.write(question);
  return prompter.nextLine().then((line) => (line === null ? null : line.trim()));
}

// `[Y/n]`: on by default. The block is reversible (demarcated, removable
// by deleting the two marker lines and what is between them) and fixes
// the installer's main gap, automatic skill invocation is probabilistic.
function promptGlobalBlock(prompter) {
  return askQuestion(
    prompter,
    '\nWrite Ironclad\'s floor into your global ~/.claude/CLAUDE.md, so it\n' +
    'applies to every session deterministically, not only when Claude Code\n' +
    'decides to invoke the skill on its own? [Y/n] '
  );
}

function globalClaudeMdPath() {
  return path.join(os.homedir(), '.claude', 'CLAUDE.md');
}

function installGlobalBlock() {
  const floorPath = path.join(os.homedir(), '.ironclad', 'content', 'floor.md');
  const floorText = fs.readFileSync(floorPath, 'utf8').trim();

  const block = [
    IRONCLAD_START,
    '',
    '## Ironclad',
    '',
    'Files named below with no path are in `~/.claude/skills/ironclad/`.',
    '',
    floorText,
    '',
    IRONCLAD_END,
  ].join('\n');

  const targetPath = globalClaudeMdPath();
  upsertDemarcatedBlock(targetPath, block);
  log(`Ironclad floor written to ${targetPath}`);
  summary.push(`Global floor: ${targetPath} (always loaded, every session)`);
}

// `[y/N]`: off by default, modifying the user's shell startup file is
// more invasive than a demarcated block in a markdown file.
function promptPath(prompter, binDir) {
  return askQuestion(prompter, `\nAdd ${binDir} to your PATH by appending to your shell's rc file? [y/N] `);
}

function shellRcPath() {
  const shell = process.env.SHELL || '';
  const home = os.homedir();
  if (shell.endsWith('zsh')) return path.join(home, '.zshrc');
  if (shell.endsWith('bash')) return path.join(home, '.bashrc');
  // Default to .zshrc, the macOS default shell since Catalina; a user on
  // a less common shell gets the printed fallback instruction instead.
  return path.join(home, '.zshrc');
}

// Idempotent: checks the exact export line before appending, so running
// the installer, or this prompt, twice in a row never duplicates it.
function appendPathToRc(binDir) {
  const rcPath = shellRcPath();
  const exportLine = `export PATH="${binDir}:$PATH"`;
  let existing = '';
  if (fs.existsSync(rcPath)) {
    existing = fs.readFileSync(rcPath, 'utf8');
  }
  if (existing.includes(exportLine)) {
    log(`${rcPath} already has ${binDir} on PATH, nothing to add.`);
    summary.push(`PATH: already present in ${rcPath}`);
    return;
  }
  const separator = existing.length === 0 || existing.endsWith('\n') ? '' : '\n';
  fs.appendFileSync(rcPath, `${separator}${exportLine}\n`, 'utf8');
  log(`Added ${binDir} to PATH in ${rcPath}. Run "source ${rcPath}" or open a new terminal.`);
  summary.push(`PATH: added to ${rcPath}`);
}

/** Resolve GitHub Copilot CLI's documented personal instructions path. */
function getCopilotInstructionsPath() {
  return path.join(os.homedir(), '.copilot', 'copilot-instructions.md');
}

const FLOOR_FILE_REFS = [
  'ai-usage-policy.md',
  'language.md',
  'security.md',
  'lgpd.md',
  'before-reporting.md',
  'task-routing.md',
];

// Renders content/floor.md for inlining into an adapter template that
// nests it one heading level deeper (## -> ###) and resolves its bare
// `file.md` references to {{CONTENT_DIR}}/file.md, so that same-source
// single-source rule holds for Codex and Copilot too: each adapter's
// `{{FLOOR}}` placeholder expands to floor.md's own text, not a
// hand-maintained paraphrase of it that can drift out of sync.
function renderFloorForTemplate() {
  const floorPath = path.join(CONTENT_SRC, 'floor.md');
  let text = fs.readFileSync(floorPath, 'utf8').trim();
  text = text.replace(/^# Floor\r?\n+/, ''); // the adapter's own heading replaces this title
  text = text.replace(/^## /gm, '### ');
  for (const name of FLOOR_FILE_REFS) {
    const pattern = new RegExp('`' + name.replace('.', '\\.') + '`', 'g');
    text = text.replace(pattern, '`{{CONTENT_DIR}}/' + name + '`');
  }
  return text;
}

function renderTemplate(template) {
  let rendered = template;
  if (rendered.includes('{{FLOOR}}')) {
    rendered = rendered.split('{{FLOOR}}').join(renderFloorForTemplate());
  }
  if (rendered.includes('{{CONTENT_DIR}}')) {
    rendered = rendered.split('{{CONTENT_DIR}}').join(CONTENT_DEST);
  }
  return rendered;
}

// Templates carry maintainer-facing notes before the IRONCLAD START marker
// (context for whoever edits the template). Only the marked block itself
// is meant to land in the installed file; passing the whole template to
// upsertDemarcatedBlock would write that preamble too, and since it sits
// outside the markers, a later reinstall can't find and replace it, so it
// duplicates on every run.
function extractMarkedBlock(template) {
  const startIdx = template.indexOf(IRONCLAD_START);
  const endIdx = template.indexOf(IRONCLAD_END);
  if (startIdx === -1 || endIdx === -1) {
    throw new Error('template is missing IRONCLAD START/END markers');
  }
  return template.slice(startIdx, endIdx + IRONCLAD_END.length);
}

function installCopilot() {
  const templatePath = path.join(ADAPTERS_DIR, 'copilot', 'instructions.md.template');
  const template = fs.readFileSync(templatePath, 'utf8');
  const rendered = renderTemplate(extractMarkedBlock(template));

  const targetPath = getCopilotInstructionsPath();
  upsertDemarcatedBlock(targetPath, rendered);

  log(`GitHub Copilot CLI instructions written to ${targetPath}`);
  summary.push(`GitHub Copilot CLI: instructions written at ${targetPath}`);
}

function installCodex(skillState) {
  installCodexSkill(skillState);

  const templatePath = path.join(ADAPTERS_DIR, 'codex', 'AGENTS.md.template');
  const template = fs.readFileSync(templatePath, 'utf8');
  const rendered = renderTemplate(extractMarkedBlock(template));

  const targetPath = path.join(os.homedir(), '.codex', 'AGENTS.md');
  const updated = upsertDemarcatedBlock(targetPath, rendered);

  const sizeBytes = Buffer.byteLength(updated, 'utf8');
  log(`OpenAI Codex AGENTS.md updated at ${targetPath} (${sizeBytes} bytes)`);
  if (sizeBytes >= CODEX_SIZE_WARNING_BYTES) {
    log(`Warning: ${targetPath} is ${sizeBytes} bytes, at or above the installer's 30 KiB warning threshold.`);
    log('Codex applies a size cap to loaded instruction files; consider trimming this file.');
    log('See adapters/codex/README.md for the documented behavior and current limitations.');
    summary.push(`OpenAI Codex: AGENTS.md written at ${targetPath} (${sizeBytes} bytes, WARNING: at/over 30 KiB threshold)`);
  } else {
    summary.push(`OpenAI Codex: AGENTS.md written at ${targetPath} (${sizeBytes} bytes)`);
  }
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function codexSkillSourceFiles() {
  const skillTemplatePath = path.join(ADAPTERS_DIR, 'codex', 'SKILL.md.template');
  return [
    ['SKILL.md', skillTemplatePath],
    ...fs.readdirSync(CONTENT_SRC)
      .filter((name) => name.endsWith('.md'))
      .map((name) => [name, path.join(CONTENT_SRC, name)]),
  ];
}

function lstatIfExists(filePath) {
  try {
    return fs.lstatSync(filePath);
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

function assertNoCodexManagedSymlinks(skillDir, manifestPath, sourceFiles) {
  const paths = [skillDir, manifestPath, ...sourceFiles.map(([name]) => path.join(skillDir, name))];
  for (const filePath of paths) {
    const stat = lstatIfExists(filePath);
    if (stat?.isSymbolicLink()) {
      throw new Error(`Refusing to update Codex skill through symbolic link at ${filePath}`);
    }
  }
}

function isPlainObject(value) {
  return value !== null
    && typeof value === 'object'
    && !Array.isArray(value)
    && Object.getPrototypeOf(value) === Object.prototype;
}

function readCodexSkillState() {
  const skillDir = path.join(os.homedir(), '.agents', 'skills', 'ironclad');
  const manifestPath = path.join(skillDir, '.ironclad-install-manifest.json');
  const sourceFiles = codexSkillSourceFiles();
  assertNoCodexManagedSymlinks(skillDir, manifestPath, sourceFiles);

  let previous = null;
  const skillStat = lstatIfExists(skillDir);
  const manifestStat = lstatIfExists(manifestPath);
  if (skillStat && !skillStat.isDirectory()) {
    throw new Error(`Refusing to update Codex skill at non-directory path ${skillDir}`);
  }
  if (skillStat) {
    if (!manifestStat) {
      const entries = fs.readdirSync(skillDir);
      if (entries.length > 0) {
        throw new Error(`Refusing to overwrite unowned Codex skill at ${skillDir}`);
      }
    } else {
      if (!manifestStat.isFile()) {
        throw new Error(`Refusing to update Codex skill with an invalid manifest at ${manifestPath}`);
      }
      try {
        previous = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      } catch (err) {
        throw new Error(`Refusing to update Codex skill with an invalid manifest at ${manifestPath}`);
      }
      if (
        !isPlainObject(previous)
        || previous.version !== 1
        || !isPlainObject(previous.files)
        || Object.entries(previous.files).some(([name, hash]) => (
          !name || name === '.' || name === '..' || name.includes('/') || name.includes('\\')
          || typeof hash !== 'string' || !/^[a-f0-9]{64}$/i.test(hash)
        ))
      ) {
        throw new Error(`Refusing to update Codex skill with an invalid manifest at ${manifestPath}`);
      }
    }
  }

  return { skillDir, manifestPath, sourceFiles, previous };
}

function installCodexSkill(skillState) {
  const { skillDir, manifestPath, sourceFiles, previous } = skillState;
  assertNoCodexManagedSymlinks(skillDir, manifestPath, sourceFiles);

  fs.mkdirSync(skillDir, { recursive: true });
  const nextFiles = {};
  const preserved = [];
  const sourceNames = new Set(sourceFiles.map(([name]) => name));
  if (previous) {
    for (const name of fs.readdirSync(skillDir)) {
      if (name !== path.basename(manifestPath) && !sourceNames.has(name)) {
        preserved.push(name);
      }
    }
  }
  for (const [name, sourcePath] of sourceFiles) {
    const targetPath = path.join(skillDir, name);
    assertNoCodexManagedSymlinks(skillDir, manifestPath, sourceFiles);
    const sourceHash = sha256File(sourcePath);
    const priorHash = previous?.files?.[name];
    if (fs.existsSync(targetPath)) {
      const currentHash = sha256File(targetPath);
      if (!priorHash || currentHash !== priorHash) {
        preserved.push(name);
        nextFiles[name] = priorHash || currentHash;
        continue;
      }
    }
    fs.copyFileSync(sourcePath, targetPath);
    nextFiles[name] = sourceHash;
  }

  if (previous) {
    for (const [name, installedHash] of Object.entries(previous.files)) {
      if (sourceNames.has(name)) continue;
      const stalePath = path.join(skillDir, name);
      const currentHash = sha256IfFile(stalePath);
      if (currentHash === installedHash) {
        fs.unlinkSync(stalePath);
      } else if (currentHash !== null) {
        preserved.push(name);
      }
    }
  }

  assertNoCodexManagedSymlinks(skillDir, manifestPath, sourceFiles);
  fs.writeFileSync(manifestPath, `${JSON.stringify({ version: 1, files: nextFiles }, null, 2)}\n`, 'utf8');
  log(`OpenAI Codex skill installed at ${skillDir}`);
  summary.push(`OpenAI Codex skill: ${skillDir}`);
  if (preserved.length) {
    const uniquePreserved = [...new Set(preserved)].sort();
    log(`Preserved locally modified or unowned skill files: ${uniquePreserved.join(', ')}`);
    summary.push(`OpenAI Codex skill: preserved local files (${uniquePreserved.join(', ')})`);
  }
}

function promptHarnesses(prompter) {
  const question = [
    '',
    'Which harness(es) would you like to install Ironclad for?',
    '  1) Claude Code',
    '  2) GitHub Copilot CLI',
    '  3) OpenAI Codex',
    '  4) All',
    'Enter one or more numbers separated by commas (e.g. "1,3"), or "4" for all: ',
  ].join('\n');
  return askQuestion(prompter, question);
}

// `unknown` collects every comma-separated token that isn't a recognized
// harness number, so the caller can warn instead of silently ignoring a
// typo like "1,x".
function parseSelection(answer) {
  const normalized = answer.toLowerCase();
  if (normalized === '4' || normalized === 'all') {
    return { claude: true, copilot: true, codex: true, unknown: [] };
  }

  const parts = normalized.split(',').map((p) => p.trim()).filter((p) => p.length > 0);
  const known = new Set(['1', '2', '3']);
  return {
    claude: parts.includes('1'),
    copilot: parts.includes('2'),
    codex: parts.includes('3'),
    unknown: parts.filter((p) => !known.has(p)),
  };
}

function preflightCodexSkillInstall() {
  return readCodexSkillState();
}

function parseInstallerArgs(args) {
  const opts = { harnesses: null, yes: false, dryRun: false, uninstall: false };
  let i = 0;
  while (i < args.length) {
    const arg = args[i];
    if (arg === '--yes') {
      opts.yes = true;
      i += 1;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
      i += 1;
    } else if (arg === '--uninstall') {
      opts.uninstall = true;
      i += 1;
    } else if (arg === '--harness' || arg.startsWith('--harness=')) {
      const parsed = arg === '--harness' ? args[i + 1] : arg.slice('--harness='.length);
      if (!parsed || parsed.startsWith('--')) return { error: '--harness requires claude, copilot, codex, or all.' };
      const names = parsed.toLowerCase().split(',').map((name) => name.trim()).filter(Boolean);
      const allowed = new Set(['claude', 'copilot', 'copilot-cli', 'codex', 'all']);
      if (names.length === 0 || names.some((name) => !allowed.has(name))) {
        return { error: `Invalid --harness value "${parsed}". Use claude, copilot, codex, or all.` };
      }
      if (names.includes('all') && names.length !== 1) return { error: '--harness all cannot be combined with another harness.' };
      opts.harnesses = names.includes('all') ? ['claude', 'copilot', 'codex'] : [...new Set(names.map((name) => name === 'copilot-cli' ? 'copilot' : name))];
      i += arg === '--harness' ? 2 : 1;
    } else {
      return { error: `Unknown argument: ${arg}` };
    }
  }
  if ((opts.yes || opts.dryRun) && !opts.uninstall && !opts.harnesses) {
    return { error: '--yes and --dry-run require an explicit --harness selection.' };
  }
  if (opts.uninstall && opts.harnesses) return { error: '--uninstall cannot be combined with --harness.' };
  return opts;
}

function getGlobalInstallStatePath() {
  return path.join(IRONCLAD_HOME, 'install-state.json');
}

function allowedManagedPath(filePath) {
  const target = path.resolve(filePath);
  const home = path.resolve(os.homedir());
  const relative = path.relative(home, target);
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    const localAppData = path.resolve(process.env.LOCALAPPDATA);
    const localRelative = path.relative(localAppData, target).split(path.sep).join('/');
    if (/^Ironclad\/bin\/ironclad\.(?:js|cmd)$/i.test(localRelative)) return true;
  }
  if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) return false;
  const normalized = relative.split(path.sep).join('/');
  if (/^\.ironclad\/(?:VERSION|install-state\.json|content\/[^/]+\.md)$/.test(normalized)) return true;
  if (/^\.ironclad\/templates\/node\/[^/]+$/.test(normalized)) return true;
  if (/^\.claude\/skills\/ironclad\/(?:SKILL\.md|[^/]+\.md)$/.test(normalized)) return true;
  if (/^\.claude\/skills\/ironclad\/templates\/node\/[^/]+$/.test(normalized)) return true;
  if (/^\.agents\/skills\/ironclad\/(?:SKILL\.md|[^/]+\.md|\.ironclad-install-manifest\.json)$/.test(normalized)) return true;
  if (normalized === '.claude/CLAUDE.md' || normalized === '.copilot/copilot-instructions.md'
    || normalized === '.codex/AGENTS.md' || normalized === '.zshrc' || normalized === '.bashrc'
    || normalized === '.local/bin/ironclad') return true;
  return false;
}

function assertNoSymlinkComponents(filePath) {
  if (!allowedManagedPath(filePath)) throw new Error(`Refusing to manage an unexpected path: ${filePath}`);
  const home = path.resolve(os.homedir());
  const target = path.resolve(filePath);
  const localAppData = process.platform === 'win32' && process.env.LOCALAPPDATA ? path.resolve(process.env.LOCALAPPDATA) : null;
  const localRelative = localAppData ? path.relative(localAppData, target) : '..';
  const managedRoot = localAppData && localRelative && localRelative !== '..'
    && !localRelative.startsWith(`..${path.sep}`) && !path.isAbsolute(localRelative) ? localAppData : home;
  const relative = path.relative(managedRoot, target);
  let current = managedRoot;
  for (const part of relative.split(path.sep)) {
    current = path.join(current, part);
    const stat = lstatIfExists(current);
    if (stat?.isSymbolicLink()) throw new Error(`Refusing to manage a path through a symbolic link: ${current}`);
    if (current !== target && stat && !stat.isDirectory()) throw new Error(`Expected a directory at ${current}`);
  }
}

function readInstallState() {
  const statePath = getGlobalInstallStatePath();
  assertNoSymlinkComponents(statePath);
  if (!fs.existsSync(statePath)) return null;
  let state;
  try {
    state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  } catch (err) {
    throw new Error(`Refusing to continue with an invalid install state at ${statePath}`);
  }
  if (!state || state.version !== 1 || !state.files || typeof state.files !== 'object' || Array.isArray(state.files)) {
    throw new Error(`Refusing to continue with an unsupported install state at ${statePath}`);
  }
  for (const [filePath, entry] of Object.entries(state.files)) {
    assertNoSymlinkComponents(filePath);
    if (!entry || typeof entry !== 'object'
      || (entry.original_base64 !== null && typeof entry.original_base64 !== 'string')
      || (entry.installed_sha256 !== null && !/^[a-f0-9]{64}$/i.test(entry.installed_sha256))
      || (entry.mode !== null && !Number.isInteger(entry.mode))) {
      throw new Error(`Refusing to continue with invalid ownership metadata for ${filePath}`);
    }
    if (entry.original_base64 !== null && !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(entry.original_base64)) {
      throw new Error(`Refusing to continue with invalid backup data for ${filePath}`);
    }
  }
  return state;
}

function installTargets(selection, previousState) {
  const targets = new Set(previousState ? Object.keys(previousState.files) : []);
  const contentNames = fs.readdirSync(CONTENT_SRC).filter((name) => name.endsWith('.md'));
  const templateFiles = [];
  const collectTemplates = (dir, prefix = '') => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const relative = path.join(prefix, entry.name);
      if (entry.isDirectory()) collectTemplates(path.join(dir, entry.name), relative);
      else if (entry.isFile()) templateFiles.push(relative);
    }
  };
  collectTemplates(path.join(CONTENT_SRC, 'templates'));
  for (const name of contentNames) targets.add(path.join(CONTENT_DEST, name));
  for (const name of templateFiles) targets.add(path.join(IRONCLAD_HOME, 'templates', name));
  targets.add(path.join(IRONCLAD_HOME, 'VERSION'));

  if (process.platform === 'win32') {
    const binDir = path.join(process.env.LOCALAPPDATA || os.homedir(), 'Ironclad', 'bin');
    targets.add(path.join(binDir, 'ironclad.js'));
    targets.add(path.join(binDir, 'ironclad.cmd'));
  } else {
    targets.add(path.join(os.homedir(), '.local', 'bin', 'ironclad'));
    targets.add(shellRcPath());
  }
  if (selection.claude) {
    const skillDir = path.join(os.homedir(), '.claude', 'skills', 'ironclad');
    targets.add(path.join(skillDir, 'SKILL.md'));
    for (const name of contentNames) targets.add(path.join(skillDir, name));
    for (const name of templateFiles) targets.add(path.join(skillDir, 'templates', name));
    targets.add(globalClaudeMdPath());
  }
  if (selection.copilot) targets.add(getCopilotInstructionsPath());
  if (selection.codex) {
    const skillDir = path.join(os.homedir(), '.agents', 'skills', 'ironclad');
    targets.add(path.join(skillDir, 'SKILL.md'));
    targets.add(path.join(skillDir, '.ironclad-install-manifest.json'));
    for (const name of contentNames) targets.add(path.join(skillDir, name));
    targets.add(path.join(os.homedir(), '.codex', 'AGENTS.md'));
  }
  targets.delete(getGlobalInstallStatePath());
  for (const filePath of targets) assertNoSymlinkComponents(filePath);
  return [...targets];
}

function captureInstallState(targets, previousState) {
  const files = { ...(previousState?.files || {}) };
  for (const filePath of targets) {
    if (files[filePath]) continue;
    const stat = lstatIfExists(filePath);
    if (stat && !stat.isFile()) throw new Error(`Refusing to back up a non-file install target: ${filePath}`);
    files[filePath] = stat
      ? { original_base64: fs.readFileSync(filePath).toString('base64'), mode: stat.mode & 0o777, installed_sha256: null }
      : { original_base64: null, mode: null, installed_sha256: null };
  }
  return { version: 1, created_at: previousState?.created_at || new Date().toISOString(), files };
}

function sha256IfFile(filePath) {
  const stat = lstatIfExists(filePath);
  if (!stat) return null;
  // Distinguish absence from a path that changed into a symlink or another
  // object. Uninstall may remove/restore only the exact installed file.
  if (stat.isSymbolicLink() || !stat.isFile()) return 'not-a-regular-file';
  return sha256File(filePath);
}

function removeObsoleteRules(state, selection) {
  if (!state) return;
  const sourceNames = new Set(fs.readdirSync(CONTENT_SRC).filter((name) => name.endsWith('.md')));
  const currentClaudeNames = selection.claude ? sourceNames : new Set();
  for (const [filePath, entry] of Object.entries(state.files)) {
    const isCanonicalRule = path.dirname(filePath) === CONTENT_DEST && path.extname(filePath) === '.md';
    const claudeSkillDir = path.join(os.homedir(), '.claude', 'skills', 'ironclad');
    const isClaudeRule = selection.claude && path.dirname(filePath) === claudeSkillDir
      && path.extname(filePath) === '.md' && path.basename(filePath) !== 'SKILL.md';
    if (!(isCanonicalRule || isClaudeRule)) continue;
    const currentNames = isCanonicalRule ? sourceNames : currentClaudeNames;
    if (currentNames.has(path.basename(filePath))) continue;
    const currentHash = sha256IfFile(filePath);
    if (currentHash && entry.installed_sha256 === currentHash) {
      fs.unlinkSync(filePath);
      entry.installed_sha256 = null;
    }
  }
}

function writeInstallState(state, targets, beforeHashes, isFirstInstall) {
  for (const filePath of new Set([...targets, ...Object.keys(state.files)])) {
    if (!state.files[filePath]) continue;
    const currentHash = sha256IfFile(filePath);
    if (currentHash !== beforeHashes[filePath]) {
      state.files[filePath].installed_sha256 = currentHash;
    } else if (state.files[filePath].installed_sha256 === null) {
      delete state.files[filePath];
    }
  }
  const statePath = getGlobalInstallStatePath();
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  assertNoSymlinkComponents(statePath);
  const tempPath = `${statePath}.tmp-${process.pid}-${crypto.randomBytes(8).toString('hex')}`;
  fs.writeFileSync(tempPath, `${JSON.stringify(state, null, 2)}\n`, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
  fs.chmodSync(tempPath, 0o600);
  fs.renameSync(tempPath, statePath);
}

function listUninstallActions(state) {
  return Object.entries(state.files).map(([filePath, entry]) => {
    assertNoSymlinkComponents(filePath);
    const current = sha256IfFile(filePath);
    return { filePath, entry, current, safe: current === entry.installed_sha256 };
  });
}

function removeEmptyParents(startDir) {
  const roots = [path.resolve(os.homedir())];
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) roots.push(path.resolve(process.env.LOCALAPPDATA));
  let current = path.resolve(startDir);
  const root = roots.find((candidate) => {
    const relative = path.relative(candidate, current);
    return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
  });
  if (!root) return;
  while (current !== root && current.startsWith(`${root}${path.sep}`)) {
    try {
      fs.rmdirSync(current);
      current = path.dirname(current);
    } catch (err) {
      if (['ENOTEMPTY', 'EEXIST', 'ENOENT'].includes(err.code)) return;
      throw err;
    }
  }
}

function uninstall(state, dryRun) {
  const actions = listUninstallActions(state);
  for (const action of actions) {
    if (!action.safe) {
      log(`Preserved locally changed file: ${action.filePath}`);
      continue;
    }
    if (dryRun) {
      log(`${action.entry.original_base64 === null ? 'Would remove' : 'Would restore'}: ${action.filePath}`);
      continue;
    }
    if (action.entry.original_base64 === null) {
      if (lstatIfExists(action.filePath)) fs.unlinkSync(action.filePath);
    } else {
      fs.mkdirSync(path.dirname(action.filePath), { recursive: true });
      assertNoSymlinkComponents(action.filePath);
      fs.writeFileSync(action.filePath, Buffer.from(action.entry.original_base64, 'base64'), {
        mode: action.entry.mode || 0o600,
      });
      if (action.entry.mode !== null) fs.chmodSync(action.filePath, action.entry.mode);
    }
  }
  if (dryRun) return;
  const preservedEntries = Object.fromEntries(actions.filter((action) => !action.safe).map(({ filePath, entry }) => [filePath, entry]));
  const statePath = getGlobalInstallStatePath();
  if (Object.keys(preservedEntries).length) {
    const retained = { ...state, files: preservedEntries };
    fs.writeFileSync(statePath, `${JSON.stringify(retained, null, 2)}\n`, { mode: 0o600 });
    log(`Install state retained with ownership backups for ${Object.keys(preservedEntries).length} preserved file(s).`);
  } else {
    fs.unlinkSync(statePath);
  }
  for (const action of actions) removeEmptyParents(path.dirname(action.filePath));
  removeEmptyParents(path.dirname(statePath));
  log('Uninstall complete. Files changed since installation were preserved.');
}

function renderInstallDryRun(selection) {
  const state = readInstallState();
  const targets = installTargets(selection, state);
  log('Dry run. No files were changed. Planned managed paths:');
  for (const filePath of targets) log(`- ${filePath}`);
}

const INSTALL_JOURNAL = path.join(os.homedir(), '.ironclad-install-journal.json');

function snapshotPaths(paths) {
  return Object.fromEntries([...new Set(paths)].map((filePath) => {
    const stat = lstatIfExists(filePath);
    if (stat && !stat.isFile()) throw new Error(`Refusing transactional backup of non-file: ${filePath}`);
    return [filePath, stat ? {
      existed: true,
      data: fs.readFileSync(filePath).toString('base64'),
      mode: stat.mode & 0o777,
    } : { existed: false, data: null, mode: null }];
  }));
}

function writeJournal(paths) {
  const journal = { version: 1, home: path.resolve(os.homedir()), files: snapshotPaths(paths) };
  const temp = `${INSTALL_JOURNAL}.tmp-${process.pid}`;
  fs.writeFileSync(temp, `${JSON.stringify(journal, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
  const descriptor = fs.openSync(temp, 'r+');
  try { fs.fsyncSync(descriptor); } finally { fs.closeSync(descriptor); }
  fs.renameSync(temp, INSTALL_JOURNAL);
  try {
    const directory = fs.openSync(path.dirname(INSTALL_JOURNAL), 'r');
    try { fs.fsyncSync(directory); } finally { fs.closeSync(directory); }
  } catch (err) { if (process.platform !== 'win32') throw err; }
}

function rollbackJournal() {
  if (!fs.existsSync(INSTALL_JOURNAL)) return false;
  const journal = JSON.parse(fs.readFileSync(INSTALL_JOURNAL, 'utf8'));
  if (journal.version !== 1 || journal.home !== path.resolve(os.homedir()) || !journal.files) {
    throw new Error(`Invalid recovery journal at ${INSTALL_JOURNAL}; preserve it for manual recovery.`);
  }
  for (const [filePath, backup] of Object.entries(journal.files)) {
    assertNoSymlinkComponents(filePath);
    if (backup.existed) {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, Buffer.from(backup.data, 'base64'), { mode: backup.mode || 0o600 });
      fs.chmodSync(filePath, backup.mode || 0o600);
    } else if (lstatIfExists(filePath)) {
      fs.unlinkSync(filePath);
    }
    removeEmptyParents(path.dirname(filePath));
  }
  fs.unlinkSync(INSTALL_JOURNAL);
  return true;
}

function removeJournal() {
  if (fs.existsSync(INSTALL_JOURNAL)) fs.unlinkSync(INSTALL_JOURNAL);
}

async function main() {
  console.log(readBanner());
  log('Engineering standards for AI coding agents');
  log('');

  const opts = parseInstallerArgs(process.argv.slice(2));
  if (opts.error) {
    console.error(`Error: ${opts.error}`);
    console.error('Usage: node install.js [--harness claude,copilot,codex|all] [--yes] [--dry-run] [--uninstall]');
    process.exitCode = 1;
    return;
  }

  // One line reader for every prompt this run asks, closed once at the
  // end (see createLineReader's comment for why this isn't a plain
  // readline.createInterface() per question, or a shared one used
  // through rl.question()).
  const prompter = createLineReader();
  try {
    if (opts.uninstall) {
      const state = readInstallState();
      if (!state) {
        console.error('No Ironclad install-state manifest exists. Reinstall this version before using its safe uninstaller.');
        process.exitCode = 1;
        return;
      }
      if (opts.dryRun) {
        log('Uninstall dry run. No files were changed.');
        for (const action of listUninstallActions(state)) {
          log(`${action.safe ? (action.entry.original_base64 === null ? 'Would remove' : 'Would restore') : 'Would preserve'}: ${action.filePath}`);
        }
        return;
      }
      let answer = 'n';
      if (!opts.yes) {
        answer = await askQuestion(prompter, 'Restore files captured by this install and remove unchanged Ironclad files? [y/N] ');
      }
      if (opts.yes || answer?.toLowerCase() === 'y') {
        const statePath = getGlobalInstallStatePath();
        const actions = listUninstallActions(state);
        writeJournal([...actions.map((action) => action.filePath), statePath]);
        try {
          uninstall(state, false);
          removeJournal();
        } catch (err) {
          try { rollbackJournal(); } catch (rollbackError) {
            console.error(`Rollback could not complete. Recovery journal retained at ${INSTALL_JOURNAL}: ${rollbackError.message}`);
          }
          throw err;
        }
      } else {
        log('Uninstall cancelled.');
      }
      return;
    }

    let selection;
    if (opts.harnesses) {
      selection = {
        claude: opts.harnesses.includes('claude'),
        copilot: opts.harnesses.includes('copilot'),
        codex: opts.harnesses.includes('codex'),
        unknown: [],
      };
    } else {
      const answer = await promptHarnesses(prompter);
      if (answer === null) {
        log('No input received (stdin closed before an answer). Nothing installed.');
        process.exitCode = 1;
        return;
      }
      selection = parseSelection(answer);
    }

    for (const token of selection.unknown) {
      log(`Warning: unrecognized entry: ${token}`);
    }

    if (opts.dryRun) {
      renderInstallDryRun(selection);
      return;
    }

    if (!opts.yes) {
      const consent = await askQuestion(prompter, 'Install Ironclad for the selected harnesses? [y/N] ');
      if (consent?.toLowerCase() !== 'y') {
        log('Installation cancelled. Nothing was changed.');
        process.exitCode = 1;
        return;
      }
    }
    const blockAnswer = selection.claude && !opts.yes ? await promptGlobalBlock(prompter) : null;
    const expectedBin = process.platform === 'win32'
      ? path.join(process.env.LOCALAPPDATA || os.homedir(), 'Ironclad', 'bin')
      : path.join(os.homedir(), '.local', 'bin');
    const expectedOnPath = (process.env.PATH || '').split(path.delimiter).some((p) => path.resolve(p).toLowerCase() === path.resolve(expectedBin).toLowerCase());
    const pathAnswer = !opts.yes && process.platform !== 'win32' && !expectedOnPath
      ? await promptPath(prompter, expectedBin) : null;

    // Recover an interrupted authorized install before reading its state or
    // preflighting the next transaction.
    if (fs.existsSync(INSTALL_JOURNAL)) rollbackJournal();

    // Fail before touching shared content or the CLI if Codex owns a
    // directory that this installer cannot safely update.
    const codexSkillState = selection.codex ? preflightCodexSkillInstall() : null;
    const previousState = readInstallState();
    const targets = installTargets(selection, previousState);
    const installState = captureInstallState(targets, previousState);
    targets.push(getGlobalInstallStatePath());
    const beforeHashes = Object.fromEntries(targets.map((filePath) => [filePath, sha256IfFile(filePath)]));
    writeJournal(targets);
    try {
    removeObsoleteRules(previousState, selection);

    installCanonicalContent();
    const binInfo = installBinCommand();

    if (selection.claude) installClaude();
    if (selection.copilot) installCopilot();
    if (selection.codex) installCodex(codexSkillState);

    if (selection.claude) {
      if (opts.yes || blockAnswer?.toLowerCase() === 'y') {
        installGlobalBlock();
      } else {
        log('Skipped the global CLAUDE.md floor.');
        summary.push('Global floor: skipped');
      }
    }

    if (!opts.yes && process.platform !== 'win32' && binInfo && !binInfo.onPath) {
      if (pathAnswer?.toLowerCase() === 'y') {
        appendPathToRc(binInfo.binDir);
      } else {
        log(`Skipped adding ${binInfo.binDir} to PATH. Add it by hand later if you want`);
        log(`the "ironclad" command: echo 'export PATH="${binInfo.binDir}:$PATH"' >> ~/.zshrc`);
        summary.push('PATH: skipped');
      }
    } else if (opts.yes && process.platform !== 'win32' && binInfo && !binInfo.onPath) {
      log(`Skipped PATH modification in non-interactive mode. Add ${binInfo.binDir} manually if needed.`);
      summary.push('PATH: skipped (non-interactive mode)');
    }

    writeInstallState(installState, targets, beforeHashes, !previousState);
    removeJournal();
    summary.push(`Install state and local restore backup: ${getGlobalInstallStatePath()}`);
    if (!previousState) {
      summary.push('Uninstall restores the state captured by this install; older installer runs have no earlier backup.');
    }

    log('');
    log('Summary');
    log('-------');
    for (const line of summary) {
      log(`- ${line}`);
    }
    log('');
    if (selection.claude || selection.copilot || selection.codex) {
      log('\u2713 Ironclad installed successfully.');
    } else {
      log('No valid harness selected: only the canonical content and the');
      log('`ironclad` command were refreshed (see summary above). Run the');
      log('installer again and pick a harness to install its adapter.');
    }
    log('');
    log('Re-run this installer at any time to refresh content or add another harness. Use --uninstall to restore this install.');
    } catch (err) {
      try { rollbackJournal(); } catch (rollbackError) {
        console.error(`Rollback could not complete. Recovery journal retained at ${INSTALL_JOURNAL}: ${rollbackError.message}`);
      }
      throw err;
    }
  } catch (err) {
    throw err;
  } finally {
    prompter.rl.close();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Ironclad installer failed:', err);
    process.exitCode = 1;
  });
}

module.exports = { writeClaudeSkillFiles, copyDirFlat, REPO_ROOT, CONTENT_SRC, ADAPTERS_DIR };
