import { describe, expect, it } from 'vitest';
import { isOpen } from '../../src/core/state';
import { makeConfig, ofType, optionsFor, run, stateWith } from './helpers';

const labels = (s: { tags: { label: string }[] }) => s.tags.map((t) => t.label);

describe('INPUT and open state', () => {
  it('opens on typing and the popup is only effectively open when options exist', () => {
    const { state } = run(stateWith([]), [{ type: 'INPUT', text: 're' }]);
    expect(state.open).toBe(true);
    expect(isOpen(state, optionsFor(['React'], 're'))).toBe(true);
    expect(isOpen(state, optionsFor(['Vue'], 're'))).toBe(false);
    expect(isOpen(state, optionsFor(['Vue'], 're', true))).toBe(true);
  });

  it('splits delimiters that arrive through input events and keeps the remainder', () => {
    const { state, effects } = run(stateWith([]), [{ type: 'INPUT', text: 'a,b,c' }]);
    expect(labels(state)).toEqual(['a', 'b']);
    expect(state.draft).toBe('c');
    expect(ofType(effects, 'change')).toHaveLength(1);
  });

  it('does not split while composing', () => {
    const { state } = run(stateWith([]), [
      { type: 'COMPOSE_START' },
      { type: 'INPUT', text: 'a,b' },
    ]);
    expect(state.tags).toHaveLength(0);
    expect(state.draft).toBe('a,b');
  });

  it('blocks input at maxTags and ignores it when disabled', () => {
    const cfg = makeConfig({ pipeline: { ...makeConfig().pipeline, maxTags: 1 } });
    expect(run(stateWith(['a']), [{ type: 'INPUT', text: 'x' }], cfg).state.draft).toBe('');
    expect(
      run(stateWith([]), [{ type: 'INPUT', text: 'x' }], makeConfig({ disabled: true })).state
        .draft,
    ).toBe('');
  });
});

describe('MOVE_ACTIVE', () => {
  const cfg = makeConfig({ options: optionsFor(['a', 'b', 'c']) });
  const move = (
    from: number | null,
    m: 'next' | 'prev' | 'first' | 'last' | 'pageDown' | 'pageUp',
    c = cfg,
  ) =>
    run(stateWith([], { activeIndex: from }), [{ type: 'MOVE_ACTIVE', move: m }], c).state
      .activeIndex;

  it('wraps around', () => {
    expect(move(null, 'next')).toBe(0);
    expect(move(2, 'next')).toBe(0);
    expect(move(0, 'prev')).toBe(2);
    expect(move(null, 'prev')).toBe(2);
    expect(move(1, 'first')).toBe(0);
    expect(move(1, 'last')).toBe(2);
    expect(move(0, 'pageDown')).toBe(2);
    expect(move(2, 'pageUp')).toBe(0);
    expect(move(null, 'pageUp')).toBe(2);
  });

  it('clamps without loop and skips disabled options', () => {
    expect(move(2, 'next', { ...cfg, loop: false })).toBe(2);
    const opts = optionsFor(['a', 'b', 'c']).map((o, i) =>
      i === 1 ? { ...o, tag: { ...o.tag, disabled: true } } : o,
    );
    expect(move(0, 'next', { ...cfg, options: opts })).toBe(2);
  });

  it('stays null with zero options', () => {
    expect(move(null, 'next', { ...cfg, options: [] })).toBeNull();
  });
});

