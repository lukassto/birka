import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { VoiceOverPlaywright } from '@guidepup/playwright';
import type { Reader } from './speech';

// VoiceOver has no speech events: all it offers is its last phrase (AppleScript). Guidepup asks
// for it after a command has returned, and after a new phrase it waits for as long as that phrase
// would take to speak. The CI logs showed gaps of 0.6 to 1.8 seconds in which an announcement was
// spoken and replaced, for example by "collapsed", without ever being seen. This reader asks about
// ten times a second, also while the command runs, and logs a phrase only when it changes. So a
// phrase from before a cleared log can never come back as an answer to the next command.

const run = promisify(execFile);
const OSASCRIPT = '/usr/bin/osascript';
const LAST_PHRASE = 'tell application "VoiceOver" to return content of last phrase';
const SCRIPT_TIMEOUT_MS = 5_000;
const POLL_MS = 50;
/** A command is over when VoiceOver has said nothing new for this long. */
const QUIET_MS = 1_200;
/** Upper bound for one command, should VoiceOver never fall silent. */
const MAX_LISTEN_MS = 20_000;
const OFF = { capture: false } as const;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The same clean-up Guidepup applies to a VoiceOver phrase. */
const clean = (phrase: string): string =>
  phrase
    .trim()
    .replace(/^missing value$/, '')
    .replaceAll('@VOModifier()', 'Control-Option')
    .replace(/\s\s+/g, ' ');

async function lastPhrase(): Promise<string> {
  try {
    const { stdout } = await run(OSASCRIPT, ['-e', LAST_PHRASE], { timeout: SCRIPT_TIMEOUT_MS });
    return clean(stdout);
  } catch {
    // VoiceOver was busy. The next poll asks again.
    return '';
  }
}

export interface SampledVoiceOver extends Reader {
  /** VO-F3, "describe the item in the VoiceOver cursor". */
  describeItem(): Promise<void>;
}

export function sampled(voiceOver: VoiceOverPlaywright): SampledVoiceOver {
  const log: string[] = [];
  let last = '';

  const sample = async (): Promise<boolean> => {
    const phrase = await lastPhrase();
    if (!phrase || phrase === last) return false;
    last = phrase;
    log.push(phrase);
    return true;
  };

  /** Runs the action and listens until it is done and VoiceOver has been silent for a while. */
  const during = async <T>(action: () => Promise<T>): Promise<T> => {
    await sample();
    let outcome: { value: T } | { error: unknown } | undefined;
    const done = action().then(
      (value) => void (outcome = { value }),
      (error: unknown) => void (outcome = { error }),
    );
    let quietSince = Date.now();
    let finishedAt: number | undefined;
    for (;;) {
      const changed = await sample();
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
      // Speech from before the clear is taken note of here, so it cannot show up after it.
      await sample();
      log.length = 0;
    },
    navigateToWebContent: () => voiceOver.navigateToWebContent(),
  };
}
