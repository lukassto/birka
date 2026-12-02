import type { PendingRun, Validate } from './pipeline';

function isThenable(value: unknown): value is PromiseLike<true | string> {
  return typeof value === 'object' && value !== null && 'then' in value;
}

export function reasonOf(error: unknown): string {
  // By shape: an error of another window is not an instance of this window's `Error`.
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === 'string' ? message : String(error);
}

/** Turns a Promise verdict into a pending run with its own `AbortSignal`. */
export function wrapValidate(validate: Validate | undefined): Validate | undefined {
  if (!validate) return undefined;
  return (tag, ctx) => {
    const controller = new AbortController();
    const verdict = validate(tag, { ...ctx, signal: controller.signal });
    if (!isThenable(verdict)) return verdict;
    const run: PendingRun = {
      promise: Promise.resolve(verdict).then(
        (v) => (v === true ? true : reasonOf(v)),
        (error: unknown) => reasonOf(error),
      ),
      abort: () => {
        controller.abort();
      },
    };
    return { pending: run };
  };
}
