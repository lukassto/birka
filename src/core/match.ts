import { SCORES } from './config';
import * as DEFAULTS from './defaults';
import type { FoldOptions, Folded } from './normalize';
import { fold, mergeRanges, toOriginalRange } from './normalize';
import type { Match, MatchStrategy } from './types';

export type CustomMatcher = (query: string, label: string) => Match | null;
export type Strategy = MatchStrategy | CustomMatcher;

const WORD_CHAR = /[\p{L}\p{N}]/u;

function isWordStart(text: string, index: number): boolean {
  return index === 0 || !WORD_CHAR.test(text.charAt(index - 1));
}

/**
 * Where the folded query starts in the folded text, or -1. A hit at a word start wins over an
 * earlier hit inside a word, as in the ranking. Nothing is allocated here: a long list is
 * scanned with it on every keystroke, and most labels of such a list do not match.
 */
function locate(query: string, text: string, strategy: MatchStrategy): number {
  if (strategy === 'prefix') return text.startsWith(query) ? 0 : -1;
  const first = text.indexOf(query);
  let at = first;
  while (at > 0 && !isWordStart(text, at)) at = text.indexOf(query, at + 1);
  return at === -1 && strategy === 'contains' ? first : at;
}

function fuzzy(label: Folded, q: string): Match | null {
  const { text } = label;
  const spans: [number, number][] = [];
  let from = 0;
  let score = SCORES.fuzzy;
  let previous = -2;
  for (const ch of q) {
    const at = text.indexOf(ch, from);
    if (at === -1) return null;
    if (at === previous + 1) score += SCORES.fuzzyConsecutiveBonus;
    if (isWordStart(text, at)) score += SCORES.fuzzyWordStartBonus;
    spans.push([at, at + ch.length]);
    previous = at;
    from = at + ch.length;
  }
  const ranges = mergeRanges(spans.map(([s, e]) => toOriginalRange(label, s, e)));
  return { score: Math.min(score, SCORES.fuzzyMax), ranges };
}

/** Matches an already folded query against an already folded label. */
export function matchFolded(q: Folded, label: Folded, strategy: MatchStrategy): Match | null {
  return matchText(q.text.trim(), label, strategy);
}

/** Matches of one scan by their start, shared between the labels they are the same for. */
export type MatchMemo = Map<number, Match>;

/**
 * `matchFolded` for a query that is folded and trimmed already, as once per scanned list.
 * Labels that fold unit by unit and have the hit at the same place get the same match from
 * `memo`: a query that hits 50,000 labels then leaves a few objects behind and not 150,000,
 * which a garbage collector has to move and free on every keystroke.
 */
export function matchText(
  query: string,
  label: Folded,
  strategy: MatchStrategy,
  memo?: MatchMemo,
): Match | null {
  if (query === '') return { score: 0, ranges: [] };
  const text = label.text;
  // Fuzzy takes a direct hit at a word start first and looks for scattered letters after it.
  const at = locate(query, text, strategy === 'fuzzy' ? 'word-prefix' : strategy);
  if (at === -1) return strategy === 'fuzzy' ? fuzzy(label, query) : null;
  const end = at + query.length;
  const score =
    at > 0
      ? isWordStart(text, at)
        ? SCORES.wordPrefix
        : SCORES.contains
      : text === query
        ? SCORES.exact
        : SCORES.prefix;
  const plain = label.starts[at] === at && label.ends[end - 1] === end;
  const known = plain ? memo?.get(at) : undefined;
  if (known?.score === score) return known;
  const match: Match = { score, ranges: [toOriginalRange(label, at, end)] };
  if (plain) memo?.set(at, match);
  return match;
}

export interface MatchOptions extends FoldOptions {
  strategy?: Strategy | undefined;
}

/** One-shot match of a raw query against a raw label. */
export function matchOption(query: string, label: string, opts: MatchOptions = {}): Match | null {
  const strategy = opts.strategy ?? DEFAULTS.matchStrategy;
  if (typeof strategy === 'function') return strategy(query, label);
  return matchFolded(fold(query, opts), fold(label, opts), strategy);
}
