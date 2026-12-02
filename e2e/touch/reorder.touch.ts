import { expect, test } from '@playwright/test';
import { chipLabels, control, gotoDemo, playground } from '../helpers';
import { touchSequence } from '../support/touch';

// Drag-to-reorder by touch, on the playground with its `reorderable` control switched on.
test('dragging a tag by touch moves it before the other tag', async ({ page, browserName }) => {
  await gotoDemo(page);
  const toggle = control(page, 'reorderable');
  await toggle.check();
  const f = playground(page);
  // The control sits below the field on a phone: bring the tags back into the viewport.
  await f.root.scrollIntoViewIfNeeded();
  const before = (await chipLabels(f)).map((t) => t.replace(/\s*×$/, ''));
  expect(before.length).toBeGreaterThanOrEqual(2);
  const first = await f.chips.first().boundingBox();
  const last = await f.chips.last().boundingBox();
  if (!first || !last) throw new Error('no tag boxes');
  const from = { x: last.x + last.width / 2, y: last.y + last.height / 2 };
  const to = { x: first.x + 4, y: first.y + first.height / 2 };
  await touchSequence(page, browserName, [
    { type: 'start', at: from },
    { type: 'move', at: { x: from.x - 8, y: from.y }, wait: 600 },
    { type: 'move', at: { x: (from.x + to.x) / 2, y: to.y } },
    { type: 'move', at: to },
    { type: 'end', at: to },
  ]);
  const after = (await chipLabels(f)).map((t) => t.replace(/\s*×$/, ''));
  expect(after).toEqual([...before].reverse());
});
