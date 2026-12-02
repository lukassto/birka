import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { withHistory } from '../../src/core/history';
import { reduce } from '../../src/core/reducer';
import { withReorder } from '../../src/core/reorder';
import type { Action, Effect, ReducerConfig, TagsState } from '../../src/core/state';
import type { StateOverrides, StateReducer } from '../../src/core/state-reducer';
import { withStateReducer } from '../../src/core/state-reducer';
import { makeConfig, ofType, stateWith } from './helpers';

const reducer = withStateReducer(withHistory(withReorder(reduce)));
const labels = (state: TagsState): string[] => state.tags.map((t) => t.label);
const keys = (effects: Effect[]): string[] => ofType(effects, 'announce').map((e) => e.ref.key);

function step(
  stateReducer: StateReducer,
  state: TagsState,
  action: Action,
  over: Partial<ReducerConfig> = {},
  suggestions: string[] = [],
) {
  return reducer(state, action, makeConfig({ stateReducer, ...over }, suggestions));
}

const typed = (draft: string, tags: string[] = ['a']): TagsState =>
  stateWith(tags, { draft, focus: { zone: 'input' } });

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('withStateReducer: the default path', () => {
  it('does nothing without a reducer in the config', () => {
    const cfg = makeConfig();
    const state = typed('b');
    expect(reducer(state, { type: 'COMMIT_DRAFT' }, cfg)).toEqual(
      reduce(state, { type: 'COMMIT_DRAFT' }, cfg),
    );
  });

  it('returns the very result of the inner reducer when the changes come back as they are', () => {
    const state = typed('b');
    const cfg = makeConfig({ stateReducer: (_s, _a, changes) => changes });
    const inner = reduce(state, { type: 'COMMIT_DRAFT' }, cfg);
    const out = reducer(state, { type: 'COMMIT_DRAFT' }, cfg);
    expect(out).toEqual(inner);
    expect(labels(out.state)).toEqual(['a', 'b']);
  });

  it('keeps the default for every field that is left out', () => {
    const out = step(() => ({}), typed('b'), { type: 'COMMIT_DRAFT' });
    expect(labels(out.state)).toEqual(['a', 'b']);
    expect(ofType(out.effects, 'change')).toHaveLength(1);
  });

  it('is called once per action with the state before, the action and the proposed changes', () => {
    const spy = vi.fn<StateReducer>((_s, _a, changes) => changes);
    step(spy, typed('b'), { type: 'COMMIT_DRAFT' });
    expect(spy).toHaveBeenCalledTimes(1);
    const [state, action, changes] = spy.mock.calls[0]!;
    expect(state).toMatchObject({ draft: 'b', open: false, activeIndex: null, error: null });
    expect(state.tags.map((t) => t.label)).toEqual(['a']);
    expect(action).toEqual({ type: 'COMMIT_DRAFT' });
    expect(changes.tags.map((t) => t.label)).toEqual(['a', 'b']);
    expect(changes.draft).toBe('');
  });

  it('sees actions that change nothing, and actions of other features', () => {
    const seen: string[] = [];
    const spy: StateReducer = (_s, action, changes) => {
      seen.push(action.type);
      return changes;
    };
    const cfg = { historyLimit: 10, reorderable: true };
    step(spy, typed(''), { type: 'COMPOSE_START' }, cfg);
    step(spy, typed(''), { type: 'UNDO' }, cfg);
    step(spy, typed('', ['a', 'b']), { type: 'MOVE_TAG', id: 'a', to: 'last' }, cfg);
    expect(seen).toEqual(['COMPOSE_START', 'UNDO', 'MOVE_TAG']);
  });
});

