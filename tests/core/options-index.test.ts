import { describe, expect, it } from 'vitest';
import type { Strategy } from '../../src/core/match';
import { buildOptions } from '../../src/core/options';
import type { OptionsConfig } from '../../src/core/options';
import { createFoldCache } from '../../src/core/rank';
import { createKeyFn, toTags } from '../../src/core/tags';

const base = (): OptionsConfig => ({
  maxSuggestions: Infinity,
  getKey: createKeyFn({}),
  allowCreate: true,
  showCreateOption: 'auto',
  hideSelected: true,
  allowDuplicates: false,
  emptyQuery: 'show-all',
  filter: true,
});

const config = (over: Partial<OptionsConfig> = {}): OptionsConfig => ({
  ...base(),
  cache: createFoldCache({}),
  ...over,
});

describe('buildOptions through the list index', () => {
  const labels = ['React', ' Vue ', 'Café', 'Preact'];

  it('builds the options of the path without a cache, keys included', () => {
    const candidates = toTags(labels);
    const cfg = config();
    for (const query of ['re', 'react', 'vue', 'cafe', 'x', 'a']) {
      const cached = buildOptions({ candidates, selected: [], query }, cfg);
      const plain = buildOptions({ candidates, selected: [], query }, base());
      expect(cached, query).toEqual(plain);
    }
  });

  it('hides the create row for a listed label, whatever its case, marks and outer spaces', () => {
    const candidates = toTags(labels);
    const cfg = config();
    const creates = (query: string): boolean =>
      buildOptions({ candidates, selected: [], query }, cfg).some((o) => o.kind === 'create');
    expect(['REACT', 'vue', 'cafe', 'café'].map(creates)).toEqual([false, false, false, false]);
    expect(['rea', 'vu', 'cafe x', 'preact!'].map(creates)).toEqual([true, true, true, true]);
  });

  it('hides the create row with a custom matcher, which the scan cannot answer for', () => {
    const strategy: Strategy = (q, l) =>
      l.toLowerCase().includes(q.toLowerCase()) ? { score: 1, ranges: [] } : null;
    const candidates = toTags(labels);
    const cfg = config({ strategy });
    const kinds = (query: string): string[] =>
      buildOptions({ candidates, selected: [], query }, cfg).map((o) => o.kind);
    expect(kinds('react')).toEqual(['suggestion', 'suggestion']);
    expect(kinds('reac')).toEqual(['suggestion', 'suggestion', 'create']);
  });

  it('marks and hides selected options as before', () => {
    const candidates = toTags(labels);
    const selected = [candidates[0]!];
    const shown = buildOptions(
      { candidates, selected, query: 'rea' },
      config({ strategy: 'contains' }),
    );
    expect(shown.map((o) => o.tag.label)).toEqual(['Preact', 'rea']);
    const kept = buildOptions(
      { candidates, selected, query: 'rea' },
      config({ strategy: 'contains', hideSelected: false }),
    );
    expect(kept.map((o) => o.selected)).toEqual([true, false, false]);
  });
});
