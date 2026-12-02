import { asyncValidateMessages, reasonOf, withAsyncValidate } from '../../core/validate-async';
import type { Effect } from '../../core/state';
import type { Feature, FeatureEnv } from '../feature';
import type { ValidationReport } from '../types';
import { cancelPendingProps, pendingProps } from './pendingParts';

interface Run {
  abort: () => void;
  promise: Promise<unknown>;
}

const STORE_KEY = 'async-validate';

function runs(env: FeatureEnv): Map<string, Run> {
  const found = env.store.get(STORE_KEY) as Map<string, Run> | undefined;
  if (found) return found;
  const created = new Map<string, Run>();
  env.store.set(STORE_KEY, created);
  return created;
}

function effect(e: Effect, env: FeatureEnv): void {
  const active = runs(env);
  if (e.type === 'cancelValidate') {
    active.get(e.id)?.abort();
    active.delete(e.id);
    return;
  }
  if (e.type !== 'validate') return;
  const { run, tag } = e;
  active.set(tag.id, run);
  void run.promise.then((verdict) => {
    // A run that was cancelled, replaced or disposed is no longer in the map: its verdict is stale.
    if (active.get(tag.id) !== run) return;
    active.delete(tag.id);
    env.dispatch({ type: 'VALIDATED', id: tag.id, verdict });
  });
}

/** Runs `validate` on every tag and waits for Promise verdicts. */
function validateAsync(env: FeatureEnv): Promise<ValidationReport> {
  const { validate } = env.getConfig().pipeline;
  const tags = env.read().tags;
  return Promise.all(
    tags.map(async (tag) => {
      const controller = new AbortController();
      try {
        const verdict = await validate?.(tag, { tags, signal: controller.signal });
        return typeof verdict === 'string' ? { tag, message: verdict } : null;
      } catch (error) {
        return { tag, message: reasonOf(error) };
      }
    }),
  ).then((all) => {
    const errors = all.filter((x) => x !== null);
    return { valid: errors.length === 0, errors };
  });
}

/** `validate` may return a Promise. The chip shows a pending state until it settles. */
export const asyncValidate: Feature = {
  name: 'async-validate',
  reducer: withAsyncValidate,
  messages: asyncValidateMessages,
  effect,
  // A tag whose edited label is still being checked looks and reads like a pending one.
  tagProps: (c, tag) =>
    c.state.pendingEdits?.some((e) => e.id === tag.id) === true
      ? { 'aria-busy': true, 'data-pending': '' }
      : {},
  parts: { pending: pendingProps, cancelPending: cancelPendingProps },
  handle: (base, env) => ({
    ...base,
    validateAsync: () => validateAsync(env),
    // The draft is only done with once its check is: a rejection puts the text back.
    commit: async () => {
      await base.commit();
      await Promise.all([...runs(env).values()].map((run) => run.promise));
      const { draft, pending } = env.read();
      return draft.trim() === '' && (pending ?? []).length === 0;
    },
  }),
  dispose: (env) => {
    for (const run of runs(env).values()) run.abort();
    runs(env).clear();
  },
};