describe('withStateReducer: tags', () => {
  it('vetoes a commit: same tags, no add, no change, no announcement of an addition', () => {
    const before = typed('b');
    const out = step((state, _a, changes) => ({ ...changes, tags: state.tags }), before, {
      type: 'COMMIT_DRAFT',
    });
    expect(out.state.tags).toBe(before.tags);
    expect(ofType(out.effects, 'add')).toEqual([]);
    expect(ofType(out.effects, 'change')).toEqual([]);
    expect(keys(out.effects)).toEqual([]);
    // The draft is a separate field: it was cleared by the default change.
    expect(out.state.draft).toBe('');
    expect(ofType(out.effects, 'inputChange')).toHaveLength(1);
  });

  it('a veto that also keeps the draft and sets a message announces only that message', () => {
    const out = step(
      (state, _a, changes) =>
        changes.tags.length > state.tags.length
          ? { ...changes, tags: state.tags, draft: state.draft, error: 'Not today.' }
          : changes,
      typed('b'),
      { type: 'COMMIT_DRAFT' },
    );
    expect(out.state.draft).toBe('b');
    expect(out.state.error).toEqual({ key: 'invalid', params: { reason: 'Not today.' } });
    expect(ofType(out.effects, 'inputChange')).toEqual([]);
    expect(ofType(out.effects, 'announce').map((e) => e.ref)).toEqual([out.state.error]);
  });

  it('rewrites an added tag: add, change and the announcement carry the final tag', () => {
    const upper: StateReducer = (_s, _a, changes) => ({
      ...changes,
      tags: changes.tags.map((t) => ({ ...t, label: t.label.toUpperCase() })),
    });
    const out = step(upper, typed('b', []), { type: 'COMMIT_DRAFT' });
    expect(labels(out.state)).toEqual(['B']);
    const [add] = ofType(out.effects, 'add');
    expect(add).toMatchObject({ tag: { id: 'b', label: 'B' }, source: 'typed' });
    const [change] = ofType(out.effects, 'change');
    expect(change?.tags).toBe(out.state.tags);
    expect(change?.detail).toMatchObject({ reason: 'add', added: [{ label: 'B' }], removed: [] });
    expect(ofType(out.effects, 'announce')[0]?.ref).toEqual({
      key: 'tagAdded',
      params: { label: 'B', count: 1 },
    });
  });

  it('accepts strings, gives them ids and reports them as added through the api', () => {
    const out = step((_s, _a, changes) => ({ ...changes, tags: ['x', 'y'] }), typed('', []), {
      type: 'FOCUS_INPUT',
    });
    expect(out.state.tags).toEqual([
      { id: 'x', label: 'x' },
      { id: 'y', label: 'y' },
    ]);
    expect(ofType(out.effects, 'add').map((e) => e.source)).toEqual(['api', 'api']);
    expect(ofType(out.effects, 'change')[0]?.detail.reason).toBe('add');
    expect(keys(out.effects)).toEqual(['tagsAddedBulk']);
  });

  it('reports tags it takes away on another action as removed, with a true announcement', () => {
    const drop =
      (count: number): StateReducer =>
      (_s, _a, changes) => ({
        ...changes,
        tags: changes.tags.slice(count),
      });
    const one = step(drop(1), typed('', ['a', 'b', 'c']), { type: 'FOCUS_INPUT' });
    expect(ofType(one.effects, 'remove')).toMatchObject([{ tag: { id: 'a' }, source: 'api' }]);
    expect(ofType(one.effects, 'change')[0]?.detail.reason).toBe('remove');
    expect(ofType(one.effects, 'announce')[0]?.ref).toEqual({
      key: 'tagRemoved',
      params: { label: 'a', count: 2 },
    });
    const two = step(drop(2), typed('', ['a', 'b', 'c']), { type: 'FOCUS_INPUT' });
    expect(ofType(two.effects, 'announce')[0]?.ref.params).toEqual({ label: 'a, b', count: 1 });
    const all = step(drop(3), typed('', ['a', 'b', 'c']), { type: 'FOCUS_INPUT' });
    expect(keys(all.effects)).toEqual(['cleared']);
  });

  it('a change of order alone is one change with reason edit and no announcement', () => {
    const out = step(
      (_s, _a, changes) => ({ ...changes, tags: [...changes.tags].reverse() }),
      typed('', ['a', 'b']),
      { type: 'FOCUS_INPUT' },
    );
    expect(labels(out.state)).toEqual(['b', 'a']);
    expect(ofType(out.effects, 'change')[0]?.detail).toEqual({
      reason: 'edit',
      added: [],
      removed: [],
    });
    expect(keys(out.effects)).toEqual([]);
  });

  it('vetoes a removal: the tag stays, no remove event, and focus does not move away', () => {
    const before = stateWith(['a', 'b'], { focus: { zone: 'chip', id: 'b' } });
    const out = step((state, _a, changes) => ({ ...changes, tags: state.tags }), before, {
      type: 'REMOVE',
      id: 'b',
      source: 'button',
    });
    expect(out.state.tags).toBe(before.tags);
    expect(ofType(out.effects, 'remove')).toEqual([]);
    expect(ofType(out.effects, 'change')).toEqual([]);
    expect(keys(out.effects)).toEqual([]);
  });

  it('keeps only part of a paste: events for the tags that stayed, reason paste', () => {
    const out = step(
      (_s, _a, changes) => ({ ...changes, tags: changes.tags.filter((t) => t.label !== 'y') }),
      typed('', ['a']),
      { type: 'COMMIT_MANY', texts: ['x', 'y', 'z'], source: 'paste' },
    );
    expect(labels(out.state)).toEqual(['a', 'x', 'z']);
    expect(ofType(out.effects, 'add').map((e) => [e.tag.label, e.source])).toEqual([
      ['x', 'paste'],
      ['z', 'paste'],
    ]);
    const [change] = ofType(out.effects, 'change');
    expect(change?.detail.reason).toBe('paste');
    expect(change?.detail.added?.map((t) => t.label)).toEqual(['x', 'z']);
    expect(ofType(out.effects, 'announce')[0]?.ref).toEqual({
      key: 'tagsAddedBulk',
      params: { added: 2, skipped: 0 },
    });
  });

  it('drops what pointed at a tag that the reducer took away', () => {
    const before = stateWith(['a', 'b'], {
      selection: ['a', 'b'],
      pendingDelete: 'b',
      flashId: 'b',
      editing: { id: 'b', text: 'bb' },
      focus: { zone: 'chip', id: 'b' },
    });
    const out = step(
      (_s, _a, changes) => ({ ...changes, tags: changes.tags.slice(0, 1) }),
      before,
      { type: 'COMPOSE_START' },
    );
    expect(out.state).toMatchObject({
      selection: ['a'],
      pendingDelete: null,
      flashId: null,
      editing: null,
      focus: { zone: 'input' },
    });
  });

  it('sends focus to the input when the tag that should get it is gone', () => {
    const out = step(
      (_s, _a, changes) => ({ ...changes, tags: [] }),
      stateWith(['a', 'b'], { focus: { zone: 'chip', id: 'a' } }),
      { type: 'REMOVE', id: 'a', source: 'delete' },
    );
    expect(ofType(out.effects, 'focus')).toEqual([{ type: 'focus', target: 'input' }]);
    expect(ofType(out.effects, 'remove').map((e) => [e.tag.id, e.source])).toEqual([
      ['a', 'delete'],
      ['b', 'api'],
    ]);
  });
});

