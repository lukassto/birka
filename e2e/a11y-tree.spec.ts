/* eslint-disable @typescript-eslint/no-non-null-assertion -- ids are asserted by the preceding expectation */
import { expect, test } from '@playwright/test';
import { control, gotoDemo, playground } from './helpers';

// The accessibility tree per component state, in all three engines, with no OS permission.
// toMatchAriaSnapshot reads the tree each engine builds from the DOM (roles, names, states).
// aria-activedescendant and the live region are not part of that tree, so they are asserted
// on the DOM next to it: they are what a screen reader follows and speaks.

test.beforeEach(async ({ page }) => {
  await gotoDemo(page);
});

test('closed: labelled combobox, tag list with named remove buttons, empty live region', async ({ page }) => {
  const f = playground(page);
  await expect(f.root).toMatchAriaSnapshot(`
    - text: Your stack
    - list "Selected tags":
      - listitem "React":
        - button "Remove React"
      - listitem "TypeScript":
        - button "Remove TypeScript"
    - combobox "Your stack"
    - status
  `);
  await expect(f.input).toHaveAttribute('aria-expanded', 'false');
  await expect(f.input).toHaveAttribute('aria-autocomplete', 'list');
  await expect(f.input).toHaveAttribute('aria-haspopup', 'listbox');
  await expect(f.status).toHaveText('');
});

test('open: expanded combobox, listbox of named options, create row is an option', async ({ page }) => {
  const f = playground(page);
  await f.input.click();
  await f.input.pressSequentially('jav');
  await expect(f.root).toMatchAriaSnapshot(`
    - combobox "Your stack" [expanded]: jav
    - listbox "Suggestions":
      - option "JavaScript"
      - option "Java"
      - option /Add .jav./
  `);
  await expect(f.input).toHaveAttribute('aria-controls', (await f.listbox.getAttribute('id')) ?? '');
  await expect(f.status).toHaveText(/3 suggestions available/);
  await expect(f.listbox).toHaveAttribute('aria-multiselectable', 'true');
});

test('active option: aria-activedescendant names the option, with position and set size', async ({ page }) => {
  const f = playground(page);
  await f.input.click();
  await f.input.pressSequentially('jav');
  await expect(f.options).toHaveCount(3);
  await f.input.press('ArrowDown');
  const first = f.options.nth(0);
  await expect(f.input).toHaveAttribute('aria-activedescendant', (await first.getAttribute('id')) ?? '');
  await expect(first).toHaveAttribute('aria-posinset', '1');
  await expect(first).toHaveAttribute('aria-setsize', '3');
  await f.input.press('ArrowDown');
  const second = f.options.nth(1);
  await expect(f.input).toHaveAttribute('aria-activedescendant', (await second.getAttribute('id')) ?? '');
  await expect(second).toHaveAttribute('aria-posinset', '2');
  // DOM focus never leaves the input: the screen reader follows aria-activedescendant.
  await expect(f.input).toBeFocused();
});

test('Enter adds the tag: chip in the tree, announcement with the count, popup closed', async ({ page }) => {
  const f = playground(page);
  await f.input.click();
  await f.input.pressSequentially('jav');
  await f.input.press('ArrowDown');
  await f.input.press('Enter');
  await expect(f.root).toMatchAriaSnapshot(`
    - list "Selected tags":
      - listitem "React"
      - listitem "TypeScript"
      - listitem "JavaScript":
        - button "Remove JavaScript"
  `);
  await expect(f.status).toHaveText('JavaScript added. 3 tags.');
});

test('Backspace on an empty draft selects the last tag and announces it, a second press removes it', async ({ page }) => {
  const f = playground(page);
  await f.input.click();
  await f.input.press('Backspace');
  await expect(f.status).toHaveText('TypeScript selected. Press Backspace again to remove.');
  await expect(f.chips.last()).toHaveAttribute('data-selected', '');
  await f.input.press('Backspace');
  await expect(f.status).toHaveText('TypeScript removed. 1 tag.');
  await expect(f.root).toMatchAriaSnapshot(`
    - list "Selected tags":
      - listitem "React"
  `);
  await expect(f.input).toBeFocused();
});

test('remove button in the tree has a localized name and removes the tag', async ({ page }) => {
  const f = playground(page);
  await f.root.getByRole('button', { name: 'Remove React' }).click();
  await expect(f.status).toHaveText('React removed. 1 tag.');
  await expect(f.chips).toHaveCount(1);
});

test('maxTags: the limit text is linked to the input and announced', async ({ page }) => {
  const f = playground(page);
  await control(page, 'maxTags').fill('3');
  await f.input.click();
  await f.input.pressSequentially('rust');
  await f.input.press('Enter');
  await expect(f.chips).toHaveCount(3);
  await expect(f.root).toHaveAttribute('data-max-reached', '');
  const limit = f.root.locator('[data-ti-limit]');
  await expect(limit).toHaveText('Maximum of 3 tags reached.');
  await expect(f.input).toHaveAttribute('aria-describedby', new RegExp((await limit.getAttribute('id'))!));
});

test('async: busy listbox while loading, error text in the live region on failure', async ({ page }) => {
  const f = playground(page);
  await control(page, 'suggestions').selectOption('async');
  await control(page, /Latency/).fill('1500');
  await f.input.click();
  await f.input.pressSequentially('re');
  await expect(f.listbox).toHaveAttribute('aria-busy', 'true');
  await expect(f.status).toHaveText('Loading suggestions');
  await expect(f.options.first()).toBeVisible({ timeout: 5000 });
  await expect(f.listbox).not.toHaveAttribute('aria-busy', 'true');

  await control(page, /Latency/).fill('0');
  await control(page, 'Fail requests').check();
  await f.input.fill('');
  await f.input.pressSequentially('py');
  await expect(f.status).toHaveText('Suggestions could not be loaded');
  await expect(f.input).not.toHaveAttribute('aria-invalid', 'true');
});

for (const [locale, name, remove, status] of [
  ['de', 'Ausgewählte Tags', 'React entfernen', 'React entfernt. 1 Tag.'],
  ['ru', null, null, null],
] as const) {
  test(`locale ${locale}: tree names and live region come from the message catalog`, async ({ page }) => {
    const f = playground(page);
    await control(page, 'locale').selectOption(locale);
    if (locale === 'de') {
      await expect(f.root.getByRole('list', { name })).toBeVisible();
      await f.root.getByRole('button', { name: remove }).first().click();
      await expect(f.status).toHaveText(status);
    } else {
      await expect(f.root.getByRole('list', { name: 'Выбранные теги' })).toBeVisible();
      await f.input.click();
      await f.input.pressSequentially('jav');
      await expect(f.listbox).toHaveAccessibleName('Подсказки');
      await expect(f.status).toHaveText(/подсказ/i);
    }
  });
}

test('readOnly and disabled are exposed to the tree', async ({ page }) => {
  const f = playground(page);
  await control(page, 'readOnly').check();
  await expect(f.input).toHaveAttribute('aria-readonly', 'true');
  await control(page, 'readOnly').uncheck();
  await control(page, 'disabled').check();
  await expect(f.input).toBeDisabled();
  await expect(f.chips.first()).toHaveAttribute('aria-disabled', 'true');
});
