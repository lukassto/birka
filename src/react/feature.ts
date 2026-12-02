'use client';

import { useEffect, useMemo } from 'react';
import { warn } from '../core/dev';
import type { Arrange } from '../core/groups';
import type { KeyExtension } from '../core/keymap';
import type { Catalog, FeatureMessages } from '../core/messages';
import { defaultMessages, mergeMessages } from '../core/messages';
import { reduce } from '../core/reducer';
import type { Action, Effect, Enhancer, Reducer, ReducerConfig, TagsState } from '../core/state';
import type { Tag } from '../core/types';
import type { ComponentPropsWithRef } from 'react';
import type { DataAttrs, GetterContext } from './getters-context';
import type { TagsInputHandle, TagsInputOptions } from './types';

/** What a feature may use at run time. `store` is private state, one per component instance. */
export interface FeatureEnv {
  dispatch: (action: Action) => void;
  read: () => TagsState;
  getConfig: () => ReducerConfig;
  announce: (text: string) => void;
  store: Map<string, unknown>;
}

/**
 * An optional capability, shipped in its own entry point (`birka/reorder`, `birka/history`,
 * `birka/async-validate`, `birka/groups`, `birka/portal`, `birka/state-reducer`) so that it costs
 * nothing until it is imported and registered.
 */
export interface Feature {
  name: string;
  /**
   * Lower runs outermost. Defaults to 10. History uses 0 so it sees every change, the state
   * reducer -1 so it sees what history did.
   */
  order?: number;
  reducer?: Enhancer;
  keys?: KeyExtension;
  /** Handles effects the core does not know. */
  effect?: (effect: Effect, env: FeatureEnv) => void;
  /** Extra props for a tag. */
  tagProps?: (c: GetterContext, tag: Tag, index: number) => Record<string, unknown>;
  /** Props for the parts of the styled component that only a feature needs. */
  parts?: FeatureParts;
  handle?: (base: TagsInputHandle, env: FeatureEnv) => TagsInputHandle;
  /** Unmount: abort whatever is running. */
  dispose?: (env: FeatureEnv) => void;
  /** English texts of the feature. The default catalogue holds only the base texts. */
  messages?: Partial<FeatureMessages>;
  /** Orders and limits the listed suggestions, for example under group headings. */
  arrange?: Arrange;
  /** Parts the styled component renders through the feature. `src/ui` knows their shapes. */
  ui?: Readonly<Record<string, unknown>>;
}

type Button = ComponentPropsWithRef<'button'>;
export interface FeatureParts {
  move?: (c: GetterContext, tag: Tag, direction: 'earlier' | 'later') => Button;
  hint?: (c: GetterContext) => ComponentPropsWithRef<'span'>;
  pending?: (c: GetterContext, tag: Tag) => ComponentPropsWithRef<'li'> & DataAttrs;
  cancelPending?: (c: GetterContext, tag: Tag) => Button;
}

const NONE: readonly Feature[] = [];
export const noFeatures = NONE;

function byOrder(features: readonly Feature[]): Feature[] {
  return [...features].sort((a, b) => (a.order ?? 10) - (b.order ?? 10));
}

/** The pure reducer wrapped by every registered feature. */
export function composeReducer(features: readonly Feature[]): Reducer {
  return byOrder(features).reduceRight<Reducer>(
    (inner, feature) => (feature.reducer ? feature.reducer(inner) : inner),
    reduce,
  );
}

function composeKeys(features: readonly Feature[]): readonly KeyExtension[] {
  return byOrder(features).flatMap((f) => (f.keys ? [f.keys] : []));
}

/** The default catalogue plus the texts of the registered features. */
function featureMessages(features: readonly Feature[]): Catalog {
  return features.reduce<Catalog>(
    (all, feature) => (feature.messages ? { ...all, ...feature.messages } : all),
    defaultMessages,
  );
}

type FeatureOptions = Pick<
  TagsInputOptions,
  | 'features'
  | 'messages'
  | 'reorderable'
  | 'history'
  | 'groups'
  | 'getGroup'
  | 'maxPerGroup'
  | 'stateReducer'
>;

/** The registered features and their key handlers, with development hints for missing ones. */
export function useFeatures(o: FeatureOptions) {
  const features = o.features ?? noFeatures;
  useFeatureWarnings(features, o);
  // Keyed by name: an inline `features` array is a new one on every render, its texts are not.
  const names = features.map((feature) => feature.name).join();
  const messages = useMemo(
    () => mergeMessages(featureMessages(features), o.messages),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `names` stands for `features`
    [names, o.messages],
  );
  return { features, keyExtensions: composeKeys(features), messages };
}

/** Development hint: a prop that needs a feature that was not registered. */
function useFeatureWarnings(features: readonly Feature[], o: FeatureOptions): void {
  const grouped = (o.groups ?? o.getGroup ?? o.maxPerGroup) !== undefined;
  const reduced = o.stateReducer !== undefined;
  const wanted = {
    reorder: o.reorderable === true,
    history: o.history === true,
    groups: grouped,
    stateReducer: reduced,
  };
  useEffect(() => {
    for (const [name, on] of Object.entries(wanted)) {
      if (on && !features.some((f) => f.name === name)) {
        // The entry point is the feature name in kebab case: `stateReducer`, `birka/state-reducer`.
        const entry = name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
        warn(
          `The "${name}" option needs \`features={[${name}]}\`, imported from "birka/${entry}".`,
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `wanted` is rebuilt from the flags below
  }, [features, o.reorderable, o.history, grouped, reduced]);
}

/** The imperative handle, extended by every feature that adds methods. */
export function extendHandle(
  features: readonly Feature[],
  base: TagsInputHandle,
  env: FeatureEnv,
): TagsInputHandle {
  return features.reduce((h, f) => f.handle?.(h, env) ?? h, base);
}

/** The first registered feature that supplies a part, or an empty prop set. */
export function partProps<K extends keyof FeatureParts>(
  c: GetterContext,
  key: K,
  ...args: Parameters<NonNullable<FeatureParts[K]>> extends [unknown, ...infer R] ? R : never
): Record<string, unknown> {
  for (const f of c.features) {
    const part = f.parts?.[key] as ((...a: unknown[]) => Record<string, unknown>) | undefined;
    if (part) return part(c, ...args);
  }
  return {};
}

/** The part of the styled component that a registered feature renders, when one does. */
export function uiPart(features: readonly Feature[], key: string): unknown {
  for (const feature of features) {
    const part = feature.ui?.[key];
    if (part !== undefined) return part;
  }
  return undefined;
}
