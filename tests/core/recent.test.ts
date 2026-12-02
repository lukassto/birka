import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../../src/core/config';
import { arrangeGroups } from '../../src/core/groups';
import { buildOptions } from '../../src/core/options';
import type { OptionsConfig } from '../../src/core/options';
import { emptyQueryOptions } from '../../src/core/recent';
import { createKeyFn, toTags } from '../../src/core/tags';

const fold = { caseSensitive: false, ignoreDiacritics: true, locale: undefined };
const getKey = createKeyFn(fold);
const cfg = (over: Partial<OptionsConfig> = {}): OptionsConfig => ({
  ...fold,
  maxSuggestions: 8,
  getKey,
  allowCreate: true,
  showCreateOption: 'auto',
  hideSelected: true,
  allowDuplicates: false,
  emptyQuery: 'show-all',
  filter: true,
  ...over,
});
const all = toTags(['Apple', 'Banana', 'Cherry', 'Date', 'Elderberry', 'Fig', 'Grape']);
const labels = (options: { tag: { label: string } }[]) => options.map((o) => o.tag.label);

describe('emptyQueryOptions', () => {
  const base = { maxRecent: 3, showAll: true, hideSelected: true, getKey, isSelected: () => false };

  it('lists recent tags first, then the other candidates without repeating them', () => {
    const out = emptyQueryOptions(all.slice(0, 4), toTags(['Cherry', 'Apple']), base);
    expect(labels(out)).toEqual(['Cherry', 'Apple', 'Banana', 'Date']);
    expect(out.map((o) => o.recent === true)).toEqual([true, true, false, false]);
    expect(out[0]?.key).toBe('r:Cherry');
  });

  it('limits and deduplicates the recent tags by key', () => {
    const out = emptyQueryOptions([], toTags(['Fig', 'fig', 'Date', 'Apple', 'Grape']), base);
    expect(labels(out)).toEqual(['Fig', 'Date', 'Apple']);
  });

  it('skips selected tags without using up the limit', () => {
    const selected = new Set(['fig', 'date']);
    const out = emptyQueryOptions([], toTags(['Fig', 'Date', 'Apple', 'Grape', 'Cherry']), {
      ...base,
      isSelected: (tag) => selected.has(getKey(tag)),
    });
    expect(labels(out)).toEqual(['Apple', 'Grape', 'Cherry']);
  });

  it('keeps selected tags and marks them when selected options are shown', () => {
    const out = emptyQueryOptions([], toTags(['Fig', 'Date']), {
      ...base,
      hideSelected: false,
      isSelected: (tag) => tag.label === 'Fig',
    });
    expect(out.map((o) => [o.tag.label, o.selected])).toEqual([
      ['Fig', true],
      ['Date', false],
    ]);
  });

  it('shows only recent tags when the source shows nothing for an empty query', () => {
    const out = emptyQueryOptions(all, toTags(['Fig']), { ...base, showAll: false });
    expect(labels(out)).toEqual(['Fig']);
  });
});

describe('buildOptions with recent', () => {
  it('uses DEFAULTS.maxRecent and keeps the total within maxSuggestions', () => {
    const recent = toTags(['Grape', 'Fig', 'Elderberry', 'Date', 'Cherry', 'Banana']);
    const out = buildOptions({ candidates: all, selected: [], query: '', recent }, cfg());
    expect(out).toHaveLength(8 > all.length ? all.length : 8);
    expect(out.filter((o) => o.recent === true)).toHaveLength(DEFAULTS.maxRecent);
    expect(labels(out).slice(0, 5)).toEqual(['Grape', 'Fig', 'Elderberry', 'Date', 'Cherry']);
    expect(new Set(labels(out)).size).toBe(out.length);
  });

  it('never shows more recent tags than maxSuggestions', () => {
    const recent = toTags(['Grape', 'Fig', 'Elderberry']);
    const out = buildOptions(
      { candidates: all, selected: [], query: '', recent },
      cfg({ maxSuggestions: 2, maxRecent: 3 }),
    );
    expect(labels(out)).toEqual(['Grape', 'Fig']);
  });

  it('shows recent tags for an async style source that lists nothing without a query', () => {
    const recent = toTags(['Grape', 'Fig']);
    const out = buildOptions(
      { candidates: [], selected: toTags(['Grape']), query: '', recent },
      cfg({ emptyQuery: 'show-none', filter: false }),
    );
    expect(labels(out)).toEqual(['Fig']);
  });

  it('ignores recent tags as soon as there is a query', () => {
    const out = buildOptions(
      { candidates: all, selected: [], query: 'ap', recent: toTags(['Fig']) },
      cfg({ allowCreate: false }),
    );
    expect(labels(out)).toEqual(['Apple']);
    expect(out.some((o) => o.recent === true)).toBe(false);
  });

  it('keeps recent tags on top of grouped suggestions and out of the groups', () => {
    const grouped = [
      { id: 'a', label: 'Apple', group: 'Fruit' },
      { id: 'c', label: 'Carrot', group: 'Vegetable' },
      { id: 'b', label: 'Banana', group: 'Fruit' },
    ];
    const out = buildOptions(
      { candidates: grouped, selected: [], query: '', recent: [grouped[1]!] },
      cfg({ arrange: arrangeGroups }),
    );
    expect(out.map((o) => [o.tag.label, o.group?.id, o.recent === true])).toEqual([
      ['Carrot', undefined, true],
      ['Apple', 'Fruit', false],
      ['Banana', 'Fruit', false],
    ]);
  });
});
