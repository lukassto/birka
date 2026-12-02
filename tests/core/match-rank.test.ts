import { describe, expect, it } from 'vitest';
import { SCORES } from '../../src/core/config';
import { matchFolded, matchOption } from '../../src/core/match';
import type { Strategy } from '../../src/core/match';
import { fold } from '../../src/core/normalize';
import { createFoldCache, rankTags } from '../../src/core/rank';
import { toTags } from '../../src/core/tags';

const m = (q: string, label: string, strategy?: Strategy) => matchOption(q, label, { strategy });

describe('word boundaries', () => {
  it.each([
    ['type script', 'script', true],
    ['type-script', 'script', true],
    ['type.script', 'script', true],
    ['typescript', 'script', false],
    ['v8engine', 'engine', false],
    ['über cool', 'cool', true],
  ])('word-prefix in %j for %j matches: %s', (label, query, expected) => {
    const found = m(query, label, 'word-prefix');
    expect(found !== null).toBe(expected);
    if (found) expect(found.score).toBe(SCORES.wordPrefix);
  });

  it('finds a later word start when the first occurrence is mid-word', () => {
    const found = m('ab', 'xab ab', 'word-prefix');
    expect(found).toEqual({ score: SCORES.wordPrefix, ranges: [[4, 6]] });
  });
});

describe('score tiers and ranges', () => {
  it('assigns the configured score per tier', () => {
    expect(m('react', 'React')).toEqual({ score: SCORES.exact, ranges: [[0, 5]] });
    expect(m('rea', 'React')).toEqual({ score: SCORES.prefix, ranges: [[0, 3]] });
    expect(m('act', 'The React', 'word-prefix')).toBeNull();
    expect(m('re', 'The React')).toEqual({ score: SCORES.wordPrefix, ranges: [[4, 6]] });
    expect(m('act', 'The React', 'contains')).toEqual({ score: SCORES.contains, ranges: [[6, 9]] });
  });

  it('prefix strategy accepts only prefixes and exact matches', () => {
    expect(m('re', 'React', 'prefix')?.score).toBe(SCORES.prefix);
    expect(m('react', 'React', 'prefix')?.score).toBe(SCORES.exact);
    expect(m('act', 'React', 'prefix')).toBeNull();
    expect(m('act', 'a act', 'prefix')).toBeNull();
  });

  it('an empty or blank query matches everything with score 0 and no ranges', () => {
    expect(m('', 'React')).toEqual({ score: 0, ranges: [] });
    expect(m('   ', 'React')).toEqual({ score: 0, ranges: [] });
  });

  it('matchFolded trims the folded query', () => {
    expect(matchFolded(fold(' re '), fold('React'), 'prefix')?.ranges).toEqual([[0, 2]]);
  });
});

describe('fuzzy', () => {
  it('scores a bare subsequence with the base score plus a word start bonus', () => {
    expect(m('rat', 'React', 'fuzzy')?.score).toBe(SCORES.fuzzy + SCORES.fuzzyWordStartBonus);
  });

  it('adds the consecutive bonus for adjacent letters only', () => {
    expect(m('acd', 'axcdz', 'fuzzy')).toEqual({
      score: SCORES.fuzzy + SCORES.fuzzyWordStartBonus + SCORES.fuzzyConsecutiveBonus,
      ranges: [
        [0, 1],
        [2, 4],
      ],
    });
  });

  it('does not count the first letter as consecutive with a previous letter', () => {
    expect(m('cb', 'xxxcab', 'fuzzy')?.score).toBe(SCORES.fuzzy);
  });

  it('gives a mid-word letter no word start bonus and a later word start the bonus', () => {
    expect(m('xz', 'axbz', 'fuzzy')?.score).toBe(SCORES.fuzzy);
    expect(m('bc', 'a b cd', 'fuzzy')?.score).toBe(SCORES.fuzzy + 2 * SCORES.fuzzyWordStartBonus);
  });

  it('uses every letter of the label at most once', () => {
    expect(m('aa', 'abc', 'fuzzy')).toBeNull();
    expect(m('aa', 'aba', 'fuzzy')).not.toBeNull();
  });

  it('caps the score at fuzzyMax', () => {
    const query = 'abcdefghijklmnopqrstuv';
    const found = m(query, 'zabcdefghijklmnopqrstuv', 'fuzzy');
    expect(found?.score).toBe(SCORES.fuzzyMax);
  });

  it('prefers a direct word-prefix hit over fuzzy scoring and does not fall back to contains', () => {
    expect(m('scr', 'type script', 'fuzzy')?.score).toBe(SCORES.wordPrefix);
    const loose = m('ype', 'Type Script', 'fuzzy');
    expect(loose?.score).toBe(SCORES.fuzzy + 2 * SCORES.fuzzyConsecutiveBonus);
    expect(loose?.ranges).toEqual([[1, 4]]);
  });

  it('finds an exact match first', () => {
    expect(m('react', 'React', 'fuzzy')?.score).toBe(SCORES.exact);
  });
});

