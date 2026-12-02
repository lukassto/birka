import { describe, expect, it } from 'vitest';
import { buildOptions } from '../../src/core/options';
import type { OptionsConfig } from '../../src/core/options';
import { runPipeline } from '../../src/core/pipeline';
import type { PipelineConfig } from '../../src/core/pipeline';
import { createKeyFn, defaultTransform, toTags } from '../../src/core/tags';

const getKey = createKeyFn({});
const pipeline = (over: Partial<PipelineConfig> = {}): PipelineConfig => ({
  transform: defaultTransform,
  getKey,
  minLength: 1,
  maxLength: undefined,
  allowDuplicates: false,
  maxTags: Infinity,
  validate: undefined,
  created: true,
  lookup: undefined,
  ...over,
});

describe('runPipeline', () => {
  it('drops empty pieces and applies a transform returning a tag', () => {
    const out = runPipeline(
      ['  ', 'a'],
      [],
      pipeline({ transform: (r) => ({ id: '', label: r.toUpperCase() }) }),
    );
    expect(out.added.map((t) => t.label)).toEqual(['A']);
    expect(out.rejected.map((r) => r.reason)).toEqual(['empty']);
  });

  it('marks created tags and keeps the first casing on duplicates', () => {
    const out = runPipeline(['react', 'React', 'cafe', 'Café'], toTags(['React']), pipeline());
    expect(out.added.map((t) => t.label)).toEqual(['cafe']);
    expect(out.added[0]?.created).toBe(true);
    expect(out.rejected.filter((r) => r.reason === 'duplicate')).toHaveLength(3);
  });

  it('allowDuplicates adds repeats with unique ids', () => {
    const out = runPipeline(['a', 'a'], [], pipeline({ allowDuplicates: true }));
    expect(new Set(out.added.map((t) => t.id)).size).toBe(2);
  });

  it('enforces maxTags in bulk: 3 slots, 5 pieces', () => {
    const out = runPipeline(['1', '2', '3', '4', '5'], [], pipeline({ maxTags: 3 }));
    expect(out.added).toHaveLength(3);
    expect(out.rejected.map((r) => r.reason)).toEqual(['max', 'max']);
  });

  it('counts graphemes for length limits', () => {
    const family = '👨‍👩‍👧';
    expect(runPipeline([family], [], pipeline({ maxLength: 1 })).added).toHaveLength(1);
    expect(runPipeline(['ab'], [], pipeline({ maxLength: 1 })).rejected[0]?.reason).toBe('length');
    expect(runPipeline(['a'], [], pipeline({ minLength: 2 })).rejected[0]?.message?.key).toBe(
      'tooShort',
    );
  });

  it('rejects with the validator message and continues with other pieces', () => {
    const validate = (t: { label: string }) => (t.label === 'bad' ? 'nope' : (true as const));
    const out = runPipeline(['bad', 'good'], [], pipeline({ validate }));
    expect(out.rejected[0]).toMatchObject({
      reason: 'invalid',
      message: { params: { reason: 'nope' } },
    });
    expect(out.added.map((t) => t.label)).toEqual(['good']);
  });

  it('accepts tag objects without running the transform', () => {
    const out = runPipeline([{ id: 'x', label: ' Keep ' }], [], pipeline());
    expect(out.added[0]?.label).toBe(' Keep ');
  });
});

describe('buildOptions', () => {
  const cfg = (over: Partial<OptionsConfig> = {}): OptionsConfig => ({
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
  const candidates = toTags(['React', 'Redux', 'Vue']);

  it('filters, hides selected and appends a create option', () => {
    const out = buildOptions({ candidates, selected: toTags(['React']), query: 're' }, cfg());
    expect(out.map((o) => [o.kind, o.tag.label])).toEqual([
      ['suggestion', 'Redux'],
      ['create', 're'],
    ]);
  });

  it('suppresses create on an exact match and respects never/always', () => {
    const exact = { candidates, selected: [], query: 'react' };
    expect(buildOptions(exact, cfg()).some((o) => o.kind === 'create')).toBe(false);
    expect(buildOptions(exact, cfg({ showCreateOption: 'always' })).at(-1)?.kind).toBe('create');
    expect(buildOptions({ ...exact, query: 'zzz' }, cfg({ showCreateOption: 'never' }))).toEqual(
      [],
    );
    expect(buildOptions({ ...exact, query: 'zzz' }, cfg({ allowCreate: false }))).toEqual([]);
  });

  it('shows or hides everything for an empty query and limits the list', () => {
    expect(buildOptions({ candidates, selected: [], query: '' }, cfg())).toHaveLength(3);
    expect(
      buildOptions({ candidates, selected: [], query: '' }, cfg({ emptyQuery: 'show-none' })),
    ).toEqual([]);
    expect(
      buildOptions({ candidates, selected: [], query: '' }, cfg({ maxSuggestions: 2 })),
    ).toHaveLength(2);
  });

  it('keeps selected items marked when hideSelected is false and trusts async results', () => {
    const kept = buildOptions(
      { candidates, selected: toTags(['React']), query: 're' },
      cfg({ hideSelected: false }),
    );
    expect(kept.find((o) => o.tag.label === 'React')?.selected).toBe(true);
    const trusted = buildOptions(
      { candidates, selected: [], query: 'zz' },
      cfg({ filter: false, allowCreate: false }),
    );
    expect(trusted).toHaveLength(3);
  });
});
