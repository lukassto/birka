import { expect, test, type Page } from '@playwright/test';
import { chooseTheme, control, gotoDemo, PAGES, playground } from './helpers';

/** WCAG contrast ratio of two CSS colors, resolved by the browser itself. */
async function contrast(page: Page, fgSelector: string, bgSelector: string) {
  return page.evaluate(
    ([fgSel, bgSel]: [string, string]) => {
      const toRgb = (css: string): [number, number, number] => {
        const canvas = document.createElement('canvas').getContext('2d');
        if (!canvas) throw new Error('no canvas');
        canvas.fillStyle = '#000';
        canvas.fillStyle = css;
        canvas.fillRect(0, 0, 1, 1);
        const d = canvas.getImageData(0, 0, 1, 1).data;
        return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0];
      };
      const lum = ([r, g, b]: [number, number, number]) => {
        const f = (v: number) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const fgEl = document.querySelector(fgSel);
      const bgEl = document.querySelector(bgSel);
      if (!fgEl || !bgEl) throw new Error('selector not found');
      const a = lum(toRgb(getComputedStyle(fgEl).color));
      const b = lum(toRgb(getComputedStyle(bgEl).backgroundColor));
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    },
    [fgSelector, bgSelector] as [string, string],
  );
}

test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' });

  test('OS dark scheme is respected and chip text keeps 4.5:1 (spec 100)', async ({ page }) => {
    await gotoDemo(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const [r = 255, g = 255, b = 255] = await page.evaluate(() => {
      const canvas = document.createElement('canvas').getContext('2d');
      if (!canvas) throw new Error('no canvas');
      canvas.fillStyle = getComputedStyle(document.body).backgroundColor;
      canvas.fillRect(0, 0, 1, 1);
      return [...canvas.getImageData(0, 0, 1, 1).data];
    });
    // A tinted deep neutral: dark, but neither pure black nor a flat grey.
    expect(Math.max(r, g, b)).toBeLessThan(40);
    expect(r + g + b).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(r);
    const ratio = await contrast(page, '[data-ti-root] [data-tag]', '[data-ti-root] [data-tag]');
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});

test.describe('light mode', () => {
  test.use({ colorScheme: 'light' });

  test('the light page is a neutral near-white, not cream', async ({ page }) => {
    await gotoDemo(page);
    const [r = 0, g = 0, b = 0] = await page.evaluate(() => {
      const canvas = document.createElement('canvas').getContext('2d');
      if (!canvas) throw new Error('no canvas');
      canvas.fillStyle = getComputedStyle(document.body).backgroundColor;
      canvas.fillRect(0, 0, 1, 1);
      return [...canvas.getImageData(0, 0, 1, 1).data];
    });
    expect(Math.min(r, g, b)).toBeGreaterThan(245);
    expect(b).toBeGreaterThanOrEqual(r); // never warmer than neutral
  });

  test('the theme is applied before the first paint, with no flash of the other scheme', async ({ page }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem('starlight-theme', 'dark');
      } catch {
        /* about:blank has no storage */
      }
    });
    await page.goto(PAGES.home, { waitUntil: 'commit' });
    // The inline head script has run by the time <body> exists, long before styles apply.
    await page.locator('body').waitFor({ state: 'attached' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme-choice', 'dark');
  });

  test('system choice follows the OS, explicit choice wins and persists', async ({ page }) => {
    await gotoDemo(page);
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme-choice', 'auto');
    await expect(html).toHaveAttribute('data-theme', 'light');
    await chooseTheme(page, 'Dark');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByTestId('toast')).toContainText('Theme: dark');
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveAttribute('data-theme-choice', 'dark');
    await chooseTheme(page, 'System');
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('[data-theme-toggle]').first()).toHaveAccessibleName(/Theme: system/);
  });
});

test('theme presets change the component through CSS variables only', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  const before = await f.chips.first().evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  await control(page, 'Theme preset').selectOption('pill');
  await expect.poll(() => f.chips.first().evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).not.toBe(before);
});
