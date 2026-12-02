import * as DEFAULTS from './defaults';
import type { Strategy } from './match';
import { matchFolded } from './match';
import type { FoldOptions, Folded } from './normalize';
import { fold } from './normalize';
import type { Match, Tag } from './types';

export interface RankOptions extends FoldOptions {
  strategy?: Strategy | undefined;
  limit?: number;
  maxCandidates?: number;
}

export interface Ranked {
  tag: Tag;
  match: Match;
}

/** Caches folded labels per tag object so repeated queries over large lists stay cheap. */
export interface FoldCache {
  label(tag: Tag): Folded;
}

export function createFoldCache(opts: FoldOptions): FoldCache {
  const cache = new WeakMap<Tag, Folded>();
  return {
    label(tag) {
      let hit = cache.get(tag);
      if (!hit) {
        hit = fold(tag.label, opts);
        cache.set(tag, hit);
      }
      return hit;
    },
  };
}

/** Filters, ranks (exact, prefix, word, contains, fuzzy) and limits. Ties keep source order. */
export function rankTags(
  tags: readonly Tag[],
  query: string,
  opts: RankOptions = {},
  cache: FoldCache = createFoldCache(opts),
): Ranked[] {
  const strategy = opts.strategy ?? DEFAULTS.matchStrategy;
  const q = fold(query, opts);
  const cap = strategy === 'fuzzy' ? (opts.maxCandidates ?? DEFAULTS.fuzzyMaxCandidates) : Infinity;
  const hits: Ranked[] = [];
  // Most queries over a long list hit one rank only (all prefixes, all contains). The hits are
  // then in order already, and sorting 50,000 of them on every keystroke would be wasted work.
  let ordered = true;
  let lowest = Infinity;
  for (const tag of cap === Infinity ? tags : tags.slice(0, cap)) {
    const match =
      typeof strategy === 'function'
        ? strategy(query, tag.label)
        : matchFolded(q, cache.label(tag), strategy);
    if (!match) continue;
    if (match.score > lowest) ordered = false;
    else lowest = match.score;
    hits.push({ tag, match });
  }
  if (!ordered) hits.sort((a, b) => b.match.score - a.match.score);
  return opts.limit === undefined ? hits : hits.slice(0, opts.limit);
}
