/* eslint-disable @typescript-eslint/no-non-null-assertion -- boxes are asserted defined right before use */
import { expect, test } from '@playwright/test';
import { chipLabels, control, gotoDemo, playground } from '../helpers';
import { touchSequence } from '../support/touch';

test.beforeEach(async ({ page }) => {
  await gotoDemo(page);
});

test('the device is a touch device and the page does not scroll sideways', async ({ page }) => {
  const info = await page.evaluate(() => ({
    touch: navigator.maxTouchPoints > 0 || 'ontouchstart' in window,
    overflow: document.documentElement.scrollWidth > window.innerWidth,
  }));
  expect(info.touch).toBe(true);
  expect(info.overflow).toBe(false);
});

test('tap on the field focuses the input and opens the popup on typing', async ({ page }) => {
  const f = playground(page);
  await f.root.scrollIntoViewIfNeeded();
  await f.input.tap();
  await expect(f.input).toBeFocused();
  await f.input.pressSequentially('jav');
  await expect(f.listbox).toBeVisible();
  await expect(f.input).toHaveAttribute('aria-expanded', 'true');
});

test('tap on the empty part of the box focuses the input', async ({ page }) => {
  const f = playground(page);
  await f.root.scrollIntoViewIfNeeded();
  const box = await f.root.locator('[data-ti-box]').boundingBox();
  if (!box) throw new Error('no box');
  // Right end of the box, inside its padding, left of nothing else.
  await page.touchscreen.tap(box.x + box.width - 6, box.y + box.height / 2);
  await expect(f.input).toBeFocused();
});

test('tap on a suggestion adds it and keeps the keyboard (input focus) up', async ({ page }) => {
  const f = playground(page);
  await f.input.tap();
  await f.input.pressSequentially('jav');
  const before = await f.chips.count();
  await f.options.first().tap();
  await expect(f.chips).toHaveCount(before + 1);
  await expect(f.input).toBeFocused();
  await expect(f.listbox).toBeHidden();
});

test('tap on the remove button removes that tag only', async ({ page }) => {
  const f = playground(page);
  const before = await chipLabels(f);
  await f.root.getByRole('button', { name: 'Remove React' }).tap();
  await expect(f.chips).toHaveCount(before.length - 1);
  expect((await chipLabels(f)).join(' ')).not.toContain('React');
  expect((await chipLabels(f)).join(' ')).toContain('TypeScript');
});

test('tap on a tag body does not remove it', async ({ page }) => {
  const f = playground(page);
  const before = await f.chips.count();
  await f.chips.first().locator('[data-ti-tag-label]').tap();
  await expect(f.chips).toHaveCount(before);
});

test('long press on a suggestion or a tag changes nothing', async ({ page }) => {
  const f = playground(page);
  await f.input.tap();
  await f.input.pressSequentially('jav');
  await expect(f.options.first()).toBeVisible();
  const before = await f.chips.count();
  // A long press is pointerdown, a hold, then contextmenu; the finger lifting afterwards is not a click.
  const longPress = (selector: string) =>
    page.evaluate(async (sel) => {
      const el = document.querySelector(sel)!;
      const r = el.getBoundingClientRect();
      const at = { clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, bubbles: true, cancelable: true, composed: true };
      const pointer = { ...at, pointerType: 'touch', pointerId: 7, isPrimary: true };
      el.dispatchEvent(new PointerEvent('pointerdown', pointer));
      await new Promise((resolve) => setTimeout(resolve, 700));
      el.dispatchEvent(new MouseEvent('contextmenu', at));
      el.dispatchEvent(new PointerEvent('pointerup', pointer));
    }, selector);
  await longPress('#pg-input [role="option"]');
  await expect(f.chips).toHaveCount(before);
  await longPress('#pg-input [data-tag] [data-ti-tag-label]');
  await expect(f.chips).toHaveCount(before);
  await expect(f.input).toBeFocused();
});

