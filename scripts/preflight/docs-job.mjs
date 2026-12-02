// The docs job of ci.yml is built from actions, which cannot run locally. Each step here runs
// the same tool with the arguments read from ci.yml. A missing tool is a loud skip, never a pass.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { readActionInput } from './ci-steps.mjs';
import {
  DASH_EXCLUDE_DIRS,
  DASH_EXCLUDE_FILES,
  DASH_INCLUDE,
  DOCS_JOB,
  LYCHEE_IMAGE,
} from './config.mjs';
import { FAILED, PASSED, SKIPPED } from './runner.mjs';

// An em dash, or an en dash with white space on both sides. Written as escapes on purpose.
const DASH = /—|\s–\s/;

const works = (command, args) => spawnSync(command, args, { stdio: 'ignore' }).status === 0;
const run = (command, args, cwd) =>
  spawnSync(command, args, { cwd, stdio: 'inherit' }).status === 0 ? PASSED : FAILED;

/** The first way to start a tool that works on this machine, or null. */
function resolve(candidates) {
  return candidates.find(([command, ...args]) => works(command, [...args, '--version'])) ?? null;
}

function tool(name, candidates, args) {
  return (cwd) => {
    const found = resolve(candidates);
    if (!found) return { status: SKIPPED, note: `${name} not found, install it or uv` };
    const [command, ...prefix] = found;
    return { status: run(command, [...prefix, ...args], cwd), note: found.join(' ') };
  };
}

function* textFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!DASH_EXCLUDE_DIRS.includes(entry.name)) yield* textFiles(path);
    } else if (DASH_INCLUDE.includes(extname(entry.name))) {
      if (!DASH_EXCLUDE_FILES.includes(entry.name)) yield path;
    }
  }
}

/** The grep of the docs job needs GNU grep (-P). This is the same rule for every platform. */
function dashes(cwd) {
  const hits = [];
  for (const file of textFiles(cwd)) {
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, index) => {
        if (DASH.test(line)) hits.push(`${relative(cwd, file)}:${index + 1}:${line}`);
      });
  }
  if (hits.length > 0) console.error(`${hits.join('\n')}\nUse a colon or a comma instead.`);
  return { status: hits.length > 0 ? FAILED : PASSED, note: 'Node port of the CI grep' };
}

/** lychee has no Python package: a binary on the PATH, else its image with the room read-only. */
function links(args) {
  return (cwd) => {
    if (works('lychee', ['--version'])) return { status: run('lychee', args, cwd) };
    if (!works('docker', ['info'])) return { status: SKIPPED, note: 'lychee and docker not found' };
    const mount = ['--rm', '-v', `${cwd}:/input:ro`, '-w', '/input', LYCHEE_IMAGE];
    return { status: run('docker', ['run', ...mount, ...args], cwd), note: LYCHEE_IMAGE };
  };
}

export function docsSteps(planRoot) {
  const input = (action, name) => readActionInput(planRoot, DOCS_JOB, action, name);
  const valeFiles = JSON.parse(input('vale-cli/vale-action', 'files').value.slice(1, -1));
  const typos = input('crate-ci/typos', 'with').version;
  const lycheeArgs = input('lycheeverse/lychee-action', 'args').value.split(/\s+/);
  return [
    { name: 'No em dashes and no spaced en dashes', fn: dashes },
    { name: 'Prose style (Vale)', fn: tool('vale', [['vale'], ['uvx', 'vale']], valeFiles) },
    {
      name: `Spelling (typos ${typos})`,
      fn: tool('typos', [['typos'], ['uvx', `typos@${typos}`]], []),
    },
    { name: 'Local links (lychee)', fn: links(lycheeArgs) },
  ];
}
