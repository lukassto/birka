// pnpm preflight: repeats the CI gate in a clean room before anything is pushed.
// See CONTRIBUTING.md, "Preflight". Fast by default, `--full` adds the browsers in Linux.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import * as config from './preflight/config.mjs';
import { dockerAvailable, runInContainer } from './preflight/container.mjs';
import { buildJob } from './preflight/jobs.mjs';
import { makeRoom, resolveSnapshot, untrackedFiles, writeArchive } from './preflight/room.mjs';
import { report, runJob } from './preflight/runner.mjs';

const { values: options } = parseArgs({
  options: {
    full: { type: 'boolean', default: false },
    host: { type: 'boolean', default: false },
    keep: { type: 'boolean', default: false },
    jobs: { type: 'string' },
    ref: { type: 'string' },
    node: { type: 'string', default: config.CONTAINER_NODE },
    // Used by the run inside the container.
    inside: { type: 'boolean', default: false },
    tar: { type: 'string' },
    results: { type: 'string' },
  },
});

const banner = (text) => console.warn(`\n${'!'.repeat(78)}\n${text}\n${'!'.repeat(78)}\n`);
const root = join(import.meta.dirname, '..');
const workDir = mkdtempSync(join(tmpdir(), 'birka-preflight-'));
// The property tests use the fixed seed of the gate (tests/support/property-settings.ts) unless
// FC_SEED is given, so the preflight tests the same generated cases as CI.
const seed = process.env.FC_SEED;
const env = { ...process.env, CI: 'true' };
const names = options.jobs?.split(',') ?? (options.full ? config.FULL_JOBS : config.FAST_JOBS);
const here = `${process.platform} ${process.arch}, Node ${process.version}`;

function runLocal(jobNames, tarPath, planRoot) {
  return jobNames.flatMap((name) => runJob(buildJob(name, planRoot), { tarPath, workDir, env }));
}

/** Inside the container: run the jobs and hand the rows back as a file. */
function inside() {
  const results = runLocal(names, options.tar, root);
  writeFileSync(options.results, JSON.stringify(results));
}

function host() {
  const snapshot = resolveSnapshot(root, options.ref);
  const untracked = untrackedFiles(root);
  if (untracked.length > 0) {
    banner(
      `Untracked files are NOT checked, CI will not see them either:\n${untracked.join('\n')}`,
    );
  }
  const tarPath = join(workDir, 'snapshot.tar');
  writeArchive(root, snapshot.sha, tarPath);
  const planRoot = makeRoom(tarPath, join(workDir, 'plan'));
  const pkg = JSON.parse(readFileSync(join(planRoot, 'package.json'), 'utf8'));
  const image = config.playwrightImage(pkg.devDependencies['@playwright/test']);

  // The docs tools are the same on every platform, so that job stays on the host.
  const contained = options.full && !options.host && dockerAvailable();
  const local = contained ? names.filter((name) => name === config.DOCS_JOB) : names;
  const remote = names.filter((name) => !local.includes(name));
  if (options.full && !contained) {
    banner(
      `Docker is not used: every job runs on this machine (${here}).\n` +
        'CI runs on Linux x64. Browser and font differences will NOT be caught by this run.',
    );
  }
  const results = runLocal(local, tarPath, planRoot);
  if (remote.length > 0) {
    const pnpm = pkg.packageManager.replace(/^pnpm@/, '');
    const node = options.node;
    results.push(...runInContainer({ image, node, pnpm, jobs: remote, seed, tarPath, workDir }));
  }
  const where = remote.length > 0 ? `${image} (Node ${options.node}) for ${remote.join(', ')}` : '';
  return report(results, {
    commit: `${snapshot.sha} from ${snapshot.source}`,
    jobs: names.join(', '),
    platform: [local.length > 0 ? `host (${here}) for ${local.join(', ')}` : '', where]
      .filter(Boolean)
      .join('; '),
    'property seed':
      seed === undefined
        ? 'the fixed seed of the gate, printed in the first lines of every test step'
        : `${seed}, repeat a failed test with FC_SEED=${seed} pnpm test`,
  });
}

function main() {
  try {
    if (!options.inside) return host();
    inside();
    return true;
  } finally {
    if (options.keep) console.log(`Kept: ${workDir}`);
    else rmSync(workDir, { recursive: true, force: true });
  }
}

process.exit(main() ? 0 : 1);