describe('withStateReducer: edits, moves and undo', () => {
  const editing = stateWith(['a', 'b'], { editing: { id: 'b', text: 'c' } });

  it('rewrites an edit: onEdit gets the final tag, before the change', () => {
    const out = step(
      (_s, _a, changes) => ({
        ...changes,
        tags: changes.tags.map((t) => ({ ...t, label: t.label.toUpperCase() })),
      }),
      editing,
      { type: 'EDIT_COMMIT', refocus: true },
    );
    expect(labels(out.state)).toEqual(['A', 'C']);
    const types = out.effects.map((e) => e.type);
    expect(types.indexOf('edit')).toBeLessThan(types.indexOf('change'));
    expect(ofType(out.effects, 'edit')[0]).toMatchObject({
      previous: { label: 'b' },
      next: { label: 'C' },
    });
    expect(ofType(out.effects, 'announce')[0]?.ref).toEqual({
      key: 'editCommit',
      params: { label: 'C' },
    });
  });

  it('vetoes an edit: no edit event and no change', () => {
    const out = step((state, _a, changes) => ({ ...changes, tags: state.tags }), editing, {
      type: 'EDIT_COMMIT',
      refocus: true,
    });
    expect(labels(out.state)).toEqual(['a', 'b']);
    expect(ofType(out.effects, 'edit')).toEqual([]);
    expect(ofType(out.effects, 'change')).toEqual([]);
  });

  it('vetoes a move, and drops onReorder when the final order is another one', () => {
    const cfg = { reorderable: true };
    const move: Action = { type: 'MOVE_TAG', id: 'a', to: 'last' };
    const before = typed('', ['a', 'b', 'c']);
    const veto = step(
      (state, _a, changes) => ({ ...changes, tags: state.tags }),
      before,
      move,
      cfg,
    );
    expect(ofType(veto.effects, 'reorder')).toEqual([]);
    expect(ofType(veto.effects, 'change')).toEqual([]);
    const kept = step(
      (_s, _a, changes) => ({ ...changes, tags: changes.tags.map((t) => ({ ...t })) }),
      before,
      move,
      cfg,
    );
    expect(ofType(kept.effects, 'reorder')[0]?.tags).toBe(kept.state.tags);
    expect(ofType(kept.effects, 'change')[0]?.detail.reason).toBe('reorder');
  });

  it('records a change the reducer introduced as one undo step', () => {
    const cfg = { historyLimit: 10 };
    const out = step(
      (_s, _a, changes) => ({ ...changes, tags: ['a', 'x'] }),
      typed(''),
      {
        type: 'FOCUS_INPUT',
      },
      cfg,
    );
    expect(out.state.history?.past).toHaveLength(1);
    const undone = reducer(out.state, { type: 'UNDO' }, makeConfig(cfg));
    expect(labels(undone.state)).toEqual(['a']);
  });

  it('a vetoed change leaves no undo step, and a vetoed undo keeps the history', () => {
    const cfg = { historyLimit: 10 };
    const veto: StateReducer = (state, _a, changes) => ({ ...changes, tags: state.tags });
    const blocked = step(veto, typed('b'), { type: 'COMMIT_DRAFT' }, cfg);
    expect(blocked.state.history).toBeUndefined();
    const added = reducer(typed('b'), { type: 'COMMIT_DRAFT' }, makeConfig(cfg));
    const kept = step(veto, added.state, { type: 'UNDO' }, cfg);
    expect(labels(kept.state)).toEqual(['a', 'b']);
    expect(kept.state.history).toBe(added.state.history);
    expect(keys(kept.effects)).toEqual([]);
  });

  it('keeps the history of a default change it only rewrites', () => {
    const cfg = { historyLimit: 10 };
    const out = step(
      (_s, _a, changes) => ({ ...changes, tags: changes.tags.map((t) => ({ ...t })) }),
      typed('b'),
      { type: 'COMMIT_DRAFT' },
      cfg,
    );
    expect(out.state.history?.past.map((tags) => tags.map((t) => t.label))).toEqual([['a']]);
  });
});

