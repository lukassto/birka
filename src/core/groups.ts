import * as DEFAULTS from './defaults';
import type { Option, SuggestionGroup, Tag } from './types';
import type { FeatureMessages } from './messages';

export type GroupFn = (tag: Tag) => string | undefined;

/** Declares a group: its place in the order and its heading text. A string is id and label. */
export type GroupLike = string | { id: string; label?: string };

export interface GroupingConfig {
  getGroup: GroupFn;
  /** Declared groups come first, in this order. Others follow in source order. */
  groups: readonly GroupLike[];
  maxPerGroup: number;
  maxSuggestions: number;
}

/** The grouping options a consumer may set. Absent ones fall back to the defaults. */
export interface GroupingOptions {
  getGroup?: GroupFn | undefined;
  groups?: readonly GroupLike[] | undefined;
  maxPerGroup?: number | undefined;
}

/**
 * Orders and limits the options that are listed. `buildOptions` slices the list without one,
 * `arrangeGroups` (registered by `birka/groups`) groups it.
 */
export type Arrange = (
  found: readonly Option[],
  candidates: readonly Tag[],
  options: GroupingOptions,
  maxSuggestions: number,
) => Option[];

interface Bucket {
  group: SuggestionGroup | null;
  options: Option[];
}

const idOf = (g: GroupLike): string => (typeof g === 'string' ? g : g.id);

/** Group ids in display order: declared first, then by first appearance among the candidates. */
function groupOrder(candidates: readonly Tag[], cfg: GroupingConfig): string[] {
  const order = new Set(cfg.groups.map(idOf));
  for (const tag of candidates) {
    const id = cfg.getGroup(tag);
    if (id !== undefined) order.add(id);
  }
  return [...order];
}

function labelOf(id: string, groups: readonly GroupLike[]): string {
  const spec = groups.find((g) => idOf(g) === id);
  return typeof spec === 'object' ? (spec.label ?? id) : id;
}

/**
 * Shares `max` rows between the buckets one row per bucket and round, in bucket order,
 * so a long first group never pushes a later group out of the list.
 */
function fairQuotas(sizes: readonly number[], max: number): number[] {
  const quotas = sizes.map(() => 0);
  let left = Math.max(0, max);
  let progressed = true;
  while (left > 0 && progressed) {
    progressed = false;
    for (let i = 0; i < sizes.length && left > 0; i += 1) {
      if ((quotas[i] ?? 0) < (sizes[i] ?? 0)) {
        quotas[i] = (quotas[i] ?? 0) + 1;
        left -= 1;
        progressed = true;
      }
    }
  }
  return quotas;
}

/**
 * Orders ranked options by group and applies the limits. Ungrouped options come first, groups
 * keep a stable order while the query changes, and ranking is kept inside each group.
 * Without any grouped option this is a plain `slice(0, maxSuggestions)`.
 */
export function groupOptions(
  found: readonly Option[],
  candidates: readonly Tag[],
  cfg: GroupingConfig,
): Option[] {
  const loose: Bucket = { group: null, options: [] };
  const byId = new Map<string, Bucket>();
  for (const option of found) {
    const id = cfg.getGroup(option.tag);
    if (id === undefined) {
      loose.options.push(option);
      continue;
    }
    let bucket = byId.get(id);
    if (!bucket) {
      bucket = { group: { id, label: labelOf(id, cfg.groups), count: 0, total: 0 }, options: [] };
      byId.set(id, bucket);
    }
    bucket.options.push(option);
  }
  if (byId.size === 0) return found.slice(0, cfg.maxSuggestions);
  const buckets = [
    loose,
    ...groupOrder(candidates, cfg).flatMap((id) => byId.get(id) ?? []),
  ].filter((b) => b.options.length > 0);
  const sizes = buckets.map((b) =>
    b.group ? Math.min(b.options.length, cfg.maxPerGroup) : b.options.length,
  );
  const quotas = fairQuotas(sizes, cfg.maxSuggestions);
  return buckets.flatMap((bucket, i) => {
    const shown = bucket.options.slice(0, quotas[i]);
    if (!bucket.group) return shown;
    const group: SuggestionGroup = {
      ...bucket.group,
      count: shown.length,
      total: bucket.options.length,
    };
    return shown.map((option) => ({ ...option, group }));
  });
}

const NO_GROUPS: readonly GroupLike[] = [];
const tagGroup: GroupFn = (tag) => tag.group;

/** `groupOptions` with the defaults filled in: groups come from `tag.group`, without a limit per group. */
export const arrangeGroups: Arrange = (found, candidates, options, maxSuggestions) =>
  groupOptions(found, candidates, {
    getGroup: options.getGroup ?? tagGroup,
    groups: options.groups ?? NO_GROUPS,
    maxPerGroup: options.maxPerGroup ?? DEFAULTS.maxPerGroup,
    maxSuggestions,
  });

/** English texts of grouped suggestions. */
export const groupMessages: Pick<FeatureMessages, 'groupCount' | 'groupCountLimited'> = {
  groupCount: {
    one: '{count} suggestion',
    other: '{count} suggestions',
  },
  groupCountLimited: '{count} of {total}',
};
