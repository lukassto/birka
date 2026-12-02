import { describe, expect, it } from 'vitest';
import type { Option, Tag } from '../../src/core/types';
import { makeConfig, ofType, optionsFor, run, stateWith } from './helpers';

const labels = (s: { tags: { label: string }[] }) => s.tags.map((t) => t.label);
const asSelected = (o: Option): Option => ({ ...o, selected: true });

describe('selecting an option', () => {
  const options = optionsFor(['React', 'Redux']);

  it('adds a suggestion with source suggestion and does not mark it created', () => {
    const cfg = makeConfig({ options });
    const { state, effects } = run(
      stateWith([], { draft: 're', open: true }),
      [{ type: 'SELECT_OPTION', index: 1 }],
      cfg,
    );
    expect(state.tags).toEqual([{ id: 'Redux', label: 'Redux' }]);
    expect(ofType(effects, 'add')).toEqual([
      { type: 'add', tag: { id: 'Redux', label: 'Redux' }, source: 'suggestion' },
    ]);
  });

  it('ignores a disabled option', () => {
    const disabled: Option = { ...options[0]!, tag: { ...options[0]!.tag, disabled: true } };
    const cfg = makeConfig({ options: [disabled] });
    const before = stateWith([], { draft: 're' });
    const out = run(before, [{ type: 'SELECT_OPTION', index: 0 }], cfg);
    expect(out.state).toBe(before);
    expect(out.effects).toEqual([]);
  });

  it.each([{ disabled: true }, { readOnly: true }])('ignores selection when %o', (over) => {
    const cfg = makeConfig({ options, ...over });
    const out = run(stateWith([]), [{ type: 'SELECT_OPTION', index: 0 }], cfg);
    expect(out.state.tags).toEqual([]);
    expect(out.effects).toEqual([]);
  });

  it('ignores an index outside the list', () => {
    const cfg = makeConfig({ options });
    const before = stateWith([]);
    expect(run(before, [{ type: 'SELECT_OPTION', index: 2 }], cfg).state).toBe(before);
    expect(run(before, [{ type: 'SELECT_OPTION', index: -1 }], cfg).state).toBe(before);
  });

  it('keeps the popup open when closeOnSelect is false', () => {
    const cfg = makeConfig({ options, closeOnSelect: false });
    const { state, effects } = run(
      stateWith([], { open: true }),
      [{ type: 'SELECT_OPTION', index: 0 }],
      cfg,
    );
    expect(state.open).toBe(true);
    expect(ofType(effects, 'openChange')).toEqual([]);
  });

  it('closes the popup when closeOnSelect is true', () => {
    const cfg = makeConfig({ options });
    const { state } = run(
      stateWith([], { open: true }),
      [{ type: 'SELECT_OPTION', index: 0 }],
      cfg,
    );
    expect(state.open).toBe(false);
  });

  it('closes the popup when the selection fills maxTags even with closeOnSelect false', () => {
    const base = makeConfig().pipeline;
    const cfg = makeConfig({
      options,
      closeOnSelect: false,
      pipeline: { ...base, maxTags: 1 },
    });
    const { state } = run(
      stateWith([], { open: true }),
      [{ type: 'SELECT_OPTION', index: 0 }],
      cfg,
    );
    expect(state.open).toBe(false);
  });
});

describe('the create option', () => {
  const options = optionsFor(['React'], 'zz', true);

  it('commits the draft as a created tag with source create and a created announcement', () => {
    const cfg = makeConfig({ options });
    const { state, effects } = run(
      stateWith([], { draft: 'zz' }),
      [{ type: 'SELECT_OPTION', index: 0 }],
      cfg,
    );
    expect(state.tags).toEqual([{ id: 'zz', label: 'zz', created: true }]);
    expect(ofType(effects, 'add')[0]?.source).toBe('create');
    expect(ofType(effects, 'announce')[0]?.ref).toEqual({
      key: 'created',
      params: { label: 'zz', count: 1 },
    });
  });

  it('honours closeOnSelect false', () => {
    const cfg = makeConfig({ options, closeOnSelect: false });
    const { state } = run(
      stateWith([], { draft: 'zz', open: true }),
      [{ type: 'SELECT_OPTION', index: 0 }],
      cfg,
    );
    expect(state.open).toBe(true);
  });

  it('is rejected like any commit when the draft is a duplicate', () => {
    const cfg = makeConfig({ options });
    const { state, effects } = run(
      stateWith(['ZZ'], { draft: 'zz' }),
      [{ type: 'SELECT_OPTION', index: 0 }],
      cfg,
    );
    expect(labels(state)).toEqual(['ZZ']);
    expect(ofType(effects, 'reject')[0]?.reason).toBe('duplicate');
  });
});

