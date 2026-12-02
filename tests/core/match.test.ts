import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { matchOption } from '../../src/core/match';
import { fold, normalizeKey } from '../../src/core/normalize';
import { rankTags } from '../../src/core/rank';
import { toTags } from '../../src/core/tags';

describe('fold', () => {
  it.each([
    ['Café', 'cafe'],
    ['Über', 'uber'],
    ['Straße', 'strasse'],
    ['ёж', 'ёж'],
    ['  a   b  ', ' a b '],
  ])('folds %s to %s', (input, expected) => {
    expect(fold(input).text).toBe(expected);
  });

  it('keeps case and diacritics when asked', () => {
    expect(fold('Café', { caseSensitive: true, ignoreDiacritics: false }).text).toBe('Café');
  });

  it('handles Turkish dotless i through the locale', () => {
    expect(normalizeKey('I', { locale: 'tr' })).toBe('ı');
    expect(normalizeKey('İ', { locale: 'tr' })).toBe('i');
  });
});

describe('matchOption', () => {
  const m = (q: string, label: string, strategy?: Parameters<typeof matchOption>[2]) =>
    matchOption(q, label, strategy);

  it.each([
    ['rea', 'React'],
    ['cafe', 'Café'],
    ['uber', 'Über'],
    ['strasse', 'Straße'],
  ])('matches %s in %s', (q, label) => {
    expect(m(q, label)).not.toBeNull();
  });

  it('prefix rejects mid-word, word-prefix accepts words, contains accepts substrings', () => {
    expect(m('script', 'Type Script', { strategy: 'prefix' })).toBeNull();
    expect(m('script', 'Type Script', { strategy: 'word-prefix' })).not.toBeNull();
    expect(m('ype', 'Type Script', { strategy: 'word-prefix' })).toBeNull();
    expect(m('ype', 'Type Script', { strategy: 'contains' })).not.toBeNull();
  });

  it('fuzzy matches ordered subsequences and prefers consecutive runs', () => {
    const loose = m('rct', 'React', { strategy: 'fuzzy' });
    const tight = m('rea', 'Rxexa', { strategy: 'fuzzy' });
    expect(loose).not.toBeNull();
    expect(m('rea', 'React', { strategy: 'fuzzy' })?.score ?? 0).toBeGreaterThan(tight?.score ?? 0);
    expect(m('xyz', 'React', { strategy: 'fuzzy' })).toBeNull();
  });

  it('scores exact above prefix above word-prefix above contains', () => {
    const score = (label: string, strategy: 'contains' | 'prefix' = 'contains') =>
      m('script', label, { strategy })?.score ?? 0;
    expect(score('script')).toBeGreaterThan(score('scripting'));
    expect(score('scripting')).toBeGreaterThan(score('type script'));
    expect(score('type script')).toBeGreaterThan(score('typescript'));
  });

  it('maps ranges back through NFKD length changes and ligatures', () => {
    expect(m('fi', 'ﬁsh')?.ranges).toEqual([[0, 1]]);
    expect(m('cafe', 'Café')?.ranges).toEqual([[0, 4]]);
    expect(m('e', 'Cafe\u0301', { strategy: 'contains' })?.ranges).toEqual([[3, 5]]);
  });

  it('returns disjoint ranges for fuzzy and no ranges for an empty query', () => {
    expect(m('rt', 'React', { strategy: 'fuzzy' })?.ranges).toEqual([
      [0, 1],
      [4, 5],
    ]);
    expect(m('', 'React')?.ranges).toEqual([]);
  });

  it('caseSensitive only affects case', () => {
    expect(m('rea', 'React', { caseSensitive: true })).toBeNull();
    expect(m('Rea', 'React', { caseSensitive: true })).not.toBeNull();
    expect(m('Cafe', 'Café', { caseSensitive: true })).not.toBeNull();
  });

  it('never splits surrogate pairs', () => {
    const match = m('😀', 'a😀b', { strategy: 'contains' });
    expect(match?.ranges).toEqual([[1, 3]]);
  });

  it('supports a custom matcher', () => {
    const custom = (q: string, l: string) => (l.endsWith(q) ? { score: 1, ranges: [] } : null);
    expect(m('ct', 'React', { strategy: custom })).not.toBeNull();
    expect(m('ea', 'React', { strategy: custom })).toBeNull();
  });

  it('keeps ranges inside the label for any input (property)', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 12 }), fc.string({ maxLength: 20 }), (q, label) => {
        const match = m(q, label, { strategy: 'contains' });
        for (const [s, e] of match?.ranges ?? []) {
          expect(s).toBeGreaterThanOrEqual(0);
          expect(e).toBeLessThanOrEqual(label.length);
          expect(s).toBeLessThanOrEqual(e);
        }
      }),
    );
  });
});

describe('rankTags', () => {
  const tags = toTags(['xreact', 'React', 'a react', 'preact', 'Reactor']);

  it('orders exact, prefix, word-prefix, contains and keeps source order on ties', () => {
    const out = rankTags(tags, 'react', { strategy: 'contains' }).map((r) => r.tag.label);
    expect(out).toEqual(['React', 'Reactor', 'a react', 'xreact', 'preact']);
  });

  it('applies the limit and handles fuzzy candidates cap', () => {
    expect(rankTags(tags, 'r', { limit: 2 })).toHaveLength(2);
    expect(rankTags(tags, 'rc', { strategy: 'fuzzy', maxCandidates: 1 })).toHaveLength(1);
  });

  it('scans 10k options well inside a tolerant budget', () => {
    const many = toTags(Array.from({ length: 10_000 }, (_, i) => `option ${String(i)}`));
    const start = performance.now();
    rankTags(many, 'option 99', { strategy: 'prefix' });
    expect(performance.now() - start).toBeLessThan(500);
  });
});
