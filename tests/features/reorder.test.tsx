import { fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import { reorder } from '../../src/reorder';
import { expectNoViolations, flushLive, setup } from '../ui/helpers';
import {
  chipEls,
  chipLabels,
  drag,
  expectOrder,
  focused,
  layoutRow,
  pointer,
  polyfillPointerCapture,
  status,
} from './helpers';

beforeAll(polyfillPointerCapture);

const base = {
  'aria-label': 'Tags',
  features: [reorder],
  reorderable: true,
  defaultValue: ['a', 'b', 'c'],
} as const;
const chip = (label: string): HTMLElement =>
  chipEls().find((el) => el.getAttribute('data-tag-key') === label)!;

async function focusChip(user: ReturnType<typeof setup>['user'], label: string): Promise<void> {
  await user.click(screen.getByRole('combobox'));
  chip(label).focus();
}

describe('keyboard', () => {
  it('moves the focused tag with Alt+Arrow, keeps focus on it and announces the position', async () => {
    const onReorder = vi.fn();
    const onChange = vi.fn();
    const { user } = setup(<TagsInput {...base} onReorder={onReorder} onChange={onChange} />);
    await focusChip(user, 'b');
    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}');
    expectOrder(['b', 'a', 'c']);
    expect(focused()).toBe('b');
    expect(onReorder).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }), {
      from: 1,
      to: 0,
      tags: expect.any(Array) as unknown,
    });
    expect(onChange).toHaveBeenCalledWith(
      ['b', 'a', 'c'],
      expect.objectContaining({ reason: 'reorder' }),
    );
    await flushLive();
    expect(status()).toBe('b moved to position 1 of 3.');
    await user.keyboard('{Alt>}{ArrowRight}{ArrowRight}{/Alt}');
    expectOrder(['a', 'c', 'b']);
    expect(focused()).toBe('b');
  });

  it('moves to the ends with Alt+Home and Alt+End', async () => {
    const { user } = setup(<TagsInput {...base} />);
    await focusChip(user, 'b');
    await user.keyboard('{Alt>}{End}{/Alt}');
    expectOrder(['a', 'c', 'b']);
    await user.keyboard('{Alt>}{Home}{/Alt}');
    expectOrder(['b', 'a', 'c']);
  });

  it('announces instead of moving at an edge', async () => {
    const onChange = vi.fn();
    const { user } = setup(<TagsInput {...base} onChange={onChange} />);
    await focusChip(user, 'a');
    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}');
    await flushLive();
    expect(status()).toBe('a is already first.');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('follows the visual direction in right-to-left text', async () => {
    const { user } = setup(<TagsInput {...base} dir="rtl" />);
    await focusChip(user, 'b');
    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}');
    expectOrder(['a', 'c', 'b']);
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}');
    expectOrder(['a', 'b', 'c']);
  });

  it('submits the new order', async () => {
    const { user, container } = setup(
      <form>
        <TagsInput {...base} name="t" />
      </form>,
    );
    await focusChip(user, 'c');
    await user.keyboard('{Alt>}{Home}{/Alt}');
    expect(new FormData(container.querySelector('form')!).getAll('t')).toEqual(['c', 'a', 'b']);
  });

  it('works for controlled values: the parent decides', async () => {
    const onChange = vi.fn();
    const { user } = setup(
      <TagsInput {...base} defaultValue={undefined} value={['a', 'b', 'c']} onChange={onChange} />,
    );
    await focusChip(user, 'a');
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}');
    expect(onChange).toHaveBeenCalledWith(['b', 'a', 'c'], expect.anything());
    expectOrder(['a', 'b', 'c']);
  });

  it('keeps plain arrows and Shift+Alt for navigation and selection', async () => {
    const { user } = setup(<TagsInput {...base} />);
    await focusChip(user, 'b');
    await user.keyboard('{ArrowLeft}');
    expect(focused()).toBe('a');
    expectOrder(['a', 'b', 'c']);
  });

  it('ignores Alt+Arrow while an IME composes', async () => {
    const { user } = setup(<TagsInput {...base} />);
    await focusChip(user, 'b');
    fireEvent.keyDown(chip('b'), { key: 'ArrowLeft', altKey: true, isComposing: true });
    expectOrder(['a', 'b', 'c']);
  });

  it('is inert when disabled, read only or not switched on', async () => {
    for (const props of [{ disabled: true }, { readOnly: true }, { reorderable: false }]) {
      const { user, unmount } = setup(<TagsInput {...base} {...props} />);
      if (props.disabled !== true) await focusChip(user, 'b');
      fireEvent.keyDown(chip('b'), { key: 'ArrowLeft', altKey: true });
      expectOrder(['a', 'b', 'c']);
      expect(chip('b')).not.toHaveAttribute('data-reorderable');
      unmount();
    }
  });
});

