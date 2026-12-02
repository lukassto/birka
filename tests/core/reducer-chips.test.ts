import { describe, expect, it } from 'vitest';
import type { ChipTarget } from '../../src/core/state';
import type { Tag } from '../../src/core/types';
import { makeConfig, ofType, run, stateWith } from './helpers';

const chipFocus = (id: string) => ({ zone: 'chip', id }) as const;

describe('FOCUS_CHIP target resolution', () => {
  const tags = ['a', 'b', 'c'];
  const focusFrom = (from: string | null, target: ChipTarget) =>
    run(stateWith(tags, from === null ? {} : { focus: chipFocus(from) }), [
      { type: 'FOCUS_CHIP', target },
    ]);

  it.each<[string | null, ChipTarget, string | null]>([
    [null, 'first', 'a'],
    [null, 'last', 'c'],
    ['b', 'first', 'a'],
    ['b', 'last', 'c'],
    ['b', 'prev', 'a'],
    ['b', 'next', 'c'],
    ['a', 'prev', 'a'],
    ['c', 'next', null],
    [null, 'next', 'a'],
    [null, 'prev', 'a'],
    ['a', { id: 'c' }, 'c'],
    ['a', { id: 'missing' }, null],
  ])('from %s target %j focuses %s', (from, target, expected) => {
    const { state, effects } = focusFrom(from, target);
    if (expected === null) {
      expect(state.focus).toEqual({ zone: 'input' });
      expect(ofType(effects, 'focus')).toEqual([{ type: 'focus', target: 'input' }]);
    } else {
      expect(state.focus).toEqual(chipFocus(expected));
      expect(ofType(effects, 'focus')).toEqual([{ type: 'focus', target: { chip: expected } }]);
    }
  });

  it('falls back to the input when there are no chips', () => {
    expect(run(stateWith([]), [{ type: 'FOCUS_CHIP', target: 'first' }]).state.focus).toEqual({
      zone: 'input',
    });
    expect(run(stateWith([]), [{ type: 'FOCUS_CHIP', target: 'last' }]).state.focus).toEqual({
      zone: 'input',
    });
  });

  it('closes the popup and resets highlight and pending delete when a chip takes focus', () => {
    const { state } = run(stateWith(tags, { open: true, activeIndex: 2, pendingDelete: 'c' }), [
      { type: 'FOCUS_CHIP', target: 'first' },
    ]);
    expect(state).toMatchObject({ open: false, activeIndex: null, pendingDelete: null });
  });

  it('FOCUS_INPUT keeps the popup state and clears the pending delete', () => {
    const { state, effects } = run(
      stateWith(tags, { open: true, activeIndex: 1, pendingDelete: 'c', focus: chipFocus('a') }),
      [{ type: 'FOCUS_INPUT' }],
    );
    expect(state).toMatchObject({
      focus: { zone: 'input' },
      open: true,
      activeIndex: 1,
      pendingDelete: null,
    });
    expect(ofType(effects, 'focus')).toEqual([{ type: 'focus', target: 'input' }]);
  });
});

describe('SELECT_CHIPS', () => {
  const s = stateWith(['a', 'b', 'c']);

  it('all selects every chip in order and announces the count', () => {
    const { state, effects } = run(s, [{ type: 'SELECT_CHIPS', mode: 'all' }]);
    expect(state.selection).toEqual(['a', 'b', 'c']);
    expect(effects).toEqual([
      { type: 'announce', ref: { key: 'tagsSelected', params: { count: 3 } } },
    ]);
  });

  it('clear empties the selection without effects', () => {
    const { state, effects } = run(stateWith(['a'], { selection: ['a'] }), [
      { type: 'SELECT_CHIPS', mode: 'clear' },
    ]);
    expect(state.selection).toEqual([]);
    expect(effects).toEqual([]);
  });

  it('toggle adds then removes an explicit id and keeps the others', () => {
    const added = run(stateWith(['a', 'b'], { selection: ['b'] }), [
      { type: 'SELECT_CHIPS', mode: 'toggle', id: 'a' },
    ]);
    expect(added.state.selection).toEqual(['b', 'a']);
    const removed = run(added.state, [{ type: 'SELECT_CHIPS', mode: 'toggle', id: 'b' }]);
    expect(removed.state.selection).toEqual(['a']);
  });

  it('toggle uses the focused chip when no id is given', () => {
    const { state } = run(stateWith(['a', 'b'], { focus: chipFocus('b') }), [
      { type: 'SELECT_CHIPS', mode: 'toggle' },
    ]);
    expect(state.selection).toEqual(['b']);
  });

  it('toggle without id and without a focused chip changes nothing', () => {
    const before = stateWith(['a'], { focus: { zone: 'input' } });
    expect(run(before, [{ type: 'SELECT_CHIPS', mode: 'toggle' }]).state).toBe(before);
  });
});

