'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';

/**
 * A ref as the hooks here use it: readable and writable. React 18 and 19 type `RefObject`
 * differently (read-only and nullable in 18), and both fit this shape.
 */
export interface Box<T> {
  current: T;
}

/** Layout effect that does not warn during server rendering. */
export const useIsoLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

/** A ref that always holds the value of the latest committed render. */
export function useLatest<T>(value: T): Box<T> {
  const ref: Box<T> = useRef(value);
  useIsoLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
