import { expect, test } from '@playwright/test';
import { chipLabels, gotoDemo, playground } from './helpers';
import {
  end,
  enterAfterEnd229,
  enterComposing,
  enterPlain,
  key,
  processKey,
  runIme,
  start,
  update,
  wait,
} from './support/ime';

// Firefox and WebKit have no IME API in Playwright, so they get the documented event order
// synthesised (support/ime.ts). The same flows also run in Chromium, next to the real-IME CDP flows
// in ime-cdp.spec.ts, which shows the synthesis matches what a real IME produces.

const IME_KEY_CODE = 229;
/** Longer than the library's 30 ms Enter guard after compositionend, with margin for CI jitter. */
const PAST_GUARD_MS = 150;

test.describe('composition event order (all engines)', () => {
  test.beforeEach(async ({ page }) => {
    await gotoDemo(page);
  });

  test('Japanese, Chromium/Firefox order: Enter that commits the conversion never adds a tag', async ({ page }) => {
    const f = playground(page);
    await f.input.click();
    const before = await f.chips.count();
    const { events } = await runIme(f.input, [
      processKey(),
      start(),
      update('に'),
      update('にほ'),
      update('にほん'),
      // Space converts to a candidate, still composing.
      key('keydown', ' ', IME_KEY_CODE, true),
      update('日本'),
      // Enter commits the conversion: keydown first, compositionend after.
      enterComposing(),
      end('日本'),
      key('keyup', 'Enter', 13, false),
    ]);
    expect(events).toContain('keydown:Enter:229:true');
    await expect(f.input).toHaveValue('日本');
    await expect(f.chips).toHaveCount(before);
    await page.waitForTimeout(PAST_GUARD_MS);
    await f.input.press('Enter');
    await expect(f.chips).toHaveCount(before + 1);
    expect((await chipLabels(f)).some((t) => t.includes('日本'))).toBe(true);
  });

  test('Safari order: compositionend first, then keydown Enter with keyCode 229 and isComposing false', async ({ page }) => {
    const f = playground(page);
    await f.input.click();
    const before = await f.chips.count();
    await runIme(f.input, [start(), update('にほん'), update('日本'), end('日本'), enterAfterEnd229()]);
    await expect(f.input).toHaveValue('日本');
    await expect(f.chips).toHaveCount(before);
    await page.waitForTimeout(PAST_GUARD_MS);
    await f.input.press('Enter');
    await expect(f.chips).toHaveCount(before + 1);
  });

  test('Safari order, keyCode 13 variant: Enter right after compositionend is swallowed by the 30 ms guard', async ({ page }) => {
    const f = playground(page);
    await f.input.click();
    const before = await f.chips.count();
    const { events } = await runIme(f.input, [start(), update('日本'), end('日本'), enterPlain()]);
    expect(events.at(-1)).toBe('keydown:Enter:13:false:prevented');
    await expect(f.chips).toHaveCount(before);
    await expect(f.input).toHaveValue('日本');
  });

  test('guard window: an Enter after the guard commits, an Enter inside it does not (30 ms)', async ({ page }) => {
    const f = playground(page);
    await f.input.click();
    const before = await f.chips.count();
    const { events } = await runIme(f.input, [
      start(),
      end('日本'),
      enterPlain(), // 0 ms after compositionend, inside the guard
      wait(PAST_GUARD_MS),
      enterPlain(), // well after the guard
    ]);
    expect(events.filter((e) => e.startsWith('keydown:Enter'))).toEqual([
      'keydown:Enter:13:false:prevented',
      'keydown:Enter:13:false:prevented',
    ]);
    await expect(f.chips).toHaveCount(before + 1);
    expect((await chipLabels(f)).some((t) => t.includes('日本'))).toBe(true);
  });

  test('Chinese pinyin: comma, Enter and Space during composition are not library commands', async ({ page }) => {
    const f = playground(page);
    await f.input.click();
    const before = await f.chips.count();
    await runIme(f.input, [
      processKey(),
      start(),
      update('ni'),
      // Pinyin allows an apostrophe as a syllable separator; a comma may toggle candidate pages.
      update("ni'hao"),
      key('keydown', ',', IME_KEY_CODE, true),
      update("ni'hao,"),
      // Enter in pinyin commits the raw letters, still isComposing.
      enterComposing(),
      end("ni'hao,"),
    ]);
    await expect(f.chips).toHaveCount(before);
    await expect(f.input).toHaveValue("ni'hao,");
  });

  test('Chinese: Space selects the candidate and the committed text is then a normal draft', async ({ page }) => {
    const f = playground(page);
    await f.input.click();
    const before = await f.chips.count();
    await runIme(f.input, [
      start(),
      update('nihao'),
      key('keydown', ' ', IME_KEY_CODE, true),
      end('你好'),
      key('keyup', ' ', 32, false),
    ]);
    await expect(f.input).toHaveValue('你好');
    await expect(f.chips).toHaveCount(before);
    await page.waitForTimeout(PAST_GUARD_MS);
    await f.input.press('Enter');
    await expect(f.chips).toHaveCount(before + 1);
    expect((await chipLabels(f)).some((t) => t.includes('你好'))).toBe(true);
  });

  test('Korean: syllable boundaries (compositionend then compositionstart) and the double Enter do not add tags early', async ({ page }) => {
    const f = playground(page);
    await f.input.click();
    const before = await f.chips.count();
    await runIme(f.input, [
      processKey(),
      start(),
      update('ㅎ'),
      update('하'),
      update('한'),
      // Typing ㄱ closes the syllable 한 and opens ㄱ: end and start back to back.
      end('한'),
      start(),
      update('ㄱ'),
      update('그'),
      update('글'),
      // Enter on the last syllable: Chrome on macOS reports it composing, then a second Enter after the end.
      enterComposing(),
      end('글'),
      enterAfterEnd229(),
      enterPlain(),
    ]);
    await expect(f.input).toHaveValue('한글');
    await expect(f.chips).toHaveCount(before);
    await page.waitForTimeout(PAST_GUARD_MS);
    await f.input.press('Enter');
    await expect(f.chips).toHaveCount(before + 1);
    expect((await chipLabels(f)).some((t) => t.includes('한글'))).toBe(true);
  });

  test('ArrowDown during composition does not move the highlight in the popup', async ({ page }) => {
    const f = playground(page);
    await f.input.click();
    await f.input.pressSequentially('Ja');
    await expect(f.listbox).toBeVisible();
    await runIme(f.input, [start(), update('ば'), key('keydown', 'ArrowDown', IME_KEY_CODE, true), key('keydown', 'Escape', IME_KEY_CODE, true)]);
    await expect(f.input).not.toHaveAttribute('aria-activedescendant', /.+/);
    await expect(f.input).toHaveValue('Jaば');
  });

  test('a blur during composition does not commit the half-typed text', async ({ page }) => {
    const f = playground(page);
    await f.input.click();
    const before = await f.chips.count();
    await runIme(f.input, [start(), update('にほ')]);
    await f.input.evaluate((el) => { (el as HTMLInputElement).blur(); });
    await expect(f.chips).toHaveCount(before);
  });
});
