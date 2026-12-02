import { fireEvent, screen } from '@testing-library/react';
import { expect } from 'vitest';

/** jsdom has no pointer capture. Real browsers do, and the feature calls it. */
export function polyfillPointerCapture(): void {
  const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
  const held = new WeakMap<Element, Set<number>>();
  proto.setPointerCapture = function (this: Element, id: number) {
    held.set(this, (held.get(this) ?? new Set()).add(id));
  };
  proto.releasePointerCapture = function (this: Element, id: number) {
    held.get(this)?.delete(id);
  };
  proto.hasPointerCapture = function (this: Element, id: number) {
    return held.get(this)?.has(id) ?? false;
  };
}

export const chipEls = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>('[data-tag]'),
];

export const chipLabels = (): string[] =>
  chipEls().map((el) => el.textContent.replace(/[×‹›]/g, '').trim());

/** Lays the chips out in one row, `width` px each, `gap` px apart, and returns their boxes. */
export function layoutRow(width = 40, gap = 10, rtl = false): void {
  const els = chipEls();
  els.forEach((el, i) => {
    const slot = rtl ? els.length - 1 - i : i;
    const left = slot * (width + gap);
    el.getBoundingClientRect = () => ({
      left,
      right: left + width,
      top: 0,
      bottom: 20,
      width,
      height: 20,
      x: left,
      y: 0,
      toJSON: () => ({}),
    });
  });
}

export const pointer = { pointerId: 1, isPrimary: true, button: 0, pointerType: 'mouse' } as const;

export function drag(
  el: HTMLElement,
  from: number,
  to: number,
  extra: Record<string, unknown> = {},
): void {
  fireEvent.pointerDown(el, { ...pointer, clientX: from, clientY: 10, ...extra });
  fireEvent.pointerMove(el, { ...pointer, clientX: (from + to) / 2, clientY: 10, ...extra });
  fireEvent.pointerMove(el, { ...pointer, clientX: to, clientY: 10, ...extra });
  fireEvent.pointerUp(el, { ...pointer, clientX: to, clientY: 10, ...extra });
}

export function status(): string {
  return screen.getByRole('status').textContent;
}

export function focused(): string | null {
  return document.activeElement?.getAttribute('data-tag-key') ?? null;
}

export function expectOrder(expected: string[]): void {
  expect(chipLabels()).toEqual(expected);
}
