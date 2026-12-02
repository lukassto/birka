import fc from 'fast-check';

/**
 * Run count for a property that needs more cases than the default: at least `min`, and more when
 * `FC_NUM_RUNS` asks for more (the nightly job). Use it instead of a bare `numRuns` number,
 * which would cap the property at that number in the nightly run.
 */
export function atLeastRuns(min: number): number {
  return Math.max(min, fc.readConfigureGlobal().numRuns ?? 0);
}
