import { expect, test } from '@playwright/test';
import { control, paste } from '../helpers';
import { eventLog, expectNoAxeViolations, openWith, tagLabels } from './support';

// The three state reducer recipes of docs/how-to/state-reducer.md on the real site.

test('block duplicates: the tag is refused with the own message, shown and announced', async ({ page }) => {
  const f = await openWith(page);
  await control(page, 'stateReducer').selectOption('block-duplicates');
  await f.input.click();
  await f.input.pressSequentially('REACT');
  await f.input.press('Enter');
  const message = 'REACT: already on the list, in any spelling.';
  await expect(f.root.locator('[data-ti-error]')).toHaveText(message);
  await expect(f.status).toHaveText(message);
  await expect(f.input).toHaveAttribute('aria-invalid', 'true');
  await expect(f.input).toHaveValue('REACT');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript']);
  await expect(eventLog(page)).toHaveCount(0);
  await expectNoAxeViolations(page);
  await f.input.fill('');
  await paste(f.input, 'Vue, typescript, vue, Go');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Vue', 'Go']);
  await expect(eventLog(page)).toHaveText(['onChange paste +Vue, Go']);
  await expect(f.root.locator('[data-ti-error]')).toHaveText('typescript, vue: already on the list, in any spelling.');
});

test('upper case: typed text and picked suggestions become upper case, events and speech included', async ({ page }) => {
  const f = await openWith(page);
  await control(page, 'stateReducer').selectOption('upper-case');
  await f.input.click();
  await f.input.pressSequentially('vue,');
  await expect(tagLabels(f)).toHaveText(['REACT', 'TYPESCRIPT', 'VUE']);
  await expect(f.status).toHaveText('VUE added. 3 tags.');
  await expect(eventLog(page).first()).toHaveText('onChange add +VUE');
  await f.input.pressSequentially('sve');
  await f.options.first().click();
  await expect(tagLabels(f)).toHaveText(['REACT', 'TYPESCRIPT', 'VUE', 'SVELTE']);
  await expect(f.root.getByRole('button', { name: 'Remove SVELTE' })).toBeVisible();
});

test('keep open: the list stays open after Enter and after a click, and closes with Escape', async ({ page }) => {
  const f = await openWith(page);
  await control(page, 'stateReducer').selectOption('keep-open');
  await f.input.click();
  await f.input.pressSequentially('re');
  await f.input.press('ArrowDown');
  await f.input.press('Enter');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Redux']);
  await expect(f.input).toHaveAttribute('aria-expanded', 'true');
  await f.options.first().click();
  await expect(tagLabels(f)).toHaveCount(4);
  await expect(f.input).toHaveAttribute('aria-expanded', 'true');
  await expect(f.input).toBeFocused();
  await f.input.press('Escape');
  await expect(f.input).toHaveAttribute('aria-expanded', 'false');
});

test('without a reducer the same selection closes the list', async ({ page }) => {
  const f = await openWith(page);
  await f.input.click();
  await f.input.pressSequentially('re');
  await f.input.press('ArrowDown');
  await f.input.press('Enter');
  await expect(f.input).toHaveAttribute('aria-expanded', 'false');
});
