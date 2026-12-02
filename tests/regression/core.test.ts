import { describe, expect, it } from 'vitest';
import { decideKey } from '../../src/core/keymap';
import type { KeyContext, KeyInfo } from '../../src/core/keymap';
import { matchOption } from '../../src/core/match';
import { normalizeKey } from '../../src/core/normalize';
import { reduce } from '../../src/core/reducer';
import { makeConfig, ofType, run, stateWith } from '../core/helpers';

describe('folding keeps distinct words distinct', () => {
  it.each([
    ['мой', 'мои'],
    ['ёж', 'еж'],
    ['か', 'が'],
    ['कि', 'क'],
  ])('%s and %s have different keys', (a, b) => {
    expect(normalizeKey(a)).not.toBe(normalizeKey(b));
  });

  it('still folds Latin and Greek diacritics, composed or decomposed', () => {
    expect(normalizeKey('Café')).toBe(normalizeKey('cafe'));
    expect(normalizeKey('Café')).toBe(normalizeKey('cafe'));
    expect(normalizeKey('άλφα')).toBe(normalizeKey('αλφα'));
  });

  it('matches Greek final sigma against upper case', () => {
    expect(matchOption('οδος', 'ΟΔΟΣ')).not.toBeNull();
    expect(matchOption('ΟΔΟΣ', 'οδος')).not.toBeNull();
  });

  it('maps sharp s and Turkish dotted I back to the original', () => {
    expect(matchOption('ss', 'Straße', { strategy: 'contains' })?.ranges).toEqual([[4, 5]]);
    expect(matchOption('istanbul', 'İstanbul', { locale: 'tr' })).not.toBeNull();
    expect(matchOption('istanbul', 'İstanbul')).not.toBeNull();
  });
});

describe('reducer guards and bulk commits', () => {
  it('replace-last keeps the last tag when the new piece is rejected', () => {
    const cfg = makeConfig({
      maxTagsBehavior: 'replace-last',
      pipeline: { ...makeConfig().pipeline, maxTags: 2, minLength: 3 },
    });
    const out = reduce({ ...stateWith(['aaa', 'bbb']), draft: 'x' }, { type: 'COMMIT_DRAFT' }, cfg);
    expect(out.state.tags.map((t) => t.label)).toEqual(['aaa', 'bbb']);
    expect(ofType(out.effects, 'remove')).toHaveLength(0);
  });

  it.each([['readOnly'], ['disabled']] as const)('%s: REMOVE_SELECTED removes nothing', (flag) => {
    const { state, effects } = run(
      stateWith(['a', 'b']),
      [{ type: 'SELECT_CHIPS', mode: 'all' }, { type: 'REMOVE_SELECTED' }],
      makeConfig({ [flag]: true }),
    );
    expect(state.tags).toHaveLength(2);
    expect(ofType(effects, 'change')).toHaveLength(0);
  });

  it('a paste clears the draft it consumed', () => {
    const { state } = run({ ...stateWith([]), draft: 'hello' }, [
      { type: 'COMMIT_MANY', texts: ['hello', 'a', 'b'], source: 'paste' },
    ]);
    expect(state.draft).toBe('');
    expect(state.tags).toHaveLength(3);
  });

  it('api adds keep the draft', () => {
    const { state } = run({ ...stateWith([]), draft: 'typing' }, [
      { type: 'COMMIT_MANY', texts: ['a'], source: 'api' },
    ]);
    expect(state.draft).toBe('typing');
  });

  it('aggregates reject events for a huge rejected paste', () => {
    const cfg = makeConfig({ pipeline: { ...makeConfig().pipeline, maxTags: 3 } });
    const texts = Array.from({ length: 1000 }, (_, i) => `t${String(i)}`);
    const { state, effects } = run(
      stateWith([]),
      [{ type: 'COMMIT_MANY', texts, source: 'paste' }],
      cfg,
    );
    const rejects = ofType(effects, 'reject');
    expect(state.tags).toHaveLength(3);
    expect(rejects.length).toBeLessThanOrEqual(25);
    expect(rejects.reduce((sum, r) => sum + r.count, 0)).toBe(997);
  });

  it('drops the trailing delimiter when a typed piece on the input path is rejected', () => {
    const { state } = run(stateWith(['abc']), [{ type: 'INPUT', text: 'abc,' }]);
    expect(state.draft).toBe('abc');
    expect(state.error?.key).toBe('duplicate');
  });

  it('keeps the edited tag focusable under its new label-derived id', () => {
    const { state, effects } = run(stateWith(['alpha', 'beta']), [
      { type: 'EDIT_START', id: 'alpha' },
      { type: 'EDIT_CHANGE', text: 'gamma' },
      { type: 'EDIT_COMMIT', refocus: true },
    ]);
    expect(state.tags[0]).toMatchObject({ id: 'gamma', label: 'gamma' });
    expect(ofType(effects, 'focus')[0]?.target).toEqual({ chip: 'gamma' });
  });

  it('re-derives the value of an edited tag from the new label', () => {
    const start = stateWith([]);
    start.tags = [{ id: '1', label: 'Red', value: '#f00' }];
    const { state } = run(start, [
      { type: 'EDIT_START', id: '1' },
      { type: 'EDIT_CHANGE', text: 'Blue' },
      { type: 'EDIT_COMMIT', refocus: false },
    ]);
    expect(state.tags[0]).toEqual({ id: '1', label: 'Blue', value: 'Blue' });
  });
});

describe('keymap rules', () => {
  const key: KeyInfo = {
    key: 'Tab',
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    isComposing: false,
  };
  const ctx = (over: Partial<KeyContext> = {}): KeyContext => ({
    zone: 'input',
    open: true,
    hasActive: false,
    draft: 'foo',
    caretAtStart: false,
    selectionCount: 0,
    hasTags: true,
    dir: 'ltr',
    delimiters: ['Enter', 'Tab', ','],
    tabBehavior: 'leave',
    editable: false,
    sinceCompositionEnd: Infinity,
    locked: false,
    ...over,
  });

  it('Tab as delimiter commits even while the popup is open', () => {
    expect(decideKey(key, ctx())?.action?.type).toBe('COMMIT_DRAFT');
  });

  it('Tab as delimiter accepts the highlighted option instead', () => {
    expect(decideKey(key, ctx({ hasActive: true }))?.action?.type).toBe('SELECT_ACTIVE');
  });

  it('does not intercept select-all or chip selection when locked', () => {
    const a: KeyInfo = { ...key, key: 'a', ctrlKey: true };
    expect(decideKey(a, ctx({ draft: '', locked: true }))).toBeNull();
    expect(decideKey({ ...key, key: ' ' }, ctx({ zone: 'chip', locked: true }))).toBeNull();
  });
});
