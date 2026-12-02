import type { Action, Effect, Enhancer, Reducer, ReducerConfig, Result, TagsState } from './state';
import { result } from './state';
import { commitEdit, dropEdits, EDIT_RUN, settleEdit } from './validate-async-edit';
import { wrapValidate } from './validate-async-run';

export { reasonOf, wrapValidate } from './validate-async-run';
import type { Tag } from './types';
import type { FeatureMessages } from './messages';

function without(state: TagsState, id: string): TagsState {
  return { ...state, pending: (state.pending ?? []).filter((t) => t.id !== id) };
}

function accept(
  state: TagsState,
  tag: Tag,
  cfg: ReducerConfig,
  next: Parameters<Enhancer>[0],
): Result {
  const plain = { ...cfg, pipeline: { ...cfg.pipeline, validate: undefined, reserved: undefined } };
  const out = next(
    without(state, tag.id),
    { type: 'COMMIT_MANY', texts: [tag], source: tag.created === true ? 'typed' : 'suggestion' },
    plain,
  );
  // The user may be typing the next tag: only the value changes, not the popup.
  return inOrder(
    result({ ...out.state, open: state.open, activeIndex: state.activeIndex }, out.effects),
  );
}

/**
 * Moves the tag that was just accepted in front of the tags whose checks started after its own,
 * so a paste keeps its order when the verdicts arrive in another one.
 */
function inOrder(out: Result): Result {
  const order = out.state.pendingOrder ?? [];
  const added = out.effects.find((e) => e.type === 'add')?.tag;
  const at = added ? order.indexOf(added.id) : -1;
  const later = new Set(order.slice(at + 1));
  const before = out.state.tags.findIndex((t) => later.has(t.id));
  const last = out.state.tags.length - 1;
  if (!added || at === -1 || before === -1 || before === last) return out;
  const tags = out.state.tags.slice(0, last);
  tags.splice(before, 0, added);
  return result(
    { ...out.state, tags },
    out.effects.map((e) => (e.type === 'change' ? { ...e, tags } : e)),
  );
}

/** Remembers the order in which checks started, and forgets it once none is running. */
function track(out: Result): Result {
  const pending = out.state.pending ?? [];
  const order = out.state.pendingOrder;
  if (pending.length === 0) {
    if (!order) return out;
    const state = { ...out.state };
    delete state.pendingOrder;
    return result(state, out.effects);
  }
  const fresh = pending.map((t) => t.id).filter((id) => order?.includes(id) !== true);
  if (fresh.length === 0) return out;
  return result({ ...out.state, pendingOrder: [...(order ?? []), ...fresh] }, out.effects);
}

function reject(state: TagsState, tag: Tag, reason: string): Result {
  const ref = { key: 'tagRejected', params: { label: tag.label, reason } } as const;
  const base = without(state, tag.id);
  // The rejected text goes back into an empty input, and the host hears about it.
  const restored = base.draft === '';
  return result({ ...base, draft: restored ? tag.label : base.draft, error: ref }, [
    { type: 'reject', raw: tag.label, reason: 'invalid', count: 1 },
    { type: 'announce', ref },
    ...(restored
      ? [{ type: 'inputChange', text: tag.label, reason: 'reject' } satisfies Effect]
      : []),
  ]);
}

function cancel(state: TagsState, id: string): Result {
  const gone = (state.pending ?? []).filter((t) => id === 'all' || t.id === id);
  const edits = id === 'all' ? (state.pendingEdits ?? []) : [];
  if (gone.length === 0 && edits.length === 0) return result(state);
  const ids = new Set(gone.map((t) => t.id));
  const effects: Effect[] = [...gone.map((t) => t.id), ...edits.map((e) => EDIT_RUN + e.id)].map(
    (run) => ({ type: 'cancelValidate', id: run }),
  );
  const next: TagsState = {
    ...state,
    pending: (state.pending ?? []).filter((t) => !ids.has(t.id)),
  };
  if (edits.length > 0) next.pendingEdits = [];
  return result(next, effects);
}

/** Accepts `validate` functions that return a Promise. The tag stays pending until it settles. */
export const withAsyncValidate: Enhancer = (next) => (state, action, cfg) =>
  track(validated(next, state, action, cfg));

function validated(next: Reducer, state: TagsState, action: Action, cfg: ReducerConfig): Result {
  switch (action.type) {
    case 'VALIDATED': {
      const edit = state.pendingEdits?.find((e) => EDIT_RUN + e.id === action.id);
      if (edit) return settleEdit(state, edit, action.verdict, cfg, next);
      const tag = state.pending?.find((t) => t.id === action.id);
      if (!tag) return result(state);
      return action.verdict === true
        ? accept(state, tag, cfg, next)
        : reject(state, tag, action.verdict);
    }
    case 'CANCEL_PENDING':
      return cancel(state, action.id);
    case 'CLEAR':
    case 'RESET': {
      const gone = cancel(state, 'all');
      const out = next(gone.state, action, cfg);
      return result(out.state, [...gone.effects, ...out.effects]);
    }
    case 'EDIT_COMMIT':
      return commitEdit(state, action, cfg, next);
    default: {
      const out = next(state, action, {
        ...cfg,
        pipeline: { ...cfg.pipeline, validate: wrapValidate(cfg.pipeline.validate) },
      });
      if (!out.state.pendingEdits?.length) return out;
      // A tag that is gone, or that is being edited again, no longer waits for its old check.
      const ids = new Set(out.state.tags.map((t) => t.id));
      const reopened = action.type === 'EDIT_START' ? out.state.editing?.id : undefined;
      return dropEdits(out, (e) => ids.has(e.id) && e.id !== reopened);
    }
  }
}

/** English texts of `birka/async-validate`. */
export const asyncValidateMessages: Pick<
  FeatureMessages,
  'validating' | 'cancelValidation' | 'tagRejected' | 'editRejected'
> = {
  validating: 'Checking {label}.',
  cancelValidation: 'Cancel checking {label}',
  tagRejected: '{label} was not added: {reason}',
  editRejected: '{label} was not saved: {reason}',
};
