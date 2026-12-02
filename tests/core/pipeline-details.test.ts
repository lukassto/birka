import { describe, expect, it, vi } from 'vitest';
import { buildOptions } from '../../src/core/options';
import type { OptionsConfig } from '../../src/core/options';
import { runPipeline } from '../../src/core/pipeline';
import type { PipelineConfig } from '../../src/core/pipeline';
import { createKeyFn, defaultTransform, toTags } from '../../src/core/tags';
import type { Tag } from '../../src/core/types';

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

describe('runPipeline rejections', () => {
  it('reports the message and parameters of each reason', () => {
    const existing = toTags(['a']);
    const short = runPipeline(['x'], [], pipeline({ minLength: 2 }));
    expect(short.rejected[0]).toEqual({
      raw: 'x',
      reason: 'length',
      message: { key: 'tooShort', params: { min: 2 } },
      tag: null,
      existing: null,
    });
    const long = runPipeline(['abcd'], [], pipeline({ maxLength: 3 }));
    expect(long.rejected[0]?.message).toEqual({ key: 'tooLong', params: { max: 3 } });
    const dupe = runPipeline(['A'], existing, pipeline());
    expect(dupe.rejected[0]).toEqual({
      raw: 'A',
      reason: 'duplicate',
      message: { key: 'duplicate', params: { label: 'A' } },
      tag: { id: 'A', label: 'A' },
      existing: existing[0],
    });
    const full = runPipeline(['b'], existing, pipeline({ maxTags: 1 }));
    expect(full.rejected[0]?.message).toEqual({ key: 'maxReached', params: { max: 1 } });
    const bad = runPipeline(['b'], [], pipeline({ validate: () => 'no' }));
    expect(bad.rejected[0]).toEqual({
      raw: 'b',
      reason: 'invalid',
      message: { key: 'invalid', params: { reason: 'no' } },
      tag: { id: 'b', label: 'b' },
      existing: null,
    });
    const empty = runPipeline(['  '], [], pipeline());
    expect(empty.rejected[0]).toEqual({
      raw: '  ',
      reason: 'empty',
      message: null,
      tag: null,
      existing: null,
    });
  });

  it('accepts a label exactly at minLength and maxLength and rejects one beyond', () => {
    const cfg = pipeline({ minLength: 2, maxLength: 3 });
    expect(runPipeline(['ab', 'abc'], [], cfg).added).toHaveLength(2);
    expect(runPipeline(['a', 'abcd'], [], cfg).rejected.map((r) => r.reason)).toEqual([
      'length',
      'length',
    ]);
  });

  it('checks in the fixed order: empty, length, duplicate, max, validate', () => {
    const existing = toTags(['a']);
    const validate = vi.fn(() => 'never');
    const cfg = pipeline({ minLength: 2, maxTags: 1, validate });
    expect(runPipeline(['a'], existing, cfg).rejected[0]?.reason).toBe('length');
    expect(
      runPipeline(['aa'], existing, pipeline({ maxTags: 1, validate })).rejected[0]?.reason,
    ).toBe('max');
    expect(
      runPipeline(['A'], existing, pipeline({ maxTags: 1, validate })).rejected[0]?.reason,
    ).toBe('duplicate');
    expect(validate).not.toHaveBeenCalled();
  });

  it('rejects only the pieces beyond maxTags, counting reserved tags', () => {
    const reserved = toTags(['r']);
    const out = runPipeline(['a', 'b', 'c'], toTags(['x']), pipeline({ maxTags: 3, reserved }));
    expect(out.added.map((t) => t.label)).toEqual(['a']);
    expect(out.rejected.map((r) => r.reason)).toEqual(['max', 'max']);
  });

  it('treats reserved tags as duplicates', () => {
    const out = runPipeline(['R'], [], pipeline({ reserved: toTags(['r']) }));
    expect(out.rejected[0]?.reason).toBe('duplicate');
  });

  it('detects duplicates inside one batch and reports the first as existing', () => {
    const out = runPipeline(['a', 'A'], [], pipeline());
    expect(out.added.map((t) => t.label)).toEqual(['a']);
    expect(out.rejected[0]?.existing?.label).toBe('a');
  });
});