describe('EXTEND_SELECTION', () => {
  it('selects the origin and the neighbour and moves focus there', () => {
    const { state, effects } = run(stateWith(['a', 'b', 'c'], { focus: chipFocus('b') }), [
      { type: 'EXTEND_SELECTION', direction: 'next' },
    ]);
    expect(state.selection).toEqual(['b', 'c']);
    expect(state.focus).toEqual(chipFocus('c'));
    expect(effects).toEqual([{ type: 'focus', target: { chip: 'c' } }]);
  });

  it('extends backwards and does not duplicate ids', () => {
    const { state } = run(stateWith(['a', 'b', 'c'], { focus: chipFocus('c') }), [
      { type: 'EXTEND_SELECTION', direction: 'prev' },
      { type: 'EXTEND_SELECTION', direction: 'prev' },
    ]);
    expect(state.selection).toEqual(['c', 'b', 'a']);
    expect(state.focus).toEqual(chipFocus('a'));
  });

  it('keeps an existing selection and appends to it', () => {
    const { state } = run(stateWith(['a', 'b', 'c'], { focus: chipFocus('b'), selection: ['a'] }), [
      { type: 'EXTEND_SELECTION', direction: 'next' },
    ]);
    expect(state.selection).toEqual(['a', 'b', 'c']);
  });

  it('does nothing at the end of the list or without a focused chip', () => {
    const atEnd = stateWith(['a', 'b'], { focus: chipFocus('b') });
    const out = run(atEnd, [{ type: 'EXTEND_SELECTION', direction: 'next' }]);
    expect(out.state).toBe(atEnd);
    expect(out.effects).toEqual([]);
    const none = stateWith(['a', 'b']);
    expect(run(none, [{ type: 'EXTEND_SELECTION', direction: 'next' }]).state).toBe(none);
  });
});

describe('COPY_SELECTION', () => {
  it('joins the selected labels in list order with copyJoin', () => {
    const { effects } = run(
      stateWith(['a', 'b', 'c'], { selection: ['c', 'a'] }),
      [{ type: 'COPY_SELECTION', cut: false }],
      makeConfig({ copyJoin: ' | ' }),
    );
    expect(effects).toEqual([{ type: 'copy', text: 'a | c' }]);
  });

  it('prefers the selection over the focused chip', () => {
    const { effects } = run(stateWith(['a', 'b'], { selection: ['a'], focus: chipFocus('b') }), [
      { type: 'COPY_SELECTION', cut: false },
    ]);
    expect(ofType(effects, 'copy')[0]?.text).toBe('a');
  });

  it('falls back to the focused chip', () => {
    const { effects } = run(stateWith(['a', 'b'], { focus: chipFocus('b') }), [
      { type: 'COPY_SELECTION', cut: false },
    ]);
    expect(ofType(effects, 'copy')[0]?.text).toBe('b');
  });

  it('copies nothing without selection or focused chip', () => {
    expect(run(stateWith(['a']), [{ type: 'COPY_SELECTION', cut: false }]).effects).toEqual([]);
  });

  it('copies nothing when the focused chip is gone', () => {
    const out = run(stateWith(['a'], { focus: chipFocus('zz') }), [
      { type: 'COPY_SELECTION', cut: false },
    ]);
    expect(out.effects).toEqual([]);
  });
});