describe('selecting and committing', () => {
  it('SELECT_ACTIVE adds the option, clears the draft and closes unless closeOnSelect is false', () => {
    const cfg = makeConfig({ options: optionsFor(['React', 'Redux'], 're') });
    const base = stateWith([], { draft: 're', open: true, activeIndex: 1 });
    const closed = run(base, [{ type: 'SELECT_ACTIVE' }], cfg).state;
    expect(labels(closed)).toEqual(['Redux']);
    expect(closed).toMatchObject({ draft: '', open: false, activeIndex: null });
    const open = run(base, [{ type: 'SELECT_ACTIVE' }], { ...cfg, closeOnSelect: false }).state;
    expect(open.open).toBe(true);
  });

  it('SELECT_ACTIVE without a highlight commits the draft; strict mode needs an exact option', () => {
    const base = stateWith([], { draft: 'new' });
    expect(labels(run(base, [{ type: 'SELECT_ACTIVE' }]).state)).toEqual(['new']);
    const base2 = makeConfig();
    const known = new Map(optionsFor(['React']).map((o) => [base2.pipeline.getKey(o.tag), o.tag]));
    const strict = makeConfig({
      allowCreate: false,
      options: optionsFor(['React']),
      pipeline: { ...base2.pipeline, lookup: (c) => known.get(base2.pipeline.getKey(c)) },
    });
    const rejected = run(stateWith([], { draft: 'nope' }), [{ type: 'COMMIT_DRAFT' }], strict);
    expect(rejected.state.tags).toHaveLength(0);
    expect(ofType(rejected.effects, 'reject')[0]?.reason).toBe('not-allowed');
    expect(
      labels(run(stateWith([], { draft: 'react' }), [{ type: 'COMMIT_DRAFT' }], strict).state),
    ).toEqual(['React']);
  });

  it('create option commits the draft as created tag', () => {
    const cfg = makeConfig({ options: optionsFor(['React'], 'zz', true) });
    const { state } = run(
      stateWith([], { draft: 'zz' }),
      [{ type: 'SELECT_OPTION', index: 0 }],
      cfg,
    );
    expect(state.tags[0]).toMatchObject({ label: 'zz', created: true });
  });

  it('COMMIT_DRAFT is a no-op while composing (and works after COMPOSE_END)', () => {
    const base = stateWith([], { draft: 'x' });
    const composing = run(base, [{ type: 'COMPOSE_START' }, { type: 'COMMIT_DRAFT' }]).state;
    expect(composing.tags).toHaveLength(0);
    expect(
      run(base, [{ type: 'COMPOSE_START' }, { type: 'COMPOSE_END' }, { type: 'COMMIT_DRAFT' }])
        .state.tags,
    ).toHaveLength(1);
  });

  it('keeps rejected text in the draft with an error and flashes the existing chip', () => {
    const { state, effects } = run(stateWith(['React'], { draft: 'react' }), [
      { type: 'COMMIT_DRAFT' },
    ]);
    expect(state.draft).toBe('react');
    expect(state.error?.key).toBe('duplicate');
    expect(state.flashId).toBe('React');
    expect(ofType(effects, 'duplicate')).toHaveLength(1);
    expect(run(state, [{ type: 'INPUT', text: 'reactx' }]).state.error).toBeNull();
  });

  it('COMMIT_MANY gives one change and one announce effect and reports skipped items', () => {
    const cfg = makeConfig({
      maxPasteItems: 3,
      pipeline: { ...makeConfig().pipeline, maxTags: 10 },
    });
    const { state, effects } = run(
      stateWith(['a']),
      [{ type: 'COMMIT_MANY', texts: ['a', 'b', 'c', 'd', 'e'], source: 'paste' }],
      cfg,
    );
    expect(labels(state)).toEqual(['a', 'b', 'c']);
    expect(ofType(effects, 'change')).toHaveLength(1);
    expect(ofType(effects, 'announce')).toHaveLength(1);
    expect(ofType(effects, 'reject').map((r) => r.reason)).toEqual(['duplicate', 'max', 'max']);
  });

  it('announces that the maximum is reached and replace-last swaps the last tag', () => {
    const base = makeConfig().pipeline;
    const max = makeConfig({ pipeline: { ...base, maxTags: 2 } });
    const full = run(stateWith(['a'], { draft: 'b' }), [{ type: 'COMMIT_DRAFT' }], max);
    expect(ofType(full.effects, 'announce').map((a) => a.ref.key)).toContain('maxReached');
    const replace = run(stateWith(['a', 'b'], { draft: 'c' }), [{ type: 'COMMIT_DRAFT' }], {
      ...max,
      maxTagsBehavior: 'replace-last',
    });
    expect(labels(replace.state)).toEqual(['a', 'c']);
  });

  it('closes the popup after a bulk commit and ignores commits when read-only', () => {
    expect(
      run(stateWith([], { open: true }), [
        { type: 'COMMIT_MANY', texts: ['a', 'b'], source: 'paste' },
      ]).state.open,
    ).toBe(false);
    const ro = makeConfig({ readOnly: true });
    expect(
      run(stateWith([], { draft: 'a' }), [{ type: 'COMMIT_MANY', texts: ['a'], source: 'api' }], ro)
        .state.tags,
    ).toHaveLength(0);
  });
});

