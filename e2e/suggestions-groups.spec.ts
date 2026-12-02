import AxeBuilder from '@axe-core/playwright';
import type { Locator } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { field } from './helpers';
import { mountFixture } from './support/fixture';

test.beforeEach(async ({ page }) => {
  await mountFixture(page, 'suggestions-app.tsx', 'SuggestionsFixture');
});

/** Label of the option that `aria-activedescendant` points at. */
async function activeLabel(input: Locator): Promise<string> {
  const id = (await input.getAttribute('aria-activedescendant')) ?? '';
  return input.page().locator(`[id="${id}"] [data-ti-option-label]`).innerText();
}

test('the accessibility tree has named groups with their options inside the listbox', async ({ page }) => {
  const f = field(page, '#grouped');
  await f.input.click();
  await expect(f.listbox).toMatchAriaSnapshot(`
    - listbox "Suggestions":
      - option "Aqua"
      - group "Vegetables 3 suggestions":
        - text: Vegetables 3 suggestions
        - option "Artichoke"
        - option "Asparagus" [disabled]
        - option "Aubergine"
      - group "Fruits 3 of 4":
        - text: Fruits 3 of 4
        - option "Apple"
        - option "Apricot"
        - option "Avocado"
  `);
  // The description is not part of the name, it is the accessible description.
  await expect(f.root.getByRole('option', { name: 'Apple', exact: true })).toHaveAccessibleDescription('Crisp and sweet');
});

test('arrow keys skip headings and disabled options, and wrap', async ({ page }) => {
  const f = field(page, '#grouped');
  await f.input.click();
  const seen: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    await f.input.press('ArrowDown');
    seen.push(await activeLabel(f.input));
  }
  expect(seen).toEqual(['Aqua', 'Artichoke', 'Aubergine', 'Apple', 'Apricot', 'Avocado', 'Aqua']);
  await f.input.press('ArrowDown');
  await f.input.press('Enter');
  await expect(f.chips.locator('[data-ti-tag-label]')).toHaveText(['Artichoke']);
});

test('a click on a heading selects nothing and keeps the popup and the focus', async ({ page }) => {
  const f = field(page, '#grouped');
  await f.input.click();
  await f.root.locator('[data-ti-group-heading]').first().click();
  await expect(f.chips).toHaveCount(0);
  await expect(f.input).toBeFocused();
  await expect(f.input).toHaveAttribute('aria-expanded', 'true');
  await f.root.getByRole('option', { name: 'Apricot' }).click();
  await expect(f.chips.locator('[data-ti-tag-label]')).toHaveText(['Apricot']);
});

test('typing filters inside groups, keeps the group order and updates the counts', async ({ page }) => {
  const f = field(page, '#grouped');
  await f.input.click();
  await f.input.pressSequentially('a');
  await expect(f.root.getByRole('group')).toHaveCount(2);
  await f.input.pressSequentially('p');
  await expect(f.root.getByRole('group')).toHaveCount(1);
  await expect(f.root.getByRole('group', { name: 'Fruits 2 suggestions' })).toBeVisible();
  await expect(f.options.locator('[data-ti-option-label]')).toHaveText(['Apple', 'Apricot', 'Add "ap"']);
});

test('headings are laid out above their options, and the heading is not an option', async ({ page }) => {
  const f = field(page, '#grouped');
  await f.input.click();
  const heading = f.root.locator('[data-ti-group-heading]').first();
  const first = f.root.getByRole('option', { name: 'Artichoke' });
  const [h, o] = [await heading.boundingBox(), await first.boundingBox()];
  expect(h && o && h.y + h.height <= o.y + 1).toBe(true);
  await expect(heading).not.toHaveAttribute('aria-selected', /.*/);
  await expect(heading.locator('[data-ti-group-count]')).toHaveText('3 suggestions');
});

test('axe finds nothing in the open grouped popup, custom headings included', async ({ page }) => {
  for (const id of ['#grouped', '#custom']) {
    const f = field(page, id);
    await f.input.click();
    await f.input.press('ArrowDown');
    await expect(f.listbox).toBeVisible();
    const results = await new AxeBuilder({ page }).include(id).analyze();
    expect(results.violations.map((v) => `${id} ${v.id}: ${v.help}`)).toEqual([]);
    await f.input.press('Escape');
  }
});

test('custom group headings and rows render, and the group is named by its label', async ({ page }) => {
  const f = field(page, '#custom');
  await f.input.click();
  await expect(f.root.getByRole('group', { name: 'Vegetables', exact: true })).toContainText('Vegetables / 3 suggestions');
  await f.input.pressSequentially('art');
  // A custom row is named by what it shows.
  const option = f.root.getByRole('option', { name: 'Artichoke artichoke', exact: true });
  await expect(option.locator('mark')).toHaveText('Art');
  await f.input.fill('zzz');
  await expect(f.root.locator('[data-empty]')).toHaveText('Nothing for zzz');
});
