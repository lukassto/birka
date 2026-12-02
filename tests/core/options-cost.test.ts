import { describe, expect, it } from 'vitest';
import { buildOptions } from '../../src/core/options';
import type { OptionsConfig } from '../../src/core/options';
import { createFoldCache } from '../../src/core/rank';
import { createKeyFn, toTags } from '../../src/core/tags';

const COUNT = 50_000;
const candidates = toTags(
  Array.from({ length: COUNT }, (_, i) => ({
    id: `i${String(i)}`,
    label: `Item number ${String(i)}`,
  })),
);
const config = (): OptionsConfig => ({
  maxSuggestions: 8,
  getKey: createKeyFn({}),
  allowCreate: true,
  showCreateOption: 'auto',
  hideSelected: true,
  allowDuplicates: false,
  emptyQuery: 'show-all',
  filter: true,
  cache: createFoldCache({}),
});

/** Best of three after a warm-up, so a busy machine does not decide the result. */
function time(run: () => unknown): number {
  run();
  return Math.min(
    ...[0, 0, 0].map(() => {
      const start = performance.now();
      run();
      return performance.now() - start;
    }),
  );
}

describe('buildOptions with 50,000 candidates', () => {
  // Budgets are several times what the code needs, and a small part of what folding every
  // label on every call cost (about 440 ms), so they catch that regression and nothing else.
  it('opens the list for an empty query without folding the labels', () => {
    const cfg = config();
    const ms = time(() => buildOptions({ candidates, selected: [], query: '' }, cfg));
    expect(ms).toBeLessThan(60);
  });

  it('answers a keystroke from the fold cache', () => {
    const cfg = config();
    const ms = time(() => buildOptions({ candidates, selected: [], query: 'item number 49' }, cfg));
    expect(ms).toBeLessThan(120);
  });

  it('still finds the exact match that hides the create row', () => {
    const cfg = config();
    const exact = buildOptions({ candidates, selected: [], query: 'ITEM NUMBER 7' }, cfg);
    expect(exact[0]?.tag.label).toBe('Item number 7');
    expect(exact.some((o) => o.kind === 'create')).toBe(false);
    const none = buildOptions({ candidates, selected: [], query: 'Item number x' }, cfg);
    expect(none.at(-1)?.kind).toBe('create');
  });
});
