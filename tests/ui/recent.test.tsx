import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import type { TagsInputProps } from '../../src';
import { de } from '../../src/locales/de';
import { ru } from '../../src/locales/ru';
import { expectNoViolations, flushLive, FRUITS } from './helpers';

const combobox = () => screen.getByRole('combobox');
const labels = () => screen.queryAllByRole('option').map((o) => o.textContent);
const recentLabels = () =>
  screen
    .queryAllByRole('option')
    .flatMap((o) => (o.hasAttribute('data-recent') ? [o.textContent] : []));
const status = () => screen.getByRole('status').textContent;

function Field(props: Partial<TagsInputProps>) {
  return <TagsInput aria-label="Tags" suggestions={FRUITS} {...props} />;
}

describe('showOnFocus', () => {
  it('opens a static list on focus by default and lists everything', async () => {
    render(<Field />);
    await userEvent.setup().click(combobox());
    expect(combobox()).toHaveAttribute('aria-expanded', 'true');
    expect(labels()).toEqual(FRUITS);
    expect(combobox()).not.toHaveAttribute('aria-activedescendant');
  });

  it('stays closed on focus with showOnFocus={false}, and opens with the arrow key', async () => {
    const user = userEvent.setup();
    render(<Field showOnFocus={false} recent={['Cherry']} />);
    await user.click(combobox());
    expect(combobox()).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard('{ArrowDown}');
    expect(labels()[0]).toBe('Cherry');
    expect(combobox()).toHaveAttribute(
      'aria-activedescendant',
      screen.getAllByRole('option')[0]!.id,
    );
  });

  it('wins over openOnFocus, which still works on its own', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Field openOnFocus={false} showOnFocus />);
    await user.click(combobox());
    expect(combobox()).toHaveAttribute('aria-expanded', 'true');
    unmount();
    render(<Field openOnFocus={false} />);
    await user.click(combobox());
    expect(combobox()).toHaveAttribute('aria-expanded', 'false');
  });

  it('reports the focus reason through onOpenChange', async () => {
    const onOpenChange = vi.fn();
    render(<Field showOnFocus onOpenChange={onOpenChange} />);
    await userEvent.setup().click(combobox());
    expect(onOpenChange).toHaveBeenCalledWith(true, 'focus');
  });

  it('does not open a function source without recent tags, even with showOnFocus', async () => {
    const source = vi.fn(() => Promise.resolve(['x']));
    render(<Field suggestions={source} showOnFocus />);
    await userEvent.setup().click(combobox());
    // Nothing to show: an empty query does not call the function.
    expect(combobox()).toHaveAttribute('aria-expanded', 'false');
    expect(source).not.toHaveBeenCalled();
  });

  it('does not open while disabled or read-only', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Field showOnFocus readOnly recent={['Cherry']} />);
    await user.click(combobox());
    expect(combobox()).toHaveAttribute('aria-expanded', 'false');
    rerender(<Field showOnFocus disabled recent={['Cherry']} />);
    expect(combobox()).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('recent', () => {
  it('lists recent tags first, marked, then the rest without repeating them', async () => {
    render(<Field recent={['Cherry', 'Apple']} />);
    await userEvent.setup().click(combobox());
    expect(labels()).toEqual(['Cherry', 'Apple', 'Apricot', 'Banana', 'Blueberry']);
    expect(recentLabels()).toEqual(['Cherry', 'Apple']);
    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveAttribute('aria-posinset', '1');
    expect(options[0]).toHaveAttribute('aria-setsize', '5');
  });

  it('limits recent tags to maxRecent, five by default', async () => {
    const many = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7'];
    const { rerender } = render(<Field suggestions={[]} recent={many} />);
    await userEvent.setup().click(combobox());
    expect(labels()).toEqual(['r1', 'r2', 'r3', 'r4', 'r5']);
    rerender(<Field suggestions={[]} recent={many} maxRecent={2} />);
    expect(labels()).toEqual(['r1', 'r2']);
    rerender(<Field suggestions={[]} recent={many} maxRecent={0} />);
    expect(labels()).toEqual([]);
    expect(combobox()).toHaveAttribute('aria-expanded', 'false');
  });

  it('counts recent tags towards maxSuggestions', async () => {
    render(<Field recent={['Cherry', 'Banana']} maxSuggestions={3} />);
    await userEvent.setup().click(combobox());
    expect(labels()).toEqual(['Cherry', 'Banana', 'Apple']);
  });

  it('leaves out tags that are already selected, without using up the limit', async () => {
    render(
      <Field recent={['Cherry', 'Apple', 'Banana']} maxRecent={2} defaultValue={['Cherry']} />,
    );
    await userEvent.setup().click(combobox());
    expect(recentLabels()).toEqual(['Apple', 'Banana']);
    expect(labels()).not.toContain('Cherry');
  });

  it('opens a function source on focus with the recent tags only, without calling it', async () => {
    const source = vi.fn(() => Promise.resolve(['Kiwi']));
    render(<Field suggestions={source} recent={['Cherry', 'Apple']} debounceMs={0} />);
    const user = userEvent.setup();
    await user.click(combobox());
    expect(labels()).toEqual(['Cherry', 'Apple']);
    expect(source).not.toHaveBeenCalled();
    await user.type(combobox(), 'k');
    expect(await screen.findByRole('option', { name: 'Kiwi' })).not.toHaveAttribute('data-recent');
    expect(recentLabels()).toEqual([]);
    await user.clear(combobox());
    expect(labels()).toEqual(['Cherry', 'Apple']);
  });

  it('is replaced by matches as soon as there is a query', async () => {
    render(<Field recent={['Cherry']} allowCreate={false} />);
    await userEvent.setup().type(combobox(), 'ap');
    expect(labels()).toEqual(['Apple', 'Apricot']);
    expect(recentLabels()).toEqual([]);
  });

  it('adds a recent tag with the keyboard and with a click', async () => {
    const onChange = vi.fn();
    const onAdd = vi.fn();
    const user = userEvent.setup();
    render(
      <Field recent={['Cherry', 'Kiwi']} onChange={onChange} onAdd={onAdd} closeOnSelect={false} />,
    );
    await user.click(combobox());
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(['Cherry'], expect.anything());
    expect(onAdd).toHaveBeenLastCalledWith(expect.objectContaining({ label: 'Cherry' }), {
      source: 'suggestion',
    });
    // A recent tag does not have to be one of the suggestions.
    await user.click(screen.getByRole('option', { name: 'Kiwi' }));
    expect(onChange).toHaveBeenLastCalledWith(['Cherry', 'Kiwi'], expect.anything());
    expect(recentLabels()).toEqual([]);
  });

  it('accepts recent tags with allowCreate={false}', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Field recent={['Kiwi']} allowCreate={false} onChange={onChange} />);
    await user.click(combobox());
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(['Kiwi'], expect.anything());
  });

  it('follows a changed recent list', async () => {
    const { rerender } = render(<Field suggestions={[]} recent={['a']} />);
    await userEvent.setup().click(combobox());
    expect(labels()).toEqual(['a']);
    rerender(<Field suggestions={[]} recent={['b', 'a']} />);
    expect(labels()).toEqual(['b', 'a']);
  });

  it('keeps tag objects as they are', async () => {
    const onChange = vi.fn();
    const recent = [{ id: 'k', label: 'Kiwi', value: 'kiwi', data: { n: 1 } }];
    const user = userEvent.setup();
    render(<TagsInput aria-label="Tags" valueType="tag" recent={recent} onChange={onChange} />);
    await user.click(combobox());
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(
      [expect.objectContaining(recent[0])],
      expect.anything(),
    );
  });

  it('has no axe violations with recent tags open', async () => {
    const { container } = render(<Field recent={['Cherry']} />);
    await userEvent.setup().click(combobox());
    await expectNoViolations(container);
  });
});

