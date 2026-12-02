// Runs the steps of a job in its own clean room and records what happened.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { makeRoom } from './room.mjs';

export const PASSED = 'passed';
export const FAILED = 'failed';
export const SKIPPED = 'skipped';
const NOT_RUN = 'not run';

const seconds = (start) => Math.round((Date.now() - start) / 100) / 10;

/** A step is a shell command (as in a workflow) or a function that returns a result. */
function runStep(step, cwd, env) {
  if (step.fn) return step.fn(cwd, env);
  // GitHub runs `run` steps with `bash -e`.
  const done = spawnSync('bash', ['-e', '-c', step.run], { cwd, env, stdio: 'inherit' });
  return { status: done.status === 0 ? PASSED : FAILED };
}

/**
 * One job, one fresh room, as on CI. After a failed step the rest of the job is not run, and the
 * next job still starts, so one run shows every red job.
 */
export function runJob(job, { tarPath, workDir, env }) {
  console.log(`\n=== job ${job.name} ===`);
  const cwd = makeRoom(tarPath, join(workDir, job.name));
  const results = [];
  let failed = false;
  for (const step of job.steps) {
    if (failed) {
      results.push({ job: job.name, step: step.name, status: NOT_RUN, seconds: 0 });
      continue;
    }
    console.log(`\n--- [${job.name}] ${step.name}`);
    const start = Date.now();
    const result = runStep(step, cwd, { ...env, ...step.env });
    failed = result.status === FAILED;
    results.push({ job: job.name, step: step.name, seconds: seconds(start), ...result });
  }
  return results;
}

/** Prints the table and returns true when nothing failed. */
export function report(results, facts) {
  console.log('\n=== preflight summary ===');
  for (const [key, value] of Object.entries(facts)) console.log(`${key}: ${value}`);
  for (const row of results) {
    const note = row.note ? `  (${row.note})` : '';
    const time = `${row.seconds.toFixed(1)}s`.padStart(8);
    console.log(`${row.status.toUpperCase().padEnd(8)} ${time}  [${row.job}] ${row.step}${note}`);
  }
  const count = (status) => results.filter((row) => row.status === status).length;
  const bad = count(FAILED);
  const skipped = count(SKIPPED);
  if (skipped > 0) {
    console.warn(`\nWARNING: ${skipped} step(s) were SKIPPED. CI runs them, this run did not.`);
  }
  console.log(
    bad === 0
      ? `\nPREFLIGHT PASSED: ${count(PASSED)} steps, ${skipped} skipped.`
      : `\nPREFLIGHT FAILED: ${bad} step(s) failed.`,
  );
  return bad === 0;
}
