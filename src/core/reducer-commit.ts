import * as DEFAULTS from './defaults';
import type { Rejection } from './pipeline';
import { runPipeline } from './pipeline';
import type { Effect, ReducerConfig, Result, TagsState } from './state';
import { isMaxReached, result } from './state';
import type { AddSource, ChangeReason, RejectReason, RemoveSource, Tag, TagLike } from './types';

export interface CommitOptions {
  /** Draft after the commit. Defaults to the empty string. */
  draft?: string;
  created?: boolean;
  /** Draft to keep when a single typed piece is rejected (defaults to the current draft). */
  rejectedDraft?: string | undefined;
  /** Keep the popup open (used by closeOnSelect false). */
  keepOpen?: boolean;
}

/** One effect per rejection up to a cap, then one aggregate effect per reason. */
function rejectEffects(rejected: readonly Rejection[]): Effect[] {
  const effects: Effect[] = [];
  const overflow = new Map<RejectReason, number>();
  rejected.forEach((r, index) => {
    if (index >= DEFAULTS.maxRejectEvents) {
      overflow.set(r.reason, (overflow.get(r.reason) ?? 0) + 1);
      return;
    }
    effects.push({ type: 'reject', raw: r.raw, reason: r.reason, count: 1 });
    if (r.reason === 'duplicate' && r.tag && r.existing) {
      effects.push({ type: 'duplicate', tag: r.tag, existing: r.existing });
    }
  });
  for (const [reason, count] of overflow) effects.push({ type: 'reject', raw: '', reason, count });
  return effects;
}

/** Runs the commit pipeline for one or many pieces and builds one change effect. */
export function commitPieces(
  state: TagsState,
  cfg: ReducerConfig,
  pieces: readonly TagLike[],
  source: AddSource,
  opts: CommitOptions,
): Result {
  const capped = pieces.slice(0, cfg.maxPasteItems);
  const overflow = pieces.slice(cfg.maxPasteItems);
  const wantsReplace =
    cfg.maxTagsBehavior === 'replace-last' &&
    isMaxReached(state, cfg) &&
    pieces.length === 1 &&
    cfg.pipeline.maxTags > 0;
  const pipeline = {
    ...cfg.pipeline,
    created: opts.created ?? (source !== 'suggestion' && source !== 'edit'),
    reserved: state.pending,
  };
  const run = runPipeline(capped, wantsReplace ? state.tags.slice(0, -1) : state.tags, pipeline);
  // The shortened list only counts when the new piece is actually accepted.
  const replace = wantsReplace && run.added.length > 0;
  const existing = replace ? state.tags.slice(0, -1) : state.tags;
  const removed: Tag[] = replace ? state.tags.slice(-1) : [];
  const effects: Effect[] = [];
  const rejected = [...run.rejected];
  for (const raw of overflow) {
    const label = typeof raw === 'string' ? raw : raw.label;
    rejected.push({ raw: label, reason: 'max', message: null, tag: null, existing: null });
  }
  effects.push(...rejectEffects(rejected));
  const tags = [...existing, ...run.added];
  const bulk = pieces.length > 1 || source === 'paste';
  const reason: ChangeReason = bulk ? 'paste' : 'add';
  if (run.added.length > 0) {
    for (const tag of run.added) effects.push({ type: 'add', tag, source });
    for (const tag of removed) effects.push({ type: 'remove', tag, source: 'api' });
    effects.push({ type: 'change', tags, detail: { reason, added: run.added, removed } });
  }
  for (const p of run.pending) {
    effects.push({ type: 'validate', tag: p.tag, raw: p.raw, run: p.run });
    effects.push({ type: 'announce', ref: { key: 'validating', params: { label: p.tag.label } } });
  }
  const only = run.added.length === 1 ? run.added[0] : undefined;
  if (bulk && run.added.length > 0) {
    effects.push({
      type: 'announce',
      ref: { key: 'tagsAddedBulk', params: { added: run.added.length, skipped: rejected.length } },
    });
  } else if (only) {
    effects.push({
      type: 'announce',
      ref: {
        key: source === 'create' ? 'created' : 'tagAdded',
        params: { label: only.label, count: tags.length },
      },
    });
  }
  const shown = rejected.find((r) => r.message !== null);
  const failure = run.added.length === 0 && !bulk ? shown : undefined;
  if (failure?.message) effects.push({ type: 'announce', ref: failure.message });
  const dupe = rejected.find((r) => r.reason === 'duplicate');
  const full = tags.length >= cfg.pipeline.maxTags && run.added.length > 0;
  if (full) {
    effects.push({
      type: 'announce',
      ref: { key: 'maxReached', params: { max: cfg.pipeline.maxTags } },
    });
  }
  const keepText = !bulk && failure !== undefined && failure.reason !== 'empty';
  const next: TagsState = {
    ...state,
    tags,
    draft: keepText ? (opts.rejectedDraft ?? state.draft) : (opts.draft ?? ''),
    open: opts.keepOpen === true && !full ? state.open : false,
    activeIndex: null,
    error: keepText ? failure.message : null,
    selection: [],
    pendingDelete: null,
    flashId: dupe?.existing?.id ?? null,
    ...(run.pending.length > 0 && {
      pending: [...(state.pending ?? []), ...run.pending.map((p) => p.tag)],
    }),
  };
  return result(next, effects);
}

/** Removes tags by id as one change. */
export function removeTags(
  state: TagsState,
  ids: readonly string[],
  source: RemoveSource,
  focusTarget: 'input' | { chip: string },
): Result {
  const gone = state.tags.filter((t) => ids.includes(t.id) && t.disabled !== true);
  if (gone.length === 0) return result(state);
  const goneIds = new Set(gone.map((t) => t.id));
  const tags = state.tags.filter((t) => !goneIds.has(t.id));
  const all = tags.length === 0 && source === 'clear';
  const effects: Effect[] = gone.map((tag) => ({ type: 'remove', tag, source }));
  effects.push({
    type: 'change',
    tags,
    detail: { reason: all ? 'clear' : 'remove', removed: gone },
  });
  effects.push(
    gone.length > 1 || all
      ? { type: 'announce', ref: { key: 'cleared', params: {} } }
      : {
          type: 'announce',
          ref: { key: 'tagRemoved', params: { label: gone[0]?.label ?? '', count: tags.length } },
        },
  );
  effects.push({ type: 'focus', target: focusTarget });
  const editing = state.editing && goneIds.has(state.editing.id) ? null : state.editing;
  return result(
    {
      ...state,
      tags,
      selection: [],
      pendingDelete: null,
      editing,
      error: null,
      focus: focusTarget === 'input' ? { zone: 'input' } : { zone: 'chip', id: focusTarget.chip },
    },
    effects,
  );
}

/** Focus after removal: next chip, else previous, else the input. */
export function focusAfterRemove(tags: readonly Tag[], id: string): 'input' | { chip: string } {
  const at = tags.findIndex((t) => t.id === id);
  const neighbour = tags[at + 1] ?? tags[at - 1];
  return neighbour ? { chip: neighbour.id } : 'input';
}
