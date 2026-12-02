import { voiceOverTest as test, type VoiceOverPlaywright } from '@guidepup/playwright';
import { FLOWS } from './flows';
import { FULL, type Reader } from './speech';

/**
 * Guidepup reads VoiceOver by asking for its last phrase, again and again. It skips the phrase it
 * already knows, but compares against its last log entry, and a full capture joins several
 * phrases into one entry. The old phrase then counts as new, Guidepup waits until it would have
 * been spoken (up to 2 seconds) and misses a short announcement in that time. `sync` records the
 * current last phrase as an entry of its own before each command, so the next capture polls
 * without that gap. The entry repeats speech that is in the log already, or is dropped as stale
 * after a clear (`dropStale`).
 */
function synced(voiceOver: VoiceOverPlaywright): Reader {
  const sync = () => voiceOver.capture(() => Promise.resolve(), { capture: 'initial' });
  return {
    async press(key, options) {
      await sync();
      await voiceOver.press(key, options);
    },
    async type(text, options) {
      for (const character of text) {
        await sync();
        await voiceOver.type(character, options);
      }
    },
    async capture(action, options) {
      await sync();
      return voiceOver.capture(action, options);
    },
    sync,
    clearSpokenPhraseLog: () => voiceOver.clearSpokenPhraseLog(),
    spokenPhraseLog: () => voiceOver.spokenPhraseLog(),
    navigateToWebContent: () => voiceOver.navigateToWebContent(),
  };
}

// VoiceOver on macOS driving Playwright WebKit and Chromium, headed. Run with `pnpm e2e:assistive`.
for (const flow of FLOWS) {
  test(`VoiceOver: ${flow.name}`, async ({ page, voiceOver }, info) => {
    await flow.run({
      page,
      reader: synced(voiceOver),
      info,
      name: 'voiceover',
      // VO-F3. Opening the popup on focus can cut the focus announcement short, and this is the
      // command a VoiceOver user presses to hear the item again.
      describeFocus: () => voiceOver.perform(voiceOver.keyboardCommands.describeItem, FULL),
    });
  });
}
