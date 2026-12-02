import { describe, expect, it } from 'vitest';
import { fold } from '../../src/core/normalize';
import type { FoldCache } from '../../src/core/rank';
import { createFoldCache, rankTags } from '../../src/core/rank';
import { toTags } from '../../src/core/tags';
import type { Tag } from '../../src/core/types';

const STRATEGIES = ['prefix', 'word-prefix', 'contains', 'fuzzy'] as const;

/** The path without the list index: every label is folded with its index map, nothing shared. */
const perTag = (): FoldCache => {
  const cache = createFoldCache({});
  return { label: (tag) => cache.label(tag) };
};

const MIXED = [
  'React',
  'react',
  'Preact',
  'a react',
  'xreact react',
  ' React ',
  'Café',
  'CAFÉ',
  'Straße',
  'two  spaces',
  'ёж',
  're-act',
  '',
  'Reactor',
  'React',
];
const QUERIES = [
  'react',
  'r',
  're',
  'cafe',
  'ss',
  'strasse',
  'spaces',
  'еж',
  'rct',
  'zzz',
  ' act ',
];

describe('ranking through the list index', () => {
  it('gives the result of the per-tag path for every strategy, mixed scripts and whitespace', () => {
    const tags = toTags(MIXED);
    for (const strategy of STRATEGIES) {
      for (const query of QUERIES) {
        const indexed = rankTags(tags, query, { strategy }, createFoldCache({}));
        expect(indexed, `${strategy} "${query}"`).toEqual(
          rankTags(tags, query, { strategy }, perTag()),
        );
      }
    }
  });

  it('keeps source order inside a rank and puts the ranks in order', () => {
    const tags = toTags(['xone', 'b one', 'one', 'a one', 'one more', 'onex', 'one']);
    const out = rankTags(tags, 'one', { strategy: 'contains' }, createFoldCache({}));
    expect(out.map((r) => r.tag.id)).toEqual([
      'one',
      'one~2',
      'one more',
      'onex',
      'b one',
      'a one',
      'xone',
    ]);
    expect(out.map((r) => r.match.score)).toEqual([1000, 1000, 800, 800, 600, 600, 400]);
  });

  it('prefers the hit at a word start over an earlier hit inside a word', () => {
    const [hit] = rankTags(toTags(['xone one']), 'one', { strategy: 'contains' });
    expect(hit?.match).toEqual({ score: 600, ranges: [[5, 8]] });
    expect(rankTags(toTags(['xone']), 'one', { strategy: 'word-prefix' })).toEqual([]);
  });

  it('maps ranges of folded diacritics back to the label', () => {
    const cache = createFoldCache({});
    const tags = toTags(['Café au lait', 'Straße 5', 'Plain cafe']);
    expect(rankTags(tags, 'cafe', {}, cache).map((r) => r.match.ranges)).toEqual([
      [[0, 5]],
      [[6, 10]],
    ]);
    expect(rankTags(tags, 'strasse', {}, cache)[0]?.match.ranges).toEqual([[0, 6]]);
  });

  it('honours the fold options of the cache', () => {
    const tags = toTags(['Café', 'CAFE']);
    const strict = { caseSensitive: true, ignoreDiacritics: false };
    expect(rankTags(tags, 'CAFE', strict, createFoldCache(strict)).map((r) => r.tag.label)).toEqual(
      ['CAFE'],
    );
    const turkish = { locale: 'tr' };
    const cache = createFoldCache(turkish);
    expect(rankTags(toTags(['DIYARBAKIR']), 'dıyar', turkish, cache)).toHaveLength(1);
    expect(rankTags(toTags(['DIYARBAKIR']), 'diyar', turkish, cache)).toHaveLength(0);
    expect(fold('DIYARBAKIR').text).toBe('diyarbakir');
  });

  it('returns every tag in source order for an empty query', () => {
    const tags = toTags(MIXED);
    const out = rankTags(tags, '  ', {}, createFoldCache({}));
    expect(out.map((r) => r.tag)).toEqual(tags);
    expect(out.every((r) => r.match.score === 0 && r.match.ranges.length === 0)).toBe(true);
  });

  it('folds a list once and a new or changed list again', () => {
    const cache = createFoldCache({});
    const tags = toTags(['Alpha', 'Beta']);
    expect(cache.list?.(tags)).toBe(cache.list?.(tags));
    expect(cache.list?.(tags).map((label) => label.text)).toEqual(['alpha', 'beta']);
    expect(rankTags(toTags(['Gamma']), 'a', { strategy: 'contains' }, cache)).toHaveLength(1);
    // The list grows or shrinks in place: it is folded again.
    tags[1] = { id: 'x', label: 'Álamo' };
    tags.push({ id: 'y', label: 'Alto' });
    expect(rankTags(tags, 'al', {}, cache).map((r) => r.tag.label)).toEqual([
      'Alpha',
      'Álamo',
      'Alto',
    ]);
    tags.length = 1;
    expect(rankTags(tags, 'al', {}, cache)).toHaveLength(1);
  });

  it('agrees with the per-tag path on 50,000 labels and on a short list', () => {
    const label = (i: number): string => (i % 97 === 0 ? `Ítem ${String(i)}` : `Item ${String(i)}`);
    for (const count of [50_000, 3]) {
      const tags: Tag[] = Array.from({ length: count }, (_, i) => ({
        id: `t${String(i)}`,
        label: label(i),
      }));
      for (const query of ['item', 'item 4', '9', 'tem 1']) {
        const indexed = rankTags(tags, query, { strategy: 'contains' }, createFoldCache({}));
        expect(indexed).toEqual(rankTags(tags, query, { strategy: 'contains' }, perTag()));
      }
    }
  });
});
