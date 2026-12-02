import AxeBuilder from '@axe-core/playwright';
import type { FrameLocator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { openFixture } from './support/popup-fixture';

test.use({ viewport: { width: 900, height: 600 } });

type Scope = Page | FrameLocator;

const parts = (scope: Scope) => ({
  input: scope.locator('#fx-input'),
  field: scope.locator('[data-ti-field]'),
  popup: scope.locator('[data-ti-popup]'),
  options: scope.locator('[role="option"]'),
});

const box = async (locator: ReturnType<Scope['locator']>) => {
  const rect = await locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  });
  return { ...rect, right: rect.x + rect.width, bottom: rect.y + rect.height };
};

/** The popup is the topmost element at its own centre: not clipped and not covered. */
const isOnTop = (popup: ReturnType<Scope['locator']>) =>
  popup.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const root = el.getRootNode() as Document | ShadowRoot;
    const hit = root.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return hit !== null && el.contains(hit);
  });

async function expectAttached(scope: Scope, side: 'below' | 'above' = 'below'): Promise<void> {
  const p = parts(scope);
  await expect(p.popup).toBeVisible();
  // Positions settle within a frame after opening or scrolling, so poll instead of sampling once.
  await expect
    .poll(async () => {
      const [field, popup] = await Promise.all([box(p.field), box(p.popup)]);
      const gap = side === 'below' ? popup.y - (field.bottom + 4) : field.y - 4 - popup.bottom;
      return Math.max(Math.abs(popup.x - field.x), Math.abs(popup.width - field.width), Math.abs(gap));
    })
    .toBeLessThanOrEqual(1);
  expect(await isOnTop(p.popup)).toBe(true);
}

const WRAPS = ['plain', 'overflow', 'transform', 'shadow'] as const;
const PORTALS = ['top', 'container'] as const;

