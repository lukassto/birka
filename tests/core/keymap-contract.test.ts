import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../../src/core/config';
import type { KeyContext, KeyDecision, KeyExtension, KeyInfo } from '../../src/core/keymap';
import { decideKey } from '../../src/core/keymap';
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
  ...over,
});
const chip = (over: Partial<KeyContext> = {}) => ctx({ zone: 'chip', chipId: 'c1', ...over });
const hit = (action: Action | null, preventDefault = true): KeyDecision => ({
  action,
  preventDefault,
});

describe('chip zone: locked chips', () => {
  const locked = chip({ locked: true, editable: true });

  it.each([' ', 'Backspace', 'Delete', 'Enter', 'F2'])(
    '%j changes nothing and stays native',
    (k) => {
      expect(decideKey(key(k), locked)).toBeNull();
    },
  );

  it.each(['a', 'A', 'x', 'X'])('Ctrl+%s and Cmd+%s are native', (k) => {
    expect(decideKey(key(k, { ctrlKey: true }), locked)).toBeNull();
    expect(decideKey(key(k, { metaKey: true }), locked)).toBeNull();
  });

  it('copy and navigation keep working', () => {
    expect(decideKey(key('c', { ctrlKey: true }), locked)).toEqual(
      hit({ type: 'COPY_SELECTION', cut: false }),
    );
    expect(decideKey(key('ArrowLeft'), locked)).toEqual(
      hit({ type: 'FOCUS_CHIP', target: 'prev' }),
    );
    expect(decideKey(key('ArrowLeft', { shiftKey: true }), locked)).toEqual(
      hit({ type: 'EXTEND_SELECTION', direction: 'prev' }),
    );
    expect(decideKey(key('Escape'), locked)).toEqual(hit({ type: 'FOCUS_INPUT' }));
  });

  it('an unlocked chip handles the same keys', () => {
    const open = chip({ editable: true });
    expect(decideKey(key('a', { ctrlKey: true }), open)).toEqual(
      hit({ type: 'SELECT_CHIPS', mode: 'all' }),
    );
    expect(decideKey(key('x', { metaKey: true }), open)).toEqual(
      hit({ type: 'COPY_SELECTION', cut: true }),
    );
    expect(decideKey(key(' '), open)).toEqual(hit({ type: 'SELECT_CHIPS', mode: 'toggle' }));
  });

  it('a plain letter is not a changing key even when locked', () => {
    expect(decideKey(key('q'), locked)).toEqual(hit({ type: 'FOCUS_INPUT' }, false));
    expect(decideKey(key('b', { ctrlKey: true }), locked)).toBeNull();
  });
});

describe('chip zone: selection extension and direction', () => {
  it.each([
    ['ltr', 'ArrowLeft', 'prev'],
    ['ltr', 'ArrowRight', 'next'],
    ['rtl', 'ArrowRight', 'prev'],
    ['rtl', 'ArrowLeft', 'next'],
  ] as const)('%s Shift+%s extends %s', (dir, k, direction) => {
    expect(decideKey(key(k, { shiftKey: true }), chip({ dir }))).toEqual(
      hit({ type: 'EXTEND_SELECTION', direction }),
    );
  });

  it('Shift with a non-horizontal arrow is not an extension', () => {
    expect(decideKey(key('ArrowUp', { shiftKey: true }), chip())).toBeNull();
    expect(decideKey(key('Home', { shiftKey: true }), chip())).toEqual(
      hit({ type: 'FOCUS_CHIP', target: 'first' }),
    );
  });

  it('the opposite arrow moves focus in rtl without shift', () => {
    expect(decideKey(key('ArrowRight'), chip({ dir: 'rtl' }))).toEqual(
      hit({ type: 'FOCUS_CHIP', target: 'prev' }),
    );
  });
});