test('scrolling the popup with a finger scrolls it and selects nothing', async ({ page, browserName }) => {
  const f = playground(page);
  await control(page, 'matchStrategy').selectOption({ label: 'Contains' });
  await f.input.tap();
  await f.input.pressSequentially('a');
  await expect(f.options.nth(7)).toBeAttached();
  const before = await f.chips.count();
  const scrollable = await f.listbox.evaluate((el) => el.scrollHeight > el.clientHeight);
  expect(scrollable).toBe(true);
  const box = await f.listbox.boundingBox();
  if (!box) throw new Error('no listbox');
  const x = box.x + box.width / 2;
  const from = { x, y: box.y + box.height - 12 };
  await touchSequence(page, browserName, [
    { type: 'start', at: from },
    { type: 'move', at: { x, y: from.y - 40 } },
    { type: 'move', at: { x, y: from.y - 90 } },
    { type: 'move', at: { x, y: from.y - 140 } },
    { type: 'end', at: { x, y: from.y - 140 } },
  ]);
  if (browserName === 'chromium') {
    await expect.poll(() => f.listbox.evaluate((el) => (el.scrollTop > 0 ? 1 : 0)) ).toBe(1);
  } else {
    // The synthesised touch cannot scroll in this engine: scroll by script, the way momentum would.
    await f.listbox.evaluate((el) => { el.scrollBy(0, 140); });
  }
  await expect(f.chips).toHaveCount(before);
  await expect(f.options.filter({ has: page.locator('[aria-selected="true"]') })).toHaveCount(0);
  await expect(f.input).toBeFocused();
});

test('virtual keyboard resize: the popup stays inside the visible viewport', async ({ page }) => {
  const f = playground(page);
  await f.root.scrollIntoViewIfNeeded();
  const size = page.viewportSize();
  if (!size) throw new Error('no viewport');
  await f.input.tap();
  // Android resizes the layout viewport when the keyboard opens; about 40% of the height remains.
  await page.setViewportSize({ width: size.width, height: Math.round(size.height * 0.45) });
  await f.input.pressSequentially('jav');
  await expect(f.listbox).toBeVisible();
  await f.input.scrollIntoViewIfNeeded();
  const rects = await page.evaluate(() => {
    const popup = document.querySelector('#pg-input [data-ti-popup]')?.getBoundingClientRect();
    const input = document.querySelector('#pg-input-input')?.getBoundingClientRect();
    return { popup, input, vh: window.innerHeight };
  });
  expect(rects.input).toBeDefined();
  expect(rects.input!.top).toBeGreaterThanOrEqual(0);
  expect(rects.input!.bottom).toBeLessThanOrEqual(rects.vh + 1);
  expect(rects.popup!.top).toBeGreaterThanOrEqual(-1);
  expect(rects.popup!.bottom).toBeLessThanOrEqual(rects.vh + 1);
});

test('coarse pointer: the remove button has a hit area of at least 44 by 44 CSS px', async ({ page, browserName }) => {
  const f = playground(page);
  await f.root.scrollIntoViewIfNeeded();
  const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  if (browserName !== 'firefox') expect(coarse).toBe(true); // Firefox keeps a fine pointer under hasTouch alone
  const remove = f.root.getByRole('button', { name: 'Remove React' });
  const box = await remove.boundingBox();
  if (!box) throw new Error('no box');
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const hits = await page.evaluate(
    ({ cx, cy, reach }) => {
      const probe = (x: number, y: number) => document.elementFromPoint(x, y)?.closest('[data-ti-remove]') !== null;
      return [probe(cx - reach, cy), probe(cx + reach, cy), probe(cx, cy - reach), probe(cx, cy + reach)];
    },
    { cx, cy, reach: coarse ? 21.5 : 11.5 },
  );
  expect(hits).toEqual([true, true, true, true]);
});

test('coarse pointer: suggestions are at least 44 px tall', async ({ page, browserName }) => {
  const f = playground(page);
  await f.input.tap();
  await f.input.pressSequentially('jav');
  const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  test.skip(browserName === 'firefox' && !coarse, 'Firefox keeps a fine pointer under hasTouch alone');
  const heights = await f.options.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  expect(heights.length).toBeGreaterThan(0);
  expect(heights.filter((h) => h < 43.5)).toEqual([]);
});

test('maxTags on a touch device: the message is visible next to the field', async ({ page }) => {
  const f = playground(page);
  await control(page, 'maxTags').fill('3');
  await f.input.tap();
  await f.input.pressSequentially('rust');
  await page.keyboard.press('Enter');
  await expect(f.root.locator('[data-ti-limit]')).toBeVisible();
});