describe('withStateReducer: draft, popup and highlight', () => {
  const open = stateWith([], { draft: 'a', open: true, activeIndex: 0, focus: { zone: 'input' } });
  const list = ['apple', 'avocado', 'apricot'];

  it('keeps the list open after a selection, without a close event', () => {
    const out = step(
      (state, action, changes) =>
        action.type === 'SELECT_ACTIVE'
          ? { ...changes, open: true, activeIndex: state.activeIndex }
          : changes,
      open,
      { type: 'SELECT_ACTIVE' },
      {},
      list,
    );
    expect(out.state).toMatchObject({ open: true, activeIndex: 0 });
    expect(labels(out.state)).toEqual(['apple']);
    expect(ofType(out.effects, 'openChange')).toEqual([]);
    expect(ofType(out.effects, 'highlight')).toEqual([]);
  });

  it('rewrites the draft: one onInputChange with the final text and the reason of the action', () => {
    const out = step(
      (_s, _a, changes) => ({ ...changes, draft: changes.draft.toUpperCase() }),
      typed(''),
      { type: 'INPUT', text: 'ab' },
    );
    expect(out.state.draft).toBe('AB');
    expect(ofType(out.effects, 'inputChange')).toEqual([
      { type: 'inputChange', text: 'AB', reason: 'type' },
    ]);
  });

  it('closing the list clears the highlight and reports both', () => {
    const out = step(
      (_s, _a, changes) => ({ ...changes, open: false }),
      open,
      {
        type: 'MOVE_ACTIVE',
        move: 'next',
      },
      {},
      list,
    );
    expect(out.state).toMatchObject({ open: false, activeIndex: null });
    expect(ofType(out.effects, 'openChange')).toEqual([
      { type: 'openChange', open: false, reason: 'arrow' },
    ]);
    expect(ofType(out.effects, 'highlight')).toEqual([{ type: 'highlight', option: null }]);
  });

  it('moves the highlight to an option of the list', () => {
    const cfg = makeConfig({}, list);
    const out = reducer(
      open,
      { type: 'MOVE_ACTIVE', move: 'next' },
      {
        ...cfg,
        stateReducer: (_s, _a, changes) => ({ ...changes, activeIndex: 2 }),
      },
    );
    expect(out.state.activeIndex).toBe(2);
    expect(ofType(out.effects, 'highlight')).toEqual([
      { type: 'highlight', option: cfg.options[2] },
    ]);
  });

  it('replaces an error text and its announcement, or removes both', () => {
    const dupe = typed('a');
    const custom = step(
      (_s, _a, changes) =>
        changes.error?.key === 'duplicate'
          ? { ...changes, error: `No second ${String(changes.error.params.label)}.` }
          : changes,
      dupe,
      { type: 'COMMIT_DRAFT' },
    );
    const ref = { key: 'invalid', params: { reason: 'No second a.' } };
    expect(custom.state.error).toEqual(ref);
    expect(ofType(custom.effects, 'announce').map((e) => e.ref)).toEqual([ref]);
    expect(ofType(custom.effects, 'reject')).toHaveLength(1);
    const silent = step((_s, _a, changes) => ({ ...changes, error: null }), dupe, {
      type: 'COMMIT_DRAFT',
    });
    expect(silent.state.error).toBeNull();
    expect(keys(silent.effects)).toEqual([]);
    const empty = step((_s, _a, changes) => ({ ...changes, error: '' }), dupe, {
      type: 'COMMIT_DRAFT',
    });
    expect(empty.state.error).toBeNull();
  });
});