describe('chip zone: removal, edit and typing', () => {
  it('removes the focused chip with the matching source', () => {
    expect(decideKey(key('Backspace'), chip())).toEqual(
      hit({ type: 'REMOVE', id: 'c1', source: 'backspace' }),
    );
    expect(decideKey(key('Delete'), chip())).toEqual(
      hit({ type: 'REMOVE', id: 'c1', source: 'delete' }),
    );
  });

  it('removes the selection only for more than one selected chip', () => {
    expect(decideKey(key('Backspace'), chip({ selectionCount: 1 }))).toEqual(
      hit({ type: 'REMOVE', id: 'c1', source: 'backspace' }),
    );
    expect(decideKey(key('Backspace'), chip({ selectionCount: 2 }))).toEqual(
      hit({ type: 'REMOVE_SELECTED' }),
    );
  });

  it('does nothing without a focused chip id', () => {
    expect(decideKey(key('Backspace'), chip({ chipId: undefined }))).toBeNull();
    expect(decideKey(key('Delete'), chip({ chipId: undefined, selectionCount: 1 }))).toBeNull();
    expect(decideKey(key('Backspace'), chip({ chipId: undefined, selectionCount: 2 }))).toEqual(
      hit({ type: 'REMOVE_SELECTED' }),
    );
  });

  it.each(['Enter', 'F2'])('%s edits only when editable and a chip is focused', (k) => {
    expect(decideKey(key(k), chip({ editable: true }))).toEqual(
      hit({ type: 'EDIT_START', id: 'c1' }),
    );
    expect(decideKey(key(k), chip({ editable: false }))).toBeNull();
    expect(decideKey(key(k), chip({ editable: true, chipId: undefined }))).toBeNull();
  });

  it('a printable key hands focus to the input without swallowing the key', () => {
    expect(decideKey(key('q'), chip())).toEqual(hit({ type: 'FOCUS_INPUT' }, false));
    expect(decideKey(key('q', { ctrlKey: true }), chip())).toBeNull();
    expect(decideKey(key('q', { metaKey: true }), chip())).toBeNull();
    expect(decideKey(key('q', { altKey: true }), chip())).toBeNull();
    expect(decideKey(key('Shift'), chip())).toBeNull();
  });
});

describe('input zone: popup open', () => {
  it('ArrowLeft and ArrowRight drop the highlight without swallowing the key', () => {
    const c = ctx({ open: true, hasActive: true });
    expect(decideKey(key('ArrowLeft'), c)).toEqual(hit({ type: 'SET_ACTIVE', index: null }, false));
    expect(decideKey(key('ArrowRight'), c)).toEqual(
      hit({ type: 'SET_ACTIVE', index: null }, false),
    );
  });

  it('without a highlight ArrowLeft reaches the chip logic', () => {
    expect(decideKey(key('ArrowLeft'), ctx({ open: true }))).toEqual(
      hit({ type: 'FOCUS_CHIP', target: 'last' }),
    );
    expect(decideKey(key('ArrowRight'), ctx({ open: true }))).toBeNull();
  });

  it('Ctrl+Home and Ctrl+End jump, and Cmd works too', () => {
    expect(decideKey(key('Home', { metaKey: true }), ctx({ open: true }))).toEqual(
      hit({ type: 'MOVE_ACTIVE', move: 'first' }),
    );
    expect(decideKey(key('End', { metaKey: true }), ctx({ open: true }))).toEqual(
      hit({ type: 'MOVE_ACTIVE', move: 'last' }),
    );
  });

  it('unrelated keys fall through to the delimiter and chip rules', () => {
    expect(decideKey(key('x'), ctx({ open: true }))).toBeNull();
    expect(decideKey(key(','), ctx({ open: true, draft: 'a' }))).toEqual(
      hit({ type: 'COMMIT_DRAFT' }),
    );
  });

  it('Tab accepts the highlight only with tabBehavior accept and a highlight', () => {
    const accept = ctx({ open: true, hasActive: true, tabBehavior: 'accept' });
    expect(decideKey(key('Tab'), accept)).toEqual(hit({ type: 'SELECT_ACTIVE' }));
    expect(decideKey(key('Tab'), { ...accept, hasActive: false })).toBeNull();
    expect(decideKey(key('Tab'), { ...accept, tabBehavior: 'leave' })).toBeNull();
  });
});

describe('input zone: Enter', () => {
  it('selects the highlight only when the popup is open and a highlight exists', () => {
    expect(decideKey(key('Enter'), ctx({ open: true, hasActive: true, draft: 'a' }))).toEqual(
      hit({ type: 'SELECT_ACTIVE' }),
    );
    expect(decideKey(key('Enter'), ctx({ open: true, hasActive: false, draft: 'a' }))).toEqual(
      hit({ type: 'COMMIT_DRAFT' }),
    );
    expect(decideKey(key('Enter'), ctx({ open: false, hasActive: true, draft: 'a' }))).toEqual(
      hit({ type: 'COMMIT_DRAFT' }),
    );
  });

  it('selects the highlight even when Enter is not a delimiter or the draft is empty', () => {
    expect(
      decideKey(key('Enter'), ctx({ open: true, hasActive: true, delimiters: [','] })),
    ).toEqual(hit({ type: 'SELECT_ACTIVE' }));
  });

  it('does not commit a blank draft', () => {
    expect(decideKey(key('Enter'), ctx({ draft: '   ' }))).toBeNull();
    expect(decideKey(key('Enter'), ctx({ draft: ' a ' }))).toEqual(hit({ type: 'COMMIT_DRAFT' }));
  });
});

