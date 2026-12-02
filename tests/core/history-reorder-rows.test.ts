import { describe, expect, it } from 'vitest';
import { historyKeys, withHistory } from '../../src/core/history';
import type { KeyContext, KeyInfo } from '../../src/core/keymap';
import { reduce } from '../../src/core/reducer';
import { resolveTarget, withReorder } from '../../src/core/reorder';
import { toRows, toSections } from '../../src/core/rows';
import type { Action, TagsState } from '../../src/core/state';
import type { Option, SuggestionGroup } from '../../src/core/types';
import { makeConfig, ofType, stateWith } from './helpers';

const reducer = withHistory(withReorder(reduce));
const labels = (s: TagsState) => s.tags.map((t) => t.label);
const add = (text: string): Action => ({ type: 'COMMIT_MANY', texts: [text], source: 'typed' });

function play(start: TagsState, actions: Action[], over: Parameters<typeof makeConfig>[0] = {}) {
  const cfg = makeConfig({ historyLimit: 100, ...over });
  let state = start;
  for (const a of actions) state = reducer(state, a, cfg).state;
  return { state, cfg };
}

describe('withHistory details', () => {
  it('announces nothing to redo with an unchanged state', () => {
    const start = stateWith(['a']);
    const out = reducer(start, { type: 'REDO' }, makeConfig({ historyLimit: 5 }));
    expect(out.state).toBe(start);
    expect(out.effects).toEqual([{ type: 'announce', ref: { key: 'nothingToRedo', params: {} } }]);
  });

  it('announces nothing to undo with an unchanged state', () => {
    const start = stateWith(['a']);
    const out = reducer(start, { type: 'UNDO' }, makeConfig({ historyLimit: 5 }));
    expect(out.state).toBe(start);
    expect(out.effects).toEqual([{ type: 'announce', ref: { key: 'nothingToUndo', params: {} } }]);
  });

  it('emits change, announce with the tag count and a focus effect in that order', () => {
    const { state, cfg } = play(stateWith([]), [add('a'), add('b')]);
    const out = reducer(state, { type: 'UNDO' }, cfg);
    expect(out.effects.map((e) => e.type)).toEqual(['change', 'announce', 'focus']);
    expect(ofType(out.effects, 'announce')[0]?.ref).toEqual({
      key: 'undone',
      params: { count: 1 },
    });
    expect(ofType(out.effects, 'focus')[0]?.target).toBe('input');
    const redo = reducer(out.state, { type: 'REDO' }, cfg);
    expect(ofType(redo.effects, 'announce')[0]?.ref).toEqual({
      key: 'redone',
      params: { count: 2 },
    });
  });

  it('keeps the draft while travelling and moves the undone state to the redo stack', () => {
    const { state, cfg } = play(stateWith([]), [add('a')]);
    const out = reducer({ ...state, draft: 'typed' }, { type: 'UNDO' }, cfg);
    expect(out.state.draft).toBe('typed');
    expect(out.state.history?.past).toEqual([]);
    expect(out.state.history?.future.map((t) => t.map((x) => x.label))).toEqual([['a']]);
  });

  it('keeps at most the limit of steps in the redo stack too', () => {
    const { state, cfg } = play(stateWith([]), [add('a'), add('b'), add('c')], { historyLimit: 2 });
    expect(state.history?.past).toHaveLength(2);
    const undone = play(state, [{ type: 'UNDO' }, { type: 'UNDO' }], { historyLimit: 2 });
    expect(undone.state.history?.future).toHaveLength(2);
    expect(labels(undone.state)).toEqual(['a']);
    const again = reducer(undone.state, { type: 'UNDO' }, cfg);
    expect(labels(again.state)).toEqual(['a']);
  });

  it('records the tags from before the change', () => {
    const { state } = play(stateWith(['x']), [add('a')]);
    expect(state.history?.past.map((t) => t.map((x) => x.label))).toEqual([['x']]);
    expect(state.history?.future).toEqual([]);
  });

  it('does not record an action that changes nothing', () => {
    const { state } = play(stateWith(['x']), [add('X')]);
    expect(state.history).toBeUndefined();
  });

  it('a reset removes the history instead of recording it', () => {
    const { state } = play(stateWith(['x']), [add('a'), { type: 'RESET', tags: [] }]);
    expect(state.history).toBeUndefined();
  });

  it('passes through untouched without a limit, even for UNDO', () => {
    const start = stateWith(['a']);
    const out = reducer(start, { type: 'UNDO' }, makeConfig({ historyLimit: 0 }));
    expect(out.effects).toEqual([]);
    expect(out.state).toBe(start);
  });
});

