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

function installCanonicalContent() {
  copyDirFlat(CONTENT_SRC, CONTENT_DEST);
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
    if (!pathEnv.split(';').some((p) => p.replace(/\\+$/, '') === binDir)) {
      log(`Note: ${binDir} is not on your PATH yet. Add it in`);
      log('System Properties > Environment Variables, or run in PowerShell:');
      log(`  setx PATH "$env:PATH;${binDir}"`);
    }
    return { binDir, onPath: true };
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
}

function installClaude() {
  const skillDir = path.join(os.homedir(), '.claude', 'skills', 'ironclad');
  writeClaudeSkillFiles(skillDir);

  log(`Claude Code skill installed at ${skillDir}`);
  log('Run `ironclad init` inside each project where Ironclad should apply,');
  log('to write a reminder into its CLAUDE.md (automatic skill invocation');
  log('is probabilistic, this makes consulting it deterministic).');
  summary.push(`Claude Code: skill installed at ${skillDir} (invoke with /ironclad)`);
  summary.push('Claude Code: run `ironclad init` inside each project to load it deterministically');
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

/**
 * GitHub Copilot's user-level custom instructions file path has changed
 * before and may change again. Verify against current GitHub documentation
 * before relying on this in a new environment. As of this writing, VS
 * Code's Copilot Chat reads personal instructions from a `prompts`
 * folder inside the VS Code user data directory.
 */
function getCopilotInstructionsPath() {
  const platform = process.platform;
  let vscodeUserDir;

  if (platform === 'darwin') {
    vscodeUserDir = path.join(os.homedir(), 'Library', 'Application Support', 'Code', 'User');
  } else if (platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    vscodeUserDir = path.join(appData, 'Code', 'User');
  } else {
    vscodeUserDir = path.join(os.homedir(), '.config', 'Code', 'User');
  }

  return path.join(vscodeUserDir, 'prompts', 'copilot-instructions.md');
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

function renderTaskRoutingForTemplate() {
  const source = fs.readFileSync(path.join(CONTENT_SRC, 'task-routing.md'), 'utf8');
  const match = source.match(
    /<!-- IRONCLAD:ROUTING-TABLE START -->\s*([\s\S]*?)\s*<!-- IRONCLAD:ROUTING-TABLE END -->/
  );
  if (!match) {
    throw new Error('content/task-routing.md is missing its marked routing table');
  }
  return match[1].trim();
}

function renderTemplate(template) {
  let rendered = template;
  if (rendered.includes('{{FLOOR}}')) {
    rendered = rendered.split('{{FLOOR}}').join(renderFloorForTemplate());
  }
  if (rendered.includes('{{TASK_ROUTING}}')) {
    rendered = rendered.split('{{TASK_ROUTING}}').join(renderTaskRoutingForTemplate());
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

  log(`GitHub Copilot instructions updated at ${targetPath}`);
  log('Note: Copilot\'s user-level instructions file path can change between');
  log('releases. If this path looks wrong, check current GitHub documentation');
  log('and see adapters/copilot/README.md.');
  summary.push(`GitHub Copilot: instructions written at ${targetPath}`);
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
    '  2) GitHub Copilot',
    '  3) OpenAI Codex',
    '  4) All',
    'Enter one or more numbers separated by commas (e.g. "1,3"), "4" for all, or press Enter for all: ',
  ].join('\n');
  return askQuestion(prompter, question);
}

// `unknown` collects every comma-separated token that isn't a recognized
// harness number, so the caller can warn instead of silently ignoring a
// typo like "1,x".
function parseSelection(answer) {
  const normalized = answer.toLowerCase();
  if (normalized === '' || normalized === '4' || normalized === 'all') {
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

async function main() {
  console.log(readBanner());
  log('Engineering standards for AI coding agents');
  log('');

  // One line reader for every prompt this run asks, closed once at the
  // end (see createLineReader's comment for why this isn't a plain
  // readline.createInterface() per question, or a shared one used
  // through rl.question()).
  const prompter = createLineReader();
  try {
    const answer = await promptHarnesses(prompter);
    if (answer === null) {
      log('');
      log('No input received (stdin closed before an answer). Nothing installed.');
      process.exitCode = 1;
      return;
    }
    const selection = parseSelection(answer);

    if (selection.unknown.length > 0) {
      log('');
      log(`Warning: ignoring unrecognized entry: ${selection.unknown.join(', ')}`);
    }

    // Fail before touching shared content or the CLI if Codex owns a
    // directory that this installer cannot safely update.
    const codexSkillState = selection.codex ? preflightCodexSkillInstall() : null;

    installCanonicalContent();
    const binInfo = installBinCommand();

    if (selection.claude) installClaude();
    if (selection.copilot) installCopilot();
    if (selection.codex) installCodex(codexSkillState);

    if (selection.claude) {
      const blockAnswer = await promptGlobalBlock(prompter);
      if (blockAnswer === null || !/^n/i.test(blockAnswer)) {
        installGlobalBlock();
      } else {
        log('Skipped the global CLAUDE.md floor.');
        summary.push('Global floor: skipped');
      }
    }

    if (process.platform !== 'win32' && binInfo && !binInfo.onPath) {
      const pathAnswer = await promptPath(prompter, binInfo.binDir);
      if (pathAnswer !== null && /^y/i.test(pathAnswer)) {
        appendPathToRc(binInfo.binDir);
      } else {
        log(`Skipped adding ${binInfo.binDir} to PATH. Add it by hand later if you want`);
        log(`the "ironclad" command: echo 'export PATH="${binInfo.binDir}:$PATH"' >> ~/.zshrc`);
        summary.push('PATH: skipped');
      }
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
    log('Re-run this installer at any time to refresh content or add another harness.');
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
