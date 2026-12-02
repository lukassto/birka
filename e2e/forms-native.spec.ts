import { expect, test } from '@playwright/test';
import { field } from './helpers';
import { mountFixture } from './support/fixture';

test.beforeEach(async ({ page }) => {
  await mountFixture(page, 'suggestions-app.tsx', 'SuggestionsFixture');
});

const result = '[data-result]';

test('required: the catalogue message is set before the first submit, blocks it, and clears with a tag', async ({ page }) => {
  const f = field(page, '#req');
  await f.chips.first().getByRole('button').click();
  await expect(f.chips).toHaveCount(0);
  // Already set on the text input, without any submit attempt: the browser's message never
  // shows a stale or default text, and there is no hidden stand-in that could take the focus.
  const state = () =>
    f.input.evaluate((el: HTMLInputElement) => ({
      message: el.validationMessage,
      custom: el.validity.customError,
      valid: el.validity.valid,
      matchesInvalid: el.matches(':invalid'),
    }));
  expect(await state()).toEqual({ message: 'Add at least one tag.', custom: true, valid: false, matchesInvalid: true });

  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator(result)).toHaveText('');
  await expect(f.input).toBeFocused();
  await expect(f.root.locator('[data-ti-validity]')).toHaveCount(0);
  expect(await page.locator('#the-form').evaluate((el: HTMLFormElement) => el.checkValidity())).toBe(false);

  await f.input.pressSequentially('Vite');
  await f.input.press('Enter');
  expect(await state()).toEqual({ message: '', custom: false, valid: true, matchesInvalid: false });
  // Firefox on Linux keeps the bubble of the blocked submit open below the input while the input
  // has the focus, and the bubble swallows a click on the button under it. Leaving the input
  // closes it, as a user does by moving to the button.
  await f.input.blur();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator(result)).toHaveText('{"skills":["Vite"],"extern":["x"]}');
});

test('the form attribute submits and validates a component outside of the form', async ({ page }) => {
  const outside = field(page, '#extern');
  await outside.input.click();
  await outside.input.pressSequentially('y,draft');
  // Close the popup: at the page bottom it opens upwards and would cover the button.
  await outside.input.press('Escape');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator(result)).toHaveText('{"skills":["React"],"extern":["x","y"]}');
  const owner = await outside.input.evaluate((el: HTMLInputElement) => el.form?.id);
  expect(owner).toBe('the-form');
});

test('the reset button and form.reset() restore both fields, the outside one included', async ({ page }) => {
  const [inside, outside] = [field(page, '#req'), field(page, '#extern')];
  const labels = (f: typeof inside) => f.chips.locator('[data-ti-tag-label]');
  await inside.input.click();
  await inside.input.pressSequentially('a,b,draft');
  await outside.input.click();
  await outside.input.pressSequentially('y,');
  await expect(labels(inside)).toHaveText(['React', 'a', 'b']);
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(labels(inside)).toHaveText(['React']);
  await expect(inside.input).toHaveValue('');
  await expect(labels(outside)).toHaveText(['x']);

  await inside.input.click();
  await inside.input.pressSequentially('c,');
  await expect(labels(inside)).toHaveText(['React', 'c']);
  await page.locator('#the-form').evaluate((el: HTMLFormElement) => {
    el.reset();
  });
  await expect(labels(inside)).toHaveText(['React']);
  const values = await page
    .locator('#the-form')
    .evaluate((el: HTMLFormElement) => new FormData(el).getAll('skills'));
  expect(values).toEqual(['React']);
});

test('Enter in the text input of an outside component submits its form when the draft is empty', async ({ page }) => {
  const outside = field(page, '#extern');
  await outside.input.click();
  await outside.input.press('Escape');
  await outside.input.press('Enter');
  await expect(page.locator(result)).toHaveText('{"skills":["React"],"extern":["x"]}');
});
