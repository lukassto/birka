import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { openFixture } from './support/popup-fixture';

const input = (page: Page) => page.locator('#fx-input');
const options = (page: Page) => page.locator('[role="option"]');
const recent = (page: Page) => page.locator('[role="option"][data-recent]');
const optionLabels = (page: Page) => page.locator('[role="option"] [data-ti-option-label]');

// The fixture passes items 9 to 3 as recent tags (newest first) and `maxRecent={3}`.
const RECENT = ['Item 00009', 'Item 00008', 'Item 00007'];

test('focus opens the list with the recent tags first, limited by maxRecent', async ({ page }) => {
  await openFixture(page, 'recent');
  await input(page).focus();
  await expect(input(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(recent(page).locator('[data-ti-option-label]')).toHaveText(RECENT);
  await expect(optionLabels(page).nth(3)).toHaveText('Item 00000');
  // A recent tag is not listed a second time among the suggestions.
  await expect(options(page).filter({ hasText: 'Item 00009' })).toHaveCount(1);
  await expect(page.getByRole('status')).toHaveText('3 recent tags available. Use up and down arrows to review.');
});

test('a function source opens with the recent tags only and replaces them while typing', async ({ page }) => {
  await openFixture(page, 'recent&source=async');
  await input(page).focus();
  await expect(optionLabels(page)).toHaveText(RECENT);
  await input(page).pressSequentially('0001');
  await expect(recent(page)).toHaveCount(0);
  await expect(optionLabels(page).first()).toHaveText('Item 00001');
  await input(page).fill('');
  await expect(optionLabels(page)).toHaveText(RECENT);
});

test('a picked recent tag leaves the list, and a newly added tag becomes the most recent', async ({ page }) => {
  await openFixture(page, 'recent&source=async');
  await input(page).focus();
  await input(page).press('ArrowDown');
  await input(page).press('Enter');
  await expect(page.locator('[data-ti-tag-label]')).toHaveText(['Item 00009']);
  await input(page).pressSequentially('00020');
  await options(page).filter({ hasText: 'Item 00020' }).click();
  await expect(page.locator('[data-ti-tag-label]')).toHaveText(['Item 00009', 'Item 00020']);
  // Both are selected now, so the next three recent tags move up.
  await input(page).press('ArrowDown');
  await expect(optionLabels(page)).toHaveText(['Item 00008', 'Item 00007', 'Item 00006']);
  await page.locator('[data-ti-remove]').last().click();
  await input(page).press('ArrowDown');
  await expect(optionLabels(page)).toHaveText(['Item 00020', 'Item 00008', 'Item 00007']);
});

test('recent tags work in the top layer and with a windowed list', async ({ page }) => {
  await openFixture(page, 'recent&portal=top&virtual&count=10000&wrap=overflow');
  await input(page).focus();
  await expect(recent(page).locator('[data-ti-option-label]')).toHaveText(RECENT);
  await expect(options(page).first()).toHaveAttribute('aria-setsize', '10000');
  await input(page).press('ArrowDown');
  await expect(input(page)).toHaveAttribute('aria-activedescendant', 'fx-opt-0');
  await expect(options(page).first()).toHaveAttribute('data-active', '');
});
