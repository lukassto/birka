import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import type { Tag } from '../../src';
import { groups } from '../../src/groups';
import { expectNoViolations, flushLive, setup } from './helpers';

interface Person {
  email: string;
}
const PEOPLE: Tag<Person>[] = [
  {
    id: 'u1',
    label: 'Ada Lovelace',
    value: 'ada',
    description: 'Analytical engines',
    data: { email: 'ada@example.org' },
    group: 'math',
  },
  {
    id: 'u2',
    label: 'Alan Turing',
    value: 'alan',
    description: 'Computability',
    data: { email: 'alan@example.org' },
  },
  { id: 'u3', label: 'Grace Hopper', value: 'grace' },
];
const base = {
  'aria-label': 'People',
  suggestions: PEOPLE,
  valueType: 'tag',
  features: [groups],
} as const;
const Avatar = ({ tag }: { tag: Tag }) => <img alt="" src={`/avatars/${tag.id}.png`} />;

describe('accessible names of rich options', () => {
  it('names the option by its label alone and attaches the description with aria-describedby', async () => {
    const { user, container } = setup(<TagsInput {...base} />);
    await user.type(screen.getByRole('combobox'), 'a');
    const option = screen.getByRole('option', { name: 'Ada Lovelace' });
    expect(option).toHaveAccessibleDescription('Analytical engines');
    expect(option).toHaveTextContent('Ada LovelaceAnalytical engines');
    // Name from content: no aria-label that could drift from the visible text.
    expect(option).not.toHaveAttribute('aria-label');
    expect(option).not.toHaveAttribute('aria-labelledby');
    expect(document.getElementById(option.getAttribute('aria-describedby')!)).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    // No description, no dangling reference.
    await user.clear(screen.getByRole('combobox'));
    await user.type(screen.getByRole('combobox'), 'gr');
    const plain = screen.getByRole('option', { name: 'Grace Hopper' });
    expect(plain).not.toHaveAttribute('aria-describedby');
    expect(screen.getByRole('option', { name: 'Add "gr"' })).not.toHaveAttribute(
      'aria-describedby',
    );
    await expectNoViolations(container);
  });

  it('renders icons as decoration in the suggestion and in the tag, from one function', async () => {
    const renderIcon = vi.fn((tag: Tag) => (tag.id === 'u3' ? null : <Avatar tag={tag} />));
    const { user, container } = setup(<TagsInput {...base} renderIcon={renderIcon} />);
    await user.type(screen.getByRole('combobox'), 'a');
    const option = screen.getByRole('option', { name: 'Ada Lovelace' });
    const icon = option.querySelector('[data-ti-icon]')!;
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon.querySelector('img')).toHaveAttribute('src', '/avatars/u1.png');
    expect(renderIcon).toHaveBeenCalledWith(expect.objectContaining({ id: 'u1' }), {
      slot: 'suggestion',
    });
    // The create row has no icon.
    expect(
      screen.getByRole('option', { name: 'Add "a"' }).querySelector('[data-ti-icon]'),
    ).toBeNull();
    // Ungrouped Alan Turing is listed first, the grouped Ada Lovelace second.
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    const chip = screen.getByRole('listitem');
    expect(chip.querySelector('[data-ti-icon] img')).toHaveAttribute('src', '/avatars/u1.png');
    expect(chip).toHaveAccessibleName('Ada Lovelace');
    expect(renderIcon).toHaveBeenCalledWith(expect.objectContaining({ id: 'u1' }), { slot: 'tag' });
    // A function that returns nothing leaves no empty wrapper behind.
    await user.type(screen.getByRole('combobox'), 'gr');
    expect(
      screen.getByRole('option', { name: 'Grace Hopper' }).querySelector('[data-ti-icon]'),
    ).toBeNull();
    await expectNoViolations(container);
  });

  it('renderSuggestion: the name is the rendered content, hidden parts stay out, the highlight is usable', async () => {
    const { user, container } = setup(
      <TagsInput
        {...base}
        renderIcon={(tag) => <Avatar tag={tag} />}
        renderSuggestion={(option, ctx) =>
          option.kind === 'create' ? (
            <span>New: {option.tag.label}</span>
          ) : (
            <div data-rich="" data-group={ctx.group?.id}>
              {ctx.icon}
              <b>{ctx.highlight}</b> <small>{(option.tag.data as Person | undefined)?.email}</small>
              <em aria-hidden="true">decoration</em>
            </div>
          )
        }
      />,
    );
    await user.type(screen.getByRole('combobox'), 'lov');
    const option = screen.getByRole('option', { name: 'Ada Lovelace ada@example.org' });
    // birka adds no name or description of its own to content it does not control.
    expect(option).not.toHaveAttribute('aria-label');
    expect(option).not.toHaveAttribute('aria-describedby');
    expect(option.querySelector('mark[data-match]')).toHaveTextContent('Lov');
    expect(option.querySelector('[data-rich]')).toHaveAttribute('data-group', 'math');
    expect(option.querySelector('[data-ti-icon]')).toHaveAttribute('aria-hidden', 'true');
    // The create row goes through the same renderer, with kind "create".
    expect(screen.getByRole('option', { name: 'New: lov' })).toBeInTheDocument();
    await expectNoViolations(container);
  });
});

