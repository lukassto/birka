import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';

const tick = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

describe('async suggestions', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('hands the raw typed query to the source', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const source = vi.fn().mockResolvedValue([]);
    render(<TagsInput aria-label="t" suggestions={source} />);
    await user.type(screen.getByRole('combobox'), 'Müller');
    await tick(500);
    expect(source.mock.calls.at(-1)?.[0]).toBe('Müller');
  });

  it('does not show the previous query results while the next query is pending', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const source = vi.fn((q: string) => Promise.resolve(q.startsWith('a') ? ['apple'] : ['zebra']));
    render(<TagsInput aria-label="t" suggestions={source} allowCreate={false} />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'a');
    await tick(500);
    expect(screen.queryByRole('option', { name: /apple/ })).not.toBeNull();
    await user.clear(input);
    await user.type(input, 'q');
    expect(screen.queryAllByRole('option', { hidden: true })).toHaveLength(0);
    expect(input.closest('[data-ti-root]')).toHaveAttribute('data-loading');
    await tick(500);
    expect(screen.queryByRole('option', { name: /zebra/ })).not.toBeNull();
  });

  it('an inline source function does not restart the request when the parent re-renders', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    let calls = 0;
    let bump = (): void => undefined;
    function Parent() {
      const [n, setN] = useState(0);
      bump = () => {
        setN((x) => x + 1);
      };
      return (
        <TagsInput
          aria-label="t"
          suggestions={async (q) => {
            calls += 1;
            await new Promise((resolve) => setTimeout(resolve, 300));
            return [`${q}${String(n)}`];
          }}
        />
      );
    }
    render(<Parent />);
    await user.type(screen.getByRole('combobox'), 'a');
    await tick(200);
    const before = calls;
    for (let i = 0; i < 5; i += 1) {
      act(() => {
        bump();
      });
      await tick(200);
    }
    expect(calls).toBe(before);
    expect(screen.queryAllByRole('option').length).toBeGreaterThan(0);
  });

  it('refetches when suggestionsKey changes and not otherwise', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const source = vi.fn().mockResolvedValue(['x']);
    const { rerender } = render(
      <TagsInput aria-label="t" suggestions={source} suggestionsKey="a" />,
    );
    await user.type(screen.getByRole('combobox'), 'q');
    await tick(500);
    rerender(<TagsInput aria-label="t" suggestions={source} suggestionsKey="a" />);
    await tick(500);
    expect(source).toHaveBeenCalledTimes(1);
    rerender(<TagsInput aria-label="t" suggestions={source} suggestionsKey="b" />);
    await tick(500);
    expect(source).toHaveBeenCalledTimes(2);
  });
});
