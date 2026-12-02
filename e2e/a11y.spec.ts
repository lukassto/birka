import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { chooseTheme, control, gotoDemo, gotoPage, PAGES, playground, settle } from './helpers';

const SCHEMES = ['light', 'dark'] as const;
/** Every kind of page: landing, prose, reference tables, live recipes, playground, changelog. */
const SITE_PAGES = { ...PAGES, notFound: 'no-such-page/' } as const;

for (const scheme of SCHEMES) {
  test.describe(`axe, ${scheme}`, () => {
    test.use({ colorScheme: scheme });

    for (const [name, path] of Object.entries(SITE_PAGES)) {
      test(`${name} page has no violations`, async ({ page }) => {
        await gotoPage(page, path);
        // Islands below the fold hydrate when they scroll into view: bring the whole page in once.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) {
            window.scrollTo(0, y);
            await new Promise((resolve) => requestAnimationFrame(resolve));
          }
          window.scrollTo(0, 0);
        });
        await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
        await settle(page);
        const results = await new AxeBuilder({ page }).analyze();
        expect(results.violations).toEqual([]);
      });
    }

    test('page has no violations, popup closed (spec 67)', async ({ page }) => {
      await gotoDemo(page);
      await settle(page);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });

    test('page has no violations with the popup open', async ({ page }) => {
      await gotoDemo(page);
      const f = playground(page);
      await f.input.click();
      await f.input.pressSequentially('re');
      await expect(f.listbox).toBeVisible();
      await settle(page);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });

    test('RTL and readOnly states have no violations', async ({ page }) => {
      await gotoDemo(page);
      await control(page, 'RTL').check();
      await control(page, 'readOnly').check();
      await settle(page);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });

    test('disabled state, chips included, has no violations', async ({ page }) => {
      await gotoDemo(page);
      await control(page, 'disabled').check();
      await settle(page);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  });
}

test.describe('forced theme through the toggle', () => {
  test('dark choice sets data-theme and passes axe regardless of the OS scheme (spec 100)', async ({ page }) => {
    await gotoDemo(page);
    await chooseTheme(page, 'Dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await settle(page);
      const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});
