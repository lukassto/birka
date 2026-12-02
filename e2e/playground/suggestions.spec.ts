import { expect, test } from '@playwright/test';
import { control } from '../helpers';
import { expectNoAxeViolations, openWith, tagLabels } from './support';

// Grouped suggestions, icons and descriptions on the real site.

test('groups: named groups in the declared order, the create row after them', async ({ page }) => {
  const f = await openWith(page, 'groups');
  await f.input.click();
  await f.input.pressSequentially('re');
  await expect(f.listbox.getByRole('group')).toHaveCount(2);
  await expect(f.listbox).toMatchAriaSnapshot(`
    - listbox "Suggestions":
      - group "Frameworks and libraries":
        - option "Redux"
        - option "Remix"
        - option "Relay"
      - group "Data stores":
        - option "Redis"
      - option /Add .re./
  `);
  await expect(f.status).toHaveText(/5 suggestions available/);
});

test('groups: arrow keys only stop on options, Enter picks one, a click on a heading does nothing', async ({ page }) => {
  const f = await openWith(page, 'groups');
  await f.input.click();
  await f.input.pressSequentially('ru');
  const active = () => f.listbox.locator('[data-active]');
  await f.input.press('ArrowDown');
  await expect(active()).toHaveText('Rust');
  await expect(active()).toHaveAttribute('aria-posinset', '1');
  await f.input.press('ArrowDown');
  await expect(active()).toHaveText('Ruby');
  await f.listbox.locator('[data-ti-group-heading]').first().click();
  await expect(f.input).toBeFocused();
  await expect(tagLabels(f)).toHaveCount(2);
  await f.input.press('Enter');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Ruby']);
});

test('icons and descriptions: the option is named by its label and described by its description', async ({ page }) => {
  const f = await openWith(page, 'Icons and descriptions');
  await f.input.click();
  await f.input.pressSequentially('vit');
  const option = f.options.first();
  await expect(option).toHaveAccessibleName('Vite');
  await expect(option).toHaveAccessibleDescription('Bundler');
  await expect(option.locator('[data-ti-icon]')).toHaveAttribute('aria-hidden', 'true');
  await expect(option.locator('[data-ti-icon]')).toHaveText('V');
  await option.click();
  const tag = f.chips.last();
  await expect(tag.locator('[data-ti-tag-label]')).toHaveText('Vite');
  await expect(tag.locator('[data-ti-icon]')).toHaveText('V');
  await expect(f.root.getByRole('button', { name: 'Remove Vite' })).toBeVisible();
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} scheme`, () => {
    test.use({ colorScheme: scheme });

    test('groups with icons and descriptions pass axe with the list open', async ({ page }) => {
      const f = await openWith(page, 'groups', 'Icons and descriptions');
      await f.input.click();
      await f.input.pressSequentially('r');
      await expect(f.listbox).toBeVisible();
      await expectNoAxeViolations(page);
    });
  });
}

test('the list controls only apply to the static list', async ({ page }) => {
  await openWith(page, 'groups');
  await control(page, 'suggestions').selectOption('async');
  await expect(control(page, 'groups')).toBeDisabled();
  await expect(control(page, 'Icons and descriptions')).toBeDisabled();
});
