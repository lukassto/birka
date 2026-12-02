import { describe, expect, it } from 'vitest';
import { decideKey } from '../../src/core/keymap';
import type { KeyContext, KeyInfo } from '../../src/core/keymap';
import type { Action } from '../../src/core/state';

const key = (k: string, over: Partial<KeyInfo> = {}): KeyInfo => ({
  key: k,
  ctrlKey: false,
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
  delimiters: ['Enter', ','],
  tabBehavior: 'leave',
  editable: false,
  sinceCompositionEnd: Infinity,
  locked: false,
  chipId: undefined,
  ...over,
});
const act = (k: KeyInfo, c: KeyContext) => decideKey(k, c);

type Row = [string, KeyInfo, KeyContext, Action | 'native' | 'swallow', boolean?];

const rows: Row[] = [
  [
    'ArrowDown opens with first',
    key('ArrowDown'),
    ctx(),
    { type: 'OPEN', reason: 'arrow', highlight: 'first' },
  ],
  [
    'Alt+ArrowDown opens without highlight',
    key('ArrowDown', { altKey: true }),
    ctx(),
    { type: 'OPEN', reason: 'arrow', highlight: 'none' },
  ],
  [
    'ArrowUp opens with last',
    key('ArrowUp'),
    ctx(),
    { type: 'OPEN', reason: 'arrow', highlight: 'last' },
  ],
  [
    'ArrowDown moves when open',
    key('ArrowDown'),
    ctx({ open: true }),
    { type: 'MOVE_ACTIVE', move: 'next' },
  ],
  [
    'ArrowUp moves when open',
    key('ArrowUp'),
    ctx({ open: true }),
    { type: 'MOVE_ACTIVE', move: 'prev' },
  ],
  ['PageDown', key('PageDown'), ctx({ open: true }), { type: 'MOVE_ACTIVE', move: 'pageDown' }],
  ['PageUp', key('PageUp'), ctx({ open: true }), { type: 'MOVE_ACTIVE', move: 'pageUp' }],
  [
    'Ctrl+Home',
    key('Home', { ctrlKey: true }),
    ctx({ open: true }),
    { type: 'MOVE_ACTIVE', move: 'first' },
  ],
  [
    'Ctrl+End',
    key('End', { metaKey: true }),
    ctx({ open: true }),
    { type: 'MOVE_ACTIVE', move: 'last' },
  ],
  ['plain Home stays native', key('Home'), ctx({ open: true }), 'native'],
  ['plain End stays native', key('End'), ctx({ open: true }), 'native'],
  [
    'Enter selects the highlight',
    key('Enter'),
    ctx({ open: true, hasActive: true }),
    { type: 'SELECT_ACTIVE' },
  ],
  ['Enter commits the draft', key('Enter'), ctx({ draft: 'a' }), { type: 'COMMIT_DRAFT' }],
  ['Enter with empty draft submits the form', key('Enter'), ctx(), 'native'],
  [
    'Enter without Enter delimiter is native',
    key('Enter'),
    ctx({ draft: 'a', delimiters: [','] }),
    'native',
  ],
  ['comma commits the draft', key(','), ctx({ draft: 'a' }), { type: 'COMMIT_DRAFT' }],
  ['comma with empty draft is swallowed', key(','), ctx(), 'swallow'],
  [
    'Escape closes the popup',
    key('Escape'),
    ctx({ open: true }),
    { type: 'CLOSE', reason: 'escape' },
  ],
  ['Escape clears the draft', key('Escape'), ctx({ draft: 'a' }), { type: 'CLEAR_DRAFT' }],
  ['Escape with nothing to do is native', key('Escape'), ctx(), 'native'],
  ['Tab leaves by default', key('Tab'), ctx({ open: true, hasActive: true }), 'native'],
  [
    'Tab accepts the highlight when opted in',
    key('Tab'),
    ctx({ open: true, hasActive: true, tabBehavior: 'accept' }),
    { type: 'SELECT_ACTIVE' },
  ],
  [
    'Tab accept without highlight is native',
    key('Tab'),
    ctx({ open: true, tabBehavior: 'accept' }),
    'native',
  ],
  [
    'Tab as delimiter commits',
    key('Tab'),
    ctx({ draft: 'a', delimiters: ['Tab'] }),
    { type: 'COMMIT_DRAFT' },
  ],
  [
    'Backspace at start selects the last chip',
    key('Backspace'),
    ctx(),
    { type: 'BACKSPACE_EMPTY' },
  ],
  ['Backspace with draft text is native', key('Backspace'), ctx({ draft: 'a' }), 'native'],
  ['Backspace with no tags is native', key('Backspace'), ctx({ hasTags: false }), 'native'],
  [
    'Backspace with chips selected removes them',
    key('Backspace'),
    ctx({ selectionCount: 2 }),
    { type: 'REMOVE_SELECTED' },
  ],
  [
    'ArrowLeft at start focuses the last chip',
    key('ArrowLeft'),
    ctx(),
    { type: 'FOCUS_CHIP', target: 'last' },
  ],
  ['ArrowLeft inside text is native', key('ArrowLeft'), ctx({ caretAtStart: false }), 'native'],
  [
    'RTL: ArrowRight focuses the last chip',
    key('ArrowRight'),
    ctx({ dir: 'rtl' }),
    { type: 'FOCUS_CHIP', target: 'last' },
  ],
  ['RTL: ArrowLeft stays native', key('ArrowLeft'), ctx({ dir: 'rtl' }), 'native'],
  [
    'Ctrl+A on empty draft selects chips',
    key('a', { ctrlKey: true }),
    ctx(),
    { type: 'SELECT_CHIPS', mode: 'all' },
  ],
  [
    'Cmd+A with draft is native select-all',
    key('a', { metaKey: true }),
    ctx({ draft: 'x' }),
    'native',
  ],
  [
    'arrows clear the highlight',
    key('ArrowRight'),
    ctx({ open: true, hasActive: true, caretAtStart: false }),
    { type: 'SET_ACTIVE', index: null },
  ],
  [
    'chip: ArrowLeft',
    key('ArrowLeft'),
    ctx({ zone: 'chip', chipId: 'a' }),
    { type: 'FOCUS_CHIP', target: 'prev' },
  ],
  [
    'chip: ArrowRight',
    key('ArrowRight'),
    ctx({ zone: 'chip', chipId: 'a' }),
    { type: 'FOCUS_CHIP', target: 'next' },
  ],
  [
    'chip RTL: ArrowLeft goes next',
    key('ArrowLeft'),
    ctx({ zone: 'chip', dir: 'rtl' }),
    { type: 'FOCUS_CHIP', target: 'next' },
  ],
  ['chip: Home', key('Home'), ctx({ zone: 'chip' }), { type: 'FOCUS_CHIP', target: 'first' }],
  ['chip: End', key('End'), ctx({ zone: 'chip' }), { type: 'FOCUS_CHIP', target: 'last' }],
  [
    'chip: Backspace removes',
    key('Backspace'),
    ctx({ zone: 'chip', chipId: 'a' }),
    { type: 'REMOVE', id: 'a', source: 'backspace' },
  ],
  [
    'chip: Delete removes',
    key('Delete'),
    ctx({ zone: 'chip', chipId: 'a' }),
    { type: 'REMOVE', id: 'a', source: 'delete' },
  ],
  [
    'chip: Delete with a selection removes all selected',
    key('Delete'),
    ctx({ zone: 'chip', chipId: 'a', selectionCount: 3 }),
    { type: 'REMOVE_SELECTED' },
  ],
  [
    'chip: Enter edits when editable',
    key('Enter'),
    ctx({ zone: 'chip', chipId: 'a', editable: true }),
    { type: 'EDIT_START', id: 'a' },
  ],
  [
    'chip: F2 edits when editable',
    key('F2'),
    ctx({ zone: 'chip', chipId: 'a', editable: true }),
    { type: 'EDIT_START', id: 'a' },
  ],
  [
    'chip: Enter is native when not editable',
    key('Enter'),
    ctx({ zone: 'chip', chipId: 'a' }),
    'native',
  ],
  [
    'chip: Space toggles selection',
    key(' '),
    ctx({ zone: 'chip' }),
    { type: 'SELECT_CHIPS', mode: 'toggle' },
  ],
  [
    'chip: Shift+ArrowLeft extends',
    key('ArrowLeft', { shiftKey: true }),
    ctx({ zone: 'chip' }),
    { type: 'EXTEND_SELECTION', direction: 'prev' },
  ],
  [
    'chip: Ctrl+A selects all',
    key('a', { ctrlKey: true }),
    ctx({ zone: 'chip' }),
    { type: 'SELECT_CHIPS', mode: 'all' },
  ],
  [
    'chip: Ctrl+C copies',
    key('c', { metaKey: true }),
    ctx({ zone: 'chip' }),
    { type: 'COPY_SELECTION', cut: false },
  ],
  [
    'chip: Ctrl+X cuts',
    key('x', { ctrlKey: true }),
    ctx({ zone: 'chip' }),
    { type: 'COPY_SELECTION', cut: true },
  ],
  ['chip: Escape returns to input', key('Escape'), ctx({ zone: 'chip' }), { type: 'FOCUS_INPUT' }],
  [
    'chip: printable redirects to input',
    key('x'),
    ctx({ zone: 'chip' }),
    { type: 'FOCUS_INPUT' },
    false,
  ],
  ['chip: other keys are native', key('F5'), ctx({ zone: 'chip' }), 'native'],
];