describe('historyKeys details', () => {
  const key = (k: string, over: Partial<KeyInfo> = {}): KeyInfo => ({
    key: k,
    ctrlKey: true,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    isComposing: false,
    ...over,
  });
  const ctx = (over: Partial<KeyContext> = {}): KeyContext => ({
    zone: 'input',
    open: false,
    hasActive: false,
    draft: '',
    caretAtStart: true,
    selectionCount: 0,
    hasTags: true,
    dir: 'ltr',
    delimiters: [','],
    tabBehavior: 'leave',
    editable: false,
    sinceCompositionEnd: Infinity,
    locked: false,
    history: true,
    ...over,
  });

  it('answers on a focused tag even with a draft in the field', () => {
    expect(historyKeys(key('z'), ctx({ zone: 'chip', draft: 'abc' }))).toEqual({
      action: { type: 'UNDO' },
      preventDefault: true,
    });
  });

  it('treats a blank-looking draft as text, so the field keeps its undo', () => {
    expect(historyKeys(key('z'), ctx({ draft: ' ' }))).toBeNull();
  });

  it('maps Ctrl+Y to redo but not Ctrl+Meta+Y or Cmd+Y', () => {
    expect(historyKeys(key('y'), ctx())?.action).toEqual({ type: 'REDO' });
    expect(historyKeys(key('Y'), ctx())?.action).toEqual({ type: 'REDO' });
    expect(historyKeys(key('y', { metaKey: true }), ctx())).toBeNull();
    expect(historyKeys(key('y', { ctrlKey: false, metaKey: true }), ctx())).toBeNull();
  });

  it('maps Cmd+Shift+Z to redo and ignores other letters', () => {
    expect(
      historyKeys(key('z', { ctrlKey: false, metaKey: true, shiftKey: true }), ctx())?.action,
    ).toEqual({
      type: 'REDO',
    });
    expect(historyKeys(key('x'), ctx())).toBeNull();
  });

  it('is off unless history is explicitly on', () => {
    const rest = ctx();
    delete rest.history;
    expect(historyKeys(key('z'), rest)).toBeNull();
  });
});

