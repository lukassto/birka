import type { VoiceOverPlaywright } from '@guidepup/playwright';
import type { Reader } from './speech';
import { record, type RawPhrase } from './voiceover-recorder';

// Guidepup asks VoiceOver for its last phrase after a command has returned, and after a new
// phrase it waits for as long as that phrase would take to speak. The CI logs showed gaps of 0.6
// to 1.8 seconds in which an announcement was spoken and replaced without ever being seen. This
// reader runs the commands without Guidepup's capture and takes the speech from a recorder that
// listens all the time (voiceover-recorder.ts), also while the command runs. A phrase from before
// a cleared log can never come back as an answer to the next command.

const POLL_MS = 50;
/** A command is over when VoiceOver has said nothing new for this long. */
const QUIET_MS = 1_200;
/** Upper bound for one command, should VoiceOver never fall silent. */
const MAX_LISTEN_MS = 20_000;
const OFF = { capture: false } as const;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface SampledVoiceOver extends Reader {
  /** VO-F3, "describe the item in the VoiceOver cursor". */
  describeItem(): Promise<void>;
  /** Every phrase of the whole test in order with its time, never cleared. For diagnostics. */
  rawLog(): RawPhrase[];
  /** Why the recorder ended early, if it did. */
  recorderEnded(): string | undefined;
  /** Ends the recorder process. Call once, after the test. */
  stop(): void;
}

export function sampled(voiceOver: VoiceOverPlaywright): SampledVoiceOver {
  const recorder = record();
  const log: string[] = [];

  const sample = (): boolean => {
    const fresh = recorder.take();
    log.push(...fresh);
    return fresh.length > 0;
  };

  /** Runs the action and listens until it is done and VoiceOver has been silent for a while. */
  const during = async <T>(action: () => Promise<T>): Promise<T> => {
    sample();
    let outcome: { value: T } | { error: unknown } | undefined;
    const done = action().then(
      (value) => void (outcome = { value }),
      (error: unknown) => void (outcome = { error }),
    );
    let quietSince = Date.now();
    let finishedAt: number | undefined;
    for (;;) {
      const changed = sample();
      const now = Date.now();
      if (outcome && finishedAt === undefined) finishedAt = now;
      if (finishedAt !== undefined && now - finishedAt >= MAX_LISTEN_MS) break;
      if (finishedAt === undefined || changed) quietSince = now;
      else if (now - quietSince >= QUIET_MS) break;
      await delay(POLL_MS);
    }
    await done;
    if (outcome && 'error' in outcome) throw outcome.error;
    return (outcome as { value: T }).value;
  };

  return {
    press: (key) => during(() => voiceOver.press(key, OFF)),
    // One character at a time, with a pause to listen: the count after "ja" and after "jav" is the
    // same text, and VoiceOver does not always announce an unchanged live region again.
    async type(text) {
      for (const character of text) await during(() => voiceOver.type(character, OFF));
    },
    capture: (action) => during(action),
    describeItem: () => during(() => voiceOver.perform(voiceOver.keyboardCommands.describeItem, OFF)),
    spokenPhraseLog: () => Promise.resolve([...log]),
    async clearSpokenPhraseLog() {
      // Speech from before the clear is taken note of here, so it cannot show up after it. The
      // pause lets a line that the recorder has just written arrive.
      await delay(POLL_MS);
      sample();
      log.length = 0;
    },
    navigateToWebContent: () => voiceOver.navigateToWebContent(),
    rawLog: () => recorder.all(),
    recorderEnded: () => recorder.ended(),
    stop() {
      recorder.stop();
    },
  };
}
