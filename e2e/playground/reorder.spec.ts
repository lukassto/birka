import { expect, test } from '@playwright/test';
import { control } from '../helpers';
import { eventLog, expectNoAxeViolations, focusLastTag, openWith, tagLabels } from './support';

// Reordering on the real site: the playground with its `reorderable` control switched on.

test('Alt+Arrow moves the focused tag, keeps focus on it and announces the new place', async ({ page }) => {
  const f = await openWith(page, 'reorderable');
  const tag = await focusLastTag(f);
  await expect(tag).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowLeft Alt+ArrowRight Alt+Home Alt+End');
  const hint = page.locator(`[id="${(await tag.getAttribute('aria-describedby')) ?? ''}"]`);
  await expect(hint).toHaveText(/Press Alt and an arrow key to move this tag/);
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(tagLabels(f)).toHaveText(['TypeScript', 'React']);
  await expect(f.chips.first()).toBeFocused();
  await expect(f.status).toHaveText('TypeScript moved to position 1 of 2.');
  await expect(eventLog(page)).toHaveText(['onChange reorder', 'onReorder TypeScript 2 to 1']);
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(f.status).toHaveText('TypeScript is already first.');
  await page.keyboard.press('Alt+End');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript']);
  await expect(f.status).toHaveText('TypeScript moved to position 2 of 2.');
  await expect(f.chips.last()).toBeFocused();
});

test('in right-to-left text the arrow keys follow the screen', async ({ page }) => {
  const f = await openWith(page, 'reorderable', 'RTL');
  await f.input.click();
  // In right-to-left text the last tag sits to the right of the input.
  await f.input.press('ArrowRight');
  await expect(f.chips.last()).toBeFocused();
  await page.keyboard.press('Alt+ArrowRight');
  await expect(tagLabels(f)).toHaveText(['TypeScript', 'React']);
});

test('dragging with the mouse drops the tag where it is released, a plain click moves nothing', async ({ page }) => {
  const f = await openWith(page, 'reorderable');
  const first = await f.chips.first().boundingBox();
  const last = await f.chips.last().boundingBox();
  if (!first || !last) throw new Error('no tag boxes');
  const from = { x: last.x + 12, y: last.y + last.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.up();
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript']);
  await page.mouse.down();
  await page.mouse.move(from.x - 10, from.y, { steps: 2 });
  await expect(f.chips.last()).toHaveAttribute('data-dragging', '');
  await page.mouse.move(first.x + 4, from.y, { steps: 4 });
  await expect(f.chips.first()).toHaveAttribute('data-drop-target', '');
  await page.mouse.up();
  await expect(tagLabels(f)).toHaveText(['TypeScript', 'React']);
  await expect(f.status).toHaveText('TypeScript moved to position 1 of 2.');
  await expect(f.root.locator('[data-dragging], [data-drop-target]')).toHaveCount(0);
});

test('a fast move that first reaches another tag still drags the pressed one', async ({ page }) => {
  const f = await openWith(page, 'reorderable');
  const first = await f.chips.first().boundingBox();
  const last = await f.chips.last().boundingBox();
  if (!first || !last) throw new Error('no tag boxes');
  await page.mouse.move(last.x + 12, last.y + last.height / 2);
  await page.mouse.down();
  // One jump: the first move event is reported over the other tag.
  await page.mouse.move(first.x + 4, first.y + first.height / 2);
  await expect(f.chips.last()).toHaveAttribute('data-dragging', '');
  await expect(f.chips.first()).not.toHaveAttribute('data-dragging');
  await page.mouse.up();
  await expect(tagLabels(f)).toHaveText(['TypeScript', 'React']);
});

test('Escape cancels a drag', async ({ page }) => {
  const f = await openWith(page, 'reorderable');
  const first = await f.chips.first().boundingBox();
  const last = await f.chips.last().boundingBox();
  if (!first || !last) throw new Error('no tag boxes');
  await f.chips.last().focus();
  await page.mouse.move(last.x + 12, last.y + last.height / 2);
  await page.mouse.down();
  await page.mouse.move(first.x + 4, first.y + first.height / 2, { steps: 4 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript']);
  await expect(f.root.locator('[data-dragging]')).toHaveCount(0);
});

test('move buttons move a tag one place with a click and are off at the edges', async ({ page }) => {
  const f = await openWith(page, 'reorderable', 'moveButtons');
  await expect(f.root.getByRole('button', { name: 'Move React earlier' })).toHaveAttribute('aria-disabled', 'true');
  await f.root.getByRole('button', { name: 'Move React later' }).click();
  await expect(tagLabels(f)).toHaveText(['TypeScript', 'React']);
  await expect(f.status).toHaveText('React moved to position 2 of 2.');
  await expect(f.root.getByRole('button', { name: 'Move React later' })).toHaveAttribute('aria-disabled', 'true');
});

test('move buttons need reorderable, and a disabled field has neither', async ({ page }) => {
  const f = await openWith(page);
  await expect(control(page, 'moveButtons')).toBeDisabled();
  await control(page, 'reorderable').check();
  await control(page, 'moveButtons').check();
  await expect(f.root.locator('[data-ti-move]')).toHaveCount(4);
  await control(page, 'disabled').check();
  await expect(f.chips.first()).not.toHaveAttribute('data-reorderable');
});

test('movable tags with move buttons pass axe', async ({ page }) => {
  await openWith(page, 'reorderable', 'moveButtons');
  await expectNoAxeViolations(page);
});
