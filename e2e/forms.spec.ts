import { expect, test } from '@playwright/test';
import { field, gotoRecipes, hydrated, SEL } from './helpers';

test.beforeEach(async ({ page }) => {
  await gotoRecipes(page);
  await hydrated(page, `${SEL.hookInput}-input`);
});

test('submit exposes FormData.getAll in order, reset restores the default (spec 86, 87, 89, 104)', async ({ page }) => {
  const f = field(page, SEL.formInput);
  const form = page.getByTestId('form-recipe');
  await f.input.click();
  await f.input.pressSequentially('testing,');
  await f.input.pressSequentially('draft only');
  await f.input.press('Escape'); // close the popup, the draft text stays and must not be submitted
  await form.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByTestId('form-result')).toHaveText('["forms","testing"]');

  await form.getByRole('button', { name: 'Reset' }).click();
  await expect(f.chips).toHaveCount(1);
  await expect(f.input).toHaveValue('');
  await expect(page.getByTestId('form-result')).toContainText('Nothing submitted');
});

test('hidden inputs carry the values and the visible input has no name (spec 87)', async ({ page }) => {
  const f = field(page, SEL.formInput);
  await expect(f.input).not.toHaveAttribute('name', /.+/);
  const values = await f.root.locator('input[type="hidden"][name="tags"]').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  expect(values).toEqual(['forms']);
});

test('required with zero tags blocks the submit and focuses the field (spec 90)', async ({ page }) => {
  const f = field(page, SEL.formInput);
  const form = page.getByTestId('form-recipe');
  await f.chips.first().getByRole('button').click();
  await expect(f.chips).toHaveCount(0);
  await f.input.press('Escape'); // focus is back in the input and the list is open over the buttons
  await form.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByTestId('form-result')).toContainText('Nothing submitted');
  const invalid = await form.evaluate((el) => !(el as HTMLFormElement).checkValidity());
  expect(invalid).toBe(true);
  await expect(f.input).toBeFocused();
});

test('react-hook-form: invalid under two tags, valid after adding, reset clears (spec 91)', async ({ page }) => {
  const f = field(page, SEL.hookInput);
  const form = page.getByTestId('hook-form-recipe');
  await form.getByRole('button', { name: 'Submit' }).click();
  await expect(form.getByText('Add at least two tags')).toBeVisible();
  await expect(f.input).toBeFocused();
  await f.input.pressSequentially('forms,');
  await f.input.pressSequentially('testing,');
  await form.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByTestId('hook-result')).toHaveText('["forms","testing"]');
  await form.getByRole('button', { name: 'Reset' }).click();
  await expect(f.chips).toHaveCount(0);
});
