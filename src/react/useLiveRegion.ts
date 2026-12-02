'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface LiveRegion {
  message: string;
  /** Replaces the message. Identical text is announced again (clear, then set on next frame). */
  announce: (text: string, debounceMs?: number) => void;
}

function nextFrame(callback: () => void): () => void {
  if (typeof requestAnimationFrame === 'function') {
    const frame = requestAnimationFrame(callback);
    return () => {
      cancelAnimationFrame(frame);
    };
  }
  const timer = setTimeout(callback, 0);
  return () => {
    clearTimeout(timer);
  };
}

export function useLiveRegion(): LiveRegion {
  const [message, setMessage] = useState('');
  const cancelFrame = useRef<(() => void) | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const set = useCallback((text: string) => {
    cancelFrame.current?.();
    setMessage('');
    cancelFrame.current = nextFrame(() => {
      setMessage(text);
    });
  }, []);

  const announce = useCallback(
    (text: string, debounceMs = 0) => {
      if (debounce.current) clearTimeout(debounce.current);
      debounce.current = null;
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
      cancelFrame.current?.();
      if (debounce.current) clearTimeout(debounce.current);
    },
    [],
  );

  return { message, announce };
}
