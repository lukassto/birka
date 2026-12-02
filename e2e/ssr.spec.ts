import { expect, test } from '@playwright/test';
import { PAGES, watchErrors } from './helpers';

test('server HTML already contains the page and the combobox markup', async ({ request }) => {
  const response = await request.get(PAGES.playground);
  expect(response.ok()).toBe(true);
  const html = await response.text();
  expect(html).toContain('role="combobox"');
  expect(html).toContain('<h1');
  // The island is server rendered: its markup is in the document, not created by the client.
  expect(html).toMatch(/<astro-island[^>]*ssr[^>]*>[\s\S]*role="combobox"/);
});

test('hydration finishes without console errors or warnings (spec SSR smoke)', async ({ page }) => {
  const errors = watchErrors(page);
  page.on('console', (msg) => {
    if (msg.type() === 'warning' && /hydrat/i.test(msg.text())) errors.push(`warning: ${msg.text()}`);
  });
  await page.goto(PAGES.playground);
  await page.locator('#pg-input-input').waitFor();
  // Interact once so a hydrated tree is proven, not only a static one.
  await page.locator('#pg-input-input').click();
  await page.locator('#pg-input-input').pressSequentially('re');
  await expect(page.locator('#pg-input-listbox')).toBeVisible();
  expect(errors).toEqual([]);
});

test('ids are identical before and after hydration', async ({ page, request }) => {
  const html = await (await request.get(PAGES.playground)).text();
  const serverId = /id="([^"]*)"[^>]*role="combobox"|role="combobox"[^>]*id="([^"]*)"/.exec(html);
  await page.goto(PAGES.playground);
  const clientId = await page.locator('[role="combobox"]').first().getAttribute('id');
  expect(clientId).toBe(serverId?.[1] ?? serverId?.[2]);
});
