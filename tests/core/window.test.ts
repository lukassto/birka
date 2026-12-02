import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { RowDescriptor } from '../../src/core/window';
import {
  layoutRows,
  revealOffset,
  rowAt,
  rowEnd,
  rowStart,
  rowsToRender,
  windowRange,
} from '../../src/core/window';

const rows = (count: number): RowDescriptor[] =>
  Array.from({ length: count }, (_, i) => ({ key: `r${String(i)}` }));
const uniform = (count: number, size = 10) => layoutRows(rows(count), () => size);

describe('layoutRows', () => {
  it('builds prefix sums and the total', () => {
    const layout = layoutRows(rows(3), (_, i) => [10, 30, 20][i] ?? 0);
    expect([...layout.offsets]).toEqual([0, 10, 40, 60]);
    expect(layout.total).toBe(60);
    expect(rowStart(layout, 1)).toBe(10);
    expect(rowEnd(layout, 1)).toBe(40);
  });

  it('treats negative sizes as zero and clamps indexes', () => {
    const layout = layoutRows(rows(2), () => -5);
    expect(layout.total).toBe(0);
    expect(rowStart(layout, 99)).toBe(0);
    expect(rowStart(layout, -1)).toBe(0);
  });

  it('lays out 50,000 rows in a few milliseconds', () => {
    const many = rows(50_000);
    const start = performance.now();
    const layout = layoutRows(many, (_, i) => (i % 3 === 0 ? 54 : 34));
    expect(performance.now() - start).toBeLessThan(50);
    expect(layout.count).toBe(50_000);
  });
});

describe('rowAt', () => {
  it('finds the row that contains an offset', () => {
    const layout = layoutRows(rows(4), (_, i) => [10, 30, 20, 5][i] ?? 0);
    expect(rowAt(layout, 0)).toBe(0);
    expect(rowAt(layout, 9.9)).toBe(0);
    expect(rowAt(layout, 10)).toBe(1);
    expect(rowAt(layout, 39)).toBe(1);
    expect(rowAt(layout, 40)).toBe(2);
    expect(rowAt(layout, 64)).toBe(3);
  });

  it('clamps offsets outside of the list', () => {
    const layout = uniform(5);
    expect(rowAt(layout, -100)).toBe(0);
    expect(rowAt(layout, 1e9)).toBe(4);
    expect(rowAt(uniform(0), 10)).toBe(0);
  });

  it('agrees with a linear scan for any sizes', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 80 }), { minLength: 1, maxLength: 200 }),
        fc.nat(20_000),
        (sizes, offset) => {
          const layout = layoutRows(rows(sizes.length), (_, i) => sizes[i] ?? 0);
          const at = Math.min(offset, layout.total - 1);
          let expected = 0;
          while (rowEnd(layout, expected) <= at) expected += 1;
          expect(rowAt(layout, at)).toBe(expected);
        },
      ),
    );
  });
});

describe('windowRange', () => {
  it('covers the viewport plus overscan and stays inside the list', () => {
    const layout = uniform(100);
    expect(windowRange(layout, 0, 50, 2)).toEqual({ start: 0, end: 7 });
    expect(windowRange(layout, 200, 50, 2)).toEqual({ start: 18, end: 27 });
    expect(windowRange(layout, 990, 50, 2)).toEqual({ start: 97, end: 100 });
    expect(windowRange(uniform(0), 0, 50, 2)).toEqual({ start: 0, end: 0 });
  });

  it('renders at least the row at the offset when the viewport is not measured yet', () => {
    expect(windowRange(uniform(100), 300, 0, 0)).toEqual({ start: 30, end: 31 });
  });

  it('always contains every row that intersects the viewport', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 80 }), { minLength: 1, maxLength: 200 }),
        fc.nat(10_000),
        fc.integer({ min: 1, max: 600 }),
        (sizes, scrollTop, viewport) => {
          const layout = layoutRows(rows(sizes.length), (_, i) => sizes[i] ?? 0);
          const top = Math.min(scrollTop, Math.max(0, layout.total - viewport));
          const range = windowRange(layout, top, viewport, 0);
          sizes.forEach((_, i) => {
            const visible = rowEnd(layout, i) > top && rowStart(layout, i) < top + viewport;
            if (visible) expect(i >= range.start && i < range.end).toBe(true);
          });
        },
      ),
    );
  });
});

describe('revealOffset', () => {
  const layout = uniform(100);

  it('does not move when the row is already visible', () => {
    expect(revealOffset(layout, 5, 20, 100)).toBe(20);
    expect(revealOffset(layout, 2, 20, 100)).toBe(20);
    expect(revealOffset(layout, 11, 20, 100)).toBe(20);
  });

  it('aligns a row above the viewport with its start', () => {
    expect(revealOffset(layout, 1, 25, 100)).toBe(10);
  });

  it('aligns a row below the viewport with its end', () => {
    expect(revealOffset(layout, 12, 20, 100)).toBe(30);
    expect(revealOffset(layout, 99, 0, 100)).toBe(900);
  });

  it('shows the start of a row that is taller than the viewport', () => {
    const tall = layoutRows(rows(3), () => 300);
    expect(revealOffset(tall, 1, 0, 100)).toBe(300);
  });

  it('ignores indexes outside of the list', () => {
    expect(revealOffset(layout, -1, 40, 100)).toBe(40);
    expect(revealOffset(layout, 100, 40, 100)).toBe(40);
  });

  it('makes any row fully visible', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 60 }), { minLength: 1, maxLength: 200 }),
        fc.nat(199),
        fc.nat(10_000),
        (sizes, pick, scrollTop) => {
          const layout = layoutRows(rows(sizes.length), (_, i) => sizes[i] ?? 0);
          const index = pick % sizes.length;
          const top = revealOffset(layout, index, scrollTop, 100);
          expect(rowStart(layout, index)).toBeGreaterThanOrEqual(top);
          expect(rowEnd(layout, index)).toBeLessThanOrEqual(top + 100);
        },
      ),
    );
  });
});

describe('rowsToRender', () => {
  it('lists the window in order', () => {
    expect(rowsToRender({ start: 3, end: 6 }, [], 10)).toEqual([3, 4, 5]);
  });

  it('adds a pinned row before or after the window, in document order', () => {
    expect(rowsToRender({ start: 3, end: 6 }, [0], 10)).toEqual([0, 3, 4, 5]);
    expect(rowsToRender({ start: 3, end: 6 }, [9], 10)).toEqual([3, 4, 5, 9]);
  });

  it('does not repeat a pinned row inside the window or keep one outside of the list', () => {
    expect(rowsToRender({ start: 3, end: 6 }, [4], 10)).toEqual([3, 4, 5]);
    expect(rowsToRender({ start: 3, end: 6 }, [10, -1], 10)).toEqual([3, 4, 5]);
  });
});
