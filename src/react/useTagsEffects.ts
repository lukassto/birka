'use client';

import { useEffect, useState } from 'react';
import * as DEFAULTS from '../core/defaults';
import { warn } from '../core/dev';
import type { MessageKey } from '../core/messages';
import type { Action } from '../core/state';
import { toTags } from '../core/tags';
import type { TagLike } from '../core/types';
import { useFormReset } from './useFormValue';
import type { Box } from './useLatest';

export interface TagsEffectsInput {
  controlled: boolean;
  /** The `form` prop, so a form outside the component is found for reset. */
  form?: string | undefined;
  defaultValue: readonly TagLike[] | undefined;
  query: string;
  open: boolean;
  rawOpen: boolean;
  optionCount: number;
  /** Recent tags in the list. Announced when the list opens without a query. */
  recentCount?: number | undefined;
  isLoading: boolean;
  hasError: boolean;
  flashId: string | null;
  announce: (text: string, debounceMs?: number) => void;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
  dispatch: (action: Action) => void;
  inputRef: Box<HTMLInputElement | null>;
}

/** Side effects of the hook: result announcements, flash timer, controlled warning, form reset. */
export function useTagsEffects(i: TagsEffectsInput): void {
  const {
    controlled,
    query,
    open,
    rawOpen,
    optionCount,
    isLoading,
    hasError,
    flashId,
    announce,
    t,
    dispatch,
  } = i;
  const recentCount = i.recentCount ?? 0;
  const [wasControlled] = useState(controlled);
  const [initialTags] = useState(() => toTags(i.defaultValue ?? []));

  useEffect(() => {
    if (wasControlled !== controlled) {
      warn('Switching a TagsInput between controlled and uncontrolled `value` is not supported.');
    }
  }, [wasControlled, controlled]);

  useEffect(() => {
    if (query === '') {
      if (open && recentCount > 0)
        announce(t('recentCount', { count: recentCount }), DEFAULTS.announceDebounceMs);
      return;
    }
    if (hasError) announce(t('error'));
    else if (isLoading) announce(t('loading'), DEFAULTS.announceDebounceMs);
    else if (open) announce(t('resultsCount', { count: optionCount }), DEFAULTS.announceDebounceMs);
    else if (rawOpen && optionCount === 0) announce(t('noResults'), DEFAULTS.announceDebounceMs);
  }, [open, rawOpen, optionCount, recentCount, query, isLoading, hasError, announce, t]);

  // Development hint: the input needs an accessible name (aria-label, aria-labelledby or a label).
  useEffect(() => {
    const el = i.inputRef.current;
    if (!el) return;
    const named =
      el.hasAttribute('aria-label') ||
      el.hasAttribute('aria-labelledby') ||
      (el.labels?.length ?? 0) > 0;
    if (!named)
      warn('The input has no accessible name. Pass `aria-label`, `aria-labelledby` or `label`.');
  }, [i.inputRef]);

  useEffect(() => {
    if (flashId === null) return undefined;
    const timer = setTimeout(() => {
      dispatch({ type: 'CLEAR_FLASH' });
    }, DEFAULTS.flashMs);
    return () => {
      clearTimeout(timer);
    };
  }, [flashId, dispatch]);

  useFormReset(i.inputRef, i.form, () => {
    dispatch({ type: 'RESET', tags: initialTags });
  });
}
