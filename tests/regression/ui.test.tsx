import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import type { TagsInputHandle } from '../../src';

afterEach(() => {
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
});

describe('locked states', () => {
  it('readOnly: Ctrl+A then Backspace removes nothing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TagsInput aria-label="t" readOnly defaultValue={['a', 'b']} onChange={onChange} />);
    await user.click(screen.getByRole('combobox'));
    await user.keyboard('{Control>}a{/Control}{Backspace}');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('disabled: chips are not in the tab order and cannot be removed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TagsInput aria-label="t" disabled defaultValue={['a', 'b']} onChange={onChange} />);
    for (const chip of screen.getAllByRole('listitem')) expect(chip.tabIndex).toBe(-1);
    screen.getAllByRole('listitem')[0]?.focus();
    await user.keyboard('{Delete}');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('disabled and required does not block form submission', () => {
    const { container } = render(
      <form>
        <TagsInput aria-label="t" required disabled name="x" />
      </form>,
    );
    expect(container.querySelector('form')?.checkValidity()).toBe(true);
  });
});

describe('paste and add()', () => {
  it('a paste consumes the draft instead of duplicating it', async () => {
    const user = userEvent.setup();
    render(<TagsInput aria-label="t" />);
    const input = screen.getByRole<HTMLInputElement>('combobox');
    await user.type(input, 'hello');
    await user.paste('a,b');
    expect(input.value).toBe('');
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('handle.add keeps id, value and data of a Tag', () => {
    const ref = createRef<TagsInputHandle>();
    const onChange = vi.fn();
    render(<TagsInput aria-label="t" ref={ref} valueType="tag" onChange={onChange} />);
    act(() => {
      ref.current?.add({ id: 'x1', label: 'Red', value: '#f00', data: { n: 1 } });
    });
    expect(onChange.mock.calls[0]?.[0]).toEqual([
      expect.objectContaining({ id: 'x1', value: '#f00', data: { n: 1 } }),
    ]);
  });
});

describe('ids', () => {
  it('chip aria-labelledby resolves for labels with spaces', () => {
    const { container } = render(<TagsInput aria-label="t" defaultValue={['New York']} />);
    const chip = container.querySelector('li[data-tag]');
    const refs = (chip?.getAttribute('aria-labelledby') ?? '').split(/\s+/);
    expect(refs).toHaveLength(1);
    expect(refs.every((r) => document.getElementById(r) !== null)).toBe(true);
    expect(chip).toHaveAttribute('data-tag-key', 'New York');
  });
});

describe('clipboard', () => {
  it('Ctrl+C without a clipboard API does not throw', async () => {
    const user = userEvent.setup();
    render(<TagsInput aria-label="t" defaultValue={['a', 'b']} />);
    screen.getAllByRole('listitem')[0]?.focus();
    await expect(user.keyboard('{Control>}c{/Control}')).resolves.not.toThrow();
  });

  it('Ctrl+X without a clipboard API still removes the tag', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TagsInput aria-label="t" defaultValue={['a', 'b']} onChange={onChange} />);
    screen.getAllByRole('listitem')[0]?.focus();
    await user.keyboard('{Control>}x{/Control}');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('swallows a rejected clipboard write', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const onChange = vi.fn();
    render(<TagsInput aria-label="t" defaultValue={['a']} onChange={onChange} />);
    screen.getAllByRole('listitem')[0]?.focus();
    await user.keyboard('{Control>}x{/Control}');
    expect(writeText).toHaveBeenCalledWith('a');
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('editing', () => {
  it('controlled strings: focus returns to the edited chip', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [v, setV] = useState(['alpha', 'beta']);
      return <TagsInput aria-label="t" editable value={v} onChange={setV} />;
    }
    render(<Controlled />);
    await user.dblClick(screen.getAllByRole('listitem')[0]!);
    await user.keyboard('{Control>}a{/Control}gamma{Enter}');
    expect(screen.getAllByRole('listitem')[0]).toHaveFocus();
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('gamma');
  });

  it('an edited tag takes its value from the new label', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TagsInput
        aria-label="t"
        editable
        valueType="tag"
        defaultValue={[{ id: '1', label: 'Red', value: '#f00' }]}
        onChange={onChange}
      />,
    );
    await user.dblClick(screen.getAllByRole('listitem')[0]!);
    await user.keyboard('{Control>}a{/Control}Blue{Enter}');
    expect(onChange.mock.calls[0]?.[0]).toEqual([{ id: '1', label: 'Blue', value: 'Blue' }]);
  });
});

describe('focus handling', () => {
  it('mousedown on the remove button does not blur the input (Safari gives no relatedTarget)', async () => {
    const user = userEvent.setup();
    render(<TagsInput aria-label="t" defaultValue={['a']} addOnBlur />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'draft');
    const button = screen.getByRole('button', { name: 'Remove a' });
    const down = createEvent.mouseDown(button);
    fireEvent(button, down);
    expect(down.defaultPrevented).toBe(true);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('a rejected typed piece arriving through input events drops its delimiter', () => {
    render(<TagsInput aria-label="t" defaultValue={['abc']} />);
    const input = screen.getByRole<HTMLInputElement>('combobox');
    fireEvent.change(input, { target: { value: 'abc,' } });
    expect(input.value).toBe('abc');
  });
});