describe('runPipeline tags', () => {
  it('makes ids unique against existing tags, whatever their key', () => {
    const existing: Tag[] = [{ id: 'a', label: 'Other' }];
    const out = runPipeline(['a', 'a'], existing, pipeline({ allowDuplicates: true }));
    expect(out.added.map((t) => t.id)).toEqual(['a~2', 'a~3']);
  });

  it('keeps a tag object id and makes it unique when taken', () => {
    const out = runPipeline(
      [
        { id: 'k', label: 'one' },
        { id: 'k', label: 'two' },
      ],
      [],
      pipeline(),
    );
    expect(out.added.map((t) => t.id)).toEqual(['k', 'k~2']);
  });

  it('marks created only when asked to and not for looked up tags', () => {
    expect(runPipeline(['a'], [], pipeline({ created: false })).added[0]).toEqual({
      id: 'a',
      label: 'a',
    });
    expect(runPipeline(['a'], [], pipeline()).added[0]).toEqual({
      id: 'a',
      label: 'a',
      created: true,
    });
  });

  it('with lookup, resolves strings to the known tag and rejects unknown ones', () => {
    const known: Tag = { id: 'k1', label: 'React', value: 'react' };
    const lookup = (c: Tag) => (c.label.toLowerCase() === 'react' ? known : undefined);
    const ok = runPipeline(['react'], [], pipeline({ lookup }));
    expect(ok.added).toEqual([known]);
    const no = runPipeline(['vue'], [], pipeline({ lookup }));
    expect(no.rejected[0]).toEqual({
      raw: 'vue',
      reason: 'not-allowed',
      message: { key: 'notAllowed', params: { label: 'vue' } },
      tag: null,
      existing: null,
    });
  });

  it('with lookup, uses the key of the known tag for duplicates', () => {
    const known: Tag = { id: 'k1', label: 'React', value: 'react-id' };
    const lookup = () => known;
    const out = runPipeline(['anything'], [known], pipeline({ lookup }));
    expect(out.rejected[0]?.reason).toBe('duplicate');
  });

  it('with lookup, lets tag objects through without a lookup and reports their label as raw', () => {
    const lookup = vi.fn(() => undefined);
    const out = runPipeline([{ id: 'o', label: 'Obj' }], [], pipeline({ lookup }));
    expect(out.added.map((t) => t.id)).toEqual(['o']);
    expect(lookup).not.toHaveBeenCalled();
    const bad = runPipeline([{ id: 'o', label: ' ' }], [], pipeline());
    expect(bad.rejected[0]?.raw).toBe(' ');
  });

  it('runs the transform for strings only', () => {
    const transform = vi.fn((raw: string) => raw.toUpperCase());
    const out = runPipeline(['a', { id: 'o', label: 'b' }], [], pipeline({ transform }));
    expect(transform).toHaveBeenCalledTimes(1);
    expect(out.added.map((t) => t.label)).toEqual(['A', 'b']);
  });

  it('measures the length of the transformed label', () => {
    const out = runPipeline(
      ['abcdef'],
      [],
      pipeline({ transform: (r) => r.slice(0, 2), maxLength: 2 }),
    );
    expect(out.added[0]?.label).toBe('ab');
  });
});

