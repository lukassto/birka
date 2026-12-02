import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TagsInput } from '../../src';
import { setup } from './helpers';

const labels = () =>
  screen.getAllByRole('option', { hidden: true }).map((option) => option.textContent);

describe('closed listbox', () => {
  it('keeps the rows it closed with, so a fading popup never shows the next list', async () => {
    const { user } = setup(
      <TagsInput aria-label="Tags" suggestions={['Apple', 'Apricot', 'Fig']} />,
    );
    const input = screen.getByRole('combobox');
    await user.click(input);
    expect(labels()).toEqual(['Apple', 'Apricot', 'Fig']);
    await user.click(screen.getByRole('option', { name: 'Apricot' }));
    expect(input).toHaveAttribute('aria-expanded', 'false');
    // Still the list that was picked from, not the one without the picked tag.
    expect(labels()).toEqual(['Apple', 'Apricot', 'Fig']);
    await user.keyboard('{ArrowDown}');
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(labels()).toEqual(['Apple', 'Fig']);
  });

  it('drops the rows as soon as the popup shows a status instead', async () => {
    const { user } = setup(
      <TagsInput aria-label="Tags" suggestions={['Apple']} allowCreate={false} />,
    );
    await user.type(screen.getByRole('combobox'), 'ap');
    expect(labels()).toEqual(['Apple']);
    await user.keyboard('x');
    expect(screen.queryAllByRole('option', { hidden: true })).toHaveLength(0);
  });
});
