import { orcaKeyCodeCommands } from '@guidepup/guidepup';
import { orcaTest as test } from '@guidepup/playwright';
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

// Orca on Linux with Firefox, headed, under a window manager. Runs in CI on ubuntu.
// The keys are real key events (AT-SPI): Orca presents the option under Arrow Down only when it
// has seen the key itself, a key that Playwright injects into the page is not enough.
for (const flow of FLOWS) {
  test(`Orca: ${flow.name}`, async ({ page, orca }, info) => {
    await flow.run({
      page,
      reader: orca,
      info,
      name: 'orca',
      // Orca+KP_Enter, "where am I". The popup that opens on focus can cut the focus announcement
      // down to the label, and this is the command an Orca user presses to hear the item again.
      describeFocus: () => orca.perform(orcaKeyCodeCommands.WhereAmIPresenter.WhereAmIBasic, FULL),
    });
  });
}
