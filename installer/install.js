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

const REPO_ROOT = path.join(__dirname, '..');
const CONTENT_SRC = path.join(REPO_ROOT, 'content');
const ADAPTERS_DIR = path.join(REPO_ROOT, 'adapters');

const IRONCLAD_HOME = path.join(os.homedir(), '.ironclad');
const CONTENT_DEST = path.join(IRONCLAD_HOME, 'content');

const IRONCLAD_START = '<!-- IRONCLAD START -->';
const IRONCLAD_END = '<!-- IRONCLAD END -->';

const CODEX_SIZE_WARNING_BYTES = 30 * 1024; // warn before the documented 32 KB cap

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
  } else {
    const binDir = path.join(os.homedir(), '.local', 'bin');
    fs.mkdirSync(binDir, { recursive: true });

    const dest = path.join(binDir, 'ironclad');
    fs.copyFileSync(binSrc, dest);
    fs.chmodSync(dest, 0o755);

    log(`ironclad command installed at ${dest}`);
    summary.push(`ironclad command: ${dest} (invoke with "ironclad --version")`);

    const pathEnv = process.env.PATH || '';
    if (!pathEnv.split(':').includes(binDir)) {
      log(`Note: ${binDir} is not on your PATH yet. Run:`);
      log(`  echo 'export PATH="${binDir}:$PATH"' >> ~/.zshrc && source ~/.zshrc`);
      log('(or the equivalent for your shell, e.g. ~/.bashrc)');
    }
  }
}

function installClaude() {
  const skillDir = path.join(os.homedir(), '.claude', 'skills', 'ironclad');
  fs.mkdirSync(skillDir, { recursive: true });

  const templatePath = path.join(ADAPTERS_DIR, 'claude', 'SKILL.md.template');
  const template = fs.readFileSync(templatePath, 'utf8');
  fs.writeFileSync(path.join(skillDir, 'SKILL.md'), template, 'utf8');

  copyDirFlat(CONTENT_SRC, skillDir);

  log(`Claude Code skill installed at ${skillDir}`);
  log('Run `ironclad init` inside each project where Ironclad should apply,');
  log('to write a reminder into its CLAUDE.md (automatic skill invocation');
  log('is probabilistic, this makes consulting it deterministic).');
  summary.push(`Claude Code: skill installed at ${skillDir} (invoke with /ironclad)`);
  summary.push('Claude Code: run `ironclad init` inside each project to load it deterministically');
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

function renderTemplate(template) {
  return template.split('{{CONTENT_DIR}}').join(CONTENT_DEST);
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

function upsertDemarcatedBlock(filePath, blockContent) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  let existing = '';
  if (fs.existsSync(filePath)) {
    existing = fs.readFileSync(filePath, 'utf8');
  }

  const startIdx = existing.indexOf(IRONCLAD_START);
  const endIdx = existing.indexOf(IRONCLAD_END);

  let updated;
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const before = existing.slice(0, startIdx);
    const after = existing.slice(endIdx + IRONCLAD_END.length);
    updated = before + blockContent + after;
  } else if (existing.length > 0) {
    const separator = existing.endsWith('\n') ? '\n' : '\n\n';
    updated = existing + separator + blockContent + '\n';
  } else {
    updated = blockContent + '\n';
  }

  fs.writeFileSync(filePath, updated, 'utf8');
  return updated;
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

function installCodex() {
  const templatePath = path.join(ADAPTERS_DIR, 'codex', 'AGENTS.md.template');
  const template = fs.readFileSync(templatePath, 'utf8');
  const rendered = renderTemplate(extractMarkedBlock(template));

  const targetPath = path.join(os.homedir(), '.codex', 'AGENTS.md');
  const updated = upsertDemarcatedBlock(targetPath, rendered);

  const sizeBytes = Buffer.byteLength(updated, 'utf8');
  log(`OpenAI Codex AGENTS.md updated at ${targetPath} (${sizeBytes} bytes)`);
  if (sizeBytes >= CODEX_SIZE_WARNING_BYTES) {
    log(`Warning: ${targetPath} is ${sizeBytes} bytes, approaching or past Codex's`);
    log('documented 32 KB instruction file cap. Codex truncates silently past');
    log('that limit; consider trimming this file. See adapters/codex/README.md.');
    summary.push(`OpenAI Codex: AGENTS.md written at ${targetPath} (${sizeBytes} bytes, WARNING: near/over 32 KB cap)`);
  } else {
    summary.push(`OpenAI Codex: AGENTS.md written at ${targetPath} (${sizeBytes} bytes)`);
  }
}

function promptHarnesses() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const question = [
    '',
    'Which harness(es) would you like to install Ironclad for?',
    '  1) Claude Code',
    '  2) GitHub Copilot',
    '  3) OpenAI Codex',
    '  4) All',
    'Enter one or more numbers separated by commas (e.g. "1,3"), "4" for all, or press Enter for all: ',
  ].join('\n');

  return new Promise((resolve) => {
    // rl.question's callback only fires on a 'line' event (an actual
    // Enter keypress, even with empty text). If stdin closes first with
    // no line at all (piped-in EOF, nothing written), that callback never
    // fires; without this listener the promise would hang, or main()
    // would read `answer` as undefined and silently exit after the
    // prompt. `null` here means "no answer at all", not "empty answer".
    let answered = false;
    rl.question(question, (answer) => {
      answered = true;
      rl.close();
      resolve(answer.trim());
    });
    rl.on('close', () => {
      if (!answered) resolve(null);
    });
  });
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

async function main() {
  console.log(readBanner());
  log('Engineering standards for AI coding agents');
  log('');

  const answer = await promptHarnesses();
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

  installCanonicalContent();
  installBinCommand();

  if (selection.claude) installClaude();
  if (selection.copilot) installCopilot();
  if (selection.codex) installCodex();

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
}

main().catch((err) => {
  console.error('Ironclad installer failed:', err);
  process.exitCode = 1;
});
