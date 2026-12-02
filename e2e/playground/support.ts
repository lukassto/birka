import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import type { Field } from '../helpers';
import { control, gotoDemo, playground, settle } from '../helpers';

/** Opens the playground and switches the named checkbox controls on. */
export async function openWith(page: Page, ...checks: string[]): Promise<Field> {
  await gotoDemo(page);
  for (const name of checks) await control(page, name).check();
  const f = playground(page);
  await f.root.scrollIntoViewIfNeeded();
  return f;
}

/** The labels of the tags, without the texts of their buttons. */
export const tagLabels = (f: Field): Locator => f.chips.locator('[data-ti-tag-label]');

/** The lines of the playground's event log, newest first. */
export const eventLog = (page: Page): Locator => page.getByTestId('event-log').locator('li');

/** The suggestion options wherever the popup is rendered: inside the field or in a portal. */
export const allOptions = (page: Page): Locator => page.locator('[data-ti-popup] [role="option"]');

/** axe on the whole page, or on the part of it that `scope` selects. */
export async function expectNoAxeViolations(page: Page, scope?: string): Promise<void> {
  await settle(page);
  const builder = new AxeBuilder({ page });
  const results = await (scope ? builder.include(scope) : builder).analyze();
  expect(results.violations).toEqual([]);
}

/** Moves focus from the input to the last tag, as ArrowLeft at the start of the input does. */
export async function focusLastTag(f: Field): Promise<Locator> {
  await f.input.click();
  await f.input.press('ArrowLeft');
  const last = f.chips.last();
  await expect(last).toBeFocused();
  return last;
}