describe('tags and suggestions stay consistent', () => {
  it('a picked suggestion keeps id, label, value, description, group and data, and submits its value', async () => {
    const onChange = vi.fn();
    const { user, container } = setup(
      <form>
        <TagsInput {...base} name="people" onChange={onChange} />
      </form>,
    );
    await user.type(screen.getByRole('combobox'), 'ada');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith([PEOPLE[0]], expect.objectContaining({ reason: 'add' }));
    const chip = screen.getByRole('listitem');
    expect(chip).toHaveTextContent('Ada Lovelace');
    expect(chip).toHaveAttribute('title', 'Analytical engines');
    expect(new FormData(container.querySelector('form')!).getAll('people')).toEqual(['ada']);
  });

  it('renderTag receives the same tag object fields and the icon', async () => {
    const { user } = setup(
      <TagsInput
        {...base}
        defaultValue={[PEOPLE[1]!]}
        renderIcon={(tag) => <Avatar tag={tag} />}
        renderTag={(tag, ctx) => (
          <li {...ctx.props}>
            {ctx.icon}
            <span id={ctx.props['aria-labelledby']}>{tag.label}</span>
            <small>{(tag.data as Person).email}</small>
          </li>
        )}
      />,
    );
    const chip = screen.getByRole('listitem');
    expect(chip).toHaveAccessibleName('Alan Turing');
    expect(chip).toHaveTextContent('alan@example.org');
    expect(chip.querySelector('[data-ti-icon] img')).not.toBeNull();
    await user.type(screen.getByRole('combobox'), 'ada');
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Ada Lovelace');
  });
});

describe('empty and loading content', () => {
  it('renderEmpty replaces the visual row and the live region still announces the catalogue text', async () => {
    const { user, container } = setup(
      <TagsInput
        {...base}
        allowCreate={false}
        renderEmpty={({ query, text }) => (
          <p data-empty="">
            {text}: <q>{query}</q>
          </p>
        )}
      />,
    );
    await user.type(screen.getByRole('combobox'), 'zzz ');
    const row = container.querySelector('[data-ti-popup-status="empty"]')!;
    expect(row).toHaveAttribute('aria-hidden', 'true');
    expect(row).toHaveAttribute('data-ti-custom');
    expect(row.querySelector('[data-empty]')).toHaveTextContent('No suggestions: zzz');
    await flushLive();
    expect(screen.getByRole('status')).toHaveTextContent('No suggestions');
    await expectNoViolations(container);
  });

  it('renderLoading replaces the loading row, and the default text is used without it', async () => {
    const pending = () => new Promise<Tag[]>(() => undefined);
    const { user, container, rerender } = setup(
      <TagsInput
        aria-label="x"
        suggestions={pending}
        debounceMs={0}
        renderLoading={({ text }) => <i>{text}...</i>}
      />,
    );
    await user.type(screen.getByRole('combobox'), 'ab');
    await vi.waitFor(() => {
      expect(container.querySelector('[data-ti-popup-status="loading"] i')).toHaveTextContent(
        'Loading suggestions...',
      );
    });
    rerender(<TagsInput aria-label="x" suggestions={pending} debounceMs={0} />);
    const row = container.querySelector('[data-ti-popup-status="loading"]')!;
    expect(row).toHaveTextContent('Loading suggestions');
    expect(row).not.toHaveAttribute('data-ti-custom');
  });
});