describe('recent announcements', () => {
  it('announces how many recent tags are listed when the list opens without a query', async () => {
    render(<Field suggestions={[]} recent={['Cherry', 'Apple']} />);
    await userEvent.setup().click(combobox());
    await flushLive();
    expect(status()).toBe('2 recent tags available. Use up and down arrows to review.');
  });

  it('uses the singular form and counts only the recent tags', async () => {
    render(<Field recent={['Cherry']} />);
    await userEvent.setup().click(combobox());
    await flushLive();
    expect(status()).toBe('1 recent tag available. Use up and down arrows to review.');
  });

  it('stays silent on focus without recent tags', async () => {
    render(<Field />);
    await userEvent.setup().click(combobox());
    await flushLive();
    expect(status()).toBe('');
  });

  it('announces the result count again once there is a query', async () => {
    const user = userEvent.setup();
    render(<Field recent={['Cherry']} allowCreate={false} />);
    await user.click(combobox());
    await user.type(combobox(), 'ap');
    await flushLive();
    expect(status()).toBe('2 suggestions available. Use up and down arrows to review.');
  });

  it('is debounced, so a quick blur announces nothing', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Field recent={['Cherry']} />);
    await user.click(combobox());
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(status()).toBe('');
    vi.useRealTimers();
  });

  it.each([
    ['de', de, 2, '2 zuletzt verwendete Tags verfügbar. Mit den Pfeiltasten auswählen.'],
    ['de', de, 1, '1 zuletzt verwendetes Tag verfügbar. Mit den Pfeiltasten auswählen.'],
    ['ru', ru, 1, '1 недавний тег. Используйте стрелки вверх и вниз.'],
    ['ru', ru, 3, '3 недавних тега. Используйте стрелки вверх и вниз.'],
    ['ru', ru, 5, '5 недавних тегов. Используйте стрелки вверх и вниз.'],
  ])('announces in %s for %i', async (locale, messages, count, text) => {
    const recent = ['a', 'b', 'c', 'd', 'e'].slice(0, count);
    render(<Field suggestions={[]} recent={recent} messages={messages} locale={locale} />);
    await userEvent.setup().click(combobox());
    await flushLive();
    expect(status()).toBe(text);
  });
});