describe('withStateReducer: hostile reducers', () => {
  const commit: Action = { type: 'COMMIT_DRAFT' };
  const hostile =
    (value: unknown): StateReducer =>
    () =>
      value as never;

  it.each([undefined, null, 0, 'tags', true, Symbol('x'), () => ({})])(
    'uses the default change when %s comes back',
    (value) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const out = step(hostile(value), typed('b'), commit);
      expect(labels(out.state)).toEqual(['a', 'b']);
      expect(ofType(out.effects, 'change')).toHaveLength(1);
      expect(warn).toHaveBeenCalledTimes(1);
    },
  );

  it('uses the default change and warns when the reducer throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const out = step(
      () => {
        throw new Error('boom');
      },
      typed('b'),
      commit,
    );
    expect(labels(out.state)).toEqual(['a', 'b']);
    expect(warn.mock.calls[0]?.[0]).toContain('stateReducer threw on COMMIT_DRAFT');
  });

  it.each([
    ['tags', 'nope'],
    ['tags', [null]],
    ['tags', [42]],
    ['tags', [{ id: 'x' }]],
    ['tags', [{ label: '' }]],
    ['tags', ['ok', '']],
    ['draft', 5],
    ['draft', null],
    ['open', 'yes'],
    ['open', null],
    ['activeIndex', 99],
    ['activeIndex', -1],
    ['activeIndex', 0.5],
    ['activeIndex', Number.NaN],
    ['activeIndex', '0'],
    ['error', 7],
    ['error', { key: 'made-up', params: {} }],
  ])('ignores an invalid %s (%j) and keeps the other fields', (field, value) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const state = stateWith(['a'], { draft: 'ap', open: true, focus: { zone: 'input' } });
    const out = step(
      (_s, _a, changes) => ({ ...changes, draft: 'kept', [field]: value }),
      state,
      { type: 'INPUT', text: 'app' },
      {},
      ['apple'],
    );
    const plain = reduce(state, { type: 'INPUT', text: 'app' }, makeConfig({}, ['apple']));
    const expected = { ...plain.state, draft: field === 'draft' ? 'app' : 'kept' };
    expect(out.state).toEqual(expected);
    expect(warn.mock.calls.flat().join()).toContain(`invalid "${field}"`);
  });

  it('says nothing in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const out = step(hostile(null), typed('b'), commit);
    expect(labels(out.state)).toEqual(['a', 'b']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('makes duplicate and missing ids unique', () => {
    const out = step(
      (_s, _a, changes) => ({
        ...changes,
        tags: [
          { id: 'a', label: 'one' },
          { id: 'a', label: 'two' },
          { id: '', label: 'two' },
          'two',
        ],
      }),
      typed('', []),
      { type: 'FOCUS_INPUT' },
    );
    expect(out.state.tags.map((t) => t.id)).toEqual(['a', 'a~2', 'two', 'two~2']);
  });

  it('cannot reach the real state by writing into its arguments', () => {
    const before = typed('b');
    const frozen = [...before.tags];
    const out = step(
      (state, _a, changes) => {
        (state.tags as unknown[]).length = 0;
        (state as { draft: string }).draft = 'hacked';
        (changes.tags as unknown[]).push({ id: 'evil', label: 'evil' });
        return changes;
      },
      before,
      commit,
    );
    expect(before.tags).toEqual(frozen);
    expect(before.draft).toBe('b');
    // What it pushed into `changes` and returned is a regular override.
    expect(labels(out.state)).toEqual(['a', 'b', 'evil']);
    expect(ofType(out.effects, 'add').map((e) => e.source)).toEqual(['typed', 'api']);
  });

  it('ignores extra fields and cannot set internal state', () => {
    const out = step(
      (_s, _a, changes) =>
        ({ ...changes, composing: true, history: { past: [[]], future: [] }, focus: 1 }) as never,
      typed('b'),
      commit,
    );
    expect(out.state.composing).toBe(false);
    expect(out.state.history).toBeUndefined();
    expect(out.state.focus).toEqual({ zone: 'input' });
  });

  it('does not highlight an option of a list it closes itself', () => {
    const out = step(
      (_s, _a, changes) => ({ ...changes, open: false, activeIndex: 0 }),
      stateWith([], { draft: 'a', open: true, focus: { zone: 'input' } }),
      { type: 'MOVE_ACTIVE', move: 'next' },
      {},
      ['apple'],
    );
    expect(out.state.activeIndex).toBeNull();
  });
});

