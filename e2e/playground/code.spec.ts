import { expect, test } from '@playwright/test';
import { control } from '../helpers';
import { openWith } from './support';

test('the printed JSX names every feature that the controls switch on', async ({ page }) => {
  await openWith(page, 'reorderable', 'moveButtons', 'history', 'pasteQuote', 'validate (async)', 'groups', 'Icons and descriptions', 'recent');
  await control(page, 'showOnFocus').uncheck();
  await control(page, 'portal').selectOption('top-layer');
  await control(page, 'stateReducer').selectOption('upper-case');
  const code = page.locator('.code-view');
  for (const line of [
    'suggestions={TECH}',
    'features={[reorder, history, asyncValidate, groups, portal, stateReducer]}',
    'groups={GROUPS}',
    'renderIcon={renderIcon}',
    'recent={recent}',
    'showOnFocus={false}',
    'portal',
    'reorderable',
    'moveButtons',
    'history',
    'validate={checkOnServer}',
    'pasteQuote',
    'stateReducer={upperCase}',
  ]) {
    await expect(code).toContainText(line);
  }
  await control(page, 'suggestions').selectOption('huge');
  await expect(code).toContainText('listbox={VirtualListbox}');
  await expect(code).toContainText('maxSuggestions={Infinity}');
  await expect(code).not.toContainText('groups={GROUPS}');
});

test('the default playground prints no feature and renders no feature markup', async ({ page }) => {
  const f = await openWith(page);
  await expect(page.locator('.code-view')).not.toContainText('features=');
  await expect(f.root.locator('[data-reorderable], [data-ti-move], [data-pending], [data-ti-group]')).toHaveCount(0);
});
