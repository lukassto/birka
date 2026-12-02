import { expect, test } from '@playwright/test';
import { control } from '../helpers';
import { allOptions, expectNoAxeViolations, openWith, tagLabels } from './support';

// The popup portal on the real site, in both modes of the playground `portal` control.

const MODES = [
  { value: 'top-layer', name: 'top layer' },
  { value: 'container', name: 'container element' },
] as const;

for (const mode of MODES) {
  test.describe(mode.name, () => {
    test('the popup sits under the field, keyboard and mouse pick options, focus stays', async ({ page }) => {
      const f = await openWith(page);
      await control(page, 'portal').selectOption(mode.value);
      await f.input.click();
      await f.input.pressSequentially('ja');
      const popup = page.locator('[data-ti-popup]');
      await expect(popup).toBeVisible();
      if (mode.value === 'top-layer') {
        expect(await popup.evaluate((el) => el.matches(':popover-open'))).toBe(true);
        expect(await popup.evaluate((el) => el.closest('#pg-input') !== null)).toBe(true);
      } else {
        expect(await popup.evaluate((el) => el.closest('.portal-host [data-ti-portal]') !== null)).toBe(true);
      }
      const field = await f.root.locator('[data-ti-box]').boundingBox();
      const box = await popup.boundingBox();
      if (!field || !box) throw new Error('no boxes');
      expect(Math.abs(box.x - field.x)).toBeLessThan(2);
      expect(Math.abs(box.width - field.width)).toBeLessThan(2);
      expect(box.y).toBeGreaterThanOrEqual(field.y + field.height);
      expect(box.y - (field.y + field.height)).toBeLessThan(12);
      // The references of the input resolve although the list is elsewhere in the document.
      const listId = (await f.input.getAttribute('aria-controls')) ?? '';
      await expect(page.locator(`[id="${listId}"]`)).toHaveRole('listbox');
      await f.input.press('ArrowDown');
      const activeId = (await f.input.getAttribute('aria-activedescendant')) ?? '';
      await expect(page.locator(`[id="${activeId}"]`)).toHaveText('JavaScript');
      await f.input.press('Enter');
      await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'JavaScript']);
      await f.input.pressSequentially('ja');
      await allOptions(page).filter({ hasText: 'Java' }).first().click();
      await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'JavaScript', 'Java']);
      await expect(f.input).toBeFocused();
      await expect(f.status).toHaveText('Java added. 4 tags.');
    });

    test('a click outside closes the popup, and the open popup passes axe', async ({ page }) => {
      const f = await openWith(page);
      await control(page, 'portal').selectOption(mode.value);
      await f.input.click();
      await f.input.pressSequentially('re');
      await expect(page.locator('[data-ti-popup]')).toBeVisible();
      await expectNoAxeViolations(page);
      await page.getByRole('heading', { name: 'Playground', level: 1 }).click();
      await expect(page.locator('[data-ti-popup]')).toBeHidden();
      await expect(f.input).toHaveAttribute('aria-expanded', 'false');
    });
  });
}
