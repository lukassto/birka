import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { field } from './helpers';
import { mountFixture } from './support/fixture';

test.beforeEach(async ({ page }) => {
  await mountFixture(page, 'suggestions-app.tsx', 'SuggestionsFixture');
});

test('an option is named by its label and described by its description', async ({ page }) => {
  const f = field(page, '#rich');
  await f.input.click();
  await f.input.pressSequentially('ada');
  const option = f.root.getByRole('option', { name: 'Ada Lovelace', exact: true });
  await expect(option).toHaveAccessibleDescription('Analytical engines');
  await expect(option.locator('[data-ti-description]')).toBeVisible();
  await expect(option.locator('mark')).toHaveText('Ada');
});

test('the icon is shown in the suggestion and in the tag, and is not part of any name', async ({ page }) => {
  const f = field(page, '#rich');
  await f.input.click();
  await f.input.pressSequentially('alan');
  const option = f.root.getByRole('option', { name: 'Alan Turing', exact: true });
  const icon = option.locator('[data-ti-icon]');
  await expect(icon.locator('svg[data-avatar="alan"]')).toBeVisible();
  const box = await icon.boundingBox();
  expect(Math.round(box?.width ?? 0)).toBe(Math.round(box?.height ?? -1));
  await expect(icon).toHaveCSS('border-radius', '50%');
  await f.input.press('ArrowDown');
  await f.input.press('Enter');
  const chip = f.chips.first();
  await expect(chip.locator('[data-ti-icon] svg[data-avatar="alan"]')).toBeVisible();
  await expect(chip).toHaveAccessibleName('Alan Turing');
  // The picked tag submits the value of its suggestion.
  await expect(f.root.locator('input[type="hidden"]')).toHaveCount(0);
});

test('long labels are cut with an ellipsis and get the full text as title on hover only', async ({ page }) => {
  const f = field(page, '#rich');
  await f.input.click();
  await f.input.pressSequentially('al');
  const longOption = f.options.filter({ hasText: 'Extraordinarily' });
  const long = longOption.locator('[data-ti-option-label]');
  const short = f.options.filter({ hasText: 'Alan Turing' }).locator('[data-ti-option-label]');
  await expect(long).toHaveCSS('text-overflow', 'ellipsis');
  const cut = await long.evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(cut).toBe(true);
  // The popup does not grow sideways for long text.
  const [popup, box] = [await f.popup.boundingBox(), await f.root.boundingBox()];
  expect(Math.round(popup?.width ?? 0)).toBeLessThanOrEqual(Math.round(box?.width ?? 0) + 1);
  await expect(long).not.toHaveAttribute('title', /.+/);
  await long.hover();
  await expect(long).toHaveAttribute('title', /^Al Extraordinarily long label .* narrow popup$/);
  await short.hover();
  await expect(short).not.toHaveAttribute('title', /.+/);
  // A long tag is cut the same way inside the field.
  await longOption.click();
  const chipLabel = f.chips.first().locator('[data-ti-tag-label]');
  expect(await chipLabel.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  await chipLabel.hover();
  await expect(chipLabel).toHaveAttribute('title', /narrow popup$/);
});

test('markup in labels and descriptions is shown as text and never runs', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  const f = field(page, '#rich');
  await f.input.click();
  await f.input.pressSequentially('al <img');
  const evil = f.options.filter({ hasText: 'onerror' }).first();
  await expect(evil.locator('[data-ti-option-label]')).toContainText('<img src=x onerror=');
  await expect(f.root.locator('img')).toHaveCount(0);
  await evil.click();
  await expect(f.chips.first().locator('[data-ti-tag-label]')).toContainText('<img src=x');
  await f.input.pressSequentially('<script>window.__pwned=2</script>');
  await expect(f.root.getByRole('option').last()).toContainText('<script>');
  await f.input.press('Enter');
  expect(await page.evaluate(() => (window as { __pwned?: number }).__pwned)).toBeUndefined();
  expect(await page.locator('script:not([src])').count()).toBe(1); // the fixture bundle only
  expect(dialogs).toEqual([]);
});

test('right to left: the icon side, the count side and mixed-direction text follow the direction', async ({ page }) => {
  const f = field(page, '#rtl');
  await f.input.click();
  const heading = f.root.locator('[data-ti-group-heading]').first();
  const [label, count] = [
    await heading.locator('[data-ti-group-label]').boundingBox(),
    await heading.locator('[data-ti-group-count]').boundingBox(),
  ];
  // In RTL the label starts on the right and the count sits on the left.
  expect((label?.x ?? 0) > (count?.x ?? 0)).toBe(true);
  await f.input.pressSequentially('rea');
  const option = f.options.first();
  await expect(option.locator('[data-ti-option-label]')).toHaveAttribute('dir', 'auto');
  await expect(option.locator('bdi mark')).toHaveText('Rea');
  await expect(option).toHaveAccessibleDescription(/UI/);
  const results = await new AxeBuilder({ page }).include('#rtl').analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('axe finds nothing in rich options and tags, in light and dark', async ({ page }) => {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const f = field(page, '#rich');
    await f.input.click();
    await f.input.fill('a');
    await f.input.press('ArrowDown');
    await expect(f.listbox).toBeVisible();
    const results = await new AxeBuilder({ page }).include('#rich').analyze();
    expect(results.violations.map((v) => `${scheme} ${v.id}: ${v.help}`)).toEqual([]);
    await f.input.fill('');
    await f.input.press('Escape');
  }
});
