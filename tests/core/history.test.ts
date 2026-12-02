import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { historyKeys, withHistory } from '../../src/core/history';
import type { KeyContext, KeyInfo } from '../../src/core/keymap';
import { decideKey } from '../../src/core/keymap';
import { reduce } from '../../src/core/reducer';
import { withReorder } from '../../src/core/reorder';
import type { Action, ReducerConfig, TagsState } from '../../src/core/state';
import { makeConfig, ofType, stateWith } from './helpers';

const reducer = withHistory(withReorder(reduce));
const cfg = makeConfig({ historyLimit: 100, reorderable: true });
const labels = (s: TagsState) => s.tags.map((t) => t.label);

function play(start: TagsState, actions: Action[], config: ReducerConfig = cfg) {
  let state = start;
  const effects = [];
  for (const a of actions) {
    const out = reducer(state, a, config);
    state = out.state;
    effects.push(...out.effects);
  }
  return { state, effects };
}

const add = (text: string): Action => ({ type: 'COMMIT_MANY', texts: [text], source: 'typed' });

describe('withHistory', () => {
  it('undoes and redoes an add, reporting the difference', () => {
    const added = play(stateWith(['a']), [add('b')]).state;
    const undone = reducer(added, { type: 'UNDO' }, cfg);
    expect(labels(undone.state)).toEqual(['a']);
    const change = ofType(undone.effects, 'change')[0];
    expect(change?.detail.reason).toBe('undo');
    expect(change?.detail.removed?.map((t) => t.label)).toEqual(['b']);
    expect(ofType(undone.effects, 'announce')[0]?.ref).toEqual({
      key: 'undone',
      params: { count: 1 },
    });
    const redone = reducer(undone.state, { type: 'REDO' }, cfg);
    expect(labels(redone.state)).toEqual(['a', 'b']);
    expect(ofType(redone.effects, 'change')[0]?.detail.reason).toBe('redo');
    expect(ofType(redone.effects, 'change')[0]?.detail.added?.map((t) => t.label)).toEqual(['b']);
  });

  it('undoes removals, edits, reorders and clears', () => {
    const start = stateWith(['a', 'b', 'c']);
    const steps: Action[] = [
      { type: 'REMOVE', id: 'a', source: 'button' },
      { type: 'MOVE_TAG', id: 'c', to: 'first' },
      { type: 'CLEAR' },
    ];
    let state = play(start, steps).state;
    expect(labels(state)).toEqual([]);
    for (const expected of [
      ['c', 'b'],
      ['b', 'c'],
      ['a', 'b', 'c'],
    ]) {
      state = reducer(state, { type: 'UNDO' }, cfg).state;
      expect(labels(state)).toEqual(expected);
    }
  });

  it('treats a paste as one step', () => {
    const state = play(stateWith([]), [
      { type: 'COMMIT_MANY', texts: ['a', 'b', 'c'], source: 'paste' },
    ]).state;
    expect(labels(reducer(state, { type: 'UNDO' }, cfg).state)).toEqual([]);
  });

  it('drops the redo branch after a new change', () => {
    let state = play(stateWith([]), [add('a'), add('b')]).state;
    state = reducer(state, { type: 'UNDO' }, cfg).state;
    state = reducer(state, add('c'), cfg).state;
    expect(state.history?.future).toEqual([]);
    const redo = reducer(state, { type: 'REDO' }, cfg);
    expect(ofType(redo.effects, 'announce')[0]?.ref.key).toBe('nothingToRedo');
    expect(labels(redo.state)).toEqual(['a', 'c']);
  });

  it('announces when there is nothing to undo or redo and changes nothing', () => {
    const start = stateWith(['a']);
    const out = reducer(start, { type: 'UNDO' }, cfg);
    expect(out.state).toBe(start);
    expect(ofType(out.effects, 'announce')[0]?.ref.key).toBe('nothingToUndo');
    expect(ofType(out.effects, 'change')).toHaveLength(0);
  });

  it('keeps at most `historyLimit` steps', () => {
    const limited = makeConfig({ historyLimit: 3 });
    let state = stateWith([]);
    for (let i = 0; i < 10; i += 1) state = reducer(state, add(`t${String(i)}`), limited).state;
    expect(state.history?.past).toHaveLength(3);
    for (let i = 0; i < 10; i += 1) state = reducer(state, { type: 'UNDO' }, limited).state;
    expect(state.tags).toHaveLength(7);
  });

  it('forgets everything on a form reset', () => {
    const state = play(stateWith([]), [add('a')]).state;
    const reset = reducer(state, { type: 'RESET', tags: [] }, cfg).state;
    expect(reset.history).toBeUndefined();
  });

  it('is inert without a limit, when disabled and when read only', () => {
    const off = makeConfig();
    const changed = reducer(stateWith([]), add('a'), off).state;
    expect(changed.history).toBeUndefined();
    expect(reducer(changed, { type: 'UNDO' }, off).state).toBe(changed);
    const withHistoryState = play(stateWith([]), [add('a')]).state;
    for (const locked of [{ disabled: true }, { readOnly: true }]) {
      const out = reducer(withHistoryState, { type: 'UNDO' }, { ...cfg, ...locked });
      expect(out.state).toBe(withHistoryState);
      expect(out.effects).toEqual([]);
    }
  });

  it('does not record rejected input or navigation', () => {
    const state = play(stateWith(['a']), [
      add('a'),
      { type: 'INPUT', text: 'xy' },
      { type: 'OPEN', reason: 'arrow', highlight: 'first' },
    ]).state;
    expect(state.history?.past ?? []).toHaveLength(0);
  });

  it('moves focus to the input and clears selection, editing and error after undo', () => {
    let state = play(stateWith(['a']), [add('b')]).state;
    state = { ...state, selection: ['a'], focus: { zone: 'chip', id: 'a' } };
    const out = reducer(state, { type: 'UNDO' }, cfg);
    expect(out.state.selection).toEqual([]);
    expect(out.state.focus).toEqual({ zone: 'input' });
    expect(ofType(out.effects, 'focus')[0]?.target).toBe('input');
  });

  it('survives 1000 changes and a full unwind', () => {
    let state = stateWith([]);
    for (let i = 0; i < 1000; i += 1) state = reducer(state, add(`t${String(i)}`), cfg).state;
    expect(state.history?.past).toHaveLength(100);
    for (let i = 0; i < 100; i += 1) state = reducer(state, { type: 'UNDO' }, cfg).state;
    expect(state.tags).toHaveLength(900);
    for (let i = 0; i < 100; i += 1) state = reducer(state, { type: 'REDO' }, cfg).state;
    expect(state.tags).toHaveLength(1000);
  });

  it('skips a snapshot of the tags that are shown: no step, no change', () => {
    const start = stateWith(['a', 'b']);
    const [a] = start.tags;
    const shown = [...start.tags];
    // Undo: the copy of the shown tags is skipped, the step below it is taken.
    const stacked = { ...start, history: { past: [[a!], shown, shown], future: [shown] } };
    const undo = reducer(stacked, { type: 'UNDO' }, cfg);
    expect(labels(undo.state)).toEqual(['a']);
    expect(ofType(undo.effects, 'change')).toHaveLength(1);
    expect(undo.state.history?.past).toEqual([]);
    // Redo: nothing but copies, so there is nothing to redo and they are dropped.
    const redo = reducer(stacked, { type: 'REDO' }, cfg);
    expect(redo.state.tags).toBe(start.tags);
    expect(ofType(redo.effects, 'change')).toHaveLength(0);
    expect(ofType(redo.effects, 'announce')[0]?.ref.key).toBe('nothingToRedo');
    expect(redo.state.history).toEqual({ past: stacked.history.past, future: [] });
  });

  it('undo then redo is the identity for any run of adds and removes', () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom('a', 'b', 'c', 'd', 'e'), { maxLength: 25 }),
        (picks) => {
          let state = stateWith([]);
          for (const p of picks) {
            const present = state.tags.some((t) => t.id === p);
            state = reducer(
              state,
              present ? { type: 'REMOVE', id: p, source: 'button' } : add(p),
              cfg,
            ).state;
          }
          const final = labels(state);
          const steps = state.history?.past.length ?? 0;
          for (let i = 0; i < steps; i += 1) state = reducer(state, { type: 'UNDO' }, cfg).state;
          expect(labels(state)).toEqual([]);
          for (let i = 0; i < steps; i += 1) state = reducer(state, { type: 'REDO' }, cfg).state;
          expect(labels(state)).toEqual(final);
        },
      ),
    );
  });
});

