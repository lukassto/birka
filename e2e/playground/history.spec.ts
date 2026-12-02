import { expect, test } from '@playwright/test';
import { paste } from '../helpers';
import { eventLog, expectNoAxeViolations, openWith, tagLabels } from './support';

// Undo and redo on the real site: the playground with its `history` control switched on.

test('Ctrl or Cmd+Z undoes an added tag, with Shift it comes back, both are announced', async ({ page }) => {
  const f = await openWith(page, 'history');
  await f.input.click();
  await f.input.pressSequentially('Vue,');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Vue']);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript']);
  await expect(f.status).toHaveText('Undone. 2 tags.');
  await expect(f.input).toBeFocused();
  await expect(eventLog(page).first()).toHaveText('onChange undo -Vue');
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Vue']);
  await expect(f.status).toHaveText('Redone. 3 tags.');
  await expect(eventLog(page).first()).toHaveText('onChange redo +Vue');
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(f.status).toHaveText('Nothing to redo.');
});

test('a paste is one step, a removal by mouse is undone from the focused field', async ({ page }) => {
  const f = await openWith(page, 'history');
  await paste(f.input, 'Go, Zig, Elm');
  await expect(tagLabels(f)).toHaveCount(5);
  await f.root.getByRole('button', { name: 'Remove React' }).click();
  await expect(tagLabels(f)).toHaveCount(4);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Go', 'Zig', 'Elm']);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript']);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(f.status).toHaveText('Nothing to undo.');
});

test('while the input holds text the keys stay with the text field', async ({ page }) => {
  const f = await openWith(page, 'history');
  await f.input.click();
  await f.input.pressSequentially('Vue,');
  await f.input.pressSequentially('dra');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Vue']);
});

test('without the control the keys undo nothing', async ({ page }) => {
  const f = await openWith(page);
  await f.input.click();
  await f.input.pressSequentially('Vue,');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Vue']);
});

test('undo combined with reordering restores the order, and the page passes axe', async ({ page }) => {
  const f = await openWith(page, 'history', 'reorderable', 'moveButtons');
  await f.root.getByRole('button', { name: 'Move React later' }).click();
  await expect(tagLabels(f)).toHaveText(['TypeScript', 'React']);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript']);
  await expectNoAxeViolations(page);
});
