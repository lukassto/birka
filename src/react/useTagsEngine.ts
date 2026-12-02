'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { resolveRef } from '../core/announce';
import type { Catalog } from '../core/messages';
import type { Action, Effect, ReducerConfig, TagsState } from '../core/state';
import { createInitialState } from '../core/state';
import { detectValueType, toOutput, toTags } from '../core/tags';
import type { Tag, TagLike, ValueType } from '../core/types';
import { external, sameValue } from './controlled';
import type { Feature, FeatureEnv } from './feature';
import { composeReducer, noFeatures } from './feature';
import type { TagsInputOptions } from './types';
import { useIsoLayoutEffect, useLatest } from './useLatest';

export interface Engine {
  state: TagsState;
  dispatch: (action: Action) => void;
  /** Always the freshest state, for imperative reads. */
  read: () => TagsState;
  /** Applies a pending focus request once the target exists. */
  requestFocus: (target: 'input' | { chip: string }) => void;
  /** Private state of registered features. */
  store: Map<string, unknown>;
}

interface EngineInput<T extends TagLike> {
  options: TagsInputOptions<T>;
  getConfig: () => ReducerConfig;
  messages: Catalog;
  announce: (text: string) => void;
  focusTarget: (target: 'input' | { chip: string }) => HTMLElement | null;
  /** Output shape learned from async suggestions that returned tag objects. */
  getLearnedType: () => ValueType | undefined;
}

/** Clipboard access is missing on insecure origins and can be denied: never let it break an action. */
function copyText(text: string): void {
  try {
    const clipboard = (navigator as { clipboard?: Clipboard }).clipboard;
    clipboard?.writeText(text).catch(() => undefined);
  } catch {
    // ignored: copying is best effort
  }
}

function runEffect<T extends TagLike>(
  e: Effect,
  o: TagsInputOptions<T>,
  valueType: 'string' | 'tag',
  env: EngineInput<T>,
  focus: (t: 'input' | { chip: string }) => void,
  featureEnv: FeatureEnv,
): void {
  switch (e.type) {
    case 'change':
      o.onChange?.(toOutput(e.tags, valueType) as T[], e.detail);
      break;
    case 'add':
      o.onAdd?.(e.tag, { source: e.source });
      break;
    case 'remove':
      o.onRemove?.(e.tag, { source: e.source });
      break;
    case 'edit':
      o.onEdit?.(e.previous, e.next);
      break;
    case 'inputChange':
      o.onInputChange?.(e.text, e.reason);
      break;
    case 'openChange':
      o.onOpenChange?.(e.open, e.reason);
      break;
    case 'highlight':
      o.onHighlightChange?.(e.option);
      break;
    case 'reject':
      o.onReject?.(e.raw, e.reason, { count: e.count });
      break;
    case 'duplicate':
      o.onDuplicate?.(e.tag, e.existing);
      break;
    case 'announce':
      env.announce(resolveRef(e.ref, env.messages, o.locale));
      break;
    case 'focus':
      focus(e.target);
      break;
    case 'copy':
      copyText(e.text);
      break;
    case 'reorder':
      o.onReorder?.(e.tag, { from: e.from, to: e.to, tags: e.tags });
      break;
    default:
      for (const feature of o.features ?? noFeatures) feature.effect?.(e, featureEnv);
  }
}

/** Holds the reducer state, supports controlled value and input, and runs effects. */
export function useTagsEngine<T extends TagLike>(env: EngineInput<T>): Engine {
  const o = env.options;
  const [internal, setInternal] = useState<TagsState>(() =>
    createInitialState(
      toTags(o.value ?? o.defaultValue ?? []),
      o.inputValue ?? o.defaultInputValue ?? '',
    ),
  );
  // Ids of plain strings are derived from the labels. When the controlled value is what the
  // last change produced, the tags of that change are kept, so twins keep their identity.
  const controlledTags = useMemo(
    () =>
      o.value ? (sameValue(o.value, internal.tags) ? internal.tags : toTags(o.value)) : undefined,
    [o.value, internal.tags],
  );
  const overlay = useCallback(
    (s: TagsState, tags: Tag[] | undefined, draft: string | undefined): TagsState =>
      external({ ...s, tags: tags ?? s.tags, draft: draft ?? s.draft }, s.tags),
    [],
  );
  const latest = useLatest({ env, controlledTags });
  const stateRef = useRef(internal);
  const pendingFocus = useRef<'input' | { chip: string } | null>(null);

  const applyFocus = useCallback(() => {
    const target = pendingFocus.current;
    const el = target ? latest.current.env.focusTarget(target) : null;
    if (el) {
      pendingFocus.current = null;
      el.focus();
    }
  }, [latest]);
  const requestFocus = useCallback(
    (target: 'input' | { chip: string }) => {
      pendingFocus.current = target;
      applyFocus();
    },
    [applyFocus],
  );
  useIsoLayoutEffect(applyFocus);

  const read = useCallback((): TagsState => {
    const { env: e, controlledTags: ct } = latest.current;
    return overlay(stateRef.current, ct, e.options.inputValue);
  }, [latest, overlay]);

  const store = useRef(new Map<string, unknown>()).current;
  const dispatch = useCallback(
    function self(action: Action) {
      const { env: e } = latest.current;
      const features: readonly Feature[] = e.options.features ?? noFeatures;
      const featureEnv: FeatureEnv = {
        dispatch: self,
        read,
        getConfig: e.getConfig,
        announce: e.announce,
        store,
      };
      const { state: next, effects } = composeReducer(features)(read(), action, e.getConfig());
      stateRef.current = next;
      setInternal(next);
      const type =
        e.options.valueType ??
        detectValueType(
          e.options.value,
          e.options.defaultValue,
          Array.isArray(e.options.suggestions) ? e.options.suggestions : undefined,
        ) ??
        e.getLearnedType() ??
        'string';
      for (const effect of effects) runEffect(effect, e.options, type, e, requestFocus, featureEnv);
    },
    [latest, read, requestFocus, store],
  );

  // Unmount: features abort whatever they started, so nothing settles into a gone component.
  useEffect(
    () => () => {
      const { env: e } = latest.current;
      const featureEnv: FeatureEnv = {
        dispatch,
        read,
        getConfig: e.getConfig,
        announce: e.announce,
        store,
      };
      for (const feature of e.options.features ?? noFeatures) feature.dispose?.(featureEnv);
    },
    [latest, dispatch, read, store],
  );

  return {
    state: overlay(internal, controlledTags, o.inputValue),
    dispatch,
    read,
    requestFocus,
    store,
  };
}