describe('pointer', () => {
  it('drags a tag onto another and drops it there', () => {
    const onReorder = vi.fn();
    setup(<TagsInput {...base} onReorder={onReorder} />);
    layoutRow();
    const a = chip('a');
    fireEvent.pointerDown(a, { ...pointer, clientX: 20, clientY: 10 });
    fireEvent.pointerMove(a, { ...pointer, clientX: 60, clientY: 10 });
    expect(a).toHaveAttribute('data-dragging');
    expect(a.style.transform).toContain('40px');
    expect(chip('b')).toHaveAttribute('data-drop-target');
    fireEvent.pointerMove(a, { ...pointer, clientX: 115, clientY: 10 });
    expect(chip('b')).not.toHaveAttribute('data-drop-target');
    expect(chip('c')).toHaveAttribute('data-drop-target');
    fireEvent.pointerUp(a, { ...pointer, clientX: 115, clientY: 10 });
    expectOrder(['b', 'c', 'a']);
    expect(onReorder).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'a' }),
      expect.objectContaining({ from: 0, to: 2 }),
    );
    expect(
      chipEls().every(
        (el) => !el.hasAttribute('data-dragging') && !el.hasAttribute('data-drop-target'),
      ),
    ).toBe(true);
    expect(chip('a').style.transform).toBe('');
  });

  it('drags backwards and keeps focus on the moved tag', () => {
    setup(<TagsInput {...base} />);
    layoutRow();
    drag(chip('c'), 120, 10);
    expectOrder(['c', 'a', 'b']);
    expect(focused()).toBe('c');
  });

  it('works in right-to-left layouts because it follows geometry', () => {
    setup(<TagsInput {...base} dir="rtl" />);
    layoutRow(40, 10, true);
    // a is the rightmost chip at x 100..140, c the leftmost at 0..40
    drag(chip('a'), 120, 20);
    expectOrder(['b', 'c', 'a']);
  });

  it('treats a press that stays under the threshold as a click', () => {
    const onReorder = vi.fn();
    setup(<TagsInput {...base} onReorder={onReorder} />);
    layoutRow();
    const a = chip('a');
    fireEvent.pointerDown(a, { ...pointer, clientX: 20, clientY: 10 });
    fireEvent.pointerMove(a, { ...pointer, clientX: 22, clientY: 10 });
    fireEvent.pointerUp(a, { ...pointer, clientX: 22, clientY: 10 });
    expect(onReorder).not.toHaveBeenCalled();
    expect(a).not.toHaveAttribute('data-dragging');
  });

  it('does nothing when dropped on its own place', () => {
    const onChange = vi.fn();
    setup(<TagsInput {...base} onChange={onChange} />);
    layoutRow();
    drag(chip('b'), 70, 75);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('cancels with Escape, with pointercancel and when capture is lost', () => {
    setup(<TagsInput {...base} />);
    layoutRow();
    const a = chip('a');
    fireEvent.pointerDown(a, { ...pointer, clientX: 20, clientY: 10 });
    fireEvent.pointerMove(a, { ...pointer, clientX: 115, clientY: 10 });
    fireEvent.keyDown(a, { key: 'Escape' });
    fireEvent.pointerUp(a, { ...pointer, clientX: 115, clientY: 10 });
    expectOrder(['a', 'b', 'c']);
    expect(a).not.toHaveAttribute('data-dragging');
    fireEvent.pointerDown(a, { ...pointer, clientX: 20, clientY: 10 });
    fireEvent.pointerMove(a, { ...pointer, clientX: 115, clientY: 10 });
    fireEvent.pointerCancel(a, { ...pointer });
    expectOrder(['a', 'b', 'c']);
    fireEvent.pointerDown(a, { ...pointer, clientX: 20, clientY: 10 });
    fireEvent.pointerMove(a, { ...pointer, clientX: 115, clientY: 10 });
    fireEvent.lostPointerCapture(a, { ...pointer });
    expectOrder(['a', 'b', 'c']);
  });

  it('ignores the right button, secondary pointers, the remove button and a second finger', () => {
    setup(<TagsInput {...base} />);
    layoutRow();
    const a = chip('a');
    drag(a, 20, 115, { button: 2 });
    drag(a, 20, 115, { isPrimary: false });
    drag(a.querySelector('button')!, 20, 115);
    expectOrder(['a', 'b', 'c']);
  });

  it('ignores moves from another pointer while one drag is active', () => {
    setup(<TagsInput {...base} />);
    layoutRow();
    const a = chip('a');
    fireEvent.pointerDown(a, { ...pointer, clientX: 20, clientY: 10 });
    fireEvent.pointerMove(a, { ...pointer, pointerId: 2, clientX: 115, clientY: 10 });
    expect(a).not.toHaveAttribute('data-dragging');
    fireEvent.pointerUp(a, { ...pointer, pointerId: 2, clientX: 115, clientY: 10 });
    fireEvent.pointerUp(a, { ...pointer, clientX: 20, clientY: 10 });
  });

  it('drags the pressed tag when a fast move is first reported by another tag', () => {
    setup(<TagsInput {...base} />);
    layoutRow();
    const [a, , c] = chipEls();
    fireEvent.pointerDown(a!, { ...pointer, clientX: 20, clientY: 10 });
    // No capture yet: the pointer is already over the last tag when the first move arrives.
    fireEvent.pointerMove(c!, { ...pointer, clientX: 115, clientY: 10 });
    expect(a).toHaveAttribute('data-dragging');
    expect(c).not.toHaveAttribute('data-dragging');
    expect(a!.hasPointerCapture(pointer.pointerId)).toBe(true);
    fireEvent.pointerUp(c!, { ...pointer, clientX: 115, clientY: 10 });
    expectOrder(['b', 'c', 'a']);
    expect(document.querySelector('[data-dragging], [data-drop-target]')).toBeNull();
  });

  it('supports touch and pen pointers', () => {
    setup(<TagsInput {...base} />);
    layoutRow();
    drag(chip('a'), 20, 115, { pointerType: 'touch' });
    expectOrder(['b', 'c', 'a']);
    layoutRow();
    drag(chip('c'), 70, 20, { pointerType: 'pen' });
    expectOrder(['c', 'b', 'a']);
  });

  it('does not start a drag while a tag is being edited', async () => {
    const { user } = setup(<TagsInput {...base} editable />);
    layoutRow();
    await user.dblClick(chip('a'));
    const input = document.querySelector<HTMLInputElement>('[data-ti-edit]')!;
    expect(input).toBeInTheDocument();
    fireEvent.pointerDown(chip('a'), { ...pointer, clientX: 20, clientY: 10 });
    fireEvent.pointerMove(chip('a'), { ...pointer, clientX: 115, clientY: 10 });
    expect(chip('a')).not.toHaveAttribute('data-dragging');
  });

  it('survives an unmount in the middle of a drag', () => {
    const { unmount } = setup(<TagsInput {...base} />);
    layoutRow();
    const a = chip('a');
    fireEvent.pointerDown(a, { ...pointer, clientX: 20, clientY: 10 });
    fireEvent.pointerMove(a, { ...pointer, clientX: 115, clientY: 10 });
    expect(() => {
      unmount();
    }).not.toThrow();
  });

  it('survives the dragged tag being removed by the parent mid drag', () => {
    const { rerender } = render(
      <TagsInput {...base} defaultValue={undefined} value={['a', 'b', 'c']} />,
    );
    layoutRow();
    const a = chip('a');
    fireEvent.pointerDown(a, { ...pointer, clientX: 20, clientY: 10 });
    fireEvent.pointerMove(a, { ...pointer, clientX: 115, clientY: 10 });
    rerender(<TagsInput {...base} defaultValue={undefined} value={['b', 'c']} />);
    expect(chipLabels()).toEqual(['b', 'c']);
  });

  it('moves one tag among 300 without losing any', () => {
    const many = Array.from({ length: 300 }, (_, i) => `t${String(i)}`);
    setup(<TagsInput {...base} defaultValue={many} />);
    layoutRow(10, 1);
    drag(chip('t0'), 5, 11 * 299 + 5);
    expect(chipLabels()).toHaveLength(300);
    expect(chipLabels().at(-1)).toBe('t0');
  });
});

