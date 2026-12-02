import { describe, expect, it } from 'vitest';
import type { PendingRun } from '../../src/core/pipeline';
import { DEFAULTS } from '../../src/core/config';
import { makeConfig, ofType, run, stateWith } from './helpers';

const labels = (s: { tags: { label: string }[] }) => s.tags.map((t) => t.label);
const pipelineWith = (over: Partial<ReturnType<typeof makeConfig>['pipeline']>) =>
  makeConfig({ pipeline: { ...makeConfig().pipeline, ...over } });
const many = (n: number, text: string) => Array.from({ length: n }, () => text);

describe('reject effects', () => {
  const paste = (texts: string[]) =>
    run(stateWith(['x']), [{ type: 'COMMIT_MANY', texts, source: 'paste' }]).effects;

  it('reports each rejection with a duplicate effect up to the cap', () => {
    const effects = paste(['X', 'new']);
    expect(effects.filter((e) => e.type === 'reject' || e.type === 'duplicate')).toEqual([
      { type: 'reject', raw: 'X', reason: 'duplicate', count: 1 },
      {
        type: 'duplicate',
        tag: { id: 'X', label: 'X' },
        existing: { id: 'x', label: 'x' },
      },
    ]);
  });

  it('reports exactly maxRejectEvents rejections without an aggregate', () => {
    const rejects = ofType(paste(many(DEFAULTS.maxRejectEvents, 'x')), 'reject');
    expect(rejects).toHaveLength(DEFAULTS.maxRejectEvents);
    expect(rejects.every((r) => r.raw === 'x' && r.count === 1)).toBe(true);
  });

  it('aggregates every rejection beyond the cap into one effect per reason', () => {
    const effects = paste([...many(DEFAULTS.maxRejectEvents, 'x'), 'x', 'x', '', '', '']);
    const rejects = ofType(effects, 'reject');
    expect(rejects).toHaveLength(DEFAULTS.maxRejectEvents + 2);
    expect(rejects.slice(-2)).toEqual([
      { type: 'reject', raw: '', reason: 'duplicate', count: 2 },
      { type: 'reject', raw: '', reason: 'empty', count: 3 },
    ]);
    expect(ofType(effects, 'duplicate')).toHaveLength(DEFAULTS.maxRejectEvents);
  });

  it('a single rejection beyond the cap becomes an aggregate with count 1', () => {
    const rejects = ofType(paste(many(DEFAULTS.maxRejectEvents + 1, 'x')), 'reject');
    expect(rejects.at(-1)).toEqual({ type: 'reject', raw: '', reason: 'duplicate', count: 1 });
  });

  it('puts rejects before add, change and announce', () => {
    const types = paste(['x', 'new']).map((e) => e.type);
    expect(types.indexOf('reject')).toBeLessThan(types.indexOf('add'));
    expect(types.indexOf('add')).toBeLessThan(types.indexOf('change'));
    expect(types.indexOf('change')).toBeLessThan(types.indexOf('announce'));
  });
});

describe('maxPasteItems overflow', () => {
  const cfg = makeConfig({ maxPasteItems: 2 });

  it('rejects the pieces beyond the cap as max with their labels', () => {
    const { state, effects } = run(
      stateWith([]),
      [{ type: 'COMMIT_MANY', texts: ['a', 'b', 'c', { id: 'd1', label: 'd' }], source: 'paste' }],
      cfg,
    );
    expect(labels(state)).toEqual(['a', 'b']);
    expect(ofType(effects, 'reject')).toEqual([
      { type: 'reject', raw: 'c', reason: 'max', count: 1 },
      { type: 'reject', raw: 'd', reason: 'max', count: 1 },
    ]);
  });

  it('counts overflow and rejected pieces as skipped in the bulk announcement', () => {
    const { effects } = run(
      stateWith(['a']),
      [{ type: 'COMMIT_MANY', texts: ['a', 'b', 'c', 'd'], source: 'paste' }],
      cfg,
    );
    expect(ofType(effects, 'announce')).toEqual([
      { type: 'announce', ref: { key: 'tagsAddedBulk', params: { added: 1, skipped: 3 } } },
    ]);
  });

  it('keeps pieces up to the cap when the cap equals the piece count', () => {
    const { state } = run(
      stateWith([]),
      [{ type: 'COMMIT_MANY', texts: ['a', 'b'], source: 'paste' }],
      cfg,
    );
    expect(labels(state)).toEqual(['a', 'b']);
  });
});

