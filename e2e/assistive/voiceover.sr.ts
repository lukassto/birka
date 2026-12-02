import { voiceOverTest as test } from '@guidepup/playwright';
import { FLOWS } from './flows';

// VoiceOver on macOS driving Playwright WebKit and Chromium, headed. Run with `pnpm e2e:assistive`.
for (const flow of FLOWS) {
  test(`VoiceOver: ${flow.name}`, async ({ page, voiceOver }, info) => {
    await flow.run({ page, reader: voiceOver, info, name: 'voiceover', rereadsLastPhrase: true });
  });
}
