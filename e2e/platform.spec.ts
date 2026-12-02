import { expect, test, type Page } from '@playwright/test';
import { gotoPage, PAGES } from './helpers';
import { expectNoLayoutShift, watchLayoutShift } from './layout-shift';

// Shortcuts show the modifier of the visitor's platform. The page ships both variants and an inline
// head script picks one before the first paint, so there is no flash and no layout shift.

const PLATFORMS = {
  macOS: {
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
    platform: 'MacIntel',
    attribute: 'mac',
    paste: ['⌘', 'V'],
    alt: '⌥',
    backspace: '⌫',
    search: '⌘',
  },
  Windows: {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
    platform: 'Win32',
    attribute: 'other',
    paste: ['Ctrl', '+', 'V'],
    alt: 'Alt',
    backspace: 'Backspace',
    search: 'Ctrl',
  },
  Linux: {
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
    platform: 'Linux x86_64',
    attribute: 'other',
    paste: ['Ctrl', '+', 'V'],
    alt: 'Alt',
    backspace: 'Backspace',
    search: 'Ctrl',
  },
} as const;

/** Makes the browser report another platform, through every property the detection reads. */
async function emulate(page: Page, platform: string): Promise<void> {
  await page.addInitScript((value) => {
    Object.defineProperty(Navigator.prototype, 'platform', { get: () => value });
    Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
  }, platform);
}

/** Visible text of the keycaps inside `scope`, in order. Hidden variants do not count. */
async function visibleKeys(page: Page, scope: string): Promise<string[]> {
  return page.locator(scope).evaluate((root) => {
    const shown = (el: Element): boolean => getComputedStyle(el).display !== 'none';
    const texts: string[] = [];
    for (const node of root.querySelectorAll('.kbd, .k-plus')) {
      if (!shown(node)) continue;
      if (node.classList.contains('k-plus')) {
        texts.push(node.textContent.trim());
        continue;
      }
      const face = [...node.children].find(shown);
      const glyph = face?.querySelector('[aria-hidden="true"]') ?? face;
      texts.push(glyph?.textContent.trim() ?? '');
    }
    return texts;
  });
}

for (const [name, spec] of Object.entries(PLATFORMS)) {
  test.describe(`shortcuts on ${name}`, () => {
    test.use({ userAgent: spec.userAgent });

    test('the keyboard reference shows the right modifier names', async ({ page }) => {
      await emulate(page, spec.platform);
      await gotoPage(page, PAGES.keyboard);
      await expect(page.locator('html')).toHaveAttribute('data-platform', spec.attribute);
      const pasteRow = page.locator('tr', { hasText: 'Paste handling' });
      await expect(pasteRow).toBeVisible();
      await pasteRow.evaluate((row) => {
        row.setAttribute('data-test-row', 'paste');
      });
      expect(await visibleKeys(page, '[data-test-row="paste"] td:first-child')).toEqual([...spec.paste]);
      const arrowRow = page.locator('tr', { hasText: 'opens without highlight' });
      await arrowRow.evaluate((row) => {
        row.setAttribute('data-test-row', 'arrow');
      });
      expect((await visibleKeys(page, '[data-test-row="arrow"] td:last-child'))[0]).toBe(spec.alt);
      const backspaceRow = page.locator('tr', { hasText: 'First press selects the last tag' });
      await backspaceRow.evaluate((row) => {
        row.setAttribute('data-test-row', 'backspace');
      });
      expect(await visibleKeys(page, '[data-test-row="backspace"] td:first-child')).toEqual([spec.backspace]);
      // The docs source never leaks its neutral notation.
      await expect(page.locator('main')).not.toContainText('Ctrl or Cmd');
    });

    test('the landing page and the search hint use the same modifier', async ({ page }) => {
      await emulate(page, spec.platform);
      await gotoPage(page, PAGES.home);
      const keys = await visibleKeys(page, '[data-testid="shortcut-list"]');
      expect(keys.join(' ')).toContain(spec.paste.join(' '));
      expect(keys).not.toContain(name === 'macOS' ? 'Ctrl' : '⌘');
      const hint = await page.locator('site-search button[data-open-modal]').evaluate((el) => getComputedStyle(el, '::after').content);
      expect(hint).toBe(name === 'macOS' ? `"${spec.search}K"` : `"${spec.search} K"`);
    });

    test('symbols carry a spoken name', async ({ page }) => {
      await emulate(page, spec.platform);
      await gotoPage(page, PAGES.keyboard);
      const row = page.locator('tr', { hasText: 'Paste handling' }).locator('td').first();
      const spoken = name === 'macOS' ? 'Command' : 'Ctrl';
      await expect(row.locator('.kbd').first()).toContainText(spoken);
    });

    test('choosing the platform shifts no layout (Chromium)', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'the Layout Instability API is Chromium only');
      await emulate(page, spec.platform);
      await watchLayoutShift(page);
      for (const path of [PAGES.home, PAGES.keyboard]) {
        await page.goto(path, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await expectNoLayoutShift(page);
      }
    });
  });
}

test('without JavaScript the neutral default shows Ctrl', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(PAGES.keyboard);
  const row = page.locator('tr', { hasText: 'Paste handling' }).locator('td').first();
  await expect(row.locator('.k-other').first()).toBeVisible();
  await expect(row.locator('.k-mac').first()).toBeHidden();
  await context.close();
});