describe('selecting an already selected option', () => {
  const options = optionsFor(['React', 'Redux']).map(asSelected);

  it('removes the matching tag by key, clears the draft and focuses the input', () => {
    const cfg = makeConfig({ options });
    const { state, effects } = run(
      stateWith(['redux', 'react'], { draft: 're', open: true }),
      [{ type: 'SELECT_OPTION', index: 0 }],
      cfg,
    );
    expect(labels(state)).toEqual(['redux']);
    expect(state.draft).toBe('');
    expect(state.focus).toEqual({ zone: 'input' });
    expect(ofType(effects, 'remove')).toEqual([
      { type: 'remove', tag: { id: 'react', label: 'react' }, source: 'button' },
    ]);
    expect(ofType(effects, 'focus')).toEqual([{ type: 'focus', target: 'input' }]);
    expect(ofType(effects, 'change')[0]?.detail).toEqual({
      reason: 'remove',
      removed: [{ id: 'react', label: 'react' }],
    });
  });

  it('matches the value, not only the label, when keys come from values', () => {
    const tag: Tag = { id: 'x1', label: 'Other label', value: 'react' };
    const cfg = makeConfig({ options });
    const { state } = run(
      stateWith([], { tags: [tag] }),
      [{ type: 'SELECT_OPTION', index: 0 }],
      cfg,
    );
    expect(state.tags).toEqual([]);
  });

  it('does nothing when no tag has the key', () => {
    const cfg = makeConfig({ options });
    const before = stateWith(['other'], { draft: 're' });
    const out = run(before, [{ type: 'SELECT_OPTION', index: 0 }], cfg);
    expect(out.state).toBe(before);
    expect(out.effects).toEqual([]);
  });
});

describe('SELECT_ACTIVE', () => {
  it('selects the highlighted option', () => {
    const cfg = makeConfig({ options: optionsFor(['a', 'b']) });
    const { state } = run(stateWith([], { activeIndex: 1 }), [{ type: 'SELECT_ACTIVE' }], cfg);
    expect(labels(state)).toEqual(['b']);
  });

  it('commits the draft when the index points outside the list', () => {
    const cfg = makeConfig({ options: optionsFor(['a']) });
    const { state } = run(
      stateWith([], { draft: 'typed', activeIndex: 5 }),
      [{ type: 'SELECT_ACTIVE' }],
      cfg,
    );
    expect(labels(state)).toEqual(['typed']);
  });
});

describe('COMMIT_DRAFT', () => {
  it('commits with source typed and clears the draft', () => {
    const { state, effects } = run(stateWith([], { draft: ' hello   world ' }), [
      { type: 'COMMIT_DRAFT' },
    ]);
    expect(state.tags).toEqual([{ id: 'hello world', label: 'hello world', created: true }]);
    expect(state.draft).toBe('');
    expect(ofType(effects, 'add')[0]?.source).toBe('typed');
  });

  it.each(['', '   ', '\t'])('is a no-op for the blank draft %j', (draft) => {
    const before = stateWith([], { draft });
    const out = run(before, [{ type: 'COMMIT_DRAFT' }]);
    expect(out.state).toBe(before);
    expect(out.effects).toEqual([]);
  });

  it.each([{ disabled: true }, { readOnly: true }])('is a no-op when %o', (over) => {
    const out = run(stateWith([], { draft: 'x' }), [{ type: 'COMMIT_DRAFT' }], makeConfig(over));
    expect(out.state.tags).toEqual([]);
    expect(out.state.draft).toBe('x');
    expect(out.effects).toEqual([]);
  });
});

