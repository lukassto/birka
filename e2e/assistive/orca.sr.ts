import { orcaKeyCodeCommands } from '@guidepup/guidepup';
import { orcaTest as test, type OrcaPlaywright } from '@guidepup/playwright';
import type { Page } from '@playwright/test';
import { FLOWS } from './flows';
import type { Reader } from './speech';

// Guidepup 0.40.0 groups the Orca commands by service (guidepup/guidepup#202), while
// `navigateToWebContent` of @guidepup/playwright 0.21.0 still reads the two it needs from the top
// level and fails with "Cannot read properties of undefined (reading 'service')". These aliases
// put them back. Remove them once @guidepup/playwright reads the grouped commands.
Object.assign(orcaKeyCodeCommands, {
  PresentTitle: orcaKeyCodeCommands.WhereAmIPresenter.PresentTitle,
  StartOfFile: orcaKeyCodeCommands.CaretNavigator.StartOfFile,
});

/**
 * Keys go through Playwright while Orca captures, as the Guidepup guide for Orca says ("Use
 * Playwright's browser APIs for keyboard input"). Orca's own key events go to whichever window
 * has the X focus, and Orca's speech monitor window takes it on every start.
 */
function withPageKeyboard(orca: OrcaPlaywright, page: Page): Reader {
  return {
    press: (key, options) => orca.capture(() => page.keyboard.press(key), options).then(() => undefined),
    type: (text, options) => orca.capture(() => page.keyboard.type(text), options).then(() => undefined),
    capture: (action, options) => orca.capture(action, options),
    spokenPhraseLog: () => orca.spokenPhraseLog(),
    clearSpokenPhraseLog: () => orca.clearSpokenPhraseLog(),
    navigateToWebContent: () => orca.navigateToWebContent(),
  };
}

// Orca on Linux with Firefox, headed, under a window manager. Runs in CI on ubuntu.
for (const flow of FLOWS) {
  test(`Orca: ${flow.name}`, async ({ page, orca }, info) => {
    await flow.run({ page, reader: withPageKeyboard(orca, page), info, name: 'orca' });
  });
}