describe('untrusted text', () => {
  const HOSTILE = '<img src=x onerror="window.__pwned = 1"><script>window.__pwned = 1</script>';

  it('renders markup in labels, descriptions, group labels and the draft as text', async () => {
    const { user, container } = setup(
      <TagsInput
        aria-label="x"
        valueType="tag"
        features={[groups]}
        suggestions={[{ id: 'h', label: `a ${HOSTILE}`, description: HOSTILE, group: HOSTILE }]}
        defaultValue={[{ id: 't', label: HOSTILE, description: HOSTILE }]}
      />,
    );
    await user.type(screen.getByRole('combobox'), 'a');
    expect(screen.getByRole('option', { name: `a ${HOSTILE}` })).toHaveAccessibleDescription(
      HOSTILE,
    );
    expect(screen.getByRole('group', { name: HOSTILE })).toBeInTheDocument();
    await user.type(screen.getByRole('combobox'), ' <b>');
    expect(container.querySelectorAll('img, script, b')).toHaveLength(0);
    expect(screen.getByRole('option', { name: 'Add "a <b>"' })).toBeInTheDocument();
    expect(screen.getByRole('listitem')).toHaveTextContent(HOSTILE);
    expect((window as { __pwned?: number }).__pwned).toBeUndefined();
  });

  it('has no HTML injection sink anywhere in the library source', () => {
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
      );
    const sinks =
      /dangerouslySetInnerHTML|\.innerHTML|\.outerHTML|insertAdjacentHTML|document\.write/;
    const hits = files(join(__dirname, '../../src'))
      .filter((f) => /\.tsx?$/.test(f))
      .filter((f) => sinks.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});

describe('direction and long text', () => {
  it('isolates labels and descriptions with dir=auto, so mixed-direction text keeps its order', async () => {
    const { user } = setup(
      <TagsInput
        aria-label="x"
        dir="rtl"
        valueType="tag"
        features={[groups]}
        suggestions={[{ id: 'he', label: 'שלום React', description: 'UI ספריה', group: 'כלים' }]}
      />,
    );
    await user.type(screen.getByRole('combobox'), 'rea');
    const option = screen.getAllByRole('option')[0]!;
    expect(option.querySelector('[data-ti-option-label]')).toHaveAttribute('dir', 'auto');
    expect(option.querySelector('[data-ti-description]')).toHaveAttribute('dir', 'auto');
    expect(option.querySelector('bdi mark')).toHaveTextContent('Rea');
    expect(document.querySelector('[data-ti-group-label]')).toHaveAttribute('dir', 'auto');
  });

  it('sets the full text as title only while the text is cut off', async () => {
    const long = 'A very long label that will not fit into a narrow popup';
    const { user } = setup(
      <TagsInput
        aria-label="x"
        valueType="tag"
        suggestions={[{ id: 'l', label: long, description: long }]}
        defaultValue={[{ id: 't', label: `${long}, as a tag` }]}
      />,
    );
    await user.type(screen.getByRole('combobox'), 'very');
    const label = screen
      .getAllByRole('option')[0]!
      .querySelector<HTMLElement>('[data-ti-option-label]')!;
    const cut = (el: HTMLElement, scroll: number, client: number) => {
      Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scroll });
      Object.defineProperty(el, 'clientWidth', { configurable: true, value: client });
      fireEvent.pointerEnter(el);
    };
    expect(label).not.toHaveAttribute('title');
    cut(label, 400, 120);
    expect(label).toHaveAttribute('title', long);
    cut(label, 120, 120);
    expect(label).not.toHaveAttribute('title');
    const chipLabel = document.querySelector<HTMLElement>('[data-ti-tag-label]')!;
    cut(chipLabel, 400, 120);
    expect(chipLabel).toHaveAttribute('title', `${long}, as a tag`);
    const description = document.querySelector<HTMLElement>('[data-ti-description]')!;
    cut(description, 400, 120);
    expect(description).toHaveAttribute('title', long);
  });
});
