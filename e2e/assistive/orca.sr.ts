import { orcaKeyCodeCommands } from '@guidepup/guidepup';
import { orcaTest as test, type OrcaPlaywright } from '@guidepup/playwright';
import { FLOWS } from './flows';
import { FULL } from './speech';

// Guidepup 0.40.0 groups the Orca commands by service (guidepup/guidepup#202), while
// `navigateToWebContent` of @guidepup/playwright 0.21.0 still reads the two it needs from the top
// level and fails with "Cannot read properties of undefined (reading 'service')". These aliases
// put them back. Remove them once @guidepup/playwright reads the grouped commands.
Object.assign(orcaKeyCodeCommands, {
  PresentTitle: orcaKeyCodeCommands.WhereAmIPresenter.PresentTitle,
  StartOfFile: orcaKeyCodeCommands.CaretNavigator.StartOfFile,
});

/**
 * Not a key command, so not in `orcaKeyCodeCommands` and its type: it only exists on Orca's D-Bus
 * service. `perform` needs the service and the command name, nothing else.
 */
const STICKY_FOCUS_MODE = {
  service: 'DocumentPresenter',
  command: 'EnableStickyFocusMode',
} as unknown as Parameters<OrcaPlaywright['perform']>[0];

// Orca on Linux with Firefox, headed, under a window manager. Runs in CI on ubuntu.
// Arrow Down, Enter and Backspace are real key events (AT-SPI): Orca presents the option under
// Arrow Down only when it has seen the key itself, a key that Playwright injects is not enough.
for (const flow of FLOWS) {
  test(`Orca: ${flow.name}`, async ({ page, orca }, info) => {
    await flow.run({
      page,
      reader: {
        press: (key, options) => orca.press(key, options),
        // Text goes through Playwright while Orca captures, as the Guidepup guide for Orca says.
        // Typed as real keys it was lost in some runs, although Orca was in focus mode.
        type: (text, options) => orca.capture(() => page.keyboard.type(text), options).then(() => undefined),
        capture: (action, options) => orca.capture(action, options),
        spokenPhraseLog: () => orca.spokenPhraseLog(),
        clearSpokenPhraseLog: () => orca.clearSpokenPhraseLog(),
        // A field that gets the focus from a script does not always switch Orca to focus mode.
        // In browse mode Orca keeps Arrow Down for itself and letters are navigation commands, so
        // focus mode is switched on for the whole test.
        async navigateToWebContent() {
          await orca.navigateToWebContent();
          await orca.perform(STICKY_FOCUS_MODE, { capture: false });
        },
      },
      info,
      name: 'orca',
      // Orca names the option ("JavaScript. not selected") without "1 of 3".
      speaksPosition: false,
      // Orca+KP_Enter, "where am I". The popup that opens on focus can cut the focus announcement
      // down to the label, and this is the command an Orca user presses to hear the item again.
      describeFocus: () => orca.perform(orcaKeyCodeCommands.WhereAmIPresenter.WhereAmIBasic, FULL),
    });
  });
}