describe('input zone: Tab as a delimiter', () => {
  const tab = (over: Partial<KeyContext>) => ctx({ delimiters: ['Tab'], draft: 'a', ...over });

  it('commits the draft', () => {
    expect(decideKey(key('Tab'), tab({}))).toEqual(hit({ type: 'COMMIT_DRAFT' }));
  });

  it('accepts the highlight when the popup is open with one', () => {
    expect(decideKey(key('Tab'), tab({ open: true, hasActive: true }))).toEqual(
      hit({ type: 'SELECT_ACTIVE' }),
    );
    expect(decideKey(key('Tab'), tab({ open: true, hasActive: false }))).toEqual(
      hit({ type: 'COMMIT_DRAFT' }),
    );
    expect(decideKey(key('Tab'), tab({ open: false, hasActive: true }))).toEqual(
      hit({ type: 'COMMIT_DRAFT' }),
    );
  });

  it('leaves focus alone for a blank draft or when Tab is not a delimiter', () => {
    expect(decideKey(key('Tab'), tab({ draft: '  ' }))).toBeNull();
    expect(decideKey(key('Tab'), tab({ draft: '' }))).toBeNull();
    expect(decideKey(key('Tab'), tab({ delimiters: [','] }))).toBeNull();
  });
});

describe('input zone: character delimiters', () => {
  it('commits a non-blank draft and swallows the key', () => {
    expect(decideKey(key(';'), ctx({ delimiters: [';'], draft: 'a' }))).toEqual(
      hit({ type: 'COMMIT_DRAFT' }),
    );
  });

  it('swallows the key without an action for a blank draft', () => {
    expect(decideKey(key(','), ctx({ draft: '  ' }))).toEqual(hit(null));
  });

  it('ignores characters that are not delimiters', () => {
    expect(decideKey(key(';'), ctx({ draft: 'a' }))).toBeNull();
  });

  it('ignores a delimiter typed with Ctrl or Cmd', () => {
    expect(decideKey(key(',', { ctrlKey: true }), ctx({ draft: 'a' }))).toBeNull();
    expect(decideKey(key(',', { metaKey: true }), ctx({ draft: 'a' }))).toBeNull();
  });

  it('does not treat a named key as a typed delimiter', () => {
    expect(decideKey(key('Home'), ctx({ delimiters: ['Home'], draft: 'a' }))).toBeNull();
  });
});

describe('input zone: chip shortcuts', () => {
  it('Ctrl+A or Cmd+A selects all chips for an empty draft with tags', () => {
    expect(decideKey(key('a', { ctrlKey: true }), ctx())).toEqual(
      hit({ type: 'SELECT_CHIPS', mode: 'all' }),
    );
    expect(decideKey(key('A', { metaKey: true }), ctx())).toEqual(
      hit({ type: 'SELECT_CHIPS', mode: 'all' }),
    );
  });

  it.each([
    ['a draft', { draft: 'a' }],
    ['no tags', { hasTags: false }],
    ['a locked input', { locked: true }],
  ])('Ctrl+A stays native with %s', (_name, over) => {
    expect(decideKey(key('a', { ctrlKey: true }), ctx(over))).toBeNull();
  });

  it('a plain a is never select all', () => {
    expect(decideKey(key('a'), ctx())).toBeNull();
  });

  it.each(['Backspace', 'Delete'])('%s removes the selection for an empty draft', (k) => {
    expect(decideKey(key(k), ctx({ selectionCount: 1 }))).toEqual(hit({ type: 'REMOVE_SELECTED' }));
  });

  it.each(['Backspace', 'Delete'])('%s stays native with text or without a selection', (k) => {
    expect(decideKey(key(k), ctx({ selectionCount: 1, draft: 'a' }))).toBeNull();
    expect(
      decideKey(key(k, { shiftKey: true }), ctx({ selectionCount: 0, caretAtStart: false })),
    ).toBeNull();
  });

  it('Delete never arms the pending delete', () => {
    expect(decideKey(key('Delete'), ctx())).toBeNull();
  });

  it('Backspace arms the pending delete only at the start of an empty draft with tags', () => {
    expect(decideKey(key('Backspace'), ctx())).toEqual(hit({ type: 'BACKSPACE_EMPTY' }));
    expect(decideKey(key('Backspace'), ctx({ caretAtStart: false }))).toBeNull();
    expect(decideKey(key('Backspace'), ctx({ draft: 'a' }))).toBeNull();
    expect(decideKey(key('Backspace'), ctx({ hasTags: false }))).toBeNull();
  });

  it('ArrowLeft with Shift or without tags stays native', () => {
    expect(decideKey(key('ArrowLeft', { shiftKey: true }), ctx())).toBeNull();
    expect(decideKey(key('ArrowLeft'), ctx({ hasTags: false }))).toBeNull();
  });

  it('rtl mirrors the arrow that enters the chips', () => {
    expect(decideKey(key('ArrowRight'), ctx({ dir: 'rtl' }))).toEqual(
      hit({ type: 'FOCUS_CHIP', target: 'last' }),
    );
    expect(decideKey(key('ArrowLeft'), ctx({ dir: 'rtl' }))).toBeNull();
    expect(decideKey(key('ArrowRight'), ctx({ dir: 'ltr' }))).toBeNull();
  });
});

