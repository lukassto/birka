import { expect, test } from '@playwright/test';
import { mountFixture } from './support/fixture';

test('moving a tag by keyboard keeps focus on it and does not commit the draft (addOnBlur)', async ({ page }) => {
  await mountFixture(page, 'suggestions-app.tsx', 'SuggestionsFixture');
  const root = page.locator('#move');
  const input = page.locator('#move-input');
  const labels = () => root.locator('[data-tag] [data-ti-tag-label]').allTextContents();
  await input.click();
  await input.pressSequentially('draft');
  // Focus moves from the input to the first tag inside the component: no blur, no commit.
  await input.evaluate((el: HTMLInputElement) => {
    el.setSelectionRange(0, 0);
  });
  await input.press('ArrowLeft');
  await page.keyboard.press('Home');
  await expect(root.locator('[data-tag]').first()).toBeFocused();
  // The moved tag is taken out of the DOM order and put back, which must not count as leaving.
  await page.keyboard.press('Alt+ArrowRight');
  await page.keyboard.press('Alt+ArrowRight');
  expect(await labels()).toEqual(['two', 'three', 'one']);
  await expect(root.locator('[data-tag]').nth(2)).toBeFocused();
  await expect(input).toHaveValue('draft');
  await page.keyboard.press('Alt+Home');
  expect(await labels()).toEqual(['one', 'two', 'three']);
  await expect(root.locator('[data-tag]').first()).toBeFocused();
  await expect(input).toHaveValue('draft');
});
