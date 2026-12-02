// Reads the steps of a job from ci.yml, so the preflight runs what CI runs and cannot drift.
// The parser covers the plain layout of that file (two spaces per level), not YAML in general.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CI_WORKFLOW } from './config.mjs';

const STEP = /^ {6}- /;
const KEY = /^ {6}(?:- | {2})(name|run|uses): ?(.*)$/;

function jobLines(root, job) {
  const lines = readFileSync(join(root, CI_WORKFLOW), 'utf8').split('\n');
  const start = lines.indexOf(`  ${job}:`);
  if (start === -1) throw new Error(`${CI_WORKFLOW} has no job "${job}".`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^ {2}\S/.test(line));
  return end === -1 ? rest : rest.slice(0, end);
}

/** A `run: |` block: the lines below the key that are indented deeper than the step keys. */
function block(lines, from) {
  const body = [];
  for (const line of lines.slice(from)) {
    if (line.trim() !== '' && !line.startsWith(' '.repeat(10))) break;
    body.push(line.slice(10));
  }
  return body.join('\n').trim();
}

/** The steps of a job in order: `{ name, run }` for commands, `{ name, uses }` for actions. */
function readSteps(root, job) {
  const lines = jobLines(root, job);
  const steps = [];
  lines.forEach((line, index) => {
    if (STEP.test(line)) steps.push({});
    const match = KEY.exec(line);
    const step = steps.at(-1);
    if (!match || !step) return;
    const [, key, value] = match;
    step[key] = key === 'run' && value === '|' ? block(lines, index + 1) : value;
  });
  return steps.map((step) => ({ ...step, name: step.name ?? step.run ?? step.uses }));
}

/** The `run` steps of a job. An expression of GitHub Actions cannot be repeated locally. */
export function readRunSteps(root, job) {
  const steps = readSteps(root, job).filter((step) => step.run !== undefined);
  for (const step of steps) {
    if (step.run.includes('${{')) {
      throw new Error(`Step "${step.name}" of job "${job}" uses a workflow expression.`);
    }
  }
  return steps;
}

/** A `with:` value of the one step of a job that uses the given action. */
export function readActionInput(root, job, action, input) {
  const lines = jobLines(root, job);
  const at = lines.findIndex((line) => line.includes(`uses: ${action}@`));
  if (at === -1) throw new Error(`Job "${job}" does not use ${action}.`);
  const next = lines.slice(at + 1).findIndex((line) => STEP.test(line));
  const own = next === -1 ? lines.slice(at) : lines.slice(at, at + 1 + next);
  const line = own.find((candidate) => candidate.trim().startsWith(`${input}:`));
  const version = /# v(\S+)/.exec(lines[at])?.[1];
  return {
    value: line
      ?.trim()
      .slice(input.length + 1)
      .trim(),
    version,
  };
}
