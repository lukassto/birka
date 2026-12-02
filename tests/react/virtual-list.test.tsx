import { act, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULTS } from '../../src/core/config';
import type { RowDescriptor } from '../../src/virtual';
import { useVirtualList } from '../../src/virtual';
import { mockLayout, scrollTo, unmockLayout } from '../ui/layout-mock';

const rows: RowDescriptor[] = Array.from({ length: 1000 }, (_, i) => ({
  key: `k${String(i)}`,
  kind: i % 10 === 0 ? 'heading' : 'option',
}));

interface Props {
  active?: number | null;
  enabled?: boolean;
  overscan?: number;
  estimateSize?: number;
  resetKey?: string;
  list?: readonly RowDescriptor[];
}

/** A list built from the hook alone, with `item.ref` on every row. */
function List({ active = null, enabled, overscan, estimateSize, resetKey, list = rows }: Props) {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  // Destructured: an object that holds a ref callback counts as a ref for the React lint rules.
  const { items, listRef, listStyle, total } = useVirtualList({
    rows: list,
    activeRow: active,
    scrollElement: scroller,
    enabled,
    overscan,
    estimateSize,
    resetKey,
  });
  return (
    <div ref={setScroller} data-scroller="" data-testid="scroller">
      <div ref={listRef} data-list="" data-testid="list" data-total={total} style={listStyle}>
        {items.map((item) => (
          <div
            key={item.row.key}
            ref={item.ref}
            data-row=""
            data-index={item.index}
            style={item.style}
          >
            {item.row.key}
          </div>
        ))}
      </div>
    </div>
  );
}

const indexes = () =>
  [...document.querySelectorAll<HTMLElement>('[data-row]')].map((el) => Number(el.dataset.index));
const scroller = () => screen.getByTestId('scroller');

beforeEach(() => {
  mockLayout({ rowHeight: (row) => (Number(row.dataset.index) % 10 === 0 ? 10 : 20) });
});

afterEach(() => {
  unmockLayout();
});

describe('useVirtualList', () => {
  it('uses the defaults for the first pass and renders the window', () => {
    render(<List />);
    // 100px viewport: rows 0 to 4 are visible (10 + 4 * 20 = 90px, then row 5), plus overscan.
    expect(indexes()).toEqual(Array.from({ length: 6 + DEFAULTS.virtualOverscan }, (_, i) => i));
  });

  it('keeps the padding of the list out of CSS transitions', () => {
    // A page-wide `transition-duration` (the usual reduced-motion reset) would apply the new
    // padding a frame late. The hook reads the scroll height right after it renders, and a jump
    // to the end of a list whose rows were not measured yet stopped short of the last row.
    render(<List />);
    expect(screen.getByTestId('list').style.transitionProperty).toBe('none');
  });

  it('respects overscan and the row kind when estimating unmeasured rows', () => {
    render(<List overscan={1} />);
    expect(indexes()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    // Measured: one heading of 10px and options of 20px. The rest is estimated per kind.
    expect(screen.getByTestId('list').dataset.total).toBe(String(100 * 10 + 900 * 20));
  });

  it('prefers a size hint of the row over the estimate', () => {
    const hinted = rows.map((row, i) => (i >= 500 ? { ...row, size: 40 } : row));
    render(<List list={hinted} />);
    expect(screen.getByTestId('list').dataset.total).toBe(String(50 * 10 + 450 * 20 + 500 * 40));
  });

  it('renders nothing while disabled and forgets the revealed row', () => {
    const { rerender } = render(<List enabled={false} active={500} />);
    expect(indexes()).toEqual([]);
    expect(screen.getByTestId('list').getAttribute('style')).toBeNull();
    rerender(<List enabled active={500} overscan={0} />);
    expect(indexes()).toContain(500);
    expect(scroller().scrollTop).toBeGreaterThan(0);
  });

  it('reveals the active row and keeps it rendered when the window moves on', () => {
    const { rerender } = render(<List active={300} overscan={0} />);
    const top = scroller().scrollTop;
    const row = document.querySelector<HTMLElement>('[data-index="300"]')!;
    const frame = scroller().getBoundingClientRect();
    expect(row.getBoundingClientRect().bottom).toBe(frame.top + 100);
    act(() => {
      scrollTo(scroller(), 0);
    });
    expect(indexes()).toEqual([0, 1, 2, 3, 4, 5, 300]);
    expect(document.querySelector<HTMLElement>('[data-index="300"]')!.style.position).toBe(
      'absolute',
    );
    // The same active row again does not pull the list back.
    rerender(<List active={300} overscan={0} />);
    expect(scroller().scrollTop).toBe(0);
    rerender(<List active={301} overscan={0} />);
    expect(scroller().scrollTop).toBe(top + 20);
  });

  it('does not scroll when the active row is already visible', () => {
    const { rerender } = render(<List active={1} />);
    act(() => {
      scrollTo(scroller(), 15);
    });
    rerender(<List active={3} />);
    expect(scroller().scrollTop).toBe(15);
  });

  it('scrolls to the start on a new reset key', () => {
    const { rerender } = render(<List resetKey="a" />);
    act(() => {
      scrollTo(scroller(), 5000);
    });
    expect(indexes()[0]).toBeGreaterThan(100);
    rerender(<List resetKey="b" />);
    expect(scroller().scrollTop).toBe(0);
    expect(indexes()[0]).toBe(0);
  });

  it('follows a list that gets shorter', () => {
    const { rerender } = render(<List active={900} />);
    rerender(<List active={null} list={rows.slice(0, 3)} />);
    expect(indexes()).toEqual([0, 1, 2]);
  });

  it('removes its listeners and restores scroll anchoring on unmount', () => {
    const { unmount } = render(<List />);
    const element = scroller();
    expect(element.style.overflowAnchor).toBe('none');
    unmount();
    expect(element.style.overflowAnchor).toBe('');
  });
});
