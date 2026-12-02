import { warn } from './dev';
import type { MessageRef } from './messages';
import type { Action, Enhancer, ReducerConfig, Result, TagsState } from './state';
import { swapError, withDerived, withTags } from './state-reducer-effects';
import { uniqueId } from './tags';
import type { Tag, TagLike } from './types';

/** The part of the state a `stateReducer` reads: before the action as `state`, after it as `changes`. */
export interface StateChanges {
  readonly tags: readonly Tag[];
  readonly draft: string;
  readonly open: boolean;
  /** Index into the listed options, or `null` when no option is highlighted. */
  readonly activeIndex: number | null;
  /** The validation message below the field, as a catalogue key with its parameters. */
  readonly error: MessageRef | null;
}

/** What a `stateReducer` returns. A field that is left out keeps the default change. */
export interface StateOverrides {
  /** Strings become tags. Ids are made unique. Limits and `validate` do not run again. */
  tags?: readonly TagLike[];
  draft?: string;
  open?: boolean;
  activeIndex?: number | null;
  /** A string is shown and announced as it is. */
  error?: MessageRef | string | null;
}

/**
 * Has the last word on a transition. `changes` is what birka would do. Return it, or a copy
 * with other values. It must be pure: no side effects, the same answer for the same arguments.
 */
export type StateReducer = (
  state: StateChanges,
  action: Action,
  changes: StateChanges,
) => StateOverrides;

type Fields = { -readonly [K in keyof StateChanges]: StateChanges[K] } & { tags: Tag[] };

/** A copy, so that a reducer that writes into its arguments cannot reach the real state. */
function view(state: TagsState): Fields {
  return {
    tags: [...state.tags],
    draft: state.draft,
    open: state.open,
    activeIndex: state.activeIndex,
    error: state.error,
  };
}

const same = (a: readonly Tag[], b: readonly Tag[]): boolean =>
  a.length === b.length && a.every((tag, i) => tag === b[i]);

/** Tags from what the reducer returned, with unique ids. `null` when an item is not a tag. */
function toCleanTags(list: unknown): Tag[] | null {
  if (!Array.isArray(list)) return null;
  const used = new Set<string>();
  const tags: Tag[] = [];
  for (const item of list as unknown[]) {
    const tag = (typeof item === 'string' ? { label: item } : item) as Partial<Tag> | null;
    if (typeof tag !== 'object' || tag === null) return null;
    if (typeof tag.label !== 'string' || tag.label === '') return null;
    const wanted = typeof tag.id === 'string' && tag.id !== '' ? tag.id : tag.label;
    const id = uniqueId(wanted, used);
    used.add(id);
    tags.push(id === tag.id ? (tag as Tag) : { ...tag, label: tag.label, id });
  }
  return tags;
}

function toError(value: unknown, proposed: MessageRef | null): MessageRef | null | undefined {
  if (value === null) return null;
  if (value === proposed) return proposed;
  if (typeof value === 'string') {
    return value === '' ? null : { key: 'invalid', params: { reason: value } };
  }
  return undefined;
}

/**
 * The fields to apply: every valid value the reducer returned, the default for the rest.
 * `null` when the result is the default, so the transition is left alone.
 */
function settle(wanted: unknown, out: TagsState, optionCount: number, type: string): Fields | null {
  const fields = view(out);
  fields.tags = out.tags;
  if (typeof wanted !== 'object' || wanted === null) {
    warn(`stateReducer returned no object for ${type}. The default change is used.`);
    return null;
  }
  const w = wanted as Record<keyof StateChanges, unknown>;
  const bad: string[] = [];
  if (w.tags !== undefined) {
    const tags = toCleanTags(w.tags);
    if (!tags) bad.push('tags');
    else if (!same(tags, out.tags)) fields.tags = tags;
  }
  if (typeof w.draft === 'string') fields.draft = w.draft;
  else if (w.draft !== undefined) bad.push('draft');
  if (typeof w.open === 'boolean') fields.open = w.open;
  else if (w.open !== undefined) bad.push('open');
  const index = w.activeIndex;
  if (index === null) fields.activeIndex = null;
  else if (Number.isInteger(index) && (index as number) >= 0 && (index as number) < optionCount) {
    fields.activeIndex = index as number;
  } else if (index !== undefined) bad.push('activeIndex');
  if (w.error !== undefined) {
    const error = toError(w.error, out.error);
    if (error === undefined) bad.push('error');
    else fields.error = error;
  }
  // A closed list has no highlighted option.
  if (!fields.open) fields.activeIndex = out.open ? null : out.activeIndex;
  for (const field of bad) {
    warn(`stateReducer returned an invalid "${field}" for ${type}. The default is used.`);
  }
  const untouched = (Object.keys(fields) as (keyof Fields)[]).every((k) => fields[k] === out[k]);
  return untouched ? null : fields;
}

function apply(
  before: TagsState,
  action: Action,
  cfg: ReducerConfig,
  out: Result,
  fields: Fields,
): Result {
  const retagged = fields.tags !== out.state.tags;
  // Handing back the tags of before is a veto: the very same list, so nothing downstream reacts.
  const tags = retagged && same(fields.tags, before.tags) ? before.tags : fields.tags;
  const step = retagged ? withTags(before, out, tags, cfg) : out;
  const state: TagsState = { ...step.state, ...fields, tags };
  const effects = swapError(step.effects, out.state.error, fields.error);
  return withDerived(before, action, cfg, out.state, { state, effects });
}

/** Lets `cfg.stateReducer` change the outcome of every action, and keeps the effects true to it. */
export const withStateReducer: Enhancer = (next) => (state, action, cfg) => {
  const out = next(state, action, cfg);
  const reducer = cfg.stateReducer;
  if (!reducer) return out;
  let wanted: unknown;
  try {
    wanted = reducer(view(state), action, view(out.state));
  } catch (error) {
    warn(`stateReducer threw on ${action.type}. The default change is used. ${String(error)}`);
    return out;
  }
  const fields = settle(wanted, out.state, cfg.options.length, action.type);
  return fields ? apply(state, action, cfg, out, fields) : out;
};
