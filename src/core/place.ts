/** A rectangle in viewport coordinates. */
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlaceInput {
  /** The field the popup belongs to. */
  anchor: Box;
  /** Natural block size of the popup, before any height limit. */
  popupHeight: number;
  /** Visible area the popup has to stay in. */
  viewport: Box;
  /** Distance between field and popup. */
  gap: number;
  /** Distance kept to the viewport edges. */
  padding: number;
}

export interface Placement {
  x: number;
  y: number;
  width: number;
  /** Height limit, so the popup never leaves the viewport. */
  maxHeight: number;
  side: 'bottom' | 'top';
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), Math.max(min, max));

/**
 * Places a popup against a field: as wide as the field, below it, flipped above only when it
 * does not fit below (and fits better above), shifted along the inline axis to stay visible.
 * Mirrors what the stylesheet does with CSS anchor positioning (`flip-block`).
 */
export function place(input: PlaceInput): Placement {
  const { anchor, popupHeight, viewport, gap, padding } = input;
  const below = viewport.y + viewport.height - padding - (anchor.y + anchor.height + gap);
  const above = anchor.y - gap - (viewport.y + padding);
  const side = popupHeight <= below || below >= above ? 'bottom' : 'top';
  const room = Math.max(0, side === 'bottom' ? below : above);
  const height = Math.min(popupHeight, room);
  const width = Math.min(anchor.width, Math.max(0, viewport.width - 2 * padding));
  return {
    x: clamp(anchor.x, viewport.x + padding, viewport.x + viewport.width - padding - width),
    y: side === 'bottom' ? anchor.y + anchor.height + gap : anchor.y - gap - height,
    width,
    maxHeight: room,
    side,
  };
}
