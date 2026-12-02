import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS } from '../../src/core';
import { useLiveRegion } from '../../src/react/useLiveRegion';

const GAP = DEFAULTS.announceGapMs;

/** The hook with every message it rendered, without the repeats of a re-render. */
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

  it('sets the text after announceGapMs although no frame ever comes', () => {
    const live = renderLive();
    live.announce('Checking Vue.');
    live.advance(GAP - 1);
    expect(live.message()).toBe('');
    live.advance(1);
    expect(live.message()).toBe('Checking Vue.');
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears the region before every text, identical text included', () => {
    const live = renderLive();
    live.announce('a added. 1 tag.');
    live.advance(GAP);
    live.announce('a added. 1 tag.');
    expect(live.message()).toBe('');
    live.advance(GAP);
    live.announce('a removed. 0 tags.');
    live.advance(GAP);
    expect(live.seen).toEqual([
      '',
      'a added. 1 tag.',
      '',
      'a added. 1 tag.',
      '',
      'a removed. 0 tags.',
    ]);
  });

  it('a text that is replaced during the gap is never written, the newer one waits a full gap', () => {
    const live = renderLive();
    live.announce('one');
    live.advance(GAP - 1);
    live.announce('two');
    live.advance(1);
    expect(live.message()).toBe('');
    live.advance(GAP - 1);
    expect(live.message()).toBe('two');
    expect(live.seen).toEqual(['', 'two']);
  });

  it('a debounced text replaces the one before it, an immediate text cancels it', () => {
    const live = renderLive();
    live.announce('1 suggestion available', 300);
    live.announce('2 suggestions available', 300);
    live.advance(300 + GAP);
    expect(live.message()).toBe('2 suggestions available');
    live.announce('3 suggestions available', 300);
    live.announce('b added. 1 tag.');
    live.advance(300 + GAP);
    expect(live.message()).toBe('b added. 1 tag.');
    expect(live.seen).toEqual(['', '2 suggestions available', '', 'b added. 1 tag.']);
  });

  it('stops its timers on unmount', () => {
    const live = renderLive();
    live.announce('now');
    live.announce('later', 300);
    expect(vi.getTimerCount()).toBe(2);
    live.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