describe('change effect', () => {
  it('uses reason add for one piece and lists added tags', () => {
    const { effects } = run(stateWith(['a'], { draft: 'b' }), [{ type: 'COMMIT_DRAFT' }]);
    expect(ofType(effects, 'change')).toEqual([
      {
        type: 'change',
        tags: [
          { id: 'a', label: 'a' },
          { id: 'b', label: 'b', created: true },
        ],
        detail: { reason: 'add', added: [{ id: 'b', label: 'b', created: true }], removed: [] },
      },
    ]);
  });

  it('uses reason paste for several pieces and for a single pasted piece', () => {
    const several = run(stateWith([]), [{ type: 'COMMIT_MANY', texts: ['a', 'b'], source: 'api' }]);
    expect(ofType(several.effects, 'change')[0]?.detail.reason).toBe('paste');
    const single = run(stateWith([]), [{ type: 'COMMIT_MANY', texts: ['a'], source: 'paste' }]);
    expect(ofType(single.effects, 'change')[0]?.detail.reason).toBe('paste');
  });

  it('emits no change, add or announce for a fully rejected bulk paste', () => {
    const { effects } = run(stateWith(['a']), [
      { type: 'COMMIT_MANY', texts: ['a', 'A'], source: 'paste' },
    ]);
    expect(ofType(effects, 'change')).toEqual([]);
    expect(ofType(effects, 'add')).toEqual([]);
    expect(ofType(effects, 'announce')).toEqual([]);
  });

  it('marks tags committed from text or the api as created', () => {
    const typed = run(stateWith([], { draft: 'a' }), [{ type: 'COMMIT_DRAFT' }]);
    expect(typed.state.tags[0]?.created).toBe(true);
    const api = run(stateWith([]), [
      { type: 'COMMIT_MANY', texts: [{ id: 'k', label: 'k' }], source: 'api' },
    ]);
    expect(api.state.tags[0]?.created).toBe(true);
  });
});

describe('replace-last', () => {
  const cfg = {
    ...pipelineWith({ maxTags: 2 }),
    maxTagsBehavior: 'replace-last' as const,
  };

  it('swaps the last tag and reports the removal between add and change', () => {
    const { state, effects } = run(
      stateWith(['a', 'b'], { draft: 'c' }),
      [{ type: 'COMMIT_DRAFT' }],
      cfg,
    );
    expect(labels(state)).toEqual(['a', 'c']);
    expect(effects.map((e) => e.type)).toEqual([
      'add',
      'remove',
      'change',
      'announce',
      'announce',
      'inputChange',
    ]);
    expect(ofType(effects, 'remove')).toEqual([
      { type: 'remove', tag: { id: 'b', label: 'b' }, source: 'api' },
    ]);
    expect(ofType(effects, 'change')[0]?.detail).toEqual({
      reason: 'add',
      added: [{ id: 'c', label: 'c', created: true }],
      removed: [{ id: 'b', label: 'b' }],
    });
  });

  it('keeps the old last tag when the replacement is rejected', () => {
    const { state, effects } = run(
      stateWith(['a', 'b'], { draft: 'A' }),
      [{ type: 'COMMIT_DRAFT' }],
      cfg,
    );
    expect(labels(state)).toEqual(['a', 'b']);
    expect(ofType(effects, 'remove')).toEqual([]);
    expect(ofType(effects, 'change')).toEqual([]);
    expect(state.draft).toBe('A');
  });

  it('allows the replacement to carry the key of the tag it replaces', () => {
    const { state } = run(stateWith(['a', 'b'], { draft: 'B' }), [{ type: 'COMMIT_DRAFT' }], cfg);
    expect(labels(state)).toEqual(['a', 'B']);
  });

  it('does not replace for a multi piece commit', () => {
    const { state, effects } = run(
      stateWith(['a', 'b']),
      [{ type: 'COMMIT_MANY', texts: ['c', 'd'], source: 'paste' }],
      cfg,
    );
    expect(labels(state)).toEqual(['a', 'b']);
    expect(ofType(effects, 'reject').map((r) => r.reason)).toEqual(['max', 'max']);
  });

  it('does not replace below the limit', () => {
    const { state } = run(stateWith(['a'], { draft: 'c' }), [{ type: 'COMMIT_DRAFT' }], cfg);
    expect(labels(state)).toEqual(['a', 'c']);
  });

  it('blocks instead when the limit is zero', () => {
    const zero = { ...pipelineWith({ maxTags: 0 }), maxTagsBehavior: 'replace-last' as const };
    const { state, effects } = run(stateWith([], { draft: 'c' }), [{ type: 'COMMIT_DRAFT' }], zero);
    expect(state.tags).toEqual([]);
    expect(ofType(effects, 'reject')[0]?.reason).toBe('max');
  });

  it('block mode rejects with max and keeps the draft', () => {
    const block = pipelineWith({ maxTags: 1 });
    const { state, effects } = run(
      stateWith(['a'], { draft: 'b' }),
      [{ type: 'COMMIT_DRAFT' }],
      block,
    );
    expect(labels(state)).toEqual(['a']);
    expect(state.draft).toBe('b');
    expect(state.error).toEqual({ key: 'maxReached', params: { max: 1 } });
    expect(ofType(effects, 'announce').at(-1)?.ref).toEqual({
      key: 'maxReached',
      params: { max: 1 },
    });
  });
});

