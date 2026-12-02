import { describe, expect, it } from 'vitest';
import type { MoveTarget } from '../../src/core/state';
import type { Option } from '../../src/core/types';
import { makeConfig, ofType, optionsFor, run, stateWith } from './helpers';

const labels = (s: { tags: { label: string }[] }) => s.tags.map((t) => t.label);
const disable = (options: Option[], ...at: number[]): Option[] =>
  options.map((o, i) => (at.includes(i) ? { ...o, tag: { ...o.tag, disabled: true } } : o));

function activeAfter(
  from: number | null,
  move: MoveTarget,
  options: Option[],
  over: Parameters<typeof makeConfig>[0] = {},
) {
  return run(
    stateWith([], { activeIndex: from }),
    [{ type: 'MOVE_ACTIVE', move }],
    makeConfig({ options, ...over }),
  ).state.activeIndex;
}

describe('MOVE_ACTIVE', () => {
  const five = optionsFor(['a', 'b', 'c', 'd', 'e']);

  it('opens the popup', () => {
    const { state } = run(
      stateWith([]),
      [{ type: 'MOVE_ACTIVE', move: 'next' }],
      makeConfig({ options: five }),
    );
    expect(state.open).toBe(true);
  });

  it('starts from the first option for next and the last for prev', () => {
    expect(activeAfter(null, 'next', five)).toBe(0);
    expect(activeAfter(null, 'prev', five)).toBe(4);
  });

  it('steps by one and wraps with loop', () => {
    expect(activeAfter(1, 'next', five)).toBe(2);
    expect(activeAfter(3, 'prev', five)).toBe(2);
    expect(activeAfter(4, 'next', five)).toBe(0);
    expect(activeAfter(0, 'prev', five)).toBe(4);
  });

  it('clamps at both ends without loop', () => {
    const flat = { loop: false };
    expect(activeAfter(4, 'next', five, flat)).toBe(4);
    expect(activeAfter(0, 'prev', five, flat)).toBe(0);
    expect(activeAfter(1, 'next', five, flat)).toBe(2);
    expect(activeAfter(1, 'prev', five, flat)).toBe(0);
  });

  it('jumps to the first and last option from anywhere', () => {
    expect(activeAfter(2, 'first', five)).toBe(0);
    expect(activeAfter(2, 'last', five)).toBe(4);
    expect(activeAfter(null, 'first', five)).toBe(0);
  });

  it('pages by pageSize and never wraps for pages', () => {
    const paged = { pageSize: 2 };
    expect(activeAfter(0, 'pageDown', five, paged)).toBe(2);
    expect(activeAfter(3, 'pageDown', five, paged)).toBe(4);
    expect(activeAfter(4, 'pageDown', five, paged)).toBe(4);
    expect(activeAfter(4, 'pageUp', five, paged)).toBe(2);
    expect(activeAfter(1, 'pageUp', five, paged)).toBe(0);
    expect(activeAfter(0, 'pageUp', five, paged)).toBe(0);
  });

  it('pages from no highlight', () => {
    expect(activeAfter(null, 'pageDown', five, { pageSize: 2 })).toBe(1);
    expect(activeAfter(null, 'pageUp', five, { pageSize: 2 })).toBe(4);
  });

  it('skips disabled options when stepping and paging', () => {
    const gap = disable(five, 1, 2);
    expect(activeAfter(0, 'next', gap)).toBe(3);
    expect(activeAfter(3, 'prev', gap)).toBe(0);
    expect(activeAfter(0, 'pageDown', gap, { pageSize: 2 })).toBe(4);
  });

  it('jumps to the first and last enabled option', () => {
    const edges = disable(five, 0, 4);
    expect(activeAfter(null, 'first', edges)).toBe(1);
    expect(activeAfter(null, 'last', edges)).toBe(3);
    expect(activeAfter(null, 'next', edges)).toBe(1);
    expect(activeAfter(null, 'prev', edges)).toBe(3);
  });

  it('treats a highlight on a disabled option as no highlight', () => {
    const gap = disable(five, 2);
    expect(activeAfter(2, 'next', gap)).toBe(0);
    expect(activeAfter(2, 'prev', gap)).toBe(4);
  });

  it('yields no highlight when every option is disabled or the list is empty', () => {
    const all = disable(five, 0, 1, 2, 3, 4);
    for (const move of ['next', 'prev', 'first', 'last', 'pageDown', 'pageUp'] as const) {
      expect(activeAfter(null, move, all)).toBeNull();
      expect(activeAfter(1, move, [])).toBeNull();
    }
  });

  it('a single enabled option stays highlighted in both directions', () => {
    const one = optionsFor(['a']);
    expect(activeAfter(0, 'next', one)).toBe(0);
    expect(activeAfter(0, 'prev', one)).toBe(0);
  });
});