describe('withStateReducer: invariants', () => {
  const actions: fc.Arbitrary<Action> = fc.oneof(
    fc.string({ maxLength: 6 }).map((text): Action => ({ type: 'INPUT', text })),
    fc.constant<Action>({ type: 'COMMIT_DRAFT' }),
    fc.constant<Action>({ type: 'BACKSPACE_EMPTY' }),
    fc.constant<Action>({ type: 'CLEAR' }),
    fc.constant<Action>({ type: 'UNDO' }),
    fc.constant<Action>({ type: 'REDO' }),
    fc.constant<Action>({ type: 'SELECT_CHIPS', mode: 'all' }),
    fc.constant<Action>({ type: 'REMOVE_SELECTED' }),
    fc.constantFrom('a', 'b', 'c').map((id): Action => ({ type: 'MOVE_TAG', id, to: 'next' })),
  );
  const answers: fc.Arbitrary<StateOverrides[]> = fc.array(
    fc.record(
      {
        tags: fc.oneof(
          fc.array(fc.constantFrom('a', 'b', 'c', 'd', ''), { maxLength: 4 }),
          fc.constant(7 as unknown as string[]),
        ),
        draft: fc.oneof(fc.string({ maxLength: 3 }), fc.constant(3 as unknown as string)),
        open: fc.boolean(),
        activeIndex: fc.oneof(fc.constant(null), fc.integer({ min: -2, max: 5 })),
        error: fc.oneof(fc.constant(null), fc.string({ maxLength: 3 })),
      },
      { requiredKeys: [] },
    ),
    { minLength: 1, maxLength: 12 },
  );

  /** Every action of one run keeps the state valid and the effects true to it. */
  function holds(list: Action[], replies: StateOverrides[]): void {
    let turn = 0;
    const cfg = makeConfig(
      {
        historyLimit: 5,
        reorderable: true,
        stateReducer: (_s, _a, changes) => ({ ...changes, ...replies[turn++ % replies.length] }),
      },
      ['apple', 'avocado'],
    );
    let state = stateWith(['a', 'b']);
    for (const action of list) {
      const out = reducer(state, action, cfg);
      const next = out.state;
      const ids = next.tags.map((t) => t.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(next.tags.every((t) => typeof t.label === 'string' && t.label !== '')).toBe(true);
      expect(typeof next.draft).toBe('string');
      expect(typeof next.open).toBe('boolean');
      if (next.activeIndex !== null) {
        expect(next.open).toBe(true);
        expect(next.activeIndex).toBeGreaterThanOrEqual(0);
        expect(next.activeIndex).toBeLessThan(cfg.options.length);
      }
      expect(next.selection.every((id) => ids.includes(id))).toBe(true);
      const changes = ofType(out.effects, 'change');
      const was = state.tags;
      const moved = next.tags.length !== was.length || next.tags.some((t, i) => t !== was[i]);
      expect(changes).toHaveLength(moved ? 1 : 0);
      if (moved) expect(changes[0]?.tags).toBe(next.tags);
      for (const add of ofType(out.effects, 'add')) expect(next.tags).toContain(add.tag);
      for (const remove of ofType(out.effects, 'remove')) {
        expect(ids).not.toContain(remove.tag.id);
      }
      expect(ofType(out.effects, 'inputChange')).toHaveLength(next.draft === state.draft ? 0 : 1);
      expect(ofType(out.effects, 'openChange')).toHaveLength(next.open === state.open ? 0 : 1);
      state = next;
    }
  }

  // Found by the property below on CI (fast-check seed -814779842): the reducer answers a redo
  // with other tags, so the next snapshot of the history is the list that is already shown.
  const redoOntoTheShownTags: [Action[], StateOverrides[]] = [
    [
      { type: 'REDO' },
      { type: 'BACKSPACE_EMPTY' },
      { type: 'MOVE_TAG', id: 'a', to: 'next' },
      { type: 'CLEAR' },
      { type: 'UNDO' },
      { type: 'UNDO' },
      { type: 'REDO' },
      { type: 'REDO' },
    ],
    [{ tags: ['a'] }, { tags: [] }, {}, {}, {}],
  ];

  it('reports no change for an undo onto tags the reducer already put there', () => {
    // Undo of [a, b, c] proposes [a, b]. The reducer answers [a], which is also the step below.
    const cfg = makeConfig({
      historyLimit: 5,
      stateReducer: (_s, action, changes) =>
        action.type === 'UNDO' ? { tags: changes.tags.slice(0, 1) } : changes,
    });
    const add = (text: string): Action => ({ type: 'COMMIT_MANY', texts: [text], source: 'typed' });
    let state = stateWith(['a']);
    for (const action of [add('b'), add('c'), { type: 'UNDO' } as const]) {
      state = reducer(state, action, cfg).state;
    }
    expect(labels(state)).toEqual(['a']);
    const again = reducer(state, { type: 'UNDO' }, cfg);
    expect(again.state.tags).toBe(state.tags);
    expect(ofType(again.effects, 'change')).toHaveLength(0);
    expect(keys(again.effects)).toEqual(['nothingToUndo']);
  });

  it('reports no change for a redo onto the tags that are already there', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    holds(...redoOntoTheShownTags);
  });

  it('whatever comes back: valid state, unique ids, and one change per change of the tags', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    fc.assert(fc.property(fc.array(actions, { maxLength: 12 }), answers, holds), {
      // At least 300 runs, more when FC_NUM_RUNS asks for more (preflight, nightly).
      numRuns: Math.max(300, fc.readConfigureGlobal().numRuns ?? 0),
      examples: [redoOntoTheShownTags],
    });
  });
});
