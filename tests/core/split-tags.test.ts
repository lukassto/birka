import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { LruCache, createRequestGate } from '../../src/core/cache';
import { buildIds } from '../../src/core/ids';
import { hasDelimiter, splitByDelimiters, splitWithRemainder } from '../../src/core/split';
import {
  createKeyFn,
  defaultTransform,
  detectValueType,
  graphemeLength,
  toOutput,
  toTag,
  toTags,
  uniqueId,
} from '../../src/core/tags';

describe('splitByDelimiters', () => {
  it.each([
    ['a, b;c', [',', ';'], false, ['a', 'b', 'c']],
    ['a\nb\r\nc\td', [','], true, ['a', 'b', 'c', 'd']],
    ['a\nb', [','], false, ['a\nb']],
    [' , ,a,, ', [','], false, ['a']],
    ['a, b', [], false, ['a, b']],
    ['a.b|c', ['.', '|'], false, ['a', 'b', 'c']],
  ])('splits %j', (text, delimiters, breaks, expected) => {
    expect(splitByDelimiters(text, { delimiters, breaks })).toEqual(expected);
  });

  it('never produces empty or untrimmed pieces (property)', () => {
    fc.assert(
      fc.property(fc.string(), (text) => {
        for (const piece of splitByDelimiters(text, { delimiters: [',', ';'], breaks: true })) {
          expect(piece).toBe(piece.trim());
          expect(piece).not.toBe('');
          expect(piece).not.toMatch(/[,;\n\r\t]/);
        }
      }),
    );
  });

  it('keeps the unterminated remainder', () => {
    expect(splitWithRemainder('a,b,c', [','])).toEqual({ complete: ['a', 'b'], remainder: 'c' });
    expect(splitWithRemainder('a,', [','])).toEqual({ complete: ['a'], remainder: '' });
    expect(splitWithRemainder('abc', [])).toEqual({ complete: [], remainder: 'abc' });
    expect(hasDelimiter('a,b', [','])).toBe(true);
    expect(hasDelimiter('ab', [','])).toBe(false);
  });
});

describe('tags helpers', () => {
  it('collapses whitespace in the default transform', () => {
    expect(defaultTransform('  a   b \n c ')).toBe('a b c');
  });

  it('creates unique stable ids that are never the index', () => {
    const tags = toTags(['a', 'a', 'b']);
    expect(tags.map((t) => t.id)).toEqual(['a', 'a~2', 'b']);
    expect(toTags(['a', 'a', 'b'])).toEqual(tags);
    expect(uniqueId('x', new Set(['x', 'x~2']))).toBe('x~3');
    expect(toTag({ id: 'keep', label: 'k' }).id).toBe('keep');
  });

  it('detects the value type and converts output', () => {
    expect(detectValueType(undefined, [])).toBeUndefined();
    expect(detectValueType(['a'])).toBe('string');
    expect(detectValueType([], [{ id: '1', label: 'a' }])).toBe('tag');
    const tags = [{ id: '1', label: 'A', value: 'a' }];
    expect(toOutput(tags, 'string')).toEqual(['a']);
    expect(toOutput(tags, 'tag')).toEqual(tags);
  });

  it('builds keys that ignore case and diacritics, or a custom key', () => {
    const key = createKeyFn({ ignoreDiacritics: true });
    expect(key(toTag('Café'))).toBe(key(toTag('cafe')));
    expect(createKeyFn({}, (t) => t.id)(toTag('x'))).toBe('x');
  });

  it('counts graphemes', () => {
    expect(graphemeLength('👨‍👩‍👧')).toBe(1);
    expect(graphemeLength('abc')).toBe(3);
  });
});

describe('cache, gate and ids', () => {
  it('evicts the least recently used entry and supports capacity 0', () => {
    const cache = new LruCache<number>(2);
    cache.set('a', 1);
    cache.set('b', 2);
    expect(cache.get('a')).toBe(1);
    cache.set('c', 3);
    expect(cache.get('b')).toBeUndefined();
    cache.clear();
    expect(cache.get('a')).toBeUndefined();
    const off = new LruCache<number>(0);
    off.set('a', 1);
    expect(off.get('a')).toBeUndefined();
  });

  it('only the latest request id is current', () => {
    const gate = createRequestGate();
    const first = gate.next();
    const second = gate.next();
    expect(gate.isCurrent(first)).toBe(false);
    expect(gate.isCurrent(second)).toBe(true);
    gate.invalidate();
    expect(gate.isCurrent(second)).toBe(false);
  });

  it('derives ids from one base', () => {
    const ids = buildIds('x');
    expect(ids.option(3)).toBe('x-opt-3');
    expect(ids.tag('a')).toBe('x-tag-a');
    expect(ids.tagLabel('a')).toBe('x-tag-a-label');
  });
});
