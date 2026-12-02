import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { eventLog, expectNoAxeViolations, openWith, tagLabels } from './support';

// Asynchronous validation on the real site. The playground check takes 0.9 s and rejects digits.
// The clock of the page stands still while a spec looks at a pending tag: how long the browser
// takes for the steps in between must not decide whether the check is still running.

test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

/** The paused clock must be ahead of the running one. A minute is far more than a spec takes. */
const HOLD_AHEAD_MS = 60_000;

/** Long enough for the live region to write its text, a third of the time a check takes. */
const ANNOUNCE_MS = 300;

/** Stops the timers of the page, so a check that starts now stays pending until `resume`. */
async function holdChecks(page: Page): Promise<void> {
  await page.clock.pauseAt(Date.now() + HOLD_AHEAD_MS);
}

test('a tag waits as a pending chip, is announced, and joins the value when the check passes', async ({ page }) => {
  const f = await openWith(page, 'validate (async)');
  await f.input.click();
  await holdChecks(page);
  await f.input.pressSequentially('Vue');
  await f.input.press('Enter');
  const pending = f.root.locator('[data-pending]');
  await expect(pending).toHaveText(/Vue/);
  await expect(pending).toHaveAttribute('aria-busy', 'true');
  await page.clock.runFor(ANNOUNCE_MS);
  await expect(f.status).toHaveText('Checking Vue.');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript']);
  await expect(eventLog(page)).toHaveCount(0);
  await page.clock.resume();
  await expectNoAxeViolations(page);
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Vue']);
  await expect(pending).toHaveCount(0);
  await expect(f.status).toHaveText('Vue added. 3 tags.');
  await expect(eventLog(page)).toHaveText(['onChange add +Vue']);
});

test('a rejected tag puts its text back, shows the reason and announces it', async ({ page }) => {
  const f = await openWith(page, 'validate (async)');
  await f.input.click();
  await holdChecks(page);
  await f.input.pressSequentially('es2015');
  await f.input.press('Enter');
  await expect(f.root.locator('[data-pending]')).toHaveCount(1);
  await page.clock.resume();
  const reason = 'es2015 was not added: Tags with a digit are not accepted here.';
  await expect(f.root.locator('[data-ti-error]')).toHaveText(reason);
  await expect(f.status).toHaveText(reason);
  await expect(f.input).toHaveValue('es2015');
  await expect(f.input).toHaveAttribute('aria-invalid', 'true');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript']);
  await expect(eventLog(page).first()).toHaveText('onReject "es2015" invalid');
  await expectNoAxeViolations(page);
});

test('the cancel button stops a check, and several tags land in the order they were typed', async ({ page }) => {
  const f = await openWith(page, 'validate (async)');
  await f.input.click();
  await holdChecks(page);
  await f.input.pressSequentially('Vue,Go,Zig,');
  await expect(f.root.locator('[data-pending]')).toHaveCount(3);
  await f.root.getByRole('button', { name: 'Cancel checking Go' }).click();
  await expect(f.root.locator('[data-pending]')).toHaveCount(2);
  await expect(f.input).toBeFocused();
  await page.clock.resume();
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Vue', 'Zig']);
  await expect(f.root.locator('[data-pending]')).toHaveCount(0);
});
