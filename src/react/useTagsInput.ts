'use client';

/* eslint-disable react-hooks/refs -- the callbacks below only read refs inside event handlers, never during render. */

import { useCallback, useId, useMemo, useRef } from 'react';
import { formatMessage, resolveRef } from '../core/announce';
import * as DEFAULTS from '../core/defaults';
import { buildIds } from '../core/ids';
import type { MessageKey } from '../core/messages';
import type { ReducerConfig } from '../core/state';
import { isOpen } from '../core/state';
import { resolveQuote } from '../core/split';
import { createKeyFn } from '../core/tags';
import type { Tag, TagLike, ValueType } from '../core/types';
import { extendHandle, useFeatures } from './feature';
import { createGetters } from './getters';
import { buildReducerConfig, foldSettings } from './engine';
import type { GetterContext } from './getters-context';
import type { TagsInputHandle, TagsInputOptions } from './types';
import { rootOf } from './rootOf';
import { derivePopupStatus } from './popupStatus';
import { useFormParts } from './useFormValue';
import { useIsoLayoutEffect } from './useLatest';
import { useLiveRegion } from './useLiveRegion';
import { useRevealActive } from './useRevealActive';
import { useSuggestions } from './useSuggestions';
import { useTagsEngine } from './useTagsEngine';
import { createHandle } from './handle';
import { useTagsEffects } from './useTagsEffects';

