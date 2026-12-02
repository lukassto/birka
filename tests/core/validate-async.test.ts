/* eslint-disable @typescript-eslint/prefer-promise-reject-errors -- the validator may reject with any value */
import { describe, expect, it, vi } from 'vitest';
import type { PendingVerdict, Validate } from '../../src/core/pipeline';
import { runPipeline } from '../../src/core/pipeline';
import { reduce } from '../../src/core/reducer';
import type { Action, Effect, ReducerConfig, TagsState } from '../../src/core/state';
import { withAsyncValidate, wrapValidate } from '../../src/core/validate-async';
import { makeConfig, ofType, stateWith } from './helpers';

const reducer = withAsyncValidate(reduce);

function withValidate(validate: Validate, over: Partial<ReducerConfig> = {}): ReducerConfig {
  const base = makeConfig(over);
  return { ...base, pipeline: { ...base.pipeline, validate } };
}

const never = (): Promise<true> => new Promise<true>(() => undefined);
const add = (...texts: string[]): Action => ({ type: 'COMMIT_MANY', texts, source: 'typed' });

describe('wrapValidate', () => {
  it('passes synchronous verdicts through and returns undefined without a validator', () => {
    expect(wrapValidate(undefined)).toBeUndefined();
    const wrapped = wrapValidate(() => 'no');
    expect(
      wrapped?.({ id: 'a', label: 'a' }, { tags: [], signal: new AbortController().signal }),
    ).toBe('no');
  });

  it('turns a Promise into a pending run whose abort aborts the signal the validator got', async () => {
    let seen: AbortSignal | undefined;
    const wrapped = wrapValidate((_tag, ctx) => {
      seen = ctx.signal;
      return Promise.resolve(true as const);
    });
    const verdict = wrapped?.(
      { id: 'a', label: 'a' },
      { tags: [], signal: new AbortController().signal },
    ) as PendingVerdict;
    expect(seen?.aborted).toBe(false);
    await expect(verdict.pending.promise).resolves.toBe(true);
    verdict.pending.abort();
    expect(seen?.aborted).toBe(true);
  });

  it('maps a rejection to its message, a thrown string and any other value', async () => {
    const make = (error: unknown) =>
      (
        wrapValidate(
          () =>
            new Promise<true>((_resolve, reject: (reason: unknown) => void) => {
              reject(error);
            }),
        )?.(
          { id: 'a', label: 'a' },
          { tags: [], signal: new AbortController().signal },
        ) as PendingVerdict
      ).pending.promise;
    await expect(make(new Error('server said no'))).resolves.toBe('server said no');
    await expect(make('plain')).resolves.toBe('plain');
    await expect(make(42)).resolves.toBe('42');
  });
});

describe('pipeline with pending verdicts', () => {
  it('reserves pending tags for duplicates, limits and ids', () => {
    const base = makeConfig().pipeline;
    const reserved = [{ id: 'a', label: 'a' }];
    const dup = runPipeline(['A'], [], { ...base, reserved });
    expect(dup.rejected[0]?.reason).toBe('duplicate');
    const max = runPipeline(['b'], [], { ...base, reserved, maxTags: 1 });
    expect(max.rejected[0]?.reason).toBe('max');
  });

  it('warns and rejects when a Promise arrives without the feature', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const out = runPipeline(['a'], [], {
      ...makeConfig().pipeline,
      validate: () => Promise.resolve(true as const),
    });
    expect(out.added).toHaveLength(0);
    expect(out.rejected[0]?.reason).toBe('invalid');
    expect(warn).toHaveBeenCalled();
  });
});