describe('COMMIT_MANY', () => {
  it('clears the draft for a paste', () => {
    const { state } = run(stateWith([], { draft: 'x' }), [
      { type: 'COMMIT_MANY', texts: ['a', 'b'], source: 'paste' },
    ]);
    expect(state.draft).toBe('');
  });

  it('keeps the draft for other sources', () => {
    const { state, effects } = run(stateWith([], { draft: 'x' }), [
      { type: 'COMMIT_MANY', texts: ['a'], source: 'api' },
    ]);
    expect(state.draft).toBe('x');
    expect(ofType(effects, 'add')[0]?.source).toBe('api');
  });

  it.each([{ disabled: true }, { readOnly: true }])('is a no-op when %o', (over) => {
    const before = stateWith([], { draft: 'x' });
    const out = run(
      before,
      [{ type: 'COMMIT_MANY', texts: ['a', 'b'], source: 'paste' }],
      makeConfig(over),
    );
    expect(out.state).toBe(before);
    expect(out.effects).toEqual([]);
  });
});

describe('REMOVE', () => {
  it('focuses the input for the button source even with neighbours', () => {
    const { state, effects } = run(stateWith(['a', 'b', 'c']), [
      { type: 'REMOVE', id: 'b', source: 'button' },
    ]);
    expect(labels(state)).toEqual(['a', 'c']);
    expect(ofType(effects, 'focus')).toEqual([{ type: 'focus', target: 'input' }]);
    expect(state.focus).toEqual({ zone: 'input' });
  });

  it('focuses the next chip for other sources and records the source', () => {
    const { state, effects } = run(stateWith(['a', 'b', 'c']), [
      { type: 'REMOVE', id: 'a', source: 'delete' },
    ]);
    expect(state.focus).toEqual({ zone: 'chip', id: 'b' });
    expect(ofType(effects, 'remove')[0]?.source).toBe('delete');
    expect(ofType(effects, 'announce')[0]?.ref).toEqual({
      key: 'tagRemoved',
      params: { label: 'a', count: 2 },
    });
  });

  it.each([{ disabled: true }, { readOnly: true }])('is a no-op when %o', (over) => {
    const before = stateWith(['a']);
    const out = run(before, [{ type: 'REMOVE', id: 'a', source: 'button' }], makeConfig(over));
    expect(out.state).toBe(before);
    expect(out.effects).toEqual([]);
  });

  it('ignores an unknown id', () => {
    const before = stateWith(['a']);
    expect(run(before, [{ type: 'REMOVE', id: 'zz', source: 'button' }]).effects).toEqual([]);
  });
});

describe('REMOVE_SELECTED', () => {
  it('removes the selection with source backspace and focuses the input', () => {
    const { state, effects } = run(stateWith(['a', 'b', 'c'], { selection: ['a', 'c'] }), [
      { type: 'REMOVE_SELECTED' },
    ]);
    expect(labels(state)).toEqual(['b']);
    expect(state.selection).toEqual([]);
    expect(ofType(effects, 'remove').map((e) => e.source)).toEqual(['backspace', 'backspace']);
    expect(ofType(effects, 'focus')).toEqual([{ type: 'focus', target: 'input' }]);
    expect(ofType(effects, 'announce')[0]?.ref).toEqual({ key: 'cleared', params: {} });
  });

  it.each([{ disabled: true }, { readOnly: true }])('is a no-op when %o', (over) => {
    const before = stateWith(['a'], { selection: ['a'] });
    expect(run(before, [{ type: 'REMOVE_SELECTED' }], makeConfig(over)).state).toBe(before);
  });
});

