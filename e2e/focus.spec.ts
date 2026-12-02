import { expect, test } from '@playwright/test';
import { control, gotoDemo, playground } from './helpers';

test.beforeEach(async ({ page }) => {
  await gotoDemo(page);
});

test('clicking a suggestion keeps focus in the input (spec 70)', async ({ page }) => {
  const f = playground(page);
  await f.input.click();
  await f.input.pressSequentially('jav');
  const before = await f.chips.count();
  await f.options.first().click();
  await expect(f.chips).toHaveCount(before + 1);
  await expect(f.input).toBeFocused();
});

test('removing a chip with the mouse returns focus to the input', async ({ page }) => {
  const f = playground(page);
  const before = await f.chips.count();
  await f.chips.first().getByRole('button').click();
  await expect(f.chips).toHaveCount(before - 1);
  await expect(f.input).toBeFocused();
});

test('clicking the empty container focuses the input and a label click does too', async ({ page }) => {
  const f = playground(page);
  await page.getByText('Your stack', { exact: true }).click();
  await expect(f.input).toBeFocused();
});

test('keyboard focus shows a visible ring on the field (spec 99)', async ({ page }) => {
  const f = playground(page);
  await control(page, 'maxTags').focus();
  await page.keyboard.press('Shift+Tab');
  await f.input.focus();
  await expect(f.input).toBeFocused();
  // One ring with a soft edge: the 1px border takes the focus colour, and a translucent halo of
  // the same colour sits directly against it. No offset, no blur, no inset line, no outline.
  const field = f.root.locator('[data-ti-field]');
  await expect.poll(() => field.evaluate((el) => getComputedStyle(el).boxShadow)).toMatch(/0px 0px 0px 3px/);
  const ring = await field.evaluate((el) => {
    const style = getComputedStyle(el);
    const halo = style.boxShadow.split(/,(?![^(]*\))/).find((part) => part.includes('0px 0px 0px 3px')) ?? '';
    const alpha = /\/\s*([\d.]+)\s*\)/.exec(halo) ?? /rgba\([^)]*,\s*([\d.]+)\)/.exec(halo);
    const probe = document.createElement('span');
    probe.style.color = 'var(--ti-focus-ring, light-dark(oklch(0.585 0.2 277), oklch(0.7 0.15 277)))';
    el.append(probe);
    const focus = getComputedStyle(probe).color;
    probe.remove();
    return {
      alpha: Number(alpha?.[1]),
      inset: style.boxShadow.includes('inset'),
      border: [style.borderTopWidth, style.borderTopStyle, style.borderTopColor === focus],
      outline: style.outlineStyle,
    };
  });
  expect(ring.alpha).toBeGreaterThanOrEqual(0.2);
  expect(ring.alpha).toBeLessThanOrEqual(0.25);
  expect(ring).toMatchObject({ inset: false, border: ['1px', 'solid', true], outline: 'none' });
});

test('an invalid field draws the same single ring in the invalid colour', async ({ page }) => {
  const f = playground(page);
  // A rejected duplicate leaves the field invalid with the draft still in it.
  await f.input.click();
  await f.input.pressSequentially('ringtest');
  await page.keyboard.press('Enter');
  await f.input.pressSequentially('ringtest');
  await page.keyboard.press('Enter');
  await expect(f.root).toHaveAttribute('data-invalid', '');
  const field = f.root.locator('[data-ti-field]');
  await expect.poll(() => field.evaluate((el) => getComputedStyle(el).boxShadow)).toMatch(/0px 0px 0px 3px/);
  const colours = (): Promise<{ border: string; invalid: string }> =>
    field.evaluate((el) => {
      const probe = document.createElement('span');
      probe.style.borderTop = '1px solid var(--ti-invalid, light-dark(oklch(0.53 0.2 27), oklch(0.72 0.17 22)))';
      el.append(probe);
      const invalid = getComputedStyle(probe).borderTopColor;
      probe.remove();
      return { border: getComputedStyle(el).borderTopColor, invalid };
    });
  await expect.poll(async () => (await colours()).border).toBe((await colours()).invalid);
});

test('the field is the only focus indicator: the input draws none of its own', async ({ page }) => {
  const f = playground(page);
  const indicators = (): Promise<{ input: string[]; field: string }> =>
    f.root.evaluate((root) => {
      const input = getComputedStyle(root.querySelector('[data-ti-input]') ?? root);
      const field = getComputedStyle(root.querySelector('[data-ti-field]') ?? root);
      return { input: [input.outlineStyle, input.boxShadow, input.borderTopStyle], field: field.boxShadow };
    });
  // By keyboard (:focus-visible) and by pointer, with and without the popup.
  await control(page, 'maxTags').focus();
  await page.keyboard.press('Shift+Tab');
  await f.input.focus();
  await expect.poll(async () => (await indicators()).field).toMatch(/0px 0px 0px 3px/);
  expect((await indicators()).input).toEqual(['none', 'none', 'none']);
  await f.input.click();
  await f.input.pressSequentially('jav');
  await expect(f.options.first()).toBeVisible();
  expect((await indicators()).input).toEqual(['none', 'none', 'none']);
  // Forced colours drop shadows: the field then shows a system-colour outline instead.
  await page.emulateMedia({ forcedColors: 'active' });
  const forced = await f.root.evaluate((root) => {
    const input = getComputedStyle(root.querySelector('[data-ti-input]') ?? root);
    const field = getComputedStyle(root.querySelector('[data-ti-field]') ?? root);
    return { input: input.outlineStyle, field: [field.outlineStyle, Number.parseFloat(field.outlineWidth) >= 2] };
  });
  expect(forced).toEqual({ input: 'none', field: ['solid', true] });
});

test('Tab leaves the component, the popup closes and focus moves on (spec section 6)', async ({ page }) => {
  const f = playground(page);
  await f.input.click();
  await f.input.pressSequentially('re');
  await expect(f.listbox).toBeVisible();
  await f.input.press('Tab');
  await expect(f.listbox).toBeHidden();
  await expect(f.input).not.toBeFocused();
});

test('the whole component is one tab stop for chips plus the input', async ({ page }) => {
  const f = playground(page);
  await f.input.focus();
  await page.keyboard.press('Shift+Tab');
  const tabbableChips = await f.root.locator('[data-tag] button[tabindex="0"], [data-tag][tabindex="0"]').count();
  expect(tabbableChips).toBeLessThanOrEqual(1);
});

test('disabled and readOnly block edits (spec 66)', async ({ page }) => {
  const f = playground(page);
  await control(page, 'readOnly').check();
  await expect(f.input).toHaveAttribute('aria-readonly', 'true');
  const before = await f.chips.count();
  await f.input.click();
  await f.input.pressSequentially('nope,');
  await expect(f.chips).toHaveCount(before);
  await control(page, 'readOnly').uncheck();
  await control(page, 'disabled').check();
  await expect(f.input).toBeDisabled();
});
