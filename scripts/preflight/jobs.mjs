// Turns a job name into its list of steps.
import { readRunSteps } from './ci-steps.mjs';
import { CI_RUN_JOBS, DOCS_JOB, PROPERTY_JOB, PROPERTY_RUNS } from './config.mjs';
import { docsSteps } from './docs-job.mjs';

/** The unit tests again with many more generated cases per property. Not a CI job of the gate. */
function propertySteps() {
  return [
    { name: 'pnpm install --frozen-lockfile', run: 'pnpm install --frozen-lockfile' },
    {
      name: `property tests, ${PROPERTY_RUNS} runs per property`,
      run: 'pnpm exec vitest run',
      env: { FC_NUM_RUNS: String(PROPERTY_RUNS) },
    },
  ];
}

export function buildJob(name, planRoot) {
  if (name === DOCS_JOB) return { name, steps: docsSteps(planRoot) };
  if (name === PROPERTY_JOB) return { name, steps: propertySteps() };
  if (CI_RUN_JOBS.includes(name)) return { name, steps: readRunSteps(planRoot, name) };
  const known = [...CI_RUN_JOBS, DOCS_JOB, PROPERTY_JOB].join(', ');
  throw new Error(`Unknown job "${name}". Known jobs: ${known}.`);
}