describe('EDIT_START, EDIT_CHANGE, EDIT_CANCEL', () => {
  it('EDIT_START opens the edit with the label, clears the error and announces', () => {
    const { state, effects } = run(
      stateWith(['a'], { error: { key: 'duplicate', params: {} } }),
      [{ type: 'EDIT_START', id: 'a' }],
      makeConfig({ editable: true }),
    );
    expect(state.editing).toEqual({ id: 'a', text: 'a' });
    expect(state.error).toBeNull();
    expect(effects).toEqual([
      { type: 'announce', ref: { key: 'editStart', params: { label: 'a' } } },
    ]);
  });

  it.each([{ editable: false }, { disabled: true }, { readOnly: true }])(
    'EDIT_START is a no-op when %o',
    (over) => {
      const before = stateWith(['a']);
      const out = run(before, [{ type: 'EDIT_START', id: 'a' }], makeConfig(over));
      expect(out.state).toBe(before);
      expect(out.effects).toEqual([]);
    },
  );

  it('EDIT_START ignores an unknown id', () => {
    const before = stateWith(['a']);
    expect(run(before, [{ type: 'EDIT_START', id: 'zz' }]).state).toBe(before);
  });

  it('EDIT_CHANGE updates the text and clears the error', () => {
    const { state } = run(
      stateWith(['a'], {
        editing: { id: 'a', text: 'a' },
        error: { key: 'duplicate', params: {} },
      }),
      [{ type: 'EDIT_CHANGE', text: 'ab' }],
    );
    expect(state.editing).toEqual({ id: 'a', text: 'ab' });
    expect(state.error).toBeNull();
  });

  it('EDIT_CHANGE without an edit changes nothing', () => {
    const before = stateWith(['a'], { error: { key: 'duplicate', params: {} } });
    expect(run(before, [{ type: 'EDIT_CHANGE', text: 'x' }]).state).toBe(before);
  });

  it('EDIT_CANCEL ends the edit, announces and refocuses the chip', () => {
    const { state, effects } = run(
      stateWith(['a'], {
        editing: { id: 'a', text: 'x' },
        error: { key: 'duplicate', params: {} },
      }),
      [{ type: 'EDIT_CANCEL' }],
    );
    expect(state.editing).toBeNull();
    expect(state.error).toBeNull();
    expect(effects).toEqual([
      { type: 'announce', ref: { key: 'editCancel', params: {} } },
      { type: 'focus', target: { chip: 'a' } },
    ]);
  });

  it('EDIT_CANCEL without an edit announces but does not move focus', () => {
    const { effects } = run(stateWith(['a']), [{ type: 'EDIT_CANCEL' }]);
    expect(effects).toEqual([{ type: 'announce', ref: { key: 'editCancel', params: {} } }]);
  });
});

