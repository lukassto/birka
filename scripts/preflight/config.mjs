// Every fixed value of the preflight lives here. Versions that CI pins are read from the
// repository (package.json, ci.yml), so they cannot differ from what CI runs.
export const CI_WORKFLOW = '.github/workflows/ci.yml';

/** Jobs of ci.yml whose `run` steps are repeated one to one. */
export const CI_RUN_JOBS = ['check', 'react-18', 'e2e'];
export const DOCS_JOB = 'docs';
export const PROPERTY_JOB = 'property';

/** `pnpm preflight`: what the pre-push hook runs. */
export const FAST_JOBS = ['check', DOCS_JOB];
/** `pnpm preflight --full`: every job of the CI gate that can run offline, plus the high-run pass. */
export const FULL_JOBS = ['check', DOCS_JOB, 'react-18', 'e2e', PROPERTY_JOB];

/** Runs per property in the high-run pass. CI itself keeps the fast-check default of 100. */
export const PROPERTY_RUNS = 5_000;
export const MAX_SEED = 0x7fff_ffff;

/** Node major inside the container. CI checks 22 and 24: `--node 22` runs the other one. */
export const CONTAINER_NODE = '24';
export const playwrightImage = (version) => `mcr.microsoft.com/playwright:v${version}-noble`;
/** Keeps the pnpm store and the Node download between runs. Nothing of the working tree is in it. */
export const CACHE_VOLUME = 'birka-preflight-cache';
export const CACHE_DIR = '/cache';
/**
 * A hosted runner for a public repository has 4 cores. Playwright starts one worker per two
 * cores, so a container that sees every core of a workstation runs more browsers at once than
 * CI does and runs out of memory.
 */
export const CONTAINER_CPUS = 4;
export const LYCHEE_IMAGE = 'lycheeverse/lychee:latest';

/** File types and exclusions of the dash check, the same as the grep in the docs job of ci.yml. */
export const DASH_INCLUDE = ['.md', '.txt', '.yml', '.json'];
export const DASH_EXCLUDE_FILES = ['CHANGELOG.md', 'LICENSE'];
export const DASH_EXCLUDE_DIRS = ['node_modules', '.git'];

/** Commit identity inside the throwaway checkout. It never leaves the temp directory. */
export const ROOM_GIT = [
  '-c',
  'user.name=preflight',
  '-c',
  'user.email=preflight@localhost',
  '-c',
  'commit.gpgsign=false',
  '-c',
  'core.hooksPath=/dev/null',
];
