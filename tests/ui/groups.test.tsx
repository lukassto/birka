import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import type { Tag } from '../../src';
import { toRows } from '../../src/core/rows';
import { getGroupLabelProps, getGroupProps, groups } from '../../src/groups';
import { useTagsInput } from '../../src/headless';
import { de } from '../../src/locales/de';
import { Listbox } from '../../src/ui/Listbox';
import { expectNoViolations, setup } from './helpers';

const FOOD: Tag[] = [
  { id: 'apple', label: 'Apple', group: 'fruit' },
  { id: 'apricot', label: 'Apricot', group: 'fruit' },
  { id: 'avocado', label: 'Avocado', group: 'fruit' },
  { id: 'artichoke', label: 'Artichoke', group: 'veg' },
  { id: 'asparagus', label: 'Asparagus', group: 'veg' },
  { id: 'water', label: 'Aqua' },
];
const GROUPS = [
  { id: 'veg', label: 'Vegetables' },
  { id: 'fruit', label: 'Fruits & berries' },
];
const base = {
  'aria-label': 'Food',
  suggestions: FOOD,
  groups: GROUPS,
  valueType: 'tag',
  features: [groups],
} as const;
const activeLabel = () => {
  const id = screen.getByRole('combobox').getAttribute('aria-activedescendant');
  return id === null ? null : document.getElementById(id)?.textContent;
};

