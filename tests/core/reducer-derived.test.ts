import { describe, expect, it } from 'vitest';
import type { Action } from '../../src/core/state';
import { makeConfig, ofType, optionsFor, run, stateWith } from './helpers';

const cfg = makeConfig({ options: optionsFor(['a', 'b', 'c']) });
const derived = (effects: ReturnType<typeof run>['effects']) =>
  effects.filter((e) => ['inputChange', 'openChange', 'highlight'].includes(e.type));

describe('inputChange reasons', () => {
  it('INPUT reports type with the new text', () => {
    const { effects } = run(stateWith([]), [{ type: 'INPUT', text: 'ab' }]);
    expect(ofType(effects, 'inputChange')).toEqual([
      { type: 'inputChange', text: 'ab', reason: 'type' },
    ]);
  });

  it('CLEAR_DRAFT reports clear', () => {
    const { effects } = run(stateWith([], { draft: 'x' }), [{ type: 'CLEAR_DRAFT' }]);
    expect(ofType(effects, 'inputChange')).toEqual([
      { type: 'inputChange', text: '', reason: 'clear' },
    ]);
  });

  it('RESET reports reset', () => {
    const { effects } = run(stateWith([], { draft: 'x' }), [{ type: 'RESET', tags: [] }]);
    expect(ofType(effects, 'inputChange')).toEqual([
      { type: 'inputChange', text: '', reason: 'reset' },
    ]);
  });

  it('a paste reports paste and clears the draft', () => {
    const { effects } = run(stateWith([], { draft: 'x' }), [
      { type: 'COMMIT_MANY', texts: ['a', 'b'], source: 'paste' },
    ]);
    expect(ofType(effects, 'inputChange')).toEqual([
      { type: 'inputChange', text: '', reason: 'paste' },
    ]);
  });

  it.each<[string, Action]>([
    ['COMMIT_DRAFT', { type: 'COMMIT_DRAFT' }],
    ['SELECT_ACTIVE', { type: 'SELECT_ACTIVE' }],
    ['BLUR with addOnBlur', { type: 'BLUR' }],
  ])('%s reports commit', (_name, action) => {
    const blur = makeConfig({ addOnBlur: true });
    const { effects } = run(stateWith([], { draft: 'x' }), [action], blur);
    expect(ofType(effects, 'inputChange')).toEqual([
      { type: 'inputChange', text: '', reason: 'commit' },
    ]);
  });

  it('emits nothing when the draft is unchanged', () => {
    const { effects } = run(stateWith([], { draft: 'x' }), [{ type: 'INPUT', text: 'x' }]);
    expect(ofType(effects, 'inputChange')).toEqual([]);
  });
});

describe('openChange reasons', () => {
  it('OPEN and CLOSE pass their own reason through', () => {
    const opened = run(stateWith([]), [{ type: 'OPEN', reason: 'focus', highlight: 'none' }], cfg);
    expect(ofType(opened.effects, 'openChange')).toEqual([
      { type: 'openChange', open: true, reason: 'focus' },
    ]);
    const closed = run(opened.state, [{ type: 'CLOSE', reason: 'max' }], cfg);
    expect(ofType(closed.effects, 'openChange')).toEqual([
      { type: 'openChange', open: false, reason: 'max' },
    ]);
  });

  it('INPUT opens with reason type', () => {
    const { effects } = run(stateWith([]), [{ type: 'INPUT', text: 'a' }], cfg);
    expect(ofType(effects, 'openChange')).toEqual([
      { type: 'openChange', open: true, reason: 'type' },
    ]);
  });

  it('MOVE_ACTIVE opens with reason arrow', () => {
    const { effects } = run(stateWith([]), [{ type: 'MOVE_ACTIVE', move: 'next' }], cfg);
    expect(ofType(effects, 'openChange')).toEqual([
      { type: 'openChange', open: true, reason: 'arrow' },
    ]);
  });

  it('BLUR closes with reason blur', () => {
    const { effects } = run(stateWith([], { open: true }), [{ type: 'BLUR' }], cfg);
    expect(ofType(effects, 'openChange')).toEqual([
      { type: 'openChange', open: false, reason: 'blur' },
    ]);
  });

  it('CLEAR_DRAFT closes with reason escape', () => {
    const { effects } = run(stateWith([], { open: true }), [{ type: 'CLEAR_DRAFT' }], cfg);
    expect(ofType(effects, 'openChange')).toEqual([
      { type: 'openChange', open: false, reason: 'escape' },
    ]);
  });

  it.each<[string, Action]>([
    ['SELECT_OPTION', { type: 'SELECT_OPTION', index: 0 }],
    ['COMMIT_DRAFT', { type: 'COMMIT_DRAFT' }],
    ['FOCUS_CHIP', { type: 'FOCUS_CHIP', target: 'first' }],
  ])('%s closes with reason select', (_name, action) => {
    const { effects } = run(stateWith(['z'], { open: true, draft: 'x' }), [action], cfg);
    expect(ofType(effects, 'openChange')).toEqual([
      { type: 'openChange', open: false, reason: 'select' },
    ]);
  });

  it('emits nothing when open does not change', () => {
    const { effects } = run(stateWith([], { open: true }), [{ type: 'INPUT', text: 'a' }], cfg);
    expect(ofType(effects, 'openChange')).toEqual([]);
  });
});

describe('highlight effect', () => {
  it('carries the option at the new index', () => {
    const { effects } = run(stateWith([]), [{ type: 'SET_ACTIVE', index: 1 }], cfg);
    expect(ofType(effects, 'highlight')).toEqual([{ type: 'highlight', option: cfg.options[1] }]);
  });

  it('carries null when the highlight is removed', () => {
    const { effects } = run(
      stateWith([], { activeIndex: 1 }),
      [{ type: 'SET_ACTIVE', index: null }],
      cfg,
    );
    expect(ofType(effects, 'highlight')).toEqual([{ type: 'highlight', option: null }]);
  });

  it('carries null for an index outside the option list', () => {
    const { effects } = run(stateWith([]), [{ type: 'SET_ACTIVE', index: 9 }], cfg);
    expect(ofType(effects, 'highlight')).toEqual([{ type: 'highlight', option: null }]);
  });

  it('is not emitted for the same index', () => {
    const { effects } = run(
      stateWith([], { activeIndex: 1 }),
      [{ type: 'SET_ACTIVE', index: 1 }],
      cfg,
    );
    expect(ofType(effects, 'highlight')).toEqual([]);
  });

  it('is reset by typing', () => {
    const { effects } = run(
      stateWith([], { activeIndex: 2, open: true }),
      [{ type: 'INPUT', text: 'x' }],
      cfg,
    );
    expect(ofType(effects, 'highlight')).toEqual([{ type: 'highlight', option: null }]);
  });
});

describe('effect order', () => {
  it('puts action effects first, then inputChange, openChange, highlight', () => {
    const { effects } = run(
      stateWith([], { draft: 'x', open: true, activeIndex: 0 }),
      [{ type: 'COMMIT_DRAFT' }],
      cfg,
    );
    const types = effects.map((e) => e.type);
    expect(types.indexOf('change')).toBeLessThan(types.indexOf('inputChange'));
    expect(derived(effects).map((e) => e.type)).toEqual(['inputChange', 'openChange', 'highlight']);
  });

  it('returns no effects for a no-op action', () => {
    expect(run(stateWith(['a']), [{ type: 'CLEAR_FLASH' }], cfg).effects).toEqual([]);
  });
});
