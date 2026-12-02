import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  moveTag,
  nearestIndex,
  reorderKeys,
  resolveTarget,
  withReorder,
} from '../../src/core/reorder';
import type { KeyContext, KeyInfo } from '../../src/core/keymap';
import { decideKey } from '../../src/core/keymap';
import { reduce } from '../../src/core/reducer';
import type { Action } from '../../src/core/state';
import { toTags } from '../../src/core/tags';
import { makeConfig, ofType, stateWith } from './helpers';

const reducer = withReorder(reduce);
const cfg = makeConfig({ reorderable: true });
const ids = (tags: { id: string }[]) => tags.map((t) => t.id);

function key(over: Partial<KeyInfo>): KeyInfo {
  return {
    key: 'ArrowLeft',
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: true,
    isComposing: false,
    ...over,
  };
}
function ctx(over: Partial<KeyContext> = {}): KeyContext {
  return {
    zone: 'chip',
    chipId: 'b',
    open: false,
    hasActive: false,
    draft: '',
    caretAtStart: false,
    selectionCount: 0,
    hasTags: true,
    dir: 'ltr',
    delimiters: [','],
    tabBehavior: 'leave',
    editable: false,
    sinceCompositionEnd: Infinity,
    locked: false,
    reorderable: true,
    ...over,
  };
}

describe('moveTag', () => {
  const tags = toTags(['a', 'b', 'c', 'd']);
  it.each([
    ['next', 'b', ['a', 'c', 'b', 'd']],
    ['prev', 'b', ['b', 'a', 'c', 'd']],
    ['first', 'c', ['c', 'a', 'b', 'd']],
    ['last', 'b', ['a', 'c', 'd', 'b']],
  ] as const)('%s', (target, id, expected) => {
    expect(ids(moveTag(tags, id, target)?.tags ?? [])).toEqual(expected);
  });

  it('returns null at an edge, for the same index and for an unknown id', () => {
    expect(moveTag(tags, 'a', 'prev')).toBeNull();
    expect(moveTag(tags, 'd', 'next')).toBeNull();
    expect(moveTag(tags, 'b', { index: 1 })).toBeNull();
    expect(moveTag(tags, 'zzz', 'next')).toBeNull();
  });

  it('clamps an index target', () => {
    expect(resolveTarget(0, 4, { index: 99 })).toBe(3);
    expect(resolveTarget(2, 4, { index: -5 })).toBe(0);
    expect(ids(moveTag(tags, 'a', { index: 99 })?.tags ?? [])).toEqual(['b', 'c', 'd', 'a']);
  });

  it('never mutates its input and keeps every tag exactly once', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.string({ minLength: 1 }), { minLength: 1, maxLength: 40 }),
        fc.nat(60),
        fc.integer({ min: -5, max: 60 }),
        (labels, at, to) => {
          const list = toTags(labels);
          const before = ids(list);
          const move = moveTag(list, list[at % list.length]?.id ?? '', { index: to });
          expect(ids(list)).toEqual(before);
          if (move) expect([...ids(move.tags)].sort()).toEqual([...before].sort());
        },
      ),
    );
  });
});

describe('withReorder', () => {
  it('moves a tag, reports it, announces the position and keeps focus on it', () => {
    const out = reducer(stateWith(['a', 'b', 'c']), { type: 'MOVE_TAG', id: 'a', to: 'next' }, cfg);
    expect(ids(out.state.tags)).toEqual(['b', 'a', 'c']);
    expect(out.state.focus).toEqual({ zone: 'chip', id: 'a' });
    const change = ofType(out.effects, 'change')[0];
    expect(change?.detail.reason).toBe('reorder');
    expect(ofType(out.effects, 'reorder')[0]).toMatchObject({ from: 0, to: 1 });
    expect(ofType(out.effects, 'announce')[0]?.ref).toEqual({
      key: 'tagMoved',
      params: { label: 'a', position: 2, count: 3 },
    });
    expect(ofType(out.effects, 'focus')[0]?.target).toEqual({ chip: 'a' });
  });

  it('announces the edge instead of failing silently', () => {
    const first = reducer(stateWith(['a', 'b']), { type: 'MOVE_TAG', id: 'a', to: 'prev' }, cfg);
    expect(ofType(first.effects, 'announce')[0]?.ref.key).toBe('tagAtStart');
    expect(ofType(first.effects, 'change')).toHaveLength(0);
    const last = reducer(stateWith(['a', 'b']), { type: 'MOVE_TAG', id: 'b', to: 'last' }, cfg);
    expect(ofType(last.effects, 'announce')[0]?.ref.key).toBe('tagAtEnd');
  });

  it('is silent for an index drop on the same place and for unknown ids', () => {
    const same = reducer(
      stateWith(['a', 'b']),
      { type: 'MOVE_TAG', id: 'a', to: { index: 0 } },
      cfg,
    );
    expect(same.effects).toEqual([]);
    expect(
      reducer(stateWith(['a']), { type: 'MOVE_TAG', id: 'x', to: 'next' }, cfg).effects,
    ).toEqual([]);
  });

  it.each([
    ['off', makeConfig()],
    ['disabled', makeConfig({ reorderable: true, disabled: true })],
    ['read only', makeConfig({ reorderable: true, readOnly: true })],
  ])('does nothing when %s', (_name, config) => {
    const start = stateWith(['a', 'b']);
    const out = reducer(start, { type: 'MOVE_TAG', id: 'a', to: 'next' }, config);
    expect(out.state).toBe(start);
    expect(out.effects).toEqual([]);
  });

  it('passes every other action through unchanged', () => {
    const a: Action = { type: 'REMOVE', id: 'a', source: 'button' };
    expect(reducer(stateWith(['a', 'b']), a, cfg)).toEqual(reduce(stateWith(['a', 'b']), a, cfg));
  });

  it('moves disabled tags too, because disabled only means not removable', () => {
    const state = stateWith(['a', 'b']);
    state.tags[0] = { ...state.tags[0]!, disabled: true };
    expect(ids(reducer(state, { type: 'MOVE_TAG', id: 'a', to: 'next' }, cfg).state.tags)).toEqual([
      'b',
      'a',
    ]);
  });

  it('handles 1000 tags in one move', () => {
    const labels = Array.from({ length: 1000 }, (_, i) => `t${String(i)}`);
    const out = reducer(stateWith(labels), { type: 'MOVE_TAG', id: 't999', to: 'first' }, cfg);
    expect(out.state.tags[0]?.id).toBe('t999');
    expect(out.state.tags).toHaveLength(1000);
  });

  it('survives a rapid back and forth without drifting', () => {
    let state = stateWith(['a', 'b', 'c']);
    for (let i = 0; i < 500; i += 1) {
      state = reducer(state, { type: 'MOVE_TAG', id: 'a', to: 'next' }, cfg).state;
      state = reducer(state, { type: 'MOVE_TAG', id: 'a', to: 'prev' }, cfg).state;
    }
    expect(ids(state.tags)).toEqual(['a', 'b', 'c']);
  });
});