describe('reorder details', () => {
  it.each([
    [0, 5, 'prev', 0],
    [4, 5, 'next', 4],
    [2, 5, 'prev', 1],
    [2, 5, 'next', 3],
    [2, 5, 'first', 0],
    [2, 5, 'last', 4],
    [0, 1, 'next', 0],
  ] as const)('resolves from %i of %i with %s to %i', (from, count, target, expected) => {
    expect(resolveTarget(from, count, target)).toBe(expected);
  });

  it('clamps an index target on both sides', () => {
    expect(resolveTarget(1, 3, { index: -4 })).toBe(0);
    expect(resolveTarget(1, 3, { index: 9 })).toBe(2);
    expect(resolveTarget(1, 3, { index: 2 })).toBe(2);
  });

  it.each([
    ['a', 'first', 'tagAtStart'],
    ['a', 'prev', 'tagAtStart'],
    ['c', 'last', 'tagAtEnd'],
    ['c', 'next', 'tagAtEnd'],
  ] as const)('announces %s at %s as %s with its label', (id, to, key) => {
    const out = withReorder(reduce)(
      stateWith(['a', 'b', 'c']),
      { type: 'MOVE_TAG', id, to },
      makeConfig({ reorderable: true }),
    );
    expect(out.effects).toEqual([{ type: 'announce', ref: { key, params: { label: id } } }]);
  });

  it('moves to the end by index and reports from, to and the new list', () => {
    const out = withReorder(reduce)(
      stateWith(['a', 'b', 'c']),
      { type: 'MOVE_TAG', id: 'a', to: { index: 2 } },
      makeConfig({ reorderable: true }),
    );
    expect(ofType(out.effects, 'reorder')[0]).toMatchObject({ from: 0, to: 2 });
    expect(ofType(out.effects, 'announce')[0]?.ref).toEqual({
      key: 'tagMoved',
      params: { label: 'a', position: 3, count: 3 },
    });
    expect(out.effects.map((e) => e.type)).toEqual(['reorder', 'change', 'announce', 'focus']);
  });

  it('keeps the draft and the popup untouched', () => {
    const out = withReorder(reduce)(
      stateWith(['a', 'b'], { draft: 'x', open: true }),
      { type: 'MOVE_TAG', id: 'a', to: 'next' },
      makeConfig({ reorderable: true }),
    );
    expect(out.state).toMatchObject({ draft: 'x', open: true });
  });
});

describe('rows and sections details', () => {
  const group = (id: string): SuggestionGroup => ({
    id,
    label: id.toUpperCase(),
    count: 1,
    total: 1,
  });
  const option = (id: string, g?: SuggestionGroup): Option => ({
    key: `s:${id}`,
    kind: 'suggestion',
    tag: { id, label: id },
    match: null,
    selected: false,
    ...(g ? { group: g } : {}),
  });
  const g1 = group('g1');
  const g2 = group('g2');

  it('puts one heading before the first option of each run of a group', () => {
    const rows = toRows([
      option('a'),
      option('b', g1),
      option('c', g1),
      option('d', g2),
      option('e'),
    ]);
    expect(rows.map((r) => (r.kind === 'heading' ? `#${r.group.id}` : r.option.tag.id))).toEqual([
      'a',
      '#g1',
      'b',
      'c',
      '#g2',
      'd',
      'e',
    ]);
  });

  it('repeats the heading when a group continues after another run', () => {
    const rows = toRows([option('a', g1), option('b'), option('c', g1)]);
    expect(rows.filter((r) => r.kind === 'heading')).toHaveLength(2);
  });

  it('keys headings by group and options by their option key, with indexes into the options', () => {
    const rows = toRows([option('a', g1), option('b', g1)]);
    expect(rows.map((r) => r.key)).toEqual(['g:g1', 's:a', 's:b']);
    expect(rows.flatMap((r) => (r.kind === 'option' ? [r.index] : []))).toEqual([0, 1]);
    expect(rows[1]).toMatchObject({ group: g1 });
  });

  it('gives ungrouped rows a null group and an empty list no rows', () => {
    const rows = toRows([option('a')]);
    expect(rows[0]).toMatchObject({ kind: 'option', group: null });
    expect(toRows([])).toEqual([]);
    expect(toSections([])).toEqual([]);
  });

  it('puts ungrouped options into loose sections keyed by their first row', () => {
    const sections = toSections(toRows([option('a'), option('b'), option('c', g1)]));
    expect(sections.map((s) => [s.key, s.group?.id ?? null, s.heading, s.options.length])).toEqual([
      ['loose:s:a', null, false, 2],
      ['g:g1:g:g1', 'g1', true, 1],
    ]);
  });

  it('starts a new section when the group changes without a heading in the window', () => {
    const rows = toRows([option('a', g1), option('b', g2)]).filter((r) => r.kind === 'option');
    const sections = toSections(rows);
    expect(sections.map((s) => [s.group?.id, s.heading])).toEqual([
      ['g1', false],
      ['g2', false],
    ]);
  });
});
