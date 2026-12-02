import { expect, test } from '@playwright/test';
import { gotoDemo, playground } from './helpers';

test.use({ viewport: { width: 1000, height: 640 } });

test('popup flips above the input when there is no room below and stays inside the viewport (spec 101)', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  // Put the input close to the bottom edge: the playground sits near the top of its page, so the
  // viewport is cut to end shortly below the field.
  const box = await f.input.boundingBox();
  if (!box) throw new Error('input has no box');
  await page.setViewportSize({ width: 1000, height: Math.round(box.y + box.height + 60) });
  await f.input.click();
  await f.input.pressSequentially('r');
  await expect(f.popup).toBeVisible();
  const [inputBox, listBox] = await Promise.all([f.input.boundingBox(), f.popup.boundingBox()]);
  expect(inputBox && listBox).toBeTruthy();
  if (!inputBox || !listBox) return;
  const viewportHeight = page.viewportSize()?.height ?? 0;
  expect(listBox.y).toBeGreaterThanOrEqual(0);
  expect(listBox.y + listBox.height).toBeLessThanOrEqual(viewportHeight);
  expect(listBox.y + listBox.height).toBeLessThanOrEqual(inputBox.y + 1); // above
});

test('popup opens below when there is room', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  // Put the field near the top, then make sure the scroll landed before judging the placement.
  await f.input.evaluate((el) => {
    el.scrollIntoView({ block: 'start' });
    window.scrollBy(0, -120);
  });
  await expect.poll(async () => (await f.input.boundingBox())?.y ?? 9999).toBeLessThan(300);
  await f.input.click();
  await f.input.pressSequentially('r');
  await expect(f.popup).toBeVisible();
  const inputBox = await f.input.boundingBox();
  expect(inputBox).toBeTruthy();
  // WebKit resolves the anchor one frame after the popup is shown, so poll instead of sampling once.
  await expect.poll(async () => (await f.popup.boundingBox())?.y ?? -1).toBeGreaterThanOrEqual(inputBox?.y ?? 0);
});
