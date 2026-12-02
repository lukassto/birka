import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS } from '../../src/core';
import { useLiveRegion } from '../../src/react/useLiveRegion';

/** Every message the hook rendered, without the repeats of a re-render. */
function renderLive() {
  const seen: string[] = [];
  const view = renderHook(() => {
    const live = useLiveRegion();
    if (seen.at(-1) !== live.message) seen.push(live.message);
    return live;
  });
  const announce = (text: string, debounceMs?: number): void => {
    act(() => {
      view.result.current.announce(text, debounceMs);
    });
  };
  const advance = (ms: number): void => {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  };
  return { ...view, seen, announce, advance, message: () => view.result.current.message };
}

describe('useLiveRegion', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // A page that paints nothing, as a hidden tab: a frame that is asked for never comes.
    vi.stubGlobal('requestAnimationFrame', vi.fn());
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('writes new text at once: no timer, and no frame is asked for', () => {
    const live = renderLive();
    live.announce('Checking Vue.');
    expect(live.message()).toBe('Checking Vue.');
    live.announce('Vue added. 3 tags.');
    expect(live.message()).toBe('Vue added. 3 tags.');
    expect(vi.getTimerCount()).toBe(0);
    expect(requestAnimationFrame).not.toHaveBeenCalled();
  });

  it('never leaves the region empty between two different texts', () => {
    const live = renderLive();
    live.announce('one');
    live.announce('two');
    expect(live.seen).toEqual(['', 'one', 'two']);
  });

  it('repeats identical text: empty first, set again after announceRepeatMs', () => {
    const live = renderLive();
    live.announce('a added. 1 tag.');
    live.announce('a added. 1 tag.');
    expect(live.message()).toBe('');
    live.advance(DEFAULTS.announceRepeatMs - 1);
    expect(live.message()).toBe('');
    live.advance(1);
    expect(live.message()).toBe('a added. 1 tag.');
    expect(live.seen).toEqual(['', 'a added. 1 tag.', '', 'a added. 1 tag.']);
    expect(requestAnimationFrame).not.toHaveBeenCalled();
  });

  it('a third identical text during a repeat starts the wait again', () => {
    const live = renderLive();
    live.announce('same');
    live.announce('same');
    live.advance(DEFAULTS.announceRepeatMs - 1);
    live.announce('same');
    live.advance(1);
    expect(live.message()).toBe('');
    live.advance(DEFAULTS.announceRepeatMs - 1);
    expect(live.message()).toBe('same');
  });

  it('new text during a repeat wins at once and drops the pending repeat', () => {
    const live = renderLive();
    live.announce('same');
    live.announce('same');
    live.announce('other');
    expect(live.message()).toBe('other');
    live.advance(DEFAULTS.announceRepeatMs);
    expect(live.message()).toBe('other');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a debounced text replaces the one before it, an immediate text cancels it', () => {
    const live = renderLive();
    live.announce('1 suggestion available', 300);
    live.announce('2 suggestions available', 300);
    expect(live.message()).toBe('');
    live.advance(300);
    expect(live.message()).toBe('2 suggestions available');
    live.announce('3 suggestions available', 300);
    live.announce('b added. 1 tag.');
    live.advance(300);
    expect(live.message()).toBe('b added. 1 tag.');
  });

  it('stops its timers on unmount', () => {
    const live = renderLive();
    live.announce('same');
    live.announce('same');
    live.announce('later', 300);
    expect(vi.getTimerCount()).toBe(2);
    live.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
