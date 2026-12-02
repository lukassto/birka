import { appendFileSync } from 'node:fs';
import type { TestProject } from 'vitest/node';
import { readPropertySettings, replayCommand } from './support/property-settings';

declare module 'vitest' {
  export interface ProvidedContext {
    propertySeed: number;
    propertyRuns: number | null;
  }
}

/**
 * Runs once per test run, before any worker. It picks the seed of the property tests, hands it
 * to the workers and prints it, so a red run in a CI log can be repeated on any machine.
 */
export default function setup(project: TestProject): void {
  const settings = readPropertySettings(process.env);
  project.provide('propertySeed', settings.seed);
  project.provide('propertyRuns', settings.numRuns);

  const runs = settings.numRuns === null ? 'default' : String(settings.numRuns);
  const origin = settings.random ? 'random' : 'from FC_SEED';
  const line = `property tests: seed ${settings.seed} (${origin}), runs per property ${runs}, repeat with: ${replayCommand(settings)}`;
  console.log(line);

  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary !== undefined && summary !== '') appendFileSync(summary, `${line}\n`);
}