describe('matchOption strategy', () => {
  it('defaults to word-prefix', () => {
    expect(m('act', 'React')).toBeNull();
    expect(m('re', 'The React')?.score).toBe(SCORES.wordPrefix);
  });

  it('hands a custom matcher the raw query and label and returns its result unchanged', () => {
    const calls: [string, string][] = [];
    const result = { score: 7, ranges: [[1, 2]] as const };
    const matcher: Strategy = (q, l) => {
      calls.push([q, l]);
      return result;
    };
    expect(m('  Q ', 'Label É', matcher)).toBe(result);
    expect(calls).toEqual([['  Q ', 'Label É']]);
  });
});

describe('rankTags', () => {
  const tags = toTags(['b one', 'a one', 'one', 'xone']);

  it('sorts by score and keeps source order inside a tier', () => {
    const out = rankTags(tags, 'one', { strategy: 'contains' }).map((r) => r.tag.label);
    expect(out).toEqual(['one', 'b one', 'a one', 'xone']);
  });

  it('applies the limit after sorting', () => {
    expect(
      rankTags(tags, 'one', { strategy: 'contains', limit: 2 }).map((r) => r.tag.label),
    ).toEqual(['one', 'b one']);
    expect(rankTags(tags, 'one', { limit: 0 })).toEqual([]);
  });

  it('returns every tag for an empty query in source order', () => {
    expect(rankTags(tags, '').map((r) => r.tag.label)).toEqual(['b one', 'a one', 'one', 'xone']);
  });

  it('drops tags that do not match', () => {
    expect(rankTags(tags, 'zzz')).toEqual([]);
  });

  it('caps the scanned candidates for fuzzy only', () => {
    const many = toTags(['xa', 'ya', 'za']);
    expect(
      rankTags(many, 'a', { strategy: 'fuzzy', maxCandidates: 2 }).map((r) => r.tag.label),
    ).toEqual(['xa', 'ya']);
    expect(rankTags(many, 'a', { strategy: 'contains', maxCandidates: 2 })).toHaveLength(3);
  });

  it('defaults the fuzzy cap to a large number and scans everything below it', () => {
    const list = toTags(Array.from({ length: 50 }, (_, i) => `n${String(i)}`));
    expect(rankTags(list, 'n', { strategy: 'fuzzy' })).toHaveLength(50);
  });

  it('calls a custom matcher with the raw query and label for each tag', () => {
    const seen: string[] = [];
    const strategy: Strategy = (q, l) => {
      seen.push(`${q}|${l}`);
      return l === 'a one' ? { score: 5, ranges: [] } : null;
    };
    const out = rankTags(tags, ' One ', { strategy });
    expect(out.map((r) => r.tag.label)).toEqual(['a one']);
    expect(seen).toEqual([' One |b one', ' One |a one', ' One |one', ' One |xone']);
  });

  it('uses the given fold cache', () => {
    const cache = createFoldCache({});
    let asked = 0;
    const counting = {
      label(tag: (typeof tags)[number]) {
        asked += 1;
        return cache.label(tag);
      },
    };
    rankTags(tags, 'one', {}, counting);
    expect(asked).toBe(tags.length);
  });
});

describe('createFoldCache', () => {
  it('returns the same folded object for the same tag and folds with its options', () => {
    const tag = { id: 'a', label: 'Café' };
    const cache = createFoldCache({});
    expect(cache.label(tag)).toBe(cache.label(tag));
    expect(cache.label(tag).text).toBe('cafe');
    expect(cache.label({ ...tag })).not.toBe(cache.label(tag));
    expect(createFoldCache({ ignoreDiacritics: false }).label(tag).text).toBe('café');
  });
});
