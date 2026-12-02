import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import type { Tag, TagsInputProps } from '../../src';
import { groups } from '../../src/groups';
import { VirtualListbox } from '../../src/virtual';
import { expectNoViolations } from './helpers';
import { mockLayout, scrollTo, unmockLayout } from './layout-mock';

const COUNT = 10_000;
const plain: Tag[] = Array.from({ length: COUNT }, (_, i) => ({
  id: `t${String(i)}`,
  label: `Item ${String(i)}`,
}));
const mixed: Tag[] = plain.map((tag, i) => (i % 2 === 1 ? { ...tag, description: 'More' } : tag));
const grouped: Tag[] = plain
  .slice(0, 600)
  .map((tag, i) => ({ ...tag, group: `Group ${String(Math.floor(i / 5))}` }));

const FEATURES = [groups];

function Big(props: Partial<TagsInputProps<Tag>>) {
  return (
    <TagsInput<Tag>
      aria-label="Tags"
      valueType="tag"
      suggestions={plain}
      maxSuggestions={Infinity}
      listbox={VirtualListbox}
      features={FEATURES}
      {...props}
    />
  );
}

const combobox = () => screen.getByRole('combobox');
const popup = () => document.querySelector<HTMLElement>('[data-ti-popup]')!;
/** The inner list of the listbox: it holds the rows and the padding for those left out. */
const list = () =>
  screen.getByRole('listbox', { hidden: true }).querySelector<HTMLElement>('[data-ti-virtual]')!;
const activeOption = () =>
  document.getElementById(combobox().getAttribute('aria-activedescendant') ?? '');
const labels = () => screen.getAllByRole('option').map((o) => o.textContent);

async function open(props: Partial<TagsInputProps<Tag>> = {}, strict = false) {
  const user = userEvent.setup();
  const ui = <Big {...props} />;
  const view = render(strict ? <StrictMode>{ui}</StrictMode> : ui);
  await user.click(combobox());
  return { user, ...view };
}

beforeEach(() => {
  mockLayout();
});

afterEach(() => {
  unmockLayout();
});

