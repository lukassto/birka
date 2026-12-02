// @vitest-environment node
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { atLeastRuns } from './property';
import {
  describeSettings,
  FIXED_SEED,
  readPropertySettings,
  replayCommand,
} from './property-settings';

describe('property test settings', () => {
  it('uses the fixed seed when FC_SEED is not set', () => {
    expect(readPropertySettings({})).toEqual({ seed: FIXED_SEED, origin: 'fixed', numRuns: null });
    expect(readPropertySettings({ FC_SEED: '' }).origin).toBe('fixed');
  });

  it('draws a seed for FC_SEED=random', () => {
    expect(readPropertySettings({ FC_SEED: 'random' }, () => 7)).toEqual({
      seed: 7,
      origin: 'random',
      numRuns: null,
    });
  });

  it('takes a given seed and run count', () => {
    expect(readPropertySettings({ FC_SEED: '-42', FC_NUM_RUNS: '5000' })).toEqual({
      seed: -42,
      origin: 'given',
      numRuns: 5000,
    });
  });

  it('rejects values that are not usable', () => {
    expect(() => readPropertySettings({ FC_SEED: 'abc' })).toThrow('FC_SEED must be an integer');
    expect(() => readPropertySettings({ FC_SEED: '1.5' })).toThrow('FC_SEED');
    expect(() => readPropertySettings({ FC_NUM_RUNS: '0' })).toThrow('FC_NUM_RUNS');
  });

  it('prints the seed, where it comes from and the command that repeats the run', () => {
    const settings = readPropertySettings({ FC_SEED: 'random', FC_NUM_RUNS: '300' }, () => 99);
    expect(replayCommand(settings)).toBe('FC_SEED=99 FC_NUM_RUNS=300 pnpm test');
    expect(describeSettings(settings)).toBe(
      'property tests: seed 99 (random), runs per property 300, repeat with: FC_SEED=99 FC_NUM_RUNS=300 pnpm test',
    );
    expect(describeSettings(readPropertySettings({}))).toContain(`seed ${FIXED_SEED} (fixed)`);
  });

  it('gives every property of this run the seed that was printed', () => {
    const expected = readPropertySettings(process.env);
    if (expected.origin !== 'random') expect(fc.readConfigureGlobal().seed).toBe(expected.seed);
    expect(Number.isInteger(fc.readConfigureGlobal().seed)).toBe(true);
  });

  it('raises a run count to the global one and never lowers it', () => {
    const global = fc.readConfigureGlobal().numRuns ?? 0;
    expect(atLeastRuns(300)).toBe(Math.max(300, global));
    expect(atLeastRuns(1)).toBe(Math.max(1, global));
  });
});
