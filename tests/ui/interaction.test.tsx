import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import type { TagsInputHandle, TagsInputProps } from '../../src';
import { createRef } from 'react';
import { FRUITS, flushLive, setup } from './helpers';

const base = { 'aria-label': 'Fruits', suggestions: FRUITS } as const;
const chips = () => screen.queryAllByRole('listitem').map((li) => li.textContent.replace('×', ''));

function Controlled(props: Partial<TagsInputProps> & { mapValue?: (v: string[]) => string[] }) {
  const [value, setValue] = useState<string[]>([]);
  return (
    <TagsInput
      {...base}
      {...props}
      value={value}
      onChange={(next) => {
        setValue(props.mapValue ? props.mapValue(next) : next);
      }}
    />
  );
}

describe('adding tags', () => {
  it('adds the highlighted suggestion with ArrowDown + Enter and clears the input', async () => {
    const onChange = vi.fn();
    const { user } = setup(<TagsInput {...base} onChange={onChange} />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'ap{ArrowDown}{ArrowDown}{Enter}');
    expect(chips()).toEqual(['Apricot']);
    expect(input).toHaveValue('');
    expect(onChange).toHaveBeenCalledWith(['Apricot'], expect.objectContaining({ reason: 'add' }));
  });

  it('adds a clicked suggestion and keeps focus in the input', async () => {
    const { user } = setup(<TagsInput {...base} />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'ban');
    await user.click(screen.getByRole('option', { name: /Banana/ }));
    expect(chips()).toEqual(['Banana']);
    expect(input).toHaveFocus();
  });

  it('creates tags from free text when allowed and not otherwise', async () => {
    const { user, unmount } = setup(<TagsInput {...base} />);
    await user.type(screen.getByRole('combobox'), 'kiwi{Enter}');
    expect(chips()).toEqual(['kiwi']);
    unmount();
    const second = setup(<TagsInput {...base} allowCreate={false} />);
    await second.user.type(screen.getByRole('combobox'), 'kiwi{Enter}');
    expect(chips()).toEqual([]);
    expect(screen.getByRole('combobox')).toHaveValue('kiwi');
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows a create option that can be picked and is labelled', async () => {
    const { user } = setup(<TagsInput {...base} />);
    await user.type(screen.getByRole('combobox'), 'kiwi');
    await user.click(screen.getByRole('option', { name: 'Add "kiwi"' }));
    expect(chips()).toEqual(['kiwi']);
  });

  it('commits on comma and ignores a lone comma', async () => {
    const { user } = setup(<TagsInput {...base} />);
    const input = screen.getByRole('combobox');
    await user.type(input, ',');
    expect(chips()).toEqual([]);
    await user.type(input, 'a,b,');
    expect(chips()).toEqual(['a', 'b']);
  });

  it('splits delimiters that arrive through input events (mobile keyboards)', () => {
    setup(<TagsInput {...base} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'x,y,z' } });
    expect(chips()).toEqual(['x', 'y']);
    expect(screen.getByRole('combobox')).toHaveValue('z');
  });

  it('pastes "a, b, c" as three chips with one onChange, and handles a trailing comma', async () => {
    const onChange = vi.fn();
    const { user } = setup(<TagsInput {...base} onChange={onChange} />);
    await user.click(screen.getByRole('combobox'));
    await user.paste('a, b, c,');
    expect(chips()).toEqual(['a', 'b', 'c']);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('inserts normally for a single pasted word and honours pasteBehavior insert', async () => {
    const { user, unmount } = setup(<TagsInput {...base} />);
    await user.click(screen.getByRole('combobox'));
    await user.paste('word');
    expect(screen.getByRole('combobox')).toHaveValue('word');
    unmount();
    const second = setup(<TagsInput {...base} pasteBehavior="insert" />);
    await second.user.click(screen.getByRole('combobox'));
    await second.user.paste('a, b');
    expect(screen.getByRole('combobox')).toHaveValue('a, b');
  });

  it('pastes 1000 unique items in one change within a smoke budget', async () => {
    const onChange = vi.fn();
    const { user } = setup(<TagsInput {...base} onChange={onChange} maxPasteItems={2000} />);
    await user.click(screen.getByRole('combobox'));
    const start = performance.now();
    await user.paste(Array.from({ length: 1000 }, (_, i) => `item${String(i)}`).join('\n'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(chips()).toHaveLength(1000);
    expect(performance.now() - start).toBeLessThan(15_000);
  });

  it('rejects duplicates, calls onDuplicate and flashes the existing chip', async () => {
    const onDuplicate = vi.fn();
    const { user } = setup(
      <TagsInput {...base} defaultValue={['Apple']} onDuplicate={onDuplicate} />,
    );
    await user.type(screen.getByRole('combobox'), 'apple{Enter}');
    expect(chips()).toEqual(['Apple']);
    expect(onDuplicate).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('listitem')[0]).toHaveAttribute('data-flash');
  });

  it('stops at maxTags, announces it and blocks typing', async () => {
    const onReject = vi.fn();
    const { user } = setup(<TagsInput {...base} maxTags={3} onReject={onReject} />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'a{Enter}b{Enter}c{Enter}');
    expect(chips()).toEqual(['a', 'b', 'c']);
    expect(input).toHaveAttribute('readonly');
    await user.type(input, 'd');
    expect(input).toHaveValue('');
    expect(input.closest('[data-ti-root]')).toHaveAttribute('data-max-reached');
    await flushLive(50);
    expect(screen.getByRole('status')).toHaveTextContent('Maximum of 3 tags reached.');
  });

  it('validates synchronously and keeps invalid text in the draft', async () => {
    const validate = (tag: { label: string }) =>
      tag.label.length > 3 ? 'Too long' : (true as const);
    const { user } = setup(<TagsInput {...base} validate={validate} />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'abcd{Enter}');
    expect(input).toHaveValue('abcd');
    const describedBy = input.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(describedBy)).toHaveTextContent('Too long');
  });

  it('commits the draft on blur with addOnBlur but not when moving to an option', async () => {
    const { user } = setup(
      <>
        <TagsInput {...base} addOnBlur />
        <button type="button">out</button>
      </>,
    );
    const input = screen.getByRole('combobox');
    await user.type(input, 'zed');
    await user.click(screen.getByRole('button', { name: 'out' }));
    expect(chips()).toEqual(['zed']);
    await user.type(input, 'ban');
    await user.click(screen.getByRole('option', { name: /Banana/ }));
    expect(chips()).toEqual(['zed', 'Banana']);
  });
});

