import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import type { Tag } from '../../src';
import { DEFAULTS } from '../../src/core';
import { formatMessage } from '../../src/core/announce';
import { de } from '../../src/locales/de';
import { en } from '../../src/locales/en';
import { ru } from '../../src/locales/ru';
import { flushLive } from '../ui/helpers';

const chips = () => screen.queryAllByRole('listitem').map((li) => li.textContent.replace('×', ''));

afterEach(() => {
  vi.useRealTimers();
});

describe('allowCreate={false} is enforced on every path', () => {
  const fruits = ['Apple', 'Banana'];

  it('paste only adds known suggestions', async () => {
    const user = userEvent.setup();
    const onReject = vi.fn();
    render(
      <TagsInput aria-label="t" suggestions={fruits} allowCreate={false} onReject={onReject} />,
    );
    await user.click(screen.getByRole('combobox'));
    await user.paste('apple, kiwi, banana');
    expect(chips()).toEqual(['Apple', 'Banana']);
    expect(onReject).toHaveBeenCalledWith('kiwi', 'not-allowed', { count: 1 });
  });

  it('delimiters arriving through input events only add known suggestions', () => {
    render(<TagsInput aria-label="t" suggestions={fruits} allowCreate={false} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'kiwi,apple,' } });
    expect(chips()).toEqual(['Apple']);
  });

  it('addOnBlur does not create unknown tags', async () => {
    const user = userEvent.setup();
    render(
      <>
        <TagsInput aria-label="t" suggestions={fruits} allowCreate={false} addOnBlur />
        <button type="button">out</button>
      </>,
    );
    await user.type(screen.getByRole('combobox'), 'kiwi');
    await user.click(screen.getByRole('button', { name: 'out' }));
    expect(chips()).toEqual([]);
  });
});

describe('messages', () => {
  it.each([
    [en, 'en', 1, '1 tag.'],
    [en, 'en', 2, '2 tags.'],
    [de, 'de', 1, '1 Tag.'],
    [de, 'de', 3, '3 Tags.'],
  ] as const)('tagAdded is pluralised (%#)', (catalogue, locale, count, tail) => {
    expect(formatMessage(catalogue, 'tagAdded', { label: 'x', count }, locale)).toContain(tail);
  });

  it('keeps a Russian plural for the tag count', () => {
    expect(formatMessage(ru, 'tagAdded', { label: 'x', count: 5 }, 'ru')).toContain('5');
  });

  it('announces the create option with the created message and marks created tags', async () => {
    const user = userEvent.setup();
    render(<TagsInput aria-label="t" suggestions={['Apple']} />);
    await user.type(screen.getByRole('combobox'), 'kiwi');
    await user.click(screen.getByRole('option', { name: 'Add "kiwi"' }));
    await flushLive();
    expect(screen.getByRole('status')).toHaveTextContent('Created kiwi');
    expect(screen.getAllByRole('listitem')[0]).toHaveAttribute('data-created');
  });

  it('marks pasted free text as created', async () => {
    const user = userEvent.setup();
    render(<TagsInput aria-label="t" />);
    await user.click(screen.getByRole('combobox'));
    await user.paste('a, b');
    expect(screen.getAllByRole('listitem').every((li) => li.hasAttribute('data-created'))).toBe(
      true,
    );
  });
});

describe('async status messages', () => {
  it('announces loading politely, then the error instead of a result count', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
      <TagsInput
        aria-label="t"
        debounceMs={0}
        suggestions={() =>
          new Promise<string[]>((_resolve, reject) =>
            setTimeout(() => {
              reject(new Error('x'));
            }, 1000),
          )
        }
      />,
    );
    const status = screen.getByRole('status');
    await user.type(screen.getByRole('combobox'), 'q');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DEFAULTS.announceDebounceMs + DEFAULTS.announceGapMs + 100);
    });
    expect(status).toHaveTextContent('Loading suggestions');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DEFAULTS.announceGapMs + 50);
    });
    expect(status).toHaveTextContent('Suggestions could not be loaded');
    expect(status).not.toHaveTextContent('suggestion available');
  });
});

describe('accessible name warning', () => {
  it('warns in development when there is no label', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<TagsInput />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('accessible name'));
  });

  it.each([
    ['aria-label', <TagsInput key="a" aria-label="x" />],
    ['label prop', <TagsInput key="b" label="x" />],
    ['aria-labelledby', <TagsInput key="c" aria-labelledby="ext" />],
  ])('stays quiet with %s', (_n, ui) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(ui);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('value type', () => {
  it('returns tag objects when an async source returns tags and value is empty', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const source = (): Promise<Tag[]> => Promise.resolve([{ id: '1', label: 'One', data: 7 }]);
    render(<TagsInput aria-label="t" suggestions={source} debounceMs={0} onChange={onChange} />);
    await user.type(screen.getByRole('combobox'), 'on');
    await screen.findByRole('option', { name: /One/ });
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith(
      [expect.objectContaining({ id: '1', data: 7 })],
      expect.anything(),
    );
  });
});

describe('slots and states', () => {
  it('keeps classNames.option with renderSuggestion', async () => {
    const user = userEvent.setup();
    render(
      <TagsInput
        aria-label="t"
        suggestions={['Apple']}
        classNames={{ option: 'opt' }}
        renderSuggestion={(_o, ctx) => <>{ctx.highlight}</>}
      />,
    );
    await user.type(screen.getByRole('combobox'), 'a');
    expect(screen.getAllByRole('option')[0]).toHaveClass('opt');
  });

  it('marks chips aria-disabled when the field is disabled', () => {
    render(<TagsInput aria-label="t" disabled defaultValue={['a']} />);
    expect(screen.getAllByRole('listitem')[0]).toHaveAttribute('aria-disabled', 'true');
  });

  it('renders the popup inside the input box wrapper, before the error text', () => {
    const { container } = render(<TagsInput aria-label="t" />);
    const box = container.querySelector('[data-ti-box]');
    expect(box?.querySelector('[data-ti-field]')).not.toBeNull();
    expect(box?.querySelector('[role="listbox"]')).not.toBeNull();
    expect(box?.querySelector('[data-ti-error]')).toBeNull();
  });

  it('exposes the max-reached state on the root', async () => {
    const user = userEvent.setup();
    const { container } = render(<TagsInput aria-label="t" maxTags={1} />);
    await user.type(screen.getByRole('combobox'), 'a{Enter}');
    expect(container.querySelector('[data-ti-root]')).toHaveAttribute('data-max-reached');
  });
});
