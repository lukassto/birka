'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as DEFAULTS from '../core/defaults';

export interface LiveRegion {
  message: string;
  /**
   * Replaces the message. New text is written at once, in one update. Identical text is announced
   * again: the region is cleared, then set after `DEFAULTS.announceRepeatMs`.
   */
  announce: (text: string, debounceMs?: number) => void;
}

type Timer = ReturnType<typeof setTimeout> | undefined;

export function useLiveRegion(): LiveRegion {
  const [message, setMessage] = useState('');
  /** The text the region has or is about to get: what the next text is compared with. */
  const current = useRef('');
  const repeat = useRef<Timer>(undefined);
  const debounce = useRef<Timer>(undefined);

  const set = useCallback((text: string) => {
    clearTimeout(repeat.current);
    // A change of the text is an announcement by itself and is written at once. Nothing here
    // waits for a frame: frames stop in a hidden tab and stall on a busy machine, and the region
    // would stay empty for as long. Only identical text needs the empty state in between, and a
    // timer ends it.
    const same = text === current.current;
    current.current = text;
    setMessage(same ? '' : text);
    if (same) {
      repeat.current = setTimeout(() => {
        setMessage(text);
      }, DEFAULTS.announceRepeatMs);
    }
  }, []);

  const announce = useCallback(
    (text: string, debounceMs = 0) => {
      clearTimeout(debounce.current);
      if (debounceMs <= 0) {
        set(text);
        return;
      }
      debounce.current = setTimeout(() => {
        set(text);
      }, debounceMs);
    },
    [set],
  );

  useEffect(
    () => () => {
      clearTimeout(repeat.current);
      clearTimeout(debounce.current);
    },
    [],
  );

  return { message, announce };
}