describe('removal and chip focus', () => {
  it('Backspace on an empty draft first selects the last chip, then removes it', () => {
    const first = run(stateWith(['a', 'b']), [{ type: 'BACKSPACE_EMPTY' }]);
    expect(first.state.pendingDelete).toBe('b');
    expect(first.state.tags).toHaveLength(2);
    const second = run(first.state, [{ type: 'BACKSPACE_EMPTY' }]);
    expect(labels(second.state)).toEqual(['a']);
    const direct = run(
      stateWith(['a', 'b']),
      [{ type: 'BACKSPACE_EMPTY' }],
      makeConfig({ backspaceRemovesImmediately: true }),
    );
    expect(labels(direct.state)).toEqual(['a']);
  });

  it('typing text never touches chips', () => {
    const { state } = run(stateWith(['a'], { pendingDelete: 'a' }), [{ type: 'INPUT', text: 'x' }]);
    expect(state.tags).toHaveLength(1);
    expect(state.pendingDelete).toBeNull();
  });

  it.each([
    ['b', 'c', ['a', 'c']],
    ['c', 'b', ['a', 'b']],
  ])('REMOVE %s moves focus to %s', (id, focus, rest) => {
    const { state, effects } = run(stateWith(['a', 'b', 'c']), [
      { type: 'REMOVE', id, source: 'delete' },
    ]);
    expect(labels(state)).toEqual(rest);
    expect(ofType(effects, 'focus')[0]?.target).toEqual({ chip: focus });
  });

  it('REMOVE of the only chip focuses the input; disabled chips stay', () => {
    expect(
      ofType(
        run(stateWith(['a']), [{ type: 'REMOVE', id: 'a', source: 'delete' }]).effects,
        'focus',
      )[0]?.target,
    ).toBe('input');
    const locked = stateWith([]);
    locked.tags = [{ id: 'a', label: 'a', disabled: true }];
    expect(run(locked, [{ type: 'REMOVE', id: 'a', source: 'button' }]).state.tags).toHaveLength(1);
  });

  it('select all then REMOVE_SELECTED removes everything with one change', () => {
    const { state, effects } = run(stateWith(['a', 'b']), [
      { type: 'SELECT_CHIPS', mode: 'all' },
      { type: 'REMOVE_SELECTED' },
    ]);
    expect(state.tags).toHaveLength(0);
    expect(ofType(effects, 'change')).toHaveLength(1);
  });

  it('CLEAR removes all, RESET restores tags', () => {
    expect(run(stateWith(['a', 'b']), [{ type: 'CLEAR' }]).state.tags).toHaveLength(0);
    const reset = run(stateWith(['a'], { draft: 'x' }), [
      { type: 'RESET', tags: stateWith(['z']).tags },
    ]);
    expect(labels(reset.state)).toEqual(['z']);
    expect(reset.state.draft).toBe('');
    expect(ofType(reset.effects, 'change')[0]?.detail.reason).toBe('reset');
  });

  it('moves chip focus, extends and toggles selection, copies labels', () => {
    const s = stateWith(['a', 'b', 'c']);
    const afterLast = run(s, [{ type: 'FOCUS_CHIP', target: 'last' }]);
    expect(afterLast.state.focus).toEqual({ zone: 'chip', id: 'c' });
    expect(
      ofType(run(afterLast.state, [{ type: 'FOCUS_CHIP', target: 'next' }]).effects, 'focus')[0]
        ?.target,
    ).toBe('input');
    const ext = run(s, [
      { type: 'FOCUS_CHIP', target: 'first' },
      { type: 'EXTEND_SELECTION', direction: 'next' },
      { type: 'COPY_SELECTION', cut: false },
    ]);
    expect(ext.state.selection).toEqual(['a', 'b']);
    expect(ofType(ext.effects, 'copy')[0]?.text).toBe('a, b');
    const toggled = run(s, [
      { type: 'SELECT_CHIPS', mode: 'toggle', id: 'a' },
      { type: 'SELECT_CHIPS', mode: 'toggle', id: 'a' },
    ]);
    expect(toggled.state.selection).toEqual([]);
    expect(
      run(s, [
        { type: 'FOCUS_CHIP', target: { id: 'b' } },
        { type: 'FOCUS_CHIP', target: 'prev' },
      ]).state.focus,
    ).toEqual({ zone: 'chip', id: 'a' });
  });
});

