import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { place } from '../../src/core/place';

const viewport = { x: 0, y: 0, width: 1000, height: 600 };
const base = { viewport, gap: 4, padding: 4, popupHeight: 200 };

describe('place', () => {
  it('puts the popup below the field with the width of the field', () => {
    const p = place({ ...base, anchor: { x: 100, y: 50, width: 300, height: 40 } });
    expect(p).toEqual({ x: 100, y: 94, width: 300, maxHeight: 502, side: 'bottom' });
  });

  it('flips above when it does not fit below and there is more room above', () => {
    const p = place({ ...base, anchor: { x: 100, y: 500, width: 300, height: 40 } });
    expect(p.side).toBe('top');
    expect(p.y).toBe(500 - 4 - 200);
    expect(p.maxHeight).toBe(492);
  });

  it('stays below when it fits nowhere and below has more room', () => {
    const p = place({
      ...base,
      popupHeight: 900,
      anchor: { x: 0, y: 100, width: 300, height: 40 },
    });
    expect(p.side).toBe('bottom');
    expect(p.maxHeight).toBe(600 - 4 - 144);
  });

  it('limits the height above so the popup ends at the field', () => {
    const p = place({
      ...base,
      popupHeight: 900,
      anchor: { x: 0, y: 400, width: 300, height: 40 },
    });
    expect(p.side).toBe('top');
    expect(p.maxHeight).toBe(392);
    expect(p.y).toBe(4);
    expect(p.y + p.maxHeight).toBe(400 - 4);
  });

  it('shifts along the inline axis to stay in the viewport', () => {
    expect(place({ ...base, anchor: { x: 900, y: 50, width: 300, height: 40 } }).x).toBe(696);
    expect(place({ ...base, anchor: { x: -50, y: 50, width: 300, height: 40 } }).x).toBe(4);
  });

  it('never gets wider than the viewport', () => {
    const p = place({ ...base, anchor: { x: 0, y: 50, width: 2000, height: 40 } });
    expect(p.width).toBe(992);
    expect(p.x).toBe(4);
  });

  it('respects a viewport that does not start at zero', () => {
    const p = place({
      ...base,
      viewport: { x: 100, y: 200, width: 400, height: 300 },
      anchor: { x: 50, y: 450, width: 100, height: 20 },
    });
    expect(p.x).toBe(104);
    expect(p.side).toBe('top');
  });

  it('keeps the popup inside the viewport and off the field, whatever the input', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -200, max: 1100 }),
        fc.integer({ min: 0, max: 560 }),
        fc.integer({ min: 20, max: 1200 }),
        fc.integer({ min: 0, max: 900 }),
        (x, y, width, popupHeight) => {
          const anchor = { x, y, width, height: 40 };
          const p = place({ ...base, popupHeight, anchor });
          const height = Math.min(popupHeight, p.maxHeight);
          expect(p.x).toBeGreaterThanOrEqual(4);
          expect(p.x + p.width).toBeLessThanOrEqual(996);
          expect(p.y).toBeGreaterThanOrEqual(4);
          expect(p.y + height).toBeLessThanOrEqual(596);
          if (p.side === 'bottom') expect(p.y).toBe(anchor.y + anchor.height + 4);
          else expect(p.y + height).toBe(anchor.y - 4);
        },
      ),
    );
  });
});
