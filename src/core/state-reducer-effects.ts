import type { MessageKey, MessageRef } from './messages';
import { inputReason, openReason } from './reducer';
import type { Action, Effect, HistoryState, ReducerConfig, Result, TagsState } from './state';
import type { ChangeDetail, Tag } from './types';

type ChangeEffect = Extract<Effect, { type: 'change' }>;

/** Announcements that describe a change of the value. They are rewritten when the tags are. */
const VALUE_KEYS: ReadonlySet<MessageKey> = new Set<MessageKey>([
  'tagAdded',
  'created',
  'tagsAddedBulk',
  'tagRemoved',
  'cleared',
  'editCommit',
  'tagMoved',
  'undone',
  'redone',
  'maxReached',
]);

const byId = (tags: readonly Tag[]): Map<string, Tag> => new Map(tags.map((t) => [t.id, t]));

/** What to say about a change the default reducer did not make. */
function describe(
  added: readonly Tag[],
  removed: readonly Tag[],
  total: number,
): MessageRef | null {
  const [first] = added.length > 0 ? added : removed;
  if (!first) return null;
  if (added.length > 1)
    return { key: 'tagsAddedBulk', params: { added: added.length, skipped: 0 } };
  if (added.length === 0 && total === 0 && removed.length > 1)
    return { key: 'cleared', params: {} };
  const label = added.length > 0 ? first.label : removed.map((t) => t.label).join(', ');
  return { key: added.length > 0 ? 'tagAdded' : 'tagRemoved', params: { label, count: total } };
}

/** The undo history that fits the final tags. */
function historyFor(
  before: TagsState,
  out: TagsState,
  tags: readonly Tag[],
  limit: number,
): HistoryState | undefined {
  if (tags === before.tags) return before.history;
  if (limit <= 0 || out.history !== before.history) return out.history;
  // A change the default reducer did not make is an undo step like any other.
  return { past: [...(before.history?.past ?? []), before.tags].slice(-limit), future: [] };
}

/** The state with other tags: nothing may point at a tag that is not there. */
function retag(before: TagsState, out: TagsState, tags: Tag[], limit: number): TagsState {
  const ids = byId(tags);
  const keep = (id: string | null): string | null => (id !== null && ids.has(id) ? id : null);
  const state: TagsState = {
    ...out,
    tags,
    selection: out.selection.filter((id) => ids.has(id)),
    pendingDelete: keep(out.pendingDelete),
    flashId: keep(out.flashId),
    editing: out.editing && ids.has(out.editing.id) ? out.editing : null,
    focus: out.focus.zone === 'chip' && !ids.has(out.focus.id) ? { zone: 'input' } : out.focus,
  };
  const history = historyFor(before, out, tags, limit);
  if (history) state.history = history;
  else delete state.history;
  return state;
}

/**
 * The transition with the tags a `stateReducer` returned. Events follow the final tags: `add`
 * and `remove` per tag that really came or went, one `change`, and an announcement that is true.
 */
export function withTags(before: TagsState, out: Result, tags: Tag[], cfg: ReducerConfig): Result {
  const was = byId(before.tags);
  const now = byId(tags);
  const proposed = out.state.tags;
  const sameIds = proposed.length === tags.length && proposed.every((t, i) => t.id === tags[i]?.id);
  const renamed = new Map(proposed.map((t) => [t.label, now.get(t.id)?.label ?? t.label]));
  const told = new Set<string>();
  const effects: Effect[] = [];
  let original: ChangeEffect | undefined;
  let at = -1;
  for (const e of out.effects) {
    if (e.type === 'change') {
      original = e;
      at = effects.length;
    } else if (e.type === 'add') {
      const tag = now.get(e.tag.id);
      if (tag && !was.has(tag.id)) effects.push({ ...e, tag });
      told.add(e.tag.id);
    } else if (e.type === 'remove') {
      if (!now.has(e.tag.id)) effects.push(e);
      told.add(e.tag.id);
    } else if (e.type === 'edit') {
      const next = now.get(e.next.id);
      if (next && next !== e.previous) effects.push({ ...e, next });
    } else if (e.type === 'reorder') {
      if (sameIds) effects.push({ ...e, tags });
    } else if (e.type === 'focus' && typeof e.target === 'object' && !now.has(e.target.chip)) {
      effects.push({ type: 'focus', target: 'input' });
    } else if (e.type !== 'announce' || !VALUE_KEYS.has(e.ref.key)) {
      effects.push(e);
    } else if (sameIds) {
      const label = e.ref.params.label;
      const params = typeof label === 'string' ? { label: renamed.get(label) ?? label } : {};
      effects.push({
        type: 'announce',
        ref: { key: e.ref.key, params: { ...e.ref.params, ...params } },
      });
    }
  }
  const added = tags.filter((t) => !was.has(t.id));
  const removed = before.tags.filter((t) => !now.has(t.id));
  const extra: Effect[] = [
    ...added
      .filter((t) => !told.has(t.id))
      .map((tag): Effect => ({ type: 'add', tag, source: 'api' })),
    ...removed
      .filter((t) => !told.has(t.id))
      .map((tag): Effect => ({ type: 'remove', tag, source: 'api' })),
  ];
  if (tags !== before.tags) {
    const fallback = added.length > 0 ? 'add' : removed.length > 0 ? 'remove' : 'edit';
    const detail: ChangeDetail = { reason: original?.detail.reason ?? fallback, added, removed };
    extra.push({ type: 'change', tags, detail });
    const ref = sameIds ? null : describe(added, removed, tags.length);
    if (ref) effects.push({ type: 'announce', ref });
  }
  effects.splice(at < 0 ? effects.length : at, 0, ...extra);
  return { state: retag(before, out.state, tags, cfg.historyLimit ?? 0), effects };
}

/** Announces the error text the reducer set instead of the one it replaced. */
export function swapError(
  effects: Effect[],
  proposed: MessageRef | null,
  error: MessageRef | null,
): Effect[] {
  if (error === proposed) return effects;
  const rest = effects.filter((e) => e.type !== 'announce' || e.ref !== proposed);
  return error ? [...rest, { type: 'announce', ref: error }] : rest;
}

/**
 * `onInputChange`, `onOpenChange` and `onHighlightChange` for what really changed. A reason
 * that an inner reducer gave is kept.
 */
export function withDerived(
  before: TagsState,
  action: Action,
  cfg: ReducerConfig,
  proposed: TagsState,
  out: Result,
): Result {
  const after = out.state;
  if (
    after.draft === proposed.draft &&
    after.open === proposed.open &&
    after.activeIndex === proposed.activeIndex
  ) {
    return out;
  }
  const effects: Effect[] = [];
  let input = inputReason(action);
  let open = openReason(action);
  for (const e of out.effects) {
    if (e.type === 'inputChange') input = e.reason;
    else if (e.type === 'openChange') open = e.reason;
    else if (e.type !== 'highlight') effects.push(e);
  }
  if (after.draft !== before.draft) {
    effects.push({ type: 'inputChange', text: after.draft, reason: input });
  }
  if (after.open !== before.open)
    effects.push({ type: 'openChange', open: after.open, reason: open });
  if (after.activeIndex !== before.activeIndex) {
    const option = after.activeIndex === null ? null : (cfg.options[after.activeIndex] ?? null);
    effects.push({ type: 'highlight', option });
  }
  return { state: after, effects };
}