describe('closed popup', () => {
  it('Escape with a blank draft is native, with text clears it', () => {
    expect(decideKey(key('Escape'), ctx())).toBeNull();
    expect(decideKey(key('Escape'), ctx({ draft: ' ' }))).toEqual(hit({ type: 'CLEAR_DRAFT' }));
  });

  it('other arrows are native', () => {
    expect(decideKey(key('PageDown'), ctx())).toBeNull();
  });
});

describe('IME and compositionend guard', () => {
  const enter = ctx({ draft: 'a' });

  it('swallows Enter inside the default guard window and passes it after', () => {
    expect(decideKey(key('Enter'), { ...enter, sinceCompositionEnd: 0 })).toEqual(hit(null));
    expect(
      decideKey(key('Enter'), { ...enter, sinceCompositionEnd: DEFAULTS.imeEnterGuardMs - 1 }),
    ).toEqual(hit(null));
    expect(
      decideKey(key('Enter'), { ...enter, sinceCompositionEnd: DEFAULTS.imeEnterGuardMs }),
    ).toEqual(hit({ type: 'COMMIT_DRAFT' }));
  });

  it('uses a custom guard window, including zero', () => {
    expect(
      decideKey(key('Enter'), { ...enter, sinceCompositionEnd: 50, imeEnterGuardMs: 100 }),
    ).toEqual(hit(null));
    expect(
      decideKey(key('Enter'), { ...enter, sinceCompositionEnd: 0, imeEnterGuardMs: 0 }),
    ).toEqual(hit({ type: 'COMMIT_DRAFT' }));
  });

  it('guards only Enter', () => {
    expect(decideKey(key(','), { ...ctx({ draft: 'a' }), sinceCompositionEnd: 0 })).toEqual(
      hit({ type: 'COMMIT_DRAFT' }),
    );
  });

  it('ignores every key while composing or with key code 229', () => {
    expect(decideKey(key('Enter', { isComposing: true }), enter)).toBeNull();
    expect(decideKey(key('Enter', { keyCode: 229 }), enter)).toBeNull();
    expect(decideKey(key('Enter', { keyCode: 13 }), enter)).toEqual(hit({ type: 'COMMIT_DRAFT' }));
  });

  it('does not ask extensions while composing', () => {
    let asked = 0;
    const extension: KeyExtension = () => {
      asked += 1;
      return hit(null);
    };
    decideKey(key('x', { isComposing: true }), ctx({ extensions: [extension] }));
    expect(asked).toBe(0);
  });
});

describe('key extensions', () => {
  const marker: Action = { type: 'UNDO' };

  it('the first extension with a decision wins and later ones are not asked', () => {
    const calls: string[] = [];
    const none: KeyExtension = () => {
      calls.push('none');
      return null;
    };
    const first: KeyExtension = () => {
      calls.push('first');
      return hit(marker);
    };
    const later: KeyExtension = () => {
      calls.push('later');
      return hit(null);
    };
    const decision = decideKey(key('z'), ctx({ extensions: [none, first, later] }));
    expect(decision).toEqual(hit(marker));
    expect(calls).toEqual(['none', 'first']);
  });

  it('runs before the built-in map and receives the key and context', () => {
    const seen: [KeyInfo, KeyContext][] = [];
    const extension: KeyExtension = (k, c) => {
      seen.push([k, c]);
      return hit(marker);
    };
    const c = ctx({ draft: 'a', extensions: [extension] });
    const k = key('Enter');
    expect(decideKey(k, c)).toEqual(hit(marker));
    expect(seen).toEqual([[k, c]]);
  });

  it('falls back to the built-in map when no extension answers', () => {
    const decision = decideKey(key('Enter'), ctx({ draft: 'a', extensions: [() => null] }));
    expect(decision).toEqual(hit({ type: 'COMMIT_DRAFT' }));
  });

  it('is asked for chip keys too', () => {
    expect(decideKey(key('Home'), chip({ extensions: [() => hit(marker)] }))).toEqual(hit(marker));
  });
});