describe('EDIT_COMMIT', () => {
  const edit = (tags: (string | Tag)[], text: string, refocus = true, over = {}) => {
    const list = tags.map((t) => (typeof t === 'string' ? { id: t, label: t } : t));
    return run(
      { ...stateWith([]), tags: list, editing: { id: list[0]!.id, text } },
      [{ type: 'EDIT_COMMIT', refocus }],
      makeConfig({ editable: true, ...over }),
    );
  };

  it('without an edit or with a vanished tag only leaves edit mode', () => {
    const noEdit = run(stateWith(['a']), [{ type: 'EDIT_COMMIT', refocus: true }]);
    expect(noEdit.state.editing).toBeNull();
    expect(noEdit.effects).toEqual([]);
    const gone = run(stateWith(['a'], { editing: { id: 'zz', text: 'q' } }), [
      { type: 'EDIT_COMMIT', refocus: true },
    ]);
    expect(gone.state.editing).toBeNull();
    expect(gone.state.tags).toHaveLength(1);
    expect(gone.effects).toEqual([]);
  });

  it('replaces the tag in place and emits edit, change and announce in that order', () => {
    const { state, effects } = edit(['a', 'b'], '  alpha  ');
    expect(state.tags).toEqual([
      { id: 'alpha', label: 'alpha' },
      { id: 'b', label: 'b' },
    ]);
    expect(state.editing).toBeNull();
    expect(state.error).toBeNull();
    const next = { id: 'alpha', label: 'alpha' };
    const previous = { id: 'a', label: 'a' };
    expect(effects).toEqual([
      { type: 'edit', previous, next },
      {
        type: 'change',
        tags: state.tags,
        detail: { reason: 'edit', added: [next], removed: [previous] },
      },
      { type: 'announce', ref: { key: 'editCommit', params: { label: 'alpha' } } },
      { type: 'focus', target: { chip: 'alpha' } },
    ]);
  });

  it('does not focus the chip without refocus', () => {
    const { effects } = edit(['a'], 'alpha', false);
    expect(ofType(effects, 'focus')).toEqual([]);
  });

  it('collapses inner whitespace through the transform', () => {
    expect(edit(['a'], 'x   y').state.tags[0]?.label).toBe('x y');
  });

  it('keeps a custom id and its other fields', () => {
    const { state } = edit([{ id: 'id-1', label: 'a', description: 'd', created: true }], 'alpha');
    expect(state.tags[0]).toEqual({ id: 'id-1', label: 'alpha', description: 'd', created: true });
  });

  it('derives a unique id from the label for ids that follow the label', () => {
    const tags: Tag[] = [
      { id: 'a~2', label: 'a' },
      { id: 'x', label: 'x', value: 'other' },
    ];
    expect(edit(tags, 'x').state.tags[0]?.id).toBe('x~2');
  });

  it('does not treat a longer label prefix as label-derived', () => {
    const tags: Tag[] = [{ id: 'ab~2', label: 'a' }];
    expect(edit(tags, 'z').state.tags[0]?.id).toBe('ab~2');
  });

  it('writes the edited text into value when the tag had a value', () => {
    const { state } = edit([{ id: 'a', label: 'a', value: 'va' }], 'alpha');
    expect(state.tags[0]).toEqual({ id: 'alpha', label: 'alpha', value: 'alpha' });
  });

  it('prefers a value produced by the transform when the tag had a value', () => {
    const base = makeConfig().pipeline;
    const { state } = edit([{ id: 'a', label: 'a', value: 'va' }], 'alpha', true, {
      pipeline: {
        ...base,
        transform: (raw: string) => ({ id: '', label: raw, value: `v-${raw}` }),
      },
    });
    expect(state.tags[0]?.value).toBe('v-alpha');
  });

  it('drops the value when the tag had none, even if the transform produces one', () => {
    const base = makeConfig().pipeline;
    const { state } = edit(['a'], 'alpha', true, {
      pipeline: {
        ...base,
        transform: (raw: string) => ({ id: '', label: raw, value: `v-${raw}` }),
      },
    });
    expect(state.tags[0]).toEqual({ id: 'alpha', label: 'alpha' });
  });

  it('allows the old key of the edited tag but rejects the key of another tag', () => {
    expect(edit(['a', 'b'], 'A').state.tags[0]?.label).toBe('A');
    const rejected = edit(['a', 'b'], 'B');
    expect(rejected.state.tags.map((t) => t.label)).toEqual(['a', 'b']);
    expect(rejected.state.editing).toEqual({ id: 'a', text: 'B' });
    expect(rejected.state.error).toEqual({ key: 'duplicate', params: { label: 'B' } });
    expect(rejected.effects.filter((e) => e.type === 'reject')).toEqual([
      { type: 'reject', raw: 'B', reason: 'duplicate', count: 1 },
    ]);
  });

  it('rejects text below minLength and keeps the edit open', () => {
    const base = makeConfig().pipeline;
    const out = edit(['abc'], 'x', true, { pipeline: { ...base, minLength: 2 } });
    expect(out.state.editing).not.toBeNull();
    expect(out.state.error).toEqual({ key: 'tooShort', params: { min: 2 } });
    expect(ofType(out.effects, 'reject')).toEqual([
      { type: 'reject', raw: 'x', reason: 'length', count: 1 },
    ]);
    expect(ofType(out.effects, 'focus')).toEqual([]);
  });

  it('does not count the edited tag against maxTags', () => {
    const base = makeConfig().pipeline;
    const out = edit(['a', 'b'], 'alpha', true, { pipeline: { ...base, maxTags: 2 } });
    expect(out.state.tags[0]?.label).toBe('alpha');
  });

  it('does not mark the edited tag as created', () => {
    expect(edit(['a'], 'alpha').state.tags[0]).not.toHaveProperty('created');
  });

  describe('unchanged or empty text', () => {
    it('cancels quietly when the trimmed text equals the label', () => {
      const out = edit(['a'], ' a ');
      expect(out.state.tags).toEqual([{ id: 'a', label: 'a' }]);
      expect(out.state.editing).toBeNull();
      expect(out.effects.slice(-2)).toEqual([
        { type: 'announce', ref: { key: 'editCancel', params: {} } },
        { type: 'focus', target: { chip: 'a' } },
      ]);
      expect(ofType(out.effects, 'change')).toEqual([]);
    });

    it('cancels an empty edit by default', () => {
      const out = edit(['a'], '   ', false);
      expect(out.state.tags).toHaveLength(1);
      expect(ofType(out.effects, 'announce').at(-1)?.ref.key).toBe('editCancel');
      expect(ofType(out.effects, 'remove')).toEqual([]);
    });

    it('removes the tag with removeOnEmptyEdit and refocuses the removed chip id', () => {
      const out = edit(['a', 'b'], '', true, { removeOnEmptyEdit: true });
      expect(out.state.tags).toEqual([{ id: 'b', label: 'b' }]);
      expect(out.state.editing).toBeNull();
      expect(out.effects.slice(-3)).toEqual([
        { type: 'remove', tag: { id: 'a', label: 'a' }, source: 'edit' },
        {
          type: 'change',
          tags: [{ id: 'b', label: 'b' }],
          detail: { reason: 'remove', removed: [{ id: 'a', label: 'a' }] },
        },
        { type: 'focus', target: { chip: 'a' } },
      ]);
    });
  });
});
