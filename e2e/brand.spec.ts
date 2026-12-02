import { expect, test } from '@playwright/test';
import { gotoPage, PAGES } from './helpers';

// The logo and the icons come from assets/logo/ through demo/src/config/brand.ts.

test('the logo lockup takes the text colour of the theme, keeps its size and shares the baseline of the nav links', async ({ page }) => {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of [PAGES.home, PAGES.gettingStarted]) {
      await gotoPage(page, path);
      await expect(page.getByRole('link', { name: 'birka home' })).toBeVisible();
      await expect(page.locator('.site-title svg')).toHaveCount(1);
      const metrics = await page.evaluate(() => {
        const svg = document.querySelector('.site-title svg');
        const link = document.querySelector('.nav-links a');
        if (!svg || !link) throw new Error('header markup missing');
        // A zero-size inline box sits on the baseline of the text it follows.
        const text = document.createElement('span');
        text.textContent = 'x';
        const probe = document.createElement('span');
        probe.style.cssText = 'display:inline-block;width:0;height:0';
        text.append(probe);
        link.append(text);
        const linkBaseline = probe.getBoundingClientRect().bottom;
        text.remove();
        const box = svg.getBoundingClientRect();
        return {
          width: box.width,
          height: box.height,
          wordmarkBaseline: box.top + box.height * (880 / 885),
          linkBaseline,
          logoColor: getComputedStyle(svg).color,
          textColor: getComputedStyle(link).getPropertyValue('--text-primary'),
          fill: svg.getAttribute('fill'),
        };
      });
      expect(metrics.height).toBe(22);
      expect(Math.round(metrics.width)).toBe(64);
      expect(Math.abs(metrics.wordmarkBaseline - metrics.linkBaseline)).toBeLessThanOrEqual(1);
      expect(metrics.fill).toBe('currentColor');
      const expected = await page.evaluate((value) => {
        const probe = document.createElement('span');
        probe.style.color = value;
        document.body.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      }, metrics.textColor);
      expect(metrics.logoColor).toBe(expected);
    }
  }
});

test('the head links the icons and the web manifest', async ({ page, request }) => {
  await page.goto(PAGES.home);
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"], link[rel="shortcut icon"]').first()).toHaveAttribute('href', '/birka/favicon.svg');
  await expect(page.locator('link[rel="icon"][sizes="32x32"]')).toHaveAttribute('href', '/birka/favicon.ico');
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/birka/apple-touch-icon.png');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/birka/site.webmanifest');
  const manifest = (await (await request.get('site.webmanifest')).json()) as { icons: { src: string; purpose: string }[] };
  expect(manifest.icons.map((icon) => icon.purpose)).toEqual(['any', 'any', 'maskable']);
  for (const icon of manifest.icons) expect((await request.get(icon.src)).status(), icon.src).toBe(200);
});