describe('CLEAR', () => {
  it('reports reason clear and announces once', () => {
    const { state, effects } = run(stateWith(['a', 'b']), [{ type: 'CLEAR' }]);
    expect(state.tags).toEqual([]);
    expect(ofType(effects, 'remove').map((e) => e.source)).toEqual(['clear', 'clear']);
    expect(ofType(effects, 'change')[0]?.detail.reason).toBe('clear');
    expect(ofType(effects, 'announce')[0]?.ref.key).toBe('cleared');
  });

  it('reports remove when a disabled chip survives', () => {
    const start = stateWith(['a']);
    start.tags = [...start.tags, { id: 'keep', label: 'keep', disabled: true }];
    const { state, effects } = run(start, [{ type: 'CLEAR' }]);
    expect(state.tags.map((t) => t.id)).toEqual(['keep']);
    expect(ofType(effects, 'change')[0]?.detail.reason).toBe('remove');
    expect(ofType(effects, 'announce')[0]?.ref).toEqual({
      key: 'tagRemoved',
      params: { label: 'a', count: 1 },
    });
  });

  it('with a single tag still announces cleared', () => {
    const { effects } = run(stateWith(['a']), [{ type: 'CLEAR' }]);
    expect(ofType(effects, 'announce')[0]?.ref.key).toBe('cleared');
  });

  it.each([{ disabled: true }, { readOnly: true }])('is a no-op when %o', (over) => {
    const before = stateWith(['a']);
    expect(run(before, [{ type: 'CLEAR' }], makeConfig(over)).state).toBe(before);
  });
});

describe('BACKSPACE_EMPTY', () => {
  it('does nothing without tags', () => {
    const before = stateWith([]);
    const out = run(before, [{ type: 'BACKSPACE_EMPTY' }]);
    expect(out.state).toBe(before);
    expect(out.effects).toEqual([]);
  });

  it.each([{ disabled: true }, { readOnly: true }])('does nothing when %o', (over) => {
    const out = run(stateWith(['a']), [{ type: 'BACKSPACE_EMPTY' }], makeConfig(over));
    expect(out.state.pendingDelete).toBeNull();
    expect(out.effects).toEqual([]);
  });

  it('marks the last chip first and announces it', () => {
    const { state, effects } = run(stateWith(['a', 'b']), [{ type: 'BACKSPACE_EMPTY' }]);
    expect(state.pendingDelete).toBe('b');
    expect(effects).toEqual([
      { type: 'announce', ref: { key: 'tagSelectedForDelete', params: { label: 'b' } } },
    ]);
  });

  it('marks again when the pending chip is not the last one', () => {
    const { state } = run(stateWith(['a', 'b'], { pendingDelete: 'a' }), [
      { type: 'BACKSPACE_EMPTY' },
    ]);
    expect(state.pendingDelete).toBe('b');
    expect(state.tags).toHaveLength(2);
  });

  it('removes the last chip on the second press with source backspace', () => {
    const { state, effects } = run(stateWith(['a', 'b'], { pendingDelete: 'b' }), [
      { type: 'BACKSPACE_EMPTY' },
    ]);
    expect(labels(state)).toEqual(['a']);
    expect(state.pendingDelete).toBeNull();
    expect(ofType(effects, 'remove')[0]?.source).toBe('backspace');
    expect(ofType(effects, 'focus')).toEqual([{ type: 'focus', target: 'input' }]);
  });

  it('removes at once with backspaceRemovesImmediately', () => {
    const { state } = run(
      stateWith(['a', 'b']),
      [{ type: 'BACKSPACE_EMPTY' }],
      makeConfig({ backspaceRemovesImmediately: true }),
    );
    expect(labels(state)).toEqual(['a']);
  });
});

describe('RESET and SYNC', () => {
  it('RESET replaces tags and clears draft, selection, pending delete, editing and error', () => {
    const next = stateWith(['z']).tags;
    const { state, effects } = run(
      stateWith(['a'], {
        draft: 'x',
        selection: ['a'],
        pendingDelete: 'a',
        editing: { id: 'a', text: 'q' },
        error: { key: 'duplicate', params: {} },
      }),
      [{ type: 'RESET', tags: next }],
    );
    expect(state).toMatchObject({
      tags: next,
      draft: '',
      selection: [],
      pendingDelete: null,
      editing: null,
      error: null,
    });
    expect(ofType(effects, 'change')).toEqual([
      { type: 'change', tags: next, detail: { reason: 'reset' } },
    ]);
  });

  it('SYNC replaces tags silently and drops selected ids that vanished', () => {
    const { state, effects } = run(stateWith(['a', 'b'], { selection: ['a', 'b'], draft: 'k' }), [
      { type: 'SYNC', tags: stateWith(['b', 'c']).tags },
    ]);
    expect(labels(state)).toEqual(['b', 'c']);
    expect(state.selection).toEqual(['b']);
    expect(state.draft).toBe('k');
    expect(effects).toEqual([]);
  });
});
