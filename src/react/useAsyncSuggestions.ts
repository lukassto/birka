'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { LruCache, createRequestGate } from '../core/cache';
import { toTags } from '../core/tags';
import type { Tag, TagLike } from '../core/types';
import type { SuggestionFn } from './types';
import { useLatest } from './useLatest';

export interface AsyncSuggestionsOptions {
  /** Read through a ref: a new function identity never restarts a request. */
  source: SuggestionFn | undefined;
  /** Trimmed raw query, exactly what the user typed. Passed to the source. */
  query: string;
  /** Normalised query, used for the cache and to detect when results belong to the query. */
  cacheKey: string;
  /** Changing it clears the cache and refetches the current query. */
  sourceKey?: unknown;
  enabled: boolean;
  debounceMs: number;
  cacheSize: number;
  selected: readonly Tag[];
  onError: ((error: unknown) => void) | undefined;
}

export interface AsyncSuggestions {
  items: Tag[];
  /** True from the moment the query changes until its results arrive. */
  isLoading: boolean;
  hasError: boolean;
  /** True when the source returned tag objects, so the output type is `tag`. */
  itemsAreTags: boolean;
}

interface Snapshot {
  cacheKey: string;
  sourceKey: unknown;
  items: readonly TagLike[];
  error: boolean;
}

function isAbort(error: unknown): boolean {
  // By name: an error of another window is not an instance of this window's `DOMException`.
  return (error as { name?: unknown } | null)?.name === 'AbortError';
}

/**
 * Debounced, abortable suggestion loading. Every run owns an AbortController and a request id,
 * cleanup aborts it, so late responses, StrictMode double effects and unmounts never apply.
 * Results are only shown for the query they were fetched for.
 */
export function useAsyncSuggestions(opts: AsyncSuggestionsOptions): AsyncSuggestions {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const gate = useRef(createRequestGate());
  const cache = useRef<{ sourceKey: unknown; store: LruCache<readonly TagLike[]> } | null>(null);
  const latest = useLatest(opts);
  const { query, cacheKey, sourceKey, enabled, debounceMs, cacheSize } = opts;

  useEffect(() => {
    if (!enabled) return undefined;
    if (!cache.current || !Object.is(cache.current.sourceKey, sourceKey)) {
      cache.current = { sourceKey, store: new LruCache(cacheSize) };
    }
    const store = cache.current.store;
    const hit = store.get(cacheKey);
    const controller = new AbortController();
    const requestGate = gate.current;
    const id = requestGate.next();
    const settle = (items: readonly TagLike[], error: boolean): void => {
      setSnapshot({ cacheKey, sourceKey, items, error });
    };
    const timer = setTimeout(
      () => {
        if (hit) {
          settle(hit, false);
          return;
        }
        const { source, selected } = latest.current;
        if (!source) return;
        void Promise.resolve()
          .then(() => source(query, { signal: controller.signal, selected }))
          .then((items) => {
            if (!requestGate.isCurrent(id) || controller.signal.aborted) return;
            store.set(cacheKey, items);
            settle(items, false);
          })
          .catch((error: unknown) => {
            if (!requestGate.isCurrent(id) || controller.signal.aborted || isAbort(error)) return;
            settle([], true);
            latest.current.onError?.(error);
          });
      },
      hit ? 0 : debounceMs,
    );
    return () => {
      clearTimeout(timer);
      requestGate.invalidate();
      controller.abort();
    };
  }, [query, cacheKey, sourceKey, enabled, debounceMs, cacheSize, latest]);

  const current =
    enabled && snapshot?.cacheKey === cacheKey && Object.is(snapshot.sourceKey, sourceKey)
      ? snapshot
      : null;
  const items = useMemo(() => (current ? toTags(current.items) : []), [current]);
  return {
    items,
    isLoading: enabled && current === null,
    hasError: current?.error ?? false,
    itemsAreTags: typeof current?.items[0] === 'object',
  };
}
