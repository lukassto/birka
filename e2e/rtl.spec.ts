import { expect, test } from '@playwright/test';
import { control, gotoDemo, paste, playground } from './helpers';

test('RTL toggle mirrors layout and flips chip navigation (spec 95, 38)', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  await control(page, 'RTL').check();
  await expect(f.root).toHaveAttribute('dir', 'rtl');
  const dir = await f.input.evaluate((el) => getComputedStyle(el.closest('[data-ti-root]') ?? el).direction);
  expect(dir).toBe('rtl');

  const [first, last] = [f.chips.first(), f.chips.last()];
  const [a, b] = await Promise.all([first.boundingBox(), last.boundingBox()]);
  expect(a && b && a.x > b.x).toBe(true); // first chip sits at the right edge

  await f.input.click();
  await f.input.press('ArrowRight'); // caret at start in RTL goes to the last chip
  await expect(f.root.locator('[data-tag] :focus, [data-tag]:focus')).toHaveCount(1);
});

test('RTL with Arabic labels and mixed content stays inside the container', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  await control(page, 'RTL').check();
  await paste(f.input, 'مرحبا, שלום, hello world');
  const [rootBox, chipBox] = await Promise.all([f.root.boundingBox(), f.chips.last().boundingBox()]);
  expect(rootBox && chipBox && chipBox.x >= rootBox.x - 1).toBe(true);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});
