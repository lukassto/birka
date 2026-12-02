import { expect, test, type Page } from '@playwright/test';
import { chipLabels, control, field, gotoDemo, gotoHome, hydrated, paste, playground } from './helpers';

const hero = (page: Page) => field(page, '#hero-input');
const optionTexts = async (page: Page, selector: string) =>
  (await page.locator(selector).allInnerTexts()).map((text) => text.trim());

test.describe('landing page hero', () => {
  test('the preview shows exactly the options the real list opens with, in the same place', async ({ page }) => {
    await gotoHome(page);
    const f = hero(page);
    const stage = page.getByTestId('hero-stage');
    const slot = page.getByTestId('hero-popup-slot');
    const preview = page.getByTestId('hero-preview');
    await expect(preview).toBeVisible();
    const previewLabels = await optionTexts(page, '[data-testid="hero-preview"] [data-option]');
    const [stageBefore, previewBox] = await Promise.all([stage.boundingBox(), preview.locator('[data-ti-popup]').boundingBox()]);

    await f.input.focus();
    await expect(f.listbox).toBeVisible();
    await expect(preview).toBeHidden();
    expect(await optionTexts(page, '#hero-input [role="option"]')).toEqual(previewLabels);

    const [stageAfter, slotBox, popupBox] = await Promise.all([stage.boundingBox(), slot.boundingBox(), f.popup.boundingBox()]);
    expect(stageAfter).toEqual(stageBefore); // opening the list moves and resizes nothing
    if (!slotBox || !popupBox || !previewBox) throw new Error('hero boxes missing');
    expect(popupBox.y).toBeGreaterThanOrEqual(slotBox.y - 1);
    expect(popupBox.y + popupBox.height).toBeLessThanOrEqual(slotBox.y + slotBox.height + 1);
    expect(Math.abs(popupBox.y - previewBox.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(popupBox.height - previewBox.height)).toBeLessThanOrEqual(1);
  });

  test('the preview is inert and a click on the stage focuses the real input', async ({ page }) => {
    await gotoHome(page);
    const preview = page.getByTestId('hero-preview');
    await expect(preview).toHaveAttribute('aria-hidden', 'true');
    await expect(preview).toHaveAttribute('inert', '');
    await page.getByTestId('hero-popup-slot').click({ position: { x: 40, y: 40 } });
    await expect(hero(page).input).toBeFocused();
  });

  test('the hero field works: pick with the keyboard, paste a list', async ({ page }) => {
    await gotoHome(page);
    const f = hero(page);
    await f.input.click();
    await f.input.pressSequentially('re');
    await f.input.press('ArrowDown');
    await f.input.press('Enter');
    await expect(f.chips).toHaveCount(3);
    await paste(f.input, 'a, b');
    await expect(f.chips).toHaveCount(5);
  });

  test('the list never covers the headline', async ({ page }) => {
    await gotoHome(page);
    const f = hero(page);
    await f.input.click();
    await f.input.pressSequentially('re');
    await expect(f.listbox).toBeVisible();
    const [list, h1] = await Promise.all([f.listbox.boundingBox(), page.locator('#hero-title').boundingBox()]);
    if (!list || !h1) throw new Error('boxes missing');
    const overlaps = list.x < h1.x + h1.width && list.x + list.width > h1.x && list.y < h1.y + h1.height && list.y + list.height > h1.y;
    expect(overlaps).toBe(false);
  });

  test('install tabs switch the command without moving anything and remember the choice', async ({ page }) => {
    await gotoHome(page);
    const install = page.getByTestId('install').first();
    const command = install.locator('code[data-active]');
    await expect(command).toHaveText('npm install birka');
    const before = await install.boundingBox();
    await install.getByRole('tab', { name: 'pnpm' }).click();
    await expect(command).toHaveText('pnpm add birka');
    expect(await install.boundingBox()).toEqual(before);
    await install.getByRole('tab', { name: 'pnpm' }).press('ArrowRight');
    await expect(command).toHaveText('yarn add birka');
    await expect(install.getByRole('tab', { name: 'yarn' })).toBeFocused();
    await page.reload();
    await expect(page.getByTestId('install').first().locator('code[data-active]')).toHaveText('yarn add birka');
  });

  test('copy gives inline and announced feedback (Chromium clipboard)', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'clipboard permissions are Chromium only');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await gotoHome(page);
    const button = page.getByTestId('install').first().getByRole('button', { name: 'Copy install command' });
    await button.click();
    await expect(button).toHaveAttribute('data-copied', '');
    await expect(page.getByTestId('toast')).toContainText('Install command copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('npm install birka');
  });

  test('the copied sample pastes into three tags (Chromium clipboard)', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'clipboard permissions are Chromium only');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await gotoHome(page);
    await page.getByTestId('paste-demo').scrollIntoViewIfNeeded();
    await hydrated(page, '#paste-input-input');
    await page.getByRole('button', { name: 'Copy sample' }).click();
    await expect(page.getByTestId('toast')).toContainText('Sample copied');
    const f = field(page, '#paste-input');
    await f.input.click();
    await page.keyboard.press('ControlOrMeta+v');
    await expect(f.chips).toHaveCount(4);
    expect((await chipLabels(f)).slice(-3).map((t) => t.replace(/\s*×$/, ''))).toEqual(['design', 'testing', 'performance']);
  });

  test('the page states only what is verified', async ({ page }) => {
    await gotoHome(page);
    const text = await page.locator('main').innerText();
    for (const phrase of ['Not tested', 'not tested', 'not in 1.0', 'How it compares', 'battle tested']) expect(text).not.toContain(phrase);
    expect(text).not.toMatch(/\u2014| \u2013 /);
    await expect(page.locator('#verified')).toContainText('axe-core');
  });
});

test.describe('hero on a phone', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });

  test('headline, install and the demo follow each other, and the list stays below the headline', async ({ page }) => {
    await gotoHome(page);
    const f = hero(page);
    const [h1, install, demo] = await Promise.all([
      page.locator('#hero-title').boundingBox(),
      page.getByTestId('install').first().boundingBox(),
      page.getByTestId('hero-stage').boundingBox(),
    ]);
    expect(h1 && install && demo && h1.y < install.y && install.y < demo.y).toBe(true);
    await f.input.tap();
    await f.input.pressSequentially('re');
    const list = await f.listbox.boundingBox();
    expect(list && h1 && list.y >= h1.y + h1.height).toBe(true);
  });
});

test('reaching maxTags shows a toast in the playground', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  await control(page, 'maxTags').fill('3');
  await f.input.click();
  await f.input.pressSequentially('x,');
  await expect(f.chips).toHaveCount(3);
  await expect(page.getByTestId('toast')).toContainText('Maximum of 3 tags reached');
  await expect(f.root.locator('[data-ti-limit]')).toContainText(/maximum/i); // inline message from the library
});

test('the focus ring uses the site focus colour', async ({ page }) => {
  await gotoDemo(page);
  const f = playground(page);
  await f.input.focus();
  const accent = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--focus-ring)';
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  // The focused field takes the focus colour as its border; the soft ring is mixed from it.
  const field = f.root.locator('[data-ti-field]');
  await expect.poll(() => field.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe(accent);
});
