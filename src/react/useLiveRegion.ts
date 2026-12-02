'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as DEFAULTS from '../core/defaults';

export interface LiveRegion {
  message: string;
  /**
   * Replaces the message: the region is cleared, then set after `DEFAULTS.announceGapMs`, so
   * identical text is announced again.
   */
  announce: (text: string, debounceMs?: number) => void;
}

type Timer = ReturnType<typeof setTimeout> | undefined;

export function useLiveRegion(): LiveRegion {
  const [message, setMessage] = useState('');
  const gap = useRef<Timer>(undefined);
  const debounce = useRef<Timer>(undefined);

  const set = useCallback((text: string) => {
    clearTimeout(gap.current);
    setMessage('');
    // A timer, not a frame: frames stop in a hidden tab and stall on a busy machine, and the
    // region would stay empty for as long.
    gap.current = setTimeout(() => {
      setMessage(text);
    }, DEFAULTS.announceGapMs);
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
      clearTimeout(gap.current);
      clearTimeout(debounce.current);
    },
    [],
  );

  return { message, announce };
}