describe('runPipeline validation', () => {
  it('passes the candidate, the tags accepted so far and an open signal', () => {
    const calls: { label: string; tags: string[]; aborted: boolean }[] = [];
    const validate: PipelineConfig['validate'] = (tag, ctx) => {
      calls.push({
        label: tag.label,
        tags: ctx.tags.map((t) => t.label),
        aborted: ctx.signal.aborted,
      });
      return true;
    };
    runPipeline(['b', 'c'], toTags(['a']), pipeline({ validate }));
    expect(calls).toEqual([
      { label: 'b', tags: ['a'], aborted: false },
      { label: 'c', tags: ['a', 'b'], aborted: false },
    ]);
  });

  it('does not validate rejected pieces', () => {
    const validate = vi.fn(() => true as const);
    runPipeline(['', 'a'], toTags(['a']), pipeline({ validate }));
    expect(validate).not.toHaveBeenCalled();
  });

  it('starts a pending run, registers its tag for later pieces and counts it against maxTags', () => {
    const run = { promise: new Promise<true>(() => undefined), abort: () => undefined };
    const out = runPipeline(
      ['a', 'A', 'b'],
      [],
      pipeline({ validate: () => ({ pending: run }), maxTags: 1 }),
    );
    expect(out.added).toEqual([]);
    expect(out.pending).toEqual([{ tag: { id: 'a', label: 'a', created: true }, raw: 'a', run }]);
    expect(out.rejected.map((r) => r.reason)).toEqual(['duplicate', 'max']);
  });

  it('gives a pending tag a unique id', () => {
    const run = { promise: new Promise<true>(() => undefined), abort: () => undefined };
    const out = runPipeline(
      ['a', 'a'],
      [],
      pipeline({ validate: () => ({ pending: run }), allowDuplicates: true }),
    );
    expect(out.pending.map((p) => p.tag.id)).toEqual(['a', 'a~2']);
  });

  it('warns about a returned promise and rejects the tag instead of adding it unchecked', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const out = runPipeline(
      ['a'],
      [],
      pipeline({ validate: () => Promise.resolve(true as const) }),
    );
    expect(out.added).toEqual([]);
    expect(out.rejected).toMatchObject([
      { raw: 'a', reason: 'invalid', message: { key: 'notValidated', params: { label: 'a' } } },
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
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

  it('trims the query for matching and for the create option', () => {
    const out = buildOptions({ candidates, selected: [], query: '  zz  ' }, cfg());
    expect(out).toEqual([
      {
        key: 'create',
        kind: 'create',
        tag: { id: 'zz', label: 'zz', created: true },
        match: null,
        selected: false,
      },
    ]);
  });

  it('keys suggestions by tag id and carries their match', () => {
    const [first] = buildOptions({ candidates, selected: [], query: 'vue' }, cfg());
    expect(first).toMatchObject({ key: 's:Vue', kind: 'suggestion', selected: false });
    expect(first?.match?.ranges).toEqual([[0, 3]]);
  });

  it('keeps every candidate with filter off and matches only for highlighting', () => {
    const out = buildOptions(
      { candidates, selected: [], query: 'ed' },
      cfg({ filter: false, allowCreate: false }),
    );
    expect(out.map((o) => [o.tag.label, o.match?.ranges ?? null])).toEqual([
      ['React', null],
      ['Redux', [[1, 3]]],
      ['Vue', null],
    ]);
  });

  it('marks selected candidates with filter off', () => {
    const out = buildOptions(
      { candidates, selected: toTags(['Vue']), query: 'x' },
      cfg({ filter: false, allowCreate: false, hideSelected: false }),
    );
    expect(out.map((o) => o.selected)).toEqual([false, false, true]);
  });

  it('does not offer to create a tag that is already selected, unless always', () => {
    const input = { candidates, selected: toTags(['Zed']), query: 'zed' };
    const shown = cfg({ hideSelected: false });
    expect(buildOptions(input, shown).some((o) => o.kind === 'create')).toBe(false);
    expect(
      buildOptions(input, { ...shown, showCreateOption: 'always' }).some(
        (o) => o.kind === 'create',
      ),
    ).toBe(true);
  });

  it('compares selection and the create option by key, not by label case', () => {
    const input = { candidates, selected: toTags(['REACT']), query: 'react' };
    const out = buildOptions(input, cfg({ hideSelected: false }));
    expect(out.find((o) => o.tag.label === 'React')?.selected).toBe(true);
    expect(out.some((o) => o.kind === 'create')).toBe(false);
  });

  it('caps fuzzy candidates with fuzzyMaxCandidates', () => {
    const many = toTags(['xa', 'ya', 'za']);
    const out = buildOptions(
      { candidates: many, selected: [], query: 'a' },
      cfg({ strategy: 'fuzzy', fuzzyMaxCandidates: 2, allowCreate: false }),
    );
    expect(out.map((o) => o.tag.label)).toEqual(['xa', 'ya']);
  });
});
