// Runs jobs in a Linux container, the platform of CI. The snapshot is copied in with
// `docker cp`: no directory of the working tree is mounted. The only volume is a cache for the
// pnpm store and the Node download.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CACHE_DIR, CACHE_VOLUME, CONTAINER_CPUS } from './config.mjs';
import { FAILED } from './runner.mjs';

const TAR_IN = '/tmp/preflight-src.tar';
const RESULTS_IN = '/tmp/preflight-results.json';

// The Playwright image has its own Node and no pnpm. `n` installs the Node major that CI uses.
const BOOTSTRAP = `
set -euo pipefail
export N_PREFIX=${CACHE_DIR}/n
export PATH="$N_PREFIX/bin:$PATH"
npm install --global --silent n "pnpm@$PREFLIGHT_PNPM"
n "$PREFLIGHT_NODE" > /dev/null
hash -r
pnpm config set --global store-dir ${CACHE_DIR}/pnpm-store
echo "container: $(uname -sm), $(nproc) cores, node $(node --version), pnpm $(pnpm --version)"
mkdir -p /boot
tar -xf ${TAR_IN} -C /boot
cd /boot
node scripts/preflight.mjs --inside --tar ${TAR_IN} --jobs "$PREFLIGHT_JOBS" --results ${RESULTS_IN}
`;

const docker = (args, stdio = 'inherit') => spawnSync('docker', args, { stdio, encoding: 'utf8' });

/** The cores the container may use: as many as a CI runner has, or all of a smaller machine. */
function cpuSet() {
  const total = Number(docker(['info', '--format', '{{.NCPU}}'], 'pipe').stdout) || 1;
  return `--cpuset-cpus=0-${Math.min(CONTAINER_CPUS, total) - 1}`;
}

export function dockerAvailable() {
  return docker(['info'], 'ignore').status === 0;
}

/** Returns the result rows of the jobs, or one failed row when the container did not get there. */
export function runInContainer({ image, node, pnpm, jobs, seed, tarPath, workDir }) {
  const given = seed === undefined ? {} : { FC_SEED: seed };
  const env = { CI: 'true', ...given, PREFLIGHT_NODE: node, PREFLIGHT_PNPM: pnpm };
  const flags = Object.entries({ ...env, PREFLIGHT_JOBS: jobs.join(',') }).flatMap(
    ([key, value]) => ['-e', `${key}=${value}`],
  );
  // --ipc=host and --init are what the Playwright docs ask for when Chromium runs in Docker.
  const create = docker(
    [
      'create',
      '--init',
      '--ipc=host',
      cpuSet(),
      ...flags,
      '-v',
      `${CACHE_VOLUME}:${CACHE_DIR}`,
      image,
    ].concat(['bash', '-c', BOOTSTRAP]),
    ['ignore', 'pipe', 'inherit'],
  );
  const id = create.stdout?.trim();
  const broken = (step) => [{ job: 'container', step, status: FAILED, seconds: 0 }];
  if (create.status !== 0 || !id) return broken(`docker create ${image}`);
  try {
    if (docker(['cp', tarPath, `${id}:${TAR_IN}`]).status !== 0) return broken('docker cp');
    docker(['start', '--attach', id]);
    const out = join(workDir, 'container-results.json');
    docker(['cp', `${id}:${RESULTS_IN}`, out], 'ignore');
    if (!existsSync(out)) return broken('setup inside the container');
    return JSON.parse(readFileSync(out, 'utf8'));
  } finally {
    docker(['rm', '--force', id], 'ignore');
  }
}