describe('decideKey table', () => {
  it.each(rows)('%s', (_name, k, c, expected, prevent) => {
    const out = act(k, c);
    if (expected === 'native') {
      expect(out).toBeNull();
      return;
    }
    if (expected === 'swallow') {
      expect(out).toEqual({ action: null, preventDefault: true });
      return;
    }
    expect(out?.action).toEqual(expected);
    if (prevent !== undefined) expect(out?.preventDefault).toBe(prevent);
  });
});

describe('IME safety', () => {
  it.each(['Enter', ',', 'Backspace', 'ArrowDown', 'ArrowLeft', 'Escape'])(
    '%s is ignored while composing',
    (k) => {
      expect(act(key(k, { isComposing: true }), ctx({ draft: 'a', open: true }))).toBeNull();
    },
  );

  it('treats keyCode 229 as composing', () => {
    expect(act(key('Enter', { keyCode: 229 }), ctx({ draft: 'a' }))).toBeNull();
  });

  it('swallows an Enter that arrives right after compositionend', () => {
    expect(act(key('Enter'), ctx({ draft: 'a', sinceCompositionEnd: 5 }))).toEqual({
      action: null,
      preventDefault: true,
    });
    expect(act(key('Enter'), ctx({ draft: 'a', sinceCompositionEnd: 500 }))?.action).toEqual({
      type: 'COMMIT_DRAFT',
    });
  });
});

