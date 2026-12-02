import { expect, type Page, type TestInfo } from '@playwright/test';

// What the flows need from a screen reader: full capture and a check that waits until the reader
// has spoken.

/** Full capture: the reader keeps listening until it has been silent for about a second. */
export const FULL = { capture: true } as const;
const SPEECH_TIMEOUT_MS = 20_000;

/** What the three Guidepup screen readers share. */
export interface Reader {
  press(key: string, options?: typeof FULL): Promise<void>;
  type(text: string, options?: typeof FULL): Promise<void>;
  spokenPhraseLog(): Promise<string[]>;
  clearSpokenPhraseLog(): Promise<void>;
  navigateToWebContent(): Promise<void>;
  /** Runs an action that is not a reader command and records what the reader says about it. */
  capture<T>(action: () => Promise<T>, options?: typeof FULL): Promise<unknown>;
}

export interface FlowContext {
  page: Page;
  reader: Reader;
  info: TestInfo;
  /** Short reader name for attachments: voiceover, nvda, orca. */
  name: string;
  /** False for a reader that names the active option without its position. Default: true. */
  speaksPosition?: boolean;
  /** Asks the reader to describe the focused item again, where a reader has a command for it. */
  describeFocus?: () => Promise<void>;
}

/**
 * Tolerant normalisation: screen readers differ in punctuation, casing and spacing
 * ("JavaScript, 1 of 3" / "JavaScript 1 of 3"), and add their own role words.
 */
const normalise = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[.,;:"'“”«»!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** The phrase log since the last clear. A command that met silence leaves an empty entry. */
async function phrases(ctx: FlowContext): Promise<string[]> {
  return (await ctx.reader.spokenPhraseLog()).filter(Boolean);
}

/** Everything the reader spoke since the last clear, normalised, as one string. */
async function heard(ctx: FlowContext): Promise<string> {
  return normalise((await phrases(ctx)).join(' | '));
}

export async function clear(ctx: FlowContext): Promise<void> {
  await ctx.reader.clearSpokenPhraseLog();
}

/**
 * Waits until the spoken log matches. A reader only records speech while a command captures it,
 * so every round without a match listens once more (an empty captured action) for late speech
 * such as a debounced live region. One run, no test retries. The full phrase log is stored as an
 * attachment and printed, pass or fail.
 */
export async function expectSpoken(ctx: FlowContext, label: string, pattern: RegExp): Promise<void> {
  const started = Date.now();
  try {
    await expect
      .poll(
        async () => {
          const before = await heard(ctx);
          if (pattern.test(before)) return before;
          await ctx.reader.capture(() => Promise.resolve(), FULL);
          return heard(ctx);
        },
        { message: `${label}: spoken log should match ${String(pattern)}`, timeout: SPEECH_TIMEOUT_MS },
      )
      .toMatch(pattern);
  } finally {
    const log = await phrases(ctx);
    await ctx.info.attach(`${ctx.name}-${label}`, { body: JSON.stringify(log, null, 2), contentType: 'application/json' });
    console.log(`[${ctx.name}] ${label} (${String(Date.now() - started)} ms): ${JSON.stringify(log)}`);
  }
}
