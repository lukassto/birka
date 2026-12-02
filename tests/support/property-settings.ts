import { randomInt } from 'node:crypto';

/**
 * The seed of every property test when `FC_SEED` is not set: `pnpm test`, `pnpm check` and the
 * pull request gate. With it a run generates the same values on every machine and at every
 * attempt, so a result only changes when the code or a test changes. It has no meaning. Changing
 * it changes the generated cases of all properties, so it needs a reason like any other test change.
 */
export const FIXED_SEED = 20_261_202;
/** The value of `FC_SEED` that asks for a new seed per run, to hunt for new counterexamples. */
const RANDOM = 'random';
/** The seed is a signed 32 bit integer in fast-check. Positive values are easier to copy. */
const MAX_SEED = 0x7fff_ffff;

type Origin = 'fixed' | 'random' | 'given';

export interface PropertySettings {
  readonly seed: number;
  /** Where the seed comes from: the constant, a draw for this run, or a number in `FC_SEED`. */
  readonly origin: Origin;
  /** Runs per property from `FC_NUM_RUNS`, or null for the fast-check default of 100. */
  readonly numRuns: number | null;
}

function readInteger(name: string, value: string | undefined, min: number): number | null {
  if (value === undefined || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > MAX_SEED) {
    throw new Error(`${name} must be an integer from ${min} to ${MAX_SEED}, got "${value}".`);
  }
  return parsed;
}

/**
 * The one switch for the generated values of the property tests.
 *
 * - `FC_SEED` not set: the fixed seed. Deterministic, the default everywhere.
 * - `FC_SEED=random`: a new seed for this run, printed so the run can be repeated.
 * - `FC_SEED=<number>`: that seed, to repeat a run.
 * - `FC_NUM_RUNS=<number>`: cases per property, for the properties that do not ask for more.
 */
export function readPropertySettings(
  env: Readonly<Record<string, string | undefined>>,
  draw: () => number = () => randomInt(MAX_SEED),
): PropertySettings {
  const numRuns = readInteger('FC_NUM_RUNS', env.FC_NUM_RUNS, 1);
  if (env.FC_SEED === RANDOM) return { seed: draw(), origin: 'random', numRuns };
  const given = readInteger('FC_SEED', env.FC_SEED, -MAX_SEED - 1);
  if (given === null) return { seed: FIXED_SEED, origin: 'fixed', numRuns };
  return { seed: given, origin: 'given', numRuns };
}

/** The command that repeats a run with the same generated values. */
export function replayCommand(settings: PropertySettings): string {
  const runs = settings.numRuns === null ? '' : ` FC_NUM_RUNS=${settings.numRuns}`;
  return `FC_SEED=${settings.seed}${runs} pnpm test`;
}

/** The line that every run prints first. */
export function describeSettings(settings: PropertySettings): string {
  const runs = settings.numRuns === null ? 'default' : String(settings.numRuns);
  return `property tests: seed ${settings.seed} (${settings.origin}), runs per property ${runs}, repeat with: ${replayCommand(settings)}`;
}
