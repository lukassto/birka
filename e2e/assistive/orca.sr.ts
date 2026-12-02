import { orcaKeyCodeCommands } from '@guidepup/guidepup';
import { orcaTest as test } from '@guidepup/playwright';
import { FLOWS } from './flows';

// Guidepup 0.40.0 groups the Orca commands by service (guidepup/guidepup#202), while
// `navigateToWebContent` of @guidepup/playwright 0.21.0 still reads the two it needs from the top
// level and fails with "Cannot read properties of undefined (reading 'service')". These aliases
// put them back. Remove them once @guidepup/playwright reads the grouped commands.
Object.assign(orcaKeyCodeCommands, {
  PresentTitle: orcaKeyCodeCommands.WhereAmIPresenter.PresentTitle,
  StartOfFile: orcaKeyCodeCommands.CaretNavigator.StartOfFile,
});

// Orca on Linux with Firefox, headed. Runs in CI on ubuntu.
for (const flow of FLOWS) {
  test(`Orca: ${flow.name}`, async ({ page, orca }, info) => {
    await flow.run({ page, reader: orca, info, name: 'orca' });
  });
}
