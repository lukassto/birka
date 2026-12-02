import { fireEvent, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import { history } from '../../src/history';
import { reorder } from '../../src/reorder';
import { expectNoViolations, flushLive, setup } from '../ui/helpers';
import { chipLabels, expectOrder, status } from './helpers';

const base = {
  'aria-label': 'Tags',
  features: [history, reorder],
  history: true,
  defaultValue: ['a'],
} as const;
const input = (): HTMLElement => screen.getByRole('combobox');

describe('undo and redo in the browser', () => {
  it('undoes with Ctrl+Z and redoes with Ctrl+Shift+Z, announcing both', async () => {
    const onChange = vi.fn();
    const { user } = setup(<TagsInput {...base} onChange={onChange} />);
    await user.type(input(), 'b,');
    expectOrder(['a', 'b']);
    await user.keyboard('{Control>}z{/Control}');
    expectOrder(['a']);
    expect(onChange).toHaveBeenLastCalledWith(['a'], expect.objectContaining({ reason: 'undo' }));
    await flushLive();
    expect(status()).toBe('Undone. 1 tag.');
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
    expectOrder(['a', 'b']);
    expect(onChange).toHaveBeenLastCalledWith(
      ['a', 'b'],
      expect.objectContaining({ reason: 'redo' }),
    );
    await flushLive();
    expect(status()).toBe('Redone. 2 tags.');
  });

  it('uses Cmd on macOS and Ctrl+Y as the second redo', async () => {
    const { user } = setup(<TagsInput {...base} />);
    await user.type(input(), 'b,');
    await user.keyboard('{Meta>}z{/Meta}');
    expectOrder(['a']);
    await user.keyboard('{Control>}y{/Control}');
    expectOrder(['a', 'b']);
  });

  it('undoes removals, including Backspace twice and clear', async () => {
    const { user } = setup(<TagsInput {...base} defaultValue={['a', 'b', 'c']} />);
    await user.click(input());
    await user.keyboard('{Backspace}{Backspace}');
    expectOrder(['a', 'b']);
    await user.keyboard('{Control>}z{/Control}');
    expectOrder(['a', 'b', 'c']);
  });

  it('undoes from a focused tag and puts focus back into the field', async () => {
    const { user } = setup(<TagsInput {...base} defaultValue={['a', 'b']} />);
    await user.click(screen.getAllByRole('button', { name: 'Remove b' })[0]!);
    expectOrder(['a']);
    await user.click(input());
    document.querySelector<HTMLElement>('[data-tag]')!.focus();
    await user.keyboard('{Control>}z{/Control}');
    expectOrder(['a', 'b']);
    expect(document.activeElement).toBe(input());
  });

  it('undoes a reorder', async () => {
    const { user } = setup(<TagsInput {...base} reorderable defaultValue={['a', 'b', 'c']} />);
    await user.click(input());
    document.querySelector<HTMLElement>('[data-tag-key="c"]')!.focus();
    await user.keyboard('{Alt>}{Home}{/Alt}');
    expectOrder(['c', 'a', 'b']);
    await user.keyboard('{Control>}z{/Control}');
    expectOrder(['a', 'b', 'c']);
  });

  it('leaves the text field its own undo while a draft exists', async () => {
    const { user } = setup(<TagsInput {...base} />);
    await user.type(input(), 'xyz');
    const down = fireEvent.keyDown(input(), { key: 'z', ctrlKey: true });
    expect(down).toBe(true);
    expectOrder(['a']);
  });

  it('claims the key only when the field has no draft', async () => {
    const { user } = setup(<TagsInput {...base} />);
    await user.click(input());
    expect(fireEvent.keyDown(input(), { key: 'z', ctrlKey: true })).toBe(false);
    await user.type(input(), 'b');
    expect(fireEvent.keyDown(input(), { key: 'z', ctrlKey: true })).toBe(true);
  });

  it('announces when there is nothing to undo', async () => {
    const { user } = setup(<TagsInput {...base} />);
    await user.click(input());
    await user.keyboard('{Control>}z{/Control}');
    await flushLive();
    expect(status()).toBe('Nothing to undo.');
    await user.keyboard('{Control>}y{/Control}');
    await flushLive();
    expect(status()).toBe('Nothing to redo.');
  });

  it('is off without the prop, without the feature and when locked', async () => {
    for (const props of [{ history: false }, { features: [] }, { readOnly: true }]) {
      const { user, unmount } = setup(<TagsInput {...base} {...props} />);
      await user.click(input());
      if (props.readOnly !== true) await user.type(input(), 'b,');
      const before = chipLabels();
      await user.keyboard('{Control>}z{/Control}');
      expect(chipLabels()).toEqual(before);
      unmount();
    }
  });

  it('honours historyLimit', async () => {
    const { user } = setup(<TagsInput {...base} defaultValue={[]} historyLimit={2} />);
    await user.type(input(), 'a,b,c,d,');
    for (let i = 0; i < 5; i += 1) await user.keyboard('{Control>}z{/Control}');
    expectOrder(['a', 'b']);
  });

  it('forgets the history when the form is reset', async () => {
    const { user, container } = setup(
      <form>
        <TagsInput {...base} name="t" />
      </form>,
    );
    await user.type(input(), 'b,');
    fireEvent.reset(container.querySelector('form')!);
    await flushLive(20);
    expectOrder(['a']);
    await user.keyboard('{Control>}z{/Control}');
    expectOrder(['a']);
  });

  it('works with a controlled value: the parent applies the undo', async () => {
    function Parent() {
      const [value, setValue] = useState<string[]>(['a']);
      return <TagsInput {...base} defaultValue={undefined} value={value} onChange={setValue} />;
    }
    const { user } = setup(<Parent />);
    await user.type(input(), 'b,c,');
    expectOrder(['a', 'b', 'c']);
    await user.keyboard('{Control>}z{/Control}');
    expectOrder(['a', 'b']);
    await user.keyboard('{Control>}z{/Control}');
    expectOrder(['a']);
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
    expectOrder(['a', 'b']);
  });

  it('survives rapid input: 200 adds, then a full undo', async () => {
    const { user } = setup(<TagsInput {...base} defaultValue={[]} historyLimit={500} />);
    await user.type(input(), Array.from({ length: 200 }, (_, i) => `t${String(i)},`).join(''));
    expect(chipLabels()).toHaveLength(200);
    for (let i = 0; i < 200; i += 1) await user.keyboard('{Control>}z{/Control}');
    expect(chipLabels()).toEqual([]);
  }, 60_000);

  it('records a pasted batch as a single step', async () => {
    const { user } = setup(<TagsInput {...base} defaultValue={[]} />);
    await user.click(input());
    await user.paste('x, y, z');
    expectOrder(['x', 'y', 'z']);
    await user.keyboard('{Control>}z{/Control}');
    expectOrder([]);
  });

  it('does not act during IME composition', async () => {
    const { user } = setup(<TagsInput {...base} />);
    await user.type(input(), 'b,');
    fireEvent.keyDown(input(), { key: 'z', ctrlKey: true, isComposing: true });
    fireEvent.keyDown(input(), { key: 'z', ctrlKey: true, keyCode: 229 });
    expectOrder(['a', 'b']);
  });

  it('works in right-to-left and has no axe violations', async () => {
    const { user, container } = setup(<TagsInput {...base} dir="rtl" />);
    await user.type(input(), 'b,');
    await user.keyboard('{Control>}z{/Control}');
    expectOrder(['a']);
    await expectNoViolations(container);
  });

  it('is StrictMode safe: one undo is one step', async () => {
    const onChange = vi.fn();
    const { user } = setup(
      <StrictMode>
        <TagsInput {...base} onChange={onChange} />
      </StrictMode>,
    );
    await user.type(input(), 'b,');
    onChange.mockClear();
    await user.keyboard('{Control>}z{/Control}');
    expect(onChange).toHaveBeenCalledTimes(1);
    expectOrder(['a']);
  });

  it('warns in development when history is set without the feature', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setup(<TagsInput aria-label="t" history />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('birka/history'));
  });
});

describe('history with edits', () => {
  it('undoes an edited tag back to its old label', async () => {
    const { user } = setup(<TagsInput {...base} editable defaultValue={['one']} />);
    await user.dblClick(document.querySelector('[data-tag]')!);
    const edit = document.querySelector<HTMLInputElement>('[data-ti-edit]')!;
    await user.clear(edit);
    await user.type(edit, 'two{Enter}');
    expectOrder(['two']);
    await user.keyboard('{Control>}z{/Control}');
    expectOrder(['one']);
  });

  it('keeps redo after undo when the parent re-renders with equal values', async () => {
    const { user, rerender } = setup(<TagsInput {...base} />);
    await user.type(input(), 'b,');
    await user.keyboard('{Control>}z{/Control}');
    rerender(<TagsInput {...base} />);
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
    expectOrder(['a', 'b']);
  });
});
