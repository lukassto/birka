import { expect, test } from '@playwright/test';
import { gotoPage, PAGES } from './helpers';
import { expectNoLayoutShift, loadPiecewise, watchLayoutShift } from './layout-shift';

// Checks for the site as a whole: navigation, search, metadata, stability.

test.describe('layout stability (Chromium)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'the Layout Instability API is Chromium only');

  for (const scheme of ['light', 'dark'] as const) {
    for (const [name, path] of Object.entries(PAGES)) {
      test(`${name} page loads with a cumulative layout shift of 0, ${scheme}`, async ({ browser }) => {
        const context = await browser.newContext({ colorScheme: scheme });
        const page = await context.newPage();
        await watchLayoutShift(page);
        await page.goto(path, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await expectNoLayoutShift(page);
        await context.close();
      });
    }
  }

  test('the hero stays put on a throttled connection while fonts and scripts arrive', async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const client = await context.newCDPSession(page);
    await client.send('Network.enable');
    await client.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
    await watchLayoutShift(page);
    await page.goto(PAGES.home, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.locator('astro-island:not([ssr])').first().waitFor({ state: 'attached' });
    await expectNoLayoutShift(page);
    await context.close();
  });

  // A browser may paint whenever its parser pauses, for example at the inline scripts in front of
  // the hero demo on a busy machine. Here the markup arrives in small pieces with a paint after
  // each one, so anything that is placed by content further down the page shows up as a shift.
  test('the home page stays put when it is painted while its markup still arrives', async ({ browser, request }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const markup = await (await request.get(PAGES.home)).text();
    await watchLayoutShift(page);
    await loadPiecewise(page, PAGES.home, markup);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    await expectNoLayoutShift(page);
    await context.close();
  });
});

test('fonts are self-hosted, preloaded and actually used', async ({ page }) => {
  const fontRequests: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'font') fontRequests.push(request.url());
  });
  await page.goto(PAGES.home, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const origin = new URL(page.url()).origin;
  expect(fontRequests.length).toBeGreaterThan(0);
  expect(fontRequests.filter((url) => !url.startsWith(origin))).toEqual([]);
  const preloads = await page.locator('link[rel="preload"][as="font"]').count();
  expect(preloads).toBeGreaterThanOrEqual(2);
  const used = await page.evaluate(() => ({
    sans: document.fonts.check('16px "Geist"'),
    mono: document.fonts.check('13px "Geist Mono"'),
    body: getComputedStyle(document.body).fontFamily,
  }));
  expect(used.sans).toBe(true);
  expect(used.mono).toBe(true);
  expect(used.body).toContain('Geist');
});

test('the header marks the current section and has no text links to GitHub or npm', async ({ page }) => {
  await gotoPage(page, PAGES.gettingStarted);
  const nav = page.getByRole('navigation', { name: 'Site', exact: true });
  await expect(nav.getByRole('link')).toHaveText(['Docs', 'API', 'Playground', 'Changelog']);
  await expect(nav.getByRole('link', { name: 'Docs' })).toHaveAttribute('aria-current', 'page');
  await gotoPage(page, PAGES.api);
  await expect(nav.getByRole('link', { name: 'API' })).toHaveAttribute('aria-current', 'page');
  await expect(nav.getByRole('link', { name: 'Docs' })).not.toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('link', { name: 'birka on GitHub' })).toBeVisible();
});

test('the bar is transparent at the top of the landing page and gains its fill on scroll', async ({ page }) => {
  await gotoPage(page, PAGES.home);
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-at-top', '');
  const height = () => page.locator('.page > .header').evaluate((el) => el.getBoundingClientRect().height);
  const before = await height();
  await page.mouse.wheel(0, 600);
  await expect(html).not.toHaveAttribute('data-at-top', '');
  expect(await height()).toBe(before);
});

