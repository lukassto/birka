import type { KeyExtension } from './keymap';
import type { Enhancer, Reducer, Result, TagsState } from './state';
import { result } from './state';
import { sameTags } from './tags';
import type { Tag } from './types';
import type { FeatureMessages } from './messages';

const ids = (tags: readonly Tag[]): Set<string> => new Set(tags.map((t) => t.id));

function travel(state: TagsState, direction: 'undo' | 'redo', limit: number): Result {
  const history = state.history ?? { past: [], future: [] };
  const stack = direction === 'undo' ? history.past : history.future;
  // A snapshot of the tags that are shown is no step. A `stateReducer` that answers an undo
  // with other tags leaves such snapshots behind, and going to one would report a change of nothing.
  const from = stack.slice(0, stack.findLastIndex((tags) => !sameTags(tags, state.tags)) + 1);
  const target = from.at(-1);
  if (!target) {
    const key = direction === 'undo' ? 'nothingToUndo' : 'nothingToRedo';
    const emptied =
      direction === 'undo' ? { ...history, past: from } : { ...history, future: from };
    return result(from.length === stack.length ? state : { ...state, history: emptied }, [
      { type: 'announce', ref: { key, params: {} } },
    ]);
  }
  const rest = from.slice(0, -1);
  const other = [...(direction === 'undo' ? history.future : history.past), state.tags].slice(
    -limit,
  );
  const tags = [...target];
  const before = ids(state.tags);
  const after = ids(tags);
  const next: TagsState = {
    ...state,
    tags,
    selection: [],
    pendingDelete: null,
    editing: null,
    error: null,
    focus: { zone: 'input' },
    history: direction === 'undo' ? { past: rest, future: other } : { past: other, future: rest },
  };
  return result(next, [
    {
      type: 'change',
      tags,
      detail: {
        reason: direction,
        added: tags.filter((t) => !before.has(t.id)),
        removed: state.tags.filter((t) => !after.has(t.id)),
      },
    },
    {
      type: 'announce',
      ref: { key: direction === 'undo' ? 'undone' : 'redone', params: { count: tags.length } },
    },
    { type: 'focus', target: 'input' },
  ]);
}

function record(before: TagsState, out: Result, limit: number): Result {
  const change = out.effects.find((e) => e.type === 'change');
  if (!change) return out;
  const state: TagsState = { ...out.state };
  delete state.history;
  if (change.detail.reason === 'reset') return result(state, out.effects);
  const past = [...(before.history?.past ?? []), before.tags].slice(-limit);
  return result({ ...state, history: { past, future: [] } }, out.effects);
}

/** Records every committed change and adds the `UNDO` and `REDO` actions. */
export const withHistory: Enhancer = (next: Reducer) => (state, action, cfg) => {
  const limit = cfg.historyLimit ?? 0;
  if (limit <= 0) return next(state, action, cfg);
  if (action.type === 'UNDO' || action.type === 'REDO') {
    if (cfg.disabled || cfg.readOnly) return result(state);
    return travel(state, action.type === 'UNDO' ? 'undo' : 'redo', limit);
  }
  return record(state, next(state, action, cfg), limit);
};

/** Ctrl or Cmd+Z undoes, with Shift (or Ctrl+Y) redoes. While text is typed the field keeps its own undo. */
export const historyKeys: KeyExtension = (k, c) => {
  if (c.history !== true || c.locked || k.altKey) return null;
  if (c.zone === 'input' && c.draft !== '') return null;
  const key = k.key.toLowerCase();
  const mod = k.ctrlKey || k.metaKey;
  if (mod && key === 'z') {
    return { action: { type: k.shiftKey ? 'REDO' : 'UNDO' }, preventDefault: true };
  }
  if (k.ctrlKey && !k.metaKey && key === 'y')
    return { action: { type: 'REDO' }, preventDefault: true };
  return null;
};

/** English texts of `birka/history`. */
export const historyMessages: Pick<
  FeatureMessages,
  'undone' | 'redone' | 'nothingToUndo' | 'nothingToRedo'
> = {
  undone: {
    one: 'Undone. {count} tag.',
    other: 'Undone. {count} tags.',
  },
  redone: {
    one: 'Redone. {count} tag.',
    other: 'Redone. {count} tags.',
  },
  nothingToUndo: 'Nothing to undo.',
  nothingToRedo: 'Nothing to redo.',
};
