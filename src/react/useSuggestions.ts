'use client';

import { useMemo } from 'react';
import * as DEFAULTS from '../core/defaults';
import { normalizeKey } from '../core/normalize';
import { buildOptions } from '../core/options';
import type { OptionsConfig } from '../core/options';
import { createFoldCache } from '../core/rank';
import type { SuggestionRow } from '../core/rows';
import { toRows } from '../core/rows';
import type { KeyFn } from '../core/tags';
import { toTags } from '../core/tags';
import type { Option, Tag, TagLike } from '../core/types';
import { foldSettings } from './engine';
import type { SuggestionFn, TagsInputOptions } from './types';
import { useAsyncSuggestions } from './useAsyncSuggestions';

export interface Suggestions {
  options: Option[];
  /** The options as flat rows with group headings, for rendering and windowing. */
  rows: SuggestionRow[];
  isLoading: boolean;
  hasError: boolean;
  isAsync: boolean;
  openOnFocus: boolean;
  candidates: readonly Tag[];
  itemsAreTags: boolean;
}

const NONE: readonly TagLike[] = [];

export function useSuggestions<T extends TagLike>(
  o: TagsInputOptions<T>,
  draft: string,
  tags: readonly Tag[],
  getKey: KeyFn,
): Suggestions {
  const source = o.suggestions;
  const fn: SuggestionFn | undefined = typeof source === 'function' ? source : undefined;
  const isAsync = fn !== undefined;
  const query = draft.trim();
  const { caseSensitive, ignoreDiacritics, locale } = foldSettings(o);
  const fold = useMemo(
    () => ({ caseSensitive, ignoreDiacritics, locale }),
    [caseSensitive, ignoreDiacritics, locale],
  );
  const minQuery =
    o.minQueryLength ?? (isAsync ? DEFAULTS.minAsyncQueryLength : DEFAULTS.minStaticQueryLength);
  const asyncResult = useAsyncSuggestions({
    source: fn,
    query,
    cacheKey: normalizeKey(query, fold),
    sourceKey: o.suggestionsKey,
    enabled: isAsync && query.length >= minQuery && o.disabled !== true,
    debounceMs: o.debounceMs ?? DEFAULTS.debounceMs,
    cacheSize: o.cacheSize ?? DEFAULTS.cacheSize,
    selected: tags,
    onError: o.onSuggestionsError,
  });
  const staticTags = useMemo(
    () => toTags(typeof source === 'function' ? NONE : (source ?? NONE)),
    [source],
  );
  const cache = useMemo(() => createFoldCache(fold), [fold]);
  const recent = useMemo(() => toTags(o.recent ?? NONE), [o.recent]);
  const candidates = isAsync ? asyncResult.items : staticTags;
  const arrange = o.features?.find((feature) => feature.arrange)?.arrange;
  const cfg = useMemo<OptionsConfig>(
    () => ({
      ...fold,
      strategy: o.matchStrategy,
      maxSuggestions: o.maxSuggestions ?? DEFAULTS.maxSuggestions,
      getKey,
      allowCreate: o.allowCreate ?? DEFAULTS.allowCreate,
      showCreateOption: o.showCreateOption ?? DEFAULTS.showCreateOption,
      hideSelected: o.hideSelected ?? DEFAULTS.hideSelected,
      allowDuplicates: o.allowDuplicates ?? DEFAULTS.allowDuplicates,
      emptyQuery:
        o.emptyQueryBehavior ?? (isAsync ? DEFAULTS.emptyQueryAsync : DEFAULTS.emptyQueryStatic),
      filter: !isAsync || (o.filterAsyncResults ?? DEFAULTS.filterAsyncResults),
      cache,
      arrange,
      getGroup: o.getGroup,
      groups: o.groups,
      maxPerGroup: o.maxPerGroup,
      maxRecent: o.maxRecent,
    }),
    [
      fold,
      cache,
      arrange,
      getKey,
      isAsync,
      o.matchStrategy,
      o.maxSuggestions,
      o.allowCreate,
      o.showCreateOption,
      o.hideSelected,
      o.allowDuplicates,
      o.emptyQueryBehavior,
      o.filterAsyncResults,
      o.getGroup,
      o.groups,
      o.maxPerGroup,
      o.maxRecent,
    ],
  );
  const options = useMemo(
    () =>
      query.length < minQuery && query !== ''
        ? []
        : buildOptions({ candidates, selected: tags, query, recent }, cfg),
    [candidates, tags, query, cfg, minQuery, recent],
  );
  const rows = useMemo(() => toRows(options), [options]);
  return {
    options,
    rows,
    isLoading: o.loading ?? asyncResult.isLoading,
    hasError: asyncResult.hasError,
    isAsync,
    candidates,
    itemsAreTags: asyncResult.itemsAreTags,
    openOnFocus: o.showOnFocus ?? o.openOnFocus ?? (!isAsync || recent.length > 0),
  };
}