describe('grouped suggestions', () => {
  it('renders role=group named by its heading, with options inside (APG grouped listbox)', async () => {
    const { user, container } = setup(<TagsInput {...base} />);
    await user.click(screen.getByRole('combobox'));
    const listbox = screen.getByRole('listbox');
    const groups = within(listbox).getAllByRole('group');
    expect(groups.map((g) => g.getAttribute('aria-labelledby')?.split(' ').length)).toEqual([1, 1]);
    expect(screen.getByRole('group', { name: 'Vegetables' })).toBe(groups[0]);
    expect(screen.getByRole('group', { name: 'Fruits & berries' })).toBe(groups[1]);
    expect(
      within(groups[0]!)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Artichoke', 'Asparagus']);
    // The ungrouped option sits directly in the listbox, before the groups.
    const loose = screen.getByRole('option', { name: 'Aqua' });
    expect(loose.closest('[role="group"]')).toBeNull();
    expect(
      loose.compareDocumentPosition(groups[0]!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // Headings and wrappers are presentational: the listbox owns only groups and options.
    const heading = container.querySelector('[data-ti-group-heading]')!;
    expect(heading).toHaveAttribute('role', 'presentation');
    expect(heading).not.toHaveAttribute('id');
    expect(groups[0]!.parentElement).toHaveAttribute('role', 'presentation');
    expect(screen.queryAllByRole('heading')).toHaveLength(0);
    await expectNoViolations(container);
  });

  it('arrow keys, Ctrl+Home and Ctrl+End move over options only and never land on a heading', async () => {
    const { user } = setup(<TagsInput {...base} />);
    const input = screen.getByRole('combobox');
    await user.click(input);
    const seen: (string | null | undefined)[] = [];
    for (let i = 0; i < 7; i += 1) {
      await user.keyboard('{ArrowDown}');
      seen.push(activeLabel());
    }
    expect(seen).toEqual([
      'Aqua',
      'Artichoke',
      'Asparagus',
      'Apple',
      'Apricot',
      'Avocado',
      'Aqua', // wraps around
    ]);
    await user.keyboard('{ArrowUp}');
    expect(activeLabel()).toBe('Avocado');
    await user.keyboard('{Control>}{Home}{/Control}');
    expect(activeLabel()).toBe('Aqua');
    await user.keyboard('{Control>}{End}{/Control}');
    expect(activeLabel()).toBe('Avocado');
    const active = document.getElementById(input.getAttribute('aria-activedescendant')!)!;
    expect(active).toHaveAttribute('role', 'option');
  });

  it('numbers options across the whole list, so position and the announced count agree', async () => {
    const { user } = setup(<TagsInput {...base} />);
    await user.click(screen.getByRole('combobox'));
    const options = screen.getAllByRole('option');
    expect(options.map((o) => o.getAttribute('aria-posinset'))).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
    ]);
    expect(new Set(options.map((o) => o.getAttribute('aria-setsize')))).toEqual(new Set(['6']));
  });

  it('selects a grouped option with Enter and keeps the group order afterwards', async () => {
    const { user } = setup(<TagsInput {...base} name="food" />);
    await user.click(screen.getByRole('combobox'));
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(screen.getByRole('listitem')).toHaveTextContent('Artichoke');
    await user.keyboard('{ArrowDown}');
    expect(
      within(screen.getByRole('listbox'))
        .getAllByRole('group')
        .map((g) => g.textContent),
    ).toEqual(['VegetablesAsparagus', 'Fruits & berriesAppleApricotAvocado']);
  });

  it('filters and ranks inside the groups and drops empty groups', async () => {
    const { user } = setup(<TagsInput {...base} allowCreate={false} />);
    await user.type(screen.getByRole('combobox'), 'ap');
    expect(screen.getAllByRole('group')).toHaveLength(1);
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apple', 'Apricot']);
    expect(screen.getByRole('group', { name: 'Fruits & berries' })).toBeInTheDocument();
  });

  it('maxPerGroup limits a group and showGroupCounts names the cut in the heading', async () => {
    const { user, container } = setup(<TagsInput {...base} maxPerGroup={2} showGroupCounts />);
    await user.click(screen.getByRole('combobox'));
    expect(screen.getAllByRole('option')).toHaveLength(5);
    expect(screen.getByRole('group', { name: 'Vegetables 2 suggestions' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Fruits & berries 2 of 3' })).toBeInTheDocument();
    expect(
      [...container.querySelectorAll('[data-ti-group-count]')].map((e) => e.textContent),
    ).toEqual(['2 suggestions', '2 of 3']);
    await expectNoViolations(container);
  });

  it('takes the count texts from the catalogue', async () => {
    const { user } = setup(
      <TagsInput {...base} maxPerGroup={1} showGroupCounts messages={de} locale="de" />,
    );
    await user.click(screen.getByRole('combobox'));
    expect(screen.getByRole('group', { name: 'Vegetables 1 von 2' })).toBeInTheDocument();
  });

  it('renderGroupHeading replaces the heading content and the group is named by its label', async () => {
    const { user, container } = setup(
      <TagsInput
        {...base}
        renderGroupHeading={(group, ctx) => (
          <strong data-mine="">
            {group.label.toUpperCase()} ({ctx.countText})
          </strong>
        )}
      />,
    );
    await user.click(screen.getByRole('combobox'));
    const group = screen.getByRole('group', { name: 'Vegetables' });
    expect(group).not.toHaveAttribute('aria-labelledby');
    expect(group.querySelector('[data-mine]')).toHaveTextContent('VEGETABLES (2 suggestions)');
    await expectNoViolations(container);
  });

  it('getGroup groups plain strings', async () => {
    const { user } = setup(
      <TagsInput
        aria-label="Words"
        suggestions={['alpha', 'beta', 'avocado']}
        features={[groups]}
        getGroup={(tag) => tag.label.charAt(0).toUpperCase()}
      />,
    );
    await user.click(screen.getByRole('combobox'));
    expect(screen.getByRole('group', { name: 'A' })).toHaveTextContent('Aalphaavocado');
    expect(screen.getByRole('group', { name: 'B' })).toHaveTextContent('Bbeta');
  });

  it('names a group by aria-label when a window starts inside it, without its heading', () => {
    function Windowed() {
      const api = useTagsInput<Tag>({
        'aria-label': 'Food',
        suggestions: FOOD,
        groups: GROUPS,
        features: [groups],
      });
      const rows = toRows(api.state.options);
      // rows: Aqua, #veg, Artichoke, Asparagus, #fruit, ...: start at Asparagus.
      return (
        <div>
          <input {...api.getInputProps()} />
          <Listbox
            api={api}
            className={undefined}
            optionClassName={undefined}
            slots={{}}
            rows={rows.slice(3, 6)}
          />
        </div>
      );
    }
    render(<Windowed />);
    const cut = screen.getByRole('group', { name: 'Vegetables', hidden: true });
    expect(cut).toHaveAttribute('aria-label', 'Vegetables');
    expect(cut.querySelector('[data-ti-group-heading]')).toBeNull();
    expect(screen.getByRole('group', { name: 'Fruits & berries', hidden: true })).toHaveAttribute(
      'aria-labelledby',
    );
  });

  it('exposes rows and group getters from the hook', () => {
    function Probe() {
      const api = useTagsInput<Tag>({
        id: 'x',
        'aria-label': 'Food',
        suggestions: FOOD,
        features: [groups],
      });
      const heading = api.state.rows.find((r) => r.kind === 'heading');
      return (
        <output>
          {JSON.stringify({
            kinds: api.state.rows.map((r) => r.kind),
            group: heading ? getGroupProps(api, heading.group, { count: true }) : null,
            label: heading ? getGroupLabelProps(api, heading.group) : null,
          })}
        </output>
      );
    }
    render(<Probe />);
    const data = JSON.parse(screen.getByRole('status').textContent) as {
      kinds: string[];
      group: Record<string, string>;
      label: Record<string, string>;
    };
    expect(data.kinds).toEqual([
      'option',
      'heading',
      'option',
      'option',
      'option',
      'heading',
      'option',
      'option',
    ]);
    expect(data.group['aria-labelledby']).toBe('x-group-fruit-label x-group-fruit-count');
    expect(data.label.id).toBe('x-group-fruit-label');
  });

  it('lists grouped tags flat without the feature and says so in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { user } = setup(<TagsInput {...base} features={[]} />);
    await user.click(screen.getByRole('combobox'));
    expect(screen.queryAllByRole('group')).toHaveLength(0);
    expect(screen.getAllByRole('option')).toHaveLength(FOOD.length);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('birka/groups'));
  });
});
