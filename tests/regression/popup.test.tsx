import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import { de } from '../../src/locales/de';
import { ru } from '../../src/locales/ru';

const css = readFileSync(resolve(__dirname, '../../src/ui/styles.css'), 'utf8');

afterEach(() => {
  vi.useRealTimers();
});

describe('popup status row', () => {
  it('shows a loading row, then results, without it being a listbox child', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    let release: (items: string[]) => void = () => undefined;
    const source = () =>
      new Promise<string[]>((resolveItems) => {
        release = resolveItems;
      });
    const { container } = render(<TagsInput aria-label="t" suggestions={source} debounceMs={0} />);
    await user.type(screen.getByRole('combobox'), 'py');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    const row = container.querySelector('[data-ti-popup-status]');
    expect(row).toHaveTextContent('Loading suggestions');
    expect(row).toHaveAttribute('aria-hidden', 'true');
    expect(row?.closest('[role="listbox"]')).toBeNull();
    expect(row?.closest('[data-ti-popup]')).not.toHaveAttribute('hidden');
    await act(async () => {
      release(['python']);
      await Promise.resolve();
    });
    expect(container.querySelector('[data-ti-popup] > div[aria-hidden]')).toHaveAttribute('hidden');
    expect(screen.getByRole('option', { name: /python/ })).toBeInTheDocument();
  });

  it('shows the error inside the popup and not below the field', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <TagsInput
        aria-label="t"
        debounceMs={0}
        suggestions={() => Promise.reject(new Error('x'))}
      />,
    );
    await user.type(screen.getByRole('combobox'), 'q');
    const row = await screen.findByText('Suggestions could not be loaded', {
      selector: '[data-ti-popup-status]',
    });
    expect(row.closest('[data-ti-popup]')).not.toHaveAttribute('hidden');
    expect(container.querySelector('[data-ti-error]')).toHaveAttribute('hidden');
    expect(screen.getByRole('combobox')).not.toHaveAttribute('aria-invalid');
  });

  it('shows an empty row when nothing matches and nothing can be created', async () => {
    const user = userEvent.setup();
    render(<TagsInput aria-label="t" suggestions={['Apple']} allowCreate={false} />);
    await user.type(screen.getByRole('combobox'), 'zzz');
    expect(document.querySelector('[data-ti-popup-status="empty"]')).toHaveTextContent(
      'No suggestions',
    );
  });
});

describe('tag limit message', () => {
  it.each([
    ['en', undefined, 'Maximum of 2 tags reached.'],
    ['de', de, 'Maximal 2 Tags erreicht.'],
    ['ru', ru, 'Достигнут максимум: 2.'],
  ])('is shown inline and described (%s)', async (_l, messages, text) => {
    const user = userEvent.setup();
    const { container } = render(<TagsInput aria-label="t" maxTags={2} messages={messages} />);
    const input = screen.getByRole('combobox');
    expect(container.querySelector('[data-ti-limit]')).toBeNull();
    await user.type(input, 'a{Enter}b{Enter}');
    const limit = container.querySelector('[data-ti-limit]');
    expect(limit).toHaveTextContent(text);
    expect(limit?.closest('[data-ti-field]')).not.toBeNull();
    expect(input.getAttribute('aria-describedby')).toContain(limit?.id ?? 'missing');
    await user.click(screen.getAllByRole('button', { name: /^(Remove|.*entfernen|Удалить)/ })[0]!);
    expect(container.querySelector('[data-ti-limit]')).toBeNull();
  });
});

describe('right-to-left text and ids', () => {
  it('isolates the typed text of the create option with bdi', async () => {
    const user = userEvent.setup();
    render(<TagsInput aria-label="t" dir="rtl" />);
    await user.type(screen.getByRole('combobox'), 're');
    const option = screen.getByRole('option', { name: 'Add "re"' });
    expect(option.querySelector('bdi')).toHaveTextContent('re');
  });

  it('generates unique, whitespace-free ids even when labels repeat across tags, options and instances', async () => {
    const user = userEvent.setup();
    render(
      <>
        <TagsInput
          aria-label="a"
          defaultValue={['React', 'New York']}
          suggestions={['React', 'Redux']}
          allowDuplicates
        />
        <TagsInput
          aria-label="b"
          defaultValue={['React']}
          suggestions={['React']}
          allowDuplicates
        />
      </>,
    );
    await user.type(screen.getAllByRole('combobox')[0]!, 'r');
    const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => !/\s/.test(id))).toBe(true);
    expect(ids).not.toContain('React');
  });
});

describe('styles.css placement and touch', () => {
  it('opens below by default and flips only when it does not fit', () => {
    const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(code).toMatch(/position-area: block-end/);
    expect(code).toMatch(/position-try-fallbacks: flip-block/);
    expect(code).not.toMatch(/position-try-order/);
    expect(code).not.toMatch(/max-height: min\([^)]*100%\)/);
  });

  it('keeps remove targets at 32px with a 44px hit area on coarse pointers', () => {
    const coarse = css.slice(css.indexOf('@media (pointer: coarse)'));
    expect(coarse).toMatch(/--_target: var\(--ti-target, 32px\)/);
    expect(coarse).toMatch(/--_hit: var\(--ti-hit, 44px\)/);
    expect(css).toMatch(/\[data-ti-remove\]::after/);
  });
});

describe('create option layout', () => {
  it('keeps the text in one inline element, so the flex option does not stack it', async () => {
    const user = userEvent.setup();
    render(<TagsInput aria-label="t" />);
    await user.type(screen.getByRole('combobox'), 're');
    const option = screen.getByRole('option', { name: 'Add "re"' });
    expect(option.children).toHaveLength(1);
    expect(option.firstElementChild?.tagName).toBe('SPAN');
    // The ellipsis rule moved from a child selector to the label attribute (rich options).
    expect(option.firstElementChild).toHaveAttribute('data-ti-option-label');
    expect(css).toMatch(/\[data-ti-option-label\][^{]*\{[^}]*text-overflow: ellipsis/);
  });
});
