import { describe, expect, it } from 'vitest';
import { arrangeGroups, groupOptions } from '../../src/core/groups';
import type { OptionsConfig } from '../../src/core/options';
import { buildOptions } from '../../src/core/options';
import { toRows, toSections } from '../../src/core/rows';
import { createKeyFn } from '../../src/core/tags';
import type { Option, Tag } from '../../src/core/types';

const tag = (label: string, group?: string): Tag => ({
  id: label,
  label,
  ...(group === undefined ? {} : { group }),
});

const CANDIDATES: Tag[] = [
  tag('Apple', 'fruit'),
  tag('Apricot', 'fruit'),
  tag('Avocado', 'fruit'),
  tag('Artichoke', 'veg'),
  tag('Asparagus', 'veg'),
  tag('Almond', 'nut'),
  tag('Anything'),
];

const cfg = (over: Partial<OptionsConfig> = {}): OptionsConfig => ({
  maxSuggestions: 50,
  getKey: createKeyFn({}),
  allowCreate: false,
  showCreateOption: 'auto',
  hideSelected: true,
  allowDuplicates: false,
  emptyQuery: 'show-all',
  filter: true,
  arrange: arrangeGroups,
  ...over,
});

const build = (query: string, over: Partial<OptionsConfig> = {}, selected: Tag[] = []) =>
  buildOptions({ candidates: CANDIDATES, selected, query }, cfg(over));
const labels = (options: readonly Option[]) => options.map((o) => o.tag.label);
const shape = (options: readonly Option[]) =>
  toRows(options).map((r) => (r.kind === 'heading' ? `# ${r.group.label}` : r.option.tag.label));

describe('grouping in buildOptions', () => {
  it('lists ungrouped options first, then groups in source order with a heading each', () => {
    expect(shape(build(''))).toEqual([
      'Anything',
      '# fruit',
      'Apple',
      'Apricot',
      'Avocado',
      '# veg',
      'Artichoke',
      'Asparagus',
      '# nut',
      'Almond',
    ]);
  });

  it('puts declared groups first in the declared order and uses their labels', () => {
    const out = build('', { groups: [{ id: 'nut', label: 'Nuts' }, 'veg'] });
    expect(shape(out).filter((s) => s.startsWith('#'))).toEqual(['# Nuts', '# veg', '# fruit']);
  });

  it('keeps the group order stable while ranking changes inside the groups', () => {
    // "ap" ranks Apple and Apricot, "as" only Asparagus: the surviving groups keep their order.
    expect(shape(build('ap'))).toEqual(['# fruit', 'Apple', 'Apricot']);
    expect(shape(build('a', { strategy: 'prefix' })).filter((s) => s.startsWith('#'))).toEqual([
      '# fruit',
      '# veg',
      '# nut',
    ]);
    // An exact match in a later group does not pull that group to the top.
    const out = build('almond', { strategy: 'fuzzy' });
    expect(out[0]?.group?.id).toBe('nut');
    const mixed = buildOptions(
      {
        candidates: [tag('Pear tree', 'a'), tag('Pear', 'b'), tag('Pearl', 'a')],
        selected: [],
        query: 'pear',
      },
      cfg(),
    );
    expect(shape(mixed)).toEqual(['# a', 'Pear tree', 'Pearl', '# b', 'Pear']);
  });

  it('ranks inside a group: the better match comes first', () => {
    const out = buildOptions(
      {
        candidates: [tag('Green apple', 'fruit'), tag('Apple', 'fruit')],
        selected: [],
        query: 'apple',
      },
      cfg(),
    );
    expect(labels(out)).toEqual(['Apple', 'Green apple']);
  });

  it('getGroup overrides tag.group and drops empty groups', () => {
    const out = build('a', { getGroup: (t) => (t.label.length > 6 ? 'long' : undefined) });
    expect(shape(out)).toEqual([
      'Apple',
      'Almond',
      '# long',
      'Apricot',
      'Avocado',
      'Artichoke',
      'Asparagus',
      'Anything',
    ]);
  });

  it('applies maxPerGroup per group, never to ungrouped options, and reports count and total', () => {
    const out = build('', { maxPerGroup: 2 });
    expect(shape(out)).toEqual([
      'Anything',
      '# fruit',
      'Apple',
      'Apricot',
      '# veg',
      'Artichoke',
      'Asparagus',
      '# nut',
      'Almond',
    ]);
    const fruit = out.find((o) => o.group?.id === 'fruit')?.group;
    expect(fruit).toEqual({ id: 'fruit', label: 'fruit', count: 2, total: 3 });
    // One object per group, so a renderer can compare by identity.
    expect(out.filter((o) => o.group === fruit)).toHaveLength(2);
  });

  it('shares maxSuggestions fairly, so a long first group does not hide later groups', () => {
    const out = build('', { maxSuggestions: 5 });
    expect(shape(out)).toEqual([
      'Anything',
      '# fruit',
      'Apple',
      'Apricot',
      '# veg',
      'Artichoke',
      '# nut',
      'Almond',
    ]);
    expect(out).toHaveLength(5);
    expect(build('', { maxSuggestions: 2 }).map((o) => o.group?.id)).toEqual([undefined, 'fruit']);
    expect(build('', { maxSuggestions: 0 })).toEqual([]);
  });

  it('counts only visible candidates: selected ones are hidden before grouping', () => {
    const out = build('', {}, [tag('Apple', 'fruit')]);
    expect(out.find((o) => o.group?.id === 'fruit')?.group?.total).toBe(2);
  });

  it('keeps the create row last and outside of every group', () => {
    const out = build('ap', { allowCreate: true });
    expect(out.at(-1)).toMatchObject({ kind: 'create' });
    expect(out.at(-1)?.group).toBeUndefined();
    expect(shape(out)).toEqual(['# fruit', 'Apple', 'Apricot', 'ap']);
  });

  it('is a plain slice without groups, exactly as before', () => {
    const plain = ['a1', 'a2', 'a3'].map((l) => tag(l));
    const out = buildOptions(
      { candidates: plain, selected: [], query: 'a' },
      cfg({ maxSuggestions: 2 }),
    );
    expect(labels(out)).toEqual(['a1', 'a2']);
    expect(out.every((o) => o.group === undefined)).toBe(true);
    expect(toRows(out).every((r) => r.kind === 'option')).toBe(true);
  });
});