for (const portal of PORTALS) {
  for (const wrap of WRAPS) {
    test(`portal=${portal} in a ${wrap} container: attached to the field, not clipped, themed`, async ({ page }) => {
      await openFixture(page, `portal=${portal}&wrap=${wrap}`);
      const p = parts(page);
      await p.input.click();
      await expectAttached(page);
      // The tokens of the ancestor still reach the popup.
      await expect(p.popup).toHaveCSS('background-color', 'rgb(250, 240, 230)');
      await expect(p.options.first()).toHaveCSS('color', 'rgb(20, 30, 40)');
      const inRoot = await p.popup.evaluate((el) => el.closest('[data-ti-root]') !== null);
      expect(inRoot).toBe(portal === 'top');
    });
  }

  test(`portal=${portal}: ARIA references resolve next to the input`, async ({ page }) => {
    await openFixture(page, `portal=${portal}&wrap=shadow`);
    const p = parts(page);
    await p.input.click();
    await p.input.press('ArrowDown');
    const refs = await p.input.evaluate((el) => {
      const root = el.getRootNode() as ShadowRoot;
      const list = root.getElementById(el.getAttribute('aria-controls') ?? '');
      const active = root.getElementById(el.getAttribute('aria-activedescendant') ?? '');
      return {
        list: list?.getAttribute('role'),
        active: active?.getAttribute('role'),
        owned: active !== null && list?.contains(active) === true,
        owns: el.hasAttribute('aria-owns'),
      };
    });
    expect(refs).toEqual({ list: 'listbox', active: 'option', owned: true, owns: false });
  });

  test(`portal=${portal}: a click in the popup selects without blur, a click outside closes`, async ({ page }) => {
    await openFixture(page, `portal=${portal}&wrap=overflow`);
    const p = parts(page);
    await p.input.click();
    await p.options.nth(2).click();
    await expect(page.locator('[data-ti-tag-label]')).toHaveText(['Item 00002']);
    await expect(p.input).toBeFocused();
    // Padding of the popup is not an option: the press must not move focus either. The point is
    // in the top padding past the rounded corner, which is not part of the popup for hit testing.
    await p.input.press('ArrowDown');
    await p.popup.click({ position: { x: 24, y: 2 } });
    await expect(p.input).toBeFocused();
    expect(await page.evaluate(() => window.fixtureLog.blur)).toBe(0);
    // The page itself, away from field and popup.
    await page.mouse.click(700, 500);
    await expect(p.popup).toBeHidden();
    expect(await page.evaluate(() => window.fixtureLog.blur)).toBe(1);
  });

  test(`portal=${portal}: flips above near the bottom edge and follows scrolling`, async ({ page }) => {
    await openFixture(page, `portal=${portal}&bottom`);
    const p = parts(page);
    await p.input.click();
    await expectAttached(page, 'above');
    await page.evaluate(() => {
      window.scrollBy(0, 300);
    });
    await expectAttached(page, 'below');
  });

  test(`portal=${portal}: right-to-left keeps both edges on the field`, async ({ page }) => {
    await openFixture(page, `portal=${portal}&rtl&wrap=overflow`);
    const p = parts(page);
    await p.input.click();
    await expectAttached(page);
    await expect(p.popup).toHaveCSS('direction', 'rtl');
  });

  test(`portal=${portal}: works inside an iframe`, async ({ page }) => {
    await openFixture(page, `portal=${portal}&wrap=overflow`, { frame: true });
    const frame = page.frameLocator('iframe');
    const p = parts(frame);
    await p.input.click();
    // Separates a frame that did not take the focus from a popup that did not open.
    await expect(p.input).toBeFocused();
    await expectAttached(frame);
    await p.options.nth(1).click();
    await expect(frame.locator('[data-ti-tag-label]')).toHaveText(['Item 00001']);
    await expect(p.input).toBeFocused();
  });

  test(`portal=${portal}: no axe violations with the popup open`, async ({ page }) => {
    await openFixture(page, `portal=${portal}`);
    await parts(page).input.click();
    await parts(page).input.press('ArrowDown');
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}

test('portal=top uses the top layer and leaves the popup in place', async ({ page }) => {
  await openFixture(page, 'portal=top&wrap=overflow');
  const p = parts(page);
  await expect(p.popup).toHaveAttribute('popover', 'manual');
  await p.input.click();
  expect(await p.popup.evaluate((el) => el.matches(':popover-open'))).toBe(true);
  await p.input.press('Escape');
  await expect(p.popup).toBeHidden();
  expect(await p.popup.evaluate((el) => el.matches(':popover-open'))).toBe(false);
});

test('portal container: the popup moves into the container with a themed holder', async ({ page }) => {
  await openFixture(page, 'portal=container');
  const holder = page.locator('[data-fixture-container] > [data-ti-portal]');
  await expect(holder.locator('[data-ti-popup]')).toHaveCount(1);
  await parts(page).input.click();
  await expect(holder).toHaveCSS('--ti-popup-bg', 'rgb(250, 240, 230)');
});

for (const dir of ['ltr', 'rtl'] as const) {
  test(`without portal (${dir}): the popup keeps both edges on the field`, async ({ page }) => {
    await openFixture(page, dir === 'rtl' ? 'rtl' : '');
    const p = parts(page);
    await p.input.click();
    await expectAttached(page);
    await expect(p.popup).toHaveCSS('direction', dir);
  });
}

test('without portal the active option scrolls into view inside the popup', async ({ page }) => {
  await openFixture(page, '');
  const p = parts(page);
  await p.input.click();
  for (let i = 0; i < 12; i += 1) await p.input.press('ArrowDown');
  const inside = await p.input.evaluate((el) => {
    const active = document.getElementById(el.getAttribute('aria-activedescendant') ?? '');
    const popup = active?.closest('[data-ti-popup]');
    if (!active || !popup) return false;
    const a = active.getBoundingClientRect();
    const b = popup.getBoundingClientRect();
    return a.top >= b.top && a.bottom <= b.bottom;
  });
  expect(inside).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
