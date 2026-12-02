import { describe, expect, it, vi } from 'vitest';
import type { Validate } from '../../src/core/pipeline';
import { reduce } from '../../src/core/reducer';
import type { Action, ReducerConfig } from '../../src/core/state';
import { withAsyncValidate, wrapValidate } from '../../src/core/validate-async';
import { makeConfig, ofType, stateWith } from './helpers';

const reducer = withAsyncValidate(reduce);
const never = (): Promise<true> => new Promise<true>(() => undefined);

function withValidate(validate: Validate, over: Partial<ReducerConfig> = {}): ReducerConfig {
  const base = makeConfig(over);
  return { ...base, pipeline: { ...base.pipeline, validate } };
}

describe('accepting a verdict', () => {
  it('adds the pending tag with the source typed when it was created from text', () => {
    const cfg = withValidate(() => never());
    const pending = reducer(
      stateWith([]),
      { type: 'COMMIT_MANY', texts: ['a'], source: 'typed' },
      cfg,
    ).state;
    const out = reducer(pending, { type: 'VALIDATED', id: 'a', verdict: true }, cfg);
    expect(ofType(out.effects, 'add')[0]?.source).toBe('typed');
  });

  it('adds a pending tag that is not created with the source suggestion', () => {
    const cfg = withValidate(() => never());
    const tag = { id: 'k', label: 'Known' };
    const pending = reducer(
      stateWith([]),
      { type: 'COMMIT_MANY', texts: [tag], source: 'suggestion' },
      { ...cfg, pipeline: { ...cfg.pipeline, created: false } },
    ).state;
    const out = reducer(pending, { type: 'VALIDATED', id: 'k', verdict: true }, cfg);
    expect(ofType(out.effects, 'add')[0]?.source).toBe('suggestion');
  });

  it('does not ask the validator again and keeps the highlight', () => {
    const validate = vi.fn(() => never());
    const cfg = withValidate(validate);
    const pending = reducer(
      stateWith([]),
      { type: 'COMMIT_MANY', texts: ['a'], source: 'typed' },
      cfg,
    ).state;
    expect(validate).toHaveBeenCalledTimes(1);
    const out = reducer(
      { ...pending, activeIndex: 3, open: true },
      { type: 'VALIDATED', id: 'a', verdict: true },
      cfg,
    );
    expect(validate).toHaveBeenCalledTimes(1);
    expect(out.state).toMatchObject({ activeIndex: 3, open: true });
  });

  it('ignores a verdict when nothing is pending', () => {
    const start = stateWith(['a']);
    const out = reducer(start, { type: 'VALIDATED', id: 'a', verdict: 'no' }, makeConfig());
    expect(out.state).toBe(start);
    expect(out.effects).toEqual([]);
  });
});

describe('rejecting a verdict', () => {
  it('reports label and reason once, as reject and announce, and leaves other pending tags', () => {
    const cfg = withValidate(() => never());
    const pending = reducer(
      stateWith([]),
      { type: 'COMMIT_MANY', texts: ['a', 'b'], source: 'paste' },
      cfg,
    ).state;
    const out = reducer(pending, { type: 'VALIDATED', id: 'a', verdict: 'taken' }, cfg);
    expect(out.effects).toEqual([
      { type: 'reject', raw: 'a', reason: 'invalid', count: 1 },
      { type: 'announce', ref: { key: 'tagRejected', params: { label: 'a', reason: 'taken' } } },
      // The rejected text is put back into the empty input, which the host is told.
      { type: 'inputChange', text: 'a', reason: 'reject' },
    ]);
    expect(out.state.draft).toBe('a');
    expect(out.state.pending?.map((t) => t.id)).toEqual(['b']);
    // With text in the input nothing is put back and nothing is reported.
    const typing = reducer(
      { ...pending, draft: 'x' },
      { type: 'VALIDATED', id: 'a', verdict: 'taken' },
      cfg,
    );
    expect(typing.state.draft).toBe('x');
    expect(ofType(typing.effects, 'inputChange')).toEqual([]);
  });
});

describe('cancelling', () => {
  it('does nothing when nothing matches', () => {
    const start = stateWith(['a']);
    const out = reducer(start, { type: 'CANCEL_PENDING', id: 'all' }, makeConfig());
    expect(out.state).toBe(start);
    expect(out.effects).toEqual([]);
  });

  it('puts cancel effects before the effects of CLEAR and RESET', () => {
    const cfg = withValidate(() => never());
    const pending = reducer(
      stateWith(['x']),
      { type: 'COMMIT_MANY', texts: ['a'], source: 'typed' },
      cfg,
    ).state;
    for (const action of [{ type: 'CLEAR' }, { type: 'RESET', tags: [] }] as Action[]) {
      const types = reducer(pending, action, cfg).effects.map((e) => e.type);
      expect(types[0]).toBe('cancelValidate');
      expect(types).toContain('change');
    }
  });
});

describe('wrapValidate details', () => {
  it('gives the validator the tag, the tags so far and a fresh open signal each time', () => {
    const seen: { label: string; tags: number; signal: AbortSignal }[] = [];
    const validate: Validate = (tag, ctx) => {
      seen.push({ label: tag.label, tags: ctx.tags.length, signal: ctx.signal });
      return true;
    };
    const wrapped = wrapValidate(validate);
    const outer = new AbortController().signal;
    void wrapped?.({ id: 'a', label: 'a' }, { tags: [{ id: 'x', label: 'x' }], signal: outer });
    void wrapped?.({ id: 'b', label: 'b' }, { tags: [], signal: outer });
    expect(seen.map((s) => [s.label, s.tags])).toEqual([
      ['a', 1],
      ['b', 0],
    ]);
    expect(seen[0]?.signal).not.toBe(seen[1]?.signal);
    expect(seen.every((s) => !s.signal.aborted)).toBe(true);
  });

  it('treats any thenable as asynchronous and resolves it to a verdict', async () => {
    const thenable = {
      then: (resolve: (v: true) => void) => {
        resolve(true);
      },
    };
    const wrapped = wrapValidate(() => thenable as unknown as Promise<true>);
    const verdict = wrapped?.(
      { id: 'a', label: 'a' },
      { tags: [], signal: new AbortController().signal },
    );
    expect(verdict).toHaveProperty('pending');
    await expect(
      (verdict as { pending: { promise: Promise<true | string> } }).pending.promise,
    ).resolves.toBe(true);
  });

  it('keeps a string verdict and a null-like return synchronous', () => {
    const ctx = { tags: [], signal: new AbortController().signal };
    expect(wrapValidate(() => 'no')?.({ id: 'a', label: 'a' }, ctx)).toBe('no');
    expect(wrapValidate(() => true)?.({ id: 'a', label: 'a' }, ctx)).toBe(true);
  });
});