test('search finds a docs page and opens it', async ({ page }) => {
  await gotoPage(page, PAGES.home);
  await page.keyboard.press('ControlOrMeta+k');
  const dialog = page.getByRole('dialog', { name: 'Search' });
  await expect(dialog).toBeVisible();
  await dialog.locator('input').fill('delimiters');
  const result = dialog.locator('.pagefind-ui__result-link').first();
  await expect(result).toBeVisible();
  const target = await result.getAttribute('href');
  expect(target).toContain('/birka/docs/');
  await result.click();
  await expect(page).toHaveURL(/\/birka\/docs\//);
});

test('a slash opens search too, but not while typing in a field', async ({ page }) => {
  await gotoPage(page, PAGES.playground, '#pg-input-input');
  const dialog = page.getByRole('dialog', { name: 'Search' });
  await page.locator('#pg-input-input').click();
  await page.keyboard.type('a/b');
  await expect(dialog).toBeHidden();
  await page.locator('h1').last().click();
  await page.keyboard.press('/');
  await expect(dialog).toBeVisible();
});

test('unknown addresses get the 404 page with a way back', async ({ page }) => {
  const response = await page.goto('no-such-page/');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await page.getByRole('link', { name: 'Browse the docs' }).click();
  await expect(page).toHaveURL(/\/birka\/docs\/$/);
});

test('pages carry a description, a canonical URL and social card tags', async ({ page }) => {
  for (const path of [PAGES.home, PAGES.api, PAGES.playground]) {
    await page.goto(path);
    const meta = (selector: string) => page.locator(selector).first().getAttribute('content');
    expect((await meta('meta[name="description"]'))?.length ?? 0).toBeGreaterThan(40);
    expect(await meta('meta[property="og:title"]')).toBeTruthy();
    expect(await meta('meta[property="og:image"]')).toBe('https://lukassto.github.io/birka/social-preview.png');
    expect(await meta('meta[name="twitter:image"]')).toBe('https://lukassto.github.io/birka/social-preview.png');
    expect(await meta('meta[name="twitter:card"]')).toBe('summary_large_image');
    expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toContain('/birka/');
  }
});

test('the social card, the icons and the sitemap are served', async ({ request }) => {
  for (const file of ['social-preview.png', 'favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'maskable-512.png', 'site.webmanifest', 'sitemap-index.xml', 'sitemap-0.xml', 'languages.json']) {
    const response = await request.get(file);
    expect(response.status(), file).toBe(200);
  }
  const sitemap = await (await request.get('sitemap-0.xml')).text();
  expect(sitemap).toContain('/birka/docs/reference/api/');
  expect(sitemap).toContain('/birka/playground/');
});

test('every internal link on the site resolves', async ({ request, browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'a crawl of static files, once is enough');
  const sitemap = await (await request.get('sitemap-0.xml')).text();
  if (!baseURL) throw new Error('baseURL is not configured');
  const base = new URL(baseURL);
  const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1] ?? '').pathname);
  expect(pages.length).toBeGreaterThan(20);
  const links = new Set<string>();
  for (const path of pages) {
    const html = await (await request.get(new URL(path, base).href)).text();
    for (const match of html.matchAll(/href="(\/birka\/[^"#?]*)/g)) links.add(match[1] ?? '');
  }
  const broken: string[] = [];
  for (const link of links) {
    const response = await request.get(new URL(link, base).href);
    if (!response.ok()) broken.push(`${link} ${response.status()}`);
  }
  expect(broken).toEqual([]);
});

test('docs pages come from the repository docs: title, edit link and rewritten links', async ({ page }) => {
  await gotoPage(page, PAGES.keyboard);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Keyboard');
  await expect(page.getByRole('link', { name: 'Edit page' })).toHaveAttribute(
    'href',
    'https://github.com/lukassto/birka/blob/main/docs/reference/keyboard.md',
  );
  await page.getByRole('link', { name: 'IME', exact: true }).click();
  await expect(page).toHaveURL(/\/birka\/docs\/concepts\/how-it-works\/#/);
});

test('the playground prints the JSX for the current props', async ({ page }) => {
  await gotoPage(page, PAGES.playground, '#pg-input-input');
  const code = page.locator('.code-view');
  await expect(code).toContainText('suggestions={LANGUAGES}');
  await page.locator('.controls').getByLabel('maxTags', { exact: true }).fill('4');
  await expect(code).toContainText('maxTags={4}');
});
