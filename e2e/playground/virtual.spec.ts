import { expect, test } from '@playwright/test';
import { control, playground } from '../helpers';
import { expectNoAxeViolations, openWith, tagLabels } from './support';

// The windowed list on the real site: the playground source with 50,000 options.

test.beforeEach(async ({ page }) => {
  await openWith(page);
  await control(page, 'suggestions').selectOption('huge');
});

test('50,000 options: a window of rows is rendered, every option knows the size of the whole list', async ({ page }) => {
  const input = page.locator('#pg-input-input');
  await input.click();
  const options = page.getByRole('option');
  await expect(options.first()).toHaveAttribute('aria-setsize', '50000');
  expect(await options.count()).toBeLessThan(60);
  await input.press('ArrowDown');
  await expect(page.locator('[data-option][data-active]')).toHaveText('Package 00001');
  await input.press('ControlOrMeta+End');
  const active = page.locator('[data-option][data-active]');
  await expect(active).toHaveText('Package 50000');
  await expect(active).toHaveAttribute('aria-posinset', '50000');
  await expect(active).toBeInViewport();
  await expect(input).toHaveAttribute('aria-activedescendant', (await active.getAttribute('id')) ?? '');
  expect(await options.count()).toBeLessThan(60);
  await input.press('Enter');
  await expect(tagLabels(playground(page)).last()).toHaveText('Package 50000');
});

test('typing filters the list and announces the count, a click after scrolling adds the option', async ({ page }) => {
  const input = page.locator('#pg-input-input');
  await input.click();
  await input.pressSequentially('Package 4999');
  await expect(page.locator('#pg-input-status')).toHaveText(/11 suggestions available/);
  await input.fill('');
  const options = page.getByRole('option');
  await expect(options.first()).toHaveAttribute('aria-setsize', '50000');
  // A new query scrolls the list back to its start, so scroll until the window has followed:
  // the rendered rows are then some hundred rows down.
  await expect
    .poll(async () => {
      await page.getByRole('listbox').evaluate((el) => {
        el.scrollTop = 20_000;
      });
      return Number(await options.nth(8).getAttribute('aria-posinset'));
    })
    .toBeGreaterThan(200);
  // The row in the middle of the list is fully in view, so the click scrolls nothing. A row
  // picked by its index would be another one as soon as the window moves.
  const middle = (): Promise<string> =>
    page.getByRole('listbox').evaluate((el) => {
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return hit?.closest('[role="option"]')?.textContent.trim() ?? '';
    });
  // Right after a jump the rows of the new window may not be painted yet.
  await expect.poll(middle).toMatch(/^Package \d{5}$/);
  const label = await middle();
  await page.getByRole('option', { name: label, exact: true }).click();
  await expect(tagLabels(playground(page)).last()).toHaveText(label);
  await expect(input).toBeFocused();
});

test('the windowed list passes axe while open', async ({ page }) => {
  const input = page.locator('#pg-input-input');
  await input.click();
  await input.press('ArrowDown');
  await expect(page.getByRole('listbox')).toBeVisible();
  await expectNoAxeViolations(page);
});
