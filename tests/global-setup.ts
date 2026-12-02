import { appendFileSync } from 'node:fs';
import type { TestProject } from 'vitest/node';
import { describeSettings, readPropertySettings } from './support/property-settings';

declare module 'vitest' {
  export interface ProvidedContext {
    propertySeed: number;
    propertyRuns: number | null;
  }
}

/**
 * Runs once per test run, before any worker. It reads the seed of the property tests, hands it to
 * every worker and prints it, so a red run in a CI log can be repeated on any machine.
 */
export default function setup(project: TestProject): void {
  const settings = readPropertySettings(process.env);
  project.provide('propertySeed', settings.seed);
  project.provide('propertyRuns', settings.numRuns);

  const line = describeSettings(settings);
  console.log(line);
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary !== undefined && summary !== '') appendFileSync(summary, `${line}\n`);
}
