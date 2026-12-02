'use client';

import { useIsoLayoutEffect } from './useLatest';

/** True when the browser has the Popover API, which puts an element into the top layer. */
export function hasPopover(element: HTMLElement): boolean {
  return typeof (element as Partial<HTMLElement>).showPopover === 'function';
}

function isShown(popup: HTMLElement): boolean {
  try {
    return popup.matches(':popover-open');
  } catch {
    return false;
  }
}

/**
 * Shows a `popover="manual"` element in the top layer while it is visible. The top layer is not
 * clipped by `overflow` and not moved by transformed ancestors, and the element keeps its place
 * in the DOM, so ids, inherited CSS variables and focus handling stay as they are.
 */
export function useTopLayer(
  getPopup: () => HTMLElement | null,
  on: boolean,
  visible: boolean,
): void {
  useIsoLayoutEffect(() => {
    const popup = getPopup();
    if (!on || !popup || !hasPopover(popup)) return;
    try {
      if (visible && !isShown(popup)) popup.showPopover();
      if (!visible && isShown(popup)) popup.hidePopover();
    } catch {
      // A disconnected element cannot be shown. The popup then stays in the normal flow.
    }
  });
}
