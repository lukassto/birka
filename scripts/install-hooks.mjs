// Installs the git hooks of .pre-commit-config.yaml (pre-commit, commit-msg and pre-push).
// The pre-push hook runs `pnpm preflight`.
//
// `pnpm install` runs it through the `prepare` script, so a fresh clone checks its commits
// without a second step. There it stays out of the way: it does nothing in CI, outside of a git
// checkout or when the hooks are in place (so also not in the clean room of the preflight, which
// sets CI), and it never fails the install. `pnpm hooks:install` passes --force: it installs
// again and fails when it cannot.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const force = process.argv.includes('--force');
const HOOKS = ['pre-commit', 'commit-msg', 'pre-push'];
const MANUAL = `uvx pre-commit install ${HOOKS.map((name) => `--hook-type ${name}`).join(' ')}`;

const run = (cmd, args, stdio = 'pipe') =>
  spawnSync(cmd, args, { cwd: root, stdio, encoding: 'utf8' });
const has = (cmd) => run(cmd, ['--version']).status === 0;

/** Stops without an error on install, with one on `pnpm hooks:install`. */
function stop(message) {
  if (force) {
    console.error(`hooks: ${message}`);
    process.exit(1);
  }
  if (message) console.log(`hooks: ${message}`);
  process.exit(0);
}

function installed() {
  const dir = run('git', ['rev-parse', '--git-path', 'hooks']).stdout.trim();
  return HOOKS.every((name) => {
    const file = join(root, dir, name);
    return existsSync(file) && /pre-commit|prek/.test(readFileSync(file, 'utf8'));
  });
}

if (!force && (process.env.CI || !existsSync(join(root, '.git')))) stop('');
if (!force && installed()) stop('');

const types = HOOKS.flatMap((name) => ['--hook-type', name]);
const runners = [
  ['prek', ['install', ...types]],
  ['pre-commit', ['install', ...types]],
  ['uvx', ['pre-commit', 'install', ...types]],
];
const runner = runners.find(([cmd]) => has(cmd));
if (!runner)
  stop(`git hooks are not installed, pre-commit was not found. Install uv, then run: ${MANUAL}`);

const done = run(runner[0], runner[1], force ? 'inherit' : 'pipe');
if (done.status !== 0) {
  stop(`git hooks are not installed. Run: ${MANUAL}\n${done.stderr ?? ''}`.trim());
}
console.log(`hooks: git hooks installed (${HOOKS.join(', ')}).`);
