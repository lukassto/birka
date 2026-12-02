'use client';

import type { CSSProperties } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as DEFAULTS from '../core/defaults';
import type { RowDescriptor } from '../core/window';
import {
  layoutRows,
  revealOffset,
  rowEnd,
  rowStart,
  rowsToRender,
  windowRange,
} from '../core/window';
import { useIsoLayoutEffect } from './useLatest';
import {
  createSizeStore,
  measureRows,
  readView,
  sameView,
  scrollTo,
  setAnchoring,
} from './virtual-measure';
import type { View } from './virtual-measure';

export interface VirtualListOptions<R extends RowDescriptor = RowDescriptor> {
  /** Every row of the list in order: options and, when grouped, headings. */
  rows: readonly R[];
  /** Row that stays rendered and is scrolled into view when it changes: the active option. */
  activeRow: number | null;
  /** The element that scrolls, for example kept in state by a callback ref. */
  scrollElement?: HTMLElement | null | undefined;
  /** The element that scrolls, as a stable function. Only called in effects. Wins over `scrollElement`. */
  getScrollElement?: (() => HTMLElement | null) | undefined;
  /** Row elements in document order, as an alternative to putting `item.ref` on each row. */
  getRowElements?: ((list: HTMLElement) => ArrayLike<Element>) | undefined;
  /** False while the list is closed: nothing is rendered or measured. */
  enabled?: boolean | undefined;
  /** Block size assumed for a row that has not been measured. */
  estimateSize?: number | undefined;
  /** Rows rendered beyond the visible area on each side. */
  overscan?: number | undefined;
  /** A change scrolls back to the start, for example a new query. */
  resetKey?: unknown;
}

export interface VirtualItem<R extends RowDescriptor = RowDescriptor> {
  index: number;
  row: R;
  /** Put it on the row element, unless `getRowElements` is used. */
  ref: (element: HTMLElement | null) => void;
  /** Empty for rows of the window. A pinned row outside of it is placed absolutely. */
  style: CSSProperties;
}

export interface VirtualList<R extends RowDescriptor = RowDescriptor> {
  /** Rows to render in this order, in normal flow inside the list element. */
  items: VirtualItem<R>[];
  /** Ref for the element that holds the rows. */
  listRef: (element: HTMLElement | null) => void;
  /** Padding that stands for the rows that are not rendered, so the scrollbar is right. */
  listStyle: CSSProperties;
  /** Block size of all rows. */
  total: number;
}

/** What the list last revealed. `pending` and `toStart` live until the layout has settled. */
interface Track {
  row: number | null;
  key: unknown;
  pending: boolean;
  toStart: boolean;
  /** Scroll offset the reveal started from, so re-measuring does not change its direction. */
  from: number;
}

const START: View = { top: 0, height: 0, margin: 0, scale: 1 };
const IN_FLOW: CSSProperties = {};

/**
 * Windowing for long lists: renders the rows around the visible area plus the active row.
 * Row sizes are measured, so rows may differ in height. Safe under StrictMode and on the server.
 */