describe('withAsyncValidate', () => {
  const started = (effects: Effect[]) => ofType(effects, 'validate');

  it('keeps a tag pending until the verdict arrives, without touching the value', () => {
    const cfg = withValidate(() => never());
    const out = reducer(stateWith(['x']), add('a'), cfg);
    expect(out.state.tags.map((t) => t.label)).toEqual(['x']);
    expect(out.state.pending?.map((t) => t.label)).toEqual(['a']);
    expect(ofType(out.effects, 'change')).toHaveLength(0);
    expect(started(out.effects)).toHaveLength(1);
    expect(ofType(out.effects, 'announce').at(-1)?.ref).toEqual({
      key: 'validating',
      params: { label: 'a' },
    });
    expect(out.state.draft).toBe('');
  });

  it('commits the tag when the verdict is true, once, and keeps the popup and draft', () => {
    const cfg = withValidate(() => never());
    const pending = { ...reducer(stateWith([]), add('a'), cfg).state, draft: 'next', open: true };
    const out = reducer(pending, { type: 'VALIDATED', id: 'a', verdict: true }, cfg);
    expect(out.state.tags.map((t) => t.label)).toEqual(['a']);
    expect(out.state.pending).toEqual([]);
    expect(out.state.draft).toBe('next');
    expect(out.state.open).toBe(true);
    expect(ofType(out.effects, 'change')).toHaveLength(1);
    expect(ofType(out.effects, 'add')[0]?.tag.created).toBe(true);
  });

  it('rejects with the reason, restores the text and reports it', () => {
    const cfg = withValidate(() => never());
    const pending = reducer(stateWith([]), add('bad'), cfg).state;
    const out = reducer(pending, { type: 'VALIDATED', id: 'bad', verdict: 'Name taken' }, cfg);
    expect(out.state.tags).toEqual([]);
    expect(out.state.pending).toEqual([]);
    expect(out.state.draft).toBe('bad');
    expect(out.state.error).toEqual({
      key: 'tagRejected',
      params: { label: 'bad', reason: 'Name taken' },
    });
    expect(ofType(out.effects, 'reject')[0]).toMatchObject({ reason: 'invalid' });
    expect(ofType(out.effects, 'announce')[0]?.ref.key).toBe('tagRejected');
  });

  it('does not overwrite a draft the user has typed meanwhile', () => {
    const cfg = withValidate(() => never());
    const pending = reducer(stateWith([]), add('bad'), cfg).state;
    const out = reducer(
      { ...pending, draft: 'typing' },
      { type: 'VALIDATED', id: 'bad', verdict: 'no' },
      cfg,
    );
    expect(out.state.draft).toBe('typing');
  });

  it('ignores a verdict for a tag that is no longer pending (race safety)', () => {
    const cfg = withValidate(() => never());
    const pending = reducer(stateWith([]), add('a'), cfg).state;
    const cancelled = reducer(pending, { type: 'CANCEL_PENDING', id: 'a' }, cfg).state;
    const late = reducer(cancelled, { type: 'VALIDATED', id: 'a', verdict: true }, cfg);
    expect(late.state.tags).toEqual([]);
    expect(late.effects).toEqual([]);
    const twice = reducer(
      reducer(pending, { type: 'VALIDATED', id: 'a', verdict: true }, cfg).state,
      { type: 'VALIDATED', id: 'a', verdict: true },
      cfg,
    );
    expect(twice.state.tags).toHaveLength(1);
  });

  it('cancels one or all pending checks and emits a cancel effect for each', () => {
    const cfg = withValidate(() => never());
    const pending = reducer(stateWith([]), add('a', 'b', 'c'), cfg).state;
    expect(pending.pending).toHaveLength(3);
    const one = reducer(pending, { type: 'CANCEL_PENDING', id: 'b' }, cfg);
    expect(one.state.pending?.map((t) => t.id)).toEqual(['a', 'c']);
    expect(ofType(one.effects, 'cancelValidate')).toEqual([{ type: 'cancelValidate', id: 'b' }]);
    const all = reducer(pending, { type: 'CANCEL_PENDING', id: 'all' }, cfg);
    expect(all.state.pending).toEqual([]);
    expect(ofType(all.effects, 'cancelValidate')).toHaveLength(3);
    expect(reducer(stateWith([]), { type: 'CANCEL_PENDING', id: 'nope' }, cfg).effects).toEqual([]);
  });

  it('cancels pending checks on clear and on form reset', () => {
    const cfg = withValidate(() => never());
    const pending = reducer(stateWith(['x']), add('a'), cfg).state;
    for (const action of [{ type: 'CLEAR' }, { type: 'RESET', tags: [] }] as Action[]) {
      const out = reducer(pending, action, cfg);
      expect(out.state.pending).toEqual([]);
      expect(ofType(out.effects, 'cancelValidate')).toHaveLength(1);
    }
  });

  it('rejects a duplicate of a pending tag and counts pending tags towards maxTags', () => {
    const limited = withValidate(() => never());
    limited.pipeline.maxTags = 2;
    let state = reducer(stateWith(['x']), add('a'), limited).state;
    const dup = reducer(state, add('A'), limited);
    expect(ofType(dup.effects, 'reject')[0]?.reason).toBe('duplicate');
    state = reducer(state, add('b'), limited).state;
    expect(state.pending).toHaveLength(1);
    const full = reducer(state, add('c'), limited);
    expect(ofType(full.effects, 'reject')[0]?.reason).toBe('max');
  });

  it('mixes sync and async verdicts in one paste', () => {
    const cfg = withValidate((tag) =>
      tag.label === 'bad' ? 'no' : tag.label.startsWith('slow') ? never() : true,
    );
    const out = reducer(
      stateWith([]),
      { type: 'COMMIT_MANY', texts: ['ok', 'bad', 'slow1', 'slow2'], source: 'paste' },
      cfg,
    );
    expect(out.state.tags.map((t) => t.label)).toEqual(['ok']);
    expect(out.state.pending?.map((t) => t.label)).toEqual(['slow1', 'slow2']);
    expect(ofType(out.effects, 'reject')).toHaveLength(1);
  });

  it('handles a paste of 1000 slow items and resolves them in any order', () => {
    const cfg = withValidate(() => never());
    const texts = Array.from({ length: 1000 }, (_, i) => `t${String(i)}`);
    let state: TagsState = reducer(
      stateWith([]),
      { type: 'COMMIT_MANY', texts, source: 'paste' },
      { ...cfg, maxPasteItems: 1000 },
    ).state;
    expect(state.pending).toHaveLength(1000);
    for (const i of [999, 0, 500])
      state = reducer(state, { type: 'VALIDATED', id: `t${String(i)}`, verdict: true }, cfg).state;
    // Whatever order the verdicts arrive in, the tags are in paste order.
    expect(state.tags.map((t) => t.id)).toEqual(['t0', 't500', 't999']);
    expect(state.pending).toHaveLength(997);
    expect(state.pendingOrder).toHaveLength(1000);
    // Once nothing is pending the order is forgotten: later tags are appended as usual.
    const done = reducer(state, { type: 'CANCEL_PENDING', id: 'all' }, cfg).state;
    expect(done.pending).toEqual([]);
    expect(done.pendingOrder).toBeUndefined();
  });

  it('keeps a synchronous verdict for an edit synchronous', () => {
    const cfg = withValidate((tag) => (tag.label === 'bad' ? 'no' : true));
    const edited = reducer(
      { ...stateWith(['a']), editing: { id: 'a', text: 'bad' } },
      { type: 'EDIT_COMMIT', refocus: false },
      cfg,
    );
    expect(edited.state.tags[0]?.label).toBe('a');
    expect(edited.state.error).not.toBeNull();
    expect(edited.state.pendingEdits).toBeUndefined();
    const saved = reducer(
      { ...stateWith(['a']), editing: { id: 'a', text: 'good' } },
      { type: 'EDIT_COMMIT', refocus: false },
      cfg,
    );
    expect(saved.state.tags[0]?.label).toBe('good');
  });

  it('is a plain pass-through for synchronous validators', () => {
    const cfg = withValidate((tag) => (tag.label === 'bad' ? 'no' : true));
    const ok = reducer(stateWith([]), add('good'), cfg);
    expect(ok.state.tags).toHaveLength(1);
    expect(ok.state.pending).toBeUndefined();
    const bad = reducer(stateWith([]), add('bad'), cfg);
    expect(ofType(bad.effects, 'reject')[0]?.reason).toBe('invalid');
  });
});

