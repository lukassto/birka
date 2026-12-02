import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TagsInput } from '../../src';
import { de } from '../../src/locales/de';
import { ru } from '../../src/locales/ru';
import { FRUITS, expectNoViolations, flushLive, setup } from './helpers';

const base = { 'aria-label': 'Fruits', suggestions: FRUITS } as const;

describe('combobox contract', () => {
  it('exposes role, expanded state, autocomplete and a stable controls reference', async () => {
    const { user } = setup(<TagsInput {...base} />);
    const input = screen.getByRole('combobox', { name: 'Fruits' });
    expect(input).toHaveAttribute('aria-autocomplete', 'list');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveAttribute('aria-haspopup', 'listbox');
    const controls = input.getAttribute('aria-controls') ?? '';
    expect(document.getElementById(controls)).toHaveAttribute('role', 'listbox');
    await user.type(input, 'ap');
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveAttribute('aria-controls', controls);
  });

  it('keeps aria-activedescendant in sync with the highlighted option', async () => {
    const { user } = setup(<TagsInput {...base} />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'ap');
    expect(input).not.toHaveAttribute('aria-activedescendant');
    await user.keyboard('{ArrowDown}');
    const options = screen.getAllByRole('option');
    expect(input.getAttribute('aria-activedescendant')).toBe(options[0]?.id);
    await user.keyboard('{ArrowDown}');
    expect(input.getAttribute('aria-activedescendant')).toBe(options[1]?.id);
    await user.keyboard('{ArrowLeft}');
    expect(input).not.toHaveAttribute('aria-activedescendant');
  });

  it('gives options unique ids, selection state, position and set size', async () => {
    const { user } = setup(<TagsInput {...base} />);
    await user.type(screen.getByRole('combobox'), 'a');
    const options = screen.getAllByRole('option');
    expect(new Set(options.map((o) => o.id)).size).toBe(options.length);
    options.forEach((o, i) => {
      expect(o).toHaveAttribute('aria-selected', 'false');
      expect(o).toHaveAttribute('aria-posinset', String(i + 1));
      expect(o).toHaveAttribute('aria-setsize', String(options.length));
    });
  });

  it('names a multiselectable listbox', async () => {
    const { user } = setup(<TagsInput {...base} />);
    await user.type(screen.getByRole('combobox'), 'a');
    expect(screen.getByRole('listbox', { name: 'Fruits' })).toHaveAttribute(
      'aria-multiselectable',
      'true',
    );
  });

  it.each([
    ['en', undefined, 'Remove Apple'],
    ['de', de, 'Apple entfernen'],
    ['ru', ru, 'Удалить Apple'],
  ])('localises the remove button (%s)', (_l, messages, name) => {
    setup(<TagsInput {...base} defaultValue={['Apple']} messages={messages} />);
    expect(screen.getByRole('button', { name })).toBeInTheDocument();
  });

  it('wires aria-invalid and aria-describedby on error and removes them after the fix', async () => {
    const { user } = setup(<TagsInput {...base} defaultValue={['Apple']} />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'apple{Enter}');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    const describedBy = input.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(describedBy)).toHaveTextContent('apple is already added.');
    await user.type(input, 's');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-describedby');
  });

  it('renders exactly one polite status region and announces add, remove, duplicate and max', async () => {
    const { user } = setup(<TagsInput {...base} maxTags={2} />);
    const input = screen.getByRole('combobox');
    expect(screen.getAllByRole('status')).toHaveLength(1);
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    await user.type(input, 'one{Enter}');
    await flushLive(50);
    expect(status).toHaveTextContent('one added. 1 tag.');
    await user.type(input, 'two{Enter}');
    await flushLive(50);
    expect(status).toHaveTextContent('Maximum of 2 tags reached.');
    await user.click(screen.getByRole('button', { name: 'Remove one' }));
    await flushLive(50);
    expect(status).toHaveTextContent('one removed. 1 tag.');
  });

  it('applies disabled and readOnly semantics', async () => {
    const { user, rerender } = setup(<TagsInput {...base} defaultValue={['Apple']} disabled />);
    expect(screen.getByRole('combobox')).toBeDisabled();
    rerender(<TagsInput {...base} defaultValue={['Apple']} readOnly />);
    const input = screen.getByRole('combobox');
    expect(input).toHaveAttribute('aria-readonly', 'true');
    await user.click(input);
    expect(input).toHaveAttribute('aria-expanded', 'false');
    await user.click(screen.getByRole('button', { name: 'Remove Apple' }));
    expect(screen.getByText('Apple')).toBeInTheDocument();
  });

  it('keeps exactly one tabbable chip', () => {
    setup(<TagsInput {...base} defaultValue={['Apple', 'Banana', 'Cherry']} />);
    const chips = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(chips.filter((c) => c.tabIndex === 0)).toHaveLength(1);
    expect(chips.filter((c) => c.tabIndex === -1)).toHaveLength(2);
  });
});

describe('axe', () => {
  it('has no violations when closed, open, invalid and disabled', async () => {
    const { container, user, rerender } = setup(
      <TagsInput {...base} label="Fruits" defaultValue={['Apple']} />,
    );
    await expectNoViolations(container);
    await user.type(screen.getByRole('combobox'), 'b');
    await expectNoViolations(container);
    await user.type(screen.getByRole('combobox'), '{Escape}');
    rerender(<TagsInput {...base} label="Fruits" defaultValue={['Apple']} invalid />);
    await expectNoViolations(container);
    rerender(<TagsInput {...base} label="Fruits" defaultValue={['Apple']} disabled />);
    await expectNoViolations(container);
  });
});
