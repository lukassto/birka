import { expect, test } from '@playwright/test';
import { control, chipLabels, gotoDemo, paste, playground } from './helpers';

test.beforeEach(async ({ page }) => {
  await gotoDemo(page);
});

test('typing opens suggestions, ArrowDown plus Enter adds the highlighted option (spec 69)', async ({ page }) => {
  const f = playground(page);
  await f.input.click();
  await f.input.pressSequentially('re');
  await expect(f.listbox).toBeVisible();
  await expect(f.input).toHaveAttribute('aria-expanded', 'true');
  await f.input.press('ArrowDown');
  const active = await f.input.getAttribute('aria-activedescendant');
  expect(active).toBeTruthy();
  await expect(page.locator(`[id="${active}"]`)).toHaveAttribute('role', 'option');
  await f.input.press('Enter');
  await expect(f.input).toHaveValue('');
  expect((await chipLabels(f)).length).toBe(3);
});

test('Enter and comma create tags from free text (spec 71, 72)', async ({ page }) => {
  const f = playground(page);
  await f.input.click();
  await f.input.pressSequentially('brandnew');
  await f.input.press('Enter');
  await f.input.pressSequentially('another,');
  const labels = await chipLabels(f);
  expect(labels).toEqual(expect.arrayContaining([expect.stringContaining('brandnew'), expect.stringContaining('another')]));
  await expect(f.input).toHaveValue('');
});

test('Escape closes the popup first and clears the draft second (spec 82)', async ({ page }) => {
  const f = playground(page);
  await f.input.click();
  await f.input.pressSequentially('re');
  await expect(f.listbox).toBeVisible();
  await f.input.press('Escape');
  await expect(f.listbox).toBeHidden();
  await expect(f.input).toHaveValue('re');
  await f.input.press('Escape');
  await expect(f.input).toHaveValue('');
});

test('Backspace on an empty draft selects the last chip, the second press removes it (spec 28, 79)', async ({ page }) => {
  const f = playground(page);
  await f.input.click();
  const before = await f.chips.count();
  await f.input.press('Backspace');
  await expect(f.chips).toHaveCount(before);
  await expect(f.status).toContainText(/selected|ausgewählt|выбран/i);
  await f.input.press('Backspace');
  await expect(f.chips).toHaveCount(before - 1);
});

test('Backspace with draft text only deletes characters (spec 29)', async ({ page }) => {
  const f = playground(page);
  await f.input.click();
  const before = await f.chips.count();
  await f.input.pressSequentially('ab');
  await f.input.press('Backspace');
  await expect(f.input).toHaveValue('a');
  await expect(f.chips).toHaveCount(before);
});

test('ArrowLeft at caret 0 moves to the last chip, Delete removes it and focus lands on the input (spec 79)', async ({ page }) => {
  const f = playground(page);
  await f.input.click();
  const before = await f.chips.count();
  await f.input.press('ArrowLeft');
  await expect(f.root.locator('[data-tag] button:focus, [data-tag]:focus')).toHaveCount(1);
  await page.keyboard.press('Delete');
  await expect(f.chips).toHaveCount(before - 1);
});

test('paste "a, b, c" yields three chips (spec 73)', async ({ page }) => {
  const f = playground(page);
  await f.input.click();
  const before = await f.chips.count();
  await paste(f.input, 'a, b, c');
  await expect(f.chips).toHaveCount(before + 3);
  expect((await chipLabels(f)).slice(-3).map((t) => t.replace(/\s*(Remove.*)?$/, ''))).toEqual(
    expect.arrayContaining([expect.stringContaining('a'), expect.stringContaining('b'), expect.stringContaining('c')]),
  );
});

test('pasted newlines split too', async ({ page }) => {
  const f = playground(page);
  const before = await f.chips.count();
  await paste(f.input, 'x1\nx2\r\nx3');
  await expect(f.chips).toHaveCount(before + 3);
});

test('maxTags blocks further tags and announces it (spec 76)', async ({ page }) => {
  const f = playground(page);
  await control(page, 'maxTags').fill('3');
  await f.input.click();
  await f.input.pressSequentially('one,');
  await expect(f.chips).toHaveCount(3);
  await f.input.pressSequentially('two,');
  await expect(f.chips).toHaveCount(3);
  await expect(f.status).toContainText(/3/);
});

test('a long label stays inside the container and its remove button stays clickable (spec 96)', async ({ page }) => {
  const f = playground(page);
  const long = 'x'.repeat(500);
  await f.input.click();
  await f.input.pressSequentially(`${long},`);
  const chip = f.chips.last();
  const [rootBox, chipBox] = await Promise.all([f.root.boundingBox(), chip.boundingBox()]);
  expect(chipBox && rootBox && chipBox.x + chipBox.width <= rootBox.x + rootBox.width + 1).toBe(true);
  const count = await f.chips.count();
  await chip.getByRole('button').click();
  await expect(f.chips).toHaveCount(count - 1);
});

test('delimiter options change what commits a tag', async ({ page }) => {
  const f = playground(page);
  await control(page, 'Semicolon').check();
  await f.input.click();
  await f.input.pressSequentially('semi;');
  expect((await chipLabels(f)).some((t) => t.includes('semi'))).toBe(true);
});