describe('editing a tag with an asynchronous validator', () => {
  const editCfg = withValidate(() => never(), { editable: true });
  const editing = (text: string, tags = ['a', 'b']): TagsState => ({
    ...stateWith(tags),
    editing: { id: 'a', text },
  });
  const commit = (state: TagsState, refocus = false) =>
    reducer(state, { type: 'EDIT_COMMIT', refocus }, editCfg);

  it('keeps the old label, closes the editor and starts one check for the new text', () => {
    const out = commit(editing(' c '), true);
    expect(out.state.tags.map((t) => t.label)).toEqual(['a', 'b']);
    expect(out.state.editing).toBeNull();
    expect(out.state.pendingEdits).toEqual([{ id: 'a', text: ' c ' }]);
    expect(out.effects.map((e) => e.type)).toEqual(['validate', 'announce', 'focus']);
    const [check] = ofType(out.effects, 'validate');
    expect(check?.tag).toEqual({ id: 'edit:a', label: 'c' });
    expect(ofType(out.effects, 'announce')[0]?.ref).toEqual({
      key: 'validating',
      params: { label: 'c' },
    });
    expect(ofType(out.effects, 'focus')[0]?.target).toEqual({ chip: 'a' });
    expect(ofType(commit(editing('c')).effects, 'focus')).toHaveLength(0);
    expect(ofType(out.effects, 'change')).toHaveLength(0);
  });

  it('applies the edit when the verdict is true, with the events of a plain edit', () => {
    const started = commit(editing('c')).state;
    const out = reducer(started, { type: 'VALIDATED', id: 'edit:a', verdict: true }, editCfg);
    expect(out.state.tags.map((t) => [t.id, t.label])).toEqual([
      ['c', 'c'],
      ['b', 'b'],
    ]);
    expect(out.state.pendingEdits).toEqual([]);
    expect(out.state.editing).toBeNull();
    expect(ofType(out.effects, 'edit')[0]).toMatchObject({
      previous: { label: 'a' },
      next: { label: 'c' },
    });
    expect(ofType(out.effects, 'change')[0]?.detail.reason).toBe('edit');
  });

  it('keeps the old label and reports the reason when the verdict is a message', () => {
    const started = commit(editing('c')).state;
    const out = reducer(started, { type: 'VALIDATED', id: 'edit:a', verdict: 'taken' }, editCfg);
    expect(out.state.tags.map((t) => t.label)).toEqual(['a', 'b']);
    expect(out.state.pendingEdits).toEqual([]);
    expect(out.state.error).toEqual({
      key: 'editRejected',
      params: { label: 'c', reason: 'taken' },
    });
    expect(out.effects).toEqual([
      { type: 'reject', raw: 'c', reason: 'invalid', count: 1 },
      { type: 'announce', ref: out.state.error },
    ]);
  });

  it('rejects the edit as a duplicate when the same tag was added in the meantime', () => {
    const started = commit(editing('c')).state;
    const raced: TagsState = { ...started, tags: [...started.tags, { id: 'c', label: 'c' }] };
    const out = reducer(raced, { type: 'VALIDATED', id: 'edit:a', verdict: true }, editCfg);
    expect(out.state.tags.map((t) => t.label)).toEqual(['a', 'b', 'c']);
    expect(out.state.editing).toBeNull();
    expect(ofType(out.effects, 'reject')[0]?.reason).toBe('duplicate');
  });

  it('does not touch the editor of another tag when the verdict arrives', () => {
    const started = commit(editing('c')).state;
    const other: TagsState = { ...started, editing: { id: 'b', text: 'bb' } };
    const out = reducer(other, { type: 'VALIDATED', id: 'edit:a', verdict: true }, editCfg);
    expect(out.state.tags.map((t) => t.label)).toEqual(['c', 'b']);
    expect(out.state.editing).toEqual({ id: 'b', text: 'bb' });
  });

  it('replaces the running check when the same tag is edited again', () => {
    const first = commit(editing('c')).state;
    const again = reducer(first, { type: 'EDIT_START', id: 'a' }, editCfg);
    expect(again.state.pendingEdits).toEqual([]);
    expect(ofType(again.effects, 'cancelValidate')).toEqual([
      { type: 'cancelValidate', id: 'edit:a' },
    ]);
    const second = commit({ ...first, editing: { id: 'a', text: 'd' } });
    expect(second.state.pendingEdits).toEqual([{ id: 'a', text: 'd' }]);
    expect(second.effects.map((e) => e.type)).toEqual(['cancelValidate', 'validate', 'announce']);
  });

  it('cancels the check when the tag is removed, and with clear and reset', () => {
    const started = commit(editing('c')).state;
    const removed = reducer(started, { type: 'REMOVE', id: 'a', source: 'button' }, editCfg);
    expect(removed.state.pendingEdits).toEqual([]);
    expect(ofType(removed.effects, 'cancelValidate')).toHaveLength(1);
    const kept = reducer(started, { type: 'REMOVE', id: 'b', source: 'button' }, editCfg);
    expect(kept.state.pendingEdits).toHaveLength(1);
    expect(ofType(kept.effects, 'cancelValidate')).toHaveLength(0);
    for (const action of [{ type: 'CLEAR' }, { type: 'RESET', tags: started.tags }] as Action[]) {
      const out = reducer(started, action, editCfg);
      expect(out.state.pendingEdits).toEqual([]);
      expect(ofType(out.effects, 'cancelValidate')[0]).toEqual({
        type: 'cancelValidate',
        id: 'edit:a',
      });
    }
  });

  it('ignores a verdict for an edit that is no longer pending', () => {
    const state = stateWith(['a']);
    const out = reducer(state, { type: 'VALIDATED', id: 'edit:a', verdict: true }, editCfg);
    expect(out.state).toBe(state);
    expect(out.effects).toEqual([]);
  });
});