describe('OPEN', () => {
  const options = disable(optionsFor(['a', 'b', 'c']), 0);

  it.each([
    ['none', null],
    ['first', 1],
    ['last', 2],
  ] as const)(
    'highlight %s starts at %s regardless of the old highlight',
    (highlight, expected) => {
      const { state, effects } = run(
        stateWith([], { activeIndex: 2 }),
        [{ type: 'OPEN', reason: 'focus', highlight }],
        makeConfig({ options }),
      );
      expect(state).toMatchObject({ open: true, activeIndex: expected });
      expect(ofType(effects, 'openChange')).toEqual([
        { type: 'openChange', open: true, reason: 'focus' },
      ]);
    },
  );

  it('highlights nothing when the list is empty', () => {
    const { state } = run(stateWith([]), [{ type: 'OPEN', reason: 'arrow', highlight: 'first' }]);
    expect(state).toMatchObject({ open: true, activeIndex: null });
  });

  it.each([{ disabled: true }, { readOnly: true }])('is a no-op when %o', (over) => {
    const before = stateWith([]);
    const out = run(
      before,
      [{ type: 'OPEN', reason: 'focus', highlight: 'first' }],
      makeConfig({ options, ...over }),
    );
    expect(out.state).toBe(before);
    expect(out.effects).toEqual([]);
  });
});

describe('CLOSE, CLEAR_DRAFT and FOCUS_CHANGED', () => {
  it('CLOSE closes and drops the highlight but keeps the draft', () => {
    const { state } = run(stateWith([], { open: true, activeIndex: 1, draft: 'x' }), [
      { type: 'CLOSE', reason: 'blur' },
    ]);
    expect(state).toMatchObject({ open: false, activeIndex: null, draft: 'x' });
  });

  it('CLEAR_DRAFT empties the draft, closes the popup, drops the highlight and the error', () => {
    const { state } = run(
      stateWith(['a'], {
        draft: 'x',
        open: true,
        activeIndex: 1,
        error: { key: 'duplicate', params: {} },
      }),
      [{ type: 'CLEAR_DRAFT' }],
    );
    expect(state).toMatchObject({ draft: '', open: false, activeIndex: null, error: null });
    expect(labels(state)).toEqual(['a']);
  });

  it('FOCUS_CHANGED stores the zone without effects', () => {
    const { state, effects } = run(stateWith(['a']), [
      { type: 'FOCUS_CHANGED', focus: { zone: 'chip', id: 'a' } },
    ]);
    expect(state.focus).toEqual({ zone: 'chip', id: 'a' });
    expect(effects).toEqual([]);
  });

  it('COMPOSE_START and COMPOSE_END toggle composing', () => {
    const started = run(stateWith([]), [{ type: 'COMPOSE_START' }]).state;
    expect(started.composing).toBe(true);
    expect(run(started, [{ type: 'COMPOSE_END' }]).state.composing).toBe(false);
  });
});

describe('BLUR', () => {
  const dirty = stateWith(['a'], {
    open: true,
    activeIndex: 1,
    selection: ['a'],
    pendingDelete: 'a',
    focus: { zone: 'chip', id: 'a' },
    draft: ' x ',
  });

  it('resets popup, highlight, selection, pending delete and focus', () => {
    const { state } = run(dirty, [{ type: 'BLUR' }]);
    expect(state).toMatchObject({
      open: false,
      activeIndex: null,
      selection: [],
      pendingDelete: null,
      focus: { zone: 'none' },
      draft: ' x ',
    });
  });

  it('commits the trimmed draft with addOnBlur using the typed source', () => {
    const { state, effects } = run(dirty, [{ type: 'BLUR' }], makeConfig({ addOnBlur: true }));
    expect(labels(state)).toEqual(['a', 'x']);
    expect(state).toMatchObject({ draft: '', focus: { zone: 'none' }, selection: [] });
    expect(ofType(effects, 'add')).toEqual([
      { type: 'add', tag: { id: 'x', label: 'x', created: true }, source: 'typed' },
    ]);
  });

  it.each([
    ['a blank draft', { draft: '  ' }],
    ['an empty draft', { draft: '' }],
    ['a composition in progress', { composing: true }],
  ])('does not commit with addOnBlur and %s', (_name, over) => {
    const base = { ...dirty, draft: 'x', ...over };
    const { state, effects } = run(base, [{ type: 'BLUR' }], makeConfig({ addOnBlur: true }));
    expect(labels(state)).toEqual(['a']);
    expect(ofType(effects, 'add')).toEqual([]);
  });

  it('keeps a rejected draft and reports the error', () => {
    const { state } = run(
      stateWith(['x'], { draft: 'X' }),
      [{ type: 'BLUR' }],
      makeConfig({ addOnBlur: true }),
    );
    expect(state.draft).toBe('X');
    expect(state.error?.key).toBe('duplicate');
  });
});

