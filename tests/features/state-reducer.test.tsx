import { act, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import type { StateReducer, Tag } from '../../src';
import { asyncValidate } from '../../src/async-validate';
import { history } from '../../src/history';
import { stateReducer } from '../../src/state-reducer';
import { expectNoViolations, flushLive, setup } from '../ui/helpers';
import { expectOrder, status } from './helpers';

const features = [stateReducer, history, asyncValidate];
const base = { 'aria-label': 'Tags', features } as const;
const input = (): HTMLInputElement => screen.getByRole('combobox');
const errorText = (): string | null =>
  document.querySelector('[data-ti-error]:not([hidden])')?.textContent ?? null;

// The three recipes of docs/how-to/state-reducer.md, as they are printed there.
const key = (tag: Tag): string => tag.label.trim().toLowerCase();

const blockDuplicates: StateReducer = (state, _action, changes) => {
  const seen = new Set<string>();
  const tags: Tag[] = [];
  const twins: Tag[] = [];
  for (const tag of changes.tags) {
    (seen.has(key(tag)) ? twins : tags).push(tag);
    seen.add(key(tag));
  }
  if (twins.length === 0) return changes;
  return {
    ...changes,
    tags,
    draft: tags.length === state.tags.length ? state.draft : changes.draft,
    error: `${twins.map((tag) => tag.label).join(', ')}: already on the list, in any spelling.`,
  };
};

const upperCase: StateReducer = (_state, _action, changes) => ({
  ...changes,
  tags: changes.tags.map((tag) => {
    const label = tag.label.toUpperCase();
    return label === tag.label ? tag : { ...tag, label };
  }),
});

const keepOpen: StateReducer = (state, action, changes) =>
  action.type === 'SELECT_ACTIVE' || action.type === 'SELECT_OPTION'
    ? { ...changes, open: true, activeIndex: state.activeIndex }
    : changes;

describe('recipe: block duplicates with an own rule and message', () => {
  const props = { ...base, allowDuplicates: true, stateReducer: blockDuplicates };

  it('keeps the text, shows and announces the message, and fires no change', async () => {
    const onChange = vi.fn();
    const onAdd = vi.fn();
    const { user, container } = setup(
      <TagsInput {...props} defaultValue={['React']} onChange={onChange} onAdd={onAdd} />,
    );
    await user.type(input(), 'REACT{Enter}');
    expectOrder(['React']);
    expect(input().value).toBe('REACT');
    expect(errorText()).toBe('REACT: already on the list, in any spelling.');
    expect(input()).toHaveAttribute('aria-invalid', 'true');
    expect(onChange).not.toHaveBeenCalled();
    expect(onAdd).not.toHaveBeenCalled();
    await flushLive();
    expect(status()).toBe('REACT: already on the list, in any spelling.');
    await expectNoViolations(container);
    await user.type(input(), '{Backspace}');
    expect(errorText()).toBeNull();
  });

  it('lets the other pieces of a paste through, as one change', async () => {
    const onChange = vi.fn();
    const { user } = setup(<TagsInput {...props} defaultValue={['React']} onChange={onChange} />);
    await user.click(input());
    await user.paste('vue, react, Vue, svelte');
    expectOrder(['React', 'vue', 'svelte']);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(
      ['React', 'vue', 'svelte'],
      expect.objectContaining({ reason: 'paste' }),
    );
    expect(errorText()).toBe('react, Vue: already on the list, in any spelling.');
  });
});

describe('recipe: upper case tags', () => {
  it('turns typed text, pasted text and suggestions into upper case, events included', async () => {
    const onChange = vi.fn();
    const onAdd = vi.fn();
    const { user } = setup(
      <TagsInput
        {...base}
        suggestions={['svelte', 'solid']}
        stateReducer={upperCase}
        onChange={onChange}
        onAdd={onAdd}
      />,
    );
    await user.type(input(), 'react{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(
      ['REACT'],
      expect.objectContaining({ reason: 'add' }),
    );
    expect(onAdd).toHaveBeenLastCalledWith(expect.objectContaining({ label: 'REACT' }), {
      source: 'typed',
    });
    await flushLive();
    expect(status()).toBe('REACT added. 1 tag.');
    await user.type(input(), 'sv{ArrowDown}{Enter}');
    expectOrder(['REACT', 'SVELTE']);
    expect(onAdd).toHaveBeenLastCalledWith(expect.objectContaining({ label: 'SVELTE' }), {
      source: 'suggestion',
    });
    await user.type(input(), 'React{Enter}');
    expectOrder(['REACT', 'SVELTE']);
    expect(errorText()).toBe('React is already added.');
  });

  it('works with a controlled value and with undo', async () => {
    function Controlled() {
      const [value, setValue] = useState<string[]>(['A']);
      return (
        <TagsInput {...base} history value={value} onChange={setValue} stateReducer={upperCase} />
      );
    }
    const { user } = setup(<Controlled />);
    await user.type(input(), 'b,c,');
    expectOrder(['A', 'B', 'C']);
    await user.keyboard('{Control>}z{/Control}');
    expectOrder(['A', 'B']);
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
    expectOrder(['A', 'B', 'C']);
  });

  it('rewrites an edited tag', async () => {
    const onEdit = vi.fn();
    const { user } = setup(
      <TagsInput
        {...base}
        editable
        defaultValue={['A']}
        stateReducer={upperCase}
        onEdit={onEdit}
      />,
    );
    await user.dblClick(screen.getByText('A'));
    await user.keyboard('{Control>}a{/Control}new{Enter}');
    expectOrder(['NEW']);
    expect(onEdit).toHaveBeenCalledWith(
      expect.objectContaining({ label: 'A' }),
      expect.objectContaining({ label: 'NEW' }),
    );
  });
});

describe('recipe: keep the list open after a selection', () => {
  it('stays open with the highlight in place and reports no close', async () => {
    const onOpenChange = vi.fn();
    const { user } = setup(
      <TagsInput
        {...base}
        suggestions={['Apple', 'Apricot', 'Avocado']}
        stateReducer={keepOpen}
        onOpenChange={onOpenChange}
      />,
    );
    await user.click(input());
    await user.keyboard('{ArrowDown}{Enter}');
    expectOrder(['Apple']);
    expect(input()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apricot', 'Avocado']);
    expect(input().getAttribute('aria-activedescendant')).toBe(
      screen.getAllByRole('option')[0]?.id,
    );
    await user.keyboard('{Enter}');
    expectOrder(['Apple', 'Apricot']);
    await user.click(screen.getByRole('option', { name: 'Avocado' }));
    expectOrder(['Apple', 'Apricot', 'Avocado']);
    expect(onOpenChange.mock.calls.filter(([open]) => open === false)).toEqual([]);
  });
});

describe('stateReducer in the component', () => {
  it('runs once per action under StrictMode, with plain data', async () => {
    const calls: string[] = [];
    const spy: StateReducer = (state, action, changes) => {
      calls.push(action.type);
      expect(Array.isArray(state.tags)).toBe(true);
      return changes;
    };
    const { user } = setup(
      <StrictMode>
        <TagsInput {...base} stateReducer={spy} />
      </StrictMode>,
    );
    await user.type(input(), 'a');
    expect(calls.filter((type) => type === 'INPUT')).toHaveLength(1);
    await user.keyboard('{Enter}');
    expect(calls.filter((type) => type === 'COMMIT_DRAFT')).toHaveLength(1);
    expectOrder(['a']);
  });

  it('always uses the reducer of the latest render', async () => {
    function Switch() {
      const [strict, setStrict] = useState(false);
      const reducer: StateReducer = (state, _a, changes) =>
        strict ? { ...changes, tags: state.tags } : changes;
      return (
        <>
          <button
            type="button"
            onClick={() => {
              setStrict(true);
            }}
          >
            lock
          </button>
          <TagsInput {...base} stateReducer={reducer} />
        </>
      );
    }
    const { user } = setup(<Switch />);
    await user.type(input(), 'a,');
    await user.click(screen.getByRole('button', { name: 'lock' }));
    await user.type(input(), 'b,');
    expectOrder(['a']);
  });

  it('a veto in a controlled field never reaches the parent', async () => {
    const onChange = vi.fn();
    const { user } = setup(
      <TagsInput
        {...base}
        value={['a']}
        onChange={onChange}
        stateReducer={(state, _a, changes) => ({ ...changes, tags: state.tags })}
      />,
    );
    await user.type(input(), 'b{Enter}{Backspace}{Backspace}');
    expectOrder(['a']);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('sees the verdict of an asynchronous check and can still refuse the tag', async () => {
    const seen: string[] = [];
    const onChange = vi.fn();
    const { user } = setup(
      <TagsInput
        {...base}
        validate={() => Promise.resolve(true as const)}
        onChange={onChange}
        stateReducer={(state, action, changes) => {
          seen.push(action.type);
          return action.type === 'VALIDATED' ? { ...changes, tags: state.tags } : changes;
        }}
      />,
    );
    await user.type(input(), 'a{Enter}');
    await act(async () => {
      await Promise.resolve();
    });
    expect(seen).toContain('VALIDATED');
    expectOrder([]);
    expect(document.querySelector('[data-pending]')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('survives a reducer that throws or returns nonsense', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let mode: 'throw' | 'junk' = 'throw';
    const { user } = setup(
      <TagsInput
        {...base}
        stateReducer={() => {
          if (mode === 'throw') throw new Error('boom');
          return { tags: 'no', draft: 1, open: 'x', activeIndex: 99, error: {} } as never;
        }}
      />,
    );
    await user.type(input(), 'a,');
    mode = 'junk';
    await user.type(input(), 'b,');
    expectOrder(['a', 'b']);
    expect(warn).toHaveBeenCalled();
  });

  it('does nothing without the feature and names the import in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const spy = vi.fn<StateReducer>((_s, _a, changes) => changes);
    const { user } = setup(<TagsInput aria-label="Tags" stateReducer={spy} />);
    await user.type(input(), 'a,');
    expectOrder(['a']);
    expect(spy).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      '[birka] The "stateReducer" option needs `features={[stateReducer]}`, imported from "birka/state-reducer".',
    );
  });
});