describe('without an arrange function', () => {
  it('lists grouped tags flat and cuts the list at maxSuggestions', () => {
    const out = build('', { arrange: undefined, maxSuggestions: 3, groups: ['veg'] });
    expect(labels(out)).toEqual(['Apple', 'Apricot', 'Avocado']);
    expect(out.every((o) => o.group === undefined)).toBe(true);
  });
});

describe('groupOptions', () => {
  it('handles an Infinity limit and an empty list', () => {
    const none = groupOptions([], [], {
      getGroup: (t) => t.group,
      groups: [],
      maxPerGroup: Infinity,
      maxSuggestions: Infinity,
    });
    expect(none).toEqual([]);
  });
});

describe('rows and sections', () => {
  const options = build('', { maxPerGroup: 2 });
  const rows = toRows(options);

  it('gives option rows their index in the option list, so the keyboard skips headings', () => {
    const indexes = rows.flatMap((r) => (r.kind === 'option' ? [r.index] : []));
    expect(indexes).toEqual(options.map((_, i) => i));
    expect(rows.filter((r) => r.kind === 'heading')).toHaveLength(3);
    expect(new Set(rows.map((r) => r.key)).size).toBe(rows.length);
  });

  it('splits all rows into one section per group with its heading', () => {
    const sections = toSections(rows);
    expect(sections.map((s) => [s.group?.id ?? null, s.heading, s.options.length])).toEqual([
      [null, false, 1],
      ['fruit', true, 2],
      ['veg', true, 2],
      ['nut', true, 1],
    ]);
  });

  it('keeps the group on a window that starts inside a group, without its heading', () => {
    // rows: Anything, #fruit, Apple, Apricot, #veg, ...
    const sections = toSections(rows.slice(3, 6));
    expect(
      sections.map((s) => [s.group?.id, s.heading, s.options.map((o) => o.option.tag.label)]),
    ).toEqual([
      ['fruit', false, ['Apricot']],
      ['veg', true, ['Artichoke']],
    ]);
  });

  it('gives a repeated group (pinned row outside the window) its own section key', () => {
    const picked = [rows[2]!, rows[5]!, rows[3]!];
    const keys = toSections(picked).map((s) => s.key);
    expect(new Set(keys).size).toBe(3);
  });
});