describe('INPUT', () => {
  const stateful = stateWith(['a'], {
    selection: ['a'],
    pendingDelete: 'a',
    activeIndex: 2,
    error: { key: 'duplicate', params: {} },
  });

  it('stores the text and resets selection, pending delete, highlight and error', () => {
    const { state } = run(stateful, [{ type: 'INPUT', text: 'xy' }]);
    expect(state).toMatchObject({
      draft: 'xy',
      open: true,
      activeIndex: null,
      selection: [],
      pendingDelete: null,
      error: null,
    });
  });

  it('keeps the popup closed with openOnType false', () => {
    const { state } = run(
      stateWith([]),
      [{ type: 'INPUT', text: 'x' }],
      makeConfig({ openOnType: false }),
    );
    expect(state.open).toBe(false);
  });

  it('does not split literal text', () => {
    const { state } = run(stateWith([]), [{ type: 'INPUT', text: 'a,b', literal: true }]);
    expect(state.tags).toEqual([]);
    expect(state.draft).toBe('a,b');
  });

  it('is ignored when readOnly', () => {
    const before = stateWith([]);
    expect(run(before, [{ type: 'INPUT', text: 'x' }], makeConfig({ readOnly: true })).state).toBe(
      before,
    );
  });

  it('is accepted at maxTags with replace-last and blocked with block', () => {
    const base = makeConfig().pipeline;
    const pipeline = { ...base, maxTags: 1 };
    const full = stateWith(['a']);
    const replace = makeConfig({ pipeline, maxTagsBehavior: 'replace-last' });
    expect(run(full, [{ type: 'INPUT', text: 'x' }], replace).state.draft).toBe('x');
    expect(run(full, [{ type: 'INPUT', text: 'x' }], makeConfig({ pipeline })).state).toBe(full);
  });

  it('keeps only the remainder when the delimiters complete nothing', () => {
    for (const [text, draft] of [
      [',', ''],
      [',,', ''],
      [' , x', ' x'],
    ] as const) {
      const { state, effects } = run(stateWith(['a'], { selection: ['a'] }), [
        { type: 'INPUT', text },
      ]);
      expect(labels(state)).toEqual(['a']);
      expect(state.draft).toBe(draft);
      expect(state.selection).toEqual([]);
      expect(state.open).toBe(true);
      expect(ofType(effects, 'change')).toEqual([]);
    }
  });

  it('commits complete pieces with the typed source and keeps the remainder', () => {
    const { state, effects } = run(stateWith([], { open: true }), [
      { type: 'INPUT', text: 'a, b,c' },
    ]);
    expect(labels(state)).toEqual(['a', 'b']);
    expect(state.draft).toBe('c');
    expect(ofType(effects, 'add').map((e) => e.source)).toEqual(['typed', 'typed']);
    expect(ofType(effects, 'change')[0]?.detail.reason).toBe('paste');
  });

  it('does not split while composing but splits after the composition ends', () => {
    const composing = run(stateWith([]), [
      { type: 'COMPOSE_START' },
      { type: 'INPUT', text: 'a,' },
    ]).state;
    expect(composing.draft).toBe('a,');
    expect(
      labels(run(composing, [{ type: 'COMPOSE_END' }, { type: 'INPUT', text: 'a,' }]).state),
    ).toEqual(['a']);
  });

  it('uses the configured delimiters, including multi-character ones', () => {
    const { state } = run(
      stateWith([]),
      [{ type: 'INPUT', text: 'a; b;' }],
      makeConfig({ delimiters: ['; ', ';'] }),
    );
    expect(labels(state)).toEqual(['a', 'b']);
    expect(state.draft).toBe('');
  });
});
