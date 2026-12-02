import type { RowDescriptor, WindowLayout, WindowRange } from '../core/window';
import { rowStart } from '../core/window';

/** Mirror of the scroll container, in its own unscaled pixels. */
export interface View {
  /** Scroll offset of the container. */
  top: number;
  /** Visible block size of the container. */
  height: number;
  /** Distance from the start of the scrolled content to the list. */
  margin: number;
  /** Factor of a scale transform on an ancestor, 1 without one. */
  scale: number;
}

/** Differences below this many pixels are layout noise. */
const EPSILON = 0.01;
/** Scale factors this close to 1 are rounding of `offsetHeight`, not a transform. */
const SCALE_NOISE = 0.01;

export interface SizeStore {
  sizeOf: (row: RowDescriptor, estimate: number) => number;
  set: (row: RowDescriptor, size: number) => void;
  has: (row: RowDescriptor) => boolean;
}

/** Remembers measured sizes per row key. The first size of a kind is the estimate for its kind. */
export function createSizeStore(): SizeStore {
  const measured = new Map<string, number>();
  const learned = new Map<string, number>();
  return {
    sizeOf: (row, estimate) =>
      measured.get(row.key) ?? row.size ?? learned.get(row.kind ?? '') ?? estimate,
    set: (row, size) => {
      measured.set(row.key, size);
      if (!learned.has(row.kind ?? '')) learned.set(row.kind ?? '', size);
    },
    has: (row) => measured.has(row.key),
  };
}

export function sameView(a: View, b: View): boolean {
  return (
    Math.abs(a.top - b.top) < EPSILON &&
    Math.abs(a.height - b.height) < EPSILON &&
    Math.abs(a.margin - b.margin) < EPSILON &&
    Math.abs(a.scale - b.scale) < EPSILON
  );
}

/** Reads scroll offset, visible size and the position of the list inside the scroll container. */
export function readView(scroller: HTMLElement, list: HTMLElement | null): View {
  const top = scroller.scrollTop;
  const height = scroller.clientHeight;
  const outer = scroller.getBoundingClientRect();
  const ratio = scroller.offsetHeight > 0 ? outer.height / scroller.offsetHeight : 1;
  const scale = Math.abs(ratio - 1) < SCALE_NOISE || ratio <= 0 ? 1 : ratio;
  if (!list) return { top, height, margin: 0, scale };
  const inner = list.getBoundingClientRect();
  const margin = (inner.top - outer.top) / scale - scroller.clientTop + top;
  return { top, height, margin: Math.max(0, margin), scale };
}

export interface Measured {
  changed: boolean;
  /** Growth of rows above the visible area. Scrolling by it keeps the visible rows in place. */
  shift: number;
}

export interface MeasureInput {
  /** Rendered rows in document order: `[row index, element]`. */
  rendered: readonly (readonly [number, Element])[];
  rows: readonly RowDescriptor[];
  layout: WindowLayout;
  range: WindowRange;
  store: SizeStore;
  estimate: number;
  view: View;
}

/**
 * Measures the rendered rows and stores sizes that differ from what the layout assumed.
 * Inside the window a row reaches to the start of the next row, so gaps, borders and padding
 * of group wrappers count as part of the row before them and the offsets stay exact.
 */
export function measureRows(m: MeasureInput): Measured {
  const { rendered, rows, layout, range, store, estimate, view } = m;
  const boxes = rendered.map(([index, element]) => ({
    index,
    box: element.getBoundingClientRect(),
  }));
  const inWindow = (index: number): boolean => index >= range.start && index < range.end;
  let changed = false;
  let shift = 0;
  boxes.forEach(({ index, box }, at) => {
    const row = rows[index];
    const next = boxes[at + 1];
    const flows = next?.index === index + 1 && inWindow(index) && inWindow(next.index);
    const size = (flows ? next.box.top - box.top : box.height) / view.scale;
    // Zero means not laid out (hidden popup, or no layout engine at all).
    if (!row || box.height <= 0 || size <= 0) return;
    const assumed = store.sizeOf(row, estimate);
    if (store.has(row) && Math.abs(assumed - size) < EPSILON) return;
    store.set(row, size);
    if (Math.abs(assumed - size) < EPSILON) return;
    changed = true;
    if (rowStart(layout, index) + view.margin < view.top) shift += size - assumed;
  });
  return { changed, shift };
}

/** Sets the scroll offset. DOM writes live here, outside of the hook body. */
export function scrollTo(scroller: HTMLElement, top: number): void {
  scroller.scrollTop = top;
}

/** Sets `overflow-anchor` and returns the previous inline value, to restore it later. */
export function setAnchoring(scroller: HTMLElement, value: string): string {
  const previous = scroller.style.overflowAnchor;
  scroller.style.overflowAnchor = value;
  return previous;
}