describe('keyboard', () => {
  it('Escape closes the popup first and clears the draft second', async () => {
    const { user } = setup(<TagsInput {...base} />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'ap');
    await user.keyboard('{Escape}');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveValue('ap');
    await user.keyboard('{Escape}');
    expect(input).toHaveValue('');
  });

  it('Backspace twice removes the last chip; typed text is only deleted as text', async () => {
    const { user } = setup(<TagsInput {...base} defaultValue={['a', 'b']} />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'x{Backspace}');
    expect(chips()).toEqual(['a', 'b']);
    await user.keyboard('{Backspace}');
    expect(chips()).toEqual(['a', 'b']);
    expect(screen.getAllByRole('listitem')[1]).toHaveAttribute('data-selected');
    await user.keyboard('{Backspace}');
    expect(chips()).toEqual(['a']);
  });

  it('navigates chips with arrows and removes with Delete, focusing the neighbour', async () => {
    const { user } = setup(<TagsInput {...base} defaultValue={['a', 'b', 'c']} />);
    await user.click(screen.getByRole('combobox'));
    await user.keyboard('{ArrowLeft}');
    expect(screen.getAllByRole('listitem')[2]).toHaveFocus();
    await user.keyboard('{ArrowLeft}{Delete}');
    expect(chips()).toEqual(['a', 'c']);
    expect(screen.getAllByRole('listitem')[1]).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('combobox')).toHaveFocus();
  });

  it('redirects printable keys from a chip to the input', async () => {
    const { user } = setup(<TagsInput {...base} defaultValue={['a']} />);
    await user.click(screen.getByRole('combobox'));
    await user.keyboard('{ArrowLeft}x');
    expect(screen.getByRole('combobox')).toHaveFocus();
    expect(screen.getByRole('combobox')).toHaveValue('x');
  });

  it('Ctrl+A on an empty draft selects all chips and Backspace removes them in one change', async () => {
    const onChange = vi.fn();
    const { user } = setup(
      <TagsInput {...base} defaultValue={['a', 'b', 'c']} onChange={onChange} />,
    );
    await user.click(screen.getByRole('combobox'));
    await user.keyboard('{Control>}a{/Control}');
    expect(screen.getAllByRole('listitem').every((li) => li.hasAttribute('data-selected'))).toBe(
      true,
    );
    await user.keyboard('{Backspace}');
    expect(chips()).toEqual([]);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('copies selected chips with Ctrl+C', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const { user } = setup(<TagsInput {...base} defaultValue={['a', 'b']} />);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await user.click(screen.getByRole('combobox'));
    await user.keyboard('{Control>}a{/Control}{ArrowLeft}');
    screen.getAllByRole('listitem')[1]?.focus();
    await user.keyboard('{Control>}c{/Control}');
    expect(writeText).toHaveBeenCalledWith('a, b');
  });

  it('toggles chip selection with Space and extends with Shift+Arrow', async () => {
    const { user } = setup(<TagsInput {...base} defaultValue={['a', 'b', 'c']} />);
    await user.click(screen.getByRole('combobox'));
    await user.keyboard('{ArrowLeft} ');
    expect(screen.getAllByRole('listitem')[2]).toHaveAttribute('data-selected');
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    expect(screen.getAllByRole('listitem')[1]).toHaveAttribute('data-selected');
  });

  it('opens with ArrowDown on a closed popup and wraps highlights', async () => {
    const { user } = setup(<TagsInput {...base} openOnFocus={false} />);
    const input = screen.getByRole('combobox');
    await user.click(input);
    expect(input).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard('{ArrowUp}');
    expect(input).toHaveAttribute('aria-expanded', 'true');
    const options = screen.getAllByRole('option');
    expect(input.getAttribute('aria-activedescendant')).toBe(options.at(-1)?.id);
    await user.keyboard('{ArrowDown}');
    expect(input.getAttribute('aria-activedescendant')).toBe(options[0]?.id);
  });

  it('ignores Enter while composing', () => {
    setup(<TagsInput {...base} />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'あ' } });
    fireEvent.compositionStart(input);
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(chips()).toEqual([]);
    fireEvent.compositionEnd(input);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(chips()).toEqual([]);
  });
});

