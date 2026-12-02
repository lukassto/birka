import { expect, test } from '@playwright/test';
import { chipLabels, gotoDemo, playground } from './helpers';

// Chromium only (the config runs this file in the chromium project): a real IME session through
// the DevTools protocol, Input.imeSetComposition and friends.
const IME_KEY_CODE = 229;
/** Longer than the library's 30 ms Enter guard after compositionend, with margin for CI jitter. */
const PAST_GUARD_MS = 150;

test.describe('real IME through CDP', () => {
  test('Enter during composition does not commit, Enter after composition does (spec 93, 34, 39, 40)', async ({ page }) => {
    await gotoDemo(page);
    const f = playground(page);
    const cdp = await page.context().newCDPSession(page);
    await f.input.click();
    const before = await f.chips.count();

    await cdp.send('Input.imeSetComposition', { text: 'にほん', selectionStart: 3, selectionEnd: 3 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: IME_KEY_CODE });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await expect(f.chips).toHaveCount(before);

    await cdp.send('Input.insertText', { text: '日本' });
    await expect(f.input).toHaveValue('日本');
    await page.waitForTimeout(PAST_GUARD_MS);
    await f.input.press('Enter');
    await expect(f.chips).toHaveCount(before + 1);
    expect((await chipLabels(f)).some((t) => t.includes('日本'))).toBe(true);
  });

  test('a comma during composition is not a delimiter (spec section 11)', async ({ page }) => {
    await gotoDemo(page);
    const f = playground(page);
    const cdp = await page.context().newCDPSession(page);
    await f.input.click();
    const before = await f.chips.count();
    await cdp.send('Input.imeSetComposition', { text: 'ka,', selectionStart: 3, selectionEnd: 3 });
    await expect(f.chips).toHaveCount(before);
    await expect(f.input).toHaveValue('ka,');
  });

  test('ArrowDown and Escape during composition belong to the IME candidate window', async ({ page }) => {
    await gotoDemo(page);
    const f = playground(page);
    const cdp = await page.context().newCDPSession(page);
    await f.input.click();
    await f.input.pressSequentially('Ja');
    await expect(f.listbox).toBeVisible();
    await cdp.send('Input.imeSetComposition', { text: 'ば', selectionStart: 1, selectionEnd: 1 });
    for (const code of ['ArrowDown', 'Escape']) {
      await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: code, code, windowsVirtualKeyCode: IME_KEY_CODE });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: code, code, windowsVirtualKeyCode: IME_KEY_CODE });
    }
    await expect(f.input).not.toHaveAttribute('aria-activedescendant', /.+/);
    await expect(f.input).toHaveValue('Jaば');
    await expect(f.listbox).toBeVisible();
  });
});
