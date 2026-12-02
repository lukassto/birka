// The `docs` job of .github/workflows/ci.yml in one local command: dashes, prose style (Vale),
// spelling (typos) and local links (lychee). The tools live outside of pnpm. An installed tool
// is used as it is. Without one, Vale and typos run through uvx, typos in the version of
// .pre-commit-config.yaml. lychee has no such package: when it is missing, the step is named
// as skipped and CI still runs it. A finding fails the command.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const run = (cmd, args, stdio = 'inherit') =>
  spawnSync(cmd, args, { cwd: root, stdio, encoding: 'utf8' });
const has = (cmd) => run(cmd, ['--version'], 'pipe').status === 0;

const VALE_FILES = ['README.md', 'CONTRIBUTING.md', 'SECURITY.md', 'SUPPORT.md', 'docs'];
const LYCHEE_ARGS = ['--offline', '--no-progress', '--include-fragments', 'README.md', 'docs'];
const DASH_FILES = /\.(md|txt|yml|json)$/;
const DASH_SKIP = new Set(['CHANGELOG.md', 'LICENSE']);
// An em dash, or an en dash with white space on both sides.
const DASH = /—|\s–\s/;

function dashes() {
  const files = run('git', ['ls-files', '-co', '--exclude-standard'], 'pipe').stdout.split('\n');
  const hits = [];
  for (const file of files) {
    if (!DASH_FILES.test(file) || DASH_SKIP.has(basename(file))) continue;
    let text;
    try {
      text = readFileSync(new URL(file, `file://${root}`), 'utf8');
    } catch {
      continue; // deleted in the working tree
    }
    text.split('\n').forEach((line, i) => {
      if (DASH.test(line)) hits.push(`${file}:${i + 1}:${line}`);
    });
  }
  if (hits.length === 0) return 'passed';
  console.error(`${hits.join('\n')}\nUse a colon or a comma instead.`);
  return 'failed';
}

/** The typos version the hook and CI use, so all three agree. */
function typosVersion() {
  const config = readFileSync(new URL('.pre-commit-config.yaml', `file://${root}`), 'utf8');
  const version = /crate-ci\/typos\s+rev: \w+ # v([\d.]+)/.exec(config)?.[1];
  if (!version) throw new Error('No typos version in .pre-commit-config.yaml.');
  return version;
}

/** Runs an installed tool, or the package `viaUvx` when only uvx is there. */
function tool(cmd, args, viaUvx) {
  if (has(cmd)) return run(cmd, args).status === 0 ? 'passed' : 'failed';
  if (!viaUvx || !has('uvx')) return `skipped, ${cmd} is not installed`;
  return run('uvx', [viaUvx, ...args]).status === 0 ? 'passed' : 'failed';
}

const steps = [
  ['No em dashes and no spaced en dashes', dashes],
  ['Prose style (Vale)', () => tool('vale', VALE_FILES, 'vale')],
  ['Spelling (typos)', () => tool('typos', [], `typos@${typosVersion()}`)],
  ['Local links (lychee)', () => tool('lychee', LYCHEE_ARGS)],
];
const results = [];
for (const [name, step] of steps) {
  console.log(`\n> ${name}`);
  results.push([name, step()]);
}
console.log('\ncheck:docs');
for (const [name, outcome] of results) console.log(`  ${name}: ${outcome}`);
process.exit(results.some(([, outcome]) => outcome === 'failed') ? 1 : 0);
