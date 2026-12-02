'use client';

import * as DEFAULTS from '../core/defaults';
import { place } from '../core/place';
import { useIsoLayoutEffect } from './useLatest';

export interface PopupPositionOptions {
  /** Position by script. False leaves the popup to the stylesheet. */
  active: boolean;
  getPopup: () => HTMLElement | null;
  /** The element the popup is placed against, usually the field. */
  getAnchor: () => Element | null;
}

const STYLES = [
  'position',
  'inset',
  'left',
  'top',
  'width',
  'margin',
  'max-height',
  'position-area',
];

function pixels(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : Infinity;
}

/** Writes the placement as inline styles. Returns the offset it applied, for the next round. */
function apply(popup: HTMLElement, anchor: Element, last: { left: number; top: number }): void {
  const view = popup.ownerDocument.defaultView;
  if (!view) return;
  const style = popup.style;
  style.setProperty('position', 'fixed');
  style.setProperty('inset', 'auto');
  style.setProperty('margin', '0');
  style.setProperty('position-area', 'none');
  style.setProperty('left', `${last.left}px`);
  style.setProperty('top', `${last.top}px`);
  style.removeProperty('max-height');
  const root = popup.ownerDocument.documentElement;
  const rect = anchor.getBoundingClientRect();
  const placed = place({
    anchor: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
    popupHeight: popup.offsetHeight,
    viewport: { x: 0, y: 0, width: root.clientWidth, height: root.clientHeight },
    gap: DEFAULTS.popupGap,
    padding: DEFAULTS.popupViewportPadding,
  });
  // A transformed or filtered ancestor is the containing block of a fixed element. Measuring
  // where the popup landed gives the origin of that block, which is the viewport otherwise.
  const box = popup.getBoundingClientRect();
  last.left = placed.x - (box.left - last.left);
  last.top = placed.y - (box.top - last.top);
  style.setProperty('left', `${last.left}px`);
  style.setProperty('top', `${last.top}px`);
  style.setProperty('width', `${placed.width}px`);
  if (placed.maxHeight < pixels(view.getComputedStyle(popup).maxHeight))
    style.setProperty('max-height', `${placed.maxHeight}px`);
  popup.setAttribute('data-side', placed.side);
}

/**
 * Places the popup against its field with script: as wide as the field, below it, flipped above
 * when it does not fit, and kept inside the viewport. Used where CSS anchor positioning cannot
 * reach: in a portal container and in browsers without it. Follows scrolling and resizing.
 */
export function usePopupPosition({ active, getPopup, getAnchor }: PopupPositionOptions): void {
  useIsoLayoutEffect(() => {
    const popup = getPopup();
    const anchor = getAnchor();
    const view = popup?.ownerDocument.defaultView;
    if (!active || !popup || !anchor || !view) return undefined;
    const last = { left: 0, top: 0 };
    let frame = 0;
    const update = (): void => {
      frame = 0;
      apply(popup, anchor, last);
    };
    const schedule = (): void => {
      if (frame === 0) frame = view.requestAnimationFrame(update);
    };
    update();
    view.addEventListener('scroll', schedule, { capture: true, passive: true });
    view.addEventListener('resize', schedule);
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    observer?.observe(anchor);
    observer?.observe(popup);
    return () => {
      if (frame !== 0) view.cancelAnimationFrame(frame);
      view.removeEventListener('scroll', schedule, { capture: true });
      view.removeEventListener('resize', schedule);
      observer?.disconnect();
      for (const name of STYLES) popup.style.removeProperty(name);
      popup.removeAttribute('data-side');
    };
  }, [active, getPopup, getAnchor]);
}
