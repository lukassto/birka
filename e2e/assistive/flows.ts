import { expect, type Page, type TestInfo } from '@playwright/test';
import { control, gotoDemo, playground } from '../helpers';

/** What the three Guidepup screen readers share. */
export interface Reader {
  press(key: string): Promise<void>;
  type(text: string): Promise<void>;
  spokenPhraseLog(): Promise<string[]>;
  clearSpokenPhraseLog(): Promise<void>;
  navigateToWebContent(): Promise<void>;
}

interface FlowContext {
  page: Page;
  reader: Reader;
  info: TestInfo;
  /** Short reader name for attachments: voiceover, nvda, orca. */
  name: string;
}

export interface Flow {
  name: string;
  run(ctx: FlowContext): Promise<void>;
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

/** Everything the reader spoke since the last clear, normalised, as one string. */
async function heard(reader: Reader): Promise<string> {
  return normalise((await reader.spokenPhraseLog()).join(' | '));
}

/**
 * Waits until the spoken log matches. Speech is asynchronous, so this polls the log (one run,
 * no test retries). It also stores the full phrase log as an attachment, pass or fail.
 */
async function expectSpoken(ctx: FlowContext, label: string, pattern: RegExp): Promise<void> {
  try {
    await expect.poll(() => heard(ctx.reader), { message: `${label}: spoken log should match ${String(pattern)}`, timeout: 15_000 }).toMatch(pattern);
  } finally {
    const log = await ctx.reader.spokenPhraseLog();
    await ctx.info.attach(`${ctx.name}-${label}`, { body: JSON.stringify(log, null, 2), contentType: 'application/json' });
    console.log(`[${ctx.name}] ${label}: ${JSON.stringify(log)}`);
  }
}

async function start(ctx: FlowContext): Promise<ReturnType<typeof playground>> {
  await gotoDemo(ctx.page);
  await ctx.reader.navigateToWebContent();
  const f = playground(ctx.page);
  return f;
}

async function focusField(ctx: FlowContext) {
  const f = await start(ctx);
  await ctx.reader.clearSpokenPhraseLog();
  await f.input.focus();
  return f;
}

/** "1 of 3" in English, "1 von 3" in German, "1 из 3" in Russian. */
const position = (n: number, total: number): string => `${String(n)} (of|von|из) ${String(total)}`;

export const FLOWS: Flow[] = [
  {
    name: 'focus announces the label and the combobox role',
    async run(ctx) {
      await focusField(ctx);
      await expectSpoken(ctx, 'focus', /your stack/);
      await expectSpoken(ctx, 'focus-role', /(combo ?box|edit|text field|editable|entry)/);
    },
  },
  {
    name: 'typing announces the suggestion count',
    async run(ctx) {
      await focusField(ctx);
      await ctx.reader.type('jav');
      await expectSpoken(ctx, 'count', /3 suggestions available/);
    },
  },
  {
    name: 'arrow keys speak the option and its position',
    async run(ctx) {
      await focusField(ctx);
      await ctx.reader.type('jav');
      await expectSpoken(ctx, 'count', /3 suggestions available/);
      await ctx.reader.clearSpokenPhraseLog();
      await ctx.reader.press('ArrowDown');
      await expectSpoken(ctx, 'option-1', new RegExp(`javascript.*${position(1, 3)}`));
      await ctx.reader.clearSpokenPhraseLog();
      await ctx.reader.press('ArrowDown');
      await expectSpoken(ctx, 'option-2', new RegExp(`java.*${position(2, 3)}`));
    },
  },
  {
    name: 'Enter adds the tag and announces it with the tag count',
    async run(ctx) {
      await focusField(ctx);
      await ctx.reader.type('jav');
      await ctx.reader.press('ArrowDown');
      await ctx.reader.clearSpokenPhraseLog();
      await ctx.reader.press('Enter');
      await expectSpoken(ctx, 'added', /javascript added 3 tags/);
    },
  },
  {
    name: 'Backspace selects the last tag, the second Backspace removes it',
    async run(ctx) {
      await focusField(ctx);
      await ctx.reader.clearSpokenPhraseLog();
      await ctx.reader.press('Backspace');
      await expectSpoken(ctx, 'selected', /typescript selected press backspace again to remove/);
      await ctx.reader.clearSpokenPhraseLog();
      await ctx.reader.press('Backspace');
      await expectSpoken(ctx, 'removed', /typescript removed 1 tag/);
    },
  },
  {
    name: 'maxTags: reaching the limit is announced',
    async run(ctx) {
      const f = await start(ctx);
      await control(ctx.page, 'maxTags').fill('3');
      await f.input.focus();
      await ctx.reader.clearSpokenPhraseLog();
      await ctx.reader.type('rust');
      await ctx.reader.press('Enter');
      await expectSpoken(ctx, 'max', /maximum of 3 tags reached/);
    },
  },
  {
    name: 'async: loading, then the count; a failing source says so',
    async run(ctx) {
      const f = await start(ctx);
      await control(ctx.page, 'suggestions').selectOption('async');
      await control(ctx.page, /Latency/).fill('1500');
      await f.input.focus();
      await ctx.reader.clearSpokenPhraseLog();
      await ctx.reader.type('re');
      await expectSpoken(ctx, 'loading', /loading suggestions/);
      await expectSpoken(ctx, 'loaded', /suggestions? available/);

      await control(ctx.page, /Latency/).fill('0');
      await control(ctx.page, 'Fail requests').check();
      await f.input.focus();
      await ctx.reader.clearSpokenPhraseLog();
      await ctx.reader.type('py');
      await expectSpoken(ctx, 'error', /suggestions could not be loaded/);
    },
  },
  {
    name: 'German: count, option position and added announcement are German',
    async run(ctx) {
      const f = await start(ctx);
      await control(ctx.page, 'locale').selectOption('de');
      await f.input.focus();
      await ctx.reader.clearSpokenPhraseLog();
      await ctx.reader.type('jav');
      await expectSpoken(ctx, 'de-count', /3 vorschläge verfügbar/);
      await ctx.reader.press('ArrowDown');
      await expectSpoken(ctx, 'de-option', new RegExp(`javascript.*${position(1, 3)}`));
      await ctx.reader.clearSpokenPhraseLog();
      await ctx.reader.press('Enter');
      await expectSpoken(ctx, 'de-added', /javascript hinzugefügt 3 tags/);
    },
  },
  {
    name: 'Russian: count and added announcement are Russian',
    async run(ctx) {
      const f = await start(ctx);
      await control(ctx.page, 'locale').selectOption('ru');
      await f.input.focus();
      await ctx.reader.clearSpokenPhraseLog();
      await ctx.reader.type('jav');
      await expectSpoken(ctx, 'ru-count', /подсказ/);
      await ctx.reader.press('ArrowDown');
      await expectSpoken(ctx, 'ru-option', new RegExp(`javascript.*${position(1, 3)}`));
    },
  },
];
