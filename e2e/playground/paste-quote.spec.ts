import { expect, test } from '@playwright/test';
import { paste } from '../helpers';
import { eventLog, openWith, tagLabels } from './support';

// Quoted paste on the real site: the playground `pasteQuote` control.

const TEXT = '"Hello, World", Elm, "say ""hi"""';

test('without pasteQuote a quoted piece is split at its comma', async ({ page }) => {
  const f = await openWith(page);
  await paste(f.input, TEXT);
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', '"Hello', 'World"', 'Elm', '"say ""hi"""']);
});

test('with pasteQuote a quoted piece stays whole and a doubled quote is a literal one', async ({ page }) => {
  const f = await openWith(page, 'pasteQuote');
  await paste(f.input, TEXT);
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Hello, World', 'Elm', 'say "hi"']);
  await expect(eventLog(page)).toHaveText(['onChange paste +Hello, World, Elm, say "hi"']);
  await expect(f.status).toHaveText('3 tags added, 0 skipped.');
  await expect(f.root.getByRole('button', { name: 'Remove Hello, World' })).toBeVisible();
});