function key(over: Partial<KeyInfo>): KeyInfo {
  return {
    key: 'z',
    ctrlKey: true,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    isComposing: false,
    ...over,
  };
}
function ctx(over: Partial<KeyContext> = {}): KeyContext {
  return {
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
    extensions: [historyKeys],
    ...over,
  };
}

describe('historyKeys', () => {
  it('maps Ctrl or Cmd+Z to undo and with Shift to redo', () => {
    expect(decideKey(key({}), ctx())?.action).toEqual({ type: 'UNDO' });
    expect(decideKey(key({ ctrlKey: false, metaKey: true }), ctx())?.action).toEqual({
      type: 'UNDO',
    });
    expect(decideKey(key({ shiftKey: true, key: 'Z' }), ctx())?.action).toEqual({ type: 'REDO' });
    expect(decideKey(key({ key: 'y' }), ctx())?.action).toEqual({ type: 'REDO' });
    expect(decideKey(key({}), ctx())?.preventDefault).toBe(true);
  });

  it('works on a focused tag too', () => {
    expect(decideKey(key({}), ctx({ zone: 'chip', chipId: 'a' }))?.action).toEqual({
      type: 'UNDO',
    });
  });

  it('leaves the text field its own undo while a draft exists', () => {
    expect(decideKey(key({}), ctx({ draft: 'abc' }))).toBeNull();
  });

  it('ignores Alt+Z, Cmd+Y, plain z, locked fields, a switched off history and IME', () => {
    expect(decideKey(key({ altKey: true }), ctx())).toBeNull();
    expect(decideKey(key({ key: 'y', ctrlKey: false, metaKey: true }), ctx())).toBeNull();
    expect(decideKey(key({ ctrlKey: false }), ctx())).toBeNull();
    expect(decideKey(key({}), ctx({ locked: true }))).toBeNull();
    expect(decideKey(key({}), ctx({ history: false }))).toBeNull();
    expect(decideKey(key({ isComposing: true }), ctx())).toBeNull();
  });
});
