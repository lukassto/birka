/** One row of a windowed list. Options and group headings are both rows. */
export interface RowDescriptor {
  /** Stable key. A measured size is remembered under it. */
  key: string;
  /** Rows of one kind share a learned size estimate, for example `option` and `heading`. */
  kind?: string | undefined;
  /** Estimated block size in pixels until the row has been measured. */
  size?: number | undefined;
}

/** Start offset of every row plus the total size at index `count`. */
export interface WindowLayout {
  offsets: Float64Array;
  count: number;
  total: number;
}

export interface WindowRange {
  /** First rendered row. */
  start: number;
  /** One past the last rendered row. */
  end: number;
}

/** Prefix sums of the row sizes. Linear, a few hundred microseconds for 50,000 rows. */
export function layoutRows(
  rows: readonly RowDescriptor[],
  sizeOf: (row: RowDescriptor, index: number) => number,
): WindowLayout {
  const offsets = new Float64Array(rows.length + 1);
  let total = 0;
  rows.forEach((row, index) => {
    offsets[index] = total;
    total += Math.max(0, sizeOf(row, index));
  });
  offsets[rows.length] = total;
  return { offsets, count: rows.length, total };
}

export const rowStart = (layout: WindowLayout, index: number): number =>
  layout.offsets[Math.min(Math.max(index, 0), layout.count)] ?? 0;

export const rowEnd = (layout: WindowLayout, index: number): number => rowStart(layout, index + 1);

/** Index of the row that contains `offset` (binary search). Clamped to the list. */
export function rowAt(layout: WindowLayout, offset: number): number {
  let low = 0;
  let high = layout.count - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (rowStart(layout, mid) <= offset) low = mid;
    else high = mid - 1;
  }
  return Math.max(low, 0);
}

/** Rows that intersect the viewport, widened by `overscan` rows on both sides. */
export function windowRange(
  layout: WindowLayout,
  scrollTop: number,
  viewport: number,
  overscan: number,
): WindowRange {
  if (layout.count === 0) return { start: 0, end: 0 };
  const first = rowAt(layout, scrollTop);
  const last = rowAt(layout, Math.max(scrollTop, scrollTop + viewport - 1));
  return {
    start: Math.max(0, first - overscan),
    end: Math.min(layout.count, last + 1 + overscan),
  };
}

/**
 * Scroll offset that makes a row fully visible with the smallest movement ("nearest").
 * Returns the current offset when the row is already visible, so nothing jumps.
 */
export function revealOffset(
  layout: WindowLayout,
  index: number,
  scrollTop: number,
  viewport: number,
): number {
  if (index < 0 || index >= layout.count) return scrollTop;
  const start = rowStart(layout, index);
  const end = rowEnd(layout, index);
  if (start < scrollTop || end - start > viewport) return start;
  if (end > scrollTop + viewport) return end - viewport;
  return scrollTop;
}

/** Rows to render: the window, plus pinned rows (the active option) outside of it, in order. */
export function rowsToRender(
  range: WindowRange,
  pinned: readonly number[],
  count: number,
): number[] {
  const out: number[] = [];
  const extra = pinned.filter((i) => i >= 0 && i < count && (i < range.start || i >= range.end));
  for (const i of extra) if (i < range.start) out.push(i);
  for (let i = range.start; i < range.end; i += 1) out.push(i);
  for (const i of extra) if (i >= range.end) out.push(i);
  return out;
}