describe('reorderKeys through decideKey', () => {
  const decide = (k: Partial<KeyInfo>, c: Partial<KeyContext> = {}) =>
    decideKey(key(k), ctx({ extensions: [reorderKeys], ...c }));

  it('maps Alt+Arrow in left-to-right text', () => {
    expect(decide({ key: 'ArrowLeft' })?.action).toEqual({ type: 'MOVE_TAG', id: 'b', to: 'prev' });
    expect(decide({ key: 'ArrowRight' })?.action).toEqual({
      type: 'MOVE_TAG',
      id: 'b',
      to: 'next',
    });
    expect(decide({ key: 'ArrowRight' })?.preventDefault).toBe(true);
  });

  it('flips the arrows in right-to-left text, so the tag follows the key visually', () => {
    expect(decide({ key: 'ArrowLeft' }, { dir: 'rtl' })?.action).toEqual({
      type: 'MOVE_TAG',
      id: 'b',
      to: 'next',
    });
    expect(decide({ key: 'ArrowRight' }, { dir: 'rtl' })?.action).toEqual({
      type: 'MOVE_TAG',
      id: 'b',
      to: 'prev',
    });
  });

  it('maps Alt+Home and Alt+End to the ends', () => {
    expect(decide({ key: 'Home' })?.action).toEqual({ type: 'MOVE_TAG', id: 'b', to: 'first' });
    expect(decide({ key: 'End' })?.action).toEqual({ type: 'MOVE_TAG', id: 'b', to: 'last' });
  });

  it('leaves plain arrows, other modifiers, the input, locked and disabled states alone', () => {
    expect(decide({ altKey: false })?.action).toEqual({ type: 'FOCUS_CHIP', target: 'prev' });
    expect(decide({ shiftKey: true })?.action).not.toMatchObject({ type: 'MOVE_TAG' });
    expect(decide({ ctrlKey: true })?.action).not.toMatchObject({ type: 'MOVE_TAG' });
    expect(decide({}, { zone: 'input' })).toBeNull();
    expect(decide({}, { locked: true })?.action).not.toMatchObject({ type: 'MOVE_TAG' });
    expect(decide({}, { reorderable: false })?.action).not.toMatchObject({ type: 'MOVE_TAG' });
    expect(decide({ key: 'ArrowUp' })).toBeNull();
  });

  it('ignores keys during IME composition', () => {
    expect(decide({ isComposing: true })).toBeNull();
    expect(decide({ keyCode: 229 })).toBeNull();
  });
});

describe('nearestIndex', () => {
  const box = (left: number, top: number, w = 40, h = 20) => ({
    left,
    top,
    right: left + w,
    bottom: top + h,
  });
  const row = [box(0, 0), box(50, 0), box(100, 0)];

  it('picks the box under the pointer', () => {
    expect(nearestIndex(row, 60, 10)).toBe(1);
    expect(nearestIndex(row, 5, 10)).toBe(0);
  });

  it('picks the nearest box outside all of them, also beyond both ends', () => {
    expect(nearestIndex(row, -500, 10)).toBe(0);
    expect(nearestIndex(row, 900, 10)).toBe(2);
    expect(nearestIndex(row, 70, 500)).toBe(1);
  });

  it('works across wrapped rows', () => {
    const wrapped = [box(0, 0), box(50, 0), box(0, 30), box(50, 30)];
    expect(nearestIndex(wrapped, 60, 40)).toBe(3);
    expect(nearestIndex(wrapped, 5, 35)).toBe(2);
  });

  it('does not depend on the reading direction: right-to-left rows are plain geometry', () => {
    const rtl = [box(100, 0), box(50, 0), box(0, 0)];
    expect(nearestIndex(rtl, 110, 10)).toBe(0);
    expect(nearestIndex(rtl, 5, 10)).toBe(2);
  });

  it('breaks a tie in the gap by the nearer centre and handles an empty list', () => {
    expect(nearestIndex([box(0, 0), box(60, 0)], 49, 10)).toBe(0);
    expect(nearestIndex([box(0, 0), box(60, 0)], 51, 10)).toBe(1);
    expect(nearestIndex([], 1, 1)).toBe(-1);
  });
});
