import type { KeyboardEvent, PointerEvent } from 'react';
import * as DEFAULTS from '../../core/defaults';
import type { Rect } from '../../core/reorder';
import { nearestIndex, reorderKeys, reorderMessages, withReorder } from '../../core/reorder';
import type { Tag } from '../../core/types';
import type { Feature } from '../feature';
import { hintProps, moveProps } from './reorderParts';
import type { GetterContext } from '../getters-context';

interface Drag {
  id: string;
  /** The tag the pointer went down on. Until it captures the pointer, a fast move is reported by whatever tag is under it. */
  el: HTMLElement;
  pointerId: number;
  startX: number;
  startY: number;
  active: boolean;
  target: number;
  /** Where the tag sat before it was dragged. Its live box follows the pointer. */
  home: Rect | null;
}

type Handler = (e: never) => void;

const STORE_KEY = 'reorder';

function drags(c: GetterContext): { current: Drag | null } {
  const found = c.store.get(STORE_KEY) as { current: Drag | null } | undefined;
  if (found) return found;
  const created = { current: null };
  c.store.set(STORE_KEY, created);
  return created;
}

function chips(el: HTMLElement): HTMLElement[] {
  return [...(el.parentElement?.querySelectorAll<HTMLElement>('[data-tag]') ?? [])];
}

function clear(el: HTMLElement): void {
  el.removeAttribute('data-dragging');
  el.style.removeProperty('transform');
  for (const chip of chips(el)) chip.removeAttribute('data-drop-target');
}

function release(el: HTMLElement, drag: Drag): void {
  if (el.hasPointerCapture(drag.pointerId)) el.releasePointerCapture(drag.pointerId);
}

function press(c: GetterContext, tag: Tag, e: PointerEvent<HTMLElement>): void {
  // Duck typed: an element of an iframe is not an instance of this window's `Element`.
  const { closest } = e.target as Partial<Element>;
  const interactive =
    typeof closest === 'function' && closest.call(e.target, 'button,input') !== null;
  if (!e.isPrimary || e.button !== 0 || interactive || c.state.editing?.id === tag.id) return;
  drags(c).current = {
    id: tag.id,
    el: e.currentTarget,
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    active: false,
    target: -1,
    home: null,
  };
}

function move(c: GetterContext, e: PointerEvent<HTMLElement>): void {
  const drag = drags(c).current;
  if (drag?.pointerId !== e.pointerId) return;
  const el = drag.el;
  const dx = e.clientX - drag.startX;
  const dy = e.clientY - drag.startY;
  if (!drag.active) {
    if (Math.hypot(dx, dy) < DEFAULTS.dragThresholdPx) return;
    drag.active = true;
    drag.home = el.getBoundingClientRect();
    el.setPointerCapture(e.pointerId);
    el.setAttribute('data-dragging', '');
  }
  el.style.transform = `translate(${String(dx)}px, ${String(dy)}px)`;
  const all = chips(el);
  drag.target = nearestIndex(
    all.map((chip) => (chip === el && drag.home ? drag.home : chip.getBoundingClientRect())),
    e.clientX,
    e.clientY,
  );
  all.forEach((chip, i) => {
    if (i === drag.target && chip !== el) chip.setAttribute('data-drop-target', '');
    else chip.removeAttribute('data-drop-target');
  });
}

function drop(c: GetterContext, e: PointerEvent<HTMLElement>, cancelled: boolean): void {
  const ref = drags(c);
  const drag = ref.current;
  if (drag?.pointerId !== e.pointerId) return;
  ref.current = null;
  release(drag.el, drag);
  clear(drag.el);
  if (drag.active && !cancelled && drag.target >= 0) {
    c.dispatch({ type: 'MOVE_TAG', id: drag.id, to: { index: drag.target } });
  }
}

/**
 * Touch pointers are captured implicitly, and Chromium reports that capture as lost when we
 * capture explicitly. A loss in the middle of a drag is undone, the drag ends on up or cancel.
 */
function recapture(c: GetterContext, e: PointerEvent<HTMLElement>): void {
  const drag = drags(c).current;
  if (drag?.pointerId !== e.pointerId || !drag.active) return;
  try {
    drag.el.setPointerCapture(e.pointerId);
  } catch {
    // The pointer is gone: pointerup or pointercancel ends the drag.
  }
}

function cancelOnEscape(c: GetterContext, e: KeyboardEvent<HTMLElement>): void {
  const ref = drags(c);
  if (e.key !== 'Escape' || !ref.current?.active) return;
  e.preventDefault();
  e.stopPropagation();
  release(ref.current.el, ref.current);
  clear(ref.current.el);
  ref.current = null;
}

const noHandlers: Record<string, Handler> = {};

function tagProps(c: GetterContext, tag: Tag): Record<string, unknown> {
  if (c.cfg.reorderable !== true || c.cfg.disabled || c.cfg.readOnly) return noHandlers;
  return {
    'aria-describedby': c.ids.hint,
    'aria-keyshortcuts': 'Alt+ArrowLeft Alt+ArrowRight Alt+Home Alt+End',
    'data-reorderable': '',
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      press(c, tag, e);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      move(c, e);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      drop(c, e, false);
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => {
      drop(c, e, true);
    },
    onLostPointerCapture: (e: PointerEvent<HTMLElement>) => {
      recapture(c, e);
    },
    onKeyDownCapture: (e: KeyboardEvent<HTMLElement>) => {
      cancelOnEscape(c, e);
    },
  };
}

/** Moving tags by pointer drag and by Alt+Arrow. Register it and set `reorderable`. */
export const reorder: Feature = {
  name: 'reorder',
  reducer: withReorder,
  keys: reorderKeys,
  tagProps,
  parts: { move: moveProps, hint: hintProps },
  messages: reorderMessages,
  dispose: (env) => {
    env.store.delete(STORE_KEY);
  },
};