describe('editing', () => {
  it('edits a chip by double click and Enter, cancels with Escape', async () => {
    const { user } = setup(<TagsInput {...base} defaultValue={['alpha']} editable />);
    await user.dblClick(screen.getByText('alpha'));
    const edit = screen.getByRole('textbox', { name: 'alpha' });
    expect(edit).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(chips()).toEqual(['alpha']);
    screen.getAllByRole('listitem')[0]?.focus();
    await user.keyboard('{Enter}');
    await user.keyboard('{Control>}a{/Control}beta{Enter}');
    expect(chips()).toEqual(['beta']);
    expect(screen.getAllByRole('listitem')[0]).toHaveFocus();
  });
});

describe('controlled and uncontrolled', () => {
  it('uncontrolled tracks changes internally', async () => {
    const { user } = setup(<TagsInput {...base} defaultValue={['a']} />);
    await user.type(screen.getByRole('combobox'), 'b{Enter}');
    expect(chips()).toEqual(['a', 'b']);
  });

  it('controlled: a parent that ignores onChange leaves the UI unchanged', async () => {
    const { user } = setup(<TagsInput {...base} value={['a']} onChange={() => undefined} />);
    await user.type(screen.getByRole('combobox'), 'b{Enter}');
    expect(chips()).toEqual(['a']);
  });

  it('controlled: a parent that transforms the value is reflected', async () => {
    const { user } = setup(<Controlled mapValue={(v) => v.map((s) => s.toUpperCase())} />);
    await user.type(screen.getByRole('combobox'), 'b{Enter}');
    expect(chips()).toEqual(['B']);
  });

  it('a new but equal value array keeps the draft', async () => {
    const { user, rerender } = setup(<TagsInput {...base} value={['a']} />);
    await user.type(screen.getByRole('combobox'), 'typ');
    rerender(<TagsInput {...base} value={['a']} />);
    expect(screen.getByRole('combobox')).toHaveValue('typ');
  });

  it('supports controlled inputValue', async () => {
    const onInputChange = vi.fn();
    const { user } = setup(
      <TagsInput {...base} inputValue="fixed" onInputChange={onInputChange} />,
    );
    await user.type(screen.getByRole('combobox'), 'x');
    expect(screen.getByRole('combobox')).toHaveValue('fixed');
    expect(onInputChange).toHaveBeenCalledWith('fixedx', 'type');
  });

  it('returns tag objects when the consumer uses objects', async () => {
    const onChange = vi.fn();
    const { user } = setup(
      <TagsInput
        aria-label="t"
        suggestions={[{ id: '1', label: 'One', data: 7 }]}
        onChange={onChange}
      />,
    );
    await user.type(screen.getByRole('combobox'), 'on{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith(
      [expect.objectContaining({ id: '1', label: 'One', data: 7 })],
      expect.anything(),
    );
  });
});