describe('buttons, hint and ARIA', () => {
  it('offers move buttons as the single-pointer alternative to dragging', async () => {
    const { user } = setup(<TagsInput {...base} moveButtons />);
    await user.click(screen.getByRole('button', { name: 'Move b later' }));
    expectOrder(['a', 'c', 'b']);
    expect(screen.getByRole('button', { name: 'Move b later', hidden: true })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'Move a earlier' }));
    expectOrder(['a', 'c', 'b']);
  });

  it('shows no move buttons by default or when not reorderable', () => {
    setup(<TagsInput {...base} />);
    expect(screen.queryByRole('button', { name: /Move/ })).toBeNull();
    setup(<TagsInput {...base} reorderable={false} moveButtons />);
    expect(screen.queryByRole('button', { name: /Move/ })).toBeNull();
  });

  it('describes the shortcut to assistive technology', () => {
    setup(<TagsInput {...base} />);
    const hint = document.getElementById(chip('a').getAttribute('aria-describedby') ?? '');
    expect(hint?.textContent).toContain('Alt');
    expect(chip('a')).toHaveAttribute('aria-keyshortcuts');
  });

  it('localises hint, buttons and announcements', async () => {
    const { de } = await import('../../src/locales/de');
    const { user } = setup(<TagsInput {...base} messages={de} locale="de" moveButtons />);
    expect(screen.getAllByRole('button', { name: 'b nach hinten verschieben' })).toHaveLength(1);
    await focusChip(user, 'b');
    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}');
    await flushLive();
    expect(status()).toBe('b an Position 1 von 3 verschoben.');
  });

  it('warns in development when reorderable is set without the feature', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setup(<TagsInput aria-label="t" reorderable defaultValue={['a']} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('birka/reorder'));
  });

  it('has no axe violations while reorderable, with buttons and in right-to-left', async () => {
    const { container } = setup(<TagsInput {...base} moveButtons dir="rtl" />);
    await expectNoViolations(container);
  });
});

describe('StrictMode', () => {
  it('reorders once per gesture', async () => {
    const onReorder = vi.fn();
    const { user } = setup(
      <StrictMode>
        <TagsInput {...base} onReorder={onReorder} />
      </StrictMode>,
    );
    await focusChip(user, 'b');
    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}');
    expect(onReorder).toHaveBeenCalledTimes(1);
    layoutRow();
    drag(chip('b'), 20, 115);
    expect(onReorder).toHaveBeenCalledTimes(2);
  });
});
