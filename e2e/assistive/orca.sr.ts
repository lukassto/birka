import { orcaTest as test } from '@guidepup/playwright';
import { FLOWS } from './flows';

// Orca on Linux with Firefox, headed. Runs in CI on ubuntu.
for (const flow of FLOWS) {
  test(`Orca: ${flow.name}`, async ({ page, orca }, info) => {
    await flow.run({ page, reader: orca, info, name: 'orca', rereadsLastPhrase: false });
  });
}
