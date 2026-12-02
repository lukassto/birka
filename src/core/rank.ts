import * as DEFAULTS from './defaults';
import type { Strategy } from './match';
import type { MatchMemo } from './match';
import { matchText } from './match';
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
  /**
   * The folded labels of a whole list by position, folded once per array. A scan reads them
   * without a lookup per tag. The list is treated as immutable, like the tags in it.
   */
  list?(tags: readonly Tag[]): readonly Folded[];
}

export function createFoldCache(opts: FoldOptions): FoldCache {
  const cache = new WeakMap<Tag, Folded>();
  const lists = new WeakMap<readonly Tag[], Folded[]>();
  return {
    label(tag) {
      let hit = cache.get(tag);
      if (!hit) {
        hit = fold(tag.label, opts);
        cache.set(tag, hit);
      }
      return hit;
    },
    list(tags) {
      let hit = lists.get(tags);
      if (hit?.length !== tags.length) {
        hit = tags.map((tag) => fold(tag.label, opts));
        lists.set(tags, hit);
      }
      return hit;
    },
  };
}

/** What a scan found out besides the hits. */
export interface ScanNotes {
  /**
   * Whether a hit has the query as its whole folded label. Stays undefined where the scan
   * cannot tell: a custom matcher sees raw text only.
   */
  exact?: boolean;
}

/** Filters, ranks (exact, prefix, word, contains, fuzzy) and limits. Ties keep source order. */
export function rankTags(
  tags: readonly Tag[],
  query: string,
  opts: RankOptions = {},
  cache: FoldCache = createFoldCache(opts),
  notes: ScanNotes = {},
): Ranked[] {
  const strategy = opts.strategy ?? DEFAULTS.matchStrategy;
  const cap = strategy === 'fuzzy' ? (opts.maxCandidates ?? DEFAULTS.fuzzyMaxCandidates) : Infinity;
  const count = Math.min(tags.length, cap);
  const custom = typeof strategy === 'function';
  const text = fold(query, opts).text.trim();
  const list = custom ? undefined : cache.list?.(tags);
  const memo: MatchMemo = new Map();
  const hits: Ranked[] = [];
  // Most queries over a long list hit one rank only (all prefixes, all contains). The hits are
  // then in order already, and sorting 50,000 of them on every keystroke would be wasted work.
  let ordered = true;
  let lowest = Infinity;
  if (!custom) notes.exact = false;
  for (let i = 0; i < count; i += 1) {
    const tag = tags[i];
    if (!tag) continue;
    let match: Match | null;
    if (custom) match = strategy(query, tag.label);
    else {
      const label = list?.[i] ?? cache.label(tag);
      match = matchText(text, label, strategy, memo);
      if (match && !notes.exact) notes.exact = label.text.trim() === text;
    }
    if (!match) continue;
    if (match.score > lowest) ordered = false;
    else lowest = match.score;
    hits.push({ tag, match });
  }
  if (!ordered) hits.sort((a, b) => b.match.score - a.match.score);
  return opts.limit === undefined ? hits : hits.slice(0, opts.limit);
}