describe('imperative handle and callbacks', () => {
  it('exposes focus, add, remove, commit, validate, clear', async () => {
    const ref = createRef<TagsInputHandle>();
    let strict = false;
    const validate = (t: { label: string }) =>
      strict && t.label === 'one' ? 'no' : (true as const);
    const { user } = setup(<TagsInput {...base} ref={ref} validate={validate} />);
    act(() => {
      ref.current?.focus();
    });
    expect(screen.getByRole('combobox')).toHaveFocus();
    act(() => {
      ref.current?.add('one');
      ref.current?.add('two');
    });
    expect(chips()).toEqual(['one', 'two']);
    strict = true;
    expect(ref.current?.validate()).toMatchObject({ valid: false, errors: [{ message: 'no' }] });
    await user.type(screen.getByRole('combobox'), 'draft');
    await act(async () => {
      expect(await ref.current?.commit()).toBe(true);
    });
    strict = false;
    expect(chips()).toContain('draft');
    act(() => {
      ref.current?.remove('one');
    });
    expect(chips()).not.toContain('one');
    act(() => {
      ref.current?.clearInput();
      ref.current?.blur();
      ref.current?.clear();
    });
    expect(chips()).toEqual([]);
  });

  it('fires onAdd, onRemove, onOpenChange, onHighlightChange, onFocus and onBlur once', async () => {
    const cb = {
      onAdd: vi.fn(),
      onRemove: vi.fn(),
      onOpenChange: vi.fn(),
      onHighlightChange: vi.fn(),
      onFocus: vi.fn(),
      onBlur: vi.fn(),
    };
    const { user } = setup(
      <>
        <TagsInput {...base} {...cb} />
        <button type="button">out</button>
      </>,
    );
    await user.type(screen.getByRole('combobox'), 'ban{ArrowDown}{Enter}');
    expect(cb.onAdd).toHaveBeenCalledWith(expect.objectContaining({ label: 'Banana' }), {
      source: 'suggestion',
    });
    expect(cb.onOpenChange).toHaveBeenCalledWith(true, expect.any(String));
    expect(cb.onHighlightChange).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Remove Banana' }));
    expect(cb.onRemove).toHaveBeenCalledWith(expect.objectContaining({ label: 'Banana' }), {
      source: 'button',
    });
    expect(cb.onFocus).toHaveBeenCalledTimes(1);
    expect(cb.onBlur).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'out' }));
    expect(cb.onBlur).toHaveBeenCalledTimes(1);
  });

  it('debounces the result-count announcement instead of announcing per keystroke', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { user } = setup(<TagsInput {...base} />);
      const status = screen.getByRole('status');
      await user.type(screen.getByRole('combobox'), 'ap');
      expect(status).toHaveTextContent('');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(400);
      });
      await waitFor(() => {
        expect(status).toHaveTextContent('3 suggestions available');
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('re-announces identical text (clear, then set)', async () => {
    const { user } = setup(<TagsInput {...base} />);
    const input = screen.getByRole('combobox');
    const status = screen.getByRole('status');
    await user.type(input, 'a{Enter}');
    await flushLive(50);
    expect(status).toHaveTextContent('a added. 1 tag.');
    await user.click(screen.getByRole('button', { name: 'Remove a' }));
    await user.type(input, 'a{Enter}');
    await flushLive(50);
    expect(status).toHaveTextContent('a added. 1 tag.');
  });
});
