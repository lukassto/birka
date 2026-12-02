import type { Page } from '@playwright/test';

export interface Point {
  x: number;
  y: number;
}

/**
 * Touch gestures beyond a tap. Playwright only offers `touchscreen.tap`, so:
 * - Chromium gets real touch input through the DevTools protocol (Input.dispatchTouchEvent),
 *   which the browser turns into pointer events, scrolling, long-press and click like a finger.
 * - Firefox and WebKit get the same sequence as dispatched TouchEvent and PointerEvent
 *   (pointerType "touch") on the element the finger went down on, as implicit pointer capture
 *   does for a real finger. That exercises the page's handlers but the browser does not scroll
 *   or synthesise click from them.
 */
export async function touchSequence(
  page: Page,
  browserName: string,
  steps: { type: 'start' | 'move' | 'end'; at: Point; wait?: number }[],
): Promise<void> {
  if (browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    for (const step of steps) {
      if (step.wait) await page.waitForTimeout(step.wait);
      await cdp.send('Input.dispatchTouchEvent', {
        type: step.type === 'start' ? 'touchStart' : step.type === 'move' ? 'touchMove' : 'touchEnd',
        touchPoints: step.type === 'end' ? [] : [{ x: step.at.x, y: step.at.y, id: 1 }],
      });
    }
    await cdp.detach();
    return;
  }
  for (const step of steps) {
    if (step.wait) await page.waitForTimeout(step.wait);
    await page.evaluate(({ type, at }) => {
      // A touch pointer is captured by the element it went down on (Pointer Events, implicit
      // capture), and touch events always go to that element. Later steps keep that target.
      const held = window as unknown as { __touchTarget?: Element | null };
      if (type === 'start') held.__touchTarget = document.elementFromPoint(at.x, at.y);
      const target = held.__touchTarget?.isConnected ? held.__touchTarget : document.body;
      const names = { start: ['pointerdown', 'touchstart'], move: ['pointermove', 'touchmove'], end: ['pointerup', 'touchend'] }[type];
      const [pointerName, touchName] = names as [string, string];
      target.dispatchEvent(
        new PointerEvent(pointerName, { bubbles: true, cancelable: true, composed: true, pointerType: 'touch', pointerId: 1, isPrimary: true, clientX: at.x, clientY: at.y }),
      );
      try {
        const touch = new Touch({ identifier: 1, target, clientX: at.x, clientY: at.y });
        target.dispatchEvent(
          new TouchEvent(touchName, {
            bubbles: true,
            cancelable: true,
            composed: true,
            touches: type === 'end' ? [] : [touch],
            targetTouches: type === 'end' ? [] : [touch],
            changedTouches: [touch],
          }),
        );
      } catch {
        // This engine build has no Touch constructor: the pointer events above are all it gets.
      }
    }, step);
  }
}
