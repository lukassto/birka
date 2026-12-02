import { randomInt } from 'node:crypto';

/** The seed is a signed 32 bit integer in fast-check. Positive values are easier to copy. */
const MAX_SEED = 0x7fff_ffff;

export interface PropertySettings {
  /** Seed of every property in this run. From `FC_SEED`, else random. */
  readonly seed: number;
  /** Runs per property from `FC_NUM_RUNS`, or null for the fast-check default of 100. */
  readonly numRuns: number | null;
  /** True when the seed was picked here and not given by the caller. */
  readonly random: boolean;
}

function readInteger(name: string, value: string | undefined, min: number): number | null {
  if (value === undefined || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min) {
    throw new Error(`${name} must be an integer of at least ${min}, got "${value}".`);
  }
  return parsed;
}

/**
 * Reads the property test settings once per run, so that every test file uses the same seed and
 * the one line that is printed is enough to repeat the run.
 */
export function readPropertySettings(env: NodeJS.ProcessEnv): PropertySettings {
  const given = readInteger('FC_SEED', env.FC_SEED, -MAX_SEED - 1);
  return {
    seed: given ?? randomInt(MAX_SEED),
    numRuns: readInteger('FC_NUM_RUNS', env.FC_NUM_RUNS, 1),
    random: given === null,
  };
}

/** The command that repeats a run with the same generated values. */
export function replayCommand(settings: PropertySettings): string {
  const runs = settings.numRuns === null ? '' : ` FC_NUM_RUNS=${settings.numRuns}`;
  return `FC_SEED=${settings.seed}${runs} pnpm test`;
}