describe('announcements', () => {
  it('announces a single add with the label and the new tag count', () => {
    const { effects } = run(stateWith(['a'], { draft: 'b' }), [{ type: 'COMMIT_DRAFT' }]);
    expect(ofType(effects, 'announce')).toEqual([
      { type: 'announce', ref: { key: 'tagAdded', params: { label: 'b', count: 2 } } },
    ]);
  });

  it('announces a bulk add with added and skipped counts', () => {
    const { effects } = run(stateWith(['a']), [
      { type: 'COMMIT_MANY', texts: ['a', 'b', 'c'], source: 'paste' },
    ]);
    expect(ofType(effects, 'announce')).toEqual([
      { type: 'announce', ref: { key: 'tagsAddedBulk', params: { added: 2, skipped: 1 } } },
    ]);
  });

  it('announces a bulk add of a single accepted piece as bulk', () => {
    const { effects } = run(stateWith([]), [
      { type: 'COMMIT_MANY', texts: ['a'], source: 'paste' },
    ]);
    expect(ofType(effects, 'announce')[0]?.ref).toEqual({
      key: 'tagsAddedBulk',
      params: { added: 1, skipped: 0 },
    });
  });

  it('announces the rejection message of a single failed commit', () => {
    const { effects } = run(stateWith(['a'], { draft: 'A' }), [{ type: 'COMMIT_DRAFT' }]);
    expect(ofType(effects, 'announce')).toEqual([
      { type: 'announce', ref: { key: 'duplicate', params: { label: 'A' } } },
    ]);
  });

  it('stays silent for a rejection without a message', () => {
    const { effects } = run(stateWith(['a']), [
      { type: 'COMMIT_MANY', texts: ['  '], source: 'api' },
    ]);
    expect(ofType(effects, 'announce')).toEqual([]);
  });

  it('does not announce the failure of a bulk commit', () => {
    const { effects } = run(stateWith(['a']), [
      { type: 'COMMIT_MANY', texts: ['a', 'A'], source: 'api' },
    ]);
    expect(ofType(effects, 'announce')).toEqual([]);
  });

  it('announces maxReached after the add announcement when the last slot fills', () => {
    const { effects } = run(
      stateWith(['a'], { draft: 'b' }),
      [{ type: 'COMMIT_DRAFT' }],
      pipelineWith({ maxTags: 2 }),
    );
    expect(ofType(effects, 'announce').map((a) => a.ref.key)).toEqual(['tagAdded', 'maxReached']);
    expect(ofType(effects, 'announce')[1]?.ref.params).toEqual({ max: 2 });
  });

  it('does not announce maxReached while room is left', () => {
    const { effects } = run(
      stateWith([], { draft: 'b' }),
      [{ type: 'COMMIT_DRAFT' }],
      pipelineWith({ maxTags: 2 }),
    );
    expect(ofType(effects, 'announce').map((a) => a.ref.key)).toEqual(['tagAdded']);
  });
});