export function useVirtualList<R extends RowDescriptor = RowDescriptor>(
  o: VirtualListOptions<R>,
): VirtualList<R> {
  const { rows, activeRow, scrollElement, getRowElements, resetKey } = o;
  const getScroller = o.getScrollElement;
  const enabled = o.enabled ?? true;
  const estimate = o.estimateSize ?? DEFAULTS.virtualRowSize;
  const overscan = o.overscan ?? DEFAULTS.virtualOverscan;
  const [view, setView] = useState<View>(START);
  const [version, setVersion] = useState(0);
  const [track, setTrack] = useState<Track>({
    row: null,
    key: resetKey,
    pending: false,
    toStart: false,
    from: 0,
  });
  const [store] = useState(createSizeStore);
  const elements = useRef(new Map<number, HTMLElement>());
  const list = useRef<HTMLElement | null>(null);

  const layout = useMemo(
    () => layoutRows(rows, (row) => store.sizeOf(row, estimate)),
    // `version` stands for the mutable size store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, store, estimate, version],
  );

  const changed = track.key !== resetKey;
  const moved = track.row !== activeRow;
  const pending = enabled && (track.pending || changed || moved);
  const reset = enabled && (changed || track.toStart);
  const current = reset ? 0 : Math.max(0, view.top - view.margin);
  // State derived from props: React renders again right away with the tracked values.
  if (enabled && (changed || moved))
    setTrack({ row: activeRow, key: resetKey, pending: true, toStart: reset, from: current });
  // A closed list forgets what it revealed, so reopening on the same row scrolls to it again.
  if (!enabled && (track.row !== null || track.pending || changed))
    setTrack({ row: null, key: resetKey, pending: false, toStart: false, from: 0 });
  const base = track.pending && !changed && !moved ? track.from : current;
  // The row to reveal is part of this very render, so `aria-activedescendant` never dangles.
  const top =
    pending && activeRow !== null ? revealOffset(layout, activeRow, base, view.height) : base;
  const range = windowRange(layout, top, view.height, overscan);
  const indexes = enabled
    ? rowsToRender(range, activeRow === null ? [] : [activeRow], layout.count)
    : [];

  useIsoLayoutEffect(() => {
    const scroller = getScroller ? getScroller() : (scrollElement ?? null);
    if (!enabled || !scroller) return;
    if (pending && (reset || activeRow !== null)) {
      const last = activeRow === layout.count - 1 && rowEnd(layout, activeRow) > base + view.height;
      // The first and the last row also show the padding of the scroll container.
      const wanted = top <= 0 ? 0 : last ? scroller.scrollHeight : top + view.margin;
      if (Math.abs(scroller.scrollTop - wanted) > 0.5) scrollTo(scroller, wanted);
    }
    const found = list.current && getRowElements ? Array.from(getRowElements(list.current)) : null;
    const rendered = found
      ? indexes.flatMap((index, at) => (found[at] ? [[index, found[at]] as const] : []))
      : indexes.flatMap((index) => {
          const element = elements.current.get(index);
          return element ? [[index, element] as const] : [];
        });
    const before = readView(scroller, list.current);
    const measured = measureRows({ rendered, rows, layout, range, store, estimate, view: before });
    if (measured.changed) {
      if (!pending && measured.shift !== 0) scrollTo(scroller, scroller.scrollTop + measured.shift);
      setVersion((v) => v + 1);
    }
    const settled = measured.shift === 0 ? before : readView(scroller, list.current);
    const still = sameView(view, settled);
    if (!measured.changed && still && track.pending)
      setTrack((t) => (t.pending ? { ...t, pending: false, toStart: false } : t));
    if (!still) setView(settled);
  });

  useEffect(() => {
    const scroller = getScroller ? getScroller() : (scrollElement ?? null);
    if (!enabled || !scroller) return undefined;
    const sync = (): void => {
      const next = readView(scroller, list.current);
      setView((prev) => (sameView(prev, next) ? prev : next));
    };
    // The hook corrects the scroll offset itself. Native scroll anchoring would correct it twice.
    const anchoring = setAnchoring(scroller, 'none');
    scroller.addEventListener('scroll', sync, { passive: true });
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(sync) : null;
    observer?.observe(scroller);
    return () => {
      setAnchoring(scroller, anchoring);
      scroller.removeEventListener('scroll', sync);
      observer?.disconnect();
    };
  }, [enabled, getScroller, scrollElement]);

  const listRef = useCallback((element: HTMLElement | null) => {
    list.current = element;
  }, []);
  const refFor = useCallback(
    (index: number) => (element: HTMLElement | null) => {
      // React detaches the previous callback before it attaches the next one.
      if (element) elements.current.set(index, element);
      else elements.current.delete(index);
    },
    [],
  );

  const items = indexes.flatMap((index): VirtualItem<R>[] => {
    const row = rows[index];
    if (!row) return [];
    const pinned = index < range.start || index >= range.end;
    const style: CSSProperties = pinned
      ? { position: 'absolute', insetInline: 0, top: rowStart(layout, index) }
      : IN_FLOW;
    return [{ index, row, ref: refFor(index), style }];
  });
  const listStyle: CSSProperties = enabled
    ? {
        position: 'relative',
        boxSizing: 'content-box',
        // The padding must apply at once. A page-wide `transition-duration` (the common
        // reduced-motion reset) would delay it by a frame, and the scroll height read in the
        // layout effect would be the one of the previous layout.
        transitionProperty: 'none',
        paddingBlockStart: rowStart(layout, range.start),
        paddingBlockEnd: layout.total - rowStart(layout, range.end),
      }
    : IN_FLOW;
  return { items, listRef, listStyle, total: layout.total };
}
