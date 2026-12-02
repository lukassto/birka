// The clean room: a fresh checkout in a temp directory, built from a git archive. Nothing of
// the working tree gets in: no node_modules, no dist, no untracked or ignored file.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { ROOM_GIT } from './config.mjs';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

/**
 * The commit to check. A pre-push hook checks what is pushed, a named ref wins next, and a
 * manual run checks the working tree: `git stash create` makes a commit of the tracked changes
 * without touching the tree, the index or the stash list.
 */
export function resolveSnapshot(root, ref) {
  const pushed = process.env.PRE_COMMIT_TO_REF;
  if (ref) return { sha: git(root, 'rev-parse', `${ref}^{commit}`), source: `ref ${ref}` };
  if (pushed) return { sha: pushed, source: 'the commit being pushed' };
  const stash = git(root, 'stash', 'create');
  if (stash) return { sha: stash, source: 'the working tree (tracked changes included)' };
  return { sha: git(root, 'rev-parse', 'HEAD'), source: 'HEAD (clean working tree)' };
}

/** Files CI would not see either. They are the usual reason for "works here, red on CI". */
export function untrackedFiles(root) {
  const out = git(root, 'ls-files', '--others', '--exclude-standard');
  return out === '' ? [] : out.split('\n');
}

export function writeArchive(root, sha, tarPath) {
  git(root, 'archive', '--format=tar', '-o', tarPath, sha);
}

/** Unpacks the archive and commits it, so the room looks like the checkout of a CI job. */
export function makeRoom(tarPath, dir) {
  mkdirSync(dir, { recursive: true });
  execFileSync('tar', ['-xf', tarPath, '-C', dir]);
  git(dir, 'init', '-q');
  git(dir, 'add', '-A');
  git(dir, ...ROOM_GIT, 'commit', '-q', '-m', 'preflight snapshot');
  return dir;
}