describe('resulting state of a commit', () => {
  it('resets popup, highlight, selection and pending delete', () => {
    const { state } = run(
      stateWith(['a'], {
        draft: 'b',
        open: true,
        activeIndex: 3,
        selection: ['a'],
        pendingDelete: 'a',
      }),
      [{ type: 'COMMIT_DRAFT' }],
    );
    expect(state).toMatchObject({
      draft: '',
      open: false,
      activeIndex: null,
      selection: [],
      pendingDelete: null,
      error: null,
      flashId: null,
    });
  });

  it('keeps a rejected single draft with its error, clears the error on the next success', () => {
    const rejected = run(stateWith(['a'], { draft: 'A' }), [{ type: 'COMMIT_DRAFT' }]);
    expect(rejected.state.draft).toBe('A');
    expect(rejected.state.error?.key).toBe('duplicate');
    expect(rejected.state.flashId).toBe('a');
    const fixed = run({ ...rejected.state, draft: 'b' }, [{ type: 'COMMIT_DRAFT' }]);
    expect(fixed.state.error).toBeNull();
    expect(fixed.state.flashId).toBeNull();
  });

  it('keeps the draft for too short text and reports a length reason', () => {
    const cfg = pipelineWith({ minLength: 3 });
    const { state, effects } = run(stateWith([], { draft: 'ab' }), [{ type: 'COMMIT_DRAFT' }], cfg);
    expect(state.draft).toBe('ab');
    expect(state.error).toEqual({ key: 'tooShort', params: { min: 3 } });
    expect(ofType(effects, 'reject')).toEqual([
      { type: 'reject', raw: 'ab', reason: 'length', count: 1 },
    ]);
  });

  it('drops an empty piece without error and uses the option draft', () => {
    const { state } = run(stateWith([], { draft: 'keep' }), [
      { type: 'COMMIT_MANY', texts: [' '], source: 'api' },
    ]);
    expect(state.draft).toBe('keep');
    expect(state.error).toBeNull();
  });

  it('clears the draft of a bulk paste even when pieces fail, and flashes the first duplicate', () => {
    const { state } = run(stateWith(['a', 'b'], { draft: 'z' }), [
      { type: 'COMMIT_MANY', texts: ['B', 'A', 'c'], source: 'paste' },
    ]);
    expect(state.draft).toBe('');
    expect(state.error).toBeNull();
    expect(state.flashId).toBe('b');
    expect(labels(state)).toEqual(['a', 'b', 'c']);
  });

  it('ignores an invalid piece in a bulk commit and still adds the rest', () => {
    const cfg = pipelineWith({ validate: (tag) => (tag.label === 'bad' ? 'nope' : true) });
    const { state, effects } = run(
      stateWith([]),
      [{ type: 'COMMIT_MANY', texts: ['bad', 'good'], source: 'paste' }],
      cfg,
    );
    expect(labels(state)).toEqual(['good']);
    expect(ofType(effects, 'reject')).toEqual([
      { type: 'reject', raw: 'bad', reason: 'invalid', count: 1 },
    ]);
  });
});

describe('typed delimiters', () => {
  it('keeps the rejected piece plus the remainder in the draft for a single piece', () => {
    const { state } = run(stateWith(['a']), [{ type: 'INPUT', text: 'A,b' }]);
    expect(state.draft).toBe('Ab');
    expect(state.error?.key).toBe('duplicate');
  });

  it('uses the remainder as draft when several pieces were committed', () => {
    const { state } = run(stateWith(['a']), [{ type: 'INPUT', text: 'A,c,d' }]);
    expect(labels(state)).toEqual(['a', 'c']);
    expect(state.draft).toBe('d');
    expect(state.error).toBeNull();
  });

  it('commits one piece with the typed source and keeps the remainder', () => {
    const { state, effects } = run(stateWith([]), [{ type: 'INPUT', text: 'a,b' }]);
    expect(labels(state)).toEqual(['a']);
    expect(state.draft).toBe('b');
    expect(ofType(effects, 'add')[0]?.source).toBe('typed');
    expect(ofType(effects, 'change')[0]?.detail.reason).toBe('add');
  });
});

describe('asynchronous validation start', () => {
  it('emits validate and validating announcements and records the pending tag', () => {
    const pending: PendingRun = { promise: new Promise(() => undefined), abort: () => undefined };
    const cfg = pipelineWith({ validate: () => ({ pending }) });
    const { state, effects } = run(
      stateWith(['a'], { draft: 'b' }),
      [{ type: 'COMMIT_DRAFT' }],
      cfg,
    );
    expect(labels(state)).toEqual(['a']);
    expect(state.pending).toEqual([{ id: 'b', label: 'b', created: true }]);
    expect(effects.filter((e) => e.type === 'validate' || e.type === 'announce')).toEqual([
      { type: 'validate', tag: { id: 'b', label: 'b', created: true }, raw: 'b', run: pending },
      { type: 'announce', ref: { key: 'validating', params: { label: 'b' } } },
    ]);
  });

  it('appends to tags that are already pending', () => {
    const pending: PendingRun = { promise: new Promise(() => undefined), abort: () => undefined };
    const cfg = pipelineWith({ validate: () => ({ pending }) });
    const first = { id: 'p', label: 'p' };
    const { state } = run(
      stateWith([], { draft: 'b', pending: [first] }),
      [{ type: 'COMMIT_DRAFT' }],
      cfg,
    );
    expect(state.pending?.map((t) => t.id)).toEqual(['p', 'b']);
  });

  it('treats pending tags as duplicates and as used slots', () => {
    const reserved = { id: 'p', label: 'p' };
    const dup = run(stateWith([], { draft: 'P', pending: [reserved] }), [{ type: 'COMMIT_DRAFT' }]);
    expect(ofType(dup.effects, 'reject')[0]?.reason).toBe('duplicate');
    const full = run(
      stateWith([], { draft: 'q', pending: [reserved] }),
      [{ type: 'COMMIT_DRAFT' }],
      pipelineWith({ maxTags: 1 }),
    );
    expect(ofType(full.effects, 'reject')[0]?.reason).toBe('max');
  });

  it('does not add a pending field when nothing is pending', () => {
    const { state } = run(stateWith([], { draft: 'b' }), [{ type: 'COMMIT_DRAFT' }]);
    expect(state).not.toHaveProperty('pending');
  });
});

