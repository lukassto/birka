import { expect, test } from '@playwright/test';
import { control } from '../helpers';
import { expectNoAxeViolations, openWith } from './support';

// Recent tags and `showOnFocus` on the real site. The playground starts with Vite, Rust, Svelte.

test('focus lists the recent tags first and announces them, a tag added later is the most recent', async ({ page }) => {
  const f = await openWith(page, 'recent');
  await f.input.click();
  const recent = f.listbox.locator('[data-recent]');
  await expect(recent).toHaveText(['Vite', 'Rust', 'Svelte']);
  await expect(f.options.first()).toHaveText('Vite');
  await expect(f.status).toHaveText('3 recent tags available. Use up and down arrows to review.');
  await expectNoAxeViolations(page);
  await f.input.press('ArrowDown');
  await f.input.press('Enter');
  await expect(f.chips.last()).toContainText('Vite');
  await f.input.pressSequentially('Zig,');
  await f.input.press('Backspace');
  await f.input.press('Backspace');
  await expect(f.chips.last()).toContainText('Vite');
  await f.input.press('ArrowDown');
  // Zig was added last and is no longer selected. Vite is selected and left out.
  await expect(recent).toHaveText(['Zig', 'Rust', 'Svelte']);
});

test('with the async source, focus opens with the recent tags without a request', async ({ page }) => {
  const f = await openWith(page, 'recent');
  await control(page, 'suggestions').selectOption('async');
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('languages.json')) requests.push(request.url());
  });
  await f.input.click();
  await expect(f.options).toHaveText(['Vite', 'Rust', 'Svelte']);
  expect(requests).toEqual([]);
  await f.options.nth(1).click();
  await expect(f.chips.last()).toContainText('Rust');
});

test('showOnFocus off keeps the list closed on focus, ArrowDown opens it', async ({ page }) => {
  const f = await openWith(page, 'recent');
  await control(page, 'showOnFocus').uncheck();
  await f.input.click();
  await expect(f.input).toHaveAttribute('aria-expanded', 'false');
  await f.input.press('ArrowDown');
  await expect(f.input).toHaveAttribute('aria-expanded', 'true');
  await expect(f.listbox.locator('[data-recent]')).toHaveCount(3);
});

test('showOnFocus on opens the static list on focus without recent tags too', async ({ page }) => {
  const f = await openWith(page);
  await f.input.click();
  await expect(f.input).toHaveAttribute('aria-expanded', 'true');
  await expect(f.listbox.locator('[data-recent]')).toHaveCount(0);
});