describe('VirtualListbox', () => {
  it('renders nothing while closed and a window of rows when open', async () => {
    render(<Big />);
    expect(screen.queryAllByRole('option', { hidden: true })).toHaveLength(0);
    await userEvent.setup().click(combobox());
    // 100px viewport, 20px rows: 5 visible plus 6 overscan.
    expect(labels()).toEqual(Array.from({ length: 11 }, (_, i) => `Item ${String(i)}`));
    expect(list()).toHaveAttribute('role', 'presentation');
    expect(list().parentElement).toHaveAttribute('role', 'presentation');
    expect(list().parentElement?.parentElement).toHaveAttribute('role', 'listbox');
    expect(list().style.paddingBlockEnd).toBe(`${String((COUNT - 11) * 20)}px`);
  });

  it('sets aria-setsize to all options and aria-posinset to the real position', async () => {
    await open();
    act(() => {
      scrollTo(popup(), 20 * 5000);
    });
    const first = screen.getAllByRole('option')[0]!;
    expect(first).toHaveTextContent('Item 4994');
    expect(first).toHaveAttribute('aria-posinset', '4995');
    expect(first).toHaveAttribute('aria-setsize', String(COUNT));
    expect(list().style.paddingBlockStart).toBe(`${String(4994 * 20)}px`);
    expect(screen.getAllByRole('option').length).toBeLessThan(20);
  });

  it('keeps aria-activedescendant on a rendered, visible option for every arrow key', async () => {
    const { user } = await open();
    for (let i = 0; i < 30; i += 1) {
      await user.keyboard('{ArrowDown}');
      const option = activeOption();
      expect(option, `step ${String(i)}`).toHaveTextContent(`Item ${String(i)}`);
      const box = option!.getBoundingClientRect();
      const frame = popup().getBoundingClientRect();
      expect(box.top).toBeGreaterThanOrEqual(frame.top);
      expect(box.bottom).toBeLessThanOrEqual(frame.top + 100);
    }
    // Row 29 is aligned with the end of the viewport: (29 + 1) * 20 - 100.
    expect(popup().scrollTop).toBe(500);
  });

  it('jumps to the last and first option with End and Home, and pages by ten', async () => {
    const { user } = await open();
    await user.keyboard('{Control>}{End}{/Control}');
    expect(activeOption()).toHaveTextContent(`Item ${String(COUNT - 1)}`);
    expect(activeOption()).toHaveAttribute('aria-posinset', String(COUNT));
    expect(labels().at(-1)).toBe(`Item ${String(COUNT - 1)}`);
    await user.keyboard('{PageUp}');
    expect(activeOption()).toHaveTextContent(`Item ${String(COUNT - 11)}`);
    await user.keyboard('{Control>}{Home}{/Control}');
    expect(activeOption()).toHaveTextContent('Item 0');
    expect(popup().scrollTop).toBe(0);
    await user.keyboard('{PageDown}');
    expect(activeOption()).toHaveTextContent('Item 10');
    expect(popup().scrollTop).toBe(120);
  });

  it('wraps from the first to the last option', async () => {
    const { user } = await open();
    await user.keyboard('{ArrowDown}{ArrowUp}');
    expect(activeOption()).toHaveTextContent(`Item ${String(COUNT - 1)}`);
  });

  it('pins the active option when the list is scrolled away, and comes back on the next key', async () => {
    const { user } = await open();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    act(() => {
      scrollTo(popup(), 60_000);
    });
    const pinned = activeOption();
    expect(pinned).toHaveTextContent('Item 1');
    expect(pinned).toHaveAttribute('data-ti-pinned');
    expect(pinned!.style.position).toBe('absolute');
    expect(pinned!.style.top).toBe('20px');
    // Document order follows the list order: the pinned row comes before the window.
    expect(screen.getAllByRole('option')[0]).toBe(pinned);
    expect(screen.getAllByRole('option')[1]).not.toHaveAttribute('data-ti-pinned');
    await user.keyboard('{ArrowDown}');
    expect(activeOption()).toHaveTextContent('Item 2');
    expect(activeOption()).not.toHaveAttribute('data-ti-pinned');
    expect(popup().scrollTop).toBe(40);
  });

  it('pins an active option below the window after it', async () => {
    const { user } = await open();
    await user.keyboard('{Control>}{End}{/Control}');
    act(() => {
      scrollTo(popup(), 0);
    });
    expect(screen.getAllByRole('option').at(-1)).toBe(activeOption());
    expect(activeOption()).toHaveAttribute('data-ti-pinned');
    expect(labels()[0]).toBe('Item 0');
  });

  it('measures rows of different height', async () => {
    await open({ suggestions: mixed });
    // Step by step, so every row on the way is rendered and measured once.
    for (let top = 100; top <= 1000; top += 100) {
      act(() => {
        scrollTo(popup(), top);
      });
    }
    // 20px and 30px rows alternate: row 40 starts at 1000px, the window six rows earlier.
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Item 34');
    expect(list().style.paddingBlockStart).toBe(`${String(17 * 50)}px`);
    const first = screen.getByRole('option', { name: 'Item 40' }).getBoundingClientRect();
    expect(first.top).toBe(popup().getBoundingClientRect().top);
  });

  it('keeps the visible rows in place when rows above turn out taller than assumed', async () => {
    // Rows from 400 on are 60px tall, which the list only learns when it gets there.
    mockLayout({
      rowHeight: (row) => (Number(row.textContent.replace(/\D/g, '')) >= 400 ? 60 : 20),
    });
    await open();
    act(() => {
      scrollTo(popup(), 20 * 1000);
    });
    // Rows 994 to 999 are above the visible area and each grew by 40px.
    expect(popup().scrollTop).toBe(20 * 1000 + 6 * 40);
    const top = () => screen.getByRole('option', { name: 'Item 1000' }).getBoundingClientRect().top;
    const before = top();
    act(() => {
      scrollTo(popup(), popup().scrollTop - 100);
    });
    // Rows 992 and 993 enter the window 40px taller than assumed: the offset makes up for it.
    expect(popup().scrollTop).toBe(20 * 1000 + 6 * 40 - 100 + 2 * 40);
    expect(top() - before).toBe(100);
  });

  it('windows group headings and names a group whose heading is outside of the window', async () => {
    const { user } = await open({ suggestions: grouped });
    expect(document.querySelectorAll('[data-ti-group-heading]').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('[data-ti-group-heading]').length).toBeLessThan(6);
    await user.keyboard('{Control>}{End}{/Control}');
    expect(activeOption()).toHaveTextContent('Item 599');
    expect(activeOption()!.closest('[role="group"]')).toHaveAccessibleName('Group 119');
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}');
    for (const group of screen.getAllByRole('group'))
      expect(group).toHaveAccessibleName(/^Group \d+$/);
  });

  it('scrolls back to the start when the query changes', async () => {
    const { user } = await open();
    act(() => {
      scrollTo(popup(), 50_000);
    });
    await user.type(combobox(), 'Item 99');
    expect(popup().scrollTop).toBe(0);
    expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-posinset', '1');
    expect(list().style.paddingBlockStart).toBe('0px');
  });

  it('selects by click and keeps the list usable afterwards', async () => {
    const onChange = vi.fn();
    const { user } = await open({ onChange });
    act(() => {
      scrollTo(popup(), 20 * 300);
    });
    await user.click(screen.getByRole('option', { name: 'Item 303' }));
    expect(onChange).toHaveBeenLastCalledWith(
      [expect.objectContaining({ label: 'Item 303' })],
      expect.anything(),
    );
    await user.keyboard('{ArrowDown}');
    expect(activeOption()).toBeInTheDocument();
  });

  it('reopens on the first option after closing at the end', async () => {
    const { user } = await open();
    await user.keyboard('{Control>}{End}{/Control}{Escape}');
    expect(screen.queryAllByRole('option', { hidden: true })).toHaveLength(0);
    await user.keyboard('{ArrowDown}');
    expect(activeOption()).toHaveTextContent('Item 0');
    expect(popup().scrollTop).toBe(0);
  });

  it('works under StrictMode without errors or warnings', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { user, unmount } = await open({}, true);
    await user.keyboard('{Control>}{End}{/Control}{ArrowUp}');
    expect(activeOption()).toHaveTextContent(`Item ${String(COUNT - 2)}`);
    act(() => {
      scrollTo(popup(), 4000);
    });
    expect(activeOption()).toHaveAttribute('data-ti-pinned');
    expect(popup().style.overflowAnchor).toBe('none');
    unmount();
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it('has no axe violations with plain and grouped rows', async () => {
    const { user, container, unmount } = await open();
    await user.keyboard('{ArrowDown}');
    await expectNoViolations(container);
    unmount();
    const second = await open({ suggestions: grouped });
    await second.user.keyboard('{ArrowDown}');
    await expectNoViolations(second.container);
  });

  it('renders on the server without rows and without touching the DOM', () => {
    unmockLayout();
    const html = renderToString(<Big />);
    expect(html).toContain('role="listbox"');
    expect(html).not.toContain('role="option"');
  });
});