describe('read-only and disabled input', () => {
  it.each(['Backspace', 'Delete'])(
    '%s is consumed without an action, whatever the draft, caret or selection is',
    (k) => {
      const swallow = { action: null, preventDefault: true };
      expect(act(key(k), ctx({ locked: true }))).toEqual(swallow);
      expect(act(key(k), ctx({ locked: true, hasTags: false }))).toEqual(swallow);
      expect(act(key(k), ctx({ locked: true, draft: 'abc', caretAtStart: false }))).toEqual(
        swallow,
      );
      expect(act(key(k), ctx({ locked: true, selectionCount: 2 }))).toEqual(swallow);
      expect(act(key(k), ctx({ locked: true, open: true, hasActive: true }))).toEqual(swallow);
    },
  );

  it('keeps navigation and native editing keys as they are', () => {
    expect(act(key('ArrowLeft'), ctx({ locked: true }))?.action).toEqual({
      type: 'FOCUS_CHIP',
      target: 'last',
    });
    expect(act(key('a'), ctx({ locked: true }))).toBeNull();
    expect(act(key('Backspace'), ctx({ locked: false, draft: 'abc' }))).toBeNull();
  });

  it('stays out of the way of an IME composition', () => {
    expect(act(key('Backspace', { isComposing: true }), ctx({ locked: true }))).toBeNull();
  });
});
