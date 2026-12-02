import { expect, test } from '@playwright/test';
import { control, gotoDemo, playground } from './helpers';

const SLOW_MS = 900;

test.beforeEach(async ({ page }) => {
  await gotoDemo(page);
  await control(page, 'suggestions').selectOption('async');
  await control(page, /Latency/).fill('0');
});

test('a slow response for an old query never overwrites the newer result (spec 52)', async ({ page }) => {
  const f = playground(page);
  const seen: string[] = [];
  await page.route('**/languages.json*', async (route) => {
    const q = new URL(route.request().url()).searchParams.get('q') ?? '';
    seen.push(q);
    if (q === 'ru') await new Promise((r) => setTimeout(r, SLOW_MS));
    await route.continue();
  });
  await f.input.click();
  await f.input.pressSequentially('ru');
  await page.waitForTimeout(400); // past the debounce, so the slow request is in flight
  await f.input.pressSequentially('s');
  await expect(f.options.first()).toContainText(/rust/i);
  await page.waitForTimeout(SLOW_MS);
  await expect(f.options.first()).toContainText(/rust/i);
  for (const option of await f.options.allInnerTexts()) expect(option.toLowerCase()).toContain('rus');
  expect(seen).toContain('rus');
});

test('three quick keystrokes produce one request (spec 50)', async ({ page }) => {
  const f = playground(page);
  let calls = 0;
  await page.route('**/languages.json*', async (route) => {
    calls += 1;
    await route.continue();
  });
  await f.input.click();
  await f.input.pressSequentially('jav', { delay: 20 });
  await expect(f.options.first()).toContainText(/java/i);
  expect(calls).toBe(1);
});

test('a failing source shows the error message and never a stale list (spec 53)', async ({ page }) => {
  const f = playground(page);
  await control(page, 'Fail requests').check();
  await f.input.click();
  await f.input.pressSequentially('re');
  await expect(f.root.locator('[data-ti-popup-status="error"]')).toContainText(/could not be loaded/i);
  await expect(f.status).toContainText(/could not be loaded/i); // announced, not a result count
});

test('loading state is exposed while a request is pending (spec section 11)', async ({ page }) => {
  const f = playground(page);
  await page.route('**/languages.json*', async (route) => {
    await new Promise((r) => setTimeout(r, SLOW_MS));
    await route.continue();
  });
  await f.input.click();
  await f.input.pressSequentially('re');
  await expect(f.root).toHaveAttribute('data-loading', /.*/);
  await expect(f.options.first()).toBeVisible({ timeout: SLOW_MS * 3 });
  await expect(f.root).not.toHaveAttribute('data-loading', /.*/);
});