describe('SYNC, BLUR and misc', () => {
  it('SYNC with equal tags keeps draft and selection', () => {
    const s = stateWith(['a', 'b'], { draft: 'typing', selection: ['a'] });
    const { state } = run(s, [{ type: 'SYNC', tags: stateWith(['a', 'b']).tags }]);
    expect(state).toMatchObject({ draft: 'typing', selection: ['a'] });
    expect(run(s, [{ type: 'SYNC', tags: stateWith(['b']).tags }]).state.selection).toEqual([]);
  });

  it('BLUR closes, clears selection and commits the draft with addOnBlur', () => {
    const s = stateWith(['a'], { draft: 'x', open: true, selection: ['a'] });
    expect(run(s, [{ type: 'BLUR' }]).state).toMatchObject({
      open: false,
      selection: [],
      draft: 'x',
    });
    expect(labels(run(s, [{ type: 'BLUR' }], makeConfig({ addOnBlur: true })).state)).toEqual([
      'a',
      'x',
    ]);
  });

  it('CLEAR_DRAFT, OPEN and CLOSE manage popup state and emit derived effects', () => {
    const cfg = makeConfig({ options: optionsFor(['a', 'b']) });
    const opened = run(stateWith([]), [{ type: 'OPEN', reason: 'arrow', highlight: 'last' }], cfg);
    expect(opened.state).toMatchObject({ open: true, activeIndex: 1 });
    expect(ofType(opened.effects, 'openChange')[0]).toMatchObject({ open: true, reason: 'arrow' });
    expect(ofType(opened.effects, 'highlight')[0]?.option?.tag.label).toBe('b');
    expect(run(opened.state, [{ type: 'CLOSE', reason: 'escape' }]).state.open).toBe(false);
    const cleared = run(stateWith([], { draft: 'x', open: true }), [{ type: 'CLEAR_DRAFT' }]);
    expect(ofType(cleared.effects, 'inputChange')[0]).toMatchObject({ text: '', reason: 'clear' });
    expect(
      run(stateWith([], { flashId: 'a' }), [{ type: 'CLEAR_FLASH' }]).state.flashId,
    ).toBeNull();
    expect(
      run(
        stateWith([]),
        [{ type: 'OPEN', reason: 'focus', highlight: 'none' }],
        makeConfig({ readOnly: true }),
      ).state.open,
    ).toBe(false);
    expect(run(stateWith([]), [{ type: 'SET_ACTIVE', index: 1 }]).state.activeIndex).toBe(1);
  });
});

describe('editing', () => {
  it('starts, commits in place, label-derived ids follow the label, and announces', () => {
    const { state, effects } = run(stateWith(['a', 'b']), [
      { type: 'EDIT_START', id: 'a' },
      { type: 'EDIT_CHANGE', text: 'alpha' },
      { type: 'EDIT_COMMIT', refocus: true },
    ]);
    expect(state.tags[0]).toMatchObject({ id: 'alpha', label: 'alpha' });
    expect(state.editing).toBeNull();
    expect(ofType(effects, 'edit')).toHaveLength(1);
    expect(ofType(effects, 'change')[0]?.detail.reason).toBe('edit');
  });

  it('rejects a duplicate target and stays in edit mode, cancel restores the label', () => {
    const s = run(stateWith(['a', 'b']), [
      { type: 'EDIT_START', id: 'a' },
      { type: 'EDIT_CHANGE', text: 'B' },
      { type: 'EDIT_COMMIT', refocus: true },
    ]);
    expect(s.state.editing).not.toBeNull();
    expect(s.state.error?.key).toBe('duplicate');
    const cancelled = run(s.state, [{ type: 'EDIT_CANCEL' }]);
    expect(labels(cancelled.state)).toEqual(['a', 'b']);
    expect(cancelled.state.editing).toBeNull();
  });

  it('empty commit cancels, or removes with removeOnEmptyEdit; unchanged text is quiet', () => {
    const empty = [
      { type: 'EDIT_START', id: 'a' },
      { type: 'EDIT_CHANGE', text: ' ' },
      { type: 'EDIT_COMMIT', refocus: false },
    ] as const;
    expect(run(stateWith(['a']), [...empty]).state.tags).toHaveLength(1);
    expect(
      run(stateWith(['a']), [...empty], makeConfig({ removeOnEmptyEdit: true })).state.tags,
    ).toHaveLength(0);
    expect(
      ofType(
        run(stateWith(['a']), [
          { type: 'EDIT_START', id: 'a' },
          { type: 'EDIT_COMMIT', refocus: false },
        ]).effects,
        'change',
      ),
    ).toHaveLength(0);
  });

  it('is off when not editable and a chip removal cancels its edit', () => {
    expect(
      run(stateWith(['a']), [{ type: 'EDIT_START', id: 'a' }], makeConfig({ editable: false }))
        .state.editing,
    ).toBeNull();
    expect(
      run(stateWith(['a']), [
        { type: 'EDIT_START', id: 'a' },
        { type: 'REMOVE', id: 'a', source: 'button' },
      ]).state.editing,
    ).toBeNull();
  });
});
