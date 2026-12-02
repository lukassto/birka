/* eslint-disable @typescript-eslint/no-non-null-assertion -- the element is in the demo markup */
import { expect, test } from '@playwright/test';
import { chipLabels, control, gotoDemo, PAGES, paste, playground, settle } from './helpers';

// Browser-level checks for bugs confirmed in the library review.

test.describe('forced theme from an ancestor (library no longer sets color-scheme)', () => {
  test.use({ colorScheme: 'light' });

  test('data-theme="dark" on html darkens the component even when the OS is light', async ({ page }) => {
    await gotoDemo(page);
    await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); });
    await settle(page);
    const colors = await playground(page).root.evaluate((el) => {
      const field = el.querySelector('[data-ti-field]');
      const input = el.querySelector('[data-ti-input]');
      if (!field || !input) throw new Error('markup missing');
      return { bg: getComputedStyle(field).backgroundColor, fg: getComputedStyle(input).color };
    });
    const channel = (css: string) => css.match(/\d+/g)?.slice(0, 3).map(Number) ?? [255, 255, 255];
    const [br = 255, bg = 255, bb = 255] = channel(colors.bg);
    const [fr = 0, fg = 0, fb = 0] = channel(colors.fg);
    // Dark field, light text: the field is darker than the text.
    expect(br + bg + bb).toBeLessThan(fr + fg + fb);
  });
});

test('Tab as delimiter accepts the highlighted option with the popup open (library rule)', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  await control(page, 'Tab').check();
  await f.input.click();
  await f.input.pressSequentially('jav');
  await f.input.press('ArrowDown');
  const active = await f.input.getAttribute('aria-activedescendant');
  const label = (await page.locator(`[id="${active}"]`).innerText()).trim();
  await f.input.press('Tab');
  expect((await chipLabels(f)).some((t) => t.includes(label))).toBe(true);
  await expect(f.input).toBeFocused();
});

test('Tab as delimiter commits the draft when nothing is highlighted', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  await control(page, 'Tab').check();
  await f.input.click();
  await f.input.pressSequentially('zzz');
  await f.input.press('Tab');
  expect((await chipLabels(f)).some((t) => t.includes('zzz'))).toBe(true);
});

test('readOnly: Ctrl+A then Backspace removes nothing', async ({ page }) => {
  await gotoDemo(page);
  // Playwright's WebKit treats Backspace as "history back" in any input, even a plain
  // <input readonly> with no library involved (verified below). A history entry in the same
  // document keeps that browser action inside the page, so the test checks the library's logic.
  await page.evaluate(() => { history.pushState({}, '', '#readonly'); });
  const f = playground(page);
  await control(page, 'readOnly').check();
  const before = await f.chips.count();
  await f.input.focus();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Delete');
  await expect(f.chips).toHaveCount(before);
});

test('WebKit on macOS navigates back on Backspace in a plain readonly input (browser behaviour, not the library)', async ({ page, browserName }) => {
  await page.goto(`${PAGES.playground}?first`);
  await page.goto(`${PAGES.playground}?second`);
  await page.evaluate(() => {
    const input = document.createElement('input');
    input.id = 'plain-readonly';
    input.readOnly = true;
    input.value = 'abc';
    document.body.prepend(input);
  });
  await page.locator('#plain-readonly').focus();
  await page.keyboard.press('Backspace');
  const wentBack = await page.waitForURL(/\?first|\/birka\/$/, { timeout: 1500 }).then(() => true, () => false);
  // Chromium and Firefox keep the page, WebKit goes back on macOS only: its Linux and Windows
  // builds keep the page too. Pinned so a change in either direction shows up.
  expect(wentBack).toBe(browserName === 'webkit' && process.platform === 'darwin');
});

// A readOnly input consumes Backspace and Delete itself, so no browser default (history back in
// WebKit builds that still have it) can fire.
test('readOnly: the library prevents the default action of Backspace and Delete', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  await control(page, 'readOnly').check();
  await f.input.focus();
  const prevented = await page.evaluate(() => {
    const input = document.querySelector('#pg-input-input')!;
    return ['Backspace', 'Delete'].map((key) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      input.dispatchEvent(event);
      return event.defaultPrevented;
    });
  });
  expect(prevented).toEqual([true, true]);
});

test('paste consumes the typed draft: it becomes the first piece, one onChange (library rule)', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  await f.input.click();
  await f.input.pressSequentially('ab');
  await paste(f.input, 'c, d');
  await expect(f.input).toHaveValue('');
  const labels = (await chipLabels(f)).map((t) => t.replace(/\s*×$/, ''));
  expect(labels.slice(-3)).toEqual(['ab', 'c', 'd']);
  await expect(page.getByTestId('event-log').locator('li').first()).toContainText('onChange paste +ab, c, d');
});

test('an inline async function does not refire on re-render, suggestionsKey does', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  await control(page, 'suggestions').selectOption('async');
  await control(page, /Latency/).fill('0');
  let calls = 0;
  await page.route('**/languages.json*', async (route) => {
    calls += 1;
    await route.continue();
  });
  await f.input.click();
  await f.input.pressSequentially('jav');
  await expect(f.options.first()).toContainText(/java/i);
  expect(calls).toBe(1);
  await control(page, 'RTL').check(); // re-render, new inline function identity
  await control(page, 'RTL').uncheck();
  await page.waitForTimeout(500);
  expect(calls).toBe(1);
  await control(page, /Latency/).fill('100'); // changes suggestionsKey
  await expect.poll(() => calls).toBe(2);
});

test('disabled chips are aria-disabled and out of the tab order', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  await control(page, 'disabled').check();
  const first = f.chips.first();
  await expect(first).toHaveAttribute('aria-disabled', 'true');
  await expect(first).toHaveAttribute('tabindex', '-1');
});
