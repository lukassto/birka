import { describe, expect, it } from 'vitest';
import { COMMAND_DELIMITERS, DEFAULTS, IME_KEY_CODE, PASTE_BREAKS } from '../../src/core/config';
import type { KeyContext } from '../../src/core/keymap';
import { decideKey } from '../../src/core/keymap';
import { splitByDelimiters } from '../../src/core/split';
import { makeConfig, run, stateWith } from './helpers';

describe('COMMAND_DELIMITERS', () => {
  const ctx = (over: Partial<KeyContext>): KeyContext => ({
    zone: 'input',
    open: false,
    hasActive: false,
    draft: 'a',
    caretAtStart: false,
    selectionCount: 0,
    hasTags: false,
    dir: 'ltr',
    delimiters: [...DEFAULTS.delimiters, 'Tab'],
    tabBehavior: 'leave',
    editable: false,
    sinceCompositionEnd: Infinity,
    locked: false,
    ...over,
  });
  const press = (k: string) =>
    decideKey(
      {
        key: k,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        altKey: false,
        isComposing: false,
      },
      ctx({}),
    );

  it.each(COMMAND_DELIMITERS)('%s commits through the keymap', (name) => {
    expect(press(name)).toEqual({ action: { type: 'COMMIT_DRAFT' }, preventDefault: true });
  });

  it('are removed from the reducer delimiters, so typed text never splits on their names', () => {
    const typed = [...DEFAULTS.delimiters, 'Tab'].filter((d) => !COMMAND_DELIMITERS.includes(d));
    expect(typed).toEqual([',']);
    const { state } = run(
      stateWith([]),
      [{ type: 'INPUT', text: 'EnterTab' }],
      makeConfig({ delimiters: typed }),
    );
    expect(state.tags).toEqual([]);
    expect(state.draft).toBe('EnterTab');
  });
});

describe('PASTE_BREAKS', () => {
  it.each(PASTE_BREAKS.map((b) => [JSON.stringify(b), b]))(
    'split pasted text at %s without any configured delimiter',
    (_name, br) => {
      expect(splitByDelimiters(`a${br}b`, { delimiters: [], breaks: true })).toEqual(['a', 'b']);
    },
  );

  it('split a pasted block into one tag per line', () => {
    const { state } = run(stateWith([]), [
      {
        type: 'COMMIT_MANY',
        texts: splitByDelimiters('one\r\ntwo\nthree\rfour\tfive', {
          delimiters: [],
          breaks: true,
        }),
        source: 'paste',
      },
    ]);
    expect(state.tags.map((t) => t.label)).toEqual(['one', 'two', 'three', 'four', 'five']);
  });
});

describe('IME key code', () => {
  const key = { key: 'Enter', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };
  const ctx: KeyContext = {
    zone: 'input',
    open: false,
    hasActive: false,
    draft: 'a',
    caretAtStart: false,
    selectionCount: 0,
    hasTags: true,
    dir: 'ltr',
    delimiters: ['Enter'],
    tabBehavior: 'leave',
    editable: false,
    sinceCompositionEnd: Infinity,
    locked: false,
  };

  it('is the value browsers report during composition', () => {
    expect(IME_KEY_CODE).toBe(229);
  });

  it('leaves a key press with that code to the input method', () => {
    expect(decideKey({ ...key, isComposing: false, keyCode: IME_KEY_CODE }, ctx)).toBeNull();
  });

  it('handles the same key normally with any other code', () => {
    expect(decideKey({ ...key, isComposing: false, keyCode: IME_KEY_CODE - 1 }, ctx)).toEqual({
      action: { type: 'COMMIT_DRAFT' },
      preventDefault: true,
    });
  });
});

describe('defaults drive behaviour', () => {
  it('maxPasteItems caps a paste at the default', () => {
    const texts = Array.from({ length: DEFAULTS.maxPasteItems + 3 }, (_, i) => `t${String(i)}`);
    const cfg = makeConfig({ maxPasteItems: DEFAULTS.maxPasteItems });
    const { state } = run(stateWith([]), [{ type: 'COMMIT_MANY', texts, source: 'paste' }], cfg);
    expect(state.tags).toHaveLength(DEFAULTS.maxPasteItems);
  });
});
