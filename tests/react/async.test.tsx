import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TagsInput } from '../../src';
import { useAsyncSuggestions } from '../../src/react/useAsyncSuggestions';
import type { AsyncSuggestionsOptions } from '../../src/react/useAsyncSuggestions';
import type { SuggestionFn } from '../../src/react/types';

const baseOptions = (
  source: SuggestionFn | undefined,
  over: Partial<AsyncSuggestionsOptions> = {},
): AsyncSuggestionsOptions => ({
  source,
  query: 'a',
  cacheKey: over.cacheKey ?? over.query ?? 'a',
  enabled: true,
  debounceMs: 100,
  cacheSize: 10,
  selected: [],
  onError: undefined,
  ...over,
});

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const tick = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

describe('useAsyncSuggestions', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces: three queries inside the window make one call', async () => {
    const source = vi.fn<SuggestionFn>().mockResolvedValue(['x']);
    const { rerender } = renderHook((o: AsyncSuggestionsOptions) => useAsyncSuggestions(o), {
      initialProps: baseOptions(source, { query: 'a' }),
    });
    await tick(30);
    rerender(baseOptions(source, { query: 'ab' }));
    await tick(30);
    rerender(baseOptions(source, { query: 'abc' }));
    await tick(150);
    expect(source).toHaveBeenCalledTimes(1);
    expect(source.mock.calls[0]?.[0]).toBe('abc');
  });

  it('aborts the previous request and discards a late response', async () => {
    const first = deferred<string[]>();
    const second = deferred<string[]>();
    const signals: AbortSignal[] = [];
    const source = vi.fn<SuggestionFn>((q, ctx) => {
      signals.push(ctx.signal);
      return q === 'a' ? first.promise : second.promise;
    });
    const { result, rerender } = renderHook(
      (o: AsyncSuggestionsOptions) => useAsyncSuggestions(o),
      { initialProps: baseOptions(source) },
    );
    await tick(150);
    rerender(baseOptions(source, { query: 'ab' }));
    await tick(150);
    expect(signals[0]?.aborted).toBe(true);
    await act(async () => {
      second.resolve(['new']);
      await Promise.resolve();
    });
    await act(async () => {
      first.resolve(['old']);
      await Promise.resolve();
    });
    expect(result.current.items.map((t) => t.label)).toEqual(['new']);
    expect(result.current.isLoading).toBe(false);
  });

  it('ignores AbortError silently and reports other errors', async () => {
    const onError = vi.fn();
    const abort = vi.fn<SuggestionFn>().mockRejectedValue(new DOMException('x', 'AbortError'));
    const a = renderHook(() => useAsyncSuggestions(baseOptions(abort, { onError })));
    await tick(150);
    expect(onError).not.toHaveBeenCalled();
    expect(a.result.current.hasError).toBe(false);
    const boom = vi.fn<SuggestionFn>().mockRejectedValue(new Error('boom'));
    const b = renderHook(() => useAsyncSuggestions(baseOptions(boom, { onError })));
    await tick(150);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(b.result.current.hasError).toBe(true);
  });

  it('serves repeated queries from the cache and clears it when sourceKey changes', async () => {
    const source = vi.fn<SuggestionFn>().mockResolvedValue(['r']);
    const { rerender } = renderHook((o: AsyncSuggestionsOptions) => useAsyncSuggestions(o), {
      initialProps: baseOptions(source, { query: 'a' }),
    });
    await tick(150);
    rerender(baseOptions(source, { query: 'b' }));
    await tick(150);
    rerender(baseOptions(source, { query: 'a' }));
    await tick(150);
    expect(source).toHaveBeenCalledTimes(2);
    rerender({ ...baseOptions(source, { query: 'a' }), sourceKey: 'v2' });
    await tick(150);
    expect(source).toHaveBeenCalledTimes(3);
    const other = vi.fn<SuggestionFn>().mockResolvedValue(['o']);
    rerender({ ...baseOptions(other, { query: 'a' }), sourceKey: 'v2' });
    await tick(150);
    expect(other).not.toHaveBeenCalled();
  });

  it('does nothing when disabled (minQueryLength) and aborts on unmount', async () => {
    const source = vi.fn<SuggestionFn>();
    renderHook(() => useAsyncSuggestions(baseOptions(source, { enabled: false })));
    await tick(300);
    expect(source).not.toHaveBeenCalled();
    let signal: AbortSignal | undefined;
    const pending = deferred<string[]>();
    const live = vi.fn<SuggestionFn>((_q, ctx) => {
      signal = ctx.signal;
      return pending.promise;
    });
    const { unmount } = renderHook(() => useAsyncSuggestions(baseOptions(live)));
    await tick(150);
    unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => {
      pending.resolve(['late']);
      await Promise.resolve();
    });
  });
});

describe('async suggestions in the component', () => {
  it('shows loading state and results, respects minQueryLength, and survives StrictMode with one fetch', async () => {
    const pending = deferred<string[]>();
    const source = vi.fn<SuggestionFn>().mockReturnValue(pending.promise);
    const user = userEvent.setup();
    render(
      <StrictMode>
        <TagsInput
          aria-label="Async"
          suggestions={source}
          debounceMs={0}
          minQueryLength={2}
          allowCreate={false}
        />
      </StrictMode>,
    );
    const input = screen.getByRole('combobox');
    await user.type(input, 'a');
    expect(source).not.toHaveBeenCalled();
    await user.type(input, 'b');
    await vi.waitFor(() => {
      expect(source).toHaveBeenCalledTimes(1);
    });
    expect(input.closest('[data-ti-root]')).toHaveAttribute('data-loading');
    await act(async () => {
      pending.resolve(['ab-one', 'ab-two']);
      await pending.promise;
    });
    expect(await screen.findAllByRole('option')).toHaveLength(2);
    expect(input.closest('[data-ti-root]')).not.toHaveAttribute('data-loading');
  });

  it('renders the error message when the source rejects', async () => {
    const onSuggestionsError = vi.fn();
    const user = userEvent.setup();
    render(
      <TagsInput
        aria-label="Async"
        suggestions={() => Promise.reject(new Error('x'))}
        debounceMs={0}
        onSuggestionsError={onSuggestionsError}
      />,
    );
    await user.type(screen.getByRole('combobox'), 'q');
    // The text is in the status row and, a frame later, in the live region too: ask for each.
    await waitFor(() => {
      expect(document.querySelector('[data-ti-popup-status="error"]')).toHaveTextContent(
        'Suggestions could not be loaded',
      );
    });
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Suggestions could not be loaded');
    });
    expect(onSuggestionsError).toHaveBeenCalledTimes(1);
  });
});