export function useTagsInput<T extends TagLike = string>(o: TagsInputOptions<T> = {}) {
  const generated = useId();
  const ids = useMemo(() => buildIds(o.id ?? generated), [o.id, generated]);
  const { features, keyExtensions, messages } = useFeatures(o);
  const t = useCallback(
    (key: MessageKey, params: Record<string, string | number> = {}) =>
      formatMessage(messages, key, params, o.locale),
    [messages, o.locale],
  );
  const live = useLiveRegion();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const compositionEndAt = useRef(-Infinity);
  const literalInput = useRef(false);
  const configRef = useRef<ReducerConfig | null>(null);
  const getConfig = useCallback((): ReducerConfig => {
    if (!configRef.current) throw new Error('TagsInput used before its first render finished.');
    return configRef.current;
  }, []);
  const focusTarget = useCallback(
    (target: 'input' | { chip: string }) =>
      // The root node is a shadow root or the document of an iframe when the component lives there.
      rootOf(rootRef.current).getElementById(target === 'input' ? ids.input : ids.tag(target.chip)),
    [ids],
  );

  const learnedType = useRef<ValueType | undefined>(undefined);
  const getLearnedType = useCallback(() => learnedType.current, []);
  const engine = useTagsEngine({
    getLearnedType,
    options: o,
    getConfig,
    messages,
    announce: live.announce,
    focusTarget,
  });
  const { state, dispatch, read, store } = engine;
  const movable = features.some((feature) => feature.parts?.move !== undefined);
  const { caseSensitive, ignoreDiacritics, locale } = foldSettings(o);
  const getKey = useMemo(
    () => createKeyFn({ caseSensitive, ignoreDiacritics, locale }, o.getKey),
    [caseSensitive, ignoreDiacritics, locale, o.getKey],
  );
  const suggestions = useSuggestions(o, state.draft, state.tags, getKey);
  const { options } = suggestions;
  const known = useMemo(
    () => new Map(suggestions.candidates.map((tag) => [getKey(tag), tag])),
    [suggestions.candidates, getKey],
  );
  const cfg = buildReducerConfig(o, options, known);
  learnedType.current = suggestions.itemsAreTags ? 'tag' : undefined;
  configRef.current ??= cfg;
  useIsoLayoutEffect(() => {
    configRef.current = cfg;
  });

  const maxReached = state.tags.length >= cfg.pipeline.maxTags;
  const blocked = maxReached && cfg.maxTagsBehavior === 'block';
  const open = isOpen(state, options) && !cfg.disabled && !cfg.readOnly && !blocked;
  const activeIndex =
    open && state.activeIndex !== null && state.activeIndex < options.length
      ? state.activeIndex
      : null;
  const errorText = state.error ? resolveRef(state.error, messages, o.locale) : null;
  const query = state.draft.trim();
  const wantsPopup = state.open && !cfg.disabled && !cfg.readOnly && !blocked && query !== '';
  const popupStatus = derivePopupStatus(wantsPopup, suggestions, options.length);
  const popupStatusText =
    popupStatus === null ? '' : t(popupStatus === 'empty' ? 'noResults' : popupStatus);
  // A draft left from before the limit was reached stays editable: only an empty input locks.
  const limitReached = blocked && state.draft === '';
  const limitText = limitReached ? t('maxReached', { max: cfg.pipeline.maxTags }) : null;

  useTagsEffects({
    controlled: o.value !== undefined,
    form: o.form,
    defaultValue: o.defaultValue,
    query,
    open,
    rawOpen: state.open,
    optionCount: options.length,
    recentCount: query === '' ? options.filter((option) => option.recent === true).length : 0,
    isLoading: suggestions.isLoading,
    hasError: suggestions.hasError,
    flashId: state.flashId,
    announce: live.announce,
    t,
    dispatch,
    inputRef,
  });

  useRevealActive(popupRef, activeIndex === null ? null : ids.option(activeIndex));

  const formParts = useFormParts(o, state.tags, cfg.disabled, t('required'), inputRef);
  const ctx: GetterContext = {
    ids,
    state,
    read,
    dispatch,
    cfg,
    options,
    open,
    activeIndex,
    maxReached,
    limitReached,
    limitText,
    popupVisible: open || popupStatus !== null,
    popupStatus,
    popupStatusText,
    isLoading: suggestions.isLoading,
    openOnFocus: suggestions.openOnFocus,
    delimiters: o.delimiters ?? DEFAULTS.delimiters,
    tabBehavior: o.tabBehavior ?? DEFAULTS.tabBehavior,
    pasteSplit: (o.pasteBehavior ?? DEFAULTS.pasteBehavior) === 'split',
    pasteQuote: resolveQuote(o.pasteQuote),
    dir: o.dir,
    placeholder: o.placeholder,
    ariaLabel: o['aria-label'],
    ariaLabelledby: o['aria-labelledby'],
    ariaDescribedby: o['aria-describedby'],
    required: o.required ?? DEFAULTS.required,
    form: o.form,
    invalid: o.invalid ?? DEFAULTS.invalid,
    errorText,
    t,
    inputRef,
    rootRef,
    popupRef,
    compositionEndAt,
    literalInput,
    onFocus: o.onFocus,
    onBlur: o.onBlur,
    features,
    keyExtensions,
    store,
  };
  const handle: TagsInputHandle = useMemo(() => {
    const focus = (): void => inputRef.current?.focus();
    const blur = (): void => inputRef.current?.blur();
    const env = { dispatch, read, getConfig, announce: live.announce, store };
    return extendHandle(features, createHandle({ dispatch, read, getConfig, focus, blur }), env);
  }, [dispatch, read, getConfig, features, live.announce, store]);

  return {
    ids,
    features,
    handle,
    removeTag: (tag: Tag) => {
      dispatch({ type: 'REMOVE', id: tag.id, source: 'button' });
    },
    t,
    state: {
      tags: state.tags,
      draft: state.draft,
      open,
      options,
      rows: suggestions.rows,
      activeIndex,
      isLoading: suggestions.isLoading,
      error: errorText,
      maxReached,
      limitText,
      popupStatus,
      popupStatusText,
      selection: state.selection,
      reorderable: cfg.reorderable === true && movable && !cfg.disabled && !cfg.readOnly,
      pending: state.pending ?? [],
      editingId: state.editing?.id ?? null,
      status: live.message,
    },
    ...createGetters(ctx),
    ...formParts,
  };
}

export type UseTagsInputReturn = ReturnType<typeof useTagsInput>;
