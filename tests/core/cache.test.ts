import { describe, expect, it } from 'vitest';
import { LruCache, createRequestGate } from '../../src/core/cache';

describe('LruCache', () => {
  it('stores and returns values, undefined for unknown keys', () => {
    const cache = new LruCache<number>(2);
    cache.set('a', 1);
    expect(cache.get('a')).toBe(1);
    expect(cache.get('zz')).toBeUndefined();
  });

  it('holds exactly capacity entries and evicts the oldest first', () => {
    const cache = new LruCache<number>(3);
    for (const [k, v] of [
      ['a', 1],
      ['b', 2],
      ['c', 3],
    ] as const)
      cache.set(k, v);
    expect([cache.get('a'), cache.get('b'), cache.get('c')]).toEqual([1, 2, 3]);
    cache.set('d', 4);
    expect(cache.get('a')).toBeUndefined();
    expect([cache.get('b'), cache.get('c'), cache.get('d')]).toEqual([2, 3, 4]);
  });

  it('a read makes the entry the most recent one, including falsy values', () => {
    const cache = new LruCache<number>(2);
    cache.set('a', 0);
    cache.set('b', 1);
    expect(cache.get('a')).toBe(0);
    cache.set('c', 2);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe(0);
  });

  it('a miss does not reserve space', () => {
    const cache = new LruCache<number>(2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.get('missing');
    cache.set('c', 3);
    cache.set('d', 4);
    cache.set('e', 5);
    expect(cache.get('c')).toBeUndefined();
    expect(cache.get('d')).toBe(4);
    expect(cache.get('e')).toBe(5);
  });

  it('overwriting a key replaces the value and refreshes its age', () => {
    const cache = new LruCache<number>(2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('a', 3);
    cache.set('c', 4);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe(3);
  });

  it.each([0, -1])('a capacity of %i disables caching', (capacity) => {
    const cache = new LruCache<number>(capacity);
    cache.set('a', 1);
    expect(cache.get('a')).toBeUndefined();
  });

  it('a capacity of one keeps only the latest entry', () => {
    const cache = new LruCache<number>(1);
    cache.set('a', 1);
    cache.set('b', 2);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe(2);
  });

  it('clear drops everything', () => {
    const cache = new LruCache<number>(2);
    cache.set('a', 1);
    cache.clear();
    expect(cache.get('a')).toBeUndefined();
  });
});

describe('createRequestGate', () => {
  it('issues rising ids and only the latest one is current', () => {
    const gate = createRequestGate();
    const first = gate.next();
    const second = gate.next();
    expect(second).toBeGreaterThan(first);
    expect(gate.isCurrent(first)).toBe(false);
    expect(gate.isCurrent(second)).toBe(true);
  });

  it('invalidate retires the latest id and later ids rise further', () => {
    const gate = createRequestGate();
    const first = gate.next();
    gate.invalidate();
    expect(gate.isCurrent(first)).toBe(false);
    const second = gate.next();
    expect(second).toBeGreaterThan(first + 1);
    expect(gate.isCurrent(second)).toBe(true);
  });

  it('two gates are independent', () => {
    const a = createRequestGate();
    const b = createRequestGate();
    const id = a.next();
    b.next();
    b.next();
    expect(a.isCurrent(id)).toBe(true);
  });
});
