import { control, gotoDemo, playground } from '../helpers';
import { clear, expectSpoken, FULL, type FlowContext } from './speech';

export interface Flow {
  name: string;
  run(ctx: FlowContext): Promise<void>;
}

async function start(ctx: FlowContext): Promise<ReturnType<typeof playground>> {
  await gotoDemo(ctx.page);
  await ctx.reader.navigateToWebContent();
  // The reader first talks about the page it arrived on. Focusing before it is done cuts the focus
  // announcement short (Orca: "Finished loading"), so listen until it is silent.
  await ctx.reader.capture(() => Promise.resolve(), FULL);
  return playground(ctx.page);
}

/** Moves DOM focus into the field while the reader listens, so the focus announcement is recorded. */
async function focusInput(ctx: FlowContext, f: ReturnType<typeof playground>): Promise<void> {
  await ctx.reader.capture(() => f.input.focus(), FULL);
}

/** Opens the playground and focuses the field. The log then holds the focus announcement only. */
async function focusField(ctx: FlowContext) {
  const f = await start(ctx);
  await clear(ctx);
  await focusInput(ctx, f);
  return f;
}

/** NVDA speaks a word with a capital inside as two words: "Java Script", "Type Script". */
const JAVASCRIPT = 'java ?script';
const TYPESCRIPT = 'type ?script';

/** "1 of 3" in English, "1 von 3" in German, "1 из 3" in Russian. */
const position = (n: number, total: number): string => `${String(n)} (of|von|из) ${String(total)}`;

/**
 * The active option as a whole word ("java" must not pass for "javascript") with its position.
 * A reader that does not speak positions has to speak the label.
 */
function option(ctx: FlowContext, label: string, n: number, total: number): RegExp {
  const word = `\\b${label}\\b`;
  return new RegExp(ctx.speaksPosition === false ? word : `${word}.*${position(n, total)}`);
}

export const FLOWS: Flow[] = [
  {
    name: 'focus announces the label and the combobox role',
    async run(ctx) {
      await focusField(ctx);
      await ctx.describeFocus?.();
      await expectSpoken(ctx, 'focus', /your stack/);
      await expectSpoken(ctx, 'focus-role', /(combo ?box|edit|text field|editable|entry)/);
    },
  },
  {
    name: 'typing announces the suggestion count',
    async run(ctx) {
      await focusField(ctx);
      await ctx.reader.type('jav', FULL);
      await expectSpoken(ctx, 'count', /3 suggestions available/);
    },
  },
  {
    name: 'arrow keys speak the option and its position',
    async run(ctx) {
      await focusField(ctx);
      await ctx.reader.type('jav', FULL);
      await expectSpoken(ctx, 'count', /3 suggestions available/);
      await clear(ctx);
      await ctx.reader.press('ArrowDown', FULL);
      await expectSpoken(ctx, 'option-1', option(ctx, JAVASCRIPT, 1, 3));
      await clear(ctx);
      await ctx.reader.press('ArrowDown', FULL);
      await expectSpoken(ctx, 'option-2', option(ctx, 'java', 2, 3));
    },
  },
  {
    name: 'Enter adds the tag and announces it with the tag count',
    async run(ctx) {
      await focusField(ctx);
      await ctx.reader.type('jav', FULL);
      await ctx.reader.press('ArrowDown', FULL);
      await clear(ctx);
      await ctx.reader.press('Enter', FULL);
      await expectSpoken(ctx, 'added', new RegExp(`${JAVASCRIPT} added 3 tags`));
    },
  },
  {
    name: 'Backspace selects the last tag, the second Backspace removes it',
    async run(ctx) {
      await focusField(ctx);
      await clear(ctx);
      await ctx.reader.press('Backspace', FULL);
      await expectSpoken(ctx, 'selected', new RegExp(`${TYPESCRIPT} selected press backspace again to remove`));
      await clear(ctx);
      await ctx.reader.press('Backspace', FULL);
      await expectSpoken(ctx, 'removed', new RegExp(`${TYPESCRIPT} removed 1 tag`));
    },
  },
  {
    name: 'maxTags: reaching the limit is announced',
    async run(ctx) {
      const f = await start(ctx);
      await control(ctx.page, 'maxTags').fill('3');
      await focusInput(ctx, f);
      await clear(ctx);
      await ctx.reader.type('rust', FULL);
      await ctx.reader.press('Enter', FULL);
      await expectSpoken(ctx, 'max', /maximum of 3 tags reached/);
    },
  },
  {
    name: 'async: loading, then the count; a failing source says so',
    async run(ctx) {
      const f = await start(ctx);
      await control(ctx.page, 'suggestions').selectOption('async');
      await control(ctx.page, /Latency/).fill('1500');
      await focusInput(ctx, f);
      await clear(ctx);
      await ctx.reader.type('re', FULL);
      await expectSpoken(ctx, 'loading', /loading suggestions/);
      await expectSpoken(ctx, 'loaded', /suggestions? available/);

      // Not 0: an error that arrives with the key press is cut off by the key echo of VoiceOver.
      await control(ctx.page, /Latency/).fill('500');
      await control(ctx.page, 'Fail requests').check();
      await focusInput(ctx, f);
      await clear(ctx);
      await ctx.reader.type('py', FULL);
      await expectSpoken(ctx, 'error', /suggestions could not be loaded/);
    },
  },
  {
    name: 'German: count, option position and added announcement are German',
    async run(ctx) {
      const f = await start(ctx);
      await control(ctx.page, 'locale').selectOption('de');
      await focusInput(ctx, f);
      await clear(ctx);
      await ctx.reader.type('jav', FULL);
      await expectSpoken(ctx, 'de-count', /3 vorschläge verfügbar/);
      await ctx.reader.press('ArrowDown', FULL);
      await expectSpoken(ctx, 'de-option', option(ctx, JAVASCRIPT, 1, 3));
      await clear(ctx);
      await ctx.reader.press('Enter', FULL);
      await expectSpoken(ctx, 'de-added', new RegExp(`${JAVASCRIPT} hinzugefügt 3 tags`));
    },
  },
  {
    name: 'Russian: count and added announcement are Russian',
    async run(ctx) {
      const f = await start(ctx);
      await control(ctx.page, 'locale').selectOption('ru');
      await focusInput(ctx, f);
      await clear(ctx);
      await ctx.reader.type('jav', FULL);
      // The count, not the listbox name "Подсказки", which a reader may also speak.
      await expectSpoken(ctx, 'ru-count', /3 подсказки используйте стрелки/);
      await ctx.reader.press('ArrowDown', FULL);
      await expectSpoken(ctx, 'ru-option', option(ctx, JAVASCRIPT, 1, 3));
    },
  },
];
