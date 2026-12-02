import { expect, test } from '@playwright/test';
import { control } from '../helpers';
import { allOptions, openWith, tagLabels } from '../playground/support';

// The optional features on touch devices, on the playground with their controls switched on.

test('a tap on a move button moves the tag one place', async ({ page }) => {
  const f = await openWith(page, 'reorderable', 'moveButtons');
  const button = f.root.getByRole('button', { name: 'Move React later' });
  const box = await button.boundingBox();
  if (!box) throw new Error('no button box');
  // WCAG 2.5.8: a target of at least 24 by 24 CSS pixels.
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24);
  await button.tap();
  await expect(tagLabels(f)).toHaveText(['TypeScript', 'React']);
  await expect(f.status).toHaveText('React moved to position 2 of 2.');
});

test('a tap on the cancel button of a pending tag stops its check', async ({ page }) => {
  const f = await openWith(page, 'validate (async)');
  await f.input.tap();
  await f.input.pressSequentially('Vue');
  await f.input.press('Enter');
  await f.root.getByRole('button', { name: 'Cancel checking Vue' }).tap();
  await expect(f.root.locator('[data-pending]')).toHaveCount(0);
  // Longer than the simulated check: the cancelled tag never arrives.
  await page.waitForTimeout(1200);
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript']);
});

test('a tap on a grouped option with icon and description adds it, rows are 44 px tall', async ({ page }) => {
  const f = await openWith(page, 'groups', 'Icons and descriptions');
  await f.input.tap();
  await f.input.pressSequentially('vit');
  const option = f.options.first();
  const box = await option.boundingBox();
  if (!box) throw new Error('no option box');
  expect(box.height).toBeGreaterThanOrEqual(44);
  await option.tap();
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Vite']);
  await expect(f.input).toBeFocused();
});

for (const mode of ['top-layer', 'container'] as const) {
  test(`portal ${mode}: a tap on an option adds it and keeps the keyboard up`, async ({ page }) => {
    const f = await openWith(page);
    await control(page, 'portal').selectOption(mode);
    await f.root.scrollIntoViewIfNeeded();
    await f.input.tap();
    await f.input.pressSequentially('jav');
    await allOptions(page).first().tap();
    await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'JavaScript']);
    await expect(f.input).toBeFocused();
  });
}

test('the windowed list: a tap adds an option of the 50,000', async ({ page }) => {
  const f = await openWith(page);
  await control(page, 'suggestions').selectOption('huge');
  await f.root.scrollIntoViewIfNeeded();
  await f.input.tap();
  await f.input.pressSequentially('Package 4999');
  await expect(f.options.first()).toHaveAttribute('aria-setsize', '11');
  await f.options.nth(1).tap();
  await expect(tagLabels(f).last()).toHaveText('Package 49991');
});

test('recent tags open on a tap into the field, and the state reducer keeps the list open', async ({ page }) => {
  const f = await openWith(page, 'recent');
  await control(page, 'stateReducer').selectOption('keep-open');
  await f.root.scrollIntoViewIfNeeded();
  await f.input.tap();
  await expect(f.listbox.locator('[data-recent]')).toHaveText(['Vite', 'Rust', 'Svelte']);
  await f.options.first().tap();
  await expect(tagLabels(f).last()).toHaveText('Vite');
  await expect(f.input).toHaveAttribute('aria-expanded', 'true');
});