describe('removal details', () => {
  it('removes several tags as one change with a cleared announcement and the focus target', () => {
    const { state, effects } = run(stateWith(['a', 'b', 'c'], { selection: ['a', 'b'] }), [
      { type: 'REMOVE_SELECTED' },
    ]);
    expect(labels(state)).toEqual(['c']);
    expect(effects).toEqual([
      { type: 'remove', tag: { id: 'a', label: 'a' }, source: 'backspace' },
      { type: 'remove', tag: { id: 'b', label: 'b' }, source: 'backspace' },
      {
        type: 'change',
        tags: [{ id: 'c', label: 'c' }],
        detail: {
          reason: 'remove',
          removed: [
            { id: 'a', label: 'a' },
            { id: 'b', label: 'b' },
          ],
        },
      },
      { type: 'announce', ref: { key: 'cleared', params: {} } },
      { type: 'focus', target: 'input' },
    ]);
  });

  it('resets selection, pending delete and error after a removal', () => {
    const { state } = run(
      stateWith(['a', 'b'], {
        selection: ['b'],
        pendingDelete: 'b',
        error: { key: 'duplicate', params: {} },
      }),
      [{ type: 'REMOVE', id: 'a', source: 'delete' }],
    );
    expect(state).toMatchObject({ selection: [], pendingDelete: null, error: null });
  });

  it('keeps an edit of another chip and cancels the edit of the removed chip', () => {
    const other = run(stateWith(['a', 'b'], { editing: { id: 'b', text: 'q' } }), [
      { type: 'REMOVE', id: 'a', source: 'button' },
    ]);
    expect(other.state.editing).toEqual({ id: 'b', text: 'q' });
    const same = run(stateWith(['a', 'b'], { editing: { id: 'a', text: 'q' } }), [
      { type: 'REMOVE', id: 'a', source: 'button' },
    ]);
    expect(same.state.editing).toBeNull();
  });

  it('only removes enabled tags among the requested ones', () => {
    const start = stateWith(['a', 'b'], { selection: ['a', 'b'] });
    start.tags = [{ id: 'a', label: 'a', disabled: true }, ...start.tags.slice(1)];
    const { state, effects } = run(start, [{ type: 'REMOVE_SELECTED' }]);
    expect(state.tags.map((t) => t.id)).toEqual(['a']);
    expect(ofType(effects, 'remove').map((e) => e.tag.id)).toEqual(['b']);
    expect(ofType(effects, 'announce')[0]?.ref).toEqual({
      key: 'tagRemoved',
      params: { label: 'b', count: 1 },
    });
  });

  it('leaves the state untouched when only disabled tags are requested', () => {
    const start = stateWith(['a'], { selection: ['a'] });
    start.tags = [{ id: 'a', label: 'a', disabled: true }];
    const out = run(start, [{ type: 'REMOVE_SELECTED' }]);
    expect(out.state).toBe(start);
    expect(out.effects).toEqual([]);
  });
});

describe('focus after removal', () => {
  it.each([
    ['a', { chip: 'b' }],
    ['b', { chip: 'c' }],
    ['c', { chip: 'b' }],
  ])('removing %s focuses %j', (id, target) => {
    const { state, effects } = run(stateWith(['a', 'b', 'c']), [
      { type: 'REMOVE', id, source: 'delete' },
    ]);
    expect(ofType(effects, 'focus')).toEqual([{ type: 'focus', target }]);
    expect(state.focus).toEqual({ zone: 'chip', id: target.chip });
  });

  it('focuses the input after removing the only chip', () => {
    const { state } = run(stateWith(['a']), [{ type: 'REMOVE', id: 'a', source: 'delete' }]);
    expect(state.focus).toEqual({ zone: 'input' });
  });
});
