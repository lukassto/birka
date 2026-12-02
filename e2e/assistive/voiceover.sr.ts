import { voiceOverTest as test } from '@guidepup/playwright';
import { FLOWS } from './flows';
import { sampled } from './voiceover-speech';

// VoiceOver on macOS driving Playwright WebKit and Chromium, headed. Run with `pnpm e2e:assistive`.
for (const flow of FLOWS) {
  test(`VoiceOver: ${flow.name}`, async ({ page, voiceOver }, info) => {
    const reader = sampled(voiceOver);
    await flow.run({
      page,
      reader,
      info,
      name: 'voiceover',
      // Opening the popup on focus can cut the focus announcement short, and this is the command
      // a VoiceOver user presses to hear the item again.
      describeFocus: () => reader.describeItem(),
    });
  });
}
