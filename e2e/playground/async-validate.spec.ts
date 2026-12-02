import { expect, test } from '@playwright/test';
import { SEL } from '../helpers';
import { eventLog, expectNoAxeViolations, openWith, tagLabels } from './support';

// Asynchronous validation on the real site. The playground check takes 0.9 s and rejects digits.

test('a tag waits as a pending chip, is announced, and joins the value when the check passes', async ({ page }) => {
  const f = await openWith(page, 'validate (async)');
  await f.input.click();
  await f.input.pressSequentially('Vue');
  await f.input.press('Enter');
  const pending = f.root.locator('[data-pending]');
  await expect(pending).toHaveText(/Vue/);
  await expect(pending).toHaveAttribute('aria-busy', 'true');
  await expect(f.status).toHaveText('Checking Vue.');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript']);
  await expect(eventLog(page)).toHaveCount(0);
  await expectNoAxeViolations(page);
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Vue']);
  await expect(pending).toHaveCount(0);
  await expect(f.status).toHaveText('Vue added. 3 tags.');
  await expect(eventLog(page)).toHaveText(['onChange add +Vue']);
});

test('a rejected tag puts its text back, shows the reason and announces it', async ({ page, browserName }) => {
  const f = await openWith(page, 'validate (async)');
  await f.input.click();
  await f.input.pressSequentially('es2015');
  await f.input.press('Enter');
  await expect(f.root.locator('[data-pending]')).toHaveCount(1);
  const reason = 'es2015 was not added: Tags with a digit are not accepted here.';
  await expect(f.root.locator('[data-ti-error]')).toHaveText(reason);
  await expect(f.status).toHaveText(reason);
  await expect(f.input).toHaveValue('es2015');
  await expect(f.input).toHaveAttribute('aria-invalid', 'true');
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript']);
  await expect(eventLog(page).first()).toHaveText('onReject "es2015" invalid');
  // Playwright's Firefox crashes the page when axe scans the whole document in this state
  // (reproduced on every run, in the test runner only). The component itself is scanned there.
  await expectNoAxeViolations(page, browserName === 'firefox' ? SEL.pgInput : undefined);
});

test('the cancel button stops a check, and several tags land in the order they were typed', async ({ page }) => {
  const f = await openWith(page, 'validate (async)');
  await f.input.click();
  await f.input.pressSequentially('Vue,Go,Zig,');
  await expect(f.root.locator('[data-pending]')).toHaveCount(3);
  await f.root.getByRole('button', { name: 'Cancel checking Go' }).click();
  await expect(f.root.locator('[data-pending]')).toHaveCount(2);
  await expect(f.input).toBeFocused();
  await expect(tagLabels(f)).toHaveText(['React', 'TypeScript', 'Vue', 'Zig']);
  await expect(f.root.locator('[data-pending]')).toHaveCount(0);
});
