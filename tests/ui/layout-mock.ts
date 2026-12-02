import { vi } from 'vitest';

/**
 * jsdom has no layout engine. This gives the popup, the list and its rows a simple block layout,
 * so windowing and positioning code can be driven in component tests: rows stack below the
 * padding of the list, absolutely placed rows sit at their `top`, the popup is a scroll box.
 */
export interface LayoutMock {
  /** Visible block size of the popup. */
  viewport: number;
  /** Position of the field on the page. */
  field: { left: number; top: number; width: number; height: number };
  /** Size of the browser viewport. */
  page: { width: number; height: number };
  /** Natural block size of the popup, for positioning. */
  popupHeight: number;
  rowHeight: (row: HTMLElement) => number;
  /** Where the popup was put by inline styles, read back like a browser would. */
  origin: { left: number; top: number };
}

const ROWS = '[role="option"], [data-ti-group-heading], [data-row]';
const px = (value: string): number => Number.parseFloat(value) || 0;
const rect = (left: number, top: number, width: number, height: number): DOMRect => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
  x: left,
  y: top,
  toJSON: () => ({}),
});

export function mockLayout(over: Partial<LayoutMock> = {}): LayoutMock {
  const m: LayoutMock = {
    viewport: 100,
    field: { left: 50, top: 40, width: 300, height: 30 },
    page: { width: 800, height: 600 },
    popupHeight: 100,
    rowHeight: (row) =>
      row.matches('[data-ti-group-heading]')
        ? 12
        : row.querySelector('[data-ti-description]')
          ? 30
          : 20,
    origin: { left: 0, top: 0 },
    ...over,
  };
  const scrollerOf = (el: Element): HTMLElement | null =>
    el.closest<HTMLElement>('[data-ti-popup], [data-scroller]');
  const isScroller = (el: Element): boolean => el.matches('[data-ti-popup], [data-scroller]');
  const scrollerRect = (el: HTMLElement): DOMRect =>
    rect(
      m.origin.left + px(el.style.left),
      m.origin.top + px(el.style.top) + (el.style.top ? 0 : 200),
      300,
      m.popupHeight,
    );

  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.matches('[data-ti-field]'))
      return rect(m.field.left, m.field.top, m.field.width, m.field.height);
    if (isScroller(this)) return scrollerRect(this);
    const scroller = scrollerOf(this);
    // A windowed list pads an inner list, a plain one is the listbox itself.
    const list =
      this.closest<HTMLElement>('[data-ti-virtual], [data-list]') ??
      this.closest<HTMLElement>('[role="listbox"]');
    if (!scroller || !list || scroller.hidden) return rect(0, 0, 0, 0);
    const listTop = scrollerRect(scroller).top - scroller.scrollTop;
    if (this === list) return rect(0, listTop, 300, 0);
    if (!this.matches(ROWS)) return rect(0, 0, 0, 0);
    if (this.style.position === 'absolute')
      return rect(0, listTop + px(this.style.top), 300, m.rowHeight(this));
    let top = listTop + px(list.style.paddingBlockStart);
    for (const row of list.querySelectorAll<HTMLElement>(ROWS)) {
      if (row === this) break;
      if (row.style.position !== 'absolute') top += m.rowHeight(row);
    }
    return rect(0, top, 300, m.rowHeight(this));
  });
  const define = (name: string, get: (el: HTMLElement) => number): void => {
    Object.defineProperty(HTMLElement.prototype, name, {
      configurable: true,
      get(this: HTMLElement) {
        return get(this);
      },
    });
  };
  define('clientHeight', (el) =>
    isScroller(el)
      ? el.hidden
        ? 0
        : m.viewport
      : el === document.documentElement
        ? m.page.height
        : 0,
  );
  define('clientWidth', (el) => (el === document.documentElement ? m.page.width : 0));
  define('offsetHeight', (el) => (isScroller(el) ? (el.hidden ? 0 : m.popupHeight) : 0));
  return m;
}

/** Removes the layout properties again. `vi.restoreAllMocks` handles the spy. */
export function unmockLayout(): void {
  for (const name of ['clientHeight', 'clientWidth', 'offsetHeight']) {
    Reflect.deleteProperty(HTMLElement.prototype, name);
  }
}

/** Scrolls a scroll box the way a user does: set the offset, then the event. */
export function scrollTo(scroller: HTMLElement, top: number): void {
  scroller.scrollTop = top;
  scroller.dispatchEvent(new Event('scroll'));
}
