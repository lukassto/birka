import { voiceOverTest as test } from '@guidepup/playwright';
import { FLOWS } from './flows';
import { attachDiagnostics } from './voiceover-diagnostics';
import { sampled, type SampledVoiceOver } from './voiceover-speech';

// VoiceOver on macOS driving Playwright WebKit and Chromium, headed. Run with `pnpm e2e:assistive`.
let reader: SampledVoiceOver | undefined;

// Runs while VoiceOver is still up: the fixture stops it only after the hooks.
test.afterEach(async ({ voiceOver }, info) => {
  const recorder = reader?.recorderEnded() ?? (reader ? 'running' : 'never started');
  reader?.stop();
  await attachDiagnostics(info, {
    recorder,
    phrases: reader?.rawLog() ?? [],
    guidepupLog: await voiceOver.spokenPhraseLog(),
  });
  reader = undefined;
});

for (const flow of FLOWS) {
  test(`VoiceOver: ${flow.name}`, async ({ page, voiceOver }, info) => {
    const current = sampled(voiceOver);
    reader = current;
    await flow.run({
      page,
      reader: current,
      info,
      name: 'voiceover',
      // Opening the popup on focus can cut the focus announcement short, and this is the command
      // a VoiceOver user presses to hear the item again.
      describeFocus: () => current.describeItem(),
    });
  });
}
