import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8');

/** The stylesheet alone on bare markup: no demo theme and no `--ti-*` variable is set. */
const html = (rootAttrs: string, inputAttrs = ''): string =>
  `<!doctype html><html><head><style>html{font-size:16px;line-height:normal}${css}</style></head><body>` +
  `<div data-ti-root ${rootAttrs}><div data-ti-box><div data-ti-field><ul data-ti-tags><li data-tag tabindex="0">a</li></ul>` +
  `<input data-ti-input ${inputAttrs}></div></div></div></body></html>`;

test('the default font size and line height apply without any --ti-font variable', async ({ page }) => {
  await page.setContent(html(''));
  const font = await page.locator('[data-ti-root]').evaluate((el) => {
    const style = getComputedStyle(el);
    return { size: style.fontSize, line: Number.parseFloat(style.lineHeight), family: style.fontFamily };
  });
  expect(font.size).toBe('14px');
  expect(font.line).toBeCloseTo(20.02, 1);
  // The family is inherited from the page.
  expect(font.family).toBe(await page.locator('body').evaluate((el) => getComputedStyle(el).fontFamily));
});

test('a read-only field keeps its focus ring', async ({ page }) => {
  await page.setContent(html('data-readonly', 'readonly'));
  const field = page.locator('[data-ti-field]');
  expect(await field.evaluate((el) => getComputedStyle(el).boxShadow)).toBe('none');
  await page.locator('[data-ti-input]').focus();
  await expect.poll(() => field.evaluate((el) => getComputedStyle(el).boxShadow)).toMatch(/0px 0px 0px 3px/);
});
