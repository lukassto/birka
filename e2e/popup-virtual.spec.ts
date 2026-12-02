import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { openFixture } from './support/popup-fixture';

test.use({ viewport: { width: 900, height: 600 } });

const input = (page: Page) => page.locator('#fx-input');
/** The listbox is the element that scrolls. */
const scroller = (page: Page) => page.locator('[role="listbox"]');
const options = (page: Page) => page.locator('[role="option"]');

/** What assistive technology gets for the active option, and whether a sighted user sees it. */
function active(page: Page) {
  return input(page).evaluate((el) => {
    const root = el.getRootNode() as Document;
    const option = root.getElementById(el.getAttribute('aria-activedescendant') ?? '');
    const box = option?.getBoundingClientRect();
    const frame = option?.closest('[data-ti-popup]')?.getBoundingClientRect();
    return {
      exists: option !== null,
      text: option?.querySelector('[data-ti-option-label]')?.textContent ?? null,
      pos: Number(option?.getAttribute('aria-posinset')),
      size: Number(option?.getAttribute('aria-setsize')),
      visible: !!box && !!frame && box.top >= frame.top - 0.5 && box.bottom <= frame.bottom + 0.5,
    };
  });
}

const label = (i: number) => `Item ${String(i).padStart(5, '0')}`;

test('renders a window of 10,000 options with the full set size', async ({ page }) => {
  await openFixture(page, 'virtual&count=10000');
  await input(page).click();
  await expect(options(page).first()).toHaveText(label(0));
  expect(await options(page).count()).toBeLessThan(40);
  await expect(options(page).first()).toHaveAttribute('aria-setsize', '10000');
  await expect(options(page).nth(4)).toHaveAttribute('aria-posinset', '5');
  // The scrollbar stands for all rows: far more than the rendered ones.
  const scrollHeight = await scroller(page).evaluate((el) => el.scrollHeight);
  expect(scrollHeight).toBeGreaterThan(10000 * 30);
});

test('End, Home, PageDown and PageUp keep the active option rendered and in view', async ({ page }) => {
  await openFixture(page, 'virtual&count=10000');
  await input(page).click();
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  await input(page).press(`${mod}+End`);
  await expect.poll(() => active(page)).toEqual({ exists: true, text: label(9999), pos: 10000, size: 10000, visible: true });
  await input(page).press('PageUp');
  await expect.poll(() => active(page)).toMatchObject({ text: label(9989), visible: true });
  await input(page).press(`${mod}+Home`);
  await expect.poll(() => active(page)).toMatchObject({ text: label(0), pos: 1, visible: true });
  expect(await scroller(page).evaluate((el) => el.scrollTop)).toBe(0);
  await input(page).press('PageDown');
  await input(page).press('PageDown');
  await expect.poll(() => active(page)).toMatchObject({ text: label(20), visible: true });
  // Wrapping from the first to the last option jumps across the whole list.
  await input(page).press(`${mod}+Home`);
  await input(page).press('ArrowUp');
  await expect.poll(() => active(page)).toMatchObject({ text: label(9999), visible: true });
});

test('holding ArrowDown never leaves aria-activedescendant dangling', async ({ page }) => {
  await openFixture(page, 'virtual&count=10000');
  await input(page).click();
  for (let i = 0; i < 60; i += 1) {
    await input(page).press('ArrowDown');
    const now = await active(page);
    expect(now, `step ${String(i)}`).toMatchObject({ exists: true, text: label(i), visible: true });
  }
});

test('the active option stays in the DOM when the list is scrolled away from it', async ({ page }) => {
  await openFixture(page, 'virtual&count=10000');
  await input(page).click();
  await input(page).press('ArrowDown');
  await input(page).press('ArrowDown');
  await scroller(page).evaluate((el) => {
    el.scrollTop = 120_000;
  });
  await expect(options(page).filter({ hasText: /Item 03/ }).first()).toBeVisible();
  // Scrolling alone does not move the highlight.
  expect(await active(page)).toMatchObject({ exists: true, text: label(1), visible: false });
  // The next key continues from the active option and brings it back.
  await input(page).press('ArrowDown');
  await expect.poll(() => active(page)).toMatchObject({ text: label(2), visible: true });
});

