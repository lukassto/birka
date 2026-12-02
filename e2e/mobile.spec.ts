import { expect, test, type Page } from '@playwright/test';
import { chipLabels, gotoDemo, gotoHome, gotoPage, PAGES, playground } from './helpers';

test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });

test('tap selects a suggestion and the page does not scroll sideways (spec 103, 94)', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  await f.input.tap();
  await f.input.pressSequentially('jav');
  await expect(f.listbox).toBeVisible();
  const before = await f.chips.count();
  await f.options.first().tap();
  await expect(f.chips).toHaveCount(before + 1);
  await expect(f.input).toBeFocused();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});

test('a comma inserted through beforeinput without keydown creates a tag (spec 94)', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  await f.input.tap();
  await f.input.pressSequentially('mobiletag');
  // Android keyboards report key "Unidentified": insert the delimiter without a keydown.
  await page.keyboard.insertText(',');
  await expect.poll(async () => (await chipLabels(f)).some((t) => t.includes('mobiletag'))).toBe(true);
});

const noSidewaysScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const [name, path] of Object.entries(PAGES)) {
  test(`${name} page does not scroll sideways at phone width`, async ({ page }) => {
    await gotoPage(page, path);
    expect(await noSidewaysScroll(page)).toBe(true);
  });
}

test('wide tables scroll inside their own region', async ({ page }) => {
  await gotoPage(page, PAGES.api);
  const tables = await page.locator('.sl-markdown-content table').evaluateAll((els) =>
    els.map((el) => ({ wide: el.scrollWidth > el.clientWidth, scrollable: getComputedStyle(el).overflowX === 'auto' })),
  );
  expect(tables.filter((table) => table.wide).length).toBeGreaterThan(0);
  expect(tables.filter((table) => !table.scrollable)).toEqual([]);
  expect(await noSidewaysScroll(page)).toBe(true);
});

test('touch targets are at least 44px high in the playground', async ({ page }) => {
  await gotoDemo(page);
  const heights = await page.evaluate(() => {
    const selectors = ['.button', '.checks label', '.check', '.controls input[type="range"]', '.controls select', '.controls input[type="number"]'];
    return selectors.flatMap((selector) =>
      [...document.querySelectorAll(selector)]
        .map((el) => ({ selector, text: el.textContent.trim().slice(0, 24), h: el.getBoundingClientRect().height }))
        .filter((item) => item.h > 0),
    );
  });
  expect(heights.length).toBeGreaterThan(12);
  expect(heights.filter((item) => item.h < 43.5)).toEqual([]);
});

test('header controls are 40px targets and the bar is one 52px row', async ({ page }) => {
  await gotoHome(page);
  const header = page.locator('.page > .header');
  expect(await header.evaluate((el) => el.getBoundingClientRect().height)).toBe(52);
  const sizes = await header.evaluate((el) =>
    [...el.querySelectorAll('button, a')]
      .map((node) => node.getBoundingClientRect())
      .filter((rect) => rect.width > 0)
      .map((rect) => Math.min(rect.width, rect.height)),
  );
  expect(sizes.length).toBeGreaterThanOrEqual(4); // wordmark, search, theme, menu
  expect(sizes.filter((size) => size < 40)).toEqual([]);
});

test('the menu opens as a sheet, lists the primary links and closes with Escape', async ({ page }) => {
  await gotoHome(page);
  const menu = page.locator('#site-menu');
  await expect(menu).toBeHidden();
  await page.getByRole('button', { name: 'Menu' }).tap();
  await expect(menu).toBeVisible();
  for (const label of ['Docs', 'API', 'Playground', 'Changelog', 'GitHub', 'npm']) {
    await expect(menu.getByRole('link', { name: label, exact: true })).toBeVisible();
  }
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('docs pages open the sidebar from the menu button, with the primary links on top', async ({ page }) => {
  await gotoPage(page, PAGES.gettingStarted);
  await page.getByRole('button', { name: 'Menu' }).tap();
  const sidebar = page.locator('#starlight__sidebar');
  await expect(sidebar).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Playground', exact: true })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'API reference', exact: true })).toBeVisible();
});
