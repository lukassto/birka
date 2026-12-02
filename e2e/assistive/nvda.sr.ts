import { nvdaTest as test } from '@guidepup/playwright';
import { FLOWS } from './flows';

// NVDA on Windows with Chromium and Firefox, headed. Runs in CI on windows-2025.
for (const flow of FLOWS) {
  test(`NVDA: ${flow.name}`, async ({ page, nvda }, info) => {
    await flow.run({ page, reader: nvda, info, name: 'nvda', rereadsLastPhrase: false });
  });
}