test('scrolling up through rows of different height does not jump', async ({ page }) => {
  await openFixture(page, 'virtual&count=10000&grouped');
  await input(page).click();
  await scroller(page).evaluate((el) => {
    el.scrollTop = 200_000;
  });
  await expect(options(page).first()).toBeVisible();
  // Follow one row: after each step up it must have moved down by exactly the scrolled distance.
  const drift = await scroller(page).evaluate(async (el) => {
    const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    let worst = 0;
    for (let i = 0; i < 40; i += 1) {
      await frame();
      const mid = el.getBoundingClientRect().top + 60;
      const row = [...el.querySelectorAll('[role="option"]')].find((o) => o.getBoundingClientRect().top >= mid);
      if (!row) throw new Error('no row');
      const before = row.getBoundingClientRect().top;
      const from = el.scrollTop;
      el.scrollTop = from - 37;
      await frame();
      if (!row.isConnected) throw new Error('row left the window');
      const moved = row.getBoundingClientRect().top - before;
      worst = Math.max(worst, Math.abs(moved - 37));
    }
    return worst;
  });
  // WebKit rounds scroll offsets to whole pixels. A real jump is a row difference of 20px or more.
  expect(drift).toBeLessThanOrEqual(1);
});

test('grouped rows: headings are windowed, groups stay named, End reaches the last option', async ({ page }) => {
  await openFixture(page, 'virtual&count=10000&grouped');
  await input(page).click();
  await expect(page.locator('[data-ti-group-heading]').first()).toHaveText('Group 0000');
  expect(await page.locator('[data-ti-group-heading]').count()).toBeLessThan(12);
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  await input(page).press(`${mod}+End`);
  await expect.poll(() => active(page)).toMatchObject({ text: label(9999), visible: true });
  const names = await page.locator('[role="group"]').evaluateAll((groups) =>
    groups.map((g) => g.getAttribute('aria-label') ?? document.getElementById(g.getAttribute('aria-labelledby') ?? '')?.textContent ?? ''),
  );
  expect(names.every((name) => /^Group \d{4}$/.test(name))).toBe(true);
});

test('a click after scrolling selects the option under the pointer', async ({ page }) => {
  await openFixture(page, 'virtual&count=10000');
  await input(page).click();
  await scroller(page).evaluate((el) => {
    el.scrollTop = 50_000;
  });
  const target = options(page).filter({ hasText: /Item 01/ }).nth(8);
  await expect(target).toBeVisible();
  const text = await target.locator('[data-ti-option-label]').textContent();
  await target.click();
  await expect(page.locator('[data-ti-tag-label]')).toHaveText([text ?? '']);
  await expect(input(page)).toBeFocused();
});

test('typing filters the list and scrolls back to the start', async ({ page }) => {
  await openFixture(page, 'virtual&count=10000');
  await input(page).click();
  await scroller(page).evaluate((el) => {
    el.scrollTop = 50_000;
  });
  await input(page).pressSequentially('999');
  await expect(options(page).first()).toHaveAttribute('aria-setsize', '20');
  await expect(options(page).first()).toHaveAttribute('aria-posinset', '1');
  await expect(options(page).first()).toContainText('999');
  expect(await scroller(page).evaluate((el) => el.scrollTop)).toBe(0);
});

test('works in the top layer and in a portal container', async ({ page }) => {
  for (const portal of ['top', 'container']) {
    await openFixture(page, `virtual&count=10000&portal=${portal}&wrap=overflow`);
    await input(page).click();
    const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
    await input(page).press(`${mod}+End`);
    await expect.poll(() => active(page), portal).toMatchObject({ text: label(9999), visible: true });
  }
});

test('no axe violations with a windowed list open', async ({ page }) => {
  await openFixture(page, 'virtual&count=10000&grouped');
  await input(page).click();
  await input(page).press('ArrowDown');
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});
