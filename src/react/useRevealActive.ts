'use client';

import { rootOf } from './rootOf';
import type { Box } from './useLatest';
import { useIsoLayoutEffect } from './useLatest';

/** Scrolls `box` by the smallest amount that shows `option` inside it. */
function reveal(box: Element | null, option: Element): void {
  // Without a laid-out box there is nothing to scroll (hidden, or no layout engine).
  if (!box || box.clientHeight <= 0) return;
  const outer = box.getBoundingClientRect();
  const inner = option.getBoundingClientRect();
  const top = outer.top + box.clientTop;
  const bottom = top + box.clientHeight;
  if (inner.top < top) box.scrollTop -= top - inner.top;
  else if (inner.bottom > bottom) box.scrollTop += inner.bottom - bottom;
}

/**
 * Keeps the active option visible, with the smallest movement. The stylesheet decides which
 * element scrolls, the listbox or the popup around it, so both are checked: the one that does
 * not scroll shows all of its content and never moves. The page is never scrolled.
 */
export function useRevealActive(popupRef: Box<HTMLElement | null>, optionId: string | null): void {
  useIsoLayoutEffect(() => {
    const popup = popupRef.current;
    const option = popup && optionId !== null ? rootOf(popup).getElementById(optionId) : null;
    // A windowed list reveals its rows itself.
    if (!popup || !option || !popup.contains(option) || option.closest('[data-ti-virtual]')) return;
    reveal(option.closest('[role="listbox"]'), option);
    reveal(popup, option);
  }, [optionId, popupRef]);
}
