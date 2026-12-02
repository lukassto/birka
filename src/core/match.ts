import { SCORES } from './config';
import * as DEFAULTS from './defaults';
import type { FoldOptions, Folded } from './normalize';
import { fold, mergeRanges, toOriginalRange } from './normalize';
import type { Match, MatchStrategy, Range } from './types';

export type CustomMatcher = (query: string, label: string) => Match | null;
export type Strategy = MatchStrategy | CustomMatcher;

const WORD_CHAR = /[\p{L}\p{N}]/u;

function isWordStart(text: string, index: number): boolean {
  return index === 0 || !WORD_CHAR.test(text.charAt(index - 1));
}

function toMatch(
  label: Folded,
  score: number,
  spans: readonly (readonly [number, number])[],
): Match {
  const ranges: Range[] = mergeRanges(spans.map(([s, e]) => toOriginalRange(label, s, e)));
  return { score, ranges };
}

function findWordPrefix(text: string, q: string): number {
  let at = text.indexOf(q);
  while (at !== -1 && !isWordStart(text, at)) at = text.indexOf(q, at + 1);
  return at;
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
  return toMatch(label, Math.min(score, SCORES.fuzzyMax), spans);
}

/** Matches an already folded query against an already folded label. */
export function matchFolded(q: Folded, label: Folded, strategy: MatchStrategy): Match | null {
  const query = q.text.trim();
  if (query === '') return { score: 0, ranges: [] };
  const text = label.text;
  const span = (at: number): [number, number][] => [[at, at + query.length]];
  if (text === query) return toMatch(label, SCORES.exact, span(0));
  if (strategy === 'fuzzy') {
    const direct = matchFolded(q, label, 'word-prefix');
    return direct ?? fuzzy(label, query);
  }
  if (text.startsWith(query)) return toMatch(label, SCORES.prefix, span(0));
  if (strategy === 'prefix') return null;
  const word = findWordPrefix(text, query);
  if (word !== -1) return toMatch(label, SCORES.wordPrefix, span(word));
  if (strategy === 'word-prefix') return null;
  const at = text.indexOf(query);
  return at === -1 ? null : toMatch(label, SCORES.contains, span(at));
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
