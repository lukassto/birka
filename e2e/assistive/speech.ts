import { expect, type Page, type TestInfo } from '@playwright/test';

// What the flows need from a screen reader: full capture, a log without stale speech, and a
// check that waits until the reader has spoken.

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
  /**
   * Only VoiceOver: it is asked for its last phrase, so a silent command reads the phrase before it
   * again. `sync` records that phrase as a log entry of its own. NVDA and Orca send speech events
   * and never repeat one.
   */
  sync?(): Promise<unknown>;
}

export interface FlowContext {
  page: Page;
  reader: Reader;
  info: TestInfo;
  /** Short reader name for attachments: voiceover, nvda, orca. */
  name: string;
  /** Asks the reader to describe the focused item again, where a reader has a command for it. */
  describeFocus?: () => Promise<void>;
  /** The last log entry before the latest clear. Only used with a reader that has `sync`. */
  stale?: string;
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

const PHRASE_SEPARATOR = '. ';

/**
 * Removes speech from before the clear at the start of an entry. Guidepup joins the phrases of one
 * command with ". ", so the stale part is the longest leading run of phrases that `stale` ends with.
 */
export function dropStale(entry: string, stale: string): string {
  if (!stale || !entry) return entry;
  if (stale.endsWith(entry)) return '';
  let cut = 0;
  for (let at = entry.indexOf(PHRASE_SEPARATOR); at !== -1; at = entry.indexOf(PHRASE_SEPARATOR, at + 1)) {
    if (stale.endsWith(entry.slice(0, at))) cut = at + PHRASE_SEPARATOR.length;
  }
  return entry.slice(cut);
}

/** The phrase log since the last clear, without speech that is older than the clear. */
async function phrases(ctx: FlowContext): Promise<string[]> {
  // A command that met silence leaves an empty entry.
  const log = (await ctx.reader.spokenPhraseLog()).filter(Boolean);
  if (!ctx.reader.sync || !ctx.stale) return log;
  const fresh: string[] = [];
  for (const entry of log) {
    // Only the start of the log can be stale: after the first new phrase a repeat is real speech.
    fresh.push(fresh.some(Boolean) ? entry : dropStale(entry, ctx.stale));
  }
  return fresh.filter(Boolean);
}

/** Everything the reader spoke since the last clear, normalised, as one string. */
async function heard(ctx: FlowContext): Promise<string> {
  return normalise((await phrases(ctx)).join(' | '));
}

export async function clear(ctx: FlowContext): Promise<void> {
  await ctx.reader.sync?.();
  const last = (await ctx.reader.spokenPhraseLog()).findLast(Boolean);
  if (last) ctx.stale = last;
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
